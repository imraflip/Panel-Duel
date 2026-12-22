import type { ClashResult, Lock, Move } from './types.ts';

export const MOVES: readonly Move[] = ['strike', 'guard', 'dash'];
// The key beats the value.
export const BEATS: Readonly<Record<Move, Move>> = { strike: 'dash', dash: 'guard', guard: 'strike' };
// The value beats the key.
export const COUNTER: Readonly<Record<Move, Move>> = { strike: 'guard', dash: 'strike', guard: 'dash' };

export function resolve(a: Lock, b: Lock): ClashResult {
  if (!a.move && !b.move) return { winner: null, kind: a.flinch || b.flinch ? 'bothFlinch' : 'bothFroze' };
  if (!a.move) return { winner: 1, kind: a.flinch ? 'flinch' : 'froze' };
  if (!b.move) return { winner: 0, kind: b.flinch ? 'flinch' : 'froze' };
  if (a.move === b.move) {
    if (a.move === 'strike') {
      if (a.sharp !== b.sharp) return { winner: a.sharp ? 0 : 1, kind: 'bladeLock', how: 'sharp' };
      if (Math.abs(a.t - b.t) < 1e-6) return { winner: null, kind: 'deadlock' };
      return { winner: a.t < b.t ? 0 : 1, kind: 'bladeLock', how: 'faster' };
    }
    return { winner: null, kind: a.move === 'guard' ? 'staredown' : 'swap' };
  }
  return BEATS[a.move] === b.move ? { winner: 0, kind: `${a.move}Wins` } : { winner: 1, kind: `${b.move}Wins` };
}
