import type { Action } from '../input/actions.ts';
import { halftone } from '../render/comic.ts';
import { BASE_WIDTH, HEIGHT, INK, PAPER, clamp, font, type Ctx } from '../render/theme.ts';
import { chip } from './chip.ts';
import type { GameContext } from './context.ts';
import type { Screen } from './screen.ts';
import { drawWall } from './wall.ts';
import { title } from './title.ts';

const W = BASE_WIDTH;
// One page of the open book.
const PAGE = { w: 675, h: 900, top: 62, spine: W / 2 };
const TURN_TIME = 0.9;

type Dir = 1 | -1;

// Today's pages as an open book, turned with the arrow keys. The right page is the current one.
export class BookScreen implements Screen {
  readonly name = 'book';
  readonly keyMode = 'book';
  readonly fullWidth = false;
  private readonly ctx: GameContext;
  // Counted from the oldest page of today.
  page: number;
  private turning: { dir: Dir; t: number } | null = null;
  // A key pressed while a page is still turning.
  private next: Dir | null = null;

  constructor(ctx: GameContext, page: number) {
    this.ctx = ctx;
    this.page = page;
  }

  enter(): void {
    this.page = this.onlyToday(this.page);
  }

  private onlyToday(page: number): number {
    return clamp(page, 0, this.ctx.today().length - 1);
  }

  update(dt: number): void {
    if (!this.turning) return;
    this.turning.t += dt;
    if (this.turning.t < TURN_TIME) return;
    this.page += this.turning.dir;
    this.turning = null;
    if (this.next) {
      const dir = this.next;
      this.next = null;
      this.turn(dir);
    }
  }

  input(action: Action): boolean {
    if (action.type === 'turn') this.turn(action.dir);
    else if (action.type === 'back') this.ctx.control.go({ to: 'wall' });
    else return false;
    return true;
  }

  private turn(dir: Dir): void {
    if (this.turning) {
      this.next = dir;
      return;
    }
    const page = this.page + dir;
    if (page >= 0 && page < this.ctx.today().length) this.turning = { dir, t: 0 };
  }

  draw(g: Ctx): void {
    const { ctx } = this;
    const pages = ctx.today();
    const n = pages.length;
    drawWall(g, ctx, true);
    if (!n) {
      // A new day started while the book was open.
      ctx.control.go({ to: 'wall' });
      return;
    }
    // Buttons of the wall below do not work.
    ctx.buttons.length = 0;
    this.page = this.onlyToday(this.page);
    const { w, h, top, spine } = PAGE;
    const pageAt = (i: number) => (i >= 0 && i < n ? ctx.pageImage(pages[i], 0.625) : null);

    g.save();
    g.fillStyle = 'rgba(8,7,12,0.96)';
    g.fillRect(-400, 0, W + 800, HEIGHT);
    g.restore();
    // book boards and page stacks
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(spine - w - 6, top + 22, w * 2 + 40, h + 10);
    g.fillStyle = '#1d1a26';
    g.fillRect(spine - w - 18, top - 14, w * 2 + 36, h + 28);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.strokeRect(spine - w - 18, top - 14, w * 2 + 36, h + 28);
    for (let k = Math.min(5, this.page); k > 0; k--) {
      g.fillStyle = k % 2 ? '#e4dbc4' : PAPER;
      g.fillRect(spine - w - k * 2, top + k, w, h);
    }
    for (let k = Math.min(5, n - 1 - this.page); k > 0; k--) {
      g.fillStyle = k % 2 ? '#e4dbc4' : PAPER;
      g.fillRect(spine + k * 2, top + k, w, h);
    }
    // the two pages lying flat under any turning sheet
    const done = this.turning ? clamp(this.turning.t / TURN_TIME) : 0;
    const dir = this.turning?.dir ?? 0;
    const left = pageAt(this.page - (dir < 0 ? 2 : 1));
    const right = pageAt(this.page + (dir > 0 ? 1 : 0));
    if (left) g.drawImage(left, spine - w, top, w, h);
    else this.drawInsideCover(g, spine - w);
    if (right) g.drawImage(right, spine, top, w, h);
    else this.drawInsideCover(g, spine);
    // gutter shade
    const shade = g.createLinearGradient(spine - 70, 0, spine + 70, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(0.5, 'rgba(0,0,0,0.35)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = shade;
    g.fillRect(spine - 70, top, 140, h);
    if (dir) {
      const sheet = pageAt(dir > 0 ? this.page : this.page - 1);
      const k = done < 0.5 ? 4 * done * done * done : 1 - Math.pow(-2 * done + 2, 3) / 2;
      if (sheet) drawSheet(g, sheet, dir > 0 ? k : 1 - k, dir);
    }
    // labels
    const shown = this.page + (done > 0.5 ? dir : 0) + 1;
    g.font = font(34);
    g.fillStyle = PAPER;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const help = '.  ARROW KEYS TURN THE PAGES.  ESC TO CLOSE.';
    g.fillText('PAGE ' + shown + ' OF ' + n + help, W / 2, top + h + 52);
    g.textAlign = 'left';
    chip(ctx, g, W - 70 - 190, 14, 'CLOSE (ESC)', () => ctx.control.go({ to: 'wall' }));
  }

  // Shown where there is no page: a paper title page, so the spread always looks like paper.
  private drawInsideCover(g: Ctx, x: number): void {
    const { w, h, top: y } = PAGE;
    const n = this.ctx.today().length;
    const cx = x + w / 2;
    const band = y + h * 0.28;
    // Thousands of dots, so they are drawn only once.
    const paper = this.ctx.image('inside-cover', w, h, (p) => {
      p.fillStyle = PAPER;
      p.fillRect(0, 0, w, h);
      halftone(p, 0, 0, w, h, 'rgba(13,11,16,0.06)', { step: 10, max: 2.2, fx: 0, fy: 1 });
    });
    g.drawImage(paper, x, y);
    g.fillStyle = INK;
    g.fillRect(x + 36, band, w - 72, 200);
    title(this.ctx, g, cx, band + 100, 96);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.font = font(54);
    g.fillText("TODAY'S DUELS", cx, band + 280);
    g.font = font(32);
    g.fillText(this.ctx.env.dateLabel(), cx, band + 336);
    g.fillText(n + (n === 1 ? ' PAGE INSIDE' : ' PAGES INSIDE'), cx, band + 380);
    g.textAlign = 'left';
  }
}

// One sheet turning about the spine. s = 0 lies flat on the right page, s = 1 flat on the left.
// The sheet bends as it turns (the free edge leads), with perspective and light on each strip.
function drawSheet(g: Ctx, img: HTMLCanvasElement, s: number, dir: Dir): void {
  const { w: pw, h: ph, top, spine } = PAGE;
  const STRIPS = 90;
  const FOCAL = 4200;
  const cy = top + ph / 2;
  const angle = Math.PI * s;
  const bend = 1.15 * Math.sin(Math.PI * s) * dir;
  // The sheet seen from its bottom edge: x along the book, z towards the reader, and its angle.
  const pts = [{ x: 0, z: 0, angle: 0 }];
  let x = 0;
  let z = 0;
  for (let i = 0; i < STRIPS; i++) {
    const u = (i + 0.5) / STRIPS;
    const th = clamp(angle + bend * (u - 0.5), 0, Math.PI);
    x += Math.cos(th) / STRIPS;
    z += Math.sin(th) / STRIPS;
    pts.push({ x, z, angle: th });
  }
  // Screen position and height of the sheet at strip k.
  const project = (k: number) => {
    const sc = FOCAL / (FOCAL - pts[k].z * pw * 0.7);
    return { x: spine + pts[k].x * pw * sc, h: ph * sc };
  };
  // shadow cast on the page below, beside the free edge
  const edge = project(STRIPS);
  const lift = Math.sin(Math.PI * s);
  if (lift > 0.01) {
    const toRight = edge.x > spine;
    const w = 70 + 160 * lift;
    const shade = g.createLinearGradient(edge.x, 0, toRight ? edge.x + w : edge.x - w, 0);
    shade.addColorStop(0, `rgba(0,0,0,${0.45 * lift})`);
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    g.save();
    g.beginPath();
    g.rect(spine - pw, top, pw * 2, ph);
    g.clip();
    g.fillStyle = shade;
    g.fillRect(toRight ? edge.x : edge.x - w, top, w, ph);
    g.restore();
  }
  for (let i = 0; i < STRIPS; i++) {
    const a = project(i);
    const b = project(i + 1);
    const th = pts[i + 1].angle;
    const h = (a.h + b.h) / 2;
    const y = cy - h / 2;
    const front = b.x >= a.x;
    const x0 = Math.min(a.x, b.x);
    const w = Math.abs(b.x - a.x) + 0.8;
    const u = i / STRIPS;
    const sx = front ? u * img.width : (1 - u - 1 / STRIPS) * img.width;
    g.drawImage(img, sx, 0, img.width / STRIPS, img.height, x0, y, w, h);
    const dark = 0.6 * (1 - Math.abs(Math.cos(th))) * (front ? 1 : 0.8) + (front ? 0 : 0.06);
    if (dark > 0.01) {
      g.fillStyle = `rgba(13,11,16,${dark})`;
      g.fillRect(x0, y, w, h);
    }
    const shine = front ? Math.max(0, Math.sin(th * 2)) * 0.05 : 0;
    if (shine > 0.01) {
      g.fillStyle = `rgba(244,236,216,${shine})`;
      g.fillRect(x0, y, w, h);
    }
  }
  // thin ink line along the free edge
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(edge.x, cy - edge.h / 2);
  g.lineTo(edge.x, cy + edge.h / 2);
  g.stroke();
}
