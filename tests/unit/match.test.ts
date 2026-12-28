import { describe, expect, test } from 'vitest';
import { Match } from '../../src/core/match.ts';
import { resolve } from '../../src/core/moves.ts';
import type { ClashRecord, Lock } from '../../src/core/types.ts';
import { flinched, lock } from '../helpers.ts';

const clash = (m: Match, a: Lock, b: Lock): ClashRecord => m.record(a, b, resolve(a, b));
const early = (move: 'strike' | 'guard' | 'dash'): Lock => lock(move, -1, false);

describe('captions', () => {
  test('freezing', () => {
    const rec = clash(new Match(), lock(null), lock('dash'));
    expect(rec.caption).toBe('BLUE FROZE! RED SCORES');
    expect(rec.word).toBe('FROZE!');
  });

  test('flinching at a fake', () => {
    expect(clash(new Match(), flinched(), lock('dash')).caption).toBe('BLUE FLINCHED AT A FAKE! RED SCORES');
  });

  test('a freeze and a flinch leave nobody struck', () => {
    const frozen = lock(null);
    const flinchedLock = flinched();
    for (const [blue, red] of [
      [frozen, flinchedLock],
      [flinchedLock, frozen],
    ] as const) {
      const m = new Match();
      const rec = clash(m, blue, red);
      expect(rec.res).toEqual({ winner: null, kind: 'bothFlinch' });
      expect(rec.caption).toBe('NOBODY STRUCK. NO POINT');
      expect(m.score).toEqual([0, 0]);
    }
  });

  test('double flinches and double freezes keep their captions', () => {
    expect(clash(new Match(), flinched(), flinched()).caption).toBe('A FAKE FOOLED THEM BOTH. NO POINT');
    expect(clash(new Match(), lock(null), lock(null)).caption).toBe('BOTH FROZE. NO POINT');
  });
});

describe('match flow', () => {
  test('chapters, tells and the end of a match', () => {
    const m = new Match();
    expect(m.total).toBe(12);
    expect([1, 5, 12, 14].map((n) => m.chapterOf(n))).toEqual([0, 1, 2, 2]);
    for (let i = 0; i < 2; i++) clash(m, lock('strike'), lock('dash'));
    expect(m.tell(0)).toBe('strike');
    expect(m.tell(1)).toBe('dash');
    clash(m, lock('guard'), lock('dash'));
    expect(m.tell(0)).toBe(null);
    expect(m.clashInChapter).toBe(4);
    while (m.clashes.length < 12) clash(m, early('guard'), early('guard'));
    expect(m.over).toBe(true);
    expect(m.winner).toBe(0);
  });

  test('a tie after 12 goes to sudden death, then a draw after 3 more', () => {
    const m = new Match();
    for (let i = 0; i < 12; i++) clash(m, early('guard'), early('guard'));
    expect(m.over).toBe(false);
    expect(m.suddenDeath).toBe(true);
    for (let i = 0; i < 3; i++) clash(m, early('guard'), early('guard'));
    expect(m.over).toBe(true);
    expect(m.winner).toBe(null);
  });

  test('a point in sudden death ends the match', () => {
    const m = new Match();
    for (let i = 0; i < 12; i++) clash(m, early('guard'), early('guard'));
    clash(m, early('dash'), early('strike'));
    expect(m.over).toBe(true);
    expect(m.winner).toBe(1);
  });
});

describe('super meter', () => {
  test('three sharp moves fill it; the next win scores 2 and empties it', () => {
    const m = new Match();
    for (let i = 0; i < 3; i++) clash(m, lock('guard'), early('guard'));
    expect(m.superReady(0)).toBe(true);
    expect(m.superReady(1)).toBe(false);
    clash(m, early('guard'), lock('dash')); // a loss keeps the meter
    expect(m.superReady(0)).toBe(true);
    expect(m.score).toEqual([0, 1]);
    const rec = clash(m, lock('strike'), early('dash'));
    expect(rec.res.super).toBe(true);
    expect(rec.word).toBe('SUPER!');
    expect(rec.caption).toBe('SUPER WIN! 2 POINTS FOR BLUE');
    expect(m.score).toEqual([2, 1]);
    expect(m.meter[0]).toBe(0);
    expect(m.supers).toEqual([1, 0]);
    expect([rec.meterBefore[0], rec.meterAfter[0]]).toEqual([3, 0]);
  });

  test('a sharp loss or tie fills it; early moves, freezing and flinching do not', () => {
    const m = new Match();
    clash(m, lock('dash'), early('strike'));
    expect(m.meter).toEqual([1, 0]);
    clash(m, lock('guard'), lock('guard'));
    expect(m.meter).toEqual([2, 1]);
    clash(m, lock(null), flinched());
    expect(m.meter).toEqual([2, 1]);
  });

  test('it stays at 3, and a win that fills it still scores 1', () => {
    const m = new Match();
    for (let i = 0; i < 2; i++) clash(m, lock('guard'), early('guard'));
    expect(clash(m, lock('strike'), early('dash')).res.super).toBeUndefined();
    expect(m.score).toEqual([1, 0]);
    clash(m, lock('guard'), early('guard'));
    expect(m.meter[0]).toBe(3);
  });
});
