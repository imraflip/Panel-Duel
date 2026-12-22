import type { SoundName, SoundOptions } from '../audio/sound.ts';
import { Duel } from '../core/duel.ts';
import type { ClashKind, ClashRecord, CpuStyle, DuelEvent, Pair, Side } from '../core/types.ts';
import { centerCaption, poly, sfx, streaks } from '../render/comic.ts';
import { blend, drawFighter, type Pose } from '../render/fighter.ts';
import { scene, specFor, splitBg } from '../render/scene.ts';
import {
  HEIGHT,
  INK,
  LABEL,
  PAPER,
  YELLOW,
  clamp,
  easeIn,
  easeOut,
  lerp,
  type Box,
  type Ctx,
} from '../render/theme.ts';
import { context2d, type GameContext, type Reveal } from './context.ts';
import { bubble, chapterCard, fakeFlash, realFlash, revealWords, stamp, type PickKind } from './stamps.ts';

export interface StageSide {
  // A side without a computer style is the player.
  cpu: CpuStyle | null;
}

const SIDES: Readonly<Pair<Side>> = [0, 1];
// Where the fighters stand before a clash, as parts of the panel width.
const START_X: Readonly<Pair<number>> = [0.24, 0.76];
const FLIGHT_TIME = 0.5;

function impactSound(kind: ClashKind): SoundName {
  switch (kind) {
    case 'froze':
    case 'bothFroze':
      return 'freeze';
    case 'guardWins':
    case 'deadlock':
      return 'clang';
    case 'bladeLock':
      return 'shing';
    case 'staredown':
      return 'growl';
    case 'swap':
    case 'dashWins':
      return 'slash';
    default:
      return 'hit';
  }
}

// One duel in the big slanted panel. The match screen and the start screen's demo both use it.
export class Stage {
  readonly duel: Duel;
  readonly sides: Pair<StageSide>;
  // A silent fight between two computers, without the player's hints.
  readonly demo: boolean;
  // Panels already on the page strip, and the one flying there.
  readonly thumbs: Reveal[] = [];
  flight: { reveal: Reveal; t: number } | null = null;
  // When each side's super meter last went up.
  readonly meterPop: Pair<number> = [-9, -9];
  private readonly ctx: GameContext;
  private current: Reveal | null = null;
  private picks: Pair<PickKind | null> = [null, null];
  private pickAnim: Pair<number> = [0, 0];
  private shake = 0;
  private flash = 0;
  // Seconds to the next heartbeat.
  private beat = 0;

  constructor(ctx: GameContext, sides: Pair<StageSide>, demo: boolean) {
    this.ctx = ctx;
    this.sides = sides;
    this.demo = demo;
    this.duel = new Duel({ rnd: ctx.rnd, sides, skipChapters: demo });
  }

  private play(name: SoundName, opt?: SoundOptions): void {
    if (!this.demo) this.ctx.play(name, opt);
  }

  update(dt: number): void {
    const d = this.duel;
    this.shake *= Math.pow(0.0015, dt);
    this.flash = Math.max(0, this.flash - dt * 6);
    d.update(dt);
    for (const i of SIDES) if (this.picks[i]) this.pickAnim[i] = Math.min(1, this.pickAnim[i] + dt * 5);
    if (this.flight) {
      this.flight.t += dt;
      if (this.flight.t >= FLIGHT_TIME) {
        this.thumbs.push(this.flight.reveal);
        this.flight = null;
      }
    }
    if (d.phase === 'standoff') {
      this.beat -= dt;
      if (this.beat <= 0) {
        this.beat = Math.max(0.32, 0.62 - d.t * 0.12);
        this.play('beat');
      }
    }
    for (const e of d.drain()) this.onEvent(e);
  }

  private onEvent(e: DuelEvent): void {
    switch (e.type) {
      case 'chapter':
        this.play('chapter');
        this.startFlight();
        break;
      case 'ready':
        this.pickAnim = [0, 0];
        this.picks = [null, null];
        this.startFlight();
        break;
      case 'standoff':
        this.beat = 0;
        break;
      case 'lock': {
        const lock = this.duel.locks[e.side];
        this.picks[e.side] = lock.sharp ? 'sharp' : lock.late ? 'late' : 'early';
        this.play('lock', { side: e.side });
        break;
      }
      case 'flinch':
        this.picks[e.side] = 'flinch';
        this.shake = Math.max(this.shake, 8);
        this.play('flinch', { side: e.side });
        break;
      case 'feint':
        this.play('feint');
        break;
      case 'flash':
        this.flash = 1;
        this.play('flash');
        break;
      case 'action':
        this.play(e.res.kind === 'swap' || e.res.kind === 'dashWins' ? 'whoosh' : 'rush');
        break;
      case 'impact':
        this.onImpact(e.rec);
        break;
      case 'point':
        this.play('point', { side: e.side });
        break;
      case 'end':
        this.play('win', { side: e.winner });
        break;
    }
  }

  private onImpact(rec: ClashRecord): void {
    const { kind } = rec.res;
    this.current = this.makeReveal(rec);
    this.ctx.lastReveal = this.current;
    for (const i of SIDES) if (rec.meterAfter[i] > rec.meterBefore[i]) this.meterPop[i] = this.ctx.time;
    this.shake = kind === 'staredown' || kind === 'bothFroze' ? 6 : rec.res.super ? 44 : 26;
    if (rec.res.super) {
      this.play('super');
      this.flash = 0.8;
    }
    this.play(impactSound(kind));
  }

  // Sends the last frozen panel to the page strip.
  private startFlight(): void {
    if (!this.ctx.lastReveal) return;
    this.flight = { reveal: this.ctx.lastReveal, t: 0 };
    this.ctx.lastReveal = null;
  }

  private makeReveal(rec: ClashRecord): Reveal {
    const { w, h } = this.ctx.layout.box;
    const spec = specFor(rec);
    const image = this.ctx.env.makeCanvas(w, h);
    scene(context2d(image), { x: 0, y: 0, w, h }, spec, { word: false, seed: rec.n * 7 + 3 });
    const thumb = this.ctx.env.makeCanvas(150, 120);
    scene(context2d(thumb), { x: 0, y: 0, w: 150, h: 120 }, spec, {
      word: true,
      dot: 6,
      lines: 30,
      tags: false,
      wsize: 30,
      wy: 0.24,
      seed: rec.n,
    });
    return { rec, image, thumb };
  }

  // The slanted panel with the fight in it.
  drawPanel(g: Ctx): void {
    const { width: W, quad } = this.ctx.layout;
    const d = this.duel;
    const ph = d.phase;
    const zoom = 1 + 0.06 * (ph === 'reveal' ? 1 - easeOut(d.t / 0.6) : ph === 'impact' ? 1 : 0);
    const rnd = this.ctx.rnd;
    g.save();
    g.translate(W / 2 + (rnd() - 0.5) * this.shake, HEIGHT * 0.47 + (rnd() - 0.5) * this.shake);
    g.scale(zoom, zoom);
    g.translate(-W / 2, -HEIGHT * 0.47);
    g.save();
    poly(g, quad);
    g.fillStyle = PAPER;
    g.fill();
    g.clip();
    if (ph === 'impact' || ph === 'reveal' || ph === 'end') this.drawReveal(g);
    else this.drawLive(g);
    g.restore();
    poly(g, quad);
    g.lineWidth = 12;
    g.strokeStyle = INK;
    g.lineJoin = 'miter';
    g.stroke();
    if ((ph === 'reveal' || ph === 'impact') && this.current?.rec.res.super) {
      poly(g, quad);
      g.lineWidth = 16 + 6 * Math.sin(this.ctx.time * 18);
      g.strokeStyle = YELLOW;
      g.stroke();
    }
    g.restore();
  }

  // The white flash over the whole screen.
  drawFlash(g: Ctx): void {
    if (this.flash <= 0) return;
    g.save();
    g.globalAlpha = this.flash * this.flash * 0.7;
    g.fillStyle = '#fffbe0';
    g.fillRect(0, 0, this.ctx.layout.width, HEIGHT);
    g.restore();
  }

  private drawReveal(g: Ctx): void {
    if (!this.current) return;
    const { rec, image } = this.current;
    const b = this.ctx.layout.box;
    g.drawImage(image, b.x, b.y);
    if (this.duel.phase === 'impact') {
      g.save();
      g.globalCompositeOperation = 'difference';
      g.fillStyle = '#ffffff';
      g.fillRect(b.x, b.y, b.w, b.h);
      g.restore();
      return;
    }
    revealWords(g, b, rec, specFor(rec), this.duel.phase === 'reveal' ? this.duel.t : 9);
  }

  // Fighters breathe, lean towards a move they keep using, and tense up in the flash.
  private livePose(i: Side): Pose {
    const d = this.duel;
    const open = d.phase === 'standoff' || d.phase === 'flash';
    const breath = Math.sin(this.ctx.time * 2.6 + i * 1.3);
    let p = blend('idle', 'idle', 0);
    p.crouch += breath * 0.025;
    p.uArmF += breath * 0.04;
    p.lean += breath * 0.015;
    const tell = d.tells[i];
    if (tell && open) p = blend(p, tell, 0.28);
    if (this.picks[i] === 'flinch' && open) p = blend(p, 'hit', 0.45);
    else if (d.phase === 'flash') {
      p.crouch += 0.06;
      p.lean += 0.05;
    }
    return p;
  }

  private background(chapter: number): HTMLCanvasElement {
    const { w, h } = this.ctx.layout.box;
    const flash = this.duel.phase === 'flash';
    return this.ctx.image((flash ? 'flash' : 'standoff') + chapter, w, h, (g) =>
      splitBg(g, { x: 0, y: 0, w, h }, flash ? { lines: 110, iy: 0.42, seed: 77, chapter } : { dark: true, chapter }),
    );
  }

  private drawLive(g: Ctx): void {
    const d = this.duel;
    const ph = d.phase;
    const b = this.ctx.layout.box;
    const chapter = d.match.chapterIndex;
    const s = b.h * 0.74;
    // The train rattles.
    const groundY = b.y + b.h * 0.93 + (chapter === 1 ? Math.sin(this.ctx.time * 24) * 2.5 : 0);
    g.drawImage(this.background(chapter), b.x, b.y);
    if (ph !== 'flash') ambient(g, b, chapter, this.ctx.time);
    if (ph === 'action') {
      this.drawRush(g, b, s, groundY);
      return;
    }
    for (const i of SIDES) {
      const color = d.match.superReady(i) ? YELLOW : null;
      const f = { pose: this.livePose(i), x: START_X[i], dir: i ? -1 : 1, color };
      drawFighter(g, b, i, f, s, groundY, this.ctx.time);
    }
    if (ph === 'chapter') {
      chapterCard(g, b, d);
      return;
    }
    if (ph === 'standoff' || ph === 'flash') {
      for (const i of SIDES) {
        const tell = d.tells[i];
        const x = b.x + b.w * START_X[i] + (i ? -1 : 1) * 250;
        if (tell) bubble(g, x, b.y + 135, LABEL[tell] + ' AGAIN?', i);
      }
      this.drawStamps(g, b, this.pickAnim);
    }
    if (ph === 'standoff' && !this.demo && !d.feintActive) {
      centerCaption(g, this.hint(), b.x + b.w / 2, b.y + b.h - 110, { size: 34, rot: -0.01 });
    }
    if (d.feintActive) fakeFlash(g, b, d, this.ctx.time);
    if (ph === 'flash') realFlash(g, b, d);
    if (ph === 'ready' && !this.demo) {
      const text = d.match.suddenDeath ? 'SUDDEN DEATH!' : 'CLASH ' + d.clashNo;
      g.save();
      g.globalAlpha = clamp(d.t / 0.25) * clamp((d.dur - d.t) / 0.25);
      sfx(g, text, b.x + b.w / 2, b.y + b.h * 0.42, 170 * (0.9 + 0.1 * easeOut(d.t / 0.3)), { rot: -0.06 });
      g.restore();
    }
  }

  private hint(): string {
    const { match } = this.duel;
    if (match.clashes.length < 2) return 'PICK RIGHT AFTER NOW! FOR A SHARP MOVE. SHARP MOVES FILL SUPER';
    return match.chapter.feints ? 'WAIT FOR THE REAL NOW!' : 'WAIT FOR IT...';
  }

  private drawStamps(g: Ctx, b: Box, anim: Readonly<Pair<number>>): void {
    for (const i of SIDES) {
      const kind = this.picks[i];
      if (kind) stamp(g, b.x + b.w * START_X[i], b.y + 80, i, anim[i], kind, !this.sides[i].cpu);
    }
  }

  // Both fighters rush into the clash.
  private drawRush(g: Ctx, b: Box, s: number, groundY: number): void {
    const d = this.duel;
    if (!d.result) return;
    const spec = specFor({ res: d.result, a: d.locks[0], b: d.locks[1], word: '' });
    const t = d.t / d.dur;
    for (const i of SIDES) {
      const end = spec.f[i];
      const { move } = d.locks[i];
      let pose = this.livePose(i);
      let x = START_X[i];
      if (move) {
        x = lerp(START_X[i], end.x, easeIn(t));
        pose = t < 0.7 ? blend('idle', move, t / 0.7) : blend(move, end.pose, (t - 0.7) / 0.3);
        const color = i ? 'rgba(255,180,200,0.5)' : 'rgba(160,225,255,0.5)';
        const px = b.x + b.w * x;
        // The train's rattle moves the fighters, not the streaks.
        const top = b.y + b.h * 0.93 - s * 0.9;
        streaks(g, px - (i ? -40 : 600), top, 560, s * 0.7, color, 10, 30 + i);
      }
      const color = d.supers[i] ? YELLOW : null;
      drawFighter(g, b, i, { pose, x, dir: i ? -1 : 1, color }, s, groundY, this.ctx.time, false);
    }
    this.drawStamps(g, b, [1, 1]);
  }
}

// Moving air in front of the scenery: wind, passing poles or rain.
function ambient(g: Ctx, b: Box, chapter: number, time: number): void {
  const line = (x0: number, y0: number, x1: number, y1: number): void => {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  g.save();
  g.lineCap = 'round';
  if (chapter === 0) {
    g.strokeStyle = 'rgba(244,236,216,0.22)';
    for (let k = 0; k < 14; k++) {
      const y = b.y + 60 + ((k * 97) % (b.h - 160));
      const x = b.x + ((k * 233 + time * (260 + k * 30)) % (b.w + 400)) - 200;
      g.lineWidth = 2 + (k % 3);
      line(x, y, x + 90 + (k % 4) * 40, y);
    }
  } else if (chapter === 1) {
    g.fillStyle = 'rgba(13,11,16,0.85)';
    for (let k = 0; k < 3; k++) {
      const x = b.x + b.w - ((time * 2600 + k * 700) % (b.w + 300));
      g.fillRect(x, b.y, 34, b.h * 0.93);
      g.fillRect(x - 40, b.y + 70, 114, 14);
    }
    g.strokeStyle = 'rgba(244,236,216,0.3)';
    for (let k = 0; k < 18; k++) {
      const y = b.y + 40 + ((k * 83) % (b.h - 120));
      const x = b.x + b.w - ((k * 211 + time * (1400 + k * 60)) % (b.w + 400));
      g.lineWidth = 2 + (k % 3);
      line(x, y, x + 160 + (k % 4) * 60, y);
    }
  } else {
    g.strokeStyle = 'rgba(200,225,255,0.45)';
    g.lineWidth = 3;
    for (let k = 0; k < 70; k++) {
      const x = b.x + ((k * 137 + time * 300) % (b.w + 200));
      const y = b.y + ((k * 59 + time * 1500) % b.h);
      line(x, y, x - 22, y + 62);
    }
  }
  g.restore();
}
