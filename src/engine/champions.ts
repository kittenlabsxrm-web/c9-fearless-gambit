import type { Archetype, ChampionDef, Role } from './types';

function c(
  name: string,
  roles: Role[],
  archetypes: Archetype[],
  earlyPower: number,
  midPower: number,
  latePower: number,
  counters: string[] = [],
  synergies: string[] = [],
): ChampionDef {
  return {
    id: name.toLowerCase().replace(/[^a-z0-9]/g, ''),
    name,
    roles,
    archetypes,
    earlyPower,
    midPower,
    latePower,
    counters,
    synergies,
  };
}

export const CHAMPION_CATALOG: ChampionDef[] = [
  // TOP
  c("K'Sante", ['TOP'], ['engage', 'protect'], 6, 9, 8, ['Renekton', 'Jax'], ['Azir', 'Varus', 'Orianna']),
  c('Rumble', ['TOP'], ['poke', 'engage'], 8, 9, 7, ['Gnar', 'Sion'], ['Jarvan IV', 'Vi', 'Skarner']),
  c('Jax', ['TOP'], ['scaling', 'skirmish'], 5, 8, 10, ['Camille', 'Gwen'], ['Orianna', 'Lulu', 'Sejuani']),
  c('Ambessa', ['TOP', 'MID'], ['skirmish', 'engage'], 7, 9, 8, ['Gnar', 'Aatrox'], ['Orianna', 'Rell', 'Kai\'Sa']),
  c('Renekton', ['TOP'], ['earlyPower' as Archetype, 'skirmish'].filter((x) => x !== ('earlyPower' as Archetype)) as Archetype[], 9, 7, 4, ['Jax', 'Camille'], ['Nidalee', 'Taliyah', 'Sejuani']),
  c('Gnar', ['TOP'], ['engage', 'poke'], 6, 8, 8, ['Ornn', 'Sion'], ['Azir', 'Viktor', 'Rakan']),
  c('Jayce', ['TOP', 'MID'], ['poke', 'skirmish'], 9, 8, 6, ['Sion', 'Ornn'], ['Sejuani', 'Maokai', 'Varus']),
  c('Gragas', ['TOP', 'JGL', 'SUP'], ['engage', 'protect'], 6, 8, 7, ['Jax', 'Renekton'], ['Yasuo', 'Yone', 'Kai\'Sa']),
  c('Aatrox', ['TOP'], ['skirmish', 'engage'], 7, 9, 7, ['Ornn', 'Gnar'], ['Orianna', 'Nautilus', 'Vi']),
  c('Gwen', ['TOP'], ['scaling', 'skirmish'], 5, 8, 9, ["K'Sante", 'Sion', 'Ornn'], ['Sejuani', 'Rell', 'Lulu']),
  c('Ornn', ['TOP'], ['engage', 'scaling'], 5, 8, 9, ['Renekton'], ['Jinx', 'Aphelios', 'Orianna']),
  c('Camille', ['TOP', 'SUP'], ['pick', 'skirmish'], 6, 8, 9, ['Gnar', 'Jayce'], ['Galio', 'Twisted Fate', 'Vi']),
  c('Sion', ['TOP'], ['engage', 'scaling'], 5, 7, 8, ['Jayce'], ['Rumble', 'Jinx', 'Varus']),

  // JGL
  c('Vi', ['JGL'], ['pick', 'engage'], 8, 9, 6, ['Viego', 'Brand'], ['Ahri', 'Kai\'Sa', 'Orianna', 'Rumble']),
  c('Sejuani', ['JGL'], ['engage', 'protect'], 6, 8, 7, ['Viego'], ['Yone', 'Jax', 'Renekton', 'Azir']),
  c('Skarner', ['JGL', 'TOP'], ['engage', 'pick'], 7, 9, 8, ['Nidalee', 'Lee Sin'], ['Viktor', 'Varus', 'Orianna']),
  c('Xin Zhao', ['JGL'], ['skirmish', 'engage'], 9, 7, 5, ['Nidalee', 'Zyra'], ['Orianna', 'Ahri', 'Renata Glasc']),
  c('Viego', ['JGL'], ['skirmish', 'pick'], 7, 9, 8, ['Sejuani', 'Maokai'], ['Lissandra', 'Nautilus', 'Ahri']),
  c('Nocturne', ['JGL'], ['pick', 'skirmish'], 7, 9, 5, ['Azir', 'Viktor'], ['Orianna', 'Neeko', 'Rell']),
  c('Lee Sin', ['JGL'], ['skirmish', 'pick'], 9, 8, 5, ['Brand', 'Zyra'], ['Ahri', 'Leblanc', 'Varus']),
  c('Nidalee', ['JGL'], ['poke', 'skirmish'], 9, 7, 5, ['Sejuani'], ['Renekton', 'Jayce', 'Karma']),
  c('Zyra', ['JGL', 'SUP'], ['poke', 'scaling'], 8, 8, 7, ['Sejuani', 'Maokai'], ['Ashe', 'Varus', 'Jhin']),
  c('Maokai', ['JGL', 'SUP'], ['engage', 'poke'], 6, 9, 8, ['Viego'], ['Ashe', 'Varus', 'Jayce']),
  c('Wukong', ['JGL'], ['engage', 'skirmish'], 7, 9, 7, ['Lee Sin', 'Nidalee'], ['Orianna', 'Kai\'Sa', 'Rumble']),
  c('Jarvan IV', ['JGL'], ['engage', 'pick'], 8, 8, 6, ['Brand'], ['Rumble', 'Orianna', 'Galio']),
  c('Brand', ['JGL'], ['poke', 'scaling'], 7, 9, 8, ['Ornn', 'Sion'], ['Amumu', 'Rell', 'Leona']),
  c('Poppy', ['JGL', 'SUP', 'TOP'], ['protect', 'pick'], 8, 8, 6, ['Vi', 'Lee Sin', 'Jax', 'Rakan'], ['Azir', 'Jinx', 'Orianna']),
  c('Pantheon', ['JGL', 'SUP'], ['pick', 'skirmish'], 9, 7, 4, ['Taliyah'], ['Kai\'Sa', 'Varus', 'Ahri']),

  // MID
  c('Azir', ['MID'], ['scaling', 'engage'], 5, 8, 10, ['Orianna', 'Viktor'], ['Sejuani', 'Rell', "K'Sante"]),
  c('Orianna', ['MID'], ['scaling', 'poke'], 6, 9, 9, ['Syndra', 'Ahri'], ['Vi', 'Jarvan IV', 'Nocturne', 'Rakan']),
  c('Ahri', ['MID'], ['pick', 'skirmish'], 7, 9, 7, ['Syndra', 'Viktor'], ['Vi', 'Lee Sin', 'Wukong']),
  c('Corki', ['MID', 'BOT'], ['poke', 'scaling'], 6, 9, 9, ['Azir', 'Orianna'], ['Maokai', 'Sejuani', 'Braum']),
  c('Taliyah', ['MID', 'JGL'], ['pick', 'skirmish'], 7, 9, 7, ['Sylas', 'Yone'], ['Renekton', 'Vi', 'Rell']),
  c('Sylas', ['MID', 'TOP'], ['skirmish', 'engage'], 6, 9, 8, ['Alistar', 'Maokai', 'Ornn'], ['Nautilus', 'Vi', 'Sejuani']),
  c('Yone', ['MID', 'TOP'], ['scaling', 'engage'], 6, 8, 9, ['Ahri', 'Orianna'], ['Sejuani', 'Maokai', 'Rell']),
  c('Syndra', ['MID'], ['poke', 'pick'], 7, 9, 8, ['Azir', 'Viktor'], ['Lee Sin', 'Nautilus', 'Rell']),
  c('Akali', ['MID', 'TOP'], ['pick', 'skirmish'], 6, 9, 7, ['Azir', 'Orianna'], ['Sejuani', 'Rell', 'Alistar']),
  c('Viktor', ['MID'], ['scaling', 'poke'], 5, 8, 10, ['Orianna', 'Corki'], ['Skarner', 'Maokai', 'Braum']),
  c('Aurora', ['MID', 'TOP'], ['skirmish', 'engage'], 7, 9, 8, ['Azir', 'Viktor'], ['Jarvan IV', 'Rumble', 'Rell']),
  c('Galio', ['MID', 'SUP'], ['engage', 'protect'], 7, 8, 7, ['Sylas', 'Akali', 'Ahri'], ['Camille', 'Vi', 'Jarvan IV']),
  c('Hwei', ['MID', 'SUP'], ['poke', 'scaling'], 6, 9, 8, ['Orianna', 'Viktor'], ['Varus', 'Jayce', 'Maokai']),
  c('Ryze', ['MID'], ['scaling', 'skirmish'], 6, 8, 9, ['Taliyah'], ['Sejuani', 'Skarner', 'Poppy']),
  c('LeBlanc', ['MID'], ['pick', 'skirmish'], 8, 9, 6, ['Syndra', 'Viktor'], ['Lee Sin', 'Vi', 'Maokai']),

  // BOT
  c('Varus', ['BOT'], ['poke', 'pick'], 8, 8, 7, ['Ashe', 'Kalista'], ['Karma', 'Braum', 'Renata Glasc', 'Rell']),
  c("Kai'Sa", ['BOT'], ['scaling', 'pick'], 5, 9, 9, ['Ezreal', 'Jhin'], ['Nautilus', 'Rell', 'Vi', 'Alistar']),
  c('Ezreal', ['BOT'], ['poke', 'skirmish'], 7, 9, 7, ['Ashe', 'Caitlyn'], ['Karma', 'Braum', 'Leona']),
  c('Kalista', ['BOT'], ['skirmish', 'pick'], 10, 7, 4, ['Ezreal', "Kai'Sa"], ['Renata Glasc', 'Rell', 'Nautilus']),
  c('Jhin', ['BOT'], ['pick', 'poke'], 7, 8, 7, ['Zeri', 'Jinx'], ['Nautilus', 'Bard', 'Zyra']),
  c('Ashe', ['BOT'], ['pick', 'poke'], 8, 8, 7, ['Varus', 'Sivir'], ['Braum', 'Seraphine', 'Zyra']),
  c('Xayah', ['BOT'], ['scaling', 'protect'], 6, 8, 9, ["Kai'Sa", 'Vi', 'Nocturne'], ['Rakan', 'Nautilus', 'Leona']),
  c('Caitlyn', ['BOT'], ['poke', 'scaling'], 9, 7, 9, ['Ezreal', 'Varus'], ['Lux', 'Karma', 'Bard']),
  c('Lucian', ['BOT'], ['skirmish', 'poke'], 9, 8, 6, ['Ashe', 'Jhin'], ['Nami', 'Braum', 'Milio']),
  c('Zeri', ['BOT'], ['scaling', 'skirmish'], 4, 8, 10, ['Sivir', 'Jinx'], ['Lulu', 'Yuumi', 'Rakan']),
  c('Miss Fortune', ['BOT'], ['engage', 'poke'], 8, 9, 7, ['Varus'], ['Rell', 'Leona', 'Alistar']),
  c('Jinx', ['BOT'], ['scaling', 'protect'], 4, 7, 10, ['Zeri', 'Sivir'], ['Lulu', 'Tahm Kench', 'Braum']),
  c('Sivir', ['BOT'], ['scaling', 'protect'], 5, 8, 9, ['Kalista', 'Caitlyn'], ['Braum', 'Nautilus', 'Ornn']),
  c('Ziggs', ['BOT', 'MID'], ['poke', 'scaling'], 7, 9, 7, ['Jinx', 'Sivir'], ['Rell', 'Maokai', 'Poppy']),

  // SUP
  c('Rell', ['SUP'], ['engage', 'pick'], 7, 9, 7, ['Braum', 'Janna'], ['Miss Fortune', 'Rumble', 'Orianna', 'Aurora']),
  c('Nautilus', ['SUP'], ['pick', 'engage'], 8, 8, 6, ['Ezreal', 'Zeri'], ["Kai'Sa", 'Syndra', 'Jhin']),
  c('Alistar', ['SUP'], ['engage', 'protect'], 6, 8, 8, ['Leona', 'Rell'], ['Orianna', 'Viktor', "Kai'Sa"]),
  c('Rakan', ['SUP'], ['engage', 'pick'], 7, 9, 7, ['Xayah', 'Orianna'], ['Xayah', 'Orianna', 'Gnar']),
  c('Leona', ['SUP'], ['engage', 'pick'], 8, 8, 6, ['Ashe', 'Miss Fortune'], ['Miss Fortune', 'Varus', "Kai'Sa"]),
  c('Braum', ['SUP'], ['protect', 'engage'], 6, 8, 7, ['Nautilus', 'Ornn'], ['Lucian', 'Ashe', 'Varus', 'Jinx']),
  c('Renata Glasc', ['SUP'], ['protect', 'engage'], 6, 8, 8, ['Vi', 'Alistar', 'Rell'], ['Kalista', 'Varus', 'Jinx']),
  c('Neeko', ['SUP', 'MID'], ['engage', 'pick'], 8, 9, 6, ['Jinx', 'Orianna'], ['Nocturne', 'Kalista', 'Miss Fortune']),
  c('Bard', ['SUP'], ['pick', 'skirmish'], 7, 9, 7, ['Jhin', 'Ashe'], ['Jhin', 'Caitlyn', 'Ezreal']),
  c('Tahm Kench', ['SUP', 'TOP'], ['protect', 'scaling'], 6, 8, 8, ['Nautilus', 'Vi'], ['Senna', 'Jinx', 'Varus']),
  c('Lulu', ['SUP'], ['protect', 'scaling'], 6, 8, 9, ['Nocturne', 'Zed'], ['Zeri', 'Jinx', 'Jax']),
  c('Karma', ['SUP', 'MID'], ['poke', 'protect'], 9, 8, 6, ['Sion', 'Ornn'], ['Ezreal', 'Varus', 'Caitlyn']),
  c('Milio', ['SUP'], ['protect', 'scaling'], 5, 8, 9, ['Ashe', 'Leona'], ['Lucian', 'Jinx', 'Zeri']),
  c('Blitzcrank', ['SUP'], ['pick', 'engage'], 7, 8, 6, ['Jinx', 'Viktor'], ['Jhin', 'Draven', 'Syndra']),
];

const BY_NAME = new Map<string, ChampionDef>(
  CHAMPION_CATALOG.map((def) => [def.name.toLowerCase(), def]),
);

const DEFAULT_FALLBACK_ROLES: Role[] = ['MID', 'TOP', 'JGL', 'BOT', 'SUP'];

export function resolveChampion(name: string): ChampionDef {
  const existing = BY_NAME.get(name.trim().toLowerCase());
  if (existing) return existing;

  // Deterministic lightweight fallback for unseen champion names in external GRID files
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const role = DEFAULT_FALLBACK_ROLES[hash % DEFAULT_FALLBACK_ROLES.length];
  return {
    id: name.toLowerCase().replace(/[^a-z0-9]/g, ''),
    name,
    roles: [role],
    archetypes: ['skirmish'],
    earlyPower: 6 + (hash % 3),
    midPower: 7 + (hash % 2),
    latePower: 6 + ((hash >> 2) % 3),
    counters: [],
    synergies: [],
  };
}

export function getAllKnownChampions(extraNames: string[] = []): ChampionDef[] {
  const seen = new Set(CHAMPION_CATALOG.map((d) => d.name.toLowerCase()));
  const merged = [...CHAMPION_CATALOG];
  for (const name of extraNames) {
    const key = name.trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      merged.push(resolveChampion(name));
    }
  }
  return merged;
}
