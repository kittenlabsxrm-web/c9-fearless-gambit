import { describe, expect, it } from 'vitest';
import { SYNTHETIC_TEAMS } from '../src/data/syntheticTeams';
import { CHAMPION_CATALOG } from '../src/engine/champions';
import {
  applyDraftAction,
  createSeriesState,
  getCurrentGameUsedSet,
  getDraftedRolesForSide,
  getFearlessVault,
  isChampionAvailable,
  PRO_DRAFT_ORDER,
} from '../src/engine/draftState';
import {
  autoCompleteCurrentGame,
  computeBaitOptions,
  computeGambitRecommendations,
  shrinkWinRate,
  simulateFlexShock,
} from '../src/engine/gambitEngine';
import { synthesizeMacroScript } from '../src/engine/macroScript';
import { evaluateTeamPoolCliffs, getAverageStress } from '../src/engine/poolCliff';
import { renderMacroTimelineSvg } from '../src/ui/macroTimelineSvg';

describe('Pool Cliff, Gambit Engine & Macro Script', () => {
  it('flags CLIFF severity when a role drops to <= 2 comfort picks remaining', () => {
    const team = SYNTHETIC_TEAMS[0]; // Cloud9 Kia Demo
    const midPool = team.players.find((p) => p.role === 'MID')!.championPool;
    const locked = new Set(midPool.slice(0, 3).map((e) => e.champion.toLowerCase()));
    const cliffs = evaluateTeamPoolCliffs(team, locked, new Set());
    const midCliff = cliffs.find((c) => c.role === 'MID')!;
    expect(midCliff.remainingComfort).toBe(2);
    expect(midCliff.severity).toBe('CLIFF');
  });

  it('applies Empirical Bayes shrinkage and returns 2-ply Expectimax replies', () => {
    expect(shrinkWinRate(1, 1)).toBeLessThan(shrinkWinRate(8, 10));
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    const recs = computeGambitRecommendations(series, 5);
    expect(recs[0].anticipatedReply).toBeDefined();
    expect(Number.isFinite(recs[0].twoPlyNetScore)).toBe(true);
    expect(recs[0].ebWinRate).toBeGreaterThanOrEqual(0);
    expect(recs[0].ebWinRate).toBeLessThanOrEqual(1);
  });

  it('produces valid Gambit recommendations, Bait options, and Flex Shock deltas', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    const recs = computeGambitRecommendations(series, 5);
    expect(recs.length).toBe(5);
    for (const r of recs) {
      expect(isChampionAvailable(series, r.champion)).toBe(true);
      expect(Number.isFinite(r.seriesLeverageDelta)).toBe(true);
    }

    const baits = computeBaitOptions(series);
    expect(baits.length).toBeGreaterThanOrEqual(1);

    const shock = simulateFlexShock(series, 'Aurora', 'TOP');
    expect(shock.counterResponses.length).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(shock.seriesLeverageShiftPct)).toBe(true);
  });

  it('handles an empty draft and empty player pools without invalid scores', () => {
    const blue = { ...SYNTHETIC_TEAMS[0], players: [], priorityBans: [] };
    const red = { ...SYNTHETIC_TEAMS[1], players: [], priorityBans: [] };
    const series = createSeriesState(blue, red, 'BO5');
    const recommendations = computeGambitRecommendations(series, 10);
    expect(recommendations).toHaveLength(10);
    expect(recommendations.every((rec) => isChampionAvailable(series, rec.champion) && Number.isFinite(rec.twoPlyNetScore))).toBe(true);
    expect(computeGambitRecommendations(series, 0)).toEqual([]);
    expect(computeGambitRecommendations(series, -1)).toEqual([]);
    expect(computeBaitOptions(series)).toEqual([]);
    expect(Number.isFinite(simulateFlexShock(series, 'Aurora', 'TOP').stressDeltaBlue)).toBe(true);
  });

  it('does not propose bait after the current draft is complete', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    for (const champion of CHAMPION_CATALOG.slice(0, 20)) {
      expect(applyDraftAction(series, champion.name)).not.toBeNull();
    }
    expect(computeGambitRecommendations(series)).toEqual([]);
    expect(computeBaitOptions(series)).toEqual([]);
    expect(autoCompleteCurrentGame(series)).toBe(0);
  });

  it('uses existing drafted roles in both sides of the Flex Shock stress comparison', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    for (const champion of CHAMPION_CATALOG.slice(0, 6)) applyDraftAction(series, champion.name);
    applyDraftAction(series, 'Azir', 'MID');
    applyDraftAction(series, 'Rell', 'SUP');
    const vault = new Set(getFearlessVault(series).keys());
    const used = getCurrentGameUsedSet(series);
    const after = new Set([...used, 'aurora']);
    const blueRoles = getDraftedRolesForSide(series, 'blue');
    const redRoles = getDraftedRolesForSide(series, 'red');
    const stress = (team: typeof series.teamA, usedSet: Set<string>, roles: typeof blueRoles) =>
      getAverageStress(evaluateTeamPoolCliffs(team, vault, usedSet, roles));
    const result = simulateFlexShock(series, 'Aurora', 'MID');
    expect(result.stressDeltaBlue).toBe(Number((stress(series.teamA, after, blueRoles) - stress(series.teamA, used, blueRoles)).toFixed(1)));
    expect(result.stressDeltaRed).toBe(Number((stress(series.teamB, after, new Set([...redRoles, 'MID'])) - stress(series.teamB, used, redRoles)).toFixed(1)));
  });

  it('handles exhausted comfort pools and unavailable counterpicks in Game 5', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    const midPool = series.teamB.players.find((player) => player.role === 'MID')!.championPool;
    const names = [...new Set([
      ...midPool.map((entry) => entry.champion),
      ...CHAMPION_CATALOG.filter((champion) => champion.roles.includes('TOP')).map((champion) => champion.name),
      ...CHAMPION_CATALOG.map((champion) => champion.name),
    ])];
    let pickIndex = 0;
    for (let game = 0; game < 4; game += 1) {
      series.currentGameIndex = game;
      for (const step of PRO_DRAFT_ORDER) {
        const champion = step.type === 'pick' ? names[pickIndex++] : `Unused ban ${game}-${step.index}`;
        expect(applyDraftAction(series, champion)).not.toBeNull();
      }
    }
    series.currentGameIndex = 4;
    const vault = new Set(getFearlessVault(series).keys());
    expect(vault.size).toBe(40);
    const mid = evaluateTeamPoolCliffs(series.teamB, vault, new Set()).find((cliff) => cliff.role === 'MID')!;
    expect(mid.remainingComfort).toBe(0);
    expect(mid.severity).toBe('CLIFF');
    expect(computeBaitOptions(series)).toEqual([]);
    const recommendations = computeGambitRecommendations(series);
    expect(recommendations.length).toBeGreaterThan(0);
    expect(recommendations.every((rec) => isChampionAvailable(series, rec.champion) && Number.isFinite(rec.seriesLeverageDelta))).toBe(true);
    expect(simulateFlexShock(series, 'Aurora', 'TOP').counterResponses).toEqual([]);
    for (let step = 0; step < 19; step += 1) {
      const champion = CHAMPION_CATALOG.find((candidate) => isChampionAvailable(series, candidate.name));
      expect(champion).toBeDefined();
      expect(applyDraftAction(series, champion!.name)).not.toBeNull();
    }
    const lastRecommendations = computeGambitRecommendations(series);
    expect(lastRecommendations.length).toBeGreaterThan(0);
    expect(lastRecommendations.every((rec) => rec.anticipatedReply === undefined)).toBe(true);
    expect(series.games[4].actions).toHaveLength(19);
    expect(autoCompleteCurrentGame(series)).toBe(1);
    expect(series.games[4].completed).toBe(true);
  });

  it('escapes SVG text and preserves Unicode when shortening team names', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    const macro = { ...synthesizeMacroScript(series), tempoLean: 'BLUE EARLY' as const };
    const svg = renderMacroTimelineSvg(macro, 'a&<b>"', 'Red');
    expect(svg).toContain('A&amp;&lt;B&gt;&quot;');
    expect(svg).not.toContain('A&<B>"');
    expect(renderMacroTimelineSvg(macro, 'ABCDEFG😀', 'Red')).toContain('ABCDEFG😀');
    expect(renderMacroTimelineSvg(macro, 'ﬃﬃﬃﬃﬃﬃﬃﬃ', 'Red')).toContain('>FFIFFIFF</text>');
    const unsafeLane = { ...macro, diveTargetLane: '<script>' as typeof macro.diveTargetLane };
    expect(renderMacroTimelineSvg(unsafeLane, 'Blue', 'Red')).toContain('&lt;SCRIPT&gt;');
    expect(renderMacroTimelineSvg(unsafeLane, 'Blue', 'Red')).not.toContain('<SCRIPT>');
  });

  it('synthesizes coherent 0-15 min macro script after drafting a game', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[2], 'BO5');
    autoCompleteCurrentGame(series);
    const macro = synthesizeMacroScript(series);
    expect(macro.seriesWinProbBlue).toBeGreaterThanOrEqual(18);
    expect(macro.seriesWinProbBlue).toBeLessThanOrEqual(82);
    expect(['TOP', 'MID', 'BOT']).toContain(macro.diveTargetLane);
    expect(macro.winConditions.blue.length).toBeGreaterThan(10);
  });
});
