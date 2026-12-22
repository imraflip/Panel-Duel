// Panel Duel rules, match flow and CPU opponent.
(function (root) {
  'use strict';

  const MOVES = ['strike', 'guard', 'dash'];
  const BEATS = { strike: 'dash', dash: 'guard', guard: 'strike' };   // key beats value
  const COUNTER = { strike: 'guard', dash: 'strike', guard: 'dash' }; // what beats the key
  const NAMES = ['BLUE', 'RED'];
  const METER_MAX = 3;

  const CHAPTERS = [
    { id: 'rooftop', name: 'THE ROOFTOP', clashes: 4, feints: 0, flash: 0.75, rule: 'STRIKE BEATS DASH · DASH BEATS GUARD · GUARD BEATS STRIKE' },
    { id: 'train', name: 'THE TRAIN', clashes: 4, feints: 0.6, flash: 0.65, rule: 'WATCH OUT FOR FAKE  NOW?  FLASHES. PRESS ON ONE AND YOU FLINCH.' },
    { id: 'storm', name: 'THE STORM', clashes: 4, feints: 0.45, flash: 0.5, rule: 'THE FLASH IS SHORTER NOW. ONLY THE FASTEST GET SHARP MOVES.' }
  ];
  const TOTAL = CHAPTERS.reduce((n, c) => n + c.clashes, 0);

  function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // A lock is { move: 'strike'|'guard'|'dash'|null, t: seconds from the NOW! flash (negative = locked early), sharp, flinch }.
  function resolve(a, b) {
    const fa = !a.move, fb = !b.move;
    if (fa && fb) return { winner: null, kind: a.flinch || b.flinch ? 'bothFlinch' : 'bothFroze' };
    if (fa) return { winner: 1, kind: a.flinch ? 'flinch' : 'froze' };
    if (fb) return { winner: 0, kind: b.flinch ? 'flinch' : 'froze' };
    if (a.move === b.move) {
      if (a.move === 'strike') {
        if (a.sharp !== b.sharp) return { winner: a.sharp ? 0 : 1, kind: 'bladeLock', how: 'sharp' };
        if (Math.abs(a.t - b.t) < 1e-6) return { winner: null, kind: 'deadlock' };
        return { winner: a.t < b.t ? 0 : 1, kind: 'bladeLock', how: 'faster' };
      }
      return { winner: null, kind: a.move === 'guard' ? 'staredown' : 'swap' };
    }
    const w = BEATS[a.move] === b.move ? 0 : 1;
    return { winner: w, kind: (w === 0 ? a.move : b.move) + 'Wins' };
  }

  const WORDS = {
    strikeWins: ['KRAK!', 'BAM!', 'THWAK!'], guardWins: ['CLANG!', 'PARRY!', 'KLONK!'], dashWins: ['WHOOSH!', 'ZIP!', 'FWOOSH!'],
    bladeLock: ['SHING!', 'KRANG!'], deadlock: ['CLANK!'], staredown: ['GRRR...'], swap: ['SWISH!'], froze: ['FROZE!'], bothFroze: ['...?!'],
    flinch: ['FLINCH!', 'GOTCHA!'], bothFlinch: ['OOPS!']
  };

  // `n` picks the word variant so a page always re-renders the same.
  function describe(res, a, b, n) {
    const w = res.winner, W = w == null ? '' : NAMES[w], L = w == null ? '' : NAMES[1 - w];
    const list = WORDS[res.kind], word = res.super ? 'SUPER!' : list[(n || 0) % list.length];
    let cap;
    switch (res.kind) {
      case 'strikeWins': cap = 'STRIKE BEATS DASH'; break;
      case 'guardWins': cap = 'GUARD COUNTERS STRIKE'; break;
      case 'dashWins': cap = 'DASH SLIPS PAST GUARD'; break;
      case 'bladeLock': cap = res.how === 'sharp' ? 'BLADE LOCK! SHARP STRIKE WINS' : 'BLADE LOCK! ' + W + ' WAS FASTER'; break;
      case 'deadlock': cap = 'BLADE LOCK. DEAD EVEN. NO POINT'; break;
      case 'staredown': cap = 'STAREDOWN. NO POINT'; break;
      case 'swap': cap = 'THEY SWAP SIDES. NO POINT'; break;
      case 'froze': cap = L + ' FROZE! ' + W + ' SCORES'; break;
      case 'flinch': cap = L + ' FLINCHED AT A FAKE! ' + W + ' SCORES'; break;
      case 'bothFlinch': cap = 'A FAKE FOOLED THEM BOTH. NO POINT'; break;
      default: cap = 'BOTH FROZE. NO POINT';
    }
    if (res.super) cap = 'SUPER WIN! 2 POINTS FOR ' + W;
    return { word, caption: cap };
  }

  class Match {
    constructor(opt = {}) {
      this.chapters = opt.chapters || CHAPTERS;
      this.total = this.chapters.reduce((n, c) => n + c.clashes, 0);
      this.hardCap = opt.hardCap || this.total + 3;
      this.score = [0, 0]; this.meter = [0, 0]; this.clashes = []; this.history = [[], []]; this.streak = [0, 0]; this.bestStreak = [0, 0]; this.supers = [0, 0];
    }
    // Chapter index for clash number n (1-based); sudden death stays in the last chapter.
    chapterOf(n) { let k = 0; for (let i = 0; i < this.chapters.length; i++) { k += this.chapters[i].clashes; if (n <= k) return i; } return this.chapters.length - 1; }
    get chapterIndex() { return this.chapterOf(this.clashes.length + 1); }
    get chapter() { return this.chapters[this.chapterIndex]; }
    // Clash number inside its chapter (1-based) for the next clash.
    get clashInChapter() { const n = this.clashes.length + 1, ci = this.chapterOf(n); let before = 0; for (let i = 0; i < ci; i++) before += this.chapters[i].clashes; return n - before; }
    superReady(side) { return this.meter[side] >= METER_MAX; }
    record(a, b, res) {
      const n = this.clashes.length;
      const r = { ...res };
      if (r.winner != null && this.superReady(r.winner)) r.super = true;
      const d = describe(r, a, b, n);
      const rec = { n: n + 1, chapter: this.chapterOf(n + 1), a: { ...a }, b: { ...b }, res: r, word: d.word, caption: d.caption, meterBefore: this.meter.slice() };
      this.clashes.push(rec);
      this.history[0].push(a.move); this.history[1].push(b.move);
      if (r.winner != null) {
        this.score[r.winner] += r.super ? 2 : 1; this.streak[r.winner]++; this.streak[1 - r.winner] = 0;
        this.bestStreak[r.winner] = Math.max(this.bestStreak[r.winner], this.streak[r.winner]);
      }
      [a, b].forEach((L, i) => {
        if (r.super && r.winner === i) { this.meter[i] = 0; this.supers[i]++; }
        else if (L.sharp && L.move) this.meter[i] = Math.min(METER_MAX, this.meter[i] + 1);
      });
      rec.meterAfter = this.meter.slice();
      return rec;
    }
    get over() {
      const [x, y] = this.score, n = this.clashes.length;
      return (n >= this.total && x !== y) || n >= this.hardCap;
    }
    get winner() { const [x, y] = this.score; return x === y ? null : (x > y ? 0 : 1); }
    get suddenDeath() { return this.clashes.length >= this.total && this.score[0] === this.score[1]; }
    // A tell: the side used the same move on its last two clashes.
    tell(side) { const h = this.history[side], k = h.length; return k >= 2 && h[k - 1] && h[k - 1] === h[k - 2] ? h[k - 1] : null; }
  }

  const STYLES = {
    aggro:   { label: 'AGGRO',   bias: { strike: 0.5, guard: 0.2, dash: 0.3 },  read: 0.42, sharp: 0.45, react: [0.26, 0.42], flinch: 0.3 },
    patient: { label: 'PATIENT', bias: { strike: 0.25, guard: 0.45, dash: 0.3 }, read: 0.5,  sharp: 0.3, react: [0.3, 0.5], flinch: 0.08 },
    copycat: { label: 'COPYCAT', bias: { strike: 0.34, guard: 0.33, dash: 0.33 }, read: 0.35, sharp: 0.38, react: [0.28, 0.46], copy: 0.45, flinch: 0.18 }
  };

  function predict(moves) {
    const k = moves.length;
    if (k >= 2 && moves[k - 1] === moves[k - 2]) return moves[k - 1];
    const c = { strike: 0, guard: 0, dash: 0 };
    moves.slice(-5).forEach((m, i) => { c[m] += 1 + i * 0.25; });
    return MOVES.reduce((p, m) => (c[m] > c[p] ? m : p), moves[k - 1]);
  }

  class Cpu {
    constructor(style, rnd) { this.style = style; this.S = STYLES[style]; this.rnd = rnd; }
    // Plan one clash: which move, and when to lock it on the standoff + flash timeline (seconds).
    plan(match, side, standoffDur, flashDur, feintAt) {
      const S = this.S, r = this.rnd, opp = match.history[1 - side].filter(Boolean);
      let move;
      const k = opp.length, habit = k >= 2 && opp[k - 1] === opp[k - 2];
      if (habit && r() < 0.55) move = COUNTER[opp[k - 1]];
      else if (S.copy && k && r() < S.copy) move = opp[k - 1];
      else if (k >= 2 && r() < S.read) move = COUNTER[predict(opp)];
      else { let x = r(); move = MOVES.find((m) => (x -= S.bias[m]) < 0) || 'guard'; }
      const sharp = r() < S.sharp;
      if (sharp && feintAt != null && r() < S.flinch) return { move, at: feintAt + S.react[0] + r() * 0.1 };
      let at = sharp ? standoffDur + S.react[0] + r() * (S.react[1] - S.react[0]) : 0.35 + r() * Math.max(0.1, standoffDur - 0.5);
      if (feintAt != null && !sharp && at > feintAt - 0.05 && at < feintAt + 0.6) at = Math.max(0.2, feintAt - 0.15);
      return { move, at: Math.min(at, standoffDur + flashDur - 0.04) };
    }
  }

  // (chapter) -> ready -> standoff -> flash -> action -> impact -> reveal -> (chapter | ready | end) -> done
  const T = { grace: 0.35, chapter: 2.8, ready: 1.3, firstReady: 1.3, standoffMin: 1.8, standoffRange: 1.4, flashBothLocked: 0.22, action: 0.34, impact: 0.09, reveal: 2.6, superReveal: 3.4, lastReveal: 2.8, end: 2.6, feint: 0.45 };

  class Duel {
    constructor(opt = {}) {
      this.rnd = opt.rnd || rng(opt.seed || 1);
      this.sides = [0, 1].map((i) => { const s = (opt.sides || [])[i] || {}; return { cpu: s.cpu ? new Cpu(s.cpu, this.rnd) : null }; });
      this.match = new Match(opt.match);
      this.T = { ...T, ...(opt.timing || {}) };
      this.events = []; this.done = false; this.aborted = false; this.frozeRow = [0, 0];
      this.skipChapters = !!opt.skipChapters;
      this.enter(this.skipChapters ? 'ready' : 'chapter');
    }
    emit(type, data) { this.events.push({ type, ...data }); }
    get clashNo() { return this.match.clashes.length + 1; }
    get timeline() { return this.phase === 'standoff' ? this.t : this.phase === 'flash' ? this.standoffDur + this.t : 0; }
    get feintActive() { return this.phase === 'standoff' && this.feintAt != null && this.t >= this.feintAt && this.t < this.feintAt + this.T.feint; }
    enter(p) {
      this.phase = p; this.t = 0;
      if (p === 'chapter') { this.dur = this.T.chapter; this.emit('chapter', { index: this.match.chapterIndex, chapter: this.match.chapter }); }
      if (p === 'ready') { this.locks = [{ move: null, t: 0, sharp: false }, { move: null, t: 0, sharp: false }]; this.dur = this.T.ready; this.emit('ready', { n: this.clashNo }); }
      if (p === 'standoff') {
        const ch = this.match.chapter;
        this.standoffDur = this.T.standoffMin + this.rnd() * this.T.standoffRange; this.dur = this.standoffDur;
        this.flashDur = ch.flash;
        this.feintAt = ch.feints && this.rnd() < ch.feints && this.standoffDur > 1.6 ? 0.7 + this.rnd() * (this.standoffDur - 1.4) : null;
        this.feintShown = false;
        this.plans = this.sides.map((s, i) => (s.cpu ? s.cpu.plan(this.match, i, this.standoffDur, this.flashDur, this.feintAt) : null));
        this.tells = [this.match.tell(0), this.match.tell(1)];
        this.supers = [this.match.superReady(0), this.match.superReady(1)];
        this.emit('standoff', {});
      }
      // after the flash there is a short grace where a pick still counts (late, not sharp)
      if (p === 'flash') { this.dur = (this.locks[0].move || this.locks[0].flinch) && (this.locks[1].move || this.locks[1].flinch) ? this.T.flashBothLocked : this.flashDur + this.T.grace; this.emit('flash', {}); }
      if (p === 'action') { this.dur = this.T.action; this.result = resolve(this.locks[0], this.locks[1]); this.emit('action', { res: this.result }); }
      if (p === 'impact') {
        this.dur = this.T.impact; this.rec = this.match.record(this.locks[0], this.locks[1], this.result); this.result = this.rec.res;
        this.emit('impact', { rec: this.rec }); if (this.result.winner != null) this.emit('point', { side: this.result.winner, super: !!this.result.super });
      }
      if (p === 'reveal') { this.dur = this.match.over ? this.T.lastReveal : this.result.super ? this.T.superReveal : this.T.reveal; }
      if (p === 'end') { this.dur = this.T.end; this.emit('end', { winner: this.match.winner }); }
    }
    // A player picks a move. Only the first pick in a clash counts. Picking during a fake flash is a flinch.
    press(side, move) {
      if (this.done || MOVES.indexOf(move) < 0) return false;
      if (this.phase !== 'standoff' && this.phase !== 'flash') return false;
      const L = this.locks[side];
      if (L.move || L.flinch) return false;
      if (this.phase === 'standoff' && this.feintAt != null && this.t >= this.feintAt && this.t < this.feintAt + this.T.feint + 0.1) {
        L.flinch = true; L.t = this.t - this.standoffDur; this.emit('flinch', { side });
      } else {
        L.move = move; L.sharp = this.phase === 'flash' && this.t <= this.flashDur; L.late = this.phase === 'flash' && !L.sharp; L.t = this.phase === 'flash' ? this.t : this.t - this.standoffDur;
        this.emit('lock', { side, sharp: L.sharp });
      }
      const done = (l) => l.move || l.flinch;
      if (done(this.locks[0]) && done(this.locks[1])) {
        if (this.phase === 'flash') this.enter('action');
        else this.dur = Math.min(this.dur, this.t + 0.45);
      }
      return true;
    }
    update(dt) {
      if (this.done) return;
      this.t += dt;
      if (this.phase === 'standoff' && this.feintAt != null && !this.feintShown && this.t >= this.feintAt) { this.feintShown = true; this.emit('feint', {}); }
      if (this.phase === 'standoff' || this.phase === 'flash') {
        this.plans.forEach((p, i) => { if (p && !this.locks[i].move && !this.locks[i].flinch && this.timeline >= p.at) this.press(i, p.move); });
        if (this.phase === 'action') return;
      }
      if (this.t < this.dur) return;
      switch (this.phase) {
        case 'chapter': this.enter('ready'); break;
        case 'ready': this.enter('standoff'); break;
        case 'standoff': this.enter('flash'); break;
        case 'flash': this.enter('action'); break;
        case 'action': this.enter('impact'); break;
        case 'impact': this.enter('reveal'); break;
        case 'reveal': {
          this.sides.forEach((s, i) => { if (!s.cpu) this.frozeRow[i] = this.locks[i].move || this.locks[i].flinch ? 0 : this.frozeRow[i] + 1; });
          if (this.frozeRow.some((x) => x >= 3)) { this.aborted = true; this.done = true; this.emit('abort', {}); break; }
          if (this.match.over) { this.enter('end'); break; }
          const m = this.match, next = m.clashes.length + 1;
          if (!this.skipChapters && next <= m.total && m.chapterOf(next) !== m.chapterOf(next - 1)) this.enter('chapter'); else this.enter('ready');
          break;
        }
        case 'end': this.done = true; this.emit('done', {}); break;
      }
    }
    drain() { const e = this.events; this.events = []; return e; }
  }

  root.Rules = { MOVES, BEATS, COUNTER, NAMES, STYLES, CHAPTERS, TOTAL, METER_MAX, rng, resolve, describe, Match, Cpu, Duel, predict, TIMING: T };
})(typeof window !== 'undefined' ? window : globalThis);
