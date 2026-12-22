import { rng } from '../core/rng.ts';
import type { ClashKind, Move, Pair, SavedClash, Side } from '../core/types.ts';
import { burst, halftone, poly, sfx, speedLines } from './comic.ts';
import { drawFighter, type SceneFighter } from './fighter.ts';
import { INK, PAPER, SIDE_COLOR, type Box, type Ctx, type Point } from './theme.ts';

export interface BackgroundOptions {
  super?: boolean;
  dark?: boolean;
  // Halftone dot spacing.
  dot?: number;
  // Chapter scenery to draw. Saved pages have none.
  chapter?: number;
  // Number of speed lines, and their focus point from 0 to 1.
  lines?: number;
  ix?: number;
  iy?: number;
  seed?: number;
}

// The blue and red halves behind a clash.
export function splitBg(g: Ctx, b: Box, o: BackgroundOptions = {}): void {
  if (o.super) {
    superBg(g, b, o);
    return;
  }
  const mid = b.x + b.w * 0.5;
  const sl = b.h * 0.25;
  const e = 4;
  const left: Point[] = [
    [b.x - e, b.y - e],
    [mid + sl, b.y - e],
    [mid - sl, b.y + b.h + e],
    [b.x - e, b.y + b.h + e],
  ];
  const right: Point[] = [
    [mid + sl, b.y - e],
    [b.x + b.w + e, b.y - e],
    [b.x + b.w + e, b.y + b.h + e],
    [mid - sl, b.y + b.h + e],
  ];
  const fills = o.dark ? ['#06172d', '#2c0611'] : ['#0f3e74', '#6e0f2a'];
  const dots = o.dark ? ['#0d3f73', '#741230'] : SIDE_COLOR;
  const step = o.dot || 16;
  [left, right].forEach((half, i) => {
    g.save();
    poly(g, half);
    g.fillStyle = fills[i];
    g.fill();
    g.clip();
    halftone(g, b.x, b.y, b.w, b.h, dots[i], { step, fx: 0, fy: 1, max: step * (o.dark ? 0.42 : 0.5) });
    g.restore();
  });
  if (o.chapter !== undefined) scenery(g, b, o.chapter, !!o.dark);
  if (o.lines) {
    speedLines(
      g,
      b.x + b.w * (o.ix ?? 0.5),
      b.y + b.h * (o.iy ?? 0.45),
      b.h * 0.18,
      Math.hypot(b.w, b.h),
      o.lines,
      'rgba(255,255,255,0.85)',
      o.seed || 5,
    );
  }
}

// Gold background for a super win.
function superBg(g: Ctx, b: Box, o: BackgroundOptions): void {
  const cx = b.x + b.w * (o.ix ?? 0.5);
  const cy = b.y + b.h * (o.iy ?? 0.45);
  g.fillStyle = '#ffcf26';
  g.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
  const step = o.dot || 16;
  g.save();
  g.fillStyle = '#ff7a00';
  for (let y = b.y - step; y < b.y + b.h + step; y += step) {
    for (let x = b.x - step; x < b.x + b.w + step; x += step) {
      const k = Math.min(1, Math.hypot(x - cx, (y - cy) * 1.6) / (b.w * 0.55));
      const r = step * 0.5 * k;
      if (r > 0.4) {
        g.beginPath();
        g.arc(x + ((y / step) % 2 ? step / 2 : 0), y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.restore();
  const lines = o.lines ? o.lines + 30 : 120;
  speedLines(g, cx, cy, b.h * 0.16, Math.hypot(b.w, b.h), lines, 'rgba(255,255,255,0.9)', (o.seed || 5) + 1);
}

// Chapter scenery: rooftop, train, storm.
function scenery(g: Ctx, b: Box, chapter: number, dark: boolean): void {
  const r = rng(31 + chapter * 7);
  const floor = b.y + b.h * 0.93;
  g.save();
  if (chapter === 0) rooftop(g, b, dark, floor, r);
  else if (chapter === 1) train(g, b, dark, floor, r);
  else storm(g, b, dark, floor, r);
  // floor
  g.fillStyle = INK;
  g.fillRect(b.x - 4, floor + b.h * 0.005, b.w + 8, b.h * 0.08);
  if (chapter === 1) {
    // rivets on the train roof
    g.fillStyle = dark ? '#3a3645' : '#6b6578';
    for (let x = b.x + 20; x < b.x + b.w; x += b.w * 0.06) {
      g.beginPath();
      g.arc(x, floor + b.h * 0.03, Math.max(2, b.h * 0.007), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

const ink = (alpha: number): string => `rgba(13,11,16,${alpha})`;

function rooftop(g: Ctx, b: Box, dark: boolean, floor: number, r: () => number): void {
  // moon
  g.globalAlpha = dark ? 0.35 : 0.9;
  g.fillStyle = PAPER;
  g.beginPath();
  g.arc(b.x + b.w * 0.8, b.y + b.h * 0.24, b.h * 0.12, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.lineWidth = Math.max(2, b.h * 0.006);
  g.strokeStyle = INK;
  g.stroke();
  // buildings with lit windows
  let x = b.x - 10;
  while (x < b.x + b.w) {
    const w = b.w * (0.05 + r() * 0.07);
    const h = b.h * (0.18 + r() * 0.3);
    const top = floor - h;
    g.fillStyle = ink(dark ? 0.8 : 0.62);
    g.fillRect(x, top, w - 4, h);
    g.fillStyle = dark ? 'rgba(255,225,77,0.35)' : 'rgba(255,225,77,0.75)';
    for (let wy = top + 12; wy < floor - 16; wy += Math.max(8, b.h * 0.035)) {
      for (let wx = x + 8; wx < x + w - 14; wx += Math.max(8, b.w * 0.012)) {
        if (r() < 0.3) g.fillRect(wx, wy, Math.max(2, b.w * 0.005), Math.max(3, b.h * 0.012));
      }
    }
    x += w;
  }
}

function train(g: Ctx, b: Box, dark: boolean, floor: number, r: () => number): void {
  // hills
  g.fillStyle = ink(dark ? 0.6 : 0.4);
  g.beginPath();
  g.moveTo(b.x, floor);
  for (let i = 0; i <= 12; i++) {
    g.lineTo(b.x + (b.w * i) / 12, floor - b.h * (0.16 + 0.1 * Math.sin(i * 1.7 + 1) + r() * 0.05));
  }
  g.lineTo(b.x + b.w, floor);
  g.closePath();
  g.fill();
  // wind
  g.strokeStyle = dark ? 'rgba(244,236,216,0.18)' : 'rgba(255,255,255,0.55)';
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const yy = b.y + b.h * (0.08 + r() * 0.62);
    const xx = b.x + r() * b.w;
    const len = b.w * (0.08 + r() * 0.2);
    g.lineWidth = 1 + r() * 4;
    g.beginPath();
    g.moveTo(xx, yy);
    g.lineTo(xx + len, yy);
    g.stroke();
  }
}

function storm(g: Ctx, b: Box, dark: boolean, floor: number, r: () => number): void {
  // clouds
  g.fillStyle = ink(dark ? 0.75 : 0.55);
  for (let i = 0; i < 16; i++) {
    const cy = b.y + b.h * (0.02 + r() * 0.08);
    const cr = b.h * (0.09 + r() * 0.07);
    g.beginPath();
    g.arc(b.x + (b.w * i) / 15, cy, cr, 0, Math.PI * 2);
    g.fill();
  }
  // rain
  g.strokeStyle = dark ? 'rgba(200,225,255,0.18)' : 'rgba(255,255,255,0.45)';
  g.lineWidth = Math.max(1, b.h * 0.003);
  for (let i = 0; i < 70; i++) {
    const xx = b.x + r() * b.w;
    const yy = b.y + r() * b.h;
    const l = b.h * 0.06;
    g.beginPath();
    g.moveTo(xx, yy);
    g.lineTo(xx - l * 0.35, yy + l);
    g.stroke();
  }
  // broken ground
  g.fillStyle = ink(dark ? 0.85 : 0.7);
  g.beginPath();
  g.moveTo(b.x, floor - b.h * 0.02);
  for (let i = 0; i <= 10; i++) g.lineTo(b.x + (b.w * i) / 10, floor - b.h * (0.01 + r() * 0.04));
  g.lineTo(b.x + b.w, b.y + b.h + 4);
  g.lineTo(b.x, b.y + b.h + 4);
  g.closePath();
  g.fill();
}

// How one clash is drawn: where the fighters stand, the focus point and the sound word.
export interface SceneSpec {
  f: Pair<SceneFighter>;
  ix: number;
  iy: number;
  burst: boolean;
  word: string;
  chapter?: number;
  super: boolean;
  // Sound word colours.
  top?: string;
  bottom?: string;
}

type Stance = Pick<SceneFighter, 'pose' | 'x' | 'icy'>;

// The winner's stance, the loser's stance and the focus point, with the winner on the left.
function winStances(kind: ClashKind, move: Move | null): { win: Stance; lose: Stance; ix: number } {
  const pose = move ?? 'idle';
  switch (kind) {
    case 'strikeWins':
      return { win: { pose: 'strike', x: 0.3 }, lose: { pose: 'hit', x: 0.7 }, ix: 0.5 };
    case 'guardWins':
      return { win: { pose: 'guard', x: 0.34 }, lose: { pose: 'hit', x: 0.68 }, ix: 0.5 };
    case 'dashWins':
      return { win: { pose: 'dash', x: 0.79 }, lose: { pose: 'hit', x: 0.43 }, ix: 0.6 };
    case 'bladeLock':
      return { win: { pose: 'strike', x: 0.34 }, lose: { pose: 'hit', x: 0.66 }, ix: 0.5 };
    case 'flinch':
      return pose === 'dash'
        ? { win: { pose, x: 0.78 }, lose: { pose: 'hit', x: 0.42 }, ix: 0.6 }
        : { win: { pose, x: 0.32 }, lose: { pose: 'hit', x: 0.68 }, ix: 0.5 };
    default:
      return pose === 'dash'
        ? { win: { pose, x: 0.78 }, lose: { pose: 'idle', x: 0.42, icy: true }, ix: 0.6 }
        : { win: { pose, x: 0.32 }, lose: { pose: 'idle', x: 0.68, icy: true }, ix: 0.5 };
  }
}

function tieFighters(kind: ClashKind, sharp: Pair<boolean>): Pair<SceneFighter> {
  switch (kind) {
    case 'staredown':
      return [
        { pose: 'guard', x: 0.3, dir: 1, sharp: sharp[0] },
        { pose: 'guard', x: 0.7, dir: -1, sharp: sharp[1] },
      ];
    case 'swap':
      return [
        { pose: 'dash', x: 0.75, dir: 1, sharp: sharp[0] },
        { pose: 'dash', x: 0.25, dir: -1, sharp: sharp[1] },
      ];
    case 'deadlock':
      return [
        { pose: 'strike', x: 0.37, dir: 1, sharp: sharp[0] },
        { pose: 'strike', x: 0.63, dir: -1, sharp: sharp[1] },
      ];
    case 'bothFlinch':
      return [
        { pose: 'hit', x: 0.3, dir: 1 },
        { pose: 'hit', x: 0.7, dir: -1 },
      ];
    default:
      return [
        { pose: 'idle', x: 0.3, dir: 1, icy: true },
        { pose: 'idle', x: 0.7, dir: -1, icy: true },
      ];
  }
}

export type SceneClash = Pick<SavedClash, 'a' | 'b' | 'res' | 'word'> & { chapter?: number };

// Panel layout for a clash. Built with the winner on the left, mirrored when Red wins.
export function specFor(rec: SceneClash): SceneSpec {
  const { kind, winner } = rec.res;
  const sharp: Pair<boolean> = [rec.a.sharp, rec.b.sharp];
  let f: Pair<SceneFighter>;
  let ix = 0.5;
  if (winner !== null) {
    const s = winStances(kind, winner === 0 ? rec.a.move : rec.b.move);
    const win: SceneFighter = { ...s.win, dir: 1, sharp: sharp[winner] };
    const lose: SceneFighter = { ...s.lose, dir: -1, sharp: sharp[1 - winner] && !s.lose.icy };
    const mirror = (o: SceneFighter): SceneFighter => ({ ...o, x: 1 - o.x, dir: -o.dir });
    f = winner === 0 ? [win, lose] : [mirror(lose), mirror(win)];
    ix = winner === 0 ? s.ix : 1 - s.ix;
  } else f = tieFighters(kind, sharp);
  const icyWord = kind === 'froze' || kind === 'bothFroze';
  const greyWord = kind === 'flinch' || kind === 'bothFlinch';
  return {
    f,
    ix,
    iy: 0.45,
    burst: kind !== 'staredown' && kind !== 'bothFroze',
    word: rec.word,
    chapter: rec.chapter,
    super: !!rec.res.super,
    top: icyWord || greyWord ? '#ffffff' : undefined,
    bottom: icyWord ? '#6fd3ff' : greyWord ? '#b4a8e6' : undefined,
  };
}

export interface SceneOptions {
  dot?: number;
  lines?: number;
  seed?: number;
  // Burst radii, as parts of the box height.
  br1?: number;
  br2?: number;
  // Show the SHARP! tags.
  tags?: boolean;
  // Show the sound word, at this height (0 to 1) and size.
  word?: boolean;
  wy?: number;
  wsize?: number;
}

// Draws one frozen clash: background, burst, fighters and sound word.
export function scene(g: Ctx, b: Box, spec: SceneSpec, o: SceneOptions = {}): void {
  splitBg(g, b, {
    dot: o.dot,
    lines: o.lines ?? 90,
    ix: spec.ix,
    iy: spec.iy,
    seed: o.seed,
    chapter: spec.chapter,
    super: spec.super,
  });
  const cx = b.x + b.w * spec.ix;
  const cy = b.y + b.h * spec.iy;
  if (spec.burst) {
    const r1 = b.h * (o.br1 || 0.12);
    const r2 = b.h * (o.br2 || 0.3);
    burst(g, cx, cy, r1, r2, 14, '#fff7c2', INK, o.seed || 9, Math.max(3, b.h * 0.012));
  }
  const s = b.h * 0.78;
  const groundY = b.y + b.h * 0.93;
  // The fighter who was hit or frozen goes behind.
  const order: Pair<Side> = spec.f[0].pose === 'hit' || spec.f[0].icy ? [0, 1] : [1, 0];
  order.forEach((i) => drawFighter(g, b, i, spec.f[i], s, groundY, 0.3, o.tags));
  if (o.word) {
    const size = (o.wsize || b.h * 0.25) * (spec.super ? 1.15 : 1);
    sfx(g, spec.word, cx, b.y + b.h * (o.wy ?? 0.19), size, {
      rot: -0.1,
      top: spec.super ? '#ffffff' : spec.top,
      bottom: spec.super ? '#ff2d55' : spec.bottom,
    });
  }
}
