import { describe, expect, test } from 'vitest';
import { resolve } from '../../src/core/moves.ts';
import { flinched, lock } from '../helpers.ts';

describe('resolve', () => {
  test('strike beats dash, dash beats guard, guard beats strike', () => {
    expect(resolve(lock('strike'), lock('dash'))).toStrictEqual({ winner: 0, kind: 'strikeWins' });
    expect(resolve(lock('dash'), lock('guard'))).toStrictEqual({ winner: 0, kind: 'dashWins' });
    expect(resolve(lock('guard'), lock('strike'))).toStrictEqual({ winner: 0, kind: 'guardWins' });
    expect(resolve(lock('dash'), lock('strike'))).toStrictEqual({ winner: 1, kind: 'strikeWins' });
    expect(resolve(lock('guard'), lock('dash'))).toStrictEqual({ winner: 1, kind: 'dashWins' });
    expect(resolve(lock('strike'), lock('guard'))).toStrictEqual({ winner: 1, kind: 'guardWins' });
  });

  test('ties and blade locks', () => {
    expect(resolve(lock('guard'), lock('guard')).winner).toBe(null);
    expect(resolve(lock('dash'), lock('dash')).kind).toBe('swap');
    expect(resolve(lock('strike', 0.4), lock('strike', 0.3))).toStrictEqual({
      winner: 1,
      kind: 'bladeLock',
      how: 'faster',
    });
    expect(resolve(lock('strike', -1, false), lock('strike', 0.5, true))).toStrictEqual({
      winner: 1,
      kind: 'bladeLock',
      how: 'sharp',
    });
    expect(resolve(lock('strike', -1, false), lock('strike', -0.5, false))).toStrictEqual({
      winner: 0,
      kind: 'bladeLock',
      how: 'faster',
    });
    expect(resolve(lock('strike', 0.3), lock('strike', 0.3)).kind).toBe('deadlock');
  });

  test('freezing gives the point away', () => {
    expect(resolve(lock(null), lock('guard'))).toStrictEqual({ winner: 1, kind: 'froze' });
    expect(resolve(lock(null), lock(null))).toStrictEqual({ winner: null, kind: 'bothFroze' });
  });

  test('flinching at a fake gives the point away', () => {
    expect(resolve(flinched(), lock('dash'))).toStrictEqual({ winner: 1, kind: 'flinch' });
  });
});
