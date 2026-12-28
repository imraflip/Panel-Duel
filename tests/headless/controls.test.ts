import { expect, test } from 'vitest';
import { MOVES } from '../../src/core/moves.ts';
import type { Move } from '../../src/core/types.ts';
import { GamepadInput } from '../../src/input/gamepad.ts';
import { blankCanvas } from './blankCanvas.ts';
import { Booth } from './booth.ts';

const FRAME = 1 / 60;
const MAX_FRAMES = 400 * 60;
const BUTTON: Record<Move, number> = { strike: 2, guard: 0, dash: 1 };

test('a gamepad plays every clash and saves the comic page', () => {
  const booth = new Booth({ seed: 33, makeCanvas: blankCanvas });
  const input = new GamepadInput();
  const intended: Move[] = [];
  const poll = (move?: Move) => {
    const buttons = [0, 1, 2, 3].map((button) => ({ pressed: move !== undefined && button === BUTTON[move] }));
    const actions = input.poll([{ buttons }]);
    expect(actions).toEqual(move ? [{ type: 'move', move }] : []);
    for (const action of actions) booth.game.input(action);
  };

  expect(booth.screen).toBe('attract');
  poll('strike');
  expect(booth.screen).toBe('start');
  let sawMatch = false;
  let total = 0;
  let hardCap = 0;
  for (let frame = 0; frame < MAX_FRAMES && booth.screen !== 'name'; frame++) {
    expect(['start', 'match']).toContain(booth.screen);
    let move: Move | undefined;
    if (booth.screen === 'match') {
      sawMatch = true;
      const duel = booth.duel;
      total = duel.match.total;
      hardCap = duel.match.hardCap;
      if (duel.phase === 'flash' && intended.length === duel.match.clashes.length) {
        move = MOVES[intended.length % MOVES.length];
        intended.push(move);
      }
    }
    poll(move);
    booth.game.update(FRAME);
  }

  expect(sawMatch).toBe(true);
  expect(booth.screen).toBe('name');
  expect(booth.saved.matches).toHaveLength(0);
  poll('guard');
  expect(booth.screen).toBe('page');
  expect(booth.saved.matches).toHaveLength(1);
  const match = booth.saved.matches[0];
  expect(match.clashes.length).toBeGreaterThanOrEqual(12);
  expect(match.clashes.length).toBeGreaterThanOrEqual(total);
  expect(match.clashes.length).toBeLessThanOrEqual(hardCap);
  expect(match.sharp).toBe(match.clashes.length);
  expect(match.sharp).toBeGreaterThan(0);
  expect(new Set(intended)).toEqual(new Set(MOVES));
  expect(match.clashes.map((clash) => clash.a.move)).toEqual(intended);
  expect(match.clashes.every((clash) => clash.a.sharp)).toBe(true);
  booth.game.draw(blankCanvas(1920, 1080).getContext('2d') as CanvasRenderingContext2D);
});

test('move tile taps play every clash and the comic page saves itself', () => {
  const booth = new Booth({ seed: 33, makeCanvas: blankCanvas });
  const g = blankCanvas(1920, 1080).getContext('2d') as CanvasRenderingContext2D;
  const intended: Move[] = [];
  const tileX = [694, 960, 1226];

  expect(booth.screen).toBe('attract');
  expect(booth.tap(tileX[0], 991)).toBe(true);
  expect(booth.screen).toBe('start');
  let time = 0;
  let sawMatch = false;
  let total = 0;
  let hardCap = 0;
  for (let frame = 0; frame < MAX_FRAMES && booth.screen !== 'name'; frame++) {
    expect(['start', 'match']).toContain(booth.screen);
    if (booth.screen === 'match') {
      sawMatch = true;
      const duel = booth.duel;
      total = duel.match.total;
      hardCap = duel.match.hardCap;
      if (duel.phase === 'flash' && intended.length === duel.match.clashes.length) {
        const index = intended.length % MOVES.length;
        booth.game.draw(g);
        const bump = Math.abs(Math.sin(time * 14)) * 8;
        expect(booth.tap(tileX[index], 991 - bump)).toBe(true);
        intended.push(MOVES[index]);
      }
    }
    booth.game.update(FRAME);
    time += FRAME;
  }

  expect(sawMatch).toBe(true);
  expect(booth.screen).toBe('name');
  expect(booth.saved.matches).toHaveLength(0);
  for (let frame = 0; frame < 21 * 60 && booth.screen !== 'page'; frame++) {
    expect(booth.screen).toBe('name');
    booth.game.update(FRAME);
  }
  expect(booth.screen).toBe('page');
  expect(booth.saved.matches).toHaveLength(1);
  const match = booth.saved.matches[0];
  expect(match.clashes.length).toBeGreaterThanOrEqual(12);
  expect(match.clashes.length).toBeGreaterThanOrEqual(total);
  expect(match.clashes.length).toBeLessThanOrEqual(hardCap);
  expect(match.sharp).toBe(match.clashes.length);
  expect(match.sharp).toBeGreaterThan(0);
  expect(new Set(intended)).toEqual(new Set(MOVES));
  expect(match.clashes.map((clash) => clash.a.move)).toEqual(intended);
  expect(match.clashes.every((clash) => clash.a.sharp)).toBe(true);
  booth.game.draw(g);
});
