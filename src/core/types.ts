export type Move = 'strike' | 'guard' | 'dash';

// 0 is Blue (the player), 1 is Red (the computer).
export type Side = 0 | 1;
export type Pair<T> = [T, T];

export interface Lock {
  move: Move | null;
  // Seconds from the NOW! flash (negative = locked early).
  t: number;
  sharp: boolean;
  // Picked just after the flash: still counts, but is not sharp.
  late?: boolean;
  // Pressed during a fake flash.
  flinch?: boolean;
}

export type ClashKind =
  `${Move}Wins` | 'bladeLock' | 'deadlock' | 'staredown' | 'swap' | 'froze' | 'bothFroze' | 'flinch' | 'bothFlinch';

export interface ClashResult {
  winner: Side | null;
  kind: ClashKind;
  // What decided a blade lock.
  how?: 'sharp' | 'faster';
  // The winner had a full meter, so the win scores 2.
  super?: boolean;
}

// One clash as saved and drawn on the comic page.
export interface SavedClash {
  n: number;
  a: Lock;
  b: Lock;
  res: ClashResult;
  word: string;
  caption: string;
}

// One clash as kept during the match.
export interface ClashRecord extends SavedClash {
  chapter: number;
  meterBefore: Pair<number>;
  meterAfter: Pair<number>;
}

// One finished match as saved for the wall and today's board.
export interface MatchRecord {
  issue: number;
  day: string;
  dateLabel: string;
  sides: Pair<{ cpu: CpuStyle | null }>;
  score: Pair<number>;
  winner: Side | null;
  clashes: SavedClash[];
  sharp?: number;
  bestStreak: number;
  humans: number;
  name?: string;
}

export interface Chapter {
  id: string;
  name: string;
  clashes: number;
  // Chance of a fake flash in each clash.
  feints: number;
  // Seconds the NOW! flash stays open for a sharp move.
  flash: number;
  rule: string;
}

export type CpuStyle = 'aggro' | 'patient' | 'copycat';

export interface CpuStyleSpec {
  label: string;
  bias: Record<Move, number>;
  // Chance to counter the predicted move.
  read: number;
  sharp: number;
  // Fastest and slowest reaction to the flash, in seconds.
  react: Pair<number>;
  // Chance to copy the opponent's last move.
  copy?: number;
  flinch: number;
}

// A computer move and when to lock it, in seconds from the start of the standoff.
export interface CpuPlan {
  move: Move;
  at: number;
}

export type DuelPhase = 'chapter' | 'ready' | 'standoff' | 'flash' | 'action' | 'impact' | 'reveal' | 'end';

export interface Timing {
  grace: number;
  chapter: number;
  ready: number;
  firstReady: number;
  standoffMin: number;
  standoffRange: number;
  flashBothLocked: number;
  action: number;
  impact: number;
  reveal: number;
  superReveal: number;
  lastReveal: number;
  end: number;
  feint: number;
}

export type DuelEvent =
  | { type: 'chapter'; index: number; chapter: Chapter }
  | { type: 'ready'; n: number }
  | { type: 'standoff' }
  | { type: 'feint' }
  | { type: 'flinch'; side: Side }
  | { type: 'lock'; side: Side; sharp: boolean }
  | { type: 'flash' }
  | { type: 'action'; res: ClashResult }
  | { type: 'impact'; rec: ClashRecord }
  | { type: 'point'; side: Side; super: boolean }
  | { type: 'end'; winner: Side | null }
  | { type: 'abort' }
  | { type: 'done' };
