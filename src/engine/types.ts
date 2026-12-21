export type Role = 'TOP' | 'JGL' | 'MID' | 'BOT' | 'SUP';

export type Side = 'blue' | 'red';

export type SeriesFormat = 'BO3' | 'BO5';

export type Archetype = 'engage' | 'poke' | 'scaling' | 'skirmish' | 'pick' | 'protect';

export interface ChampionDef {
  id: string;
  name: string;
  roles: Role[];
  archetypes: Archetype[];
  earlyPower: number; // 1..10
  midPower: number;
  latePower: number;
  counters: string[];
  synergies: string[];
}

export interface PlayerPoolEntry {
  champion: string;
  games: number;
  winRate: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  role: Role;
  gamesPlayed: number;
  championPool: PlayerPoolEntry[];
}

export interface TeamMacroStats {
  voidgrubRate: number;
  drakeRate: number;
  heraldRate: number;
  firstTowerBias: Record<'TOP' | 'MID' | 'BOT', number>;
  feedsSampled: number;
}

export interface TeamProfile {
  id: string;
  name: string;
  region: string;
  source: 'LOCAL_GRID' | 'SYNTHETIC_DEMO' | 'IMPORTED_JSON';
  games: number;
  winRate: number;
  blueWinRate: number;
  redWinRate: number;
  macro: TeamMacroStats;
  priorityBans: string[];
  players: PlayerProfile[];
}

export interface TeamScoutingBundle {
  source: 'LOCAL_GRID' | 'SYNTHETIC_DEMO' | 'IMPORTED_JSON';
  generatedAt: string;
  note?: string;
  corpusStats?: Record<string, number>;
  teams: TeamProfile[];
}

export type DraftActionType = 'ban' | 'pick';

export interface DraftStepDef {
  index: number;
  phase: 1 | 2;
  side: Side;
  type: DraftActionType;
  slotIndex: number; // 0..4
}

export interface DraftSlotAction {
  stepIndex: number;
  side: Side;
  type: DraftActionType;
  champion: string;
  assignedRole?: Role;
}

export interface GameDraftState {
  gameNumber: number; // 1-based
  blueTeamId: string;
  redTeamId: string;
  actions: DraftSlotAction[];
  completed: boolean;
}

export interface VaultLockInfo {
  champion: string;
  lockedInGame: number;
  lockedBySide: Side;
  lockedByTeamName: string;
}

export interface SeriesState {
  format: SeriesFormat;
  teamA: TeamProfile;
  teamB: TeamProfile;
  currentGameIndex: number; // 0-based
  games: GameDraftState[];
}

export type CliffSeverity = 'SAFE' | 'WARNING' | 'CLIFF';

export interface RolePoolCliff {
  role: Role;
  playerName: string;
  totalComfort: number;
  remainingComfort: number;
  lockedComfort: number;
  stressScore: number; // 0..100
  severity: CliffSeverity;
  topRemaining: string[];
  lockedList: string[];
}

export type GambitTag =
  | 'PINCH CLIFF'
  | 'FLEX SHIELD'
  | 'DENY SIGNATURE'
  | 'BAIT & TRADE'
  | 'META ANCHOR';

export interface GambitRecommendation {
  champion: string;
  primaryRole: Role;
  flexRoles: Role[];
  totalScore: number;
  immediateScore: number;
  pinchScore: number;
  flexScore: number;
  ebWinRate: number;
  twoPlyNetScore: number;
  anticipatedReply?: {
    champion: string;
    role: Role;
    actionType: DraftActionType;
    threatScore: number;
  };
  seriesLeverageDelta: number; // percentage points
  tag: GambitTag;
  rationale: string;
}

export interface BaitOption {
  champion: string;
  opponentRole: Role;
  opponentPlayer: string;
  immediateCostPct: number;
  seriesGainPct: number;
  rationale: string;
}

export interface FlexShockResult {
  champion: string;
  assumedRole: Role;
  stressDeltaBlue: number;
  stressDeltaRed: number;
  seriesLeverageShiftPct: number;
  headline: string;
  counterResponses: Array<{
    champion: string;
    role: Role;
    reason: string;
  }>;
}

export interface MacroScript {
  seriesWinProbBlue: number; // 0..100
  draftPowerBlue: number;
  draftPowerRed: number;
  tempoLean: 'BLUE EARLY' | 'RED EARLY' | 'EVEN SCALING';
  junglePathForecast: string;
  voidgrubEdge: { side: Side; label: string; score: number };
  drakeEdge: { side: Side; label: string; score: number };
  heraldEdge: { side: Side; label: string; score: number };
  diveTargetLane: 'TOP' | 'MID' | 'BOT';
  diveReason: string;
  winConditions: {
    blue: string;
    red: string;
  };
}
