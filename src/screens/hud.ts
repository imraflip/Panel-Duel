import { STYLES } from '../core/cpu.ts';
import { METER_MAX } from '../core/match.ts';
import { MOVES } from '../core/moves.ts';
import type { Move, Side } from '../core/types.ts';
import { caption, sfx } from '../render/comic.ts';
import {
  BLUE,
  INK,
  LABEL,
  PAPER,
  RED,
  SIDE_COLOR,
  YELLOW,
  easeOut,
  font,
  lerp,
  type Box,
  type Ctx,
} from '../render/theme.ts';
import type { GameContext, Reveal } from './context.ts';
import type { Stage } from './stage.ts';

const MOVE_KEY: Readonly<Record<Move, string>> = { strike: 'A', guard: 'S', dash: 'D' };

// Everything around the duel panel during a match.
export function drawHud(g: Ctx, ctx: GameContext, stage: Stage): void {
  const { duel, sides } = stage;
  const { phase, result, match } = duel;
  const W = ctx.layout.width;
  const frozen = phase === 'reveal' || phase === 'impact' || phase === 'end';
  for (const side of [0, 1] as const) {
    const { cpu } = sides[side];
    const scored = phase === 'reveal' && result?.winner === side;
    plate(g, side ? W - 630 : 70, side, ctx.time, {
      name: cpu ? 'CPU: ' + STYLES[cpu].label : 'YOU',
      score: match.score[side],
      meter: match.meter[side],
      ready: match.superReady(side),
      pulse: scored ? Math.max(0, 1 - Math.abs(duel.t - 0.6) / 0.3) : 0,
    });
  }
  for (const side of [0, 1] as const) {
    const k = (ctx.time - stage.meterPop[side]) / 1.3;
    if (k < 0 || k > 1) continue;
    const grow = 1 + 0.3 * (1 - easeOut(k * 3));
    g.save();
    g.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
    g.translate(side ? W - 630 + 120 + 57 : 70 + 330 + 57, 130 - 40 * easeOut(k));
    g.scale(grow, grow);
    sfx(g, '+1 SUPER', 0, 0, 44, { rot: -0.06 });
    g.restore();
  }
  drawTitle(g, W, stage, frozen);
  drawMoves(g, ctx, stage);
  drawCheatSheet(g, W);
  drawStrip(g, stage.thumbs);
}

interface PlateInfo {
  name: string;
  score: number;
  meter: number;
  // The super meter is full.
  ready: boolean;
  // Makes the score jump when a point lands, from 0 to 1.
  pulse: number;
}

// Name, super meter and score of one side.
function plate(g: Ctx, x: number, side: Side, time: number, p: PlateInfo): void {
  const right = side === 1;
  const glow = p.ready ? 0.5 + 0.5 * Math.sin(time * 10) : 0;
  g.save();
  g.translate(x, 30);
  g.rotate(right ? 0.02 : -0.02);
  g.fillStyle = INK;
  g.fillRect(8, 8, 560, 74);
  g.fillStyle = SIDE_COLOR[side];
  g.fillRect(0, 0, 560, 74);
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.strokeRect(0, 0, 560, 74);
  g.font = font(46);
  g.fillStyle = INK;
  g.textBaseline = 'middle';
  g.textAlign = right ? 'right' : 'left';
  g.fillText(p.name, right ? 540 : 20, 41);
  // super meter
  const mx = right ? 120 : 330;
  for (let i = 0; i < METER_MAX; i++) {
    const px = mx + i * 38;
    g.beginPath();
    g.moveTo(px + 9, 10);
    g.lineTo(px + 31, 10);
    g.lineTo(px + 22, 46);
    g.lineTo(px, 46);
    g.closePath();
    const full = p.ready ? `rgb(255,${200 + 55 * glow},${60 + 120 * glow})` : YELLOW;
    g.fillStyle = i < p.meter ? full : 'rgba(13,11,16,.35)';
    g.fill();
    g.lineWidth = 4;
    g.stroke();
  }
  g.font = font(20);
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SUPER', mx + 54, 61);
  g.textAlign = right ? 'right' : 'left';
  // score badge
  const big = 1 + 0.35 * p.pulse;
  g.save();
  g.translate(right ? 52 : 508, 37);
  g.scale(big, big);
  g.beginPath();
  g.arc(0, 0, 44, 0, Math.PI * 2);
  g.fillStyle = PAPER;
  g.fill();
  g.lineWidth = 6;
  g.stroke();
  g.font = font(62);
  g.textAlign = 'center';
  g.fillStyle = INK;
  g.fillText(String(p.score), 1, 4);
  g.restore();
  g.restore();
  if (p.ready) {
    g.save();
    g.translate(right ? x + 300 : x + 10, 128);
    g.rotate(-0.04);
    g.scale(1 + 0.05 * glow, 1 + 0.05 * glow);
    caption(g, 'SUPER READY! NEXT WIN = 2', 0, 0, { size: 26, bg: YELLOW });
    g.restore();
  }
}

// Clash number and chapter, top centre. While a clash is frozen it still counts as the current one.
function drawTitle(g: Ctx, W: number, stage: Stage, frozen: boolean): void {
  const m = stage.duel.match;
  const played = m.clashes.length;
  const shown = Math.min(played + (frozen ? 0 : 1), m.hardCap);
  const title = played >= m.total && !frozen ? 'SUDDEN DEATH' : 'CLASH ' + Math.max(1, shown) + ' / ' + m.total;
  const chapter = frozen && played ? m.clashes[played - 1].chapter : m.chapterIndex;
  g.save();
  g.translate(W / 2, 54);
  g.rotate(-0.03);
  g.font = font(60);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = INK;
  g.strokeText(title, 0, 0);
  g.fillStyle = YELLOW;
  g.fillText(title, 0, 0);
  g.font = font(30);
  g.fillStyle = PAPER;
  g.fillText('CHAPTER ' + (chapter + 1) + ': ' + m.chapters[chapter].name, 0, 50);
  g.restore();
}

// The player's three moves, bottom centre. They are also buttons.
function drawMoves(g: Ctx, ctx: GameContext, stage: Stage): void {
  const { phase, locks } = stage.duel;
  const W = ctx.layout.width;
  const flash = phase === 'flash';
  const waiting = phase === 'standoff' || flash;
  const picked = locks[0].move;
  g.save();
  g.font = font(28);
  g.textBaseline = 'alphabetic';
  g.fillStyle = PAPER;
  g.textAlign = 'center';
  const prompt = picked && waiting ? 'LOCKED IN. WAIT FOR THE CLASH' : flash ? 'PICK NOW!' : 'YOUR MOVES';
  g.fillText(prompt, W / 2, 912);
  g.textAlign = 'left';
  g.fillText('YOUR PAGE SO FAR', 110, 912);
  g.restore();
  MOVES.forEach((move, i) => {
    const w = 240;
    const h = 130;
    const x = (W - 3 * w - 2 * 26) / 2 + i * (w + 26);
    const y = 926;
    const mine = picked === move && waiting;
    const bump = flash && !picked ? Math.abs(Math.sin(ctx.time * 14)) * 8 : 0;
    g.save();
    g.translate(0, -bump);
    g.fillStyle = INK;
    g.fillRect(x + 7, y + 7, w, h);
    g.fillStyle = mine ? YELLOW : PAPER;
    g.fillRect(x, y, w, h);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.strokeRect(x, y, w, h);
    g.fillStyle = BLUE;
    g.fillRect(x, y, 74, h);
    g.strokeRect(x, y, 74, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.font = font(66);
    g.fillText(MOVE_KEY[move], x + 37, y + h / 2 + 4);
    g.font = font(46);
    g.fillText(LABEL[move], x + 157, y + h / 2 + 4);
    if (picked && waiting && !mine) {
      g.fillStyle = 'rgba(13,11,16,0.5)';
      g.fillRect(x, y, w, h);
    }
    g.restore();
    ctx.buttons.push({ x, y: y - bump, w, h: h + bump, act: () => ctx.control.input({ type: 'move', move }) });
  });
}

function drawCheatSheet(g: Ctx, W: number): void {
  g.save();
  g.translate(W - 110 - 400, 926);
  g.rotate(0.012);
  g.fillStyle = INK;
  g.fillRect(7, 7, 400, 130);
  g.fillStyle = PAPER;
  g.fillRect(0, 0, 400, 130);
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.strokeRect(0, 0, 400, 130);
  g.fillStyle = INK;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = font(30);
  g.fillText('STRIKE BEATS DASH', 22, 28);
  g.fillText('DASH BEATS GUARD', 22, 64);
  g.fillText('GUARD BEATS STRIKE', 22, 100);
  g.textAlign = 'right';
  g.fillStyle = RED;
  g.font = font(26);
  g.fillText('PICK', 380, 46);
  g.fillText('AFTER', 380, 74);
  g.fillText('NOW!', 380, 102);
  g.restore();
}

const slot = (i: number): Box => ({ x: 110 + i * 116, y: 932, w: 104, h: 120 });

// The newest three panels of the player's page, bottom left.
function drawStrip(g: Ctx, thumbs: readonly Reveal[]): void {
  const shown = thumbs.slice(-3);
  shown.forEach((reveal, i) => drawThumb(g, reveal, slot(i)));
  if (!thumbs.length) {
    g.save();
    g.setLineDash([10, 8]);
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(244,236,216,0.35)';
    for (let i = 0; i < 3; i++) {
      const s = slot(i);
      g.strokeRect(s.x, s.y, s.w, s.h);
    }
    g.restore();
  }
  const extra = thumbs.length - shown.length;
  if (extra > 0) {
    g.font = font(34);
    g.fillStyle = PAPER;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('+' + extra, 110 + 3 * 116 + 6, 990);
  }
}

function drawThumb(g: Ctx, reveal: Reveal, s: Box): void {
  g.save();
  g.translate(s.x + s.w / 2, s.y + s.h / 2);
  g.rotate(-0.02);
  g.fillStyle = INK;
  g.fillRect(-s.w / 2 + 5, -s.h / 2 + 5, s.w, s.h);
  g.drawImage(reveal.thumb, 0, 0, 150, 120, -s.w / 2, -s.h / 2, s.w, s.h);
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
  g.restore();
}

// The last panel shrinking down to its place on the page strip.
export function drawFlight(g: Ctx, ctx: GameContext, stage: Stage): void {
  if (!stage.flight) return;
  const { reveal, t } = stage.flight;
  const k = easeOut(t / 0.5);
  const from = ctx.layout.box;
  const to = slot(Math.min(stage.thumbs.length, 2));
  const w = lerp(from.w, to.w, k);
  const h = lerp(from.h, to.h, k);
  g.save();
  g.translate(lerp(from.x, to.x, k) + w / 2, lerp(from.y, to.y, k) + h / 2);
  g.rotate(lerp(0, -0.25, Math.sin(k * Math.PI)));
  g.fillStyle = INK;
  g.fillRect(-w / 2 + 8, -h / 2 + 8, w, h);
  g.drawImage(k < 0.6 ? reveal.image : reveal.thumb, -w / 2, -h / 2, w, h);
  g.lineWidth = lerp(12, 4, k);
  g.strokeStyle = INK;
  g.strokeRect(-w / 2, -h / 2, w, h);
  g.restore();
}
