import type { CliffSeverity, Role, RolePoolCliff, TeamProfile } from './types';

const ALL_ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

export function evaluateTeamPoolCliffs(
  team: TeamProfile,
  vaultedLowerSet: Set<string>,
  currentUsedLowerSet: Set<string>,
  draftedRoles: Set<Role> = new Set(),
): RolePoolCliff[] {
  return ALL_ROLES.map((role) => {
    const player = team.players.find((p) => p.role === role);
    const pool = player?.championPool ?? [];

    const totalComfort = pool.length;
    const lockedList: string[] = [];
    const topRemaining: string[] = [];

    for (const entry of pool) {
      const key = entry.champion.toLowerCase();
      if (vaultedLowerSet.has(key)) {
        lockedList.push(entry.champion);
      } else if (!currentUsedLowerSet.has(key)) {
        topRemaining.push(entry.champion);
      }
    }

    const remainingComfort = topRemaining.length;
    const lockedComfort = lockedList.length;

    // Stress peaks when a role hasn't locked a pick yet and few comfort options remain
    let stressScore = 0;
    if (totalComfort > 0) {
      const depletionRatio = (totalComfort - remainingComfort) / totalComfort;
      const cliffPenalty =
        remainingComfort <= 1 ? 45 : remainingComfort === 2 ? 32 : remainingComfort === 3 ? 16 : 0;
      const relieved = draftedRoles.has(role) ? 0.55 : 1.0;
      stressScore = Math.round(Math.min(100, Math.max(0, (depletionRatio * 68 + cliffPenalty) * relieved)));
    } else {
      stressScore = 50;
    }

    let severity: CliffSeverity = 'SAFE';
    if (remainingComfort <= 2) {
      severity = 'CLIFF';
    } else if (remainingComfort === 3 || stressScore >= 52) {
      severity = 'WARNING';
    }

    return {
      role,
      playerName: player?.name ?? role,
      totalComfort,
      remainingComfort,
      lockedComfort,
      stressScore,
      severity,
      topRemaining: topRemaining.slice(0, 4),
      lockedList,
    };
  });
}

export function getAverageStress(cliffs: RolePoolCliff[]): number {
  if (cliffs.length === 0) return 0;
  return cliffs.reduce((acc, c) => acc + c.stressScore, 0) / cliffs.length;
}
