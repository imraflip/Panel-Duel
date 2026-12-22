import type { Point } from '../render/theme.ts';

// Where the game sits on the canvas: its scale, and the black bars around it in canvas pixels.
export interface View {
  scale: number;
  ox: number;
  oy: number;
}

// A mouse or touch position in the game's own 1080-high layout.
export function toGame(
  e: Pick<PointerEvent, 'clientX' | 'clientY'>,
  rect: Pick<DOMRect, 'left' | 'top' | 'width'>,
  canvasWidth: number,
  view: View,
): Point {
  const dpr = canvasWidth / rect.width;
  return [
    ((e.clientX - rect.left) * dpr - view.ox) / view.scale,
    ((e.clientY - rect.top) * dpr - view.oy) / view.scale,
  ];
}

export interface Button {
  x: number;
  y: number;
  w: number;
  h: number;
  act: () => void;
}

export function buttonAt(buttons: readonly Button[], x: number, y: number): Button | undefined {
  return buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}
