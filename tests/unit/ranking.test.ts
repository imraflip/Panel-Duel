import { expect, test } from 'vitest';
import { rankList, type RankedMatch } from '../../src/core/ranking.ts';

const entry = (issue: number, o: Partial<RankedMatch> = {}): RankedMatch => ({
  issue,
  sides: [{ cpu: null }, { cpu: 'aggro' }],
  score: [5, 3],
  winner: 0,
  sharp: 4,
  humans: 1,
  ...o,
});
const order = (...list: RankedMatch[]): number[] => rankList(list).map((m) => m.issue);

test('wins come first, even with a smaller margin and fewer sharp moves', () => {
  const draw = entry(1, { winner: null, score: [5, 5], sharp: 12 });
  const loss = entry(2, { winner: 1, score: [4, 5], sharp: 12 });
  const win = entry(3, { winner: 0, score: [5, 4], sharp: 0 });
  expect(order(loss, draw, win)).toEqual([3, 1, 2]);
});

test('then the bigger score margin, even with fewer sharp moves', () => {
  expect(order(entry(1, { score: [9, 7], sharp: 12 }), entry(2, { score: [5, 2], sharp: 0 }))).toEqual([2, 1]);
});

test('then more sharp moves, even with a later issue', () => {
  expect(order(entry(1, { sharp: undefined }), entry(2, { sharp: 3 }), entry(3, { sharp: 6 }))).toEqual([3, 2, 1]);
});

test('then the earlier issue', () => {
  expect(order(entry(3), entry(1), entry(2))).toEqual([1, 2, 3]);
});

test('only matches with one player on the blue side count, and the list passed in is not changed', () => {
  const list = [
    entry(4),
    entry(1, { humans: 0, sides: [{ cpu: 'patient' }, { cpu: 'aggro' }] }),
    entry(2, { humans: 2, sides: [{ cpu: null }, { cpu: null }] }),
    entry(3),
  ];
  expect(order(...list)).toEqual([3, 4]);
  rankList(list);
  expect(list.map((m) => m.issue)).toEqual([4, 1, 2, 3]);
});
