import { expect, test } from 'vitest';
import { Duel } from '../../src/core/duel.ts';
import { run } from '../helpers.ts';

test('sharp lock in the flash, early lock is not sharp', () => {
  const d = new Duel({ seed: 3, sides: [{}, { cpu: 'aggro' }] });
  run(d, () => {
    if (d.phase === 'standoff' && d.t > 0.2 && d.clashNo % 2) d.press(0, 'guard');
    if (d.phase === 'flash' && d.t > 0.25) d.press(0, 'strike');
  });
  const mine = d.match.clashes.map((c) => c.a);
  const early = mine.filter((l) => l.move === 'guard');
  const inFlash = mine.filter((l) => l.move === 'strike');
  expect(early.length).toBeGreaterThan(0);
  expect(inFlash.length).toBeGreaterThan(0);
  expect(early.every((l) => !l.sharp && l.t < 0)).toBe(true);
  expect(inFlash.every((l) => l.sharp && l.t > 0.2)).toBe(true);
  expect(d.aborted).toBe(false);
});

test('pressing during a fake flash is a flinch', () => {
  const d = new Duel({ seed: 11, sides: [{}, { cpu: 'patient' }] });
  let flinches = 0;
  run(d, () => {
    if (d.feintActive && d.feintAt !== null && d.t > d.feintAt + 0.2) {
      if (d.press(0, 'strike')) flinches++;
    } else if (d.phase === 'flash' && d.t > 0.2) d.press(0, 'guard');
  });
  const flinched = d.match.clashes.filter((c) => c.a.flinch);
  expect(flinches).toBeGreaterThan(0);
  expect(flinched.length).toBe(flinches);
  expect(flinched.every((c) => c.chapter > 0)).toBe(true);
});

test('a player who never presses is sent back after 3 clashes', () => {
  const d = new Duel({ seed: 5, sides: [{}, { cpu: 'patient' }] });
  run(d);
  expect(d.aborted).toBe(true);
  expect(d.match.clashes.length).toBe(3);
});

test('only the first pick counts', () => {
  const d = new Duel({ seed: 9, sides: [{}, {}] });
  while (d.phase !== 'standoff') d.update(1 / 60);
  expect(d.press(0, 'dash')).toBe(true);
  expect(d.press(0, 'strike')).toBe(false);
  expect(d.locks[0].move).toBe('dash');
});
