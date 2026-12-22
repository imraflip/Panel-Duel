import { expect } from 'vitest';
import { START, test } from './support/game.ts';

// The longest step the game takes in one frame (MAX_STEP in src/game.ts), in milliseconds.
const MAX_STEP = 50;

test('any key opens the start screen, and the match starts after 5 seconds', async ({ open }) => {
  const game = await open();
  await game.press('x');
  await game.see(START);
  // Counted as the game counts it, so a slow computer does not change the result.
  const seconds = await game.run(async (maxStep) => {
    const { frames } = window.spy;
    const from = frames.length - 1;
    await window.spy.wait(['CLASH 1 / 12'], false);
    let ms = 0;
    for (let i = from + 1; i < frames.length; i++) ms += Math.min(frames[i] - frames[i - 1], maxStep);
    return ms / 1000;
  }, MAX_STEP);
  // The start screen was already open for a moment when the count began.
  expect(seconds).toBeGreaterThan(4);
  expect(seconds).toBeLessThan(5.2);
});
