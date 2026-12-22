import type { Side } from '../core/types.ts';
import { burst, caption, centerCaption, sfx } from '../render/comic.ts';
import {
  INK,
  PAPER,
  SIDE_COLOR,
  YELLOW,
  clamp,
  easeBack,
  easeOut,
  font,
  lerp,
  type Box,
  type Ctx,
} from '../render/theme.ts';
import type { Duel } from '../core/duel.ts';

// The things that pop up over the fight: pick stamps, tells, NOW! and the chapter card.

export type PickKind = 'sharp' | 'early' | 'late' | 'flinch';

const STAMP_TEXT: Readonly<Record<PickKind, string>> = {
  sharp: 'SHARP!',
  early: 'LOCKED!',
  late: 'LATE!',
  flinch: 'FLINCHED!',
};
const STAMP_NOTE: Readonly<Partial<Record<PickKind, string>>> = {
  sharp: '+1 SUPER',
  early: 'TOO EARLY FOR SHARP',
  late: 'TOO LATE FOR SHARP',
};

function stampColor(kind: PickKind, side: Side): string {
  if (kind === 'sharp') return YELLOW;
  if (kind === 'late') return '#bdb7c4';
  if (kind === 'flinch') return '#b4a8e6';
  return SIDE_COLOR[side];
}

// The stamp over a fighter who picked. Players see whether their pick was sharp, early or late.
// `k` goes from 0 to 1 while the stamp lands.
export function stamp(g: Ctx, x: number, y: number, side: Side, k: number, kind: PickKind, human: boolean): void {
  const sc = lerp(2, 1, easeOut(k));
  g.save();
  g.globalAlpha = clamp(k * 2);
  g.translate(x, y);
  g.rotate(side ? 0.12 : -0.12);
  g.scale(sc, sc);
  if (kind === 'sharp') burst(g, 0, -6, 120, 170, 14, '#fff7c2', INK, 13, 6);
  g.font = font(64);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(STAMP_TEXT[kind]).width + 50;
  g.fillStyle = INK;
  g.fillRect(-w / 2 + 8, -48, w, 100);
  g.fillStyle = stampColor(kind, side);
  g.fillRect(-w / 2, -56, w, 100);
  g.lineWidth = 6;
  g.strokeStyle = INK;
  g.strokeRect(-w / 2, -56, w, 100);
  g.fillStyle = INK;
  g.fillText(STAMP_TEXT[kind], 0, -4);
  const note = human && STAMP_NOTE[kind];
  if (note) {
    g.font = font(30);
    const nw = g.measureText(note).width + 28;
    g.fillStyle = PAPER;
    g.fillRect(-nw / 2, 52, nw, 42);
    g.lineWidth = 4;
    g.strokeRect(-nw / 2, 52, nw, 42);
    g.fillStyle = INK;
    g.fillText(note, 0, 74);
  }
  g.restore();
}

// A thought bubble over a fighter who used the same move twice.
export function bubble(g: Ctx, x: number, y: number, text: string, side: Side): void {
  g.save();
  g.font = font(34);
  const w = g.measureText(text).width + 56;
  const h = 74;
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.fillStyle = PAPER;
  g.beginPath();
  g.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  const dir = side ? 1 : -1;
  [
    [0.55, 18],
    [0.75, 11],
  ].forEach(([k, r], j) => {
    g.beginPath();
    g.arc(x + dir * w * 0.22 * (j + 1), y + h * k + 10 + j * 18, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  });
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 2);
  g.restore();
}

export function chapterCard(g: Ctx, b: Box, d: Duel): void {
  const index = d.match.chapterIndex;
  const { name, rule } = d.match.chapter;
  g.save();
  g.globalAlpha = clamp((d.dur - d.t) / 0.3);
  g.translate(b.x + b.w / 2, b.y + b.h * 0.42 + lerp(-500, 0, easeOut(d.t / 0.4)));
  g.rotate(-0.03);
  g.fillStyle = INK;
  g.fillRect(-560 + 12, -170 + 12, 1120, 330);
  g.fillStyle = '#17151f';
  g.fillRect(-560, -170, 1120, 330);
  g.lineWidth = 10;
  g.strokeStyle = YELLOW;
  g.strokeRect(-560, -170, 1120, 330);
  sfx(g, 'CHAPTER ' + (index + 1), 0, -78, 130, { rot: -0.03 });
  centerCaption(g, name, 0, 0, { size: 60, rot: 0.01 });
  centerCaption(g, rule, 0, 100, { size: 30, bg: PAPER, rot: -0.01 });
  g.restore();
}

// The fake flash.
export function fakeFlash(g: Ctx, b: Box, d: Duel, time: number): void {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h * 0.42;
  const k = (d.t - (d.feintAt ?? 0)) / d.T.feint;
  const pop = easeBack(k / 0.25) * (1 - 0.1 * k);
  g.save();
  g.translate(cx, cy);
  g.scale(pop, pop);
  g.rotate(Math.sin(time * 30) * 0.03);
  g.translate(-cx, -cy);
  burst(g, cx, cy, 110, 230, 16, '#e7e2f4', INK, 31, 9);
  sfx(g, 'NOW?', cx, cy - 6, 190, { rot: -0.08, top: '#ffffff', bottom: '#9d8fd0' });
  g.restore();
}

// NOW! with the time left for a sharp move, then LATE!
export function realFlash(g: Ctx, b: Box, d: Duel): void {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h * 0.42;
  const pop = easeBack(d.t / 0.12);
  const late = d.t > d.flashDur;
  g.save();
  g.translate(cx, cy);
  g.scale(pop, pop);
  g.translate(-cx, -cy);
  burst(g, cx, cy, 120, 250, 16, late ? '#d9d4cc' : '#fff7c2', INK, 31, 9);
  if (late) sfx(g, 'LATE!', cx, cy - 6, 170, { rot: -0.08, top: '#ffffff', bottom: '#8a8494' });
  else sfx(g, 'NOW!', cx, cy - 6, 200, { rot: -0.08 });
  g.restore();
  // No bar when both sides have already picked.
  if (d.dur > 0.3) {
    g.fillStyle = INK;
    g.fillRect(cx - 210, cy + 170, 420, 26);
    g.fillStyle = YELLOW;
    g.fillRect(cx - 204, cy + 176, 408 * clamp(1 - d.t / d.flashDur), 14);
  }
}

// The sound word, x2 and caption that land on a frozen clash. `t` is seconds since it appeared.
export function revealWords(
  g: Ctx,
  b: Box,
  rec: { word: string; caption: string },
  spec: { ix: number; super: boolean; top?: string; bottom?: string },
  t: number,
): void {
  const sup = spec.super;
  const ws = t < 0.18 ? lerp(sup ? 3 : 2.2, 0.92, t / 0.18) : lerp(0.92, 1, easeOut((t - 0.18) / 0.2));
  const wx = b.x + b.w * spec.ix;
  const wy = b.y + b.h * (sup ? 0.21 : 0.19);
  g.save();
  g.translate(wx, wy);
  g.scale(ws, ws);
  g.translate(-wx, -wy);
  sfx(g, rec.word, wx, wy, b.h * (sup ? 0.32 : 0.25), {
    rot: -0.1,
    top: sup ? '#ffffff' : spec.top,
    bottom: sup ? '#ff2d55' : spec.bottom,
  });
  g.restore();
  if (sup && t > 0.35) {
    const k = easeBack((t - 0.35) / 0.25);
    g.save();
    g.translate(wx + (spec.ix > 0.6 ? -1 : 1) * 420, wy - 10);
    g.scale(k, k);
    burst(g, 0, 0, 70, 115, 12, YELLOW, INK, 8, 7);
    g.font = font(96);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.fillText('x2', 0, 6);
    g.restore();
  }
  const ct = easeOut((t - 0.3) / 0.3);
  if (ct > 0) {
    caption(g, rec.caption, lerp(b.x - 900, b.x + 70, ct), sup ? b.y + b.h - 130 : b.y + 60, { size: 40 });
  }
}
