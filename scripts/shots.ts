// Plays the real game without a browser and saves screenshots of chosen moments into shots/.
//   npm run shots               every group, side by side
//   npm run shots -- book wall  only these groups
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GlobalFonts, createCanvas } from '@napi-rs/canvas';
import { MOVES } from '../src/core/moves.ts';
import { rng } from '../src/core/rng.ts';
import type { Move } from '../src/core/types.ts';
import { Booth } from '../tests/headless/booth.ts';

const OUT = fileURLToPath(new URL('../shots/', import.meta.url));
const FONT = fileURLToPath(new URL('../assets/bangers-latin-400-normal.woff2', import.meta.url));

const screen = createCanvas(1920, 1080);
const g = screen.getContext('2d') as unknown as CanvasRenderingContext2D;

const openBooth = (seed: number): Booth =>
  new Booth({ seed, makeCanvas: (w, h) => createCanvas(w, h) as unknown as HTMLCanvasElement });

function shot(booth: Booth, name: string): void {
  g.setTransform(1, 0, 0, 1, 0, 0);
  booth.game.draw(g);
  writeFileSync(OUT + name + '.png', screen.toBuffer('image/png'));
  console.log(name);
}

// The same picks on every run.
function randomPicks(): () => Move {
  const r = rng(12345);
  return () => MOVES[Math.floor(r() * 3)];
}

// A whole match, from the start screen to the wall.
function match(): void {
  const b = openBooth(42);
  const phase = (p: string) => () => b.duel.phase === p;
  shot(b, '01-attract');
  b.step(4.6);
  shot(b, '02-attract-later');
  b.key('KeyA');
  b.step(0.5);
  shot(b, '03-join');
  b.until(() => b.screen === 'match');
  b.step(0.9);
  shot(b, '04-chapter-card');
  b.until(phase('standoff'));
  b.step(0.6);
  shot(b, '05-standoff');
  b.key('KeyS');
  b.step(0.3);
  shot(b, '06-locked');
  b.until(phase('flash'));
  b.step(0.08);
  shot(b, '07-flash');
  b.until(phase('action'));
  b.step(0.2);
  shot(b, '08-action');
  b.until(phase('impact'));
  b.step(0.02);
  shot(b, '09-impact');
  b.until(phase('reveal'));
  b.step(1.2);
  shot(b, '10-reveal');
  b.until(phase('ready'));
  b.step(0.22);
  shot(b, '11-flight');

  // The rest of the match: sharp moves to fill the meter, one flinch, and each moment once.
  const taken = new Set<string>();
  const once = (when: boolean, name: string): boolean => {
    if (!when || taken.has(name)) return false;
    taken.add(name);
    shot(b, name);
    return true;
  };
  let pick = 0;
  b.until(
    () => b.screen === 'page',
    () => {
      if (b.screen !== 'match') return;
      const d = b.duel;
      const m = d.match;
      const chapter = m.chapterIndex;
      const fake = d.feintActive && d.feintAt !== null && d.t > d.feintAt + 0.2;
      if (once(fake && chapter === 1, '13-feint')) {
        b.move('strike');
        b.step(0.25);
        shot(b, '14-flinched');
      }
      once(d.phase === 'flash' && chapter === 2 && d.t > d.flashDur + 0.1, '17-late');
      if (d.phase === 'flash' && d.t > 0.2 && d.t < d.flashDur - 0.02) {
        b.move((['strike', 'dash', 'guard'] as const)[pick++ % 3]);
      }
      once(d.phase === 'chapter' && chapter === 1 && d.t > 1, '12-train-card');
      once(d.phase === 'standoff' && chapter === 2 && d.t > 0.4, '16-storm');
      once(d.phase === 'standoff' && (m.superReady(0) || m.superReady(1)) && d.t > 0.5, '15-super-ready');
      once(d.phase === 'reveal' && !!d.result?.super && d.t > 1, '18-super-reveal');
      once(d.phase === 'end' && d.t > 0.8, '19-end');
    },
  );
  b.step(3.3);
  shot(b, '20-page');
  b.key('KeyW');
  shot(b, '21-wall');
}

// Four matches with names, then today's board.
function board(): void {
  const b = openBooth(33);
  const pick = randomPicks();
  ['RAFLIPERMANA', 'NOVA', 'KIM', null].forEach((name, i) => {
    b.playMatch(i % 2 ? 0.25 : 0.1, pick);
    if (i === 0) {
      b.type('RAFLI');
      b.step(0.2);
      shot(b, 'n1-name');
      b.type('PERMANA');
    } else if (name) b.type(name);
    if (name) b.key('Enter');
    else b.step(21);
    if (i === 0) {
      b.step(1.5);
      shot(b, 'n2-page');
    }
    b.step(3);
    b.key('Escape');
  });
  b.key('KeyP');
  b.step(0.1);
  shot(b, 'n3-wall');
}

// Plays matches without typing a name, then opens the wall.
function openWall(b: Booth, matches: number): void {
  const pick = randomPicks();
  for (let i = 0; i < matches; i++) {
    b.playMatch(0.25, pick);
    b.until(() => b.screen === 'page');
    b.step(3);
    b.key('Escape');
  }
  b.key('KeyP');
  b.step(0.1);
}

// The comic book, with its pages turning.
function book(): void {
  const b = openBooth(21);
  openWall(b, 3);
  shot(b, 'v0-wall');
  b.tap(640 + 300 + 135, 200 + 180);
  shot(b, 'v1-book');
  b.key('ArrowRight');
  b.step(0.2);
  shot(b, 'v2-turn-a');
  b.step(0.25);
  shot(b, 'v3-turn-b');
  b.step(0.25);
  shot(b, 'v4-turn-c');
  b.step(0.4);
  shot(b, 'v5-after');
  b.key('ArrowLeft');
  b.key('ArrowLeft');
  b.step(0.35);
  shot(b, 'v6-back');
  b.step(2);
  shot(b, 'v7-first');
}

function wall(): void {
  const b = openBooth(21);
  openWall(b, 2);
  shot(b, 'w1-wall');
  b.tap(640 + 135, 200 + 180);
  b.step(0.1);
  shot(b, 'w2-viewer');
  b.key('ArrowLeft');
  shot(b, 'w3-viewer-older');
}

// The stamps over a fighter who picked early and sharp.
function stamps(): void {
  const b = openBooth(5);
  const phase = (p: string) => () => b.screen === 'match' && b.duel.phase === p;
  b.key('KeyA');
  b.until(phase('standoff'));
  b.step(0.4);
  b.key('KeyS');
  b.step(0.3);
  shot(b, 's1-early');
  b.until(phase('ready'));
  b.until(phase('flash'));
  b.step(0.25);
  b.key('KeyD');
  b.step(0.15);
  shot(b, 's2-sharp');
  b.until(phase('reveal'));
  b.step(0.4);
  shot(b, 's3-pop');
}

const GROUPS: Record<string, () => void> = { match, board, book, wall, stamps };

const names = process.argv.slice(2);
const unknown = names.filter((n) => !(n in GROUPS));
if (unknown.length) throw new Error('unknown group ' + unknown + ', use ' + Object.keys(GROUPS));
mkdirSync(OUT, { recursive: true });
if (names.length === 1) {
  GlobalFonts.registerFromPath(FONT, 'Bangers');
  GROUPS[names[0]]();
} else {
  // One process per group, to use more than one processor core.
  for (const name of names.length ? names : Object.keys(GROUPS)) {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' });
    child.on('exit', (code) => {
      if (code) process.exitCode = 1;
    });
  }
}
