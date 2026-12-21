import type { PlayerProfile, Role, TeamProfile, TeamScoutingBundle } from '../engine/types';

function makePlayer(role: Role, name: string, champs: Array<[string, number, number]>): PlayerProfile {
  return {
    id: `${name.toLowerCase()}-${role.toLowerCase()}`,
    name,
    role,
    gamesPlayed: champs.reduce((sum, [, g]) => sum + g, 0),
    championPool: champs.map(([champion, games, winRate]) => ({ champion, games, winRate })),
  };
}

export const SYNTHETIC_TEAMS: TeamProfile[] = [
  {
    id: 'demo-c9',
    name: 'Cloud9 Kia (Demo)',
    region: 'LCS',
    source: 'SYNTHETIC_DEMO',
    games: 48,
    winRate: 0.646,
    blueWinRate: 0.68,
    redWinRate: 0.61,
    macro: {
      voidgrubRate: 0.61,
      drakeRate: 0.56,
      heraldRate: 0.58,
      firstTowerBias: { TOP: 0.28, MID: 0.31, BOT: 0.41 },
      feedsSampled: 0,
    },
    priorityBans: ['Skarner', 'Rumble', 'Aurora', 'Kalista'],
    players: [
      makePlayer('TOP', 'CloudTop', [["K'Sante", 10, 0.7], ['Rumble', 8, 0.63], ['Gnar', 7, 0.71], ['Ambessa', 6, 0.67], ['Renekton', 5, 0.6]]),
      makePlayer('JGL', 'SkyJungle', [['Vi', 11, 0.73], ['Xin Zhao', 9, 0.67], ['Skarner', 7, 0.71], ['Sejuani', 6, 0.67], ['Viego', 5, 0.6]]),
      makePlayer('MID', 'CloudMid', [['Azir', 10, 0.7], ['Orianna', 9, 0.67], ['Ahri', 8, 0.75], ['Yone', 6, 0.67], ['Aurora', 5, 0.6]]),
      makePlayer('BOT', 'CloudBot', [['Varus', 11, 0.64], ["Kai'Sa", 9, 0.78], ['Ezreal', 8, 0.63], ['Kalista', 6, 0.67], ['Xayah', 5, 0.6]]),
      makePlayer('SUP', 'CloudSup', [['Rell', 10, 0.7], ['Nautilus', 8, 0.63], ['Rakan', 7, 0.71], ['Renata Glasc', 6, 0.67], ['Braum', 5, 0.6]]),
    ],
  },
  {
    id: 'demo-tl',
    name: 'TL Apex (Demo)',
    region: 'LCS',
    source: 'SYNTHETIC_DEMO',
    games: 46,
    winRate: 0.609,
    blueWinRate: 0.65,
    redWinRate: 0.56,
    macro: {
      voidgrubRate: 0.54,
      drakeRate: 0.63,
      heraldRate: 0.52,
      firstTowerBias: { TOP: 0.24, MID: 0.29, BOT: 0.47 },
      feedsSampled: 0,
    },
    priorityBans: ['Vi', 'Varus', 'Rell', 'Azir'],
    players: [
      makePlayer('TOP', 'ApexTop', [['Jax', 9, 0.67], ["K'Sante", 8, 0.63], ['Gnar', 7, 0.57], ['Aatrox', 6, 0.67], ['Ornn', 5, 0.6]]),
      makePlayer('JGL', 'ApexJgl', [['Sejuani', 10, 0.7], ['Skarner', 9, 0.67], ['Maokai', 7, 0.57], ['Nocturne', 6, 0.5], ['Wukong', 5, 0.6]]),
      makePlayer('MID', 'ApexMid', [['Taliyah', 9, 0.67], ['Orianna', 8, 0.63], ['Corki', 7, 0.57], ['Azir', 6, 0.5], ['Viktor', 5, 0.6]]),
      makePlayer('BOT', 'ApexBot', [['Ezreal', 10, 0.6], ['Ashe', 9, 0.67], ['Varus', 8, 0.63], ['Jhin', 6, 0.5], ['Zeri', 5, 0.6]]),
      makePlayer('SUP', 'ApexSup', [['Leona', 9, 0.67], ['Braum', 8, 0.63], ['Alistar', 7, 0.57], ['Poppy', 5, 0.6], ['Rell', 5, 0.6]]),
    ],
  },
  {
    id: 'demo-g2',
    name: 'G2 Storm (Demo)',
    region: 'LEC',
    source: 'SYNTHETIC_DEMO',
    games: 44,
    winRate: 0.659,
    blueWinRate: 0.69,
    redWinRate: 0.62,
    macro: {
      voidgrubRate: 0.64,
      drakeRate: 0.54,
      heraldRate: 0.66,
      firstTowerBias: { TOP: 0.39, MID: 0.32, BOT: 0.29 },
      feedsSampled: 0,
    },
    priorityBans: ['Azir', 'Poppy', 'Renata Glasc', 'Varus'],
    players: [
      makePlayer('TOP', 'StormTop', [['Gragas', 8, 0.75], ['Jayce', 7, 0.71], ['Rumble', 7, 0.57], ['Ambessa', 6, 0.67], ['Sion', 5, 0.6]]),
      makePlayer('JGL', 'StormJgl', [['Lee Sin', 9, 0.67], ['Viego', 8, 0.63], ['Nidalee', 7, 0.71], ['Zyra', 6, 0.67], ['Brand', 5, 0.6]]),
      makePlayer('MID', 'StormMid', [['Sylas', 9, 0.78], ['Ahri', 8, 0.63], ['Aurora', 7, 0.71], ['Akali', 6, 0.67], ['LeBlanc', 5, 0.6]]),
      makePlayer('BOT', 'StormBot', [["Kai'Sa", 9, 0.67], ['Kalista', 8, 0.75], ['Draven', 6, 0.67], ['Jhin', 6, 0.5], ['Caitlyn', 5, 0.6]]),
      makePlayer('SUP', 'StormSup', [['Neeko', 8, 0.75], ['Bard', 7, 0.71], ['Rakan', 7, 0.57], ['Nautilus', 6, 0.67], ['Blitzcrank', 5, 0.6]]),
    ],
  },
  {
    id: 'demo-gen',
    name: 'GEN Vanguard (Demo)',
    region: 'LCK',
    source: 'SYNTHETIC_DEMO',
    games: 50,
    winRate: 0.72,
    blueWinRate: 0.76,
    redWinRate: 0.68,
    macro: {
      voidgrubRate: 0.62,
      drakeRate: 0.68,
      heraldRate: 0.61,
      firstTowerBias: { TOP: 0.31, MID: 0.35, BOT: 0.34 },
      feedsSampled: 0,
    },
    priorityBans: ['Kalista', 'Aurora', 'Rumble', 'Poppy'],
    players: [
      makePlayer('TOP', 'VanTop', [["K'Sante", 12, 0.75], ['Rumble', 10, 0.7], ['Gwen', 7, 0.71], ['Jax', 6, 0.67], ['Ornn', 5, 0.8]]),
      makePlayer('JGL', 'VanJgl', [['Skarner', 11, 0.73], ['Maokai', 9, 0.67], ['Sejuani', 8, 0.75], ['Nidalee', 6, 0.67], ['Vi', 5, 0.6]]),
      makePlayer('MID', 'VanMid', [['Corki', 10, 0.8], ['Azir', 10, 0.7], ['Orianna', 9, 0.78], ['Viktor', 7, 0.71], ['Yone', 6, 0.67]]),
      makePlayer('BOT', 'VanBot', [['Varus', 10, 0.7], ['Ezreal', 9, 0.78], ['Zeri', 8, 0.75], ['Jinx', 7, 0.71], ['Ashe', 6, 0.67]]),
      makePlayer('SUP', 'VanSup', [['Rell', 10, 0.7], ['Braum', 9, 0.78], ['Lulu', 7, 0.71], ['Alistar', 6, 0.67], ['Renata Glasc', 5, 0.8]]),
    ],
  },
];

export const SYNTHETIC_BUNDLE: TeamScoutingBundle = {
  source: 'SYNTHETIC_DEMO',
  generatedAt: '2026-12-20T00:00:00.000Z',
  note: 'Public synthetic demo dataset. Zero proprietary GRID records included.',
  teams: SYNTHETIC_TEAMS,
};
