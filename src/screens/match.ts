import type { Duel } from '../core/duel.ts';
import type { CpuStyle, MatchRecord } from '../core/types.ts';
import type { Action } from '../input/actions.ts';
import { sfx } from '../render/comic.ts';
import { HEIGHT, INK, SIDE_COLOR, YELLOW, easeOut, font, lerp, type Ctx } from '../render/theme.ts';
import type { GameContext } from './context.ts';
import { drawFlight, drawHud } from './hud.ts';
import type { Screen } from './screen.ts';
import { Stage } from './stage.ts';

// The match: Blue is the player, Red is the computer.
export class MatchScreen implements Screen {
  readonly name = 'match';
  readonly keyMode = 'play';
  readonly fullWidth = true;
  private readonly ctx: GameContext;
  private readonly cpu: CpuStyle;
  private stage!: Stage; // set by enter()

  constructor(ctx: GameContext, cpu: CpuStyle) {
    this.ctx = ctx;
    this.cpu = cpu;
  }

  // Quieter under the duel, and gone for the wait and NOW!, so that the cue is never covered.
  musicLevel(): number {
    const { phase } = this.duel;
    return phase === 'standoff' || phase === 'flash' ? 0 : 0.6;
  }

  get duel(): Duel {
    return this.stage.duel;
  }

  enter(): void {
    // The demo's last panel must not fly onto the new player's page.
    this.ctx.lastReveal = null;
    this.stage = new Stage(this.ctx, [{ cpu: null }, { cpu: this.cpu }], false);
  }

  update(dt: number): void {
    this.stage.update(dt);
    if (!this.duel.done) return;
    // The player walked away.
    if (this.duel.aborted) this.ctx.control.go({ to: 'attract' });
    else this.ctx.control.go({ to: 'name', match: this.matchRecord() }, dt);
  }

  input(action: Action): boolean {
    if (action.type !== 'move') return false;
    this.duel.press(0, action.move);
    return true;
  }

  private matchRecord(): MatchRecord {
    const m = this.duel.match;
    return {
      issue: this.ctx.data.issue + 1,
      day: this.ctx.env.dayKey(),
      dateLabel: this.ctx.env.dateLabel(),
      sides: [{ cpu: null }, { cpu: this.cpu }],
      score: [...m.score],
      winner: m.winner,
      clashes: m.clashes.map(({ n, a, b, res, word, caption }) => ({ n, a, b, res, word, caption })),
      sharp: m.clashes.filter((c) => c.a.sharp).length,
      bestStreak: m.bestStreak[0],
      humans: 1,
    };
  }

  draw(g: Ctx): void {
    this.stage.drawPanel(g);
    drawHud(g, this.ctx, this.stage);
    drawFlight(g, this.ctx, this.stage);
    if (this.duel.phase === 'end') this.drawEnd(g);
    this.stage.drawFlash(g);
  }

  // The result banner across the screen.
  private drawEnd(g: Ctx): void {
    const W = this.ctx.layout.width;
    const { t, match } = this.duel;
    const { winner, score } = match;
    g.save();
    g.globalAlpha = 0.55 * easeOut(t / 0.3);
    g.fillStyle = INK;
    g.fillRect(0, 0, W, HEIGHT);
    g.restore();
    const bw = lerp(0, W + 200, easeOut(t / 0.25));
    g.save();
    g.translate(W / 2, HEIGHT * 0.47);
    g.rotate(-0.05);
    g.fillStyle = INK;
    g.fillRect(-bw / 2 + 10, -150, bw, 320);
    g.fillStyle = winner === null ? YELLOW : SIDE_COLOR[winner];
    g.fillRect(-bw / 2, -160, bw, 320);
    g.restore();
    if (t <= 0.15) return;
    const sc = t < 0.35 ? lerp(1.8, 1, easeOut((t - 0.15) / 0.2)) : 1;
    g.save();
    g.translate(W / 2, HEIGHT * 0.44);
    g.scale(sc, sc);
    sfx(g, resultTitle(winner), 0, 0, 230, { rot: -0.05 });
    g.restore();
    g.save();
    g.translate(W / 2, HEIGHT * 0.575);
    g.rotate(-0.05);
    g.font = font(60);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.fillText('YOU ' + score[0] + ' - ' + score[1] + ' CPU.  YOUR COMIC PAGE IS COMING...', 0, 0);
    g.restore();
  }
}

export function resultTitle(winner: MatchRecord['winner']): string {
  if (winner === null) return "IT'S A DRAW!";
  return winner === 0 ? 'YOU WIN!' : 'CPU WINS!';
}
