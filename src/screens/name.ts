import { rankList } from '../core/ranking.ts';
import type { MatchRecord } from '../core/types.ts';
import type { Action } from '../input/actions.ts';
import { centerCaption, sfx } from '../render/comic.ts';
import { BASE_WIDTH, INK, PAPER, RED, YELLOW, clamp, font, type Ctx } from '../render/theme.ts';
import { chip } from './chip.ts';
import type { GameContext } from './context.ts';
import { resultTitle } from './match.ts';
import type { Screen } from './screen.ts';

const W = BASE_WIDTH;
const NAME_MAX = 10;
const NO_NAME = '???';
// Seconds without typing before the page saves itself.
const IDLE_SAVE = 20;

// A name for today's board, typed on the keyboard.
export class NameScreen implements Screen {
  readonly name = 'name';
  readonly keyMode = 'name';
  readonly fullWidth = false;
  private readonly ctx: GameContext;
  private readonly match: MatchRecord;
  private text = '';
  private idle = 0;

  constructor(ctx: GameContext, match: MatchRecord) {
    this.ctx = ctx;
    this.match = match;
  }

  enter(): void {
    this.text = '';
    this.idle = 0;
  }

  update(dt: number): void {
    this.idle += dt;
    if (this.idle > IDLE_SAVE) this.save('page');
  }

  input(action: Action): boolean {
    switch (action.type) {
      case 'char':
        this.type(action.char);
        return true;
      case 'erase':
        this.text = this.text.slice(0, -1);
        this.idle = 0;
        return true;
      case 'confirm':
        this.save('page');
        return true;
      case 'back':
        this.save('attract');
        return true;
      case 'move':
        // From a gamepad: the guard button saves.
        if (action.move === 'guard') this.save('page');
        return true;
      default:
        return false;
    }
  }

  // No spaces at the start, and no two in a row.
  private type(char: string): void {
    const extraSpace = char === ' ' && (!this.text || this.text.endsWith(' '));
    if (this.text.length < NAME_MAX && !extraSpace) this.text += char;
    this.idle = 0;
  }

  private save(next: 'page' | 'attract'): void {
    const match = { ...this.match, name: this.text.trim() || NO_NAME };
    this.ctx.saveMatch(match);
    this.ctx.play('page');
    this.ctx.control.go(next === 'page' ? { to: 'page', match } : { to: 'attract' });
  }

  // The place on today's board this match would get with the typed name.
  private rank(): number {
    const others = this.ctx.today().filter((m) => m.issue !== this.match.issue);
    return rankList([...others, this.match]).findIndex((m) => m.issue === this.match.issue) + 1;
  }

  draw(g: Ctx): void {
    const { score, sharp, winner } = this.match;
    const { text } = this;
    sfx(g, resultTitle(winner), W / 2, 170, 150, { rot: -0.04 });
    centerCaption(g, 'YOU ' + score[0] + ' - ' + score[1] + ' CPU · SHARP MOVES: ' + sharp, W / 2, 300, { size: 44 });
    centerCaption(g, "TYPE YOUR NAME FOR TODAY'S BOARD", W / 2, 400, { size: 48, bg: PAPER, rot: 0.01 });
    const bw = 980;
    const bh = 190;
    const by = 500;
    this.drawBox(g, by, bw, bh);
    g.font = font(30);
    g.fillStyle = PAPER;
    g.textAlign = 'right';
    g.textBaseline = 'alphabetic';
    g.fillText(text.length + ' / ' + NAME_MAX, W / 2 + bw / 2, by + bh + 50);
    g.textAlign = 'left';
    chip(this.ctx, g, W / 2 - 110, by + bh + 40, 'SAVE (ENTER)', () => this.ctx.control.input({ type: 'confirm' }));
    const rank = this.rank();
    if (rank) centerCaption(g, 'YOUR RANK TODAY: #' + rank, W / 2, 880, { size: 50, rot: -0.02 });
    g.font = font(32);
    g.fillStyle = PAPER;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText('TYPE YOUR NAME, UP TO 10 LETTERS. PRESS ENTER TO SAVE.', W / 2, 1008);
    // time left before it saves by itself
    g.fillStyle = 'rgba(244,236,216,0.2)';
    g.fillRect(W / 2 - 300, 1030, 600, 12);
    g.fillStyle = YELLOW;
    g.fillRect(W / 2 - 300, 1030, 600 * clamp(1 - this.idle / IDLE_SAVE), 12);
    g.textAlign = 'left';
  }

  private drawBox(g: Ctx, y: number, w: number, h: number): void {
    const { text } = this;
    g.save();
    g.translate(W / 2, y + h / 2);
    g.rotate(-0.012);
    g.fillStyle = INK;
    g.fillRect(-w / 2 + 12, -h / 2 + 12, w, h);
    g.fillStyle = PAPER;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.lineWidth = 8;
    g.strokeStyle = INK;
    g.strokeRect(-w / 2, -h / 2, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 130;
    g.font = font(size);
    const tw = text ? g.measureText(text).width : 0;
    if (tw > w - 120) {
      size = Math.floor((size * (w - 120)) / tw);
      g.font = font(size);
    }
    g.fillStyle = text ? INK : 'rgba(13,11,16,0.28)';
    g.fillText(text || 'YOUR NAME', 0, 10);
    // The cursor blinks after the name, or before the grey hint.
    if (Math.floor(this.ctx.time * 2.2) % 2 === 0) {
      const half = g.measureText(text || 'YOUR NAME').width / 2;
      g.fillStyle = RED;
      g.fillRect((text ? half : -half) + 8, -size * 0.38, 9, size * 0.8);
    }
    g.restore();
  }
}
