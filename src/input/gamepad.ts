import type { Move } from '../core/types.ts';
import type { Action } from './actions.ts';

// Face buttons left, bottom, right = strike, guard, dash. The top one also guards.
const PAD_BUTTONS: readonly [button: number, move: Move][] = [
  [2, 'strike'],
  [0, 'guard'],
  [1, 'dash'],
  [3, 'guard'],
];
const MAX_PADS = 2;

export interface PadState {
  readonly buttons: readonly { readonly pressed: boolean }[];
}

// Browsers only report which buttons are down, so this remembers the last frame to find new presses.
// Both of the first two pads play Blue.
export class GamepadInput {
  private readonly down: boolean[][] = Array.from({ length: MAX_PADS }, () => []);

  poll(pads: readonly (PadState | null)[]): Action[] {
    const actions: Action[] = [];
    const connected = pads.filter((p) => p !== null).slice(0, MAX_PADS);
    connected.forEach((pad, i) => {
      for (const [button, move] of PAD_BUTTONS) {
        const pressed = !!pad.buttons[button]?.pressed;
        if (pressed && !this.down[i][button]) actions.push({ type: 'move', move });
        this.down[i][button] = pressed;
      }
    });
    return actions;
  }
}
