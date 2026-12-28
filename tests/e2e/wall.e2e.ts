import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import type { SaveData } from '../../src/storage/store.ts';
import { ATTRACT, WALL, WALL_OPEN, test } from './support/game.ts';

const save = JSON.parse(readFileSync(new URL('../fixtures/save-v1.json', import.meta.url), 'utf8')) as SaveData;

test('the wall shows the names, and its pages open as a book', async ({ open }) => {
  const game = await open({ save });
  await game.press('KeyP');
  await game.see(WALL);
  for (const { name } of save.matches) await game.see(name ?? '');
  // The NEW! badge sits on the top right corner of the newest page.
  const badge = await game.find('NEW!');
  await game.click(badge.x - 80, badge.y + 100);
  await game.see('PAGE 3 OF 3*');
  await game.press('ArrowLeft');
  await game.see('PAGE 2 OF 3*');
  await game.press('ArrowRight');
  await game.see('PAGE 3 OF 3*');
  await game.press('Escape');
  await game.see(WALL_OPEN);
  expect(await game.has('PAGE 3 OF 3*')).toBe(false);
  await game.press('KeyP');
  await game.see(ATTRACT);
});

test('#wall at the end of the address opens the second screen', async ({ open }) => {
  const game = await open({ save, wall: true });
  for (const { name } of save.matches) await game.see(name ?? '');
  await game.see(WALL_OPEN);
  expect(await game.has(ATTRACT)).toBe(false);
});
