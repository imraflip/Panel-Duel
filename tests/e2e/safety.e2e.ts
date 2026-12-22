import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import type { SaveData } from '../../src/storage/store.ts';
import { ATTRACT, PAGE, START, WALL, WALL_OPEN, test, type GameTab } from './support/game.ts';

// Every test here also fails on any console error: see `test` in support/game.ts.

const save = JSON.parse(readFileSync(new URL('../fixtures/save-v1.json', import.meta.url), 'utf8')) as SaveData;

async function escape(game: GameTab): Promise<void> {
  await game.press('Escape');
  await game.see(ATTRACT);
}

async function startMatch(game: GameTab): Promise<void> {
  await game.press('KeyA');
  await game.see(START);
  await game.setFast(1);
  await game.see('CLASH 1 / 12');
  await game.setFast(0);
}

test('Esc returns to the start screen from the countdown and every part of a clash', async ({ open }) => {
  const game = await open();
  await game.press('KeyA');
  await game.see(START);
  await escape(game);
  // The chapter card, the clash number, the wait, NOW! and the frozen panel.
  for (const moment of ['CHAPTER 1', 'CLASH 1', 'PICK RIGHT AFTER*', 'FLASH', 'PANEL']) {
    await startMatch(game);
    if (moment === 'PANEL') {
      await game.see('FLASH');
      await game.press('KeyA');
      await game.gone('FLASH', 'LATE!', 'PICK RIGHT AFTER*');
    } else await game.see(moment);
    await escape(game);
  }
  expect(await game.saved()).toBeNull();
});

test('Esc returns to the start screen from the name and the page', async ({ open }) => {
  const game = await open();
  await game.press('KeyA');
  await game.see(START);
  await game.skipMatch();
  await game.type('raf');
  await escape(game);
  expect((await game.saved()).matches.map((m) => m.name)).toEqual(['RAF']);
  await game.press('KeyA');
  await game.see(START);
  await game.skipMatch();
  await game.press('Enter');
  await game.see(PAGE);
  await escape(game);
});

test('Esc returns to the start screen from the wall, and from the book by way of the wall', async ({ open }) => {
  const game = await open({ save });
  await game.press('KeyP');
  await game.see(WALL);
  await escape(game);
  await game.press('KeyP');
  const badge = await game.find('NEW!');
  await game.click(badge.x - 80, badge.y + 100);
  await game.see('PAGE 3 OF 3*');
  await game.press('Escape');
  await game.see(WALL_OPEN);
  await escape(game);
});
