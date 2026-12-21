import { describe, expect, it } from 'vitest';
import { SYNTHETIC_TEAMS } from '../src/data/syntheticTeams';
import { createSeriesState, isChampionAvailable } from '../src/engine/draftState';
import {
  autoCompleteCurrentGame,
  computeBaitOptions,
  computeGambitRecommendations,
  shrinkWinRate,
  simulateFlexShock,
} from '../src/engine/gambitEngine';
import { synthesizeMacroScript } from '../src/engine/macroScript';
import { evaluateTeamPoolCliffs } from '../src/engine/poolCliff';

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
