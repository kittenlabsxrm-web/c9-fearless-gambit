import type { TeamScoutingBundle } from '../engine/types';
import { logger } from '../utils/logger';
import { SYNTHETIC_BUNDLE } from './syntheticTeams';

export async function loadTeamProfiles(): Promise<{
  localGridBundle: TeamScoutingBundle | null;
  activeBundle: TeamScoutingBundle;
}> {
  try {
    const res = await fetch('/__local-grid-profiles', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as TeamScoutingBundle;
      if (data && Array.isArray(data.teams) && data.teams.length >= 2) {
        logger.info('data', 'local_grid_loaded', {
          teams: data.teams.length,
          source: data.source,
          corpusStats: data.corpusStats,
        });
        return { localGridBundle: data, activeBundle: data };
      }
    }
  } catch {
    // Public static host or missing dev middleware falls back seamlessly
  }

  logger.info('data', 'synthetic_demo_loaded', { teams: SYNTHETIC_BUNDLE.teams.length });
  return { localGridBundle: null, activeBundle: SYNTHETIC_BUNDLE };
}
