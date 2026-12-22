import type { Move } from '../core/types.ts';

// What the player asked for, whatever device it came from. Each screen decides what to do with it.
export type Action =
  | { type: 'move'; move: Move }
  // Any other key: starts a game from the start screen or the page screen.
  | { type: 'any' }
  | { type: 'back' }
  | { type: 'sound' }
  | { type: 'wall' }
  | { type: 'fullscreen' }
  | { type: 'tap'; x: number; y: number }
  // Typing a name.
  | { type: 'char'; char: string }
  | { type: 'erase' }
  | { type: 'confirm' }
  // The open book on the wall.
  | { type: 'turn'; dir: 1 | -1 }
  // A key this screen keeps from the browser but does not use.
  | { type: 'none' };
