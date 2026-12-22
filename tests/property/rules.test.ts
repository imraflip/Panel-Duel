import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { Duel } from '../../src/core/duel.ts';
import { Match, METER_MAX } from '../../src/core/match.ts';
import { MOVES, resolve } from '../../src/core/moves.ts';
import type { ClashKind, CpuStyle, Lock } from '../../src/core/types.ts';
import { run } from '../helpers.ts';

const TIES: ClashKind[] = ['deadlock', 'staredown', 'swap', 'bothFroze', 'bothFlinch'];

const time = fc.double({ min: -3.2, max: 1.1, noNaN: true });
const move = fc.constantFrom(...MOVES);
// A few shared times, so dead-even strikes come up too.
const lockTime = fc.oneof(time, fc.constantFrom(-1, 0.3));
const anyLock: fc.Arbitrary<Lock> = fc.oneof(
  { weight: 6, arbitrary: fc.record({ move, t: lockTime, sharp: fc.boolean() }) },
  { weight: 1, arbitrary: fc.constant<Lock>({ move: null, t: 0, sharp: false }) },
  {
    weight: 1,
    arbitrary: fc.record({ move: fc.constant(null), t: time, sharp: fc.constant(false), flinch: fc.constant(true) }),
  },
);
const clashes = fc.array(fc.tuple(anyLock, anyLock), { minLength: 15, maxLength: 15 });

test('resolve gives exactly one winner or a named tie', () => {
  fc.assert(
    fc.property(anyLock, anyLock, (a, b) => {
      const { winner, kind } = resolve(a, b);
      if (winner === null) expect(TIES).toContain(kind);
      else {
        expect([0, 1]).toContain(winner);
        expect(TIES).not.toContain(kind);
      }
    }),
    { numRuns: 1000 },
  );
});

test('resolve is the same with the sides swapped', () => {
  fc.assert(
    fc.property(anyLock, anyLock, (a, b) => {
      const one = resolve(a, b);
      const winner = one.winner === null ? null : one.winner === 0 ? 1 : 0;
      expect(resolve(b, a)).toStrictEqual({ ...one, winner });
    }),
    { numRuns: 1000 },
  );
});

test('scores never go down, the meter stays from 0 to 3, and a match ends in 12 to 15 clashes', () => {
  fc.assert(
    fc.property(clashes, (list) => {
      const m = new Match();
      for (const [a, b] of list) {
        if (m.over) break;
        const before = [...m.score];
        m.record(a, b, resolve(a, b));
        for (const side of [0, 1]) {
          expect(m.score[side]).toBeGreaterThanOrEqual(before[side]);
          expect(m.meter[side]).toBeGreaterThanOrEqual(0);
          expect(m.meter[side]).toBeLessThanOrEqual(METER_MAX);
        }
      }
      expect(m.over).toBe(true);
      expect(m.clashes.length).toBeGreaterThanOrEqual(12);
      expect(m.clashes.length).toBeLessThanOrEqual(15);
      // Only a tie after 12 goes on.
      if (m.clashes.length > 12) {
        const early = new Match();
        for (const [a, b] of list.slice(0, 12)) early.record(a, b, resolve(a, b));
        expect(early.suddenDeath).toBe(true);
      }
    }),
    { numRuns: 500 },
  );
});

test('a full duel between any two computer styles ends in 12 to 15 clashes', () => {
  const style = fc.constantFrom<CpuStyle>('aggro', 'patient', 'copycat');
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 0xffffffff }), style, style, (seed, blue, red) => {
      const d = new Duel({ seed, sides: [{ cpu: blue }, { cpu: red }] });
      run(d);
      expect(d.done).toBe(true);
      expect(d.aborted).toBe(false);
      expect(d.match.clashes.length).toBeGreaterThanOrEqual(12);
      expect(d.match.clashes.length).toBeLessThanOrEqual(15);
    }),
    { numRuns: 100 },
  );
});
