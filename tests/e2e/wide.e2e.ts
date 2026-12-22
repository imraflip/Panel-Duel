import { expect } from 'vitest';
import { NAME, PAGE, START, WALL, test, type GameTab } from './support/game.ts';

// The same screen in a 16:9 window and in a wide one of the same height.
const HEIGHT = 730;
const NORMAL = Math.round((HEIGHT * 16) / 9);
const WIDE = 1536;
const EXTRA = WIDE - NORMAL;
// Pixels.
const CLOSE = 1.5;

async function both<T>(game: GameTab, look: () => Promise<T>): Promise<[normal: T, wide: T]> {
  const at = async (width: number): Promise<T> => {
    await game.resize(width, HEIGHT);
    // Two frames after the page knows its new size.
    await game.run(async (w) => {
      while (window.innerWidth !== w) await new Promise((done) => setTimeout(done, 10));
      const { frames } = window.spy;
      const from = frames.length;
      while (frames.length < from + 3) await new Promise((done) => setTimeout(done, 10));
    }, width);
    return look();
  };
  return [await at(NORMAL), await at(WIDE)];
}

function near(value: number, expected: number, what: string): void {
  expect(Math.abs(value - expected), `${what}: ${value} should be ${expected}`).toBeLessThan(CLOSE);
}

// Every text moves by half the extra width, so the whole screen stays in the middle.
async function expectCentred(game: GameTab, texts: string[]): Promise<void> {
  for (const text of texts) {
    const [normal, wide] = await both(game, () => game.find(text));
    near(wide.x, normal.x + EXTRA / 2, text);
    near(wide.y, normal.y, text + ' (height)');
  }
}

test('at 1536x730 the duel fills the width and the other screens stay centred', async ({ open }) => {
  const game = await open({ width: WIDE, height: HEIGHT });
  await game.press('KeyA');
  await expectCentred(game, [START, 'YOU ARE BLUE', 'CPU · *']);

  // The start of the wait for NOW!, when nothing shakes.
  await game.see('PICK RIGHT AFTER*');
  const [normal, wide] = await both(game, async () => ({
    panel: await game.run(() => window.spy.panel),
    you: await game.find('YOU'),
    cpu: await game.find('CPU · *'),
    strip: await game.find('YOUR PAGE SO FAR'),
    sheet: await game.find('STRIKE BEATS DASH'),
    moves: await game.find('GUARD'),
  }));
  if (!normal.panel || !wide.panel) throw new Error('No duel panel on screen');
  near(wide.panel[0], normal.panel[0], 'panel, left edge');
  near(wide.panel[1], normal.panel[1] + EXTRA, 'panel, right edge');
  near(wide.you.x, normal.you.x, 'YOU');
  near(wide.strip.x, normal.strip.x, 'page strip');
  near(wide.cpu.x, normal.cpu.x + EXTRA, 'CPU');
  near(wide.sheet.x, normal.sheet.x + EXTRA, 'cheat sheet');
  near(wide.moves.x, normal.moves.x + EXTRA / 2, 'move tiles');

  await game.skipMatch();
  await expectCentred(game, [NAME, 'SAVE (ENTER)', 'YOUR NAME']);
  await game.press('Enter');
  await expectCentred(game, [PAGE, 'YOU *']);
  await game.press('KeyP');
  await expectCentred(game, [WALL, "TODAY'S PAGES", 'BACK (P)']);
});
