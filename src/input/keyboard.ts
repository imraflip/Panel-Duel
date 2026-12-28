import type { Move } from '../core/types.ts';
import type { Action } from './actions.ts';

// The same key means different things while playing, typing a name or reading the book.
export type KeyMode = 'play' | 'name' | 'book';

const MOVE_KEYS: Readonly<Record<string, Move>> = { KeyA: 'strike', KeyS: 'guard', KeyD: 'dash' };
// Left to the browser and the system.
const SYSTEM_KEY = /^(Meta|OS|F\d+|Fn)/;

// Held keys and browser shortcuts are never game input.
export function ignoresKey(e: Pick<KeyboardEvent, 'repeat' | 'ctrlKey' | 'metaKey' | 'altKey'>): boolean {
  return e.repeat || e.ctrlKey || e.metaKey || e.altKey;
}

// `code` is the physical key, `key` the letter it types. Returns null for keys left to the browser.
export function keyAction(code: string, key: string, mode: KeyMode): Action | null {
  if (mode === 'name') return nameAction(code, key);
  if (code === 'KeyF') return { type: 'fullscreen' };
  if (mode === 'book') return SYSTEM_KEY.test(code) ? null : bookAction(code);
  if (code === 'KeyM') return { type: 'sound' };
  if (code === 'KeyP') return { type: 'wall' };
  if (code === 'Escape') return { type: 'back' };
  if (Object.hasOwn(MOVE_KEYS, code)) return { type: 'move', move: MOVE_KEYS[code] };
  return SYSTEM_KEY.test(code) ? null : { type: 'any' };
}

function nameAction(code: string, key: string): Action | null {
  if (code === 'Escape') return { type: 'back' };
  if (SYSTEM_KEY.test(code)) return null;
  if (code === 'Enter' || code === 'NumpadEnter') return { type: 'confirm' };
  if (code === 'Backspace') return { type: 'erase' };
  if (key.length === 1 && /[a-z0-9 ]/i.test(key)) return { type: 'char', char: key.toUpperCase() };
  return { type: 'none' };
}

function bookAction(code: string): Action {
  if (code === 'ArrowRight') return { type: 'turn', dir: 1 };
  if (code === 'ArrowLeft') return { type: 'turn', dir: -1 };
  if (code === 'Escape' || code === 'Backspace') return { type: 'back' };
  return { type: 'none' };
}
