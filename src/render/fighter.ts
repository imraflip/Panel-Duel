import type { Move, Side } from '../core/types.ts';
import { burst, poly } from './comic.ts';
import { ICE, INK, SIDE_COLOR, SIDE_GLOW, YELLOW, font, type Box, type Ctx, type Point } from './theme.ts';

// Joint angles (radians, 0 = pointing right, PI/2 = down) for a figure facing right. F is the front limb, B the back one.
export interface Pose {
  lean: number;
  crouch: number;
  uArmF: number;
  lArmF: number;
  uArmB: number;
  lArmB: number;
  thighF: number;
  shinF: number;
  thighB: number;
  shinB: number;
  blade: number;
}
export type PoseName = Move | 'idle' | 'hit';

// prettier-ignore
export const POSES: Readonly<Record<PoseName, Readonly<Pose>>> = {
  idle:   { lean: 0.14, crouch: 0.22, uArmF: 1.0, lArmF: -0.1, uArmB: 1.1, lArmB: 0.05, thighF: 0.78, shinF: 1.5, thighB: 2.3, shinB: 1.95, blade: -0.5 },
  strike: { lean: 0.35, crouch: 0.12, uArmF: 0.05, lArmF: -0.05, uArmB: 2.6, lArmB: 2.2, thighF: 0.75, shinF: 1.5, thighB: 2.45, shinB: 2.1, blade: -0.08 },
  guard:  { lean: -0.12, crouch: 0.18, uArmF: 0.9, lArmF: -1.75, uArmB: 0.7, lArmB: -1.6, thighF: 1.1, shinF: 1.9, thighB: 2.1, shinB: 1.55, blade: -1.6 },
  dash:   { lean: 0.75, crouch: 0.3, uArmF: 2.6, lArmF: 3.0, uArmB: 2.9, lArmB: 2.7, thighF: 0.55, shinF: 1.65, thighB: 2.7, shinB: 2.3, blade: 2.9 },
  hit:    { lean: -0.6, crouch: 0.05, uArmF: -0.5, lArmF: -0.2, uArmB: -2.4, lArmB: -2.9, thighF: 0.9, shinF: 0.6, thighB: 1.7, shinB: 2.4, blade: 0.5 },
};

const poseOf = (p: PoseName | Pose): Readonly<Pose> => (typeof p === 'string' ? POSES[p] : p);

// A new pose between two others.
export function blend(a: PoseName | Pose, b: PoseName | Pose, t: number): Pose {
  const A = poseOf(a);
  const B = poseOf(b);
  const mix = (k: keyof Pose): number => A[k] + (B[k] - A[k]) * t;
  return {
    lean: mix('lean'),
    crouch: mix('crouch'),
    uArmF: mix('uArmF'),
    lArmF: mix('lArmF'),
    uArmB: mix('uArmB'),
    lArmB: mix('lArmB'),
    thighF: mix('thighF'),
    shinF: mix('shinF'),
    thighB: mix('thighB'),
    shinB: mix('shinB'),
    blade: mix('blade'),
  };
}

const LENGTH = { torso: 0.3, head: 0.095, uArm: 0.17, lArm: 0.16, thigh: 0.22, shin: 0.22 };

// Joint positions for a pose. Unit = figure height ~ 1, feet near 0.
function rig(P: Readonly<Pose>) {
  const L = LENGTH;
  const seg = (a: Point, ang: number, len: number): Point => [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len];
  const hip: Point = [0, -0.47 + P.crouch * 0.25];
  const up = -Math.PI / 2 + P.lean;
  const chest = seg(hip, up, L.torso);
  const neck = seg(chest, up, 0.05);
  const head = seg(neck, up, 0.1);
  const shF: Point = [chest[0] + 0.02, chest[1] + 0.01];
  const shB: Point = [chest[0] - 0.03, chest[1]];
  const elF = seg(shF, P.uArmF, L.uArm);
  const hdF = seg(elF, P.lArmF, L.lArm);
  const elB = seg(shB, P.uArmB, L.uArm);
  const hdB = seg(elB, P.lArmB, L.lArm);
  const knF = seg(hip, P.thighF, L.thigh);
  const ftF = seg(knF, P.shinF, L.shin);
  const knB = seg(hip, P.thighB, L.thigh);
  const ftB = seg(knB, P.shinB, L.shin);
  return { hip, neck, head, shF, shB, elF, hdF, elB, hdB, knF, ftF, knB, ftB };
}

export interface FighterOptions {
  color?: string;
  glow?: string;
  // 1 faces right, -1 faces left.
  dir?: number;
  t?: number;
}

// x, y = feet; s = height in px.
export function fighter(
  g: Ctx,
  x: number,
  y: number,
  s: number,
  pose: PoseName | Pose,
  opt: FighterOptions = {},
): void {
  const P = poseOf(pose);
  const R = rig(P);
  const col = opt.color || '#22c3ff';
  const glow = opt.glow || col;
  const d = opt.dir || 1;
  const t = opt.t || 0;
  const T = (p: Point): Point => [x + p[0] * s * d, y + p[1] * s];
  const line = (a: Point, b: Point): void => {
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  };
  const limbs: [Point, Point, number][] = [
    [R.hip, R.knB, 0.1],
    [R.knB, R.ftB, 0.08],
    [R.shB, R.elB, 0.075],
    [R.elB, R.hdB, 0.065],
    [R.hip, R.knF, 0.105],
    [R.knF, R.ftF, 0.085],
    [R.shF, R.elF, 0.08],
    [R.elF, R.hdF, 0.07],
  ];
  const up = -Math.PI / 2 + P.lean;
  const side = up + Math.PI / 2;
  const across = (p: Point, r: number): Point => T([p[0] + Math.cos(side) * r, p[1] + Math.sin(side) * r]);
  const torso = [across(R.neck, 0.12), across(R.neck, -0.12), across(R.hip, -0.07), across(R.hip, 0.07)];
  const head = T(R.head);

  const scarf = (grow: number): void => {
    const N = T(R.neck);
    const back = -d;
    const wave = Math.sin(t * 9) * 0.04;
    const flow = 0.55 + (P.lean > 0.3 ? 0.2 : 0);
    g.beginPath();
    g.moveTo(N[0] + back * 0.02 * s, N[1] - 0.03 * s - grow);
    g.bezierCurveTo(
      N[0] + back * flow * 0.4 * s,
      N[1] - (0.12 + wave) * s,
      N[0] + back * flow * 0.7 * s,
      N[1] + (0.02 - wave) * s,
      N[0] + back * flow * s,
      N[1] - (0.06 + wave) * s,
    );
    g.lineTo(N[0] + back * (flow - 0.05) * s, N[1] + (0.04 + wave) * s + grow);
    g.bezierCurveTo(
      N[0] + back * flow * 0.6 * s,
      N[1] + (0.08 - wave) * s,
      N[0] + back * flow * 0.3 * s,
      N[1] + 0.02 * s,
      N[0] - back * 0.02 * s,
      N[1] + 0.04 * s + grow,
    );
    g.closePath();
    g.fill();
  };

  const drawBody = (fill: string, grow: number, dx: number, dy: number): void => {
    g.save();
    g.translate(dx, dy);
    g.strokeStyle = fill;
    g.fillStyle = fill;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [a, b, w] of limbs) {
      g.lineWidth = w * s + grow;
      line(T(a), T(b));
    }
    poly(g, torso);
    g.lineWidth = grow + 0.03 * s;
    g.stroke();
    g.fill();
    g.beginPath();
    g.arc(head[0], head[1], LENGTH.head * s * 1.05 + grow / 2, 0, Math.PI * 2);
    g.fill();
    // hood spike
    g.beginPath();
    g.moveTo(head[0] - d * 0.06 * s, head[1] - 0.06 * s - grow / 2);
    g.lineTo(head[0] - d * 0.2 * s, head[1] - 0.13 * s - grow);
    g.lineTo(head[0] - d * 0.09 * s, head[1] + 0.01 * s);
    g.closePath();
    g.fill();
    // feet as wedges
    for (const foot of [R.ftF, R.ftB]) {
      const F = T(foot);
      g.beginPath();
      g.moveTo(F[0] - d * 0.03 * s, F[1] - 0.03 * s - grow / 2);
      g.lineTo(F[0] + d * 0.09 * s + grow / 2, F[1] + grow / 3);
      g.lineTo(F[0] - d * 0.04 * s, F[1] + 0.012 * s + grow / 2);
      g.closePath();
      g.fill();
    }
    g.restore();
  };

  // scarf behind the body, in the player's colour
  g.save();
  g.fillStyle = INK;
  scarf(0.012 * s);
  g.fillStyle = col;
  scarf(0);
  g.restore();
  drawBody(INK, 0.035 * s, 0, 0); // outline
  drawBody(col, 0, -0.02 * s * d, -0.014 * s); // rim light
  drawBody(INK, -0.014 * s, 0.006 * s * d, 0.004 * s); // body
  // headband
  g.save();
  g.strokeStyle = col;
  g.lineWidth = 0.025 * s;
  g.beginPath();
  g.arc(head[0], head[1], LENGTH.head * s * 1.02, -Math.PI * 0.95, -Math.PI * 0.05);
  g.stroke();
  g.restore();
  // eye
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(head[0] + 0.05 * s * d, head[1] + 0.005 * s, 0.032 * s, 0.012 * s, -0.12 * d, 0, Math.PI * 2);
  g.fill();
  // blade
  const hand = T(R.hdF);
  const dx = Math.cos(P.blade) * (0.48 * s) * d;
  const dy = Math.sin(P.blade) * (0.48 * s);
  const tip: Point = [hand[0] + dx, hand[1] + dy];
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = glow;
  g.globalAlpha = 0.45;
  g.lineWidth = 0.07 * s;
  line(hand, tip);
  g.globalAlpha = 1;
  g.strokeStyle = INK;
  g.lineWidth = 0.034 * s;
  line(hand, tip);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 0.018 * s;
  line([hand[0] + dx * 0.12, hand[1] + dy * 0.12], tip);
  g.restore();
}

function shadow(g: Ctx, x: number, groundY: number, s: number): void {
  g.fillStyle = 'rgba(13,11,16,0.55)';
  g.beginPath();
  g.ellipse(x, groundY + 6, s * 0.28, s * 0.035, 0, 0, Math.PI * 2);
  g.fill();
}

function iceBlock(g: Ctx, x: number, groundY: number, s: number): void {
  g.save();
  g.globalAlpha = 0.42;
  g.fillStyle = '#c9f2ff';
  const x0 = x - s * 0.3;
  const y0 = groundY - s * 1.04;
  const w = s * 0.6;
  const h = s * 1.06;
  poly(g, [
    [x0 + 10, y0],
    [x0 + w, y0 + 14],
    [x0 + w - 8, y0 + h],
    [x0, y0 + h - 10],
  ]);
  g.fill();
  g.globalAlpha = 1;
  g.lineWidth = Math.max(2, s * 0.012);
  g.strokeStyle = '#eafcff';
  g.stroke();
  g.lineWidth = Math.max(2, s * 0.01);
  for (let i = 0; i < 3; i++) {
    const yy = y0 + h * (0.15 + i * 0.12);
    g.beginPath();
    g.moveTo(x0 + w * 0.12, yy + 30);
    g.lineTo(x0 + w * 0.32, yy);
    g.stroke();
  }
  g.restore();
}

function sharpTag(g: Ctx, x: number, y: number, s: number): void {
  const r = s * 0.09;
  burst(g, x, y, r * 0.75, r * 1.15, 9, YELLOW, INK, 21, Math.max(2, s * 0.008));
  g.save();
  g.translate(x, y);
  g.rotate(-0.12);
  g.font = font(Math.round(r * 0.62));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = INK;
  g.fillText('SHARP!', 0, 2);
  g.restore();
}

export interface SceneFighter {
  pose: PoseName | Pose;
  // From 0 (left edge of the box) to 1.
  x: number;
  dir: number;
  // Frozen in a block of ice.
  icy?: boolean;
  sharp?: boolean;
  // Replaces the side's colour, for a full super meter.
  color?: string | null;
}

// One fighter inside a scene box, with its shadow, ice and SHARP! tag.
export function drawFighter(
  g: Ctx,
  b: Box,
  side: Side,
  f: SceneFighter,
  s: number,
  groundY: number,
  t: number,
  tags = true,
): void {
  const x = b.x + b.w * f.x;
  shadow(g, x, groundY, s);
  fighter(g, x, groundY, s, f.pose, {
    color: f.icy ? ICE : f.color || SIDE_COLOR[side],
    glow: f.icy ? '#ffffff' : f.color ? '#fff6b0' : SIDE_GLOW[side],
    dir: f.dir,
    t: t + side * 1.7,
  });
  if (f.icy) iceBlock(g, x, groundY, s);
  if (f.sharp && tags) sharpTag(g, x - f.dir * s * 0.3, groundY - s * 0.78, s);
}
