import { expect } from 'vitest';
import { test } from './support/game.ts';

const SECONDS = 3;
const MIN_FPS = 50;

test(`a match runs at ${MIN_FPS} frames per second or more`, async ({ open }) => {
  const game = await open({ width: 1920, height: 1080 });
  await game.press('KeyA');
  await game.see('CLASH 1');
  const fps = await game.run(async (seconds) => {
    const { frames } = window.spy;
    frames.length = 0;
    await new Promise((done) => setTimeout(done, seconds * 1000));
    return ((frames.length - 1) * 1000) / (frames[frames.length - 1] - frames[0]);
  }, SECONDS);
  console.log(`${fps.toFixed(1)} frames per second`);
  expect(fps).toBeGreaterThanOrEqual(MIN_FPS);
});
