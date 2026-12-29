import type { Duel } from '../core/duel.ts';
import type { CpuStyle, MatchRecord } from '../core/types.ts';
import type { Action } from '../input/actions.ts';
import type { KeyMode } from '../input/keyboard.ts';
import type { Ctx } from '../render/theme.ts';

export type ScreenName = 'attract' | 'start' | 'match' | 'name' | 'page' | 'wall' | 'book';

export interface Screen {
  // How loud the theme tune plays behind this screen, 0 to 1. Without this it plays in full.
  musicLevel?(): number;
  readonly name: ScreenName;
  // How the keyboard is read while this screen is open.
  readonly keyMode: KeyMode;
  // Fills wide windows. The other screens keep a 1920-wide layout in the middle.
  readonly fullWidth: boolean;
  // The fight on this screen, if there is one.
  readonly duel?: Duel;
  // Called once, when the game switches to this screen.
  enter(): void;
  update(dt: number): void;
  draw(g: Ctx): void;
  // Returns true when the screen used the action.
  input(action: Action): boolean;
}

// Where to go next, with what that screen needs.
export type Route =
  | { to: 'attract' }
  | { to: 'start' }
  | { to: 'match'; cpu: CpuStyle }
  | { to: 'name'; match: MatchRecord }
  | { to: 'page'; match: MatchRecord }
  | { to: 'wall' }
  // Opens the book at this page, counted from the oldest page of today.
  | { to: 'book'; page: number };
