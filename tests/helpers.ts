import type { Duel } from '../src/core/duel.ts';
import type { Lock, Move } from '../src/core/types.ts';

export const lock = (move: Move | null, t = 0.3, sharp = true): Lock => ({ move, t, sharp });
export const flinched = (): Lock => ({ move: null, t: -1, sharp: false, flinch: true });

// Runs a duel to its end at 60 frames per second, with a scripted player. Returns the seconds it took.
export function run(duel: Duel, player?: (d: Duel) => void, dt = 1 / 60): number {
  let time = 0;
  while (!duel.done && time < 600) {
    duel.update(dt);
    time += dt;
    duel.drain();
    player?.(duel);
  }
  return time;
}
