import { expect, test } from 'vitest';
import { MOVES } from '../../src/core/moves.ts';
import { rng } from '../../src/core/rng.ts';
import { MAX_MATCHES } from '../../src/storage/store.ts';
import { blankCanvas } from './blankCanvas.ts';
import { Booth } from './booth.ts';

const MINUTES = 40;

// Many players in a row, mixed inputs, idle walk-aways and Esc presses. The booth must never get stuck.
test('40 minutes of booth traffic', { timeout: 120_000 }, () => {
  const booth = new Booth({ seed: 7, makeCanvas: blankCanvas });
  const r = rng(99);
  const randomMove = () => MOVES[Math.floor(r() * 3)];
  let matches = 0;
  let aborts = 0;
  let longest = 0;
  let started = 0;
  let before = booth.screen;
  let t = 0;
  for (let frame = 0; frame < 60 * 60 * MINUTES; frame++) {
    booth.game.update(1 / 60);
    t += 1 / 60;
    if (booth.screen !== before) {
      if (booth.screen === 'match') started = t;
      if (before === 'match') {
        longest = Math.max(longest, t - started);
        if (booth.screen === 'name') matches++;
        else aborts++;
      }
      before = booth.screen;
    }
    if (booth.screen === 'attract' && r() < 0.004) {
      r();
      booth.move('guard');
    }
    if (booth.screen === 'start' && r() < 0.003) {
      r();
      booth.move('strike');
    }
    if (booth.screen === 'match') {
      const { phase } = booth.duel;
      // In every fifth stretch of five minutes the player walks off.
      const walkedAway = Math.floor(t / 300) % 5 === 4;
      if (!walkedAway && (phase === 'flash' || phase === 'standoff') && r() < (phase === 'flash' ? 0.12 : 0.004)) {
        booth.move(randomMove());
        booth.move(randomMove());
      }
      if (r() < 0.00002) booth.key('Escape');
    }
    if (booth.screen === 'name' && r() < 0.02) {
      const k = r();
      if (k < 0.6) booth.type(String.fromCharCode(65 + Math.floor(r() * 26)));
      else if (k < 0.75) booth.key('Enter');
      else if (k < 0.85) booth.move(randomMove());
      else if (k < 0.87) booth.key('Escape');
    }
    if (booth.screen === 'page' && r() < 0.01) booth.move('dash');
  }
  console.log({ matches, aborts, longest: Math.round(longest), screen: booth.screen });
  expect(matches).toBeGreaterThan(10);
  expect(aborts).toBeGreaterThan(0);
  expect(longest).toBeLessThan(180);
  expect(booth.saved.matches.length).toBe(Math.min(matches, MAX_MATCHES));
  expect(booth.saved.issue).toBe(matches);
  // Left alone, it always comes back to the start screen.
  booth.until(() => booth.screen === 'attract');
});
