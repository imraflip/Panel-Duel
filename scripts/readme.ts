// Draws the pictures of README.md into docs/ with the game's own art.
//   npm run readme-art
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GlobalFonts, createCanvas, type Canvas } from '@napi-rs/canvas';
import { describe } from '../src/core/match.ts';
import { COUNTER, MOVES, resolve } from '../src/core/moves.ts';
import { rng } from '../src/core/rng.ts';
import type { Lock, Move } from '../src/core/types.ts';
import { burst, caption, centerCaption, halftone, logo, panel, poly, sfx, speedLines } from '../src/render/comic.ts';
import { scene, specFor, type SceneSpec } from '../src/render/scene.ts';
import { BLUE, INK, LABEL, PAPER, RED, YELLOW, font, type Ctx } from '../src/render/theme.ts';
import { Booth } from '../tests/headless/booth.ts';

const OUT = fileURLToPath(new URL('../docs/', import.meta.url));
const FONT = fileURLToPath(new URL('../assets/bangers-latin-400-normal.woff2', import.meta.url));

const context = (canvas: Canvas): Ctx => canvas.getContext('2d') as unknown as Ctx;

function save(name: string, canvas: Canvas): void {
  writeFileSync(OUT + name + '.png', canvas.toBuffer('image/png'));
  console.log(name);
}

function draw(name: string, w: number, h: number, paint: (g: Ctx) => void): void {
  const canvas = createCanvas(w, h);
  paint(context(canvas));
  save(name, canvas);
}

function clash(win: Move, lose: Move): SceneSpec {
  const a: Lock = { move: win, t: 0.3, sharp: false };
  const b: Lock = { move: lose, t: 0.3, sharp: false };
  const res = resolve(a, b);
  return specFor({ a, b, res, word: describe(res).word, chapter: 0 });
}

// The fighters on both sides of the logo, as a comic panel on ink.
function poster(name: string, w: number, h: number, size: number, dot: number): void {
  const spec = clash('strike', 'dash');
  // The fighters stand on both sides of the name.
  const side = w / h > 2 ? 0.15 : 0.21;
  spec.f[0].x = side;
  spec.f[1].x = 1 - side;
  spec.ix = 0.5;
  spec.iy = 0.62;
  draw(name, w, h, (g) => {
    g.fillStyle = INK;
    g.fillRect(0, 0, w, h);
    halftone(g, 0, 0, w, h, '#1d1a26', { step: 18 });
    panel(
      g,
      [
        [40, 48],
        [w - 36, 26],
        [w - 60, h - 42],
        [62, h - 24],
      ],
      (p, box) => scene(p, box, spec, { dot, lines: 90, seed: 4 }),
    );
    logo(g, w / 2, h * 0.66, size);
  });
}

// One picture for each move: what it beats, and its key.
function rule(win: Move, lose: Move, key: string): void {
  draw('rule-' + win, 640, 480, (g) => {
    panel(
      g,
      [
        [10, 16],
        [628, 8],
        [620, 392],
        [16, 400],
      ],
      (p, box) => scene(p, box, clash(win, lose), { word: true, dot: 11, lines: 60, wsize: 88, wy: 0.2, seed: 4 }),
    );
    g.fillStyle = BLUE;
    g.fillRect(34, 372, 92, 92);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.strokeRect(34, 372, 92, 92);
    g.fillStyle = INK;
    g.font = font(72);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(key, 80, 422);
    g.textAlign = 'left';
    caption(g, LABEL[win] + ' BEATS ' + LABEL[lose], 140, 392, { size: 48, rot: 0.001 });
  });
}

// A caption box from the game, cut to size on a clear background.
function sign(name: string, text: string, size: number, bg: string): void {
  const measure = context(createCanvas(1, 1));
  measure.font = font(size);
  const w = Math.ceil(measure.measureText(text).width) + 60;
  draw(name, w, size + 56, (g) => caption(g, text, 8, 20, { size, bg, rot: -0.012 }));
}

// The way into the game: a big red button, unlike anything else on the page.
function play(): void {
  draw('play', 1200, 300, (g) => {
    g.fillStyle = INK;
    g.fillRect(34, 40, 1144, 240);
    panel(
      g,
      [
        [18, 28],
        [1166, 16],
        [1158, 256],
        [26, 264],
      ],
      (p, box) => {
        p.fillStyle = RED;
        p.fillRect(box.x, box.y, box.w, box.h);
        halftone(p, box.x, box.y, box.w, box.h, '#c4103a', { step: 16 });
        speedLines(p, 190, 140, 130, 1300, 70, '#ff7d95', 5);
      },
      12,
    );
    burst(g, 190, 140, 78, 122, 14, YELLOW, INK, 3, 8);
    poly(g, [
      [164, 96],
      [164, 184],
      [240, 140],
    ]);
    g.fillStyle = INK;
    g.fill();
    sfx(g, 'PLAY NOW', 720, 116, 150, { rot: -0.02 });
    centerCaption(g, 'CLICK HERE. IT OPENS IN YOUR BROWSER.', 720, 204, { size: 34, bg: PAPER, rot: 0.001 });
  });
}

// Six players, one after another: a super win from the first match, then the wall.
function screens(): void {
  const big = createCanvas(1920, 1080);
  const shot = (name: string): void => {
    const g = context(big);
    g.setTransform(1, 0, 0, 1, 0, 0);
    booth.game.draw(g);
    const small = createCanvas(1280, 720);
    const s = small.getContext('2d');
    s.imageSmoothingQuality = 'high';
    s.drawImage(big, 0, 0, 1280, 720);
    save(name, small);
  };
  const booth = new Booth({ seed: 42, makeCanvas: (w, h) => createCanvas(w, h) as unknown as HTMLCanvasElement });
  const random = rng(7);
  let taken = false;
  ['INKY', 'NOVA', 'PIXEL', 'MANGO', 'COMET', 'BISCUIT'].forEach((name, i) => {
    booth.key('KeyA');
    booth.until(
      () => booth.screen === 'name',
      () => {
        if (booth.screen !== 'match') return;
        const d = booth.duel;
        if (d.phase === 'flash' && d.t > 0.2 && d.t < d.flashDur) {
          const red = d.plans[1]?.move;
          booth.move(red && random() < 0.65 - i * 0.07 ? COUNTER[red] : MOVES[Math.floor(random() * 3)]);
        }
        const { result } = d;
        const good = result?.super && result.winner === 0 && result.kind === 'guardWins' && d.match.meter[1] < 3;
        if (!taken && good && d.phase === 'reveal' && d.t > 1.3) {
          taken = true;
          shot('match');
        }
      },
    );
    booth.type(name);
    booth.key('Enter');
    booth.step(3);
    booth.key('Escape');
  });
  booth.key('KeyP');
  booth.step(0.1);
  shot('wall');
}

GlobalFonts.registerFromPath(FONT, 'Bangers');
mkdirSync(OUT, { recursive: true });
poster('banner', 1600, 640, 190, 15);
// The project picture on Devpost (3:2), and the card GitHub shows when the repository is shared (2:1).
poster('thumbnail', 1500, 1000, 270, 18);
poster('social', 1280, 640, 190, 14);
rule('strike', 'dash', 'A');
rule('guard', 'strike', 'S');
rule('dash', 'guard', 'D');
play();
sign('title-how', 'HOW TO PLAY', 56, YELLOW);
sign('title-booth', 'BOOTH SETUP', 56, YELLOW);
sign('title-architecture', 'ARCHITECTURE', 56, YELLOW);
sign('title-development', 'DEVELOPMENT', 56, YELLOW);
sign('title-jetbrains', 'HOW JETBRAINS TOOLS WERE USED', 56, YELLOW);
sign('title-credits', 'CREDITS AND LICENCE', 56, YELLOW);
// Headings of the Devpost page, which shows pictures at their full size.
sign('story-inspiration', 'INSPIRATION', 34, YELLOW);
sign('story-what', 'WHAT IT DOES', 34, YELLOW);
sign('story-how', 'HOW WE BUILT IT', 34, YELLOW);
sign('story-challenges', 'CHALLENGES WE RAN INTO', 34, YELLOW);
sign('story-proud', "ACCOMPLISHMENTS THAT WE'RE PROUD OF", 34, YELLOW);
sign('story-learned', 'WHAT WE LEARNED', 34, YELLOW);
sign('story-next', "WHAT'S NEXT FOR PANEL DUEL", 34, YELLOW);
screens();
