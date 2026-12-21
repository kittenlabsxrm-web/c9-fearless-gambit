import { resolveChampion } from './champions';
import { getCurrentGame, getCurrentGameUsedSet, getFearlessVault, getSidePicks, getSideTeams } from './draftState';
import { evaluateTeamPoolCliffs, getAverageStress } from './poolCliff';
import type { MacroScript, SeriesState, Side } from './types';

function averagePower(champs: string[], field: 'earlyPower' | 'midPower' | 'latePower'): number {
  if (champs.length === 0) return 6.5;
  const total = champs.reduce((sum, name) => sum + resolveChampion(name)[field], 0);
  return total / champs.length;
}

export function synthesizeMacroScript(series: SeriesState): MacroScript {
  const { blue, red } = getSideTeams(series);
  const game = getCurrentGame(series);
  const bluePicks = getSidePicks(game, 'blue').map((a) => a.champion);
  const redPicks = getSidePicks(game, 'red').map((a) => a.champion);

  const blueEarly = averagePower(bluePicks, 'earlyPower');
  const redEarly = averagePower(redPicks, 'earlyPower');
  const blueLate = averagePower(bluePicks, 'latePower');
  const redLate = averagePower(redPicks, 'latePower');
  const blueMid = averagePower(bluePicks, 'midPower');
  const redMid = averagePower(redPicks, 'midPower');

  const draftPowerBlue = Number(((blueEarly * 0.32 + blueMid * 0.38 + blueLate * 0.3) * 10).toFixed(1));
  const draftPowerRed = Number(((redEarly * 0.32 + redMid * 0.38 + redLate * 0.3) * 10).toFixed(1));

  // Include Fearless pool reserve health in Bo5 probability
  const vaultKeys = new Set(getFearlessVault(series).keys());
  const usedKeys = getCurrentGameUsedSet(series);
  const stressBlue = getAverageStress(evaluateTeamPoolCliffs(blue, vaultKeys, usedKeys));
  const stressRed = getAverageStress(evaluateTeamPoolCliffs(red, vaultKeys, usedKeys));

  const sideDiff = (blue.blueWinRate - red.redWinRate) * 26;
  const draftDiff = (draftPowerBlue - draftPowerRed) * 0.45;
  const stressDiff = (stressRed - stressBlue) * 0.14;
  const seriesWinProbBlue = Math.round(Math.max(18, Math.min(82, 51 + sideDiff + draftDiff + stressDiff)));

  const earlyDelta = blueEarly - redEarly;
  const tempoLean: MacroScript['tempoLean'] =
    earlyDelta > 0.55 ? 'BLUE EARLY' : earlyDelta < -0.55 ? 'RED EARLY' : 'EVEN SCALING';

  const vgScore = Math.round(
    50 + (blue.macro.voidgrubRate - red.macro.voidgrubRate) * 55 + earlyDelta * 4,
  );
  const vgSide: Side = vgScore >= 50 ? 'blue' : 'red';

  const drScore = Math.round(
    50 + (blue.macro.drakeRate - red.macro.drakeRate) * 55 + (blueEarly - redEarly) * 2.5,
  );
  const drSide: Side = drScore >= 50 ? 'blue' : 'red';

  const hrScore = Math.round(
    50 + (blue.macro.heraldRate - red.macro.heraldRate) * 50 + (blueMid - redMid) * 4,
  );
  const hrSide: Side = hrScore >= 50 ? 'blue' : 'red';

  // Pick dive target lane from team first-tower bias blend
  const laneScores: Array<{ lane: 'TOP' | 'MID' | 'BOT'; value: number }> = [
    { lane: 'TOP', value: blue.macro.firstTowerBias.TOP + red.macro.firstTowerBias.TOP },
    { lane: 'MID', value: blue.macro.firstTowerBias.MID + red.macro.firstTowerBias.MID },
    { lane: 'BOT', value: blue.macro.firstTowerBias.BOT + red.macro.firstTowerBias.BOT },
  ];
  laneScores.sort((a, b) => b.value - a.value);
  const diveTargetLane = laneScores[0].lane;

  const diveReason =
    diveTargetLane === 'TOP'
      ? `Both rosters skew early plates top (${Math.round(blue.macro.firstTowerBias.TOP * 100)}% vs ${Math.round(red.macro.firstTowerBias.TOP * 100)}%). Expect 05:00-07:00 Voidgrub-to-Top dive setup.`
      : diveTargetLane === 'BOT'
        ? `Heavy bot-side first-tower gravity (${Math.round(blue.macro.firstTowerBias.BOT * 100)}% vs ${Math.round(red.macro.firstTowerBias.BOT * 100)}%). Track level-3/6 3v2 dive timers.`
        : `Mid-first tempo profile (${Math.round(blue.macro.firstTowerBias.MID * 100)}% vs ${Math.round(red.macro.firstTowerBias.MID * 100)}%). First Herald unlock opens map cross-turns.`;

  const junglePathForecast =
    tempoLean === 'BLUE EARLY'
      ? `03:30: ${blue.name} can invade opposite quadrant and contest River Scuttle on tempo toward ${diveTargetLane}.`
      : tempoLean === 'RED EARLY'
        ? `03:30: ${red.name} holds early duel priority. ${blue.name} should cross-map away from strong side toward ${diveTargetLane}.`
        : '03:30: Balanced early lanes. Both junglers likely full-clear into contested first crab and neutral setup.';

  const blueWinCond =
    blueLate > redLate + 0.6
      ? `Absorb early dives, trade objectives cleanly, and force front-to-back teamfights past 25:00.`
      : blueEarly > redEarly + 0.6
        ? `Snowball ${diveTargetLane} plates, stack early Voidgrubs, and close out before opponent scaling hits.`
        : `Play through ${blue.name}'s stronger ${vgSide === 'blue' ? 'Voidgrub' : 'Dragon'} timer and protect Flex pick parity.`;

  const redWinCond =
    redLate > blueLate + 0.6
      ? `Concede non-soul neutrals, delay side-lane collapses, and spike at 3-item teamfights.`
      : redEarly > blueEarly + 0.6
        ? `Force early river skirmishes, punish ${diveTargetLane} wave crashes, and deny enemy scaling tempo.`
        : `Mirror cross-map tempo around ${drSide === 'red' ? 'First Drake' : 'Rift Herald'} while protecting remaining role pools.`;

  return {
    seriesWinProbBlue,
    draftPowerBlue,
    draftPowerRed,
    tempoLean,
    junglePathForecast,
    voidgrubEdge: {
      side: vgSide,
      label: `${vgSide === 'blue' ? blue.name : red.name} (${Math.min(78, Math.max(51, vgSide === 'blue' ? vgScore : 100 - vgScore))}%)`,
      score: vgScore,
    },
    drakeEdge: {
      side: drSide,
      label: `${drSide === 'blue' ? blue.name : red.name} (${Math.min(78, Math.max(51, drSide === 'blue' ? drScore : 100 - drScore))}%)`,
      score: drScore,
    },
    heraldEdge: {
      side: hrSide,
      label: `${hrSide === 'blue' ? blue.name : red.name} (${Math.min(78, Math.max(51, hrSide === 'blue' ? hrScore : 100 - hrScore))}%)`,
      score: hrScore,
    },
    diveTargetLane,
    diveReason,
    winConditions: {
      blue: blueWinCond,
      red: redWinCond,
    },
  };
}
