import type { Match } from './match.ts';
import { COUNTER, MOVES } from './moves.ts';
import type { Rng } from './rng.ts';
import type { CpuPlan, CpuStyle, CpuStyleSpec, Move, Side } from './types.ts';

export const STYLES: Readonly<Record<CpuStyle, CpuStyleSpec>> = {
  aggro: {
    label: 'AGGRO',
    bias: { strike: 0.5, guard: 0.2, dash: 0.3 },
    read: 0.42,
    sharp: 0.45,
    react: [0.26, 0.42],
    flinch: 0.3,
  },
  patient: {
    label: 'PATIENT',
    bias: { strike: 0.25, guard: 0.45, dash: 0.3 },
    read: 0.5,
    sharp: 0.3,
    react: [0.3, 0.5],
    flinch: 0.08,
  },
  copycat: {
    label: 'COPYCAT',
    bias: { strike: 0.34, guard: 0.33, dash: 0.33 },
    read: 0.35,
    sharp: 0.38,
    react: [0.28, 0.46],
    copy: 0.45,
    flinch: 0.18,
  },
};

// Guesses the next move from at least one earlier move: a repeat, or the most used of the last five.
export function predict(moves: readonly Move[]): Move {
  const k = moves.length;
  if (k >= 2 && moves[k - 1] === moves[k - 2]) return moves[k - 1];
  const c: Record<Move, number> = { strike: 0, guard: 0, dash: 0 };
  moves.slice(-5).forEach((m, i) => {
    c[m] += 1 + i * 0.25;
  });
  return MOVES.reduce((p, m) => (c[m] > c[p] ? m : p), moves[k - 1]);
}

export class Cpu {
  readonly style: CpuStyle;
  private readonly spec: CpuStyleSpec;
  private readonly rnd: Rng;

  constructor(style: CpuStyle, rnd: Rng) {
    this.style = style;
    this.spec = STYLES[style];
    this.rnd = rnd;
  }

  // Plan one clash: which move, and when to lock it on the standoff + flash timeline (seconds).
  // The order of the random calls matters: changing it changes every seeded match.
  plan(match: Match, side: Side, standoffDur: number, flashDur: number, feintAt: number | null): CpuPlan {
    const S = this.spec;
    const r = this.rnd;
    const opp = match.history[1 - side].filter((m): m is Move => m !== null);
    const k = opp.length;
    const habit = k >= 2 && opp[k - 1] === opp[k - 2];
    let move: Move;
    if (habit && r() < 0.55) move = COUNTER[opp[k - 1]];
    else if (S.copy && k && r() < S.copy) move = opp[k - 1];
    else if (k >= 2 && r() < S.read) move = COUNTER[predict(opp)];
    else {
      let x = r();
      move = MOVES.find((m) => (x -= S.bias[m]) < 0) || 'guard';
    }
    const sharp = r() < S.sharp;
    if (sharp && feintAt !== null && r() < S.flinch) return { move, at: feintAt + S.react[0] + r() * 0.1 };
    let at = sharp
      ? standoffDur + S.react[0] + r() * (S.react[1] - S.react[0])
      : 0.35 + r() * Math.max(0.1, standoffDur - 0.5);
    if (feintAt !== null && !sharp && at > feintAt - 0.05 && at < feintAt + 0.6) at = Math.max(0.2, feintAt - 0.15);
    return { move, at: Math.min(at, standoffDur + flashDur - 0.04) };
  }
}
