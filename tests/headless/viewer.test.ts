import { beforeEach, expect, test } from 'vitest';
import { MOVES } from '../../src/core/moves.ts';
import { rng } from '../../src/core/rng.ts';
import { BookScreen } from '../../src/screens/book.ts';
import { blankCanvas } from './blankCanvas.ts';
import { Booth } from './booth.ts';

const g = blankCanvas(1920, 1080).getContext('2d') as CanvasRenderingContext2D;
// The newest page on the wall.
const NEWEST = [670 + 135, 200 + 180] as const;
const TURN = 1;

let booth: Booth;
const page = (): number | null => (booth.game.screen instanceof BookScreen ? booth.game.screen.page : null);

beforeEach(() => {
  booth = new Booth({ seed: 21, makeCanvas: blankCanvas });
  const r = rng(12345);
  for (let i = 0; i < 3; i++) {
    booth.playMatch(0.25, () => MOVES[Math.floor(r() * 3)]);
    booth.key('Enter');
    booth.key('Escape');
  }
  booth.key('KeyP');
  booth.game.draw(g);
});

test('a page on the wall opens the book, and Esc closes it', () => {
  booth.tap(...NEWEST);
  expect(booth.screen).toBe('book');
  expect(page()).toBe(2);
  booth.game.draw(g);
  booth.key('Escape');
  expect(booth.screen).toBe('wall');
});

test('arrow keys turn the pages and stop at both ends', () => {
  booth.tap(...NEWEST);
  booth.key('ArrowRight');
  booth.step(TURN, () => booth.game.draw(g));
  expect(page()).toBe(2);
  // The second press waits for the first turn to end.
  booth.key('ArrowLeft');
  booth.key('ArrowLeft');
  booth.step(TURN, () => booth.game.draw(g));
  expect(page()).toBe(1);
  booth.step(TURN);
  expect(page()).toBe(0);
  booth.key('ArrowLeft');
  booth.step(TURN);
  expect(page()).toBe(0);
});

test('tiles are found in a wide window too', () => {
  booth.game.setWidth(2600);
  booth.game.draw(g);
  booth.tap(NEWEST[0] + (2600 - 1920) / 2, NEWEST[1]);
  expect(page()).toBe(2);
});
