import { describe, expect, it } from 'vitest';
import { SYNTHETIC_TEAMS } from '../src/data/syntheticTeams';
import {
  advanceToNextGame,
  applyDraftAction,
  createSeriesState,
  getFearlessVault,
  isChampionAvailable,
  PRO_DRAFT_ORDER,
  swapCurrentGameSides,
  undoDraftAction,
} from '../src/engine/draftState';
import { autoCompleteCurrentGame } from '../src/engine/gambitEngine';

describe('Hard Fearless Draft State Machine', () => {
  it('follows authentic 20-step pro draft order and supports undo & side swap', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    expect(PRO_DRAFT_ORDER.length).toBe(20);

    const first = applyDraftAction(series, 'Skarner');
    expect(first?.side).toBe('blue');
    expect(first?.type).toBe('ban');

    const undone = undoDraftAction(series);
    expect(undone?.champion).toBe('Skarner');
    expect(isChampionAvailable(series, 'Skarner')).toBe(true);

    const prevBlue = series.games[0].blueTeamId;
    swapCurrentGameSides(series);
    expect(series.games[0].blueTeamId).not.toBe(prevBlue);
  });

  it('locks all 10 picked champions permanently in the Hard Fearless Vault for Games 2-5', () => {
    const series = createSeriesState(SYNTHETIC_TEAMS[0], SYNTHETIC_TEAMS[1], 'BO5');
    const steps = autoCompleteCurrentGame(series);
    expect(steps).toBe(20);
    expect(series.games[0].completed).toBe(true);

    expect(advanceToNextGame(series)).toBe(true);
    const vault = getFearlessVault(series);
    expect(vault.size).toBe(10);

    for (const locked of vault.values()) {
      expect(isChampionAvailable(series, locked.champion)).toBe(false);
    }

    // Complete Game 2 -> Game 3 should lock 20 unique champions
    autoCompleteCurrentGame(series);
    expect(advanceToNextGame(series)).toBe(true);
    expect(getFearlessVault(series).size).toBe(20);
  });
});
