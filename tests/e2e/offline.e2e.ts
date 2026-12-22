import { expect, inject } from 'vitest';
import { ATTRACT, PAGE, START, WALL, test } from './support/game.ts';

test('the game asks the network for nothing but its own file', async ({ open }) => {
  const game = await open({ offline: true });
  await game.goOffline();
  await game.press('KeyA');
  await game.see(START);
  await game.skipMatch();
  await game.type('raf');
  await game.press('Enter');
  await game.see(PAGE);
  await game.press('KeyP');
  await game.see(WALL);
  await game.press('Escape');
  await game.see(ATTRACT);
  expect(await game.run(() => document.fonts.check('40px Bangers'))).toBe(true);
  expect(game.requests).toEqual([inject('url')]);
});
