import type { Move, Pair } from '../core/types.ts';

export type Ctx = CanvasRenderingContext2D;
export type Point = [number, number];
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const INK = '#0d0b10';
export const PAPER = '#f4ecd8';
export const BLUE = '#1fb4ff';
export const RED = '#ff2d55';
export const YELLOW = '#ffe14d';
export const ICE = '#bfeeff';
// By side: Blue, then Red.
export const SIDE_COLOR: Readonly<Pair<string>> = [BLUE, RED];
export const SIDE_GLOW: Readonly<Pair<string>> = ['#8fe3ff', '#ffb3c3'];

export const LABEL: Readonly<Record<Move, string>> = { strike: 'STRIKE', guard: 'GUARD', dash: 'DASH' };

export const font = (size: number): string => `${size}px Bangers, Impact, sans-serif`;

// The layout is always 1080 high. The width follows the window, from 16:9 up to about 2.4:1.
export const HEIGHT = 1080;
export const BASE_WIDTH = 1920;
export const MAX_WIDTH = 2600;

export interface Layout {
  width: number;
  // The slanted duel panel, and the box its contents are drawn in.
  quad: Point[];
  box: Box;
}

// Wider screens stretch the duel panel and push the side items outward.
export function layoutFor(width: number): Layout {
  const w = Math.round(clamp(width, BASE_WIDTH, MAX_WIDTH));
  const dx = w - BASE_WIDTH;
  return {
    width: w,
    quad: [
      [90, 150],
      [1840 + dx, 120],
      [1810 + dx, 860],
      [120, 890],
    ],
    box: { x: 90, y: 120, w: 1750 + dx, h: 770 },
  };
}

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const easeOut = (t: number): number => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t: number): number => Math.pow(clamp(t), 2);
// Goes a little past the end, then settles.
export const easeBack = (t: number): number => {
  const k = clamp(t) - 1;
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(k, 3) + c * Math.pow(k, 2);
};
