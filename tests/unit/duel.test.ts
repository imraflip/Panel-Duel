import { expect, test } from 'vitest';
import { Duel } from '../../src/core/duel.ts';
import { run } from '../helpers.ts';

const firstFlash = (): Duel => {
  const d = new Duel({ seed: 1, sides: [{}, {}], skipChapters: true, timing: { standoffRange: 0 } });
  d.update(d.dur);
  d.update(d.dur);
  return d;
};

const advancePhase = (d: Duel): void => d.update(Math.max(d.dur - d.t, 0.000001));
const reachPhase = (d: Duel, phase: Duel['phase']): void => {
  for (let steps = 0; d.phase !== phase && steps < 1000; steps++) advancePhase(d);
  if (d.phase !== phase) throw new Error(`Could not reach ${phase}`);
};

const playTieClash = (d: Duel): void => {
  reachPhase(d, 'standoff');
  expect(d.press(0, 'guard')).toBe(true);
  expect(d.press(1, 'guard')).toBe(true);
  reachPhase(d, 'reveal');
  expect(d.rec?.res).toEqual({ winner: null, kind: 'staredown' });
  advancePhase(d);
};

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

test('a pick just inside the flash is sharp and beats a freeze', () => {
  const d = firstFlash();
  expect(d.phase).toBe('flash');
  d.update(d.flashDur - 0.01);
  expect(d.press(0, 'strike')).toBe(true);
  expect(d.locks[0]).toMatchObject({ move: 'strike', sharp: true, late: false });

  advancePhase(d);
  expect(d.phase).toBe('action');
  expect(d.result).toEqual({ winner: 0, kind: 'froze' });
  expect(d.events).toContainEqual({ type: 'action', res: { winner: 0, kind: 'froze' } });
  advancePhase(d);
  expect(d.rec?.a).toMatchObject({ move: 'strike', sharp: true });
});

test('a pick in the late grace is accepted but not sharp', () => {
  const d = firstFlash();
  d.update(d.flashDur + 0.01);
  expect(d.phase).toBe('flash');
  expect(d.press(0, 'strike')).toBe(true);
  expect(d.locks[0]).toMatchObject({ move: 'strike', sharp: false, late: true });

  advancePhase(d);
  expect(d.phase).toBe('action');
  expect(d.result).toEqual({ winner: 0, kind: 'froze' });
  advancePhase(d);
  expect(d.rec?.a).toMatchObject({ move: 'strike', sharp: false, late: true });
});

test('a pick after late grace expires is rejected and both fighters freeze', () => {
  const d = firstFlash();
  d.update(d.flashDur + d.T.grace);
  expect(d.phase).toBe('action');
  expect(d.press(0, 'strike')).toBe(false);
  expect(d.result).toEqual({ winner: null, kind: 'bothFroze' });
  expect(d.events).toContainEqual({ type: 'action', res: { winner: null, kind: 'bothFroze' } });
  advancePhase(d);
  expect(d.rec?.res).toEqual({ winner: null, kind: 'bothFroze' });
});

test('a tied regulation enters sudden death and a deciding clash emits the end event', () => {
  const d = new Duel({ seed: 2, sides: [{}, {}], skipChapters: true });
  for (let i = 0; i < d.match.total; i++) playTieClash(d);
  expect(d.phase).toBe('ready');
  expect(d.match.suddenDeath).toBe(true);
  expect(d.events.some((event) => event.type === 'end')).toBe(false);

  reachPhase(d, 'standoff');
  expect(d.press(0, 'strike')).toBe(true);
  reachPhase(d, 'reveal');
  expect(d.rec?.res).toEqual({ winner: 0, kind: 'froze' });
  advancePhase(d);

  expect(d.phase).toBe('end');
  expect(d.events).toContainEqual({ type: 'end', winner: 0 });
});

test('a tie at the sudden-death hard cap emits a draw end event', () => {
  const d = new Duel({ seed: 2, sides: [{}, {}], skipChapters: true });
  for (let i = 0; i < d.match.hardCap; i++) playTieClash(d);

  expect(d.match.clashes).toHaveLength(d.match.hardCap);
  expect(d.match.winner).toBe(null);
  expect(d.phase).toBe('end');
  expect(d.events).toContainEqual({ type: 'end', winner: null });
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
