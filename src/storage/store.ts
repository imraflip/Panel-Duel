import type { MatchRecord } from '../core/types.ts';

// Both booth windows share this key, and the saves already on the booth computer use it.
export const SAVE_KEY = 'panelDuel.v1';
// Saves made before this number was added have the same shape, so they count as version 1.
export const SCHEMA_VERSION = 1;
export const MAX_MATCHES = 60;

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

// Turns whatever was stored into save data. Anything unreadable becomes an empty save.
export function readSave(raw: unknown): SaveData {
  if (typeof raw !== 'object' || raw === null) return emptySave();
  const { issue, matches } = raw as Partial<SaveData>;
  if (!Array.isArray(matches)) return emptySave();
  return { version: SCHEMA_VERSION, issue: issue || 0, matches };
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

const SAVE_TRIES = 4;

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
      for (let i = 0; i < SAVE_TRIES; i++) {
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
