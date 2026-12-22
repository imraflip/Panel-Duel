import { expect } from 'vitest';
import { ATTRACT, NAME, PAGE, START, test } from './support/game.ts';

const KEYS = ['KeyA', 'KeyS', 'KeyD'];
const MOVES = ['strike', 'guard', 'dash'];

// In real time: 12 to 15 clashes.
test('a full match: every clash is shown, then the name and the comic page', { timeout: 240_000 }, async ({ open }) => {
  const game = await open();
  await game.press('KeyS');
  const seen: string[][] = [];
  for (;;) {
    // Before each flash, J, K and L must not pick anything.
    const next = await game.see('PICK RIGHT AFTER*', 'WAIT FOR IT...', 'WAIT FOR THE REAL NOW!', NAME);
    if (next === NAME) break;
    for (const key of ['KeyJ', 'KeyK', 'KeyL']) await game.press(key);
    await game.see('FLASH');
    await game.run(() => window.spy.seen.clear());
    await game.press(KEYS[seen.length % 3]);
    await game.gone('FLASH', 'LATE!');
    // The frozen panel stays for at least 2.6 seconds; its caption slides in during the first.
    await new Promise((done) => setTimeout(done, 1200));
    seen.push(await game.run(() => [...window.spy.seen]));
  }

  // F types an F here. The name takes letters, digits and spaces, up to 10.
  await game.type('flip 7!');
  await game.see('FLIP 7');
  await game.type(' duel');
  await game.see('FLIP 7 DUE');
  expect(await game.has('10 / 10')).toBe(true);
  expect(await game.run(() => [window.spy.fullscreenCalls, !!document.fullscreenElement])).toEqual([0, false]);
  await game.press('Enter');
  await game.see(PAGE);
  await game.see('FLIP 7 DUE · RANK #1 TODAY');

  const { matches } = await game.saved();
  expect(matches.map((m) => m.name)).toEqual(['FLIP 7 DUE']);
  const [{ clashes }] = matches;
  expect(clashes.length).toBeGreaterThanOrEqual(12);
  expect(seen).toHaveLength(clashes.length);
  clashes.forEach((clash, i) => {
    // The A, S or D pressed after NOW! was the pick, not the J, K or L before it.
    expect(clash.a.move, 'pick in clash ' + clash.n).toBe(MOVES[i % 3]);
    expect(clash.a.t, 'pick time in clash ' + clash.n).toBeGreaterThanOrEqual(0);
    expect(seen[i], 'panel of clash ' + clash.n).toEqual(expect.arrayContaining([clash.word, clash.caption]));
  });

  await game.press('Escape');
  await game.see(ATTRACT);
});

test('J, K and L do nothing during a match', async ({ open }) => {
  const game = await open();
  await game.press('KeyA');
  await game.see(START);
  await game.see('CLASH 1 / 12');
  await game.run(() => window.spy.seen.clear());
  // Three clashes without a pick count as a player who walked away.
  for (let clash = 1; clash <= 3; clash++) {
    for (const moment of [clash < 3 ? 'PICK RIGHT AFTER*' : 'WAIT FOR IT...', 'FLASH']) {
      await game.see(moment);
      for (const key of ['KeyJ', 'KeyK', 'KeyL']) await game.press(key);
    }
    await game.gone('FLASH', 'LATE!');
  }
  await game.see(ATTRACT);
  const seen = await game.run(() => [...window.spy.seen]);
  expect(seen).toContain('CLASH 3 / 12');
  expect(seen).not.toContain('CLASH 4 / 12');
  expect(seen).not.toContain('LOCKED IN. WAIT FOR THE CLASH');
  expect(await game.saved()).toBeNull();
});
