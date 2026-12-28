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
  private readonly down = new Map<number, boolean[]>();

  poll(pads: readonly (PadState | null)[]): Action[] {
    const actions: Action[] = [];
    const connectedSlots = new Set<number>();
    let connected = 0;
    for (let slot = 0; slot < pads.length; slot++) {
      const pad = pads[slot];
      if (!pad) continue;
      connectedSlots.add(slot);
      const eligible = connected < MAX_PADS;
      connected++;
      const previous = this.down.get(slot) ?? [];
      for (const [button, move] of PAD_BUTTONS) {
        const pressed = !!pad.buttons[button]?.pressed;
        if (eligible && pressed && !previous[button]) actions.push({ type: 'move', move });
        previous[button] = pressed;
      }
      this.down.set(slot, previous);
    }
    for (const slot of this.down.keys()) {
      if (!connectedSlots.has(slot)) this.down.delete(slot);
    }
    return actions;
  }
}
