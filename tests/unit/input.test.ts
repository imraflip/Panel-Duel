import { describe, expect, test } from 'vitest';
import { GamepadInput } from '../../src/input/gamepad.ts';
import { ignoresKey, keyAction } from '../../src/input/keyboard.ts';
import { buttonAt, toGame } from '../../src/input/pointer.ts';

describe('keyboard', () => {
  test('only A, S and D play', () => {
    expect(keyAction('KeyA', 'a', 'play')).toEqual({ type: 'move', move: 'strike' });
    expect(keyAction('KeyS', 's', 'play')).toEqual({ type: 'move', move: 'guard' });
    expect(keyAction('KeyD', 'd', 'play')).toEqual({ type: 'move', move: 'dash' });
    for (const code of ['KeyJ', 'KeyK', 'KeyL', 'ArrowLeft', 'Space', 'Enter']) {
      expect(keyAction(code, '', 'play')).toEqual({ type: 'any' });
    }
  });

  test('staff keys, and keys left to the browser', () => {
    expect(keyAction('KeyM', 'm', 'play')).toEqual({ type: 'sound' });
    expect(keyAction('KeyP', 'p', 'play')).toEqual({ type: 'wall' });
    expect(keyAction('KeyF', 'f', 'play')).toEqual({ type: 'fullscreen' });
    expect(keyAction('Escape', 'Escape', 'play')).toEqual({ type: 'back' });
    for (const code of ['F5', 'F11', 'MetaLeft']) {
      expect(keyAction(code, code, 'play')).toBe(null);
      expect(keyAction(code, code, 'name')).toBe(null);
    }
  });

  test('every letter types while a name is entered, F included', () => {
    for (const c of ['f', 'm', 'p', 'a', 'Z', '7', ' ']) {
      expect(keyAction('Key' + c.toUpperCase(), c, 'name')).toEqual({ type: 'char', char: c.toUpperCase() });
    }
    expect(keyAction('Enter', 'Enter', 'name')).toEqual({ type: 'confirm' });
    expect(keyAction('Backspace', 'Backspace', 'name')).toEqual({ type: 'erase' });
    expect(keyAction('Escape', 'Escape', 'name')).toEqual({ type: 'back' });
    for (const key of ['!', 'é', 'Shift']) expect(keyAction('Other', key, 'name')).toEqual({ type: 'none' });
  });

  test('arrows turn the pages of the book', () => {
    expect(keyAction('ArrowRight', '', 'book')).toEqual({ type: 'turn', dir: 1 });
    expect(keyAction('ArrowLeft', '', 'book')).toEqual({ type: 'turn', dir: -1 });
    expect(keyAction('Escape', '', 'book')).toEqual({ type: 'back' });
    expect(keyAction('KeyA', 'a', 'book')).toEqual({ type: 'none' });
  });

  test('book mode leaves function keys to the browser', () => {
    for (const code of ['F5', 'F11']) expect(keyAction(code, code, 'book')).toBe(null);
    expect(keyAction('Backspace', '', 'book')).toEqual({ type: 'back' });
    expect(keyAction('Escape', 'Escape', 'book')).toEqual({ type: 'back' });
    const shifted = { repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: true };
    expect(ignoresKey(shifted)).toBe(false);
  });

  test('held keys and shortcuts are ignored', () => {
    const plain = { repeat: false, ctrlKey: false, metaKey: false, altKey: false };
    expect(ignoresKey(plain)).toBe(false);
    for (const k of ['repeat', 'ctrlKey', 'metaKey', 'altKey']) expect(ignoresKey({ ...plain, [k]: true })).toBe(true);
  });
});

describe('gamepad', () => {
  const pad = (...down: number[]) => ({ buttons: [0, 1, 2, 3].map((b) => ({ pressed: down.includes(b) })) });

  test('a press counts once until it is released', () => {
    const input = new GamepadInput();
    expect(input.poll([pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
    expect(input.poll([pad(2)])).toEqual([]);
    expect(input.poll([pad()])).toEqual([]);
    expect(input.poll([pad(0)])).toEqual([{ type: 'move', move: 'guard' }]);
  });

  test('empty slots are skipped and only two pads play', () => {
    const input = new GamepadInput();
    expect(input.poll([null, pad(1), null, pad(3), pad(2)])).toEqual([
      { type: 'move', move: 'dash' },
      { type: 'move', move: 'guard' },
    ]);
    expect(input.poll([])).toEqual([]);
  });

  test('button history stays with its slot when earlier controllers disconnect', () => {
    const held = new GamepadInput();
    expect(held.poll([pad(), pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
    expect(held.poll([null, pad(2)])).toEqual([]);

    const newlyPressed = new GamepadInput();
    expect(newlyPressed.poll([pad(2), pad()])).toEqual([{ type: 'move', move: 'strike' }]);
    expect(newlyPressed.poll([null, pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
  });

  test('disconnected slots forget held buttons, including after the array shrinks', () => {
    const input = new GamepadInput();
    expect(input.poll([pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
    expect(input.poll([])).toEqual([]);
    expect(input.poll([pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
  });

  test('sparse slots keep independent history across disconnect and reconnect', () => {
    const input = new GamepadInput();
    expect(input.poll([null, pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
    expect(input.poll([null, pad(2)])).toEqual([]);
    expect(input.poll([null])).toEqual([]);
    expect(input.poll([null, pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
  });

  test('only the first two connected slots play, but later slots keep button history', () => {
    const input = new GamepadInput();
    expect(input.poll([pad(), pad(), pad(2)])).toEqual([]);
    expect(input.poll([null, pad(), pad(2)])).toEqual([]);
    expect(input.poll([null, pad(), pad()])).toEqual([]);
    expect(input.poll([null, pad(), pad(2)])).toEqual([{ type: 'move', move: 'strike' }]);
  });
});

describe('pointer', () => {
  test('finds the place in the game layout, with bars and a dense screen', () => {
    const view = { scale: 0.5, ox: 100, oy: 40 };
    expect(toGame({ clientX: 110, clientY: 70 }, { left: 10, top: 0, width: 600 }, 1200, view)).toEqual([200, 200]);
  });

  test('finds the first button under the pointer, edges included', () => {
    const act = () => {};
    const a = { x: 0, y: 0, w: 10, h: 10, act };
    const b = { x: 10, y: 0, w: 10, h: 10, act };
    expect(buttonAt([a, b], 10, 10)).toBe(a);
    expect(buttonAt([a, b], 11, 5)).toBe(b);
    expect(buttonAt([a, b], 21, 5)).toBeUndefined();
  });
});
