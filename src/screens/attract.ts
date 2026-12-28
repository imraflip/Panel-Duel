import { STYLES } from '../core/cpu.ts';
import type { Duel } from '../core/duel.ts';
import type { CpuStyle } from '../core/types.ts';
import type { Action } from '../input/actions.ts';
import { logo } from '../render/comic.ts';
import { INK, PAPER, YELLOW, font, type Ctx } from '../render/theme.ts';
import { chip, chipWidth } from './chip.ts';
import type { GameContext } from './context.ts';
import { drawFlight } from './hud.ts';
import type { Screen } from './screen.ts';
import { Stage } from './stage.ts';

const STYLE_NAMES = Object.keys(STYLES) as CpuStyle[];

export const randomStyle = (ctx: GameContext): CpuStyle => STYLE_NAMES[Math.floor(ctx.rnd() * STYLE_NAMES.length)];

// The start screen while nobody plays: two computers dueling nonstop.
export class AttractScreen implements Screen {
  readonly name = 'attract';
  readonly keyMode = 'play';
  readonly fullWidth = true;
  private readonly ctx: GameContext;
  private stage!: Stage; // set by enter()

  constructor(ctx: GameContext) {
    this.ctx = ctx;
  }

  get duel(): Duel {
    return this.stage.duel;
  }

  enter(): void {
    const blue = randomStyle(this.ctx);
    const red = randomStyle(this.ctx);
    this.startDemo(blue, red);
  }

  private startDemo(blue: CpuStyle, red: CpuStyle): void {
    this.stage = new Stage(this.ctx, [{ cpu: blue }, { cpu: red }], true);
  }

  update(dt: number): void {
    this.stage.update(dt);
    if (this.duel.phase !== 'end') return;
    const [blue, red] = this.stage.sides;
    this.startDemo(blue.cpu ?? 'aggro', red.cpu === 'aggro' ? 'patient' : 'aggro');
  }

  input(action: Action): boolean {
    if (action.type !== 'move' && action.type !== 'any' && action.type !== 'tap') return false;
    this.ctx.control.go({ to: 'start' });
    return true;
  }

  draw(g: Ctx): void {
    const { ctx } = this;
    const W = ctx.layout.width;
    this.stage.drawPanel(g);
    drawFlight(g, ctx, this.stage);
    this.stage.drawFlash(g);
    logo(g, W / 2, 66, 104);
    chip(ctx, g, 70, 40, ctx.muted ? 'SOUND: OFF (M)' : 'SOUND: ON (M)', () => ctx.control.input({ type: 'sound' }));
    const wall = 'WALL OF PAGES (P)';
    chip(ctx, g, W - 70 - chipWidth(g, wall), 40, wall, () => ctx.control.go({ to: 'wall' }));
    const today = ctx.today().length;
    if (today) {
      g.font = font(30);
      g.fillStyle = PAPER;
      g.textAlign = 'right';
      g.textBaseline = 'alphabetic';
      g.fillText(today + (today === 1 ? ' DUEL TODAY' : ' DUELS TODAY'), W - 74, 128);
      g.textAlign = 'left';
    }
    const blink = 0.75 + 0.25 * Math.sin(ctx.time * 5);
    g.save();
    g.translate(W / 2, 985);
    g.rotate(-0.015);
    g.scale(0.97 + 0.03 * blink, 0.97 + 0.03 * blink);
    g.fillStyle = INK;
    g.fillRect(-372, -62, 760, 132);
    g.fillStyle = YELLOW;
    g.fillRect(-380, -70, 760, 132);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.strokeRect(-380, -70, 760, 132);
    g.fillStyle = INK;
    g.font = font(66);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PRESS ANY KEY TO PLAY', 0, -20);
    g.font = font(32);
    g.fillText('BEAT THE CPU WITH 3 KEYS. ABOUT 2 MINUTES.', 0, 34);
    g.restore();
  }
}
