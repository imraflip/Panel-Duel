import { INK, PAPER, font, type Ctx } from '../render/theme.ts';
import type { GameContext } from './context.ts';

const CHIP_FONT = font(30);

export function chipWidth(g: Ctx, text: string): number {
  g.save();
  g.font = CHIP_FONT;
  const w = g.measureText(text).width + 34;
  g.restore();
  return w;
}

// A small paper button.
export function chip(ctx: GameContext, g: Ctx, x: number, y: number, text: string, act: () => void): void {
  g.save();
  g.font = CHIP_FONT;
  const w = g.measureText(text).width + 34;
  const h = 46;
  g.fillStyle = INK;
  g.fillRect(x + 5, y + 5, w, h);
  g.fillStyle = PAPER;
  g.fillRect(x, y, w, h);
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.strokeRect(x, y, w, h);
  g.fillStyle = INK;
  g.textBaseline = 'middle';
  g.fillText(text, x + 17, y + h / 2 + 2);
  g.restore();
  ctx.buttons.push({ x, y, w, h, act });
}
