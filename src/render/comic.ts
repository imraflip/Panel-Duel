import { rng } from '../core/rng.ts';
import { BLUE, INK, PAPER, RED, YELLOW, font, type Box, type Ctx, type Point } from './theme.ts';

export function poly(g: Ctx, pts: readonly Point[]): void {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}

export interface HalftoneOptions {
  step?: number;
  max?: number;
  fx?: number;
  fy?: number;
}

// Halftone dots; size grows along (fx, fy).
export function halftone(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  opt: HalftoneOptions = {},
): void {
  const step = opt.step || 14;
  const max = opt.max || step * 0.48;
  const min = 0.6;
  const fx = opt.fx ?? 0;
  const fy = opt.fy ?? 1;
  g.save();
  g.fillStyle = color;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const R = Math.hypot(w, h) / 2 + step;
  const ca = Math.cos(Math.PI / 4);
  const sa = Math.sin(Math.PI / 4);
  for (let u = -R; u <= R; u += step) {
    for (let v = -R; v <= R; v += step) {
      const px = cx + u * ca - v * sa;
      const py = cy + u * sa + v * ca;
      if (px < x - step || px > x + w + step || py < y - step || py > y + h + step) continue;
      const t = Math.max(0, Math.min(1, ((px - x) / w) * fx + ((py - y) / h) * fy + (fy < 0 ? 1 : 0)));
      const r = min + (max - min) * t;
      if (r < 0.3) continue;
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

// Radial speed lines from a focus point.
export function speedLines(
  g: Ctx,
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  n: number,
  color: string,
  seed = 7,
): void {
  const r = rng(seed);
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.05;
    const w = 0.004 + r() * 0.012;
    const ri = inner * (0.8 + r() * 0.6);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri);
    g.lineTo(cx + Math.cos(a - w) * outer, cy + Math.sin(a - w) * outer);
    g.lineTo(cx + Math.cos(a + w) * outer, cy + Math.sin(a + w) * outer);
    g.closePath();
    g.fill();
  }
  g.restore();
}

// Horizontal motion streaks (for dashes).
export function streaks(g: Ctx, x: number, y: number, w: number, h: number, color: string, n: number, seed = 3): void {
  const r = rng(seed);
  g.save();
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const yy = y + r() * h;
    const xx = x + r() * w * 0.3;
    const len = w * (0.3 + r() * 0.7);
    g.lineWidth = 2 + r() * 6;
    g.beginPath();
    g.moveTo(xx, yy);
    g.lineTo(xx + len, yy);
    g.stroke();
  }
  g.restore();
}

// Jagged impact burst.
export function burst(
  g: Ctx,
  cx: number,
  cy: number,
  r1: number,
  r2: number,
  spikes: number,
  fill: string,
  stroke: string,
  seed = 11,
  lineWidth = 8,
): void {
  const r = rng(seed);
  const pts: Point[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rr = i % 2 ? r1 * (0.85 + r() * 0.3) : r2 * (0.75 + r() * 0.5);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  poly(g, pts);
  g.fillStyle = fill;
  g.fill();
  g.lineJoin = 'miter';
  g.lineWidth = lineWidth;
  g.strokeStyle = stroke;
  g.stroke();
}

export interface SfxOptions {
  rot?: number;
  // Letter colours, from top to bottom.
  top?: string;
  bottom?: string;
}

// Big sound word with layered outline and drop shadow.
export function sfx(g: Ctx, text: string, x: number, y: number, size: number, opt: SfxOptions = {}): void {
  g.save();
  g.translate(x, y);
  g.rotate(opt.rot || -0.12);
  g.font = font(size);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.transform(1, 0, -0.15, 1, 0, 0);
  g.fillStyle = INK;
  g.fillText(text, size * 0.07, size * 0.08);
  g.lineWidth = size * 0.16;
  g.strokeStyle = INK;
  g.strokeText(text, 0, 0);
  g.lineWidth = size * 0.07;
  g.strokeStyle = '#ffffff';
  g.strokeText(text, 0, 0);
  const grd = g.createLinearGradient(0, -size / 2, 0, size / 2);
  grd.addColorStop(0, opt.top || '#fff36b');
  grd.addColorStop(1, opt.bottom || '#ff9a1f');
  g.fillStyle = grd;
  g.fillText(text, 0, 0);
  g.restore();
}

export interface CaptionOptions {
  size?: number;
  bg?: string;
  rot?: number;
}

// Narration caption box. Returns its width.
export function caption(g: Ctx, text: string, x: number, y: number, opt: CaptionOptions = {}): number {
  const size = opt.size || 30;
  g.save();
  g.font = `${size}px Bangers, sans-serif`;
  const w = g.measureText(text).width + 36;
  const h = size + 22;
  g.translate(x, y);
  g.rotate(opt.rot || -0.02);
  g.fillStyle = INK;
  g.fillRect(6, 6, w, h);
  g.fillStyle = opt.bg || '#ffe14d';
  g.fillRect(0, 0, w, h);
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.strokeRect(0, 0, w, h);
  g.fillStyle = INK;
  g.textBaseline = 'middle';
  g.fillText(text, 18, h / 2 + 2);
  g.restore();
  return w;
}

export function centerCaption(g: Ctx, text: string, cx: number, y: number, opt: CaptionOptions = {}): number {
  g.save();
  g.font = font(opt.size || 30);
  const w = g.measureText(text).width + 36;
  g.restore();
  return caption(g, text, cx - w / 2, y, opt);
}

// Quad panel: fill, clip, draw contents, ink border.
export function panel(g: Ctx, pts: readonly Point[], draw: (g: Ctx, box: Box) => void, border = 9): void {
  g.save();
  poly(g, pts);
  g.fillStyle = PAPER;
  g.fill();
  g.clip();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  draw(g, { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y });
  g.restore();
  poly(g, pts);
  g.lineWidth = border;
  g.strokeStyle = INK;
  g.lineJoin = 'miter';
  g.stroke();
}

// The logo is drawn in its own units, with letters 192 high, around the middle of the two panels.
const LOGO_LETTERS = 192;
// Its size for letters of height 1, sword included.
export const LOGO_BOX = { w: 4.7, h: 2.2 };

// Two comic panels, one for each word, with a sword cutting between them.
export function logo(g: Ctx, x: number, y: number, size: number, rot = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(size / LOGO_LETTERS, size / LOGO_LETTERS);
  // prettier-ignore
  logoPanel(g, [[-422, -92], [28, -112], [-26, 112], [-404, 128]], '#0f3e74', BLUE, 4);
  // prettier-ignore
  logoPanel(g, [[64, -114], [422, -129], [406, 95], [10, 110]], '#6e0f2a', RED, 9);
  logoWord(g, 'PANEL', -208, 12);
  logoWord(g, 'DUEL', 222, -4);
  logoSword(g);
  g.restore();
}

function logoPanel(g: Ctx, pts: readonly Point[], bg: string, dots: string, seed: number): void {
  panel(
    g,
    pts,
    (p, b) => {
      p.fillStyle = bg;
      p.fillRect(b.x, b.y, b.w, b.h);
      halftone(p, b.x, b.y, b.w, b.h, dots, { step: 15 });
      speedLines(p, b.x + b.w / 2, b.y + b.h / 2, 70, 900, 60, 'rgba(255,255,255,0.35)', seed);
    },
    11,
  );
}

function logoWord(g: Ctx, text: string, x: number, y: number): void {
  const size = LOGO_LETTERS;
  g.save();
  g.translate(x, y);
  g.transform(1, 0, -0.12, 1, 0, 0);
  g.font = font(size);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.fillStyle = INK;
  g.fillText(text, size * 0.06, size * 0.07);
  g.lineWidth = size * 0.15;
  g.strokeStyle = INK;
  g.strokeText(text, 0, 0);
  g.lineWidth = size * 0.05;
  g.strokeStyle = '#ffffff';
  g.strokeText(text, 0, 0);
  const grd = g.createLinearGradient(0, -size / 2, 0, size / 2);
  grd.addColorStop(0, '#fff36b');
  grd.addColorStop(1, '#ff9a1f');
  g.fillStyle = grd;
  g.fillText(text, 0, 0);
  g.restore();
}

// Drawn along the x axis from the guard at 0 to the tip, then turned to point up.
function logoSword(g: Ctx): void {
  const length = 296;
  g.save();
  g.translate(-18, 134);
  g.rotate(-1.33);
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 14;
  // prettier-ignore
  poly(g, [[0, -10], [length - 40, -10], [length, 7], [0, 10]]);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.fill();
  // prettier-ignore
  poly(g, [[0, 2], [length - 24, 2], [length, 7], [0, 10]]);
  g.fillStyle = '#b9c6d8';
  g.fill();
  g.lineWidth = 9;
  g.strokeRect(-54, -10, 54, 20);
  g.fillStyle = PAPER;
  g.fillRect(-54, -10, 54, 20);
  g.strokeRect(-10, -34, 20, 68);
  g.fillStyle = YELLOW;
  g.fillRect(-10, -34, 20, 68);
  g.restore();
}
