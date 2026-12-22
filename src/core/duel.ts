import { Cpu } from './cpu.ts';
import { Match, type MatchOptions } from './match.ts';
import { MOVES, resolve } from './moves.ts';
import { rng, type Rng } from './rng.ts';
import type {
  ClashRecord,
  ClashResult,
  CpuPlan,
  CpuStyle,
  DuelEvent,
  DuelPhase,
  Lock,
  Move,
  Pair,
  Side,
  Timing,
} from './types.ts';

// Seconds. (chapter) -> ready -> standoff -> flash -> action -> impact -> reveal -> (chapter | ready | end) -> done
export const TIMING: Readonly<Timing> = {
  grace: 0.35,
  chapter: 2.8,
  ready: 1.3,
  firstReady: 1.3,
  standoffMin: 1.8,
  standoffRange: 1.4,
  flashBothLocked: 0.22,
  action: 0.34,
  impact: 0.09,
  reveal: 2.6,
  superReveal: 3.4,
  lastReveal: 2.8,
  end: 2.6,
  feint: 0.45,
};

export interface DuelOptions {
  rnd?: Rng;
  // Used when there is no `rnd`.
  seed?: number;
  // A side without a cpu style is a person.
  sides?: { cpu?: CpuStyle | null }[];
  match?: MatchOptions;
  timing?: Partial<Timing>;
  skipChapters?: boolean;
}

const newLock = (): Lock => ({ move: null, t: 0, sharp: false });
const picked = (l: Lock): boolean => !!(l.move || l.flinch);

export class Duel {
  readonly rnd: Rng;
  readonly sides: Pair<{ cpu: Cpu | null }>;
  readonly match: Match;
  readonly T: Timing;
  readonly skipChapters: boolean;
  events: DuelEvent[] = [];
  done = false;
  // The player walked away: three frozen clashes in a row.
  aborted = false;
  frozeRow: Pair<number> = [0, 0];

  phase: DuelPhase = 'chapter';
  // Seconds in this phase, and how long it lasts.
  t = 0;
  dur = 0;

  locks: Pair<Lock> = [newLock(), newLock()];
  standoffDur = 0;
  flashDur = 0;
  // When the fake flash starts in this standoff, if there is one.
  feintAt: number | null = null;
  feintShown = false;
  plans: Pair<CpuPlan | null> = [null, null];
  tells: Pair<Move | null> = [null, null];
  supers: Pair<boolean> = [false, false];
  result: ClashResult | null = null;
  rec: ClashRecord | null = null;

  constructor(opt: DuelOptions = {}) {
    const rnd = opt.rnd || rng(opt.seed || 1);
    const side = (i: Side) => {
      const style = opt.sides?.[i]?.cpu;
      return { cpu: style ? new Cpu(style, rnd) : null };
    };
    this.rnd = rnd;
    this.sides = [side(0), side(1)];
    this.match = new Match(opt.match);
    this.T = { ...TIMING, ...opt.timing };
    this.skipChapters = !!opt.skipChapters;
    this.enter(this.skipChapters ? 'ready' : 'chapter');
  }

  private emit(event: DuelEvent): void {
    this.events.push(event);
  }

  get clashNo(): number {
    return this.match.clashes.length + 1;
  }

  // Seconds since the standoff started, through the flash.
  get timeline(): number {
    return this.phase === 'standoff' ? this.t : this.phase === 'flash' ? this.standoffDur + this.t : 0;
  }

  get feintActive(): boolean {
    return (
      this.phase === 'standoff' &&
      this.feintAt !== null &&
      this.t >= this.feintAt &&
      this.t < this.feintAt + this.T.feint
    );
  }

  private enter(phase: DuelPhase): void {
    this.phase = phase;
    this.t = 0;
    switch (phase) {
      case 'chapter':
        this.dur = this.T.chapter;
        this.emit({ type: 'chapter', index: this.match.chapterIndex, chapter: this.match.chapter });
        break;
      case 'ready':
        this.locks = [newLock(), newLock()];
        this.dur = this.T.ready;
        this.emit({ type: 'ready', n: this.clashNo });
        break;
      case 'standoff':
        this.enterStandoff();
        break;
      case 'flash':
        // After the flash there is a short grace where a pick still counts (late, not sharp).
        this.dur =
          picked(this.locks[0]) && picked(this.locks[1]) ? this.T.flashBothLocked : this.flashDur + this.T.grace;
        this.emit({ type: 'flash' });
        break;
      case 'action':
        this.dur = this.T.action;
        this.result = resolve(this.locks[0], this.locks[1]);
        this.emit({ type: 'action', res: this.result });
        break;
      case 'impact': {
        this.dur = this.T.impact;
        const result = this.result ?? resolve(this.locks[0], this.locks[1]);
        this.rec = this.match.record(this.locks[0], this.locks[1], result);
        this.result = this.rec.res;
        this.emit({ type: 'impact', rec: this.rec });
        if (this.result.winner !== null)
          this.emit({ type: 'point', side: this.result.winner, super: !!this.result.super });
        break;
      }
      case 'reveal':
        this.dur = this.match.over ? this.T.lastReveal : this.result?.super ? this.T.superReveal : this.T.reveal;
        break;
      case 'end':
        this.dur = this.T.end;
        this.emit({ type: 'end', winner: this.match.winner });
        break;
    }
  }

  // The order of the random calls matters: changing it changes every seeded match.
  private enterStandoff(): void {
    const ch = this.match.chapter;
    this.standoffDur = this.T.standoffMin + this.rnd() * this.T.standoffRange;
    this.dur = this.standoffDur;
    this.flashDur = ch.flash;
    this.feintAt =
      ch.feints && this.rnd() < ch.feints && this.standoffDur > 1.6
        ? 0.7 + this.rnd() * (this.standoffDur - 1.4)
        : null;
    this.feintShown = false;
    const plan = (side: Side) =>
      this.sides[side].cpu?.plan(this.match, side, this.standoffDur, this.flashDur, this.feintAt) ?? null;
    this.plans = [plan(0), plan(1)];
    this.tells = [this.match.tell(0), this.match.tell(1)];
    this.supers = [this.match.superReady(0), this.match.superReady(1)];
    this.emit({ type: 'standoff' });
  }

  // A player picks a move. Only the first pick in a clash counts. Picking during a fake flash is a flinch.
  press(side: Side, move: Move): boolean {
    if (this.done || !MOVES.includes(move)) return false;
    if (this.phase !== 'standoff' && this.phase !== 'flash') return false;
    const L = this.locks[side];
    if (picked(L)) return false;
    if (
      this.phase === 'standoff' &&
      this.feintAt !== null &&
      this.t >= this.feintAt &&
      this.t < this.feintAt + this.T.feint + 0.1
    ) {
      L.flinch = true;
      L.t = this.t - this.standoffDur;
      this.emit({ type: 'flinch', side });
    } else {
      L.move = move;
      L.sharp = this.phase === 'flash' && this.t <= this.flashDur;
      L.late = this.phase === 'flash' && !L.sharp;
      L.t = this.phase === 'flash' ? this.t : this.t - this.standoffDur;
      this.emit({ type: 'lock', side, sharp: L.sharp });
    }
    if (picked(this.locks[0]) && picked(this.locks[1])) {
      if (this.phase === 'flash') this.enter('action');
      else this.dur = Math.min(this.dur, this.t + 0.45);
    }
    return true;
  }

  private pressPlanned(side: Side): void {
    const plan = this.plans[side];
    if (plan && !picked(this.locks[side]) && this.timeline >= plan.at) this.press(side, plan.move);
  }

  update(dt: number): void {
    if (this.done) return;
    this.t += dt;
    if (this.phase === 'standoff' && this.feintAt !== null && !this.feintShown && this.t >= this.feintAt) {
      this.feintShown = true;
      this.emit({ type: 'feint' });
    }
    if (this.phase === 'standoff' || this.phase === 'flash') {
      this.pressPlanned(0);
      this.pressPlanned(1);
      // The second pick ends the flash; TypeScript cannot see that press() changed the phase.
      if ((this.phase as DuelPhase) === 'action') return;
    }
    if (this.t < this.dur) return;
    switch (this.phase) {
      case 'chapter':
        this.enter('ready');
        break;
      case 'ready':
        this.enter('standoff');
        break;
      case 'standoff':
        this.enter('flash');
        break;
      case 'flash':
        this.enter('action');
        break;
      case 'action':
        this.enter('impact');
        break;
      case 'impact':
        this.enter('reveal');
        break;
      case 'reveal':
        this.afterReveal();
        break;
      case 'end':
        this.done = true;
        this.emit({ type: 'done' });
        break;
    }
  }

  private afterReveal(): void {
    this.sides.forEach((s, i) => {
      if (!s.cpu) this.frozeRow[i] = picked(this.locks[i]) ? 0 : this.frozeRow[i] + 1;
    });
    if (this.frozeRow.some((x) => x >= 3)) {
      this.aborted = true;
      this.done = true;
      this.emit({ type: 'abort' });
      return;
    }
    if (this.match.over) {
      this.enter('end');
      return;
    }
    const m = this.match;
    const next = m.clashes.length + 1;
    const newChapter = next <= m.total && m.chapterOf(next) !== m.chapterOf(next - 1);
    this.enter(!this.skipChapters && newChapter ? 'chapter' : 'ready');
  }

  // Returns the events since the last call.
  drain(): DuelEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}
