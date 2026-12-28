import { describe, expect, test } from 'vitest';
import { rankList } from '../../src/core/ranking.ts';
import type { MatchRecord } from '../../src/core/types.ts';
import { PAGE_HEIGHT, PAGE_WIDTH, renderPage } from '../../src/render/page.ts';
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
import { blankCanvas } from '../headless/blankCanvas.ts';

const match = (issue: number, score: [number, number] = [5, 3]): MatchRecord => ({
  issue,
  day: '2026-12-21',
  dateLabel: 'MON 21 DEC 2026',
  sides: [{ cpu: null }, { cpu: 'aggro' }],
  score,
  winner: 0,
  clashes: [
    {
      n: 1,
      a: { move: 'strike', t: 0.2, sharp: true },
      b: { move: 'dash', t: 0.2, sharp: false },
      res: { winner: 0, kind: 'strikeWins' },
      word: 'KRAK!',
      caption: 'STRIKE BEATS DASH',
    },
  ],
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
const pageText = (record: MatchRecord): string[] => {
  const texts: string[] = [];
  const g = blankCanvas(PAGE_WIDTH, PAGE_HEIGHT).getContext('2d') as CanvasRenderingContext2D;
  g.fillText = ((text: string) => texts.push(text)) as typeof g.fillText;
  renderPage(g, record);
  return texts;
};
const firstClash = (record: Record<string, unknown>): Record<string, unknown> =>
  (record.clashes as Record<string, unknown>[])[0]!;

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

function countWrites(storage: StorageLike) {
  let writes = 0;
  return {
    storage: {
      getItem: (key: string) => storage.getItem(key),
      setItem: (key: string, value: string) => {
        writes++;
        storage.setItem(key, value);
      },
    } satisfies StorageLike,
    writes: () => writes,
  };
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
    data.matches.forEach((record) => expect(() => pageText(record)).not.toThrow());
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

  test.each<[string, (record: Record<string, unknown>) => void]>([
    ['lock move', (record) => ((firstClash(record).a as Record<string, unknown>).move = 'teleport')],
    ['lock sharp flag', (record) => ((firstClash(record).a as Record<string, unknown>).sharp = 'sharp')],
    ['match sharp count', (record) => (record.sharp = -1)],
    ['score', (record) => (record.score = [5, '3'])],
    ['match winner', (record) => (record.winner = 2)],
    ['clash winner', (record) => ((firstClash(record).res as Record<string, unknown>).winner = 2)],
    ['clash type', (record) => ((firstClash(record).res as Record<string, unknown>).kind = 'unknown')],
    ['word', (record) => (firstClash(record).word = '  ')],
    ['caption', (record) => (firstClash(record).caption = '')],
  ])('skips only a match with an invalid %s', (_field, invalidate) => {
    const invalid = JSON.parse(JSON.stringify(match(2))) as Record<string, unknown>;
    invalidate(invalid);
    const raw = JSON.stringify({ issue: 3, matches: [match(1), invalid, match(3)] });
    const loaded = createLocalStore(fakeStorage({ [SAVE_KEY]: raw }).storage).load();

    expect(loaded.matches).toEqual([match(1), match(3)]);
  });

  test('filters unusable matches but retains optional and legacy-compatible fields', () => {
    const partialClash = {
      n: 1,
      a: { move: 'strike', t: 0.2, sharp: true },
      b: { move: 'dash', t: 0.2, sharp: false },
      res: { winner: 0, kind: 'strikeWins' },
      word: 'KRAK!',
      caption: 'STRIKE BEATS DASH',
    };
    const optional: Record<string, unknown> = JSON.parse(JSON.stringify(match(3)));
    delete optional.name;
    delete optional.sharp;
    delete optional.dateLabel;
    optional.clashes = [partialClash];
    const badBoard = { ...match(2), sides: [null, { cpu: 'aggro' }] };
    const badPage = { ...match(4), clashes: [{ ...partialClash, res: null }] };
    const raw = JSON.stringify({ issue: 4, matches: [match(1), null, badBoard, optional, badPage] });
    const { items, storage } = fakeStorage({ [SAVE_KEY]: raw });

    const loaded = createLocalStore(storage).load();
    expect(issues(loaded)).toEqual([1, 3]);
    expect(loaded.matches[1]).toEqual(optional);
    expect(rankList(loaded.matches).map((m) => m.issue)).toEqual([1, 3]);
    expect(pageText(loaded.matches[1])).toContain('SHARP MOVES 0,  BEST STREAK 2');
    expect(pageText(loaded.matches[1]).some((text) => text.includes('undefined'))).toBe(false);
    expect(items.get(SAVE_KEY)).toBe(raw);
  });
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

  test('keeps halving through more than four writes until the newest match fits', () => {
    const data = withMatches(40);
    const newestOnly = { ...data, matches: [data.matches[39]] };
    const { items, storage } = fakeStorage({}, JSON.stringify(newestOnly).length);
    const counted = countWrites(storage);
    const kept = createLocalStore(counted.storage).save(data);

    expect(counted.writes()).toBe(6);
    expect(kept).toEqual(newestOnly);
    expect(JSON.parse(items.get(SAVE_KEY) ?? '')).toEqual(newestOnly);
  });

  test('writes a single-match save on the first attempt', () => {
    const data = withMatches(1);
    const { items, storage } = fakeStorage({}, JSON.stringify(data).length);
    const counted = countWrites(storage);
    expect(createLocalStore(counted.storage).save(data)).toEqual(data);
    expect(counted.writes()).toBe(1);
    expect(JSON.parse(items.get(SAVE_KEY) ?? '')).toEqual(data);
  });

  test('keeps the full save in memory when even a single match cannot be written', () => {
    const data = withMatches(5);
    const { items, storage } = fakeStorage({}, 0);
    const counted = countWrites(storage);
    const store = createLocalStore(counted.storage);
    expect(store.save(data)).toBe(data);
    expect(counted.writes()).toBe(3);
    expect(items.has(SAVE_KEY)).toBe(false);
    expect(store.load()).toBe(data);
  });
});

describe('the 400-match cap', () => {
  test.each([
    ['browser storage', () => createLocalStore(fakeStorage().storage)],
    ['memory', createMemoryStore],
  ])('%s keeps 300 same-day matches and their leading player', (_name, open) => {
    const store = open();
    let data = emptySave();
    for (let i = 1; i <= 300; i++) {
      data = addMatch(data, match(i, i === 1 ? [5, 0] : [5, 3]));
    }

    const saved = store.save(data);
    expect(saved.matches.filter((m) => m.day === '2026-12-21')).toHaveLength(300);
    expect(rankList(saved.matches)[0].issue).toBe(1);
  });

  test.each([
    ['browser storage', () => createLocalStore(fakeStorage().storage)],
    ['memory', createMemoryStore],
  ])('%s keeps the newest 400', (_name, open) => {
    const store = open();
    for (let i = 1; i <= 415; i++) {
      store.save(addMatch(store.load(), match(i)));
      expect(store.load().matches.length).toBe(Math.min(i, MAX_MATCHES));
    }
    expect(MAX_MATCHES).toBe(400);
    expect(issues(store.load())[0]).toBe(16);
    expect(issues(store.load())[399]).toBe(415);
    expect(store.load().issue).toBe(415);
  });
});
