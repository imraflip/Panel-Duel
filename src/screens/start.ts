import { STYLES } from '../core/cpu.ts';
import { describe } from '../core/match.ts';
import { resolve } from '../core/moves.ts';
import type { CpuStyle, Lock, Move } from '../core/types.ts';
import { burst, caption, centerCaption } from '../render/comic.ts';
import { blend, fighter } from '../render/fighter.ts';
import { scene, specFor } from '../render/scene.ts';
import { BASE_WIDTH, INK, PAPER, SIDE_COLOR, SIDE_GLOW, YELLOW, font, type Ctx } from '../render/theme.ts';
import { randomStyle } from './attract.ts';
import type { GameContext } from './context.ts';
import type { Screen } from './screen.ts';
import { title } from './title.ts';

const W = BASE_WIDTH;
const COUNTDOWN = 5;
const STYLE_HINT: Readonly<Record<CpuStyle, string>> = {
  aggro: 'LOVES TO STRIKE',
  patient: 'LOVES TO GUARD',
  copycat: 'COPIES YOUR LAST MOVE',
};
const RULES: readonly { win: Move; lose: Move; text: string; rot: number }[] = [
  { win: 'strike', lose: 'dash', text: 'STRIKE BEATS DASH', rot: -0.02 },
  { win: 'dash', lose: 'guard', text: 'DASH BEATS GUARD', rot: 0.015 },
  { win: 'guard', lose: 'strike', text: 'GUARD BEATS STRIKE', rot: -0.01 },
];

// The rules and the opponent, for five seconds before the match.
export class StartScreen implements Screen {
  readonly name = 'start';
  readonly keyMode = 'play';
  readonly fullWidth = false;
  private readonly ctx: GameContext;
  private cpu: CpuStyle = 'aggro';
  private left = COUNTDOWN;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
  }

  enter(): void {
    this.cpu = randomStyle(this.ctx);
    this.left = COUNTDOWN;
    this.ctx.play('join', { side: 0 });
  }

  update(dt: number): void {
    this.left -= dt;
    if (this.left <= 0) this.ctx.control.go({ to: 'match', cpu: this.cpu }, dt);
  }

  input(): boolean {
    return false;
  }

  private rulePanel(win: Move, lose: Move): HTMLCanvasElement {
    return this.ctx.image('rule-' + win, 480, 300, (g) => {
      const a: Lock = { move: win, t: 0.3, sharp: false };
      const b: Lock = { move: lose, t: 0.3, sharp: false };
      const res = resolve(a, b);
      const spec = specFor({ a, b, res, word: describe(res).word });
      const box = { x: 0, y: 0, w: 480, h: 300 };
      scene(g, box, spec, { word: true, dot: 9, lines: 50, wsize: 64, wy: 0.2, seed: 4 });
    });
  }

  draw(g: Ctx): void {
    title(this.ctx, g, W / 2, 98, 100);
    RULES.forEach(({ win, lose, text, rot }, i) => {
      const x = 330 + i * 430;
      const y = 200;
      g.save();
      g.translate(x + 200, y + 125);
      g.rotate(rot);
      g.fillStyle = INK;
      g.fillRect(-200 + 8, -125 + 8, 400, 250);
      g.drawImage(this.rulePanel(win, lose), -200, -125, 400, 250);
      g.lineWidth = 7;
      g.strokeStyle = INK;
      g.strokeRect(-200, -125, 400, 250);
      g.restore();
      caption(g, text, x + 20, y + 262, { size: 34, rot: -rot });
    });
    centerCaption(g, 'WAIT FOR NOW! AND PICK IN THE FLASH FOR A SHARP MOVE. PICK NOTHING AND YOU FREEZE.', W / 2, 560, {
      size: 32,
      bg: PAPER,
    });
    centerCaption(g, '3 SHARP MOVES FILL YOUR SUPER METER. WITH A FULL METER, YOUR NEXT WIN SCORES 2.', W / 2, 620, {
      size: 32,
      bg: PAPER,
      rot: 0.01,
    });
    centerCaption(g, '3 CHAPTERS, 12 CLASHES. MOST POINTS WINS.', W / 2, 680, { size: 32, rot: -0.01 });
    this.drawCard(g, 0, 'YOU ARE BLUE', 'YOUR KEYS: A, S, D');
    this.drawCard(g, 1, 'CPU: ' + STYLES[this.cpu].label, STYLE_HINT[this.cpu]);
    // countdown badge between the cards
    const pop = 1 + 0.25 * Math.max(0, (this.left % 1) - 0.75) * 4;
    g.save();
    g.translate(W / 2, 895);
    g.scale(pop, pop);
    burst(g, 0, 0, 95, 140, 14, YELLOW, INK, 3, 7);
    g.font = font(110);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.fillText(String(Math.max(1, Math.ceil(this.left))), 0, 6);
    g.restore();
    centerCaption(g, 'STARTING IN', W / 2, 735, { size: 30, rot: -0.02 });
  }

  private drawCard(g: Ctx, side: 0 | 1, title: string, line: string): void {
    const w = 820;
    const h = 270;
    const x = side ? W - 110 - w : 110;
    const y = 760;
    const tx = side ? -120 : 120;
    g.save();
    g.translate(x + w / 2, y + h / 2);
    g.rotate(side ? 0.012 : -0.012);
    g.fillStyle = INK;
    g.fillRect(-w / 2 + 10, -h / 2 + 10, w, h);
    g.fillStyle = SIDE_COLOR[side];
    g.fillRect(-w / 2, -h / 2, w, h);
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.strokeRect(-w / 2, -h / 2, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.font = font(76);
    g.fillText(title, tx, -45);
    g.font = font(42);
    g.fillText(line, tx, 45);
    g.restore();
    const { time } = this.ctx;
    const pose = blend('idle', 'strike', 0.15 + 0.1 * Math.sin(time * 3 + side));
    const look = { color: PAPER, glow: SIDE_GLOW[side], dir: side ? -1 : 1, t: time };
    fighter(g, side ? x + w - 120 : x + 120, y + h - 24, 210, pose, look);
  }
}
