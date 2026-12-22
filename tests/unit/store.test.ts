import { describe, expect, test } from 'vitest';
import { rankList } from '../../src/core/ranking.ts';
import type { MatchRecord } from '../../src/core/types.ts';
import {
  MAX_MATCHES,
  SAVE_KEY,
  SCHEMA_VERSION,
  addMatch,
  createLocalStore,
  createMemoryStore,
  emptySave,
  openStore,
  type SaveData,
  type StorageLike,
} from '../../src/storage/store.ts';
// Written by the game before the TypeScript version, with no schema version in it.
import oldSave from '../fixtures/save-v1.json?raw';

const match = (issue: number): MatchRecord => ({
  issue,
  day: '2026-12-21',
  dateLabel: 'MON 21 DEC 2026',
  sides: [{ cpu: null }, { cpu: 'aggro' }],
  score: [5, 3],
  winner: 0,
  clashes: [],
  sharp: 4,
  bestStreak: 2,
  humans: 1,
  name: 'RAF',
});
const issues = (d: SaveData): number[] => d.matches.map((m) => m.issue);
const withMatches = (n: number): SaveData => {
  let data = emptySave();
  for (let i = 1; i <= n; i++) data = addMatch(data, match(i));
  return data;
};

// Browser storage that holds at most `room` characters.
function fakeStorage(start: Record<string, string> = {}, room = Infinity) {
  const items = new Map(Object.entries(start));
  const storage: StorageLike = {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > room) throw new Error('QuotaExceededError');
      items.set(k, v);
    },
  };
  return { items, storage };
}

describe('old saves', () => {
  test('a save from before the TypeScript version reads unchanged', () => {
    const before = JSON.parse(oldSave);
    const { items, storage } = fakeStorage({ 'panelDuel.v1': oldSave });
    const data = openStore(() => storage).load();
    expect(before).not.toHaveProperty('version');
    expect(data).toEqual({ version: SCHEMA_VERSION, issue: 3, matches: before.matches });
    expect(data.matches.map((m) => m.name)).toEqual(['RAF', 'ZED 2', '???']);
    expect(rankList(data.matches)).toHaveLength(3);
    // Reading never rewrites it.
    expect(items.get('panelDuel.v1')).toBe(oldSave);
  });

  test('a new match goes after the old ones, under the same key', () => {
    const { items, storage } = fakeStorage({ 'panelDuel.v1': oldSave });
    const store = createLocalStore(storage);
    store.save(addMatch(store.load(), match(4)));
    expect([...items.keys()]).toEqual(['panelDuel.v1']);
    const written = JSON.parse(items.get(SAVE_KEY) ?? '');
    expect(written.version).toBe(SCHEMA_VERSION);
    expect(written.matches.slice(0, 3)).toEqual(JSON.parse(oldSave).matches);
    expect(issues(store.load())).toEqual([1, 2, 3, 4]);
  });

  test.each(['', 'not json', 'null', '7', '[]', '{}', '{"issue":4,"matches":"x"}'])(
    '%j reads as an empty save',
    (raw) => {
      expect(createLocalStore(fakeStorage({ [SAVE_KEY]: raw }).storage).load()).toEqual(emptySave());
    },
  );
});

describe('blocked storage', () => {
  test.each([
    [
      'opening it throws',
      () => {
        throw new Error('SecurityError');
      },
    ],
    [
      'reading it throws',
      () => ({
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {},
      }),
    ],
  ])('falls back to memory when %s', (_name, getStorage: () => StorageLike) => {
    const store = openStore(getStorage);
    expect(store.load()).toEqual(emptySave());
    store.save(addMatch(store.load(), match(1)));
    store.save(addMatch(store.load(), match(2)));
    expect(issues(store.load())).toEqual([1, 2]);
  });

  test('keeps every match in memory when writing always fails', () => {
    const { items, storage } = fakeStorage({}, 0);
    const store = openStore(() => storage);
    for (let i = 1; i <= 3; i++) expect(issues(store.save(addMatch(store.load(), match(i))))).toHaveLength(i);
    expect(issues(store.load())).toEqual([1, 2, 3]);
    expect(items.size).toBe(0);
  });

  test('a full storage drops the oldest half until the save fits', () => {
    const data = withMatches(40);
    const { items, storage } = fakeStorage({}, JSON.stringify(data).length / 3);
    const kept = createLocalStore(storage).save(data);
    expect(issues(kept)).toEqual([31, 32, 33, 34, 35, 36, 37, 38, 39, 40]);
    expect(JSON.parse(items.get(SAVE_KEY) ?? '')).toEqual(kept);
    expect(data.matches).toHaveLength(40);
  });
});

describe('the 60-match cap', () => {
  test.each([
    ['browser storage', () => createLocalStore(fakeStorage().storage)],
    ['memory', createMemoryStore],
  ])('%s keeps the newest 60', (_name, open) => {
    const store = open();
    for (let i = 1; i <= 75; i++) {
      store.save(addMatch(store.load(), match(i)));
      expect(store.load().matches.length).toBe(Math.min(i, MAX_MATCHES));
    }
    expect(MAX_MATCHES).toBe(60);
    expect(issues(store.load())[0]).toBe(16);
    expect(issues(store.load())[59]).toBe(75);
    expect(store.load().issue).toBe(75);
  });
});
