import { expect } from 'vitest';
import { ATTRACT, NAME, PAGE, START, WALL, WALL_OPEN, test, type GameTab } from './support/game.ts';

// Booth traffic in real time, with the game and the wall in two windows of one Chrome.
// BOOTH_MINUTES=3 npm run booth-test makes a short trial.

const MINUTES = Number(process.env.BOOTH_MINUTES ?? 30);
const MIN_FPS = 50;
const MAX_AWAY = 4 * 60;
// The heap settles in the first minutes. After that it may grow this much, for the matches it keeps.
const WARM_UP = 5;
const MAX_HEAP_GROWTH = 3;
const MOVES = ['KeyA', 'KeyS', 'KeyD'];
const NAMES = ['RAF', 'MIA', 'ZED 2', 'ANNA', 'BO', 'KIM', 'LEO', 'NORA', 'SAM', 'IVY', 'TOM', 'PIP FOX'];

interface Minute {
  minute: number;
  'game fps': number;
  'wall fps': number;
  // The slowest five seconds of either window.
  'worst 5 s': number;
  'game heap MB': number;
  'wall heap MB': number;
  'storage KB': number;
  matches: number;
  errors: number;
  // Longest time outside the start screen so far.
  'away s': number;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const between = (min: number, max: number) => min + Math.random() * (max - min);
const oneOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

async function until(what: string, seconds: number, check: () => Promise<boolean>): Promise<void> {
  const end = Date.now() + seconds * 1000;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`Waited ${seconds} seconds for ${what}`);
    await sleep(250);
  }
}

// Frames per second since the last call, over the whole time and in the slowest five seconds.
async function frameRate(tab: GameTab): Promise<{ fps: number; worst: number }> {
  return tab.run(() => {
    const f = window.spy.frames;
    const all = f.splice(0);
    const fps = ((all.length - 1) * 1000) / (all[all.length - 1] - all[0]);
    let worst = fps;
    for (let from = 0, to = 0; to < all.length; to++) {
      if (all[to] - all[from] < 5000) continue;
      worst = Math.min(worst, ((to - from) * 1000) / (all[to] - all[from]));
      from = to;
    }
    return { fps, worst };
  });
}

class Visitors {
  readonly count: Record<string, number> = {};
  open = true;
  private readonly game: GameTab;
  private readonly wall: GameTab;

  constructor(game: GameTab, wall: GameTab) {
    this.game = game;
    this.wall = wall;
  }

  private note(what: string): void {
    this.count[what] = (this.count[what] ?? 0) + 1;
  }

  async matches(): Promise<number> {
    return (await this.game.saved())?.matches.length ?? 0;
  }

  private async start(): Promise<void> {
    await this.game.press(oneOf(['KeyA', 'KeyS', 'KeyD', 'Space', 'Enter']));
    await this.game.see(START);
  }

  // Picks a move in every flash. Returns false when the match ended before that many clashes.
  private async play(clashes = Infinity): Promise<boolean> {
    for (let n = 0; n < clashes; n++) {
      const next = await this.game.see('PICK RIGHT AFTER*', 'WAIT FOR IT...', 'WAIT FOR THE REAL NOW!', NAME);
      if (next === NAME) return false;
      // A stall can hide a whole flash, like a player who looks away. After the last clash the name screen follows.
      if ((await this.game.see('FLASH', NAME)) === NAME) return false;
      await sleep(between(0, 250));
      await this.game.press(oneOf(MOVES));
      await this.game.gone('FLASH', 'LATE!');
    }
    return true;
  }

  // The match was saved, and the wall counts it without a reload.
  private async onWall(total: number): Promise<void> {
    expect(await this.matches()).toBe(total);
    await until(`${total} duels on the wall`, 5, () => this.wall.run(shows, String(total)));
  }

  async finish(name: string): Promise<void> {
    const before = await this.matches();
    await this.start();
    await this.play();
    if (name) {
      // A late pick may have been typed as a letter.
      await this.game.press('Backspace');
      await this.game.type(name.toLowerCase());
      await this.game.see(name);
      await this.game.press('Enter');
    }
    // Without a name it saves itself after 20 seconds.
    await until('the comic page', 30, () => this.game.has(PAGE));
    await this.onWall(before + 1);
    if (Math.random() < 0.5) {
      await sleep(3000);
      await this.game.press('Escape');
    }
    await until('the start screen after the page', 25, () => this.game.has(ATTRACT));
    this.note(name ? 'finished and typed a name' : 'finished without a name');
  }

  private async walkAway(): Promise<void> {
    const before = await this.matches();
    await this.start();
    await this.play(Math.floor(between(1, 6)));
    await until('the start screen after a player walked away', 90, () => this.game.has(ATTRACT));
    expect(await this.matches()).toBe(before);
    this.note('walked away mid-match');
  }

  private async reset(clashes: number): Promise<void> {
    const before = await this.matches();
    await this.start();
    if (clashes) await this.play(clashes);
    await sleep(between(0, 3000));
    await this.game.press('Escape');
    await this.game.see(ATTRACT);
    expect(await this.matches()).toBe(before);
    this.note('reset with Esc');
  }

  private async lookAtWall(): Promise<void> {
    await this.game.press('KeyP');
    await this.game.see(WALL);
    await sleep(between(2000, 6000));
    await this.game.press('KeyP');
    await this.game.see(ATTRACT);
    this.note('opened the wall with P');
  }

  async atGame(): Promise<void> {
    const names = [...NAMES];
    const nextName = (): string => {
      const name = names.shift() ?? 'GUEST';
      names.push(name);
      return name;
    };
    const visits = [
      () => this.finish(nextName()),
      () => this.walkAway(),
      () => this.reset(0),
      () => this.finish(nextName()),
      () => this.lookAtWall(),
      () => this.reset(Math.ceil(between(0, 5))),
      () => this.finish(''),
    ];
    for (let i = 0; this.open; i++) {
      await visits[i % visits.length]();
      await sleep(between(2000, 8000));
    }
  }

  async atWall(): Promise<void> {
    while (this.open) {
      await sleep(between(10_000, 30_000));
      if (!(await this.wall.has(WALL_OPEN))) continue;
      // The NEW! badge sits on the top right corner of the newest page.
      const badge = await this.wall.find('NEW!');
      await this.wall.click(badge.x - 80, badge.y + 100);
      await this.wall.see('PAGE *');
      for (let turns = between(1, 6); turns > 0; turns--) {
        await sleep(between(500, 2500));
        await this.wall.press(oneOf(['ArrowLeft', 'ArrowLeft', 'ArrowRight']));
      }
      await sleep(between(1000, 10_000));
      await this.wall.press('Escape');
      await this.wall.see(WALL_OPEN);
      this.note('read the book on the wall');
    }
  }
}

// Whether the big DUELS TODAY number is on the wall. Runs inside the page.
function shows(total: string): boolean {
  return window.spy.shown.some((d) => d.text === total && d.size === 90);
}

test(`${MINUTES} minutes of booth traffic, then a new day`, async ({ open }) => {
  const screen = { width: 1920, height: 1080, newWindow: true, fakeClock: true };
  const wall = await open({ ...screen, wall: true });
  const game = await open(screen);
  const visitors = new Visitors(game, wall);
  const log: Minute[] = [];
  let lastStart = Date.now();
  let longestAway = 0;

  const watchStartScreen = async (): Promise<void> => {
    while (visitors.open) {
      if (await game.has(ATTRACT)) lastStart = Date.now();
      longestAway = Math.max(longestAway, (Date.now() - lastStart) / 1000);
      if (longestAway > MAX_AWAY) throw new Error(`The game was away from the start screen for over ${MAX_AWAY} s`);
      await sleep(1000);
    }
  };
  const logMinutes = async (): Promise<void> => {
    await frameRate(game);
    await frameRate(wall);
    const begin = Date.now();
    for (let minute = 1; minute <= MINUTES && visitors.open; minute++) {
      await sleep(begin + minute * 60_000 - Date.now());
      const [g, w] = [await frameRate(game), await frameRate(wall)];
      const chars = await game.run(() =>
        Object.entries(localStorage).reduce((n, [k, v]) => n + k.length + v.length, 0),
      );
      const line: Minute = {
        minute,
        'game fps': +g.fps.toFixed(1),
        'wall fps': +w.fps.toFixed(1),
        'worst 5 s': +Math.min(g.worst, w.worst).toFixed(1),
        'game heap MB': +(await game.heap()).toFixed(2),
        'wall heap MB': +(await wall.heap()).toFixed(2),
        'storage KB': +(chars / 1024).toFixed(1),
        matches: await visitors.matches(),
        errors: game.problems.length + wall.problems.length,
        'away s': Math.round(longestAway),
      };
      log.push(line);
      console.log(JSON.stringify(line));
    }
    visitors.open = false;
  };

  try {
    const all = [visitors.atGame(), visitors.atWall(), watchStartScreen(), logMinutes()];
    // The first failure ends the traffic.
    await Promise.all(all.map((p) => p.finally(() => (visitors.open = false))));
  } finally {
    console.table(log);
    console.log('Visitors:', visitors.count);
  }

  // Midnight: both windows get a new date. The old matches stay saved, but the wall is empty again.
  const old = await visitors.matches();
  expect(old).toBeGreaterThan(0);
  for (const tab of [game, wall]) await tab.setDaysAhead(1);
  await wall.see('NO PAGES YET TODAY*');
  expect(await wall.run(shows, '0')).toBe(true);
  for (const name of NAMES) expect(await wall.has(name), name + ' on the wall after midnight').toBe(false);
  expect(await visitors.matches()).toBe(old);
  await game.press('KeyA');
  await game.see(START);
  await game.skipMatch();
  await game.type('newday');
  await game.press('Enter');
  await game.see(PAGE);
  await wall.see('NEWDAY');
  expect(await wall.run(shows, '1'), 'only the new match counts').toBe(true);
  expect(await wall.has('#2')).toBe(false);
  expect(await visitors.matches()).toBe(old + 1);
  console.log(`New day: ${old} old matches left the wall, 1 new match is on it.`);

  expect(log).toHaveLength(MINUTES);
  for (const m of log) {
    expect(m['game fps'], `game fps in minute ${m.minute}`).toBeGreaterThanOrEqual(MIN_FPS);
    expect(m['wall fps'], `wall fps in minute ${m.minute}`).toBeGreaterThanOrEqual(MIN_FPS);
  }
  for (const heap of ['game heap MB', 'wall heap MB'] as const) {
    const sizes = log.slice(WARM_UP).map((m) => m[heap]);
    if (sizes.length < 10) continue;
    const growth = mean(sizes.slice(-5)) - mean(sizes.slice(0, 5));
    console.log(`${heap}: ${growth.toFixed(2)} MB more in the last 5 minutes than in minutes 6 to 10`);
    expect(growth, heap + ' growth').toBeLessThan(MAX_HEAP_GROWTH);
  }
});
