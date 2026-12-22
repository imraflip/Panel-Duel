// Panel Duel screens and drawing. No DOM access; main.js passes in time, input and a canvas factory.
(function (root) {
  'use strict';
  const C = root.Comic, R = root.Rules;
  let W = 1920; const H = 1080, BASE_W = 1920, INK = C.INK, PAPER = C.PAPER;
  const BLUE = '#1fb4ff', RED = '#ff2d55', YEL = '#ffe14d';
  const COL = [BLUE, RED], GLOW = ['#8fe3ff', '#ffb3c3'], ICE = '#bfeeff';
  let Q = [[90, 150], [1840, 120], [1810, 860], [120, 890]];
  let B = { x: 90, y: 120, w: 1750, h: 770 };
  // Wider screens stretch the duel panel and push the side items outward; the height stays 1080.
  function setLayoutWidth(w) { W = w; const dx = W - BASE_W; Q = [[90, 150], [1840 + dx, 120], [1810 + dx, 860], [120, 890]]; B = { x: 90, y: 120, w: 1750 + dx, h: 770 }; }
  const KEYS = [['A', 'S', 'D']];
  const LABEL = { strike: 'STRIKE', guard: 'GUARD', dash: 'DASH' };
  const NAME_MAX = 10;
  const STYLE_HINT = { aggro: 'LOVES TO STRIKE', patient: 'LOVES TO GUARD', copycat: 'COPIES YOUR LAST MOVE' };
  const START_X = [0.24, 0.76];

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const easeIn = (t) => Math.pow(clamp(t), 2);
  const easeBack = (t) => { t = clamp(t); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  function splitBg(g, b, o = {}) {
    if (o.super) return superBg(g, b, o);
    const mid = b.x + b.w * 0.5, sl = b.h * 0.25, e = 4;
    const left = [[b.x - e, b.y - e], [mid + sl, b.y - e], [mid - sl, b.y + b.h + e], [b.x - e, b.y + b.h + e]];
    const right = [[mid + sl, b.y - e], [b.x + b.w + e, b.y - e], [b.x + b.w + e, b.y + b.h + e], [mid - sl, b.y + b.h + e]];
    const fills = o.dark ? ['#06172d', '#2c0611'] : ['#0f3e74', '#6e0f2a'];
    const dots = o.dark ? ['#0d3f73', '#741230'] : COL, step = o.dot || 16;
    [left, right].forEach((p, i) => {
      g.save(); C.poly(g, p); g.fillStyle = fills[i]; g.fill(); g.clip();
      C.halftone(g, b.x, b.y, b.w, b.h, dots[i], { step, fx: 0, fy: 1, max: step * (o.dark ? 0.42 : 0.5) });
      g.restore();
    });
    if (o.chapter != null) scenery(g, b, o.chapter, !!o.dark);
    if (o.lines) C.speedLines(g, b.x + b.w * (o.ix ?? 0.5), b.y + b.h * (o.iy ?? 0.45), b.h * 0.18, Math.hypot(b.w, b.h), o.lines, o.lineColor || 'rgba(255,255,255,0.85)', o.seed || 5);
  }

  // Gold background for a super win.
  function superBg(g, b, o) {
    const cx = b.x + b.w * (o.ix ?? 0.5), cy = b.y + b.h * (o.iy ?? 0.45);
    g.fillStyle = '#ffcf26'; g.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
    const step = o.dot || 16;
    g.save(); g.fillStyle = '#ff7a00';
    for (let y = b.y - step; y < b.y + b.h + step; y += step) for (let x = b.x - step; x < b.x + b.w + step; x += step) {
      const k = Math.min(1, Math.hypot(x - cx, (y - cy) * 1.6) / (b.w * 0.55)), r = step * 0.5 * k;
      if (r > 0.4) { g.beginPath(); g.arc(x + ((y / step) % 2 ? step / 2 : 0), y, r, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
    C.speedLines(g, cx, cy, b.h * 0.16, Math.hypot(b.w, b.h), o.lines ? o.lines + 30 : 120, 'rgba(255,255,255,0.9)', (o.seed || 5) + 1);
  }

  // Chapter scenery: rooftop, train, storm.
  function scenery(g, b, ch, dark) {
    const r = C.rng(31 + ch * 7), ink = (a) => `rgba(13,11,16,${a})`, floor = b.y + b.h * 0.93;
    g.save();
    if (ch === 0) {
      const mx = b.x + b.w * 0.8, my = b.y + b.h * 0.24, mr = b.h * 0.12;
      g.globalAlpha = dark ? 0.35 : 0.9; g.fillStyle = PAPER; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1; g.lineWidth = Math.max(2, b.h * 0.006); g.strokeStyle = INK; g.stroke();
      let x = b.x - 10;
      while (x < b.x + b.w) {
        const w = b.w * (0.05 + r() * 0.07), h = b.h * (0.18 + r() * 0.3), top = floor - h;
        g.fillStyle = ink(dark ? 0.8 : 0.62); g.fillRect(x, top, w - 4, h);
        g.fillStyle = dark ? 'rgba(255,225,77,0.35)' : 'rgba(255,225,77,0.75)';
        for (let wy = top + 12; wy < floor - 16; wy += Math.max(8, b.h * 0.035)) for (let wx = x + 8; wx < x + w - 14; wx += Math.max(8, b.w * 0.012)) if (r() < 0.3) g.fillRect(wx, wy, Math.max(2, b.w * 0.005), Math.max(3, b.h * 0.012));
        x += w;
      }
    } else if (ch === 1) {
      g.fillStyle = ink(dark ? 0.6 : 0.4);
      g.beginPath(); g.moveTo(b.x, floor);
      for (let i = 0; i <= 12; i++) g.lineTo(b.x + (b.w * i) / 12, floor - b.h * (0.16 + 0.1 * Math.sin(i * 1.7 + 1) + r() * 0.05));
      g.lineTo(b.x + b.w, floor); g.closePath(); g.fill();
      g.strokeStyle = dark ? 'rgba(244,236,216,0.18)' : 'rgba(255,255,255,0.55)'; g.lineCap = 'round';
      for (let i = 0; i < 26; i++) { const yy = b.y + b.h * (0.08 + r() * 0.62), xx = b.x + r() * b.w, len = b.w * (0.08 + r() * 0.2); g.lineWidth = 1 + r() * 4; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + len, yy); g.stroke(); }
    } else {
      g.fillStyle = ink(dark ? 0.75 : 0.55);
      for (let i = 0; i < 16; i++) { const cx = b.x + (b.w * i) / 15, cy = b.y + b.h * (0.02 + r() * 0.08), cr = b.h * (0.09 + r() * 0.07); g.beginPath(); g.arc(cx, cy, cr, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = dark ? 'rgba(200,225,255,0.18)' : 'rgba(255,255,255,0.45)'; g.lineWidth = Math.max(1, b.h * 0.003);
      for (let i = 0; i < 70; i++) { const xx = b.x + r() * b.w, yy = b.y + r() * b.h, l = b.h * 0.06; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx - l * 0.35, yy + l); g.stroke(); }
      g.fillStyle = ink(dark ? 0.85 : 0.7);
      g.beginPath(); g.moveTo(b.x, floor - b.h * 0.02);
      for (let i = 0; i <= 10; i++) g.lineTo(b.x + (b.w * i) / 10, floor - b.h * (0.01 + r() * 0.04));
      g.lineTo(b.x + b.w, b.y + b.h + 4); g.lineTo(b.x, b.y + b.h + 4); g.closePath(); g.fill();
    }
    // floor
    g.fillStyle = INK; g.fillRect(b.x - 4, floor + b.h * 0.005, b.w + 8, b.h * 0.08);
    if (ch === 1) { g.fillStyle = dark ? '#3a3645' : '#6b6578'; for (let x = b.x + 20; x < b.x + b.w; x += b.w * 0.06) { g.beginPath(); g.arc(x, floor + b.h * 0.03, Math.max(2, b.h * 0.007), 0, Math.PI * 2); g.fill(); } }
    g.restore();
  }

  function shadow(g, x, gy, s) { g.fillStyle = 'rgba(13,11,16,0.55)'; g.beginPath(); g.ellipse(x, gy + 6, s * 0.28, s * 0.035, 0, 0, Math.PI * 2); g.fill(); }

  function iceBlock(g, x, gy, s, t) {
    g.save(); g.globalAlpha = 0.42; g.fillStyle = '#c9f2ff';
    const x0 = x - s * 0.3, y0 = gy - s * 1.04, w = s * 0.6, h = s * 1.06;
    g.beginPath(); g.moveTo(x0 + 10, y0); g.lineTo(x0 + w, y0 + 14); g.lineTo(x0 + w - 8, y0 + h); g.lineTo(x0, y0 + h - 10); g.closePath(); g.fill();
    g.globalAlpha = 1; g.lineWidth = Math.max(2, s * 0.012); g.strokeStyle = '#eafcff'; g.stroke();
    g.lineWidth = Math.max(2, s * 0.01);
    for (let i = 0; i < 3; i++) { const yy = y0 + h * (0.15 + i * 0.12); g.beginPath(); g.moveTo(x0 + w * 0.12, yy + 30); g.lineTo(x0 + w * 0.32, yy); g.stroke(); }
    g.restore();
  }

  function sharpTag(g, x, y, s) {
    const r = s * 0.09;
    C.burst(g, x, y, r * 0.75, r * 1.15, 9, YEL, INK, 21, Math.max(2, s * 0.008));
    g.save(); g.translate(x, y); g.rotate(-0.12); g.font = `${Math.round(r * 0.62)}px Bangers, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = INK; g.fillText('SHARP!', 0, 2); g.restore();
  }

  // One fighter inside a scene box. f = { pose, x (0..1 of box), dir, icy, sharp }
  function drawFighter(g, b, side, f, s, gy, t, opt = {}) {
    const x = b.x + b.w * f.x;
    shadow(g, x, gy, s);
    C.fighter(g, x, gy, s, f.pose, { color: f.icy ? ICE : f.color || COL[side], glow: f.icy ? '#ffffff' : f.color ? '#fff6b0' : GLOW[side], dir: f.dir, t: t + side * 1.7 });
    if (f.icy) iceBlock(g, x, gy, s, t);
    if (f.sharp && opt.tags !== false) sharpTag(g, x - f.dir * s * 0.3, gy - s * 0.78, s);
  }

  // Panel layout for a clash. Built with the winner on the left, mirrored when Red wins.
  function specFor(rec) {
    const r = rec.res, k = r.kind, w = r.winner, mv = [rec.a.move, rec.b.move], sh = [rec.a.sharp, rec.b.sharp];
    let f, ix = 0.5;
    if (w != null) {
      let Wf, Lf;
      const wm = mv[w];
      if (k === 'strikeWins') { Wf = { pose: 'strike', x: 0.3 }; Lf = { pose: 'hit', x: 0.7 }; }
      else if (k === 'guardWins') { Wf = { pose: 'guard', x: 0.34 }; Lf = { pose: 'hit', x: 0.68 }; }
      else if (k === 'dashWins') { Wf = { pose: 'dash', x: 0.79 }; Lf = { pose: 'hit', x: 0.43 }; ix = 0.6; }
      else if (k === 'bladeLock') { Wf = { pose: 'strike', x: 0.34 }; Lf = { pose: 'hit', x: 0.66 }; }
      else if (k === 'flinch' && wm === 'dash') { Wf = { pose: 'dash', x: 0.78 }; Lf = { pose: 'hit', x: 0.42 }; ix = 0.6; }
      else if (k === 'flinch') { Wf = { pose: wm, x: 0.32 }; Lf = { pose: 'hit', x: 0.68 }; }
      else if (wm === 'dash') { Wf = { pose: 'dash', x: 0.78 }; Lf = { pose: 'idle', x: 0.42, icy: true }; ix = 0.6; }
      else { Wf = { pose: wm, x: 0.32 }; Lf = { pose: 'idle', x: 0.68, icy: true }; }
      Wf.dir = 1; Lf.dir = -1; Wf.sharp = sh[w]; Lf.sharp = sh[1 - w] && !Lf.icy;
      const mir = (o) => ({ ...o, x: 1 - o.x, dir: -o.dir });
      f = w === 0 ? [Wf, Lf] : [mir(Lf), mir(Wf)];
      if (w === 1) ix = 1 - ix;
    } else if (k === 'staredown') f = [{ pose: 'guard', x: 0.3, dir: 1 }, { pose: 'guard', x: 0.7, dir: -1 }];
    else if (k === 'swap') f = [{ pose: 'dash', x: 0.75, dir: 1 }, { pose: 'dash', x: 0.25, dir: -1 }];
    else if (k === 'bothFlinch') f = [{ pose: 'hit', x: 0.3, dir: 1 }, { pose: 'hit', x: 0.7, dir: -1 }];
    else if (k === 'deadlock') f = [{ pose: 'strike', x: 0.37, dir: 1, sharp: sh[0] }, { pose: 'strike', x: 0.63, dir: -1, sharp: sh[1] }];
    else f = [{ pose: 'idle', x: 0.3, dir: 1, icy: true }, { pose: 'idle', x: 0.7, dir: -1, icy: true }];
    if (k === 'staredown' || k === 'swap') { f[0].sharp = sh[0]; f[1].sharp = sh[1]; }
    const icyWord = k === 'froze' || k === 'bothFroze';
    const greyWord = k === 'flinch' || k === 'bothFlinch';
    return { f, ix, iy: 0.45, burst: k !== 'staredown' && k !== 'bothFroze', word: rec.word, chapter: rec.chapter, super: !!r.super,
      top: icyWord || greyWord ? '#ffffff' : undefined, bottom: icyWord ? '#6fd3ff' : greyWord ? '#b4a8e6' : undefined };
  }

  function scene(g, b, spec, o = {}) {
    splitBg(g, b, { dot: o.dot, lines: o.lines ?? 90, ix: spec.ix, iy: spec.iy, seed: o.seed, chapter: spec.chapter, super: spec.super });
    const cx = b.x + b.w * spec.ix, cy = b.y + b.h * spec.iy;
    if (spec.burst) C.burst(g, cx, cy, b.h * (o.br1 || 0.12), b.h * (o.br2 || 0.3), 14, '#fff7c2', INK, o.seed || 9, Math.max(3, b.h * 0.012));
    const s = b.h * (o.scale || 0.78), gy = b.y + b.h * 0.93;
    const order = spec.f[0].pose === 'hit' || spec.f[0].icy ? [0, 1] : [1, 0];
    order.forEach((i) => drawFighter(g, b, i, spec.f[i], s, gy, 0.3, { tags: o.tags }));
    if (o.word) C.sfx(g, spec.word, b.x + b.w * (o.wx ?? spec.ix), b.y + b.h * (o.wy ?? 0.19), (o.wsize || b.h * 0.25) * (spec.super ? 1.15 : 1), { rot: -0.1, top: spec.super ? '#ffffff' : spec.top, bottom: spec.super ? '#ff2d55' : spec.bottom });
  }

  function pickPanels(clashes) {
    if (clashes.length <= 5) return clashes.slice();
    const mid = clashes.slice(1, -1).map((c, i) => ({ c, i, score: (c.res.winner != null ? 2 : 0) + (c.a.sharp || c.b.sharp ? 2 : 0) + (c.res.kind === 'bladeLock' ? 2 : 0) + (c.res.kind === 'froze' ? 1 : 0) }));
    const best = mid.sort((p, q) => q.score - p.score || p.i - q.i).slice(0, 3).sort((p, q) => p.i - q.i).map((p) => p.c);
    return [clashes[0], ...best, clashes[clashes.length - 1]];
  }

  function pageLayout(n, seed) {
    const rows = n >= 5 ? [[2, 0.31], [2, 0.29], [1, 0.4]] : n === 4 ? [[2, 0.36], [1, 0.27], [1, 0.37]] : n === 3 ? [[2, 0.44], [1, 0.56]] : n === 2 ? [[1, 0.45], [1, 0.55]] : [[1, 1]];
    const top = 232, bottom = 1302, gut = 22, x0 = 40, x1 = 1040, r = C.rng(seed || 7), avail = bottom - top - gut * (rows.length - 1);
    const out = []; let y = top; let prevBot = rows.map(() => 0);
    rows.forEach(([k, fr], ri) => {
      const h = avail * fr, last = ri === rows.length - 1, j = () => (r() - 0.5) * 16;
      const yTop = [ri ? y + j() * 0.5 : y, ri ? y + j() * 0.5 : y], yBot = [last ? y + h : y + h + j() * 0.5, last ? y + h : y + h + j() * 0.5];
      const split = x0 + (x1 - x0) * (0.42 + r() * 0.16), sa = split + j(), sb = split + j();
      if (k === 1) out.push([[x0, yTop[0]], [x1, yTop[1]], [x1, yBot[1]], [x0, yBot[0]]]);
      else {
        out.push([[x0, yTop[0]], [sa - gut / 2, lerp(yTop[0], yTop[1], 0.45)], [sb - gut / 2, lerp(yBot[0], yBot[1], 0.45)], [x0, yBot[0]]]);
        out.push([[sa + gut / 2, lerp(yTop[0], yTop[1], 0.55)], [x1, yTop[1]], [x1, yBot[1]], [sb + gut / 2, lerp(yBot[0], yBot[1], 0.55)]]);
      }
      y += h + gut;
    });
    return out;
  }

  function sideName(m, i) { const s = m.sides[i]; return s.cpu ? 'CPU · ' + R.STYLES[s.cpu].label : (m.sides[1 - i].cpu ? (m.name || 'PLAYER') : 'P' + (i + 1)); }

  // Today's board: player wins first, then the biggest margin, then sharp moves, then who got there first.
  function rankList(matches) {
    const won = (m) => (m.winner === 0 ? 1 : 0);
    return matches.filter((m) => m.humans === 1 && !m.sides[0].cpu)
      .slice().sort((a, b) => won(b) - won(a) || (b.score[0] - b.score[1]) - (a.score[0] - a.score[1]) || (b.sharp || 0) - (a.sharp || 0) || a.issue - b.issue);
  }

  function renderPage(g, m) {
    const PW = 1080, PH = 1440;
    g.fillStyle = PAPER; g.fillRect(0, 0, PW, PH);
    C.halftone(g, 0, 0, PW, PH, 'rgba(13,11,16,0.06)', { step: 10, max: 2.2, fx: 0, fy: 1 });
    g.fillStyle = INK; g.fillRect(40, 36, PW - 80, 170);
    g.save(); g.translate(70, 128); g.rotate(-0.04); g.font = '128px Bangers, Impact, sans-serif';
    g.lineWidth = 14; g.strokeStyle = INK; g.strokeText('PANEL DUEL', 0, 0);
    const grd = g.createLinearGradient(0, -80, 0, 20); grd.addColorStop(0, '#fff36b'); grd.addColorStop(1, '#ff9a1f'); g.fillStyle = grd; g.fillText('PANEL DUEL', 0, 0); g.restore();
    g.font = '34px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.fillText('ISSUE #' + m.issue + ' · PLAYER vs CPU', PW - 70, 104);
    g.fillText(m.dateLabel || 'BOOTH EDITION', PW - 70, 158); g.textAlign = 'left';
    const picks = pickPanels(m.clashes), quads = pageLayout(picks.length, m.issue);
    picks.forEach((rec, i) => {
      const last = i === picks.length - 1;
      C.panel(g, quads[i], (gg, b) => {
        scene(gg, b, specFor(rec), { word: true, dot: last ? 14 : 10, lines: last ? 100 : 60, br1: 0.08, br2: 0.2, seed: rec.n * 13 + 1, wy: 0.2, wsize: b.h * (last ? 0.24 : 0.22) });
        C.caption(gg, 'CLASH ' + rec.n + ' · ' + rec.caption, b.x + 18, b.y + b.h - (last ? 70 : 54), { size: last ? 28 : 22, bg: PAPER, rot: 0.01 });
        if (last) {
          const txt = m.winner == null ? "IT'S A DRAW!" : (m.sides[m.winner].cpu ? 'CPU' : m.name && m.name !== '???' ? m.name : 'PLAYER') + ' WINS ' + Math.max(...m.score) + '-' + Math.min(...m.score) + '!';
          gg.save(); gg.font = '50px Bangers, Impact, sans-serif'; const tw = gg.measureText(txt).width + 36; gg.restore();
          C.caption(gg, txt, b.x + b.w - tw - 30, b.y + b.h - 96, { size: 50, bg: m.winner == null ? YEL : COL[m.winner], rot: -0.03 });
        }
      }, { border: 8 });
    });
    g.fillStyle = INK; g.font = '30px Bangers, Impact, sans-serif'; g.textBaseline = 'alphabetic';
    g.fillText('BLUE: ' + sideName(m, 0) + '   ·   RED: ' + sideName(m, 1), 50, 1360);
    g.textAlign = 'right'; g.fillText('SHARP MOVES ' + m.sharp + '  ·  BEST STREAK ' + m.bestStreak, PW - 50, 1360);
    g.font = '24px Bangers, Impact, sans-serif'; g.fillStyle = 'rgba(13,11,16,0.6)';
    g.fillText('FIND THIS PAGE ON THE BOOTH WALL', PW - 50, 1404); g.textAlign = 'left';
  }

  class Game {
    constructor(env) {
      this.env = env; this.rnd = R.rng(env.seed || 1234); this.time = 0; this.muted = false;
      this.data = this.load(); this.cache = {}; this.pageCache = new Map(); this.buttons = [];
      this.fx = { shake: 0, flash: 0, zoom: 0 };
      this.wallOnly = !!env.wallOnly;
      this.go(this.wallOnly ? 'wall' : 'attract');
    }
    load() {
      let d = null; try { d = this.env.store && this.env.store.load(); } catch (e) { d = null; }
      if (!d || !Array.isArray(d.matches)) d = { issue: 0, matches: [] };
      return d;
    }
    reload() { this.data = this.load(); }
    save(m) {
      this.data.issue = m.issue; this.data.matches.push(m);
      if (this.data.matches.length > 60) this.data.matches = this.data.matches.slice(-60);
      try { this.env.store && this.env.store.save(this.data); } catch (e) { /* storage full or blocked: keep playing */ }
    }
    today() { const d = this.env.dayKey ? this.env.dayKey() : ''; return this.data.matches.filter((m) => !d || m.day === d); }
    sound(name, opt) { if (!this.muted && this.env.sound && ((this.state === 'match' && !this.demo) || this.state === 'join' || this.state === 'page' || opt && opt.always)) this.env.sound(name, opt || {}); }
    toggleMute() { this.muted = !this.muted; }
    canvas(w, h) { return this.env.makeCanvas(w, h); }

    go(state, arg) {
      this.state = state; this.st = 0;
      if (state === 'attract') {
        const styles = Object.keys(R.STYLES), a = styles[Math.floor(this.rnd() * 3)], b = styles[Math.floor(this.rnd() * 3)];
        this.startDuel([{ cpu: a }, { cpu: b }], true);
      }
      if (state === 'join') { const styles = Object.keys(R.STYLES); this.cpuStyle = styles[Math.floor(this.rnd() * 3)]; this.joinTimer = 5; this.sound('join', { side: 0 }); }
      if (state === 'page') { this.pageT = 0; }
      if (state === 'name') { this.nameEntry = { text: '', idle: 0 }; }
    }
    startDuel(sides, demo) {
      this.duel = new R.Duel({ rnd: this.rnd, sides, skipChapters: !!demo });
      this.demo = !!demo; this.reveals = []; this.thumbs = []; this.flight = null; this.lockAnim = [0, 0]; this.lockedAt = [null, null]; this.flinched = [false, false]; this.lockKind = [null, null]; this.meterPop = [-9, -9];
      this.fx = { shake: 0, flash: 0, zoom: 0 }; this.beat = 0;
      this.sidesInfo = sides;
    }
    beginMatch() {
      this.startDuel([{}, { cpu: this.cpuStyle }], false); this.state = 'match'; this.st = 0;
    }

    // One player: Blue against the CPU. Any of the move keys, pads or Blue's tiles play Blue.
    input(side, move) {
      if (this.state === 'attract') { this.go('join'); return; }
      if (this.state === 'match') { this.duel.press(0, move); return; }
      if (this.state === 'name') { if (move === 'guard') this.confirmName(); return; }
      if (this.state === 'page' && this.pageT > 2.5) this.go('join');
    }
    key(code, key) {
      if (this.state === 'wall' && this.viewer != null) {
        const n = this.wallList().length;
        if (code === 'ArrowRight') { this.turnPage(1); return true; }
        if (code === 'ArrowLeft') { this.turnPage(-1); return true; }
        if (code === 'Escape' || code === 'Backspace') { this.closeViewer(); return true; }
        return true;
      }
      if (this.state === 'name') {
        if (code === 'Escape') { this.confirmName(true); return true; }
        if (/^(Meta|OS|F\d+|Fn)/.test(code)) return false;
        this.nameKey(code, key); return true;
      }
      if (code === 'KeyM') { this.toggleMute(); return true; }
      if (code === 'KeyP' && !this.wallOnly && this.state !== 'match') { this.viewer = null; this.go(this.state === 'wall' ? 'attract' : 'wall'); return true; }
      if (code === 'Escape' && !this.wallOnly) { this.go('attract'); return true; }
      const map = { KeyA: [0, 'strike'], KeyS: [0, 'guard'], KeyD: [0, 'dash'] };
      if (map[code]) { this.input(map[code][0], map[code][1]); return true; }
      if (/^(Meta|OS|F\d+|Fn)/.test(code) || code === 'KeyF') return false;
      if (this.state === 'attract' || (this.state === 'page' && this.pageT > 2.5)) { this.input(0, 'guard'); return true; }
      return false;
    }
    tap(x, y) {
      for (const b of this.buttons) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.act(); return true; }
      if (this.state === 'attract') { this.input(0, 'guard'); return true; }
      if (this.state === 'page' && this.pageT > 2.5) { this.go('attract'); return true; }
      return false;
    }
    // The logical width follows the window, from 16:9 up to about 2.4:1.
    setWidth(w) { w = Math.round(clamp(w, BASE_W, 2600)); if (w === W) return; setLayoutWidth(w); this.cache = {}; }
    wantsText() { return this.state === 'name'; }
    hover(x, y) { return this.buttons.some((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || this.state === 'attract'; }

    update(dt) {
      dt = Math.min(dt, 0.05); this.time += dt; this.st += dt;
      this.fx.shake *= Math.pow(0.0015, dt); this.fx.flash = Math.max(0, this.fx.flash - dt * 6);
      if (this.state === 'join') {
        this.joinTimer -= dt; if (this.joinTimer <= 0) this.beginMatch();
      }
      if (this.state === 'attract' || this.state === 'match') this.updateDuel(dt);
      if (this.state === 'page') { this.pageT += dt; if (this.pageT > 16) this.go('attract'); }
      if (this.state === 'name') { this.nameEntry.idle += dt; if (this.nameEntry.idle > 20) this.confirmName(); }
      this.updateBook(dt);
    }
    updateDuel(dt) {
      const d = this.duel; d.update(dt);
      for (let i = 0; i < 2; i++) if (this.lockedAt[i] != null) this.lockAnim[i] = Math.min(1, this.lockAnim[i] + dt * 5);
      if (this.flight) { this.flight.t += dt; if (this.flight.t >= 0.5) { this.thumbs.push(this.flight.rec); this.flight = null; } }
      if (d.phase === 'standoff') { this.beat -= dt; if (this.beat <= 0) { this.beat = Math.max(0.32, 0.62 - d.t * 0.12); this.sound('beat'); } }
      for (const e of d.drain()) this.onEvent(e);
      if (this.demo && d.phase === 'end') d.done = true;
      if (d.done) {
        if (this.demo) { this.startDuel([{ cpu: d.sides[0].cpu.style }, { cpu: d.sides[1].cpu.style === 'aggro' ? 'patient' : 'aggro' }], true); return; }
        if (d.aborted) { this.go('attract'); return; }
        this.finishMatch();
      }
    }
    onEvent(e) {
      const d = this.duel;
      if (e.type === 'ready') { this.lockAnim = [0, 0]; this.lockedAt = [null, null]; this.flinched = [false, false]; this.lockKind = [null, null]; if (this.lastRec) { this.flight = { rec: this.lastRec, t: 0 }; this.lastRec = null; } }
      if (e.type === 'standoff') this.beat = 0;
      if (e.type === 'chapter') { this.sound('chapter'); if (this.lastRec) { this.flight = { rec: this.lastRec, t: 0 }; this.lastRec = null; } }
      if (e.type === 'lock') { const L = d.locks[e.side]; this.lockKind[e.side] = L.sharp ? 'sharp' : L.late ? 'late' : 'early'; this.lockedAt[e.side] = this.time; this.flinched[e.side] = false; this.sound('lock', { side: e.side, sharp: e.sharp }); }
      if (e.type === 'flinch') { this.lockKind[e.side] = 'flinch'; this.lockedAt[e.side] = this.time; this.flinched[e.side] = true; this.fx.shake = Math.max(this.fx.shake, 8); this.sound('flinch', { side: e.side }); }
      if (e.type === 'feint') { this.sound('feint'); }
      if (e.type === 'flash') { this.fx.flash = 1; this.sound('flash'); }
      if (e.type === 'action') { const k = e.res.kind; this.sound(k === 'swap' || k === 'dashWins' ? 'whoosh' : 'rush'); }
      if (e.type === 'impact') {
        const rec = e.rec, k = rec.res.kind;
        this.reveals.push(this.makeReveal(rec)); this.lastRec = rec;
        for (let i = 0; i < 2; i++) if (rec.meterAfter[i] > rec.meterBefore[i]) this.meterPop[i] = this.time;
        this.fx.shake = k === 'staredown' || k === 'bothFroze' ? 6 : rec.res.super ? 44 : 26; this.fx.zoom = 1;
        if (rec.res.super) { this.sound('super'); this.fx.flash = 0.8; }
        this.sound(k === 'flinch' || k === 'bothFlinch' ? 'hit' : k === 'froze' || k === 'bothFroze' ? 'freeze' : k === 'guardWins' || k === 'deadlock' ? 'clang' : k === 'bladeLock' ? 'shing' : k === 'staredown' ? 'growl' : k === 'swap' || k === 'dashWins' ? 'slash' : 'hit');
      }
      if (e.type === 'point') this.sound('point', { side: e.side });
      if (e.type === 'end') this.sound('win', { side: e.winner });
    }
    makeReveal(rec) {
      const c = this.canvas(B.w, B.h), g = c.getContext('2d');
      scene(g, { x: 0, y: 0, w: B.w, h: B.h }, specFor(rec), { word: false, seed: rec.n * 7 + 3 });
      const t = this.canvas(150, 120), tg = t.getContext('2d');
      scene(tg, { x: 0, y: 0, w: 150, h: 120 }, specFor(rec), { word: true, dot: 6, lines: 30, tags: false, wsize: 30, wy: 0.24, seed: rec.n });
      rec._img = c; rec._thumb = t;
      return rec;
    }
    finishMatch() {
      const d = this.duel, m = d.match, clean = (c) => ({ n: c.n, a: c.a, b: c.b, res: c.res, word: c.word, caption: c.caption });
      const rec = {
        issue: (this.data.issue || 0) + 1, day: this.env.dayKey ? this.env.dayKey() : '', dateLabel: this.env.dateLabel ? this.env.dateLabel() : 'BOOTH EDITION',
        sides: this.sidesInfo.map((s) => ({ cpu: s.cpu || null })), score: m.score.slice(), winner: m.winner,
        clashes: m.clashes.map(clean), sharp: m.clashes.reduce((n, c) => n + (c.a.sharp && !this.sidesInfo[0].cpu ? 1 : 0) + (c.b.sharp && !this.sidesInfo[1].cpu ? 1 : 0), 0),
        bestStreak: m.bestStreak[0], humans: this.sidesInfo.filter((s) => !s.cpu).length
      };
      this.page = rec; this.go('name');
    }
    // A name for today's board, typed on the keyboard (letters, digits and spaces, up to 10).
    nameKey(code, key) {
      const n = this.nameEntry;
      if (code === 'Enter' || code === 'NumpadEnter') { this.confirmName(); return; }
      if (code === 'Backspace') { n.text = n.text.slice(0, -1); n.idle = 0; return; }
      if (typeof key === 'string' && key.length === 1 && /[a-z0-9 ]/i.test(key)) {
        if (n.text.length < NAME_MAX && !(key === ' ' && (!n.text || n.text.endsWith(' ')))) n.text += key.toUpperCase();
        n.idle = 0;
      }
    }
    confirmName(leave) {
      if (this.state !== 'name') return;
      const rec = this.page, n = this.nameEntry;
      rec.name = n.text.trim() || '???';
      this.save(rec); this.sound('page', { always: true });
      if (leave) this.go('attract'); else this.go('page');
    }
    pageImage(m, scale) {
      const key = m.issue + ':' + (m.name || '') + ':' + scale;
      if (!this.pageCache.has(key)) {
        const c = this.canvas(Math.round(1080 * scale), Math.round(1440 * scale)), g = c.getContext('2d');
        g.scale(scale, scale); renderPage(g, m); this.pageCache.set(key, c);
        if (this.pageCache.size > 40) this.pageCache.delete(this.pageCache.keys().next().value);
      }
      return this.pageCache.get(key);
    }

    draw(g) {
      this.buttons = [];
      g.save();
      if (!this.env.staticBackdrop) { g.fillStyle = INK; g.fillRect(0, 0, W, H); g.drawImage(this.backdrop(), 0, 0); }
      if (this.state === 'attract' || this.state === 'match') this.drawDuel(g);
      else {
        // These screens keep a 1920-wide layout, centred on wider screens.
        const off = (W - BASE_W) / 2, wide = W, n0 = this.buttons.length;
        W = BASE_W; g.save(); g.translate(off, 0);
        if (this.state === 'join') this.drawJoin(g);
        else if (this.state === 'page') this.drawPage(g);
        else if (this.state === 'name') this.drawName(g);
        else if (this.state === 'wall') this.drawWall(g);
        g.restore(); W = wide;
        for (let i = n0; i < this.buttons.length; i++) this.buttons[i] = Object.assign({}, this.buttons[i], { x: this.buttons[i].x + off });
      }
      g.restore();
    }
    backdrop() {
      if (!this.cache.backdrop) { const c = this.canvas(W, H), g = c.getContext('2d'); g.fillStyle = INK; g.fillRect(0, 0, W, H); C.halftone(g, 0, 0, W, H, '#1b1a24', { step: 18, fx: 0, fy: 1, max: 7 }); this.cache.backdrop = c; }
      return this.cache.backdrop;
    }
    standoffBg(ch) {
      const key = 'standoff' + ch;
      if (!this.cache[key]) { const c = this.canvas(B.w, B.h), g = c.getContext('2d'); splitBg(g, { x: 0, y: 0, w: B.w, h: B.h }, { dark: true, chapter: ch }); this.cache[key] = c; }
      return this.cache[key];
    }
    flashBg(ch) {
      const key = 'flash' + ch;
      if (!this.cache[key]) { const c = this.canvas(B.w, B.h), g = c.getContext('2d'); splitBg(g, { x: 0, y: 0, w: B.w, h: B.h }, { lines: 110, iy: 0.42, seed: 77, chapter: ch }); this.cache[key] = c; }
      return this.cache[key];
    }

    drawDuel(g) {
      const d = this.duel, ph = d.phase, demo = this.demo;
      const sh = this.fx.shake, zoom = 1 + 0.06 * (ph === 'reveal' ? 1 - easeOut(d.t / 0.6) : ph === 'impact' ? 1 : 0);
      g.save();
      g.translate(W / 2 + (this.rnd() - 0.5) * sh, H * 0.47 + (this.rnd() - 0.5) * sh); g.scale(zoom, zoom); g.translate(-W / 2, -H * 0.47);
      g.save(); C.poly(g, Q); g.fillStyle = PAPER; g.fill(); g.clip();
      if (ph === 'impact' || ph === 'reveal' || ph === 'end') this.drawReveal(g, d);
      else this.drawLive(g, d);
      g.restore();
      C.poly(g, Q); g.lineWidth = 12; g.strokeStyle = INK; g.lineJoin = 'miter'; g.stroke();
      const lastRec = this.reveals[this.reveals.length - 1];
      if ((ph === 'reveal' || ph === 'impact') && lastRec && lastRec.res.super) { C.poly(g, Q); g.lineWidth = 16 + 6 * Math.sin(this.time * 18); g.strokeStyle = YEL; g.stroke(); }
      g.restore();
      this.drawHud(g, d);
      if (this.flight) this.drawFlight(g);
      if (ph === 'end') this.drawEnd(g, d);
      if (this.fx.flash > 0) { g.save(); g.globalAlpha = this.fx.flash * this.fx.flash * 0.7; g.fillStyle = '#fffbe0'; g.fillRect(0, 0, W, H); g.restore(); }
      if (demo) this.drawAttract(g);
    }
    livePose(d, i) {
      const tell = d.tells && d.tells[i], breath = Math.sin(this.time * 2.6 + i * 1.3);
      let p = C.blend('idle', 'idle', 0);
      p.crouch += breath * 0.025; p.uArmF += breath * 0.04; p.lean += breath * 0.015;
      if (tell && (d.phase === 'standoff' || d.phase === 'flash')) p = C.blend(p, tell, 0.28);
      if (this.flinched[i] && (d.phase === 'standoff' || d.phase === 'flash')) p = C.blend(p, 'hit', 0.45);
      else if (d.phase === 'flash') { p.crouch += 0.06; p.lean += 0.05; }
      return p;
    }
    ambient(g, ch) {
      g.save(); g.lineCap = 'round';
      if (ch === 0) {
        g.strokeStyle = 'rgba(244,236,216,0.22)';
        for (let k = 0; k < 14; k++) { const yy = B.y + 60 + ((k * 97) % (B.h - 160)), xx = B.x + ((k * 233 + this.time * (260 + k * 30)) % (B.w + 400)) - 200; g.lineWidth = 2 + (k % 3); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + 90 + (k % 4) * 40, yy); g.stroke(); }
      } else if (ch === 1) {
        g.fillStyle = 'rgba(13,11,16,0.85)';
        for (let k = 0; k < 3; k++) { const xx = B.x + B.w - ((this.time * 2600 + k * 700) % (B.w + 300)); g.fillRect(xx, B.y, 34, B.h * 0.93); g.fillRect(xx - 40, B.y + 70, 114, 14); }
        g.strokeStyle = 'rgba(244,236,216,0.3)';
        for (let k = 0; k < 18; k++) { const yy = B.y + 40 + ((k * 83) % (B.h - 120)), xx = B.x + B.w - ((k * 211 + this.time * (1400 + k * 60)) % (B.w + 400)); g.lineWidth = 2 + (k % 3); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + 160 + (k % 4) * 60, yy); g.stroke(); }
      } else {
        g.strokeStyle = 'rgba(200,225,255,0.45)'; g.lineWidth = 3;
        for (let k = 0; k < 70; k++) { const xx = B.x + ((k * 137 + this.time * 300) % (B.w + 200)), yy = B.y + ((k * 59 + this.time * 1500) % B.h); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx - 22, yy + 62); g.stroke(); }
      }
      g.restore();
    }
    centerCaption(g, text, cx, y, opt = {}) {
      g.save(); g.font = `${opt.size || 30}px Bangers, Impact, sans-serif`; const w = g.measureText(text).width + 36; g.restore();
      return C.caption(g, text, cx - w / 2, y, opt);
    }
    drawChapterCard(g, d) {
      const t = d.t, idx = d.match.chapterIndex, ch = d.match.chapter, a = easeOut(t / 0.4), out = clamp((d.dur - t) / 0.3);
      const cx = B.x + B.w / 2, cy = B.y + B.h * 0.42 + lerp(-500, 0, a);
      g.save(); g.globalAlpha = out; g.translate(cx, cy); g.rotate(-0.03);
      g.fillStyle = INK; g.fillRect(-560 + 12, -170 + 12, 1120, 330); g.fillStyle = '#17151f'; g.fillRect(-560, -170, 1120, 330);
      g.lineWidth = 10; g.strokeStyle = YEL; g.strokeRect(-560, -170, 1120, 330);
      C.sfx(g, 'CHAPTER ' + (idx + 1), 0, -78, 130, { rot: -0.03 });
      this.centerCaption(g, ch.name, 0, 0, { size: 60, rot: 0.01 });
      this.centerCaption(g, ch.rule, 0, 100, { size: 30, bg: PAPER, rot: -0.01 });
      g.restore();
    }
    drawLive(g, d) {
      const ph = d.phase, b = B, s = B.h * 0.74, gy = B.y + B.h * 0.93, ch = d.match.chapterIndex;
      const bob = ch === 1 ? Math.sin(this.time * 24) * 2.5 : 0;
      if (ph === 'flash') g.drawImage(this.flashBg(ch), B.x, B.y); else g.drawImage(this.standoffBg(ch), B.x, B.y);
      if (ph !== 'flash') this.ambient(g, ch);
      if (ph === 'action') {
        const spec = specFor({ res: d.result, a: d.locks[0], b: d.locks[1], word: '' }), t = d.t / d.dur;
        for (let i = 0; i < 2; i++) {
          const f = spec.f[i], mv = d.locks[i].move, frozen = !mv;
          const x = frozen ? START_X[i] : lerp(START_X[i], f.x, easeIn(t));
          const pose = frozen ? this.livePose(d, i) : t < 0.7 ? C.blend('idle', mv, t / 0.7) : C.blend(mv, f.pose === 'hit' ? 'hit' : f.pose, (t - 0.7) / 0.3);
          if (!frozen) { const px = B.x + B.w * x; C.streaks(g, px - (i ? -40 : 600), gy - s * 0.9, 560, s * 0.7, i ? 'rgba(255,180,200,0.5)' : 'rgba(160,225,255,0.5)', 10, 30 + i); }
          drawFighter(g, b, i, { pose, x, dir: i ? -1 : 1, color: d.supers && d.supers[i] ? YEL : null }, s, gy + bob, this.time, { tags: false });
        }
        for (let i = 0; i < 2; i++) if (this.lockedAt[i] != null) this.stamp(g, B.x + B.w * START_X[i], B.y + 80, i, 1, this.lockKind[i], !this.sidesInfo[i].cpu);
        return;
      }
      const supers = [0, 1].map((i) => d.match.superReady(i));
      for (let i = 0; i < 2; i++) drawFighter(g, b, i, { pose: this.livePose(d, i), x: START_X[i], dir: i ? -1 : 1, color: supers[i] ? YEL : null }, s, gy + bob, this.time);
      if (ph === 'chapter') { this.drawChapterCard(g, d); return; }
      // tells
      if ((ph === 'standoff' || ph === 'flash') && d.tells) for (let i = 0; i < 2; i++) if (d.tells[i]) this.bubble(g, B.x + B.w * START_X[i] + (i ? -1 : 1) * 250, B.y + 135, LABEL[d.tells[i]] + ' AGAIN?', i);
      for (let i = 0; i < 2; i++) if (this.lockedAt[i] != null && (ph === 'standoff' || ph === 'flash')) this.stamp(g, B.x + B.w * START_X[i], B.y + 80, i, this.lockAnim[i], this.lockKind[i], !this.sidesInfo[i].cpu);
      if (ph === 'standoff' && !this.demo && !d.feintActive) {
        const first = d.match.clashes.length < 2;
        const txt = first ? 'PICK RIGHT AFTER NOW! FOR A SHARP MOVE. SHARP MOVES FILL SUPER' : d.match.chapter.feints ? 'WAIT FOR THE REAL NOW!' : 'WAIT FOR IT...';
        this.centerCaption(g, txt, B.x + B.w / 2, B.y + B.h - 110, { size: 34, rot: -0.01 });
      }
      if (d.feintActive) {
        const cx = B.x + B.w / 2, cy = B.y + B.h * 0.42, k = (d.t - d.feintAt) / d.T.feint, pop = easeBack(k / 0.25) * (1 - 0.1 * k);
        g.save(); g.translate(cx, cy); g.scale(pop, pop); g.rotate(Math.sin(this.time * 30) * 0.03); g.translate(-cx, -cy);
        C.burst(g, cx, cy, 110, 230, 16, '#e7e2f4', INK, 31, 9);
        C.sfx(g, 'NOW?', cx, cy - 6, 190, { rot: -0.08, top: '#ffffff', bottom: '#9d8fd0' });
        g.restore();
      }
      if (ph === 'flash') {
        const cx = B.x + B.w / 2, cy = B.y + B.h * 0.42, pop = easeBack(d.t / 0.12), late = d.t > d.flashDur;
        g.save(); g.translate(cx, cy); g.scale(pop, pop); g.translate(-cx, -cy);
        C.burst(g, cx, cy, 120, 250, 16, late ? '#d9d4cc' : '#fff7c2', INK, 31, 9);
        C.sfx(g, late ? 'LATE!' : 'NOW!', cx, cy - 6, late ? 170 : 200, { rot: -0.08, top: late ? '#ffffff' : undefined, bottom: late ? '#8a8494' : undefined });
        g.restore();
        if (d.dur > 0.3) { const left = clamp(1 - d.t / d.flashDur); g.fillStyle = INK; g.fillRect(cx - 210, cy + 170, 420, 26); g.fillStyle = YEL; g.fillRect(cx - 204, cy + 176, 408 * left, 14); }
      }
      if (ph === 'ready' && !this.demo) {
        const t = d.t, a = clamp(t / 0.25) * clamp((d.dur - t) / 0.25);
        const txt = d.match.suddenDeath ? 'SUDDEN DEATH!' : 'CLASH ' + d.clashNo;
        g.save(); g.globalAlpha = a; C.sfx(g, txt, B.x + B.w / 2, B.y + B.h * 0.42, 170 * (0.9 + 0.1 * easeOut(t / 0.3)), { rot: -0.06 }); g.restore();
      }
    }
    drawReveal(g, d) {
      const rec = this.reveals[this.reveals.length - 1]; if (!rec) return;
      g.drawImage(rec._img, B.x, B.y);
      if (d.phase === 'impact') { g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(B.x, B.y, B.w, B.h); g.restore(); return; }
      const t = d.phase === 'reveal' ? d.t : 9, spec = specFor(rec), sup = spec.super;
      const ws = t < 0.18 ? lerp(sup ? 3 : 2.2, 0.92, t / 0.18) : lerp(0.92, 1, easeOut((t - 0.18) / 0.2));
      const wx = B.x + B.w * spec.ix, wy = B.y + B.h * (sup ? 0.21 : 0.19);
      g.save(); g.translate(wx, wy); g.scale(ws, ws); g.translate(-wx, -wy);
      C.sfx(g, rec.word, wx, wy, B.h * (sup ? 0.32 : 0.25), { rot: -0.1, top: sup ? '#ffffff' : spec.top, bottom: sup ? '#ff2d55' : spec.bottom }); g.restore();
      if (sup && t > 0.35) {
        const k = easeBack((t - 0.35) / 0.25), x2 = wx + (spec.ix > 0.6 ? -1 : 1) * 420, y2 = wy - 10;
        g.save(); g.translate(x2, y2); g.scale(k, k); C.burst(g, 0, 0, 70, 115, 12, YEL, INK, 8, 7);
        g.font = '96px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText('x2', 0, 6); g.restore();
      }
      const ct = easeOut((t - 0.3) / 0.3);
      if (ct > 0) C.caption(g, rec.caption, lerp(B.x - 900, B.x + 70, ct), sup ? B.y + B.h - 130 : B.y + 60, { size: 40 });
    }
    drawEnd(g, d) {
      const t = d.t, m = d.match, w = m.winner, a = easeOut(t / 0.3);
      g.save(); g.globalAlpha = 0.55 * a; g.fillStyle = INK; g.fillRect(0, 0, W, H); g.restore();
      g.save(); g.translate(W / 2, H * 0.47); g.rotate(-0.05);
      const bw = lerp(0, W + 200, easeOut(t / 0.25));
      g.fillStyle = INK; g.fillRect(-bw / 2 + 10, -150, bw, 320); g.fillStyle = w == null ? YEL : COL[w]; g.fillRect(-bw / 2, -160, bw, 320);
      g.restore();
      const txt = w == null ? "IT'S A DRAW!" : this.demo ? R.NAMES[w] + ' WINS!' : w === 0 ? 'YOU WIN!' : 'CPU WINS!';
      if (t > 0.15) {
        const sc = t < 0.35 ? lerp(1.8, 1, easeOut((t - 0.15) / 0.2)) : 1;
        g.save(); g.translate(W / 2, H * 0.44); g.scale(sc, sc); C.sfx(g, txt, 0, 0, 230, { rot: -0.05 }); g.restore();
        g.save(); g.translate(W / 2, H * 0.575); g.rotate(-0.05); g.font = '60px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = INK; g.fillText(this.demo ? 'BLUE ' + m.score[0] + ' - ' + m.score[1] + ' RED' : 'YOU ' + m.score[0] + ' - ' + m.score[1] + ' CPU   ·   YOUR COMIC PAGE IS COMING...', 0, 0); g.restore();
      }
    }
    bubble(g, x, y, text, side) {
      g.save(); g.font = '34px Bangers, Impact, sans-serif'; const w = g.measureText(text).width + 56, h = 74;
      g.lineWidth = 5; g.strokeStyle = INK; g.fillStyle = PAPER;
      g.beginPath(); g.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      const dir = side ? 1 : -1;
      [[0.55, 18], [0.75, 11]].forEach(([k, r], j) => { g.beginPath(); g.arc(x + dir * w * 0.22 * (j + 1), y + h * k + 10 + j * 18, r, 0, Math.PI * 2); g.fill(); g.stroke(); });
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 2);
      g.restore();
    }
    // The stamp over a fighter who picked. Players see whether their pick was sharp, early or late.
    stamp(g, x, y, side, k, kind, human) {
      const look = { sharp: ['SHARP!', YEL], early: ['LOCKED!', COL[side]], late: ['LATE!', '#bdb7c4'], flinch: ['FLINCHED!', '#b4a8e6'] }[kind] || ['LOCKED!', COL[side]];
      const sc = lerp(2, 1, easeOut(k));
      g.save(); g.globalAlpha = clamp(k * 2); g.translate(x, y); g.rotate(side ? 0.12 : -0.12); g.scale(sc, sc);
      if (kind === 'sharp') C.burst(g, 0, -6, 120, 170, 14, '#fff7c2', INK, 13, 6);
      g.font = '64px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(look[0]).width + 50;
      g.fillStyle = INK; g.fillRect(-w / 2 + 8, -48, w, 100); g.fillStyle = look[1]; g.fillRect(-w / 2, -56, w, 100);
      g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(-w / 2, -56, w, 100);
      g.fillStyle = INK; g.fillText(look[0], 0, -4);
      const note = human && { sharp: '+1 SUPER', early: 'TOO EARLY FOR SHARP', late: 'TOO LATE FOR SHARP' }[kind];
      if (note) { g.font = '30px Bangers, Impact, sans-serif'; const nw = g.measureText(note).width + 28; g.fillStyle = PAPER; g.fillRect(-nw / 2, 52, nw, 42); g.lineWidth = 4; g.strokeRect(-nw / 2, 52, nw, 42); g.fillStyle = INK; g.fillText(note, 0, 74); }
      g.restore();
    }
    plate(g, x, name, col, score, meter, right, pulse, ready) {
      g.save(); g.translate(x, 30); g.rotate(right ? 0.02 : -0.02);
      g.fillStyle = INK; g.fillRect(8, 8, 560, 74); g.fillStyle = col; g.fillRect(0, 0, 560, 74);
      g.lineWidth = 5; g.strokeStyle = INK; g.strokeRect(0, 0, 560, 74);
      g.font = '46px Bangers, Impact, sans-serif'; g.fillStyle = INK; g.textBaseline = 'middle'; g.textAlign = right ? 'right' : 'left';
      g.fillText(name, right ? 540 : 20, 41);
      // super meter
      const mx = right ? 120 : 330, glow = ready ? 0.5 + 0.5 * Math.sin(this.time * 10) : 0;
      for (let i = 0; i < R.METER_MAX; i++) {
        const px = mx + i * 38, on = i < meter;
        g.beginPath(); g.moveTo(px + 9, 10); g.lineTo(px + 31, 10); g.lineTo(px + 22, 46); g.lineTo(px, 46); g.closePath();
        g.fillStyle = on ? (ready ? `rgb(255,${200 + 55 * glow},${60 + 120 * glow})` : YEL) : 'rgba(13,11,16,.35)'; g.fill(); g.lineWidth = 4; g.stroke();
      }
      g.font = '20px Bangers, Impact, sans-serif'; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SUPER', mx + 54, 61); g.textAlign = right ? 'right' : 'left';
      // score badge
      const bx = right ? 52 : 508, big = 1 + 0.35 * pulse;
      g.save(); g.translate(bx, 37); g.scale(big, big);
      g.beginPath(); g.arc(0, 0, 44, 0, Math.PI * 2); g.fillStyle = PAPER; g.fill(); g.lineWidth = 6; g.stroke();
      g.font = '62px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.fillStyle = INK; g.fillText(String(score), 1, 4); g.restore();
      g.restore();
      if (ready) {
        g.save(); g.translate(right ? x + 300 : x + 10, 128); g.rotate(-0.04); g.scale(1 + 0.05 * glow, 1 + 0.05 * glow);
        C.caption(g, 'SUPER READY! NEXT WIN = 2', 0, 0, { size: 26, bg: YEL }); g.restore();
      }
    }
    drawHud(g, d) {
      const m = d.match, demo = this.demo;
      const names = this.sidesInfo.map((s) => (s.cpu ? 'CPU · ' + R.STYLES[s.cpu].label : 'YOU'));
      const pulse = d.phase === 'reveal' && d.result && d.result.winner != null ? Math.max(0, 1 - Math.abs(d.t - 0.6) / 0.3) : 0;
      const showRec = d.phase === 'reveal' || d.phase === 'impact' || d.phase === 'end';
      if (!demo) {
        this.plate(g, 70, names[0], BLUE, m.score[0], m.meter[0], false, d.result && d.result.winner === 0 && showRec ? pulse : 0, m.superReady(0));
        this.plate(g, W - 630, names[1], RED, m.score[1], m.meter[1], true, d.result && d.result.winner === 1 && showRec ? pulse : 0, m.superReady(1));
        for (let i = 0; i < 2; i++) {
          const k = (this.time - this.meterPop[i]) / 1.3; if (k < 0 || k > 1) continue;
          const px = i ? W - 630 + 120 + 57 : 70 + 330 + 57, py = 130 - 40 * easeOut(k);
          g.save(); g.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4; g.translate(px, py); g.scale(1 + 0.3 * (1 - easeOut(k * 3)), 1 + 0.3 * (1 - easeOut(k * 3)));
          C.sfx(g, '+1 SUPER', 0, 0, 44, { rot: -0.06 }); g.restore();
        }
        const shown = Math.min(m.clashes.length + (showRec ? 0 : 1), m.hardCap);
        const title = m.clashes.length >= m.total && !showRec ? 'SUDDEN DEATH' : 'CLASH ' + Math.max(1, shown) + ' / ' + m.total;
        const ci = showRec && m.clashes.length ? m.clashes[m.clashes.length - 1].chapter : m.chapterIndex;
        g.save(); g.translate(W / 2, 54); g.rotate(-0.03); g.font = '60px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 10; g.strokeStyle = INK; g.strokeText(title, 0, 0); g.fillStyle = YEL; g.fillText(title, 0, 0);
        g.font = '30px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.fillText('CHAPTER ' + (ci + 1) + ' · ' + m.chapters[ci].name, 0, 50); g.restore();
      }
      if (demo) return;
      // Bottom bar: page so far (left), your three moves (centre), cheat sheet (right).
      const flashOpen = d.phase === 'flash', picked = d.locks && d.locks[0] && d.locks[0].move, waiting = d.phase === 'standoff' || d.phase === 'flash';
      g.save(); g.font = '28px Bangers, Impact, sans-serif'; g.textBaseline = 'alphabetic'; g.fillStyle = PAPER; g.textAlign = 'center';
      g.fillText(picked && waiting ? 'LOCKED IN. WAIT FOR THE CLASH' : flashOpen ? 'PICK NOW!' : 'YOUR MOVES', W / 2, 912);
      g.textAlign = 'left'; g.fillText('YOUR PAGE SO FAR', 110, 912); g.restore();
      R.MOVES.forEach((mv, i) => {
        const tw = 240, th = 130, bx = (W - 3 * tw - 2 * 26) / 2 + i * (tw + 26), y = 926;
        const want = flashOpen && !picked, mine = picked === mv && waiting, dim = picked && waiting && !mine;
        const bump = want ? Math.abs(Math.sin(this.time * 14)) * 8 : 0;
        g.save(); g.translate(0, -bump);
        g.fillStyle = INK; g.fillRect(bx + 7, y + 7, tw, th);
        g.fillStyle = mine ? YEL : PAPER; g.fillRect(bx, y, tw, th); g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(bx, y, tw, th);
        g.fillStyle = BLUE; g.fillRect(bx, y, 74, th); g.strokeRect(bx, y, 74, th);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
        g.font = '66px Bangers, Impact, sans-serif'; g.fillText(KEYS[0][i], bx + 37, y + th / 2 + 4);
        g.font = '46px Bangers, Impact, sans-serif'; g.fillText(LABEL[mv], bx + 157, y + th / 2 + 4);
        if (dim) { g.fillStyle = 'rgba(13,11,16,0.5)'; g.fillRect(bx, y, tw, th); }
        g.restore();
        this.buttons.push({ x: bx, y, w: tw, h: th, act: () => this.input(0, mv) });
      });
      // cheat sheet
      g.save(); g.translate(W - 110 - 400, 926); g.rotate(0.012);
      g.fillStyle = INK; g.fillRect(7, 7, 400, 130); g.fillStyle = PAPER; g.fillRect(0, 0, 400, 130); g.lineWidth = 5; g.strokeStyle = INK; g.strokeRect(0, 0, 400, 130);
      g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '30px Bangers, Impact, sans-serif';
      g.fillText('STRIKE BEATS DASH', 22, 28); g.fillText('DASH BEATS GUARD', 22, 64); g.fillText('GUARD BEATS STRIKE', 22, 100);
      g.textAlign = 'right'; g.fillStyle = RED; g.font = '26px Bangers, Impact, sans-serif'; g.fillText('PICK', 380, 46); g.fillText('AFTER', 380, 74); g.fillText('NOW!', 380, 102);
      g.restore();
      const shown = this.thumbs.slice(-3);
      shown.forEach((rec, i) => this.thumbAt(g, rec, this.slot(i)));
      if (!this.thumbs.length) { g.save(); g.setLineDash([10, 8]); g.lineWidth = 4; g.strokeStyle = 'rgba(244,236,216,0.35)'; for (let i = 0; i < 3; i++) { const sl = this.slot(i); g.strokeRect(sl.x, sl.y, sl.w, sl.h); } g.restore(); }
      const extra = this.thumbs.length - shown.length;
      if (extra > 0) { g.font = '34px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('+' + extra, 110 + 3 * 116 + 6, 990); }
    }
    slot(i) { return { x: 110 + i * 116, y: 932, w: 104, h: 120 }; }
    thumbAt(g, rec, s, rot = 0) {
      g.save(); g.translate(s.x + s.w / 2, s.y + s.h / 2); g.rotate(rot - 0.02);
      g.fillStyle = INK; g.fillRect(-s.w / 2 + 5, -s.h / 2 + 5, s.w, s.h);
      g.drawImage(rec._thumb, 0, 0, 150, 120, -s.w / 2, -s.h / 2, s.w, s.h);
      g.lineWidth = 4; g.strokeStyle = INK; g.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
      g.restore();
    }
    drawFlight(g) {
      const f = this.flight, k = easeOut(f.t / 0.5), n = Math.min(this.thumbs.length, 2);
      const from = { x: B.x, y: B.y, w: B.w, h: B.h }, to = this.slot(this.thumbs.length >= 3 ? 2 : n);
      const r = { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), w: lerp(from.w, to.w, k), h: lerp(from.h, to.h, k) };
      g.save(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.rotate(lerp(0, -0.25, Math.sin(k * Math.PI)));
      g.fillStyle = INK; g.fillRect(-r.w / 2 + 8, -r.h / 2 + 8, r.w, r.h);
      g.drawImage(k < 0.6 ? f.rec._img : f.rec._thumb, -r.w / 2, -r.h / 2, r.w, r.h);
      g.lineWidth = lerp(12, 4, k); g.strokeStyle = INK; g.strokeRect(-r.w / 2, -r.h / 2, r.w, r.h); g.restore();
    }
    chip(g, x, y, text, act, silent) {
      g.save(); g.font = '30px Bangers, Impact, sans-serif'; const w = g.measureText(text).width + 34, h = 46;
      g.fillStyle = INK; g.fillRect(x + 5, y + 5, w, h); g.fillStyle = PAPER; g.fillRect(x, y, w, h); g.lineWidth = 4; g.strokeStyle = INK; g.strokeRect(x, y, w, h);
      g.fillStyle = INK; g.textBaseline = 'middle'; g.fillText(text, x + 17, y + h / 2 + 2); g.restore();
      this.buttons.push({ x, y, w, h, act });
      return w;
    }
    logo(g, x, y, size, rot = -0.04) {
      g.save(); g.translate(x, y); g.rotate(rot); g.font = `${size}px Bangers, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = INK; g.fillText('PANEL DUEL', size * 0.06, size * 0.07);
      g.lineWidth = size * 0.14; g.strokeStyle = INK; g.lineJoin = 'round'; g.strokeText('PANEL DUEL', 0, 0);
      g.lineWidth = size * 0.05; g.strokeStyle = '#ffffff'; g.strokeText('PANEL DUEL', 0, 0);
      const grd = g.createLinearGradient(0, -size / 2, 0, size / 2); grd.addColorStop(0, '#fff36b'); grd.addColorStop(1, '#ff9a1f'); g.fillStyle = grd; g.fillText('PANEL DUEL', 0, 0);
      g.restore();
    }
    drawAttract(g) {
      this.logo(g, W / 2, 66, 104);
      this.chip(g, 70, 40, this.muted ? 'SOUND: OFF (M)' : 'SOUND: ON (M)', () => this.toggleMute(), true);
      const today = this.today().length;
      g.save(); g.font = '30px Bangers, Impact, sans-serif'; const tw = g.measureText('WALL OF PAGES (P)').width + 34; g.restore();
      this.chip(g, W - 70 - tw, 40, 'WALL OF PAGES (P)', () => { this.viewer = null; this.go('wall'); });
      if (today) { g.font = '30px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText(today + (today === 1 ? ' DUEL TODAY' : ' DUELS TODAY'), W - 74, 128); g.textAlign = 'left'; }
      const blink = 0.75 + 0.25 * Math.sin(this.time * 5);
      g.save(); g.translate(W / 2, 985); g.rotate(-0.015); g.scale(0.97 + 0.03 * blink, 0.97 + 0.03 * blink);
      g.fillStyle = INK; g.fillRect(-372, -62, 760, 132); g.fillStyle = YEL; g.fillRect(-380, -70, 760, 132); g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(-380, -70, 760, 132);
      g.fillStyle = INK; g.font = '66px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRESS ANY KEY TO PLAY', 0, -20);
      g.font = '32px Bangers, Impact, sans-serif'; g.fillText('YOU VS THE CPU · 3 KEYS · ABOUT 2 MINUTES', 0, 34); g.restore();
    }

    rulesPanel(kind) {
      const key = 'rule-' + kind;
      if (!this.cache[key]) {
        const c = this.canvas(480, 300), g = c.getContext('2d');
        const pairs = { strikeWins: ['strike', 'dash'], dashWins: ['dash', 'guard'], guardWins: ['guard', 'strike'] }[kind];
        const a = { move: pairs[0], t: 0.3, sharp: false }, b = { move: pairs[1], t: 0.3, sharp: false };
        const rec = { n: 1, a, b, res: R.resolve(a, b), word: R.describe(R.resolve(a, b), a, b, 0).word };
        scene(g, { x: 0, y: 0, w: 480, h: 300 }, specFor(rec), { word: true, dot: 9, lines: 50, wsize: 64, wy: 0.2, seed: 4 });
        this.cache[key] = c;
      }
      return this.cache[key];
    }
    drawJoin(g) {
      this.logo(g, W / 2, 92, 130);
      const order = ['strikeWins', 'dashWins', 'guardWins'], caps = ['STRIKE BEATS DASH', 'DASH BEATS GUARD', 'GUARD BEATS STRIKE'];
      order.forEach((k, i) => {
        const x = 330 + i * 430, y = 200, rot = [-0.02, 0.015, -0.01][i];
        g.save(); g.translate(x + 200, y + 125); g.rotate(rot);
        g.fillStyle = INK; g.fillRect(-200 + 8, -125 + 8, 400, 250);
        g.drawImage(this.rulesPanel(k), -200, -125, 400, 250); g.lineWidth = 7; g.strokeStyle = INK; g.strokeRect(-200, -125, 400, 250);
        g.restore();
        C.caption(g, caps[i], x + 20, y + 262, { size: 34, rot: -rot });
      });
      this.centerCaption(g, 'WAIT FOR NOW! AND PICK IN THE FLASH FOR A SHARP MOVE. PICK NOTHING AND YOU FREEZE.', W / 2, 560, { size: 32, bg: PAPER });
      this.centerCaption(g, '3 SHARP MOVES FILL YOUR SUPER METER. WITH A FULL METER, YOUR NEXT WIN SCORES 2.', W / 2, 620, { size: 32, bg: PAPER, rot: 0.01 });
      this.centerCaption(g, '3 CHAPTERS · 12 CLASHES · MOST POINTS WINS', W / 2, 680, { size: 32, rot: -0.01 });
      const left = Math.max(1, Math.ceil(this.joinTimer));
      for (let side = 0; side < 2; side++) {
        const x = side ? W - 110 - 820 : 110, y = 760, w = 820, h = 270;
        g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(side ? 0.012 : -0.012);
        g.fillStyle = INK; g.fillRect(-w / 2 + 10, -h / 2 + 10, w, h);
        g.fillStyle = COL[side]; g.fillRect(-w / 2, -h / 2, w, h); g.lineWidth = 7; g.strokeStyle = INK; g.strokeRect(-w / 2, -h / 2, w, h);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
        const tx = side ? -120 : 120;
        g.font = '76px Bangers, Impact, sans-serif'; g.fillText(side ? 'CPU · ' + R.STYLES[this.cpuStyle].label : 'YOU ARE BLUE', tx, -45);
        g.font = '42px Bangers, Impact, sans-serif'; g.fillText(side ? STYLE_HINT[this.cpuStyle] : 'YOUR KEYS: A · S · D', tx, 45);
        g.restore();
        C.fighter(g, side ? x + w - 120 : x + 120, y + h - 24, 210, C.blend('idle', 'strike', 0.15 + 0.1 * Math.sin(this.time * 3 + side)), { color: PAPER, glow: GLOW[side], dir: side ? -1 : 1, t: this.time });
      }
      // countdown badge between the cards
      const k = this.joinTimer % 1, pop = 1 + 0.25 * Math.max(0, k - 0.75) * 4;
      g.save(); g.translate(W / 2, 895); g.scale(pop, pop); C.burst(g, 0, 0, 95, 140, 14, YEL, INK, 3, 7);
      g.font = '110px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText(String(left), 0, 6); g.restore();
      this.centerCaption(g, 'STARTING IN', W / 2, 735, { size: 30, rot: -0.02 });
    }

    rankOf(rec, name) {
      const list = rankList(this.today().filter((m) => m.issue !== rec.issue).concat([Object.assign({}, rec, { name })]));
      return list.findIndex((m) => m.issue === rec.issue) + 1;
    }
    drawName(g) {
      const rec = this.page, n = this.nameEntry, w = rec.winner;
      C.sfx(g, w == null ? "IT'S A DRAW!" : w === 0 ? 'YOU WIN!' : 'CPU WINS!', W / 2, 170, 150, { rot: -0.04 });
      this.centerCaption(g, 'YOU ' + rec.score[0] + ' - ' + rec.score[1] + ' CPU · SHARP MOVES: ' + rec.sharp, W / 2, 300, { size: 44 });
      this.centerCaption(g, "TYPE YOUR NAME FOR TODAY'S BOARD", W / 2, 400, { size: 48, bg: PAPER, rot: 0.01 });
      // the name box
      const bw = 980, bh = 190, bx = W / 2 - bw / 2, by = 500;
      g.save(); g.translate(W / 2, by + bh / 2); g.rotate(-0.012);
      g.fillStyle = INK; g.fillRect(-bw / 2 + 12, -bh / 2 + 12, bw, bh);
      g.fillStyle = PAPER; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(-bw / 2, -bh / 2, bw, bh);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = 130; g.font = size + 'px Bangers, Impact, sans-serif';
      const tw = n.text ? g.measureText(n.text).width : 0;
      if (tw > bw - 120) { size = Math.floor(size * (bw - 120) / tw); g.font = size + 'px Bangers, Impact, sans-serif'; }
      if (n.text) { g.fillStyle = INK; g.fillText(n.text, 0, 10); }
      else { g.fillStyle = 'rgba(13,11,16,0.28)'; g.fillText('YOUR NAME', 0, 10); }
      const cw = n.text ? g.measureText(n.text).width : 0;
      if (Math.floor(this.time * 2.2) % 2 === 0) { g.fillStyle = RED; g.fillRect((n.text ? cw / 2 : -g.measureText('YOUR NAME').width / 2) + 8, -size * 0.38, 9, size * 0.8); }
      g.restore();
      g.font = '30px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      g.fillText(n.text.length + ' / ' + NAME_MAX, bx + bw, by + bh + 50); g.textAlign = 'left';
      this.chip(g, W / 2 - 110, by + bh + 40, 'SAVE (ENTER)', () => this.confirmName());
      const rank = this.rankOf(rec, n.text.trim() || '???');
      if (rank) this.centerCaption(g, 'YOUR RANK TODAY: #' + rank, W / 2, 880, { size: 50, rot: -0.02 });
      g.font = '32px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillText('TYPE YOUR NAME, UP TO 10 LETTERS. PRESS ENTER TO SAVE.', W / 2, 1008);
      // time left before it saves by itself
      const left = clamp(1 - n.idle / 20);
      g.fillStyle = 'rgba(244,236,216,0.2)'; g.fillRect(W / 2 - 300, 1030, 600, 12); g.fillStyle = YEL; g.fillRect(W / 2 - 300, 1030, 600 * left, 12);
      g.textAlign = 'left';
    }
    drawPage(g) {
      const t = this.pageT, img = this.pageImage(this.page, 0.68), pw = img.width, ph = img.height;
      const drop = easeBack(t / 0.6), x = W - 150 - pw, y = (H - ph) / 2;
      g.save(); g.translate(x + pw / 2, y + ph / 2 - (1 - clamp(drop)) * 300); g.rotate(lerp(0.2, 0.025, clamp(drop))); g.scale(lerp(1.3, 1, clamp(drop)), lerp(1.3, 1, clamp(drop)));
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(-pw / 2 + 16, -ph / 2 + 16, pw, ph);
      g.drawImage(img, -pw / 2, -ph / 2); g.restore();
      const m = this.page, w = m.winner;
      g.textBaseline = 'alphabetic';
      C.sfx(g, w == null ? "IT'S A DRAW!" : w === 0 ? 'YOU WIN!' : 'CPU WINS!', 560, 250, 150, { rot: -0.06 });
      C.caption(g, 'YOU ' + m.score[0] + ' - ' + m.score[1] + ' CPU · ISSUE #' + m.issue, 170, 360, { size: 50 });
      const rk = rankList(this.today()).findIndex((r) => r.issue === m.issue) + 1;
      C.caption(g, (m.name && m.name !== '???' ? m.name + ' · ' : '') + (rk ? 'RANK #' + rk + ' TODAY' : 'ON TODAY\'S BOARD'), 170, 455, { size: 40, bg: PAPER });
      C.caption(g, 'YOUR PAGE IS ON THE WALL', 170, 535, { size: 34, bg: PAPER, rot: 0.01 });
      if (t > 1.2) {
        const lines = ['SHARP MOVES: ' + m.sharp, 'BEST STREAK: ' + m.bestStreak, 'CLASHES: ' + m.clashes.length];
        g.font = '46px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; lines.forEach((l, i) => g.fillText(l, 190, 660 + i * 66));
      }
      if (t > 2.5) {
        const blink = 0.7 + 0.3 * Math.sin(this.time * 5);
        g.save(); g.translate(170, 880); g.scale(0.97 + 0.03 * blink, 0.97 + 0.03 * blink); C.caption(g, 'PRESS ANY KEY FOR THE NEXT DUEL', 0, 0, { size: 44 }); g.restore();
        this.buttons.push({ x: 170, y: 870, w: 800, h: 90, act: () => { this.go('attract'); } });
      }
    }

    wallList() { return this.today().slice().reverse(); }
    drawBoard(g, all) {
      const x = 70, y = 190, w = 560, rows = rankList(all).slice(0, 8), rh = 72;
      g.save(); g.translate(x, y); g.rotate(-0.008);
      g.fillStyle = INK; g.fillRect(10, 10, w, 660); g.fillStyle = PAPER; g.fillRect(0, 0, w, 660); g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(0, 0, w, 660);
      g.fillStyle = YEL; g.fillRect(0, 0, w, 86); g.strokeRect(0, 0, w, 86);
      g.fillStyle = INK; g.font = '50px Bangers, Impact, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText("TODAY'S TOP DUELISTS", 22, 46);
      if (!rows.length) { g.font = '34px Bangers, Impact, sans-serif'; g.fillText('BEAT THE CPU TO GET ON', 22, 150); g.fillText('THE BOARD!', 22, 196); }
      rows.forEach((m, i) => {
        const ry = 96 + i * rh, won = m.winner === 0;
        if (i % 2) { g.fillStyle = 'rgba(13,11,16,0.06)'; g.fillRect(4, ry - 4, w - 8, rh); }
        g.fillStyle = i === 0 ? RED : INK; g.font = '46px Bangers, Impact, sans-serif'; g.textAlign = 'left'; g.fillText('#' + (i + 1), 20, ry + rh / 2);
        const nm = m.name || '???'; let fs = 40; g.font = fs + 'px Bangers, Impact, sans-serif';
        while (g.measureText(nm).width > 196 && fs > 22) { fs -= 2; g.font = fs + 'px Bangers, Impact, sans-serif'; }
        g.fillStyle = INK; g.fillText(nm, 92, ry + rh / 2);
        g.fillStyle = won ? BLUE : m.winner == null ? YEL : 'rgba(13,11,16,0.25)'; g.fillRect(298, ry + 12, 74, rh - 28); g.lineWidth = 3; g.strokeRect(298, ry + 12, 74, rh - 28);
        g.fillStyle = INK; g.font = '30px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.fillText(won ? 'WIN' : m.winner == null ? 'DRAW' : 'LOSS', 335, ry + rh / 2 - 2);
        g.font = '38px Bangers, Impact, sans-serif'; g.fillText(m.score[0] + '-' + m.score[1], 420, ry + rh / 2);
        g.font = '28px Bangers, Impact, sans-serif'; g.textAlign = 'right'; g.fillText((m.sharp || 0) + ' SHARP', w - 18, ry + rh / 2);
      });
      g.restore();
    }
    drawWall(g) {
      const list = this.wallList().slice(0, 8);
      this.logo(g, 330, 90, 110, -0.03);
      g.save(); g.translate(1250, 90); g.rotate(-0.02); g.font = '62px Bangers, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeStyle = INK; g.strokeText("TODAY'S PAGES", 0, 0); g.fillStyle = YEL; g.fillText("TODAY'S PAGES", 0, 0); g.restore();
      if (!this.wallOnly) { g.save(); g.font = '30px Bangers, Impact, sans-serif'; const tw = g.measureText('BACK (P)').width + 34; g.restore(); this.chip(g, W - 70 - tw, 60, 'BACK (P)', () => this.go('attract')); }
      const all = this.today();
      this.drawBoard(g, all);
      const stats = [
        ['DUELS TODAY', all.length],
        ['WINS VS CPU', all.filter((m) => m.humans === 1 && m.winner === 0 && !m.sides[0].cpu).length]
      ];
      stats.forEach(([k, v], i) => {
        const x = 70 + i * 290, y = 880;
        g.save(); g.translate(x, y); g.rotate(i ? 0.012 : -0.012);
        g.fillStyle = INK; g.fillRect(8, 8, 270, 150); g.fillStyle = [BLUE, RED][i]; g.fillRect(0, 0, 270, 150); g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(0, 0, 270, 150);
        g.fillStyle = INK; g.font = '34px Bangers, Impact, sans-serif'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(k, 20, 46);
        g.font = '90px Bangers, Impact, sans-serif'; g.fillText(String(v), 20, 136); g.restore();
      });
      if (!list.length) {
        C.caption(g, 'NO PAGES YET TODAY. PLAY A DUEL TO PUT ONE HERE!', 720, 520, { size: 48 });
        return;
      }
      const pw = 270, ph = 360;
      list.forEach((m, i) => {
        const col = i % 4, row = Math.floor(i / 4), x = 670 + col * 290, y = 200 + row * 420, rot = ((m.issue * 37) % 7 - 3) * 0.008;
        g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate(rot);
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(-pw / 2 + 10, -ph / 2 + 10, pw, ph);
        g.drawImage(this.pageImage(m, 0.25), -pw / 2, -ph / 2, pw, ph);
        g.lineWidth = 4; g.strokeStyle = INK; g.strokeRect(-pw / 2, -ph / 2, pw, ph);
        g.restore();
        this.buttons.push({ x, y, w: pw, h: ph, act: () => this.openBook(i) });
        if (i === 0) { C.burst(g, x + pw - 6, y + 4, 38, 62, 12, YEL, INK, 5, 5); g.font = '34px Bangers, Impact, sans-serif'; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NEW!', x + pw - 6, y + 6); g.textAlign = 'left'; }
      });
      if (this.viewer == null && list.length) { g.font = '30px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('CLICK A PAGE TO OPEN THE BOOK', 1250, 1050); g.textAlign = 'left'; }
      if (this.viewer != null) this.drawViewer(g);
    }
    // ---- the comic book viewer: today's pages as an open book, turned with the arrow keys ----
    openBook(newestFirstIndex) { const n = this.today().length; this.viewer = clamp(n - 1 - newestFirstIndex, 0, n - 1); this.flip = null; this.flipQueue = 0; }
    closeViewer() { this.viewer = null; this.flip = null; this.flipQueue = 0; }
    turnPage(dir) {
      if (this.viewer == null) return;
      if (this.flip) { this.flipQueue = dir; return; }
      const n = this.today().length, next = this.viewer + dir;
      if (next < 0 || next >= n) return;
      this.flip = { dir, t: 0, dur: 0.9 };
    }
    updateBook(dt) {
      const f = this.flip; if (!f) return;
      f.t += dt;
      if (f.t >= f.dur) {
        this.viewer += f.dir; this.flip = null;
        if (this.flipQueue) { const q = this.flipQueue; this.flipQueue = 0; this.turnPage(q); }
      }
    }
    bookGeom() { const ph = 900, pw = 675; return { pw, ph, spine: W / 2, top: 62 }; }
    // The page before page 1: a paper title page, so the spread always looks like paper.
    insideCover(g, x, y, w, h) {
      const n = this.today().length;
      g.save(); g.fillStyle = PAPER; g.fillRect(x, y, w, h);
      g.beginPath(); g.rect(x, y, w, h); g.clip(); C.halftone(g, x, y, w, h, 'rgba(13,11,16,0.06)', { step: 10, max: 2.2, fx: 0, fy: 1 });
      g.fillStyle = INK; g.fillRect(x + 36, y + h * 0.28, w - 72, 200);
      g.restore();
      this.logo(g, x + w / 2, y + h * 0.28 + 100, 96, -0.04);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
      g.font = '54px Bangers, Impact, sans-serif'; g.fillText("TODAY'S DUELS", x + w / 2, y + h * 0.28 + 280);
      g.font = '32px Bangers, Impact, sans-serif'; g.fillText((this.env.dateLabel ? this.env.dateLabel() : 'BOOTH EDITION'), x + w / 2, y + h * 0.28 + 336);
      g.fillText(n + (n === 1 ? ' PAGE INSIDE' : ' PAGES INSIDE'), x + w / 2, y + h * 0.28 + 380);
      g.textAlign = 'left';
    }
    // One sheet turning about the spine. s = 0 lies flat on the right page, s = 1 flat on the left.
    // The sheet bends as it turns (the free edge leads), with perspective and light on each strip.
    drawSheet(g, img, s, dir, G) {
      const N = 90, F = 4200, iw = img.width, ih = img.height, cy = G.top + G.ph / 2;
      const A = Math.PI * s, bend = 1.15 * Math.sin(Math.PI * s) * dir;
      let x = 0, z = 0;
      const pts = [[0, 0]];
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N, th = clamp(A + bend * (u - 0.5), 0, Math.PI);
        x += Math.cos(th) / N; z += Math.sin(th) / N; pts.push([x, z, th]);
      }
      const P = (k) => { const zz = pts[k][1] * G.pw, sc = F / (F - zz * 0.7); return { X: G.spine + pts[k][0] * G.pw * sc, H: G.ph * sc }; };
      // shadow cast on the page below, beside the free edge
      const edge = P(N), lift = Math.sin(Math.PI * s);
      if (lift > 0.01) {
        const toRight = edge.X > G.spine, w = 70 + 160 * lift, x0 = toRight ? edge.X : edge.X - w;
        const gr = g.createLinearGradient(toRight ? edge.X : edge.X, 0, toRight ? edge.X + w : edge.X - w, 0);
        gr.addColorStop(0, `rgba(0,0,0,${0.45 * lift})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.beginPath(); g.rect(G.spine - G.pw, G.top, G.pw * 2, G.ph); g.clip(); g.fillStyle = gr; g.fillRect(x0, G.top, w, G.ph); g.restore();
      }
      for (let i = 0; i < N; i++) {
        const a = P(i), b = P(i + 1), th = pts[i + 1][2], hh = (a.H + b.H) / 2, top = cy - hh / 2;
        const u0 = i / N, front = b.X >= a.X, x0 = Math.min(a.X, b.X), w = Math.abs(b.X - a.X) + 0.8;
        if (w < 0.05) continue;
        const sx = front ? u0 * iw : (1 - u0 - 1 / N) * iw;
        g.drawImage(img, sx, 0, iw / N, ih, x0, top, w, hh);
        const facing = Math.abs(Math.cos(th));
        const dark = 0.6 * (1 - facing) * (front ? 1 : 0.8) + (front ? 0 : 0.06);
        if (dark > 0.01) { g.fillStyle = `rgba(13,11,16,${dark})`; g.fillRect(x0, top, w, hh); }
        const shine = front ? Math.max(0, Math.sin(th * 2)) * 0.05 : 0;
        if (shine > 0.01) { g.fillStyle = `rgba(244,236,216,${shine})`; g.fillRect(x0, top, w, hh); }
      }
      // thin ink line along the free edge
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(edge.X, cy - edge.H / 2); g.lineTo(edge.X, cy + edge.H / 2); g.stroke();
    }
    drawViewer(g) {
      const chron = this.today(), n = chron.length; if (!n) { this.closeViewer(); return; }
      this.viewer = clamp(this.viewer, 0, n - 1);
      this.buttons = [];
      const G = this.bookGeom(), { pw, ph, spine, top } = G, R0 = this.viewer, f = this.flip;
      const pageAt = (i) => (i >= 0 && i < n ? this.pageImage(chron[i], 0.625) : null);
      g.save(); g.fillStyle = 'rgba(8,7,12,0.96)'; g.fillRect(-400, 0, W + 800, H); g.restore();
      // book boards and page stacks
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(spine - pw - 6, top + 22, pw * 2 + 40, ph + 10);
      g.fillStyle = '#1d1a26'; g.fillRect(spine - pw - 18, top - 14, pw * 2 + 36, ph + 28);
      g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(spine - pw - 18, top - 14, pw * 2 + 36, ph + 28);
      const stackL = Math.min(5, R0), stackR = Math.min(5, n - 1 - R0);
      for (let k = stackL; k > 0; k--) { g.fillStyle = k % 2 ? '#e4dbc4' : PAPER; g.fillRect(spine - pw - k * 2, top + k, pw, ph); }
      for (let k = stackR; k > 0; k--) { g.fillStyle = k % 2 ? '#e4dbc4' : PAPER; g.fillRect(spine + k * 2, top + k, pw, ph); }
      // the two pages lying flat under any turning sheet
      let leftI, rightI, sheetI = null, sv = 0;
      if (f) {
        const e = clamp(f.t / f.dur), k = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
        if (f.dir > 0) { leftI = R0 - 1; rightI = R0 + 1; sheetI = R0; sv = k; } else { leftI = R0 - 2; rightI = R0; sheetI = R0 - 1; sv = 1 - k; }
      } else { leftI = R0 - 1; rightI = R0; }
      const L = pageAt(leftI), Rimg = pageAt(rightI);
      if (L) g.drawImage(L, spine - pw, top, pw, ph); else this.insideCover(g, spine - pw, top, pw, ph);
      if (Rimg) g.drawImage(Rimg, spine, top, pw, ph); else this.insideCover(g, spine, top, pw, ph);
      // gutter shade
      const gl = g.createLinearGradient(spine - 70, 0, spine + 70, 0);
      gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(0.5, 'rgba(0,0,0,0.35)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gl; g.fillRect(spine - 70, top, 140, ph);
      if (sheetI != null) this.drawSheet(g, pageAt(sheetI), sv, f.dir, G);
      // labels
      const shown = f ? R0 + (clamp(f.t / f.dur) > 0.5 ? f.dir : 0) : R0;
      g.font = '34px Bangers, Impact, sans-serif'; g.fillStyle = PAPER; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('PAGE ' + (shown + 1) + ' OF ' + n + '   ·   ARROW KEYS TURN THE PAGES   ·   ESC TO CLOSE', W / 2, top + ph + 52);
      g.textAlign = 'left';
      this.chip(g, W - 70 - 190, 14, 'CLOSE (ESC)', () => this.closeViewer());
    }
  }

  root.PanelDuel = { Game, scene, specFor, renderPage, pickPanels, pageLayout, H, get W() { return W; }, get Q() { return Q; }, get B() { return B; } };
})(typeof window !== 'undefined' ? window : globalThis);
