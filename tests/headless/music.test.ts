import { expect, test } from 'vitest';
import { Game } from '../../src/game.ts';
import { MatchScreen } from '../../src/screens/match.ts';
import { createMemoryStore } from '../../src/storage/store.ts';
import { blankCanvas } from './blankCanvas.ts';

function open(wallOnly = false) {
  let level: number | undefined;
  const game = new Game({
    seed: 3,
    makeCanvas: blankCanvas,
    store: createMemoryStore(),
    dayKey: () => '2026-12-21',
    dateLabel: () => 'MON 21 DEC 2026',
    wallOnly,
    music: (value) => (level = value),
  });
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.05) game.update(0.05);
    return level;
  };
  return { game, run };
}

test('the theme plays on the menus and softer under the duel, but not under the wait', () => {
  const { game, run } = open();
  expect(run(0.1)).toBe(1);
  game.input({ type: 'any' });
  expect(run(1)).toBe(1);
  run(4.1);
  expect(game.screen.name).toBe('match');
  const heard = new Set<string>();
  for (let t = 0; t < 30; t += 0.05) {
    const level = run(0.05);
    if (game.screen instanceof MatchScreen) heard.add(game.screen.duel.phase + ' ' + level);
  }
  expect(heard).toContain('standoff 0');
  expect(heard).toContain('flash 0');
  expect(heard).toContain('impact 0.6');
});

test('sound off and the second screen keep it quiet', () => {
  const { game, run } = open();
  game.input({ type: 'sound' });
  expect(run(0.1)).toBe(0);
  expect(open(true).run(0.1)).toBe(0);
});
