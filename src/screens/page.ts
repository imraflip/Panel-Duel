import { rankList } from '../core/ranking.ts';
import type { MatchRecord } from '../core/types.ts';
import type { Action } from '../input/actions.ts';
import { caption, sfx } from '../render/comic.ts';
import { BASE_WIDTH, HEIGHT, PAPER, clamp, easeBack, font, lerp, type Ctx } from '../render/theme.ts';
import type { GameContext } from './context.ts';
import { resultTitle } from './match.ts';
import type { Screen } from './screen.ts';

const W = BASE_WIDTH;
// Seconds before a key works, so nobody skips their page by accident.
const SKIP_AFTER = 2.5;
const LEAVE_AFTER = 16;

// The finished comic page and the player's place on today's board.
export class PageScreen implements Screen {
  readonly name = 'page';
  readonly keyMode = 'play';
  readonly fullWidth = false;
  private readonly ctx: GameContext;
  private readonly match: MatchRecord;
  private t = 0;

  constructor(ctx: GameContext, match: MatchRecord) {
    this.ctx = ctx;
    this.match = match;
  }

  enter(): void {
    this.t = 0;
  }

  update(dt: number): void {
    this.t += dt;
    if (this.t > LEAVE_AFTER) this.ctx.control.go({ to: 'attract' });
  }

  // A key starts the next game; a tap goes back to the start screen.
  input(action: Action): boolean {
    if (this.t <= SKIP_AFTER) return false;
    if (action.type === 'move' || action.type === 'any') this.ctx.control.go({ to: 'start' });
    else if (action.type === 'tap') this.ctx.control.go({ to: 'attract' });
    else return false;
    return true;
  }

  draw(g: Ctx): void {
    const { t, ctx, match: m } = this;
    const image = ctx.pageImage(m, 0.68);
    const pw = image.width;
    const ph = image.height;
    // The page drops in from above.
    const drop = clamp(easeBack(t / 0.6));
    g.save();
    g.translate(W - 150 - pw + pw / 2, (HEIGHT - ph) / 2 + ph / 2 - (1 - drop) * 300);
    g.rotate(lerp(0.2, 0.025, drop));
    g.scale(lerp(1.3, 1, drop), lerp(1.3, 1, drop));
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(-pw / 2 + 16, -ph / 2 + 16, pw, ph);
    g.drawImage(image, -pw / 2, -ph / 2);
    g.restore();
    g.textBaseline = 'alphabetic';
    sfx(g, resultTitle(m.winner), 560, 250, 150, { rot: -0.06 });
    caption(g, 'YOU ' + m.score[0] + ' - ' + m.score[1] + ' CPU · ISSUE #' + m.issue, 170, 360, { size: 50 });
    const rank = rankList(ctx.today()).findIndex((r) => r.issue === m.issue) + 1;
    const who = m.name && m.name !== '???' ? m.name + ' · ' : '';
    caption(g, who + (rank ? 'RANK #' + rank + ' TODAY' : "ON TODAY'S BOARD"), 170, 455, { size: 40, bg: PAPER });
    caption(g, 'YOUR PAGE IS ON THE WALL', 170, 535, { size: 34, bg: PAPER, rot: 0.01 });
    if (t > 1.2) {
      g.font = font(46);
      g.fillStyle = PAPER;
      g.fillText('SHARP MOVES: ' + m.sharp, 190, 660);
      g.fillText('BEST STREAK: ' + m.bestStreak, 190, 726);
      g.fillText('CLASHES: ' + m.clashes.length, 190, 792);
    }
    if (t > SKIP_AFTER) {
      const blink = 0.7 + 0.3 * Math.sin(ctx.time * 5);
      g.save();
      g.translate(170, 880);
      g.scale(0.97 + 0.03 * blink, 0.97 + 0.03 * blink);
      caption(g, 'PRESS ANY KEY FOR THE NEXT DUEL', 0, 0, { size: 44 });
      g.restore();
      ctx.buttons.push({ x: 170, y: 870, w: 800, h: 90, act: () => ctx.control.go({ to: 'attract' }) });
    }
  }
}
