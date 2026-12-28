import type { MatchRecord } from '../core/types.ts';

// Both booth windows share this key, and the saves already on the booth computer use it.
export const SAVE_KEY = 'panelDuel.v1';
// Saves made before this number was added have the same shape, so they count as version 1.
export const SCHEMA_VERSION = 1;
export const MAX_MATCHES = 400;

const MOVES = new Set(['strike', 'guard', 'dash']);
const CPU_STYLES = new Set(['aggro', 'patient', 'copycat']);
const CLASH_KINDS = new Set([
  'strikeWins',
  'guardWins',
  'dashWins',
  'bladeLock',
  'deadlock',
  'staredown',
  'swap',
  'froze',
  'bothFroze',
  'flinch',
  'bothFlinch',
]);

export interface SaveData {
  version: number;
  // Number of the newest comic page.
  issue: number;
  // Oldest first.
  matches: MatchRecord[];
}

export interface Store {
  load(): SaveData;
  // Returns what was kept: a full browser storage can drop the oldest matches.
  save(data: SaveData): SaveData;
}

export const emptySave = (): SaveData => ({ version: SCHEMA_VERSION, issue: 0, matches: [] });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function usableSide(value: unknown): boolean {
  return isRecord(value) && (value.cpu === null || CPU_STYLES.has(value.cpu as string));
}

function usableLock(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value.move === null || MOVES.has(value.move as string)) &&
    (value.sharp === undefined || typeof value.sharp === 'boolean')
  );
}

function usableClash(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.res)) return false;
  const res = value.res;
  return (
    typeof value.n === 'number' &&
    Number.isInteger(value.n) &&
    value.n > 0 &&
    usableLock(value.a) &&
    usableLock(value.b) &&
    (res.winner === null || res.winner === 0 || res.winner === 1) &&
    CLASH_KINDS.has(res.kind as string) &&
    (res.super === undefined || typeof res.super === 'boolean') &&
    typeof value.word === 'string' &&
    value.word.trim().length > 0 &&
    typeof value.caption === 'string' &&
    value.caption.trim().length > 0
  );
}

function usableMatch(value: unknown): value is MatchRecord {
  if (!isRecord(value)) return false;
  const score = value.score;
  return (
    typeof value.issue === 'number' &&
    Number.isSafeInteger(value.issue) &&
    value.issue > 0 &&
    typeof value.day === 'string' &&
    value.day.length > 0 &&
    Array.isArray(value.sides) &&
    value.sides.length === 2 &&
    value.sides.every(usableSide) &&
    Array.isArray(score) &&
    score.length === 2 &&
    score.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0) &&
    (value.winner === null || value.winner === 0 || value.winner === 1) &&
    typeof value.humans === 'number' &&
    Number.isInteger(value.humans) &&
    value.humans >= 0 &&
    value.humans <= 2 &&
    typeof value.bestStreak === 'number' &&
    Number.isFinite(value.bestStreak) &&
    value.bestStreak >= 0 &&
    (value.sharp === undefined ||
      (typeof value.sharp === 'number' && Number.isFinite(value.sharp) && value.sharp >= 0)) &&
    (value.name === undefined || typeof value.name === 'string') &&
    (value.dateLabel === undefined || typeof value.dateLabel === 'string') &&
    Array.isArray(value.clashes) &&
    value.clashes.length > 0 &&
    value.clashes.every(usableClash)
  );
}

// Turns whatever was stored into save data. Anything unreadable becomes an empty save.
export function readSave(raw: unknown): SaveData {
  if (typeof raw !== 'object' || raw === null) return emptySave();
  const { issue, matches } = raw as Partial<SaveData>;
  if (!Array.isArray(matches)) return emptySave();
  return { version: SCHEMA_VERSION, issue: issue || 0, matches: matches.filter(usableMatch) };
}

// Adds a finished match and drops the oldest ones over the limit.
export function addMatch(data: SaveData, match: MatchRecord): SaveData {
  return { ...data, issue: match.issue, matches: [...data.matches, match].slice(-MAX_MATCHES) };
}

export function createMemoryStore(): Store {
  let kept = emptySave();
  return {
    load: () => kept,
    save: (data) => (kept = data),
  };
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function createLocalStore(storage: StorageLike): Store {
  // Holds the matches when the browser refuses to write them.
  let unsaved: SaveData | null = null;
  return {
    load() {
      if (unsaved) return unsaved;
      try {
        return readSave(JSON.parse(storage.getItem(SAVE_KEY) ?? 'null'));
      } catch {
        return emptySave();
      }
    },
    save(data) {
      let kept = data;
      while (true) {
        try {
          storage.setItem(SAVE_KEY, JSON.stringify(kept));
          unsaved = null;
          return kept;
        } catch {
          // Storage is full: try again with the newer half, but never drop the newest match.
          if (kept.matches.length < 2) break;
          kept = { ...kept, matches: kept.matches.slice(Math.ceil(kept.matches.length / 2)) };
        }
      }
      unsaved = data;
      return data;
    },
  };
}

// Uses the browser's storage, or memory when it is blocked.
export function openStore(getStorage: () => StorageLike = () => window.localStorage): Store {
  try {
    const storage = getStorage();
    storage.getItem(SAVE_KEY);
    return createLocalStore(storage);
  } catch {
    return createMemoryStore();
  }
}
