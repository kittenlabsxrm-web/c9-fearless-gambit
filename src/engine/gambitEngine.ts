import { getAllKnownChampions, resolveChampion } from './champions';
import {
  applyDraftAction,
  getActiveStep,
  getCurrentGame,
  getCurrentGameUsedSet,
  getDraftedRolesForSide,
  getFearlessVault,
  getSidePicks,
  getSideTeams,
  isChampionAvailable,
} from './draftState';
import { evaluateTeamPoolCliffs, getAverageStress } from './poolCliff';
import type {
  BaitOption,
  FlexShockResult,
  GambitRecommendation,
  GambitTag,
  Role,
  SeriesState,
  Side,
  TeamProfile,
} from './types';

/**
 * Empirical Bayes shrinkage estimator preventing small-sample 1-game 100% WR
 * noise from outranking established 10+ game pro signatures.
 */
export function shrinkWinRate(
  wins: number,
  games: number,
  priorMean = 0.5,
  priorStrength = 6,
): number {
  const safeGames = Math.max(0, games);
  const safeWins = Math.max(0, Math.min(safeGames, wins));
  return Number(((safeWins + priorMean * priorStrength) / (safeGames + priorStrength)).toFixed(3));
}

function getChampionMastery(team: TeamProfile, champName: string): { score: number; role: Role | null; games: number; winRate: number; ebWinRate: number } {
  const key = champName.toLowerCase();
  let best = { score: 0, role: null as Role | null, games: 0, winRate: 0.5, ebWinRate: 0.5 };
  for (const player of team.players) {
    const entry = player.championPool.find((e) => e.champion.toLowerCase() === key);
    if (entry) {
      const ebWinRate = shrinkWinRate(entry.winRate * entry.games, entry.games);
      const score = Math.min(35, entry.games * 3.4 + ebWinRate * 16);
      if (score > best.score) {
        best = { score, role: player.role, games: entry.games, winRate: entry.winRate, ebWinRate };
      }
    }
  }
  return best;
}

function getAllRosterChampNames(teamA: TeamProfile, teamB: TeamProfile): string[] {
  const names: string[] = [];
  for (const t of [teamA, teamB]) {
    names.push(...t.priorityBans);
    for (const p of t.players) {
      names.push(...p.championPool.map((e) => e.champion));
    }
  }
  return names;
}

export function computeGambitRecommendations(
  series: SeriesState,
  limit = 5,
  enableLookahead = true,
): GambitRecommendation[] {
  if (!(limit > 0)) return [];
  const step = getActiveStep(series);
  if (!step) return [];

  const { blue, red } = getSideTeams(series);
  const activeSide: Side = step.side;
  const oppSide: Side = activeSide === 'blue' ? 'red' : 'blue';
  const activeTeam = activeSide === 'blue' ? blue : red;
  const oppTeam = activeSide === 'blue' ? red : blue;

  const game = getCurrentGame(series);
  const vault = getFearlessVault(series);
  const vaultKeys = new Set(vault.keys());
  const usedKeys = getCurrentGameUsedSet(series);
  const activeDraftedRoles = getDraftedRolesForSide(series, activeSide);
  const oppDraftedRoles = getDraftedRolesForSide(series, oppSide);
  const activePicks = getSidePicks(game, activeSide).map((a) => a.champion);
  const oppPicks = getSidePicks(game, oppSide).map((a) => a.champion);

  const oppCliffsBefore = evaluateTeamPoolCliffs(oppTeam, vaultKeys, usedKeys, oppDraftedRoles);
  const oppStressBefore = getAverageStress(oppCliffsBefore);
  const gamesLeft = Math.max(1, series.games.length - series.currentGameIndex);

  const catalog = getAllKnownChampions(getAllRosterChampNames(blue, red));
  const candidates: GambitRecommendation[] = [];

  for (const def of catalog) {
    if (!isChampionAvailable(series, def.name)) continue;

    const myMastery = getChampionMastery(activeTeam, def.name);
    const oppMastery = getChampionMastery(oppTeam, def.name);
    const primaryRole = myMastery.role ?? def.roles[0];

    // If picking, softly prefer open roles
    const roleAlreadyFilled = step.type === 'pick' && activeDraftedRoles.has(primaryRole);

    let immediateScore = 40;
    if (step.type === 'pick') {
      immediateScore = 38 + myMastery.score + (def.earlyPower + def.midPower + def.latePower) * 1.15;
      // Synergy bonus with already picked allies
      for (const ally of activePicks) {
        if (def.synergies.includes(ally)) immediateScore += 7.5;
      }
      // Counter bonus vs opponent picks
      for (const foe of oppPicks) {
        if (def.counters.includes(foe)) immediateScore += 8.5;
      }
      if (roleAlreadyFilled) {
        const hasOpenFlex = def.roles.some((r) => !activeDraftedRoles.has(r));
        immediateScore -= hasOpenFlex ? 4 : 38;
      }
    } else {
      // Ban step: deny opponent signatures & priority bans
      const prioBonus = oppTeam.priorityBans.includes(def.name) ? 16 : 0;
      immediateScore = 36 + oppMastery.score * 1.4 + prioBonus;
      for (const ally of activePicks) {
        if (def.counters.includes(ally)) immediateScore += 10;
      }
      if (oppMastery.role && oppDraftedRoles.has(oppMastery.role)) {
        immediateScore -= 28;
      }
    }

    // Pinch Cliff score: how much harder does removing this champion squeeze opponent's pool?
    const simulatedUsed = new Set(usedKeys);
    simulatedUsed.add(def.name.toLowerCase());
    const oppCliffsAfter = evaluateTeamPoolCliffs(oppTeam, vaultKeys, simulatedUsed, oppDraftedRoles);
    const oppStressAfter = getAverageStress(oppCliffsAfter);
    const cliffJumps = oppCliffsAfter.filter(
      (after, idx) => after.severity === 'CLIFF' && oppCliffsBefore[idx].severity !== 'CLIFF',
    ).length;

    const pinchScore = Math.min(
      36,
      Math.max(0, (oppStressAfter - oppStressBefore) * 4.2 + cliffJumps * 18 + (oppMastery.games >= 3 ? 6 : 0)),
    );

    // Flex shield bonus in Phase 1 picks
    const isFlex = def.roles.length > 1;
    const flexScore = step.type === 'pick' && step.phase === 1 && isFlex ? 14 + (def.roles.length - 2) * 5 : isFlex ? 5 : 0;

    const totalScore = Math.round(immediateScore + pinchScore * 0.85 + flexScore * 0.65);

    // Translate into projected Bo5 series leverage delta (%)
    const seriesLeverageDelta = Number(
      Math.max(-1.8, Math.min(9.4, ((pinchScore * 0.14 + flexScore * 0.08 + (myMastery.score * 0.06)) * (0.55 + gamesLeft * 0.12)))).toFixed(1),
    );

    let tag: GambitTag = 'META ANCHOR';
    let rationale = '';

    if (cliffJumps > 0 || pinchScore >= 18) {
      tag = 'PINCH CLIFF';
      const squeezedRole = oppMastery.role ?? def.roles[0];
      rationale = `${step.type === 'ban' ? 'Banning' : 'Denying'} ${def.name} squeezes ${oppTeam.name} ${squeezedRole} pool toward cliff depth across the remaining ${gamesLeft} game(s).`;
    } else if (step.type === 'ban' && oppMastery.games >= 3) {
      tag = 'DENY SIGNATURE';
      rationale = `${oppTeam.name} leans on ${def.name} (${oppMastery.games}g, ${Math.round(oppMastery.ebWinRate * 100)}% EB WR).`;
    } else if (isFlex && step.type === 'pick' && step.phase === 1) {
      tag = 'FLEX SHIELD';
      rationale = `Hides lane identity across ${def.roles.join('/')} while keeping counter-pick flexibility open.`;
    } else if (myMastery.games >= 2) {
      tag = 'META ANCHOR';
      rationale = `High comfort anchor (${myMastery.games}g, ${Math.round(myMastery.ebWinRate * 100)}% EB WR) with strong curve stability.`;
    } else {
      tag = 'META ANCHOR';
      rationale = `Balanced draft fit (${def.archetypes.slice(0, 2).join(', ')}) preserving later-game Fearless depth.`;
    }

    candidates.push({
      champion: def.name,
      primaryRole,
      flexRoles: def.roles,
      totalScore,
      immediateScore: Math.round(immediateScore),
      pinchScore: Math.round(pinchScore),
      flexScore: Math.round(flexScore),
      ebWinRate: step.type === 'ban' ? oppMastery.ebWinRate : myMastery.ebWinRate,
      twoPlyNetScore: totalScore,
      seriesLeverageDelta,
      tag,
      rationale,
    });
  }

  candidates.sort((a, b) => b.totalScore - a.totalScore);

  // 2-Ply Expectimax lookahead on top 8 candidates (skipped when called at depth > 0)
  const topSlice = candidates.slice(0, Math.min(8, candidates.length));
  if (enableLookahead && topSlice.length > 0) {
    for (const cand of topSlice) {
      const cloned: SeriesState = {
        ...series,
        games: series.games.map((g, idx) =>
          idx === series.currentGameIndex ? { ...g, actions: [...g.actions] } : g,
        ),
      };
      const applied = applyDraftAction(cloned, cand.champion, cand.primaryRole);
      if (!applied) continue;
      const nextStep = getActiveStep(cloned);
      if (!nextStep) continue;
      const replies = computeGambitRecommendations(cloned, 1, false);
      if (replies.length > 0) {
        const bestReply = replies[0];
        cand.anticipatedReply = {
          champion: bestReply.champion,
          role: bestReply.primaryRole,
          actionType: nextStep.type,
          threatScore: bestReply.totalScore,
        };
        cand.twoPlyNetScore = Math.round(cand.totalScore - bestReply.totalScore * 0.28);
      }
    }
    topSlice.sort((a, b) => b.twoPlyNetScore - a.twoPlyNetScore);
    return [...topSlice, ...candidates.slice(topSlice.length)].slice(0, limit);
  }

  return candidates.slice(0, limit);
}

/**
 * Identifies 1-2 cross-game "BAIT & TRADE" plays where allowing the opponent to burn
 * a high-priority comfort pick in Game 1-2 collapses their reserve pool for Games 3-5.
 */
export function computeBaitOptions(series: SeriesState): BaitOption[] {
  const step = getActiveStep(series);
  if (!step) return [];
  const { blue, red } = getSideTeams(series);
  const oppSide: Side = step.side === 'blue' ? 'red' : 'blue';
  const oppTeam = oppSide === 'blue' ? blue : red;
  const gamesLeft = series.games.length - series.currentGameIndex;
  if (gamesLeft <= 1) return [];

  const vaultKeys = new Set(getFearlessVault(series).keys());
  const usedKeys = getCurrentGameUsedSet(series);
  const oppDraftedRoles = getDraftedRolesForSide(series, oppSide);
  const cliffs = evaluateTeamPoolCliffs(oppTeam, vaultKeys, usedKeys, oppDraftedRoles);

  const options: BaitOption[] = [];
  for (const cliff of cliffs) {
    if (cliff.remainingComfort >= 2 && cliff.topRemaining.length > 0) {
      const signature = cliff.topRemaining[0];
      const def = resolveChampion(signature);
      if (isChampionAvailable(series, signature)) {
        const immediateCostPct = Number((1.1 + (def.midPower / 10) * 1.3).toFixed(1));
        const squeezeBonus = cliff.remainingComfort <= 3 ? 2.1 : cliff.remainingComfort <= 6 ? 1.1 : 0.4;
        const seriesGainPct = Number((2.6 + gamesLeft * 0.85 + squeezeBonus).toFixed(1));
        options.push({
          champion: signature,
          opponentRole: cliff.role,
          opponentPlayer: cliff.playerName,
          immediateCostPct,
          seriesGainPct,
          rationale: `Leave ${signature} open now: if ${oppTeam.name} picks it, ${cliff.playerName} burns their top ${cliff.role} anchor and drops to ${Math.max(1, cliff.remainingComfort - 1)} comfort picks for Games ${series.currentGameIndex + 2}-${series.games.length}.`,
        });
      }
    }
  }

  options.sort((a, b) => b.seriesGainPct - a.seriesGainPct);
  return options.slice(0, 2);
}

/**
 * 30-second Flex Shock What-If Sandbox: simulates the opponent unexpectedly locking
 * a multi-role flex pick and recomputes stress deltas + optimal counter responses.
 */
export function simulateFlexShock(
  series: SeriesState,
  shockChampion: string,
  assumedRole: Role,
): FlexShockResult {
  const { blue, red } = getSideTeams(series);
  const vaultKeys = new Set(getFearlessVault(series).keys());
  const usedBefore = getCurrentGameUsedSet(series);
  const draftedBlue = getDraftedRolesForSide(series, 'blue');
  const draftedRedBefore = getDraftedRolesForSide(series, 'red');

  const blueBefore = getAverageStress(evaluateTeamPoolCliffs(blue, vaultKeys, usedBefore, draftedBlue));
  const redBefore = getAverageStress(evaluateTeamPoolCliffs(red, vaultKeys, usedBefore, draftedRedBefore));

  const usedAfter = new Set(usedBefore);
  usedAfter.add(shockChampion.toLowerCase());
  const draftedRed = new Set(draftedRedBefore);
  draftedRed.add(assumedRole);

  const blueAfter = getAverageStress(evaluateTeamPoolCliffs(blue, vaultKeys, usedAfter, draftedBlue));
  const redAfter = getAverageStress(evaluateTeamPoolCliffs(red, vaultKeys, usedAfter, draftedRed));

  const def = resolveChampion(shockChampion);
  const candidates = getAllKnownChampions().filter(
    (ch) =>
      ch.name.toLowerCase() !== shockChampion.toLowerCase() &&
      ch.roles.includes(assumedRole) &&
      isChampionAvailable(series, ch.name),
  );

  // Favor direct counters or high-stability flex answers
  candidates.sort((a, b) => {
    const aCounter = a.counters.includes(shockChampion) || def.counters.includes(a.name) ? 25 : 0;
    const bCounter = b.counters.includes(shockChampion) || def.counters.includes(b.name) ? 25 : 0;
    const aScore = aCounter + (a.roles.length > 1 ? 8 : 0) + a.midPower;
    const bScore = bCounter + (b.roles.length > 1 ? 8 : 0) + b.midPower;
    return bScore - aScore;
  });

  const counterResponses = candidates.slice(0, 2).map((ch) => ({
    champion: ch.name,
    role: assumedRole,
    reason:
      ch.counters.includes(shockChampion)
        ? `Strong lane answer into ${shockChampion} ${assumedRole} while keeping mid-game scaling.`
        : ch.roles.length > 1
          ? `Flexible ${ch.roles.join('/')} reply that masks your own lane assignment.`
          : `Reliable blind-safe ${assumedRole} stabilizer (${ch.archetypes.slice(0, 2).join(', ')}).`,
  }));

  const stressDeltaBlue = Number((blueAfter - blueBefore).toFixed(1));
  const stressDeltaRed = Number((redAfter - redBefore).toFixed(1));
  const shift = Number(((stressDeltaRed - stressDeltaBlue) * 0.25 + (def.roles.length > 1 ? -1.4 : -0.5)).toFixed(1));

  return {
    champion: shockChampion,
    assumedRole,
    stressDeltaBlue,
    stressDeltaRed,
    seriesLeverageShiftPct: shift,
    headline: `If ${red.name} flexes ${shockChampion} to ${assumedRole}`,
    counterResponses,
  };
}

export function autoCompleteCurrentGame(series: SeriesState): number {
  let applied = 0;
  while (getActiveStep(series) !== null) {
    const recs = computeGambitRecommendations(series, 1);
    if (recs.length === 0) break;
    const act = applyDraftAction(series, recs[0].champion, recs[0].primaryRole);
    if (!act) break;
    applied += 1;
  }
  return applied;
}
