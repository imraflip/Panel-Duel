import { LOGO_BOX, logo } from '../render/comic.ts';
import type { Ctx } from '../render/theme.ts';
import type { GameContext } from './context.ts';

// The logo with its middle at x, y. It has hundreds of dots, so it is drawn once, at double size to stay crisp.
export function title(ctx: GameContext, g: Ctx, x: number, y: number, size: number, rot = 0): void {
  const w = Math.ceil(LOGO_BOX.w * size);
  const h = Math.ceil(LOGO_BOX.h * size);
  const image = ctx.image('logo-' + size + ':' + rot, w * 2, h * 2, (p) => logo(p, w, h, size * 2, rot));
  g.drawImage(image, x - w / 2, y - h / 2, w, h);
}
