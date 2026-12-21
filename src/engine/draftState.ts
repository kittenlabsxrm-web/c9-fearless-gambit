import { resolveChampion } from './champions';
import type {
  DraftSlotAction,
  DraftStepDef,
  GameDraftState,
  Role,
  SeriesFormat,
  SeriesState,
  Side,
  TeamProfile,
  VaultLockInfo,
} from './types';

// Standard 20-step pro League of Legends draft order
export const PRO_DRAFT_ORDER: DraftStepDef[] = [
  // Phase 1 Bans (6)
  { index: 0, phase: 1, side: 'blue', type: 'ban', slotIndex: 0 },
  { index: 1, phase: 1, side: 'red', type: 'ban', slotIndex: 0 },
  { index: 2, phase: 1, side: 'blue', type: 'ban', slotIndex: 1 },
  { index: 3, phase: 1, side: 'red', type: 'ban', slotIndex: 1 },
  { index: 4, phase: 1, side: 'blue', type: 'ban', slotIndex: 2 },
  { index: 5, phase: 1, side: 'red', type: 'ban', slotIndex: 2 },
  // Phase 1 Picks (6)
  { index: 6, phase: 1, side: 'blue', type: 'pick', slotIndex: 0 },
  { index: 7, phase: 1, side: 'red', type: 'pick', slotIndex: 0 },
  { index: 8, phase: 1, side: 'red', type: 'pick', slotIndex: 1 },
  { index: 9, phase: 1, side: 'blue', type: 'pick', slotIndex: 1 },
  { index: 10, phase: 1, side: 'blue', type: 'pick', slotIndex: 2 },
  { index: 11, phase: 1, side: 'red', type: 'pick', slotIndex: 2 },
  // Phase 2 Bans (4)
  { index: 12, phase: 2, side: 'red', type: 'ban', slotIndex: 3 },
  { index: 13, phase: 2, side: 'blue', type: 'ban', slotIndex: 3 },
  { index: 14, phase: 2, side: 'red', type: 'ban', slotIndex: 4 },
  { index: 15, phase: 2, side: 'blue', type: 'ban', slotIndex: 4 },
  // Phase 2 Picks (4)
  { index: 16, phase: 2, side: 'red', type: 'pick', slotIndex: 3 },
  { index: 17, phase: 2, side: 'blue', type: 'pick', slotIndex: 3 },
  { index: 18, phase: 2, side: 'blue', type: 'pick', slotIndex: 4 },
  { index: 19, phase: 2, side: 'red', type: 'pick', slotIndex: 4 },
];

export function createSeriesState(
  blueTeam: TeamProfile,
  redTeam: TeamProfile,
  format: SeriesFormat = 'BO5',
): SeriesState {
  const totalGames = format === 'BO5' ? 5 : 3;
  const games: GameDraftState[] = [];
  for (let i = 0; i < totalGames; i += 1) {
    // Alternate sides naturally per game (user can swap anytime)
    const even = i % 2 === 0;
    games.push({
      gameNumber: i + 1,
      blueTeamId: even ? blueTeam.id : redTeam.id,
      redTeamId: even ? redTeam.id : blueTeam.id,
      actions: [],
      completed: false,
    });
  }
  return {
    format,
    teamA: blueTeam,
    teamB: redTeam,
    currentGameIndex: 0,
    games,
  };
}

export function getTeamById(series: SeriesState, teamId: string): TeamProfile {
  return series.teamA.id === teamId ? series.teamA : series.teamB;
}

export function getCurrentGame(series: SeriesState): GameDraftState {
  return series.games[series.currentGameIndex];
}

export function getSideTeams(series: SeriesState, gameIndex = series.currentGameIndex): {
  blue: TeamProfile;
  red: TeamProfile;
} {
  const g = series.games[gameIndex];
  return {
    blue: getTeamById(series, g.blueTeamId),
    red: getTeamById(series, g.redTeamId),
  };
}

export function getActiveStep(series: SeriesState): DraftStepDef | null {
  const game = getCurrentGame(series);
  if (game.actions.length >= PRO_DRAFT_ORDER.length) return null;
  return PRO_DRAFT_ORDER[game.actions.length];
}

/**
 * Hard Fearless Draft Vault: every champion picked by EITHER team
 * in games strictly prior to `upToGameIndex` is permanently locked out.
 */
export function getFearlessVault(
  series: SeriesState,
  upToGameIndex = series.currentGameIndex,
): Map<string, VaultLockInfo> {
  const vault = new Map<string, VaultLockInfo>();
  for (let gi = 0; gi < Math.min(upToGameIndex, series.games.length); gi += 1) {
    const game = series.games[gi];
    for (const act of game.actions) {
      if (act.type === 'pick') {
        const teamId = act.side === 'blue' ? game.blueTeamId : game.redTeamId;
        const teamName = getTeamById(series, teamId).name;
        const key = act.champion.toLowerCase();
        if (!vault.has(key)) {
          vault.set(key, {
            champion: act.champion,
            lockedInGame: game.gameNumber,
            lockedBySide: act.side,
            lockedByTeamName: teamName,
          });
        }
      }
    }
  }
  return vault;
}

export function getCurrentGameUsedSet(series: SeriesState): Set<string> {
  const game = getCurrentGame(series);
  const used = new Set<string>();
  for (const act of game.actions) {
    used.add(act.champion.toLowerCase());
  }
  return used;
}

export function isChampionAvailable(series: SeriesState, champName: string): boolean {
  const key = champName.toLowerCase();
  const vault = getFearlessVault(series);
  if (vault.has(key)) return false;
  if (getCurrentGameUsedSet(series).has(key)) return false;
  return true;
}

export function getDraftedRolesForSide(series: SeriesState, side: Side): Set<Role> {
  const game = getCurrentGame(series);
  const roles = new Set<Role>();
  for (const act of game.actions) {
    if (act.type === 'pick' && act.side === side && act.assignedRole) {
      roles.add(act.assignedRole);
    }
  }
  return roles;
}

function inferBestOpenRole(series: SeriesState, side: Side, champName: string): Role {
  const def = resolveChampion(champName);
  const taken = getDraftedRolesForSide(series, side);
  for (const r of def.roles) {
    if (!taken.has(r)) return r;
  }
  const allRoles: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];
  return allRoles.find((r) => !taken.has(r)) ?? def.roles[0];
}

export function applyDraftAction(
  series: SeriesState,
  champName: string,
  assignedRole?: Role,
): DraftSlotAction | null {
  const step = getActiveStep(series);
  if (!step) return null;
  if (!isChampionAvailable(series, champName)) return null;

  const game = getCurrentGame(series);
  const action: DraftSlotAction = {
    stepIndex: step.index,
    side: step.side,
    type: step.type,
    champion: champName,
    assignedRole: step.type === 'pick' ? (assignedRole ?? inferBestOpenRole(series, step.side, champName)) : undefined,
  };
  game.actions.push(action);
  game.completed = game.actions.length >= PRO_DRAFT_ORDER.length;
  return action;
}

export function undoDraftAction(series: SeriesState): DraftSlotAction | null {
  const game = getCurrentGame(series);
  if (game.actions.length === 0) return null;
  const removed = game.actions.pop() ?? null;
  game.completed = false;
  return removed;
}

export function swapCurrentGameSides(series: SeriesState): void {
  const game = getCurrentGame(series);
  const prevBlue = game.blueTeamId;
  game.blueTeamId = game.redTeamId;
  game.redTeamId = prevBlue;
}

export function advanceToNextGame(series: SeriesState): boolean {
  if (series.currentGameIndex + 1 >= series.games.length) return false;
  series.currentGameIndex += 1;
  return true;
}

export function setGameIndex(series: SeriesState, index: number): void {
  if (index >= 0 && index < series.games.length) {
    series.currentGameIndex = index;
  }
}

export function getSidePicks(game: GameDraftState, side: Side): DraftSlotAction[] {
  return game.actions.filter((a) => a.side === side && a.type === 'pick');
}

export function getSideBans(game: GameDraftState, side: Side): DraftSlotAction[] {
  return game.actions.filter((a) => a.side === side && a.type === 'ban');
}
