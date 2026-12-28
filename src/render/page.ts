import { STYLES } from '../core/cpu.ts';
import { rng } from '../core/rng.ts';
import type { MatchRecord, SavedClash, Side } from '../core/types.ts';
import { caption, halftone, panel } from './comic.ts';
import { scene, specFor } from './scene.ts';
import { INK, PAPER, SIDE_COLOR, YELLOW, font, lerp, type Ctx, type Point } from './theme.ts';

export const PAGE_WIDTH = 1080;
export const PAGE_HEIGHT = 1440;

// Up to five clashes for the page: the first, the last and the three best in between.
export function pickPanels(clashes: readonly SavedClash[]): SavedClash[] {
  if (clashes.length <= 5) return clashes.slice();
  const score = (c: SavedClash): number =>
    (c.res.winner !== null ? 2 : 0) +
    (c.a.sharp || c.b.sharp ? 2 : 0) +
    (c.res.kind === 'bladeLock' ? 2 : 0) +
    (c.res.kind === 'froze' ? 1 : 0);
  const best = clashes
    .slice(1, -1)
    .map((c, i) => ({ c, i, score: score(c) }))
    .sort((p, q) => q.score - p.score || p.i - q.i)
    .slice(0, 3)
    .sort((p, q) => p.i - q.i)
    .map((p) => p.c);
  return [clashes[0], ...best, clashes[clashes.length - 1]];
}

// Rows of the page for n panels: how many panels, and the part of the height.
function rowsFor(n: number): [panels: number, height: number][] {
  if (n >= 5) {
    return [
      [2, 0.31],
      [2, 0.29],
      [1, 0.4],
    ];
  }
  if (n === 4) {
    return [
      [2, 0.36],
      [1, 0.27],
      [1, 0.37],
    ];
  }
  if (n === 3) {
    return [
      [2, 0.44],
      [1, 0.56],
    ];
  }
  if (n === 2) {
    return [
      [1, 0.45],
      [1, 0.55],
    ];
  }
  return [[1, 1]];
}

// Slightly uneven panels. The same seed always gives the same page.
export function pageLayout(n: number, seed: number): Point[][] {
  const rows = rowsFor(n);
  const top = 232;
  const bottom = 1302;
  const gut = 22;
  const x0 = 40;
  const x1 = 1040;
  const r = rng(seed || 7);
  const avail = bottom - top - gut * (rows.length - 1);
  const jitter = (): number => (r() - 0.5) * 16;
  const out: Point[][] = [];
  let y = top;
  rows.forEach(([panels, part], ri) => {
    const h = avail * part;
    const first = ri === 0;
    const last = ri === rows.length - 1;
    const topL = first ? y : y + jitter() * 0.5;
    const topR = first ? y : y + jitter() * 0.5;
    const botL = last ? y + h : y + h + jitter() * 0.5;
    const botR = last ? y + h : y + h + jitter() * 0.5;
    const split = x0 + (x1 - x0) * (0.42 + r() * 0.16);
    const sa = split + jitter();
    const sb = split + jitter();
    if (panels === 1) {
      out.push([
        [x0, topL],
        [x1, topR],
        [x1, botR],
        [x0, botL],
      ]);
    } else {
      out.push([
        [x0, topL],
        [sa - gut / 2, lerp(topL, topR, 0.45)],
        [sb - gut / 2, lerp(botL, botR, 0.45)],
        [x0, botL],
      ]);
      out.push([
        [sa + gut / 2, lerp(topL, topR, 0.55)],
        [x1, topR],
        [x1, botR],
        [sb + gut / 2, lerp(botL, botR, 0.55)],
      ]);
    }
    y += h + gut;
  });
  return out;
}

function sideName(m: MatchRecord, side: Side): string {
  const { cpu } = m.sides[side];
  if (cpu) return 'CPU ' + STYLES[cpu].label;
  return m.sides[1 - side].cpu ? m.name || 'PLAYER' : 'P' + (side + 1);
}

function resultText(m: MatchRecord): string {
  if (m.winner === null) return "IT'S A DRAW!";
  const who = m.sides[m.winner].cpu ? 'CPU' : m.name && m.name !== '???' ? m.name : 'PLAYER';
  return who + ' WINS ' + Math.max(...m.score) + '-' + Math.min(...m.score) + '!';
}

// Draws a finished match as one comic page, PAGE_WIDTH by PAGE_HEIGHT.
export function renderPage(g: Ctx, m: MatchRecord): void {
  const PW = PAGE_WIDTH;
  const PH = PAGE_HEIGHT;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, PW, PH);
  halftone(g, 0, 0, PW, PH, 'rgba(13,11,16,0.06)', { step: 10, max: 2.2, fx: 0, fy: 1 });
  drawTitle(g, m);

  const picks = pickPanels(m.clashes);
  const quads = pageLayout(picks.length, m.issue);
  picks.forEach((rec, i) => {
    const last = i === picks.length - 1;
    panel(
      g,
      quads[i],
      (gg, b) => {
        scene(gg, b, specFor(rec), {
          word: true,
          dot: last ? 14 : 10,
          lines: last ? 100 : 60,
          br1: 0.08,
          br2: 0.2,
          seed: rec.n * 13 + 1,
          wy: 0.2,
          wsize: b.h * (last ? 0.24 : 0.22),
        });
        caption(gg, 'CLASH ' + rec.n + ': ' + rec.caption, b.x + 18, b.y + b.h - (last ? 70 : 54), {
          size: last ? 28 : 22,
          bg: PAPER,
          rot: 0.01,
        });
        if (last) {
          const text = resultText(m);
          gg.save();
          gg.font = font(50);
          const tw = gg.measureText(text).width + 36;
          gg.restore();
          caption(gg, text, b.x + b.w - tw - 30, b.y + b.h - 96, {
            size: 50,
            bg: m.winner === null ? YELLOW : SIDE_COLOR[m.winner],
            rot: -0.03,
          });
        }
      },
      8,
    );
  });

  g.fillStyle = INK;
  g.font = font(30);
  g.textBaseline = 'alphabetic';
  g.fillText('BLUE: ' + sideName(m, 0) + '  VS  RED: ' + sideName(m, 1), 50, 1360);
  g.textAlign = 'right';
  g.fillText('SHARP MOVES ' + (m.sharp ?? 0) + ',  BEST STREAK ' + m.bestStreak, PW - 50, 1360);
  g.font = font(24);
  g.fillStyle = 'rgba(13,11,16,0.6)';
  g.fillText('FIND THIS PAGE ON THE BOOTH WALL', PW - 50, 1404);
  g.textAlign = 'left';
}

function drawTitle(g: Ctx, m: MatchRecord): void {
  g.fillStyle = INK;
  g.fillRect(40, 36, PAGE_WIDTH - 80, 170);
  g.save();
  g.translate(70, 128);
  g.rotate(-0.04);
  g.font = font(128);
  g.lineWidth = 14;
  g.strokeStyle = INK;
  g.strokeText('PANEL DUEL', 0, 0);
  const grd = g.createLinearGradient(0, -80, 0, 20);
  grd.addColorStop(0, '#fff36b');
  grd.addColorStop(1, '#ff9a1f');
  g.fillStyle = grd;
  g.fillText('PANEL DUEL', 0, 0);
  g.restore();
  g.font = font(34);
  g.fillStyle = PAPER;
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  g.fillText('ISSUE #' + m.issue + ': PLAYER vs CPU', PAGE_WIDTH - 70, 104);
  g.fillText(m.dateLabel || 'BOOTH EDITION', PAGE_WIDTH - 70, 158);
  g.textAlign = 'left';
}
