import type { Chapter, ClashKind, ClashRecord, ClashResult, Lock, Move, Pair, Side } from './types.ts';

export const NAMES: Readonly<Pair<string>> = ['BLUE', 'RED'];
export const METER_MAX = 3;

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'rooftop',
    name: 'THE ROOFTOP',
    clashes: 4,
    feints: 0,
    flash: 0.75,
    rule: 'STRIKE BEATS DASH. DASH BEATS GUARD. GUARD BEATS STRIKE.',
  },
  {
    id: 'train',
    name: 'THE TRAIN',
    clashes: 4,
    feints: 0.6,
    flash: 0.65,
    rule: 'WATCH OUT FOR FAKE  NOW?  FLASHES. PRESS ON ONE AND YOU FLINCH.',
  },
  {
    id: 'storm',
    name: 'THE STORM',
    clashes: 4,
    feints: 0.45,
    flash: 0.5,
    rule: 'THE FLASH IS SHORTER NOW. ONLY THE FASTEST GET SHARP MOVES.',
  },
];

const WORDS: Readonly<Record<ClashKind, readonly string[]>> = {
  strikeWins: ['KRAK!', 'BAM!', 'THWAK!'],
  guardWins: ['CLANG!', 'PARRY!', 'KLONK!'],
  dashWins: ['WHOOSH!', 'ZIP!', 'FWOOSH!'],
  bladeLock: ['SHING!', 'KRANG!'],
  deadlock: ['CLANK!'],
  staredown: ['GRRR...'],
  swap: ['SWISH!'],
  froze: ['FROZE!'],
  bothFroze: ['...?!'],
  flinch: ['FLINCH!', 'GOTCHA!'],
  bothFlinch: ['OOPS!'],
};

function captionFor(res: ClashResult): string {
  const winner = res.winner === null ? '' : NAMES[res.winner];
  const loser = res.winner === null ? '' : NAMES[1 - res.winner];
  if (res.super) return 'SUPER WIN! 2 POINTS FOR ' + winner;
  switch (res.kind) {
    case 'strikeWins':
      return 'STRIKE BEATS DASH';
    case 'guardWins':
      return 'GUARD COUNTERS STRIKE';
    case 'dashWins':
      return 'DASH SLIPS PAST GUARD';
    case 'bladeLock':
      return res.how === 'sharp' ? 'BLADE LOCK! SHARP STRIKE WINS' : 'BLADE LOCK! ' + winner + ' WAS FASTER';
    case 'deadlock':
      return 'BLADE LOCK. DEAD EVEN. NO POINT';
    case 'staredown':
      return 'STAREDOWN. NO POINT';
    case 'swap':
      return 'THEY SWAP SIDES. NO POINT';
    case 'froze':
      return loser + ' FROZE! ' + winner + ' SCORES';
    case 'flinch':
      return loser + ' FLINCHED AT A FAKE! ' + winner + ' SCORES';
    case 'bothFlinch':
      return 'A FAKE FOOLED THEM BOTH. NO POINT';
    case 'bothFroze':
      return 'BOTH FROZE. NO POINT';
  }
}

// `n` picks the word variant so a page always re-renders the same.
export function describe(res: ClashResult, n = 0): { word: string; caption: string } {
  const list = WORDS[res.kind];
  return { word: res.super ? 'SUPER!' : list[n % list.length], caption: captionFor(res) };
}

export interface MatchOptions {
  chapters?: readonly Chapter[];
  // Most clashes a match can have, sudden death included.
  hardCap?: number;
}

export class Match {
  readonly chapters: readonly Chapter[];
  readonly total: number;
  readonly hardCap: number;
  score: Pair<number> = [0, 0];
  meter: Pair<number> = [0, 0];
  clashes: ClashRecord[] = [];
  history: Pair<(Move | null)[]> = [[], []];
  streak: Pair<number> = [0, 0];
  bestStreak: Pair<number> = [0, 0];
  supers: Pair<number> = [0, 0];

  constructor(opt: MatchOptions = {}) {
    this.chapters = opt.chapters || CHAPTERS;
    this.total = this.chapters.reduce((n, c) => n + c.clashes, 0);
    this.hardCap = opt.hardCap || this.total + 3;
  }

  // Chapter index for clash number n (1-based); sudden death stays in the last chapter.
  chapterOf(n: number): number {
    let k = 0;
    for (let i = 0; i < this.chapters.length; i++) {
      k += this.chapters[i].clashes;
      if (n <= k) return i;
    }
    return this.chapters.length - 1;
  }

  get chapterIndex(): number {
    return this.chapterOf(this.clashes.length + 1);
  }

  get chapter(): Chapter {
    return this.chapters[this.chapterIndex];
  }

  // Clash number inside its chapter (1-based) for the next clash.
  get clashInChapter(): number {
    const n = this.clashes.length + 1;
    const ci = this.chapterOf(n);
    let before = 0;
    for (let i = 0; i < ci; i++) before += this.chapters[i].clashes;
    return n - before;
  }

  superReady(side: Side): boolean {
    return this.meter[side] >= METER_MAX;
  }

  record(a: Lock, b: Lock, result: ClashResult): ClashRecord {
    const n = this.clashes.length;
    const meterBefore: Pair<number> = [...this.meter];
    const res: ClashResult = { ...result };
    const winner = res.winner;
    if (winner !== null && this.superReady(winner)) res.super = true;

    this.history[0].push(a.move);
    this.history[1].push(b.move);
    if (winner !== null) {
      this.score[winner] += res.super ? 2 : 1;
      this.streak[winner]++;
      this.streak[1 - winner] = 0;
      this.bestStreak[winner] = Math.max(this.bestStreak[winner], this.streak[winner]);
    }
    [a, b].forEach((lock, i) => {
      if (res.super && winner === i) {
        this.meter[i] = 0;
        this.supers[i]++;
      } else if (lock.sharp && lock.move) this.meter[i] = Math.min(METER_MAX, this.meter[i] + 1);
    });

    const description = describe(res, n);
    const mixedFreezeFlinch =
      res.kind === 'bothFlinch' && !a.move && !b.move && Boolean(a.flinch) !== Boolean(b.flinch);
    const rec: ClashRecord = {
      n: n + 1,
      chapter: this.chapterOf(n + 1),
      a: { ...a },
      b: { ...b },
      res,
      ...description,
      caption: mixedFreezeFlinch ? 'NOBODY STRUCK. NO POINT' : description.caption,
      meterBefore,
      meterAfter: [...this.meter],
    };
    this.clashes.push(rec);
    return rec;
  }

  get over(): boolean {
    const [x, y] = this.score;
    const n = this.clashes.length;
    return (n >= this.total && x !== y) || n >= this.hardCap;
  }

  get winner(): Side | null {
    const [x, y] = this.score;
    return x === y ? null : x > y ? 0 : 1;
  }

  get suddenDeath(): boolean {
    return this.clashes.length >= this.total && this.score[0] === this.score[1];
  }

  // A tell: the side used the same move on its last two clashes.
  tell(side: Side): Move | null {
    const h = this.history[side];
    const k = h.length;
    return k >= 2 && h[k - 1] === h[k - 2] ? h[k - 1] : null;
  }
}
