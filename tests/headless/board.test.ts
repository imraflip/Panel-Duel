import { expect, test } from 'vitest';
import { MOVES } from '../../src/core/moves.ts';
import { rng } from '../../src/core/rng.ts';
import { blankCanvas } from './blankCanvas.ts';
import { Booth } from './booth.ts';

const g = blankCanvas(1920, 1080).getContext('2d') as CanvasRenderingContext2D;

test('names are typed, saved and shown on the wall', () => {
  const booth = new Booth({ seed: 33, makeCanvas: blankCanvas });
  const r = rng(1);
  const play = () => booth.playMatch(0.2, () => MOVES[Math.floor(r() * 3)]);

  // F types an F here; the name stops at 10 letters.
  play();
  booth.type('rafliPERMANA');
  booth.game.draw(g);
  booth.key('Enter');
  expect(booth.screen).toBe('page');
  // A key works only after the page has been up for a while.
  booth.key('KeyA');
  expect(booth.screen).toBe('page');
  booth.step(3);
  booth.game.draw(g);
  booth.key('Escape');
  expect(booth.screen).toBe('attract');

  // Nothing typed: it saves by itself after 20 seconds.
  play();
  booth.step(21);
  expect(booth.screen).toBe('page');
  booth.key('Escape');

  // Esc on the name screen still saves the match.
  play();
  booth.type('A  B');
  booth.key('Escape');
  expect(booth.screen).toBe('attract');

  expect(booth.saved.matches.map((m) => m.name)).toEqual(['RAFLIPERMA', '???', 'A B']);
  expect(booth.saved.matches.map((m) => m.issue)).toEqual([1, 2, 3]);
  booth.key('KeyP');
  expect(booth.screen).toBe('wall');
  booth.game.draw(g);
  booth.key('KeyP');
  expect(booth.screen).toBe('attract');
});

test('Esc leaves a match without saving, and P does nothing during it', () => {
  const booth = new Booth({ seed: 5, makeCanvas: blankCanvas });
  booth.key('KeyA');
  booth.until(() => booth.screen === 'match');
  expect(booth.key('KeyP')).toBe(false);
  expect(booth.screen).toBe('match');
  booth.key('Escape');
  expect(booth.screen).toBe('attract');
  expect(booth.saved.matches).toEqual([]);
});

test("a new player's page strip starts empty, whatever the demo was showing", () => {
  const booth = new Booth({ seed: 3, makeCanvas: blankCanvas });
  // Small panels are only drawn on the page strip, or on their way to it.
  let panels = 0;
  const spy = new Proxy(g, {
    get: (target, name: keyof CanvasRenderingContext2D) =>
      name === 'drawImage' ? (image: HTMLCanvasElement) => void (image.width === 150 && panels++) : target[name],
  });
  booth.until(() => booth.duel.match.clashes.length === 2);
  booth.key('KeyA');
  booth.until(() => booth.screen === 'match');
  booth.until(
    () => booth.duel.phase === 'flash',
    () => booth.game.draw(spy),
  );
  expect(panels).toBe(0);
  // The player's own first panel does fly there.
  booth.until(
    () => booth.duel.match.clashes.length === 1 && booth.duel.phase === 'standoff',
    () => booth.game.draw(spy),
  );
  expect(panels).toBeGreaterThan(0);
});

test('a button of the last screen does not work after the screen changed', () => {
  const booth = new Booth({ seed: 5, makeCanvas: blankCanvas });
  booth.key('KeyP');
  booth.game.draw(g);
  const back = [1800, 80] as const;
  booth.key('KeyP');
  expect(booth.screen).toBe('attract');
  // The wall's BACK button was here; now it is a tap on the start screen.
  booth.tap(...back);
  expect(booth.screen).toBe('start');
});

test('move tile taps cover the bumped top and resting bottom edges', () => {
  const startMatch = (each?: () => void): Booth => {
    const booth = new Booth({ seed: 5, makeCanvas: blankCanvas });
    booth.key('KeyA');
    booth.until(() => booth.screen === 'match', each);
    return booth;
  };
  const bumpedFlash = (): { booth: Booth; bump: number } => {
    let time = 0;
    const countTime = () => (time += 1 / 60);
    const booth = startMatch(countTime);
    booth.until(() => booth.duel.phase === 'flash', countTime);
    let bump = 8 * Math.abs(Math.sin(time * 14));
    while (bump <= 7.5) {
      booth.step(1 / 60);
      countTime();
      bump = 8 * Math.abs(Math.sin(time * 14));
    }
    return { booth, bump };
  };

  const top = bumpedFlash();
  top.booth.game.draw(g);
  expect(top.booth.tap(960, 926 - top.bump + 0.5)).toBe(true);
  expect(top.booth.duel.locks[0].move).toBe('guard');

  const bottom = bumpedFlash();
  bottom.booth.game.draw(g);
  expect(bottom.booth.tap(960, 1056)).toBe(true);
  expect(bottom.booth.duel.locks[0].move).toBe('guard');

  const stationary = startMatch();
  stationary.until(() => stationary.duel.phase === 'standoff');
  stationary.game.draw(g);
  expect(stationary.tap(1226, 991)).toBe(true);
  expect(stationary.duel.locks[0].move).toBe('dash');
});

test('the second screen stays on the wall', () => {
  const booth = new Booth({ seed: 5, makeCanvas: blankCanvas, wallOnly: true });
  for (const code of ['Escape', 'KeyP', 'KeyA', 'Space', 'Enter']) booth.key(code);
  booth.game.draw(g);
  booth.step(60);
  expect(booth.screen).toBe('wall');
});
