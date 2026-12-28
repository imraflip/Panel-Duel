import { rankList } from '../core/ranking.ts';
import type { MatchRecord } from '../core/types.ts';
import { burst, caption } from '../render/comic.ts';
import { BASE_WIDTH, BLUE, INK, PAPER, RED, YELLOW, font, type Ctx } from '../render/theme.ts';
import { chip, chipWidth } from './chip.ts';
import type { GameContext } from './context.ts';
import type { Screen } from './screen.ts';
import { title } from './title.ts';

const W = BASE_WIDTH;

// Today's pages and top duelists. Also the booth's second screen.
export class WallScreen implements Screen {
  readonly name = 'wall';
  readonly keyMode = 'play';
  readonly fullWidth = false;
  private readonly ctx: GameContext;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
  }

  enter(): void {}

  update(): void {}

  input(): boolean {
    return false;
  }

  draw(g: Ctx): void {
    drawWall(g, this.ctx, false);
  }
}

// The open book is drawn over the wall, so it calls this too.
export function drawWall(g: Ctx, ctx: GameContext, bookOpen: boolean): void {
  title(ctx, g, 330, 104, 100);
  g.save();
  g.translate(1250, 90);
  g.rotate(-0.02);
  g.font = font(62);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = INK;
  g.strokeText("TODAY'S PAGES", 0, 0);
  g.fillStyle = YELLOW;
  g.fillText("TODAY'S PAGES", 0, 0);
  g.restore();
  if (!ctx.env.wallOnly) {
    chip(ctx, g, W - 70 - chipWidth(g, 'BACK (P)'), 60, 'BACK (P)', () => ctx.control.go({ to: 'attract' }));
  }
  const today = ctx.today();
  drawBoard(g, today);
  const wins = today.filter((m) => m.humans === 1 && m.winner === 0 && !m.sides[0].cpu).length;
  drawStat(g, 70, -0.012, BLUE, 'DUELS TODAY', today.length);
  drawStat(g, 360, 0.012, RED, 'WINS VS CPU', wins);
  if (!today.length) {
    caption(g, 'NO PAGES YET TODAY. PLAY A DUEL TO PUT ONE HERE!', 720, 520, { size: 48 });
    return;
  }
  drawPages(g, ctx, today);
  if (!bookOpen) {
    g.font = font(30);
    g.fillStyle = PAPER;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText('CLICK A PAGE TO OPEN THE BOOK', 1250, 1050);
    g.textAlign = 'left';
  }
}

// The newest eight pages, newest first.
function drawPages(g: Ctx, ctx: GameContext, today: readonly MatchRecord[]): void {
  const pw = 270;
  const ph = 360;
  const newest = today.slice(-8).reverse();
  newest.forEach((m, i) => {
    const x = 670 + (i % 4) * 290;
    const y = 200 + Math.floor(i / 4) * 420;
    g.save();
    g.translate(x + pw / 2, y + ph / 2);
    g.rotate((((m.issue * 37) % 7) - 3) * 0.008);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(-pw / 2 + 10, -ph / 2 + 10, pw, ph);
    g.drawImage(ctx.pageImage(m, 0.25), -pw / 2, -ph / 2, pw, ph);
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.strokeRect(-pw / 2, -ph / 2, pw, ph);
    g.restore();
    const act = () => ctx.control.go({ to: 'book', page: ctx.today().length - 1 - i });
    ctx.buttons.push({ x, y, w: pw, h: ph, act });
    if (i === 0) {
      burst(g, x + pw - 6, y + 4, 38, 62, 12, YELLOW, INK, 5, 5);
      g.font = font(34);
      g.fillStyle = INK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('NEW!', x + pw - 6, y + 6);
      g.textAlign = 'left';
    }
  });
}

function drawStat(g: Ctx, x: number, rot: number, color: string, label: string, value: number): void {
  g.save();
  g.translate(x, 880);
  g.rotate(rot);
  g.fillStyle = INK;
  g.fillRect(8, 8, 270, 150);
  g.fillStyle = color;
  g.fillRect(0, 0, 270, 150);
  g.lineWidth = 6;
  g.strokeStyle = INK;
  g.strokeRect(0, 0, 270, 150);
  g.fillStyle = INK;
  g.font = font(34);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillText(label, 20, 46);
  g.font = font(90);
  g.fillText(String(value), 20, 136);
  g.restore();
}

function drawBoard(g: Ctx, today: readonly MatchRecord[]): void {
  const w = 560;
  const rows = rankList(today).slice(0, 8);
  g.save();
  g.translate(70, 190);
  g.rotate(-0.008);
  g.fillStyle = INK;
  g.fillRect(10, 10, w, 660);
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, 660);
  g.lineWidth = 6;
  g.strokeStyle = INK;
  g.strokeRect(0, 0, w, 660);
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, w, 86);
  g.strokeRect(0, 0, w, 86);
  g.fillStyle = INK;
  g.font = font(50);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText("TODAY'S TOP DUELISTS", 22, 46);
  if (!rows.length) {
    g.font = font(34);
    g.fillText('BEAT THE CPU TO GET ON', 22, 150);
    g.fillText('THE BOARD!', 22, 196);
  }
  rows.forEach((m, i) => drawRow(g, m, i, w));
  g.restore();
}

function drawRow(g: Ctx, m: MatchRecord, i: number, w: number): void {
  const h = 72;
  const y = 96 + i * h;
  const mid = y + h / 2;
  if (i % 2) {
    g.fillStyle = 'rgba(13,11,16,0.06)';
    g.fillRect(4, y - 4, w - 8, h);
  }
  g.fillStyle = i === 0 ? RED : INK;
  g.font = font(46);
  g.textAlign = 'left';
  g.fillText('#' + (i + 1), 20, mid);
  // Long names shrink to fit.
  const name = m.name || '???';
  let size = 40;
  g.font = font(size);
  while (g.measureText(name).width > 196 && size > 22) {
    size -= 2;
    g.font = font(size);
  }
  g.fillStyle = INK;
  g.fillText(name, 92, mid);
  const [result, color] =
    m.winner === 0 ? ['WIN', BLUE] : m.winner === null ? ['DRAW', YELLOW] : ['LOSS', 'rgba(13,11,16,0.25)'];
  g.fillStyle = color;
  g.fillRect(298, y + 12, 74, h - 28);
  g.lineWidth = 3;
  g.strokeRect(298, y + 12, 74, h - 28);
  g.fillStyle = INK;
  g.font = font(30);
  g.textAlign = 'center';
  g.fillText(result, 335, mid - 2);
  g.font = font(38);
  g.fillText(m.score[0] + '-' + m.score[1], 420, mid);
  g.font = font(28);
  g.textAlign = 'right';
  g.fillText((m.sharp || 0) + ' SHARP', w - 18, mid);
}
