// Comic drawing helpers for Canvas 2D.
(function (root) {
  'use strict';

  const INK = '#0d0b10';
  const PAPER = '#f4ecd8';

  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }

  // Halftone dots; size grows along (fx, fy).
  function halftone(g, x, y, w, h, color, opt = {}) {
    const step = opt.step || 14, angle = opt.angle ?? Math.PI / 4, max = opt.max || step * 0.48, min = opt.min || 0.6;
    const fx = opt.fx ?? 0, fy = opt.fy ?? 1;
    g.save(); g.fillStyle = color;
    const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2 + step;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    for (let u = -R; u <= R; u += step) for (let v = -R; v <= R; v += step) {
      const px = cx + u * ca - v * sa, py = cy + u * sa + v * ca;
      if (px < x - step || px > x + w + step || py < y - step || py > y + h + step) continue;
      const t = Math.max(0, Math.min(1, ((px - x) / w) * fx + ((py - y) / h) * fy + (fx < 0 ? 1 : 0) * 0 + (fy < 0 ? 1 : 0)));
      const r = min + (max - min) * t;
      if (r < 0.3) continue;
      g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  // Radial speed lines from a focus point.
  function speedLines(g, cx, cy, inner, outer, n, color, seed = 7) {
    const r = rng(seed); g.save(); g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.05, w = 0.004 + r() * 0.012, ri = inner * (0.8 + r() * 0.6);
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri);
      g.lineTo(cx + Math.cos(a - w) * outer, cy + Math.sin(a - w) * outer);
      g.lineTo(cx + Math.cos(a + w) * outer, cy + Math.sin(a + w) * outer);
      g.closePath(); g.fill();
    }
    g.restore();
  }

  // Horizontal motion streaks (for dashes).
  function streaks(g, x, y, w, h, color, n, seed = 3) {
    const r = rng(seed); g.save(); g.strokeStyle = color; g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const yy = y + r() * h, xx = x + r() * w * 0.3, len = w * (0.3 + r() * 0.7); g.lineWidth = 2 + r() * 6; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + len, yy); g.stroke(); }
    g.restore();
  }

  // Jagged impact burst.
  function burst(g, cx, cy, r1, r2, spikes, fill, stroke, seed = 11, lw = 8) {
    const r = rng(seed), pts = [];
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2, rr = i % 2 ? r1 * (0.85 + r() * 0.3) : r2 * (0.75 + r() * 0.5);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    poly(g, pts); g.fillStyle = fill; g.fill(); g.lineJoin = 'miter'; g.lineWidth = lw; g.strokeStyle = stroke; g.stroke();
  }

  // Big sound word with layered outline and drop shadow.
  function sfx(g, text, x, y, size, opt = {}) {
    g.save(); g.translate(x, y); g.rotate(opt.rot || -0.12);
    g.font = `${size}px ${opt.font || 'Bangers'}, Impact, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const sk = opt.skew || -0.15; g.transform(1, 0, sk, 1, 0, 0);
    g.fillStyle = opt.shadow || INK; g.fillText(text, size * 0.07, size * 0.08);
    g.lineWidth = size * 0.16; g.strokeStyle = INK; g.strokeText(text, 0, 0);
    g.lineWidth = size * 0.07; g.strokeStyle = opt.edge || '#ffffff'; g.strokeText(text, 0, 0);
    const grd = g.createLinearGradient(0, -size / 2, 0, size / 2);
    grd.addColorStop(0, opt.top || '#fff36b'); grd.addColorStop(1, opt.bottom || '#ff9a1f');
    g.fillStyle = grd; g.fillText(text, 0, 0);
    g.restore();
  }

  // Narration caption box.
  function caption(g, text, x, y, opt = {}) {
    g.save(); g.font = `${opt.size || 30}px ${opt.font || 'Bangers'}, sans-serif`;
    const w = g.measureText(text).width + 36, h = (opt.size || 30) + 22;
    g.translate(x, y); g.rotate(opt.rot || -0.02);
    g.fillStyle = INK; g.fillRect(6, 6, w, h);
    g.fillStyle = opt.bg || '#ffe14d'; g.fillRect(0, 0, w, h);
    g.lineWidth = 4; g.strokeStyle = INK; g.strokeRect(0, 0, w, h);
    g.fillStyle = opt.color || INK; g.textBaseline = 'middle'; g.fillText(text, 18, h / 2 + 2);
    g.restore();
    return w;
  }

  // Poses are joint angles (radians, 0 = pointing right, PI/2 = down) for a figure facing right.
  const POSES = {
    idle:   { lean: 0.14, crouch: 0.22, uArmF: 1.0, lArmF: -0.1, uArmB: 1.1, lArmB: 0.05, thighF: 0.78, shinF: 1.5, thighB: 2.3, shinB: 1.95, blade: -0.5 },
    strike: { lean: 0.35, crouch: 0.12, uArmF: 0.05, lArmF: -0.05, uArmB: 2.6, lArmB: 2.2, thighF: 0.75, shinF: 1.5, thighB: 2.45, shinB: 2.1, blade: -0.08 },
    guard:  { lean: -0.12, crouch: 0.18, uArmF: 0.9, lArmF: -1.75, uArmB: 0.7, lArmB: -1.6, thighF: 1.1, shinF: 1.9, thighB: 2.1, shinB: 1.55, blade: -1.6 },
    dash:   { lean: 0.75, crouch: 0.3, uArmF: 2.6, lArmF: 3.0, uArmB: 2.9, lArmB: 2.7, thighF: 0.55, shinF: 1.65, thighB: 2.7, shinB: 2.3, blade: 2.9 },
    hit:    { lean: -0.6, crouch: 0.05, uArmF: -0.5, lArmF: -0.2, uArmB: -2.4, lArmB: -2.9, thighF: 0.9, shinF: 0.6, thighB: 1.7, shinB: 2.4, blade: 0.5 }
  };

  // Build joint positions for a pose. Unit = figure height ~ 1.
  function blend(a, b, t) {
    const A = typeof a === 'string' ? POSES[a] : a, B = typeof b === 'string' ? POSES[b] : b, o = {};
    for (const k in A) o[k] = A[k] + (B[k] - A[k]) * t;
    return o;
  }

  function rig(pose) {
    const P = (typeof pose === 'string' ? POSES[pose] : pose) || POSES.idle;
    const L = { torso: 0.3, head: 0.095, uArm: 0.17, lArm: 0.16, thigh: 0.22, shin: 0.22 };
    const hip = [0, -0.47 + P.crouch * 0.25];
    const up = -Math.PI / 2 + P.lean;
    const chest = [hip[0] + Math.cos(up) * L.torso, hip[1] + Math.sin(up) * L.torso];
    const neck = [chest[0] + Math.cos(up) * 0.05, chest[1] + Math.sin(up) * 0.05];
    const head = [neck[0] + Math.cos(up) * 0.1, neck[1] + Math.sin(up) * 0.1];
    const seg = (a, ang, len) => [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len];
    const shF = [chest[0] + 0.02, chest[1] + 0.01], shB = [chest[0] - 0.03, chest[1]];
    const elF = seg(shF, P.uArmF, L.uArm), hdF = seg(elF, P.lArmF, L.lArm);
    const elB = seg(shB, P.uArmB, L.uArm), hdB = seg(elB, P.lArmB, L.lArm);
    const knF = seg(hip, P.thighF, L.thigh), ftF = seg(knF, P.shinF, L.shin);
    const knB = seg(hip, P.thighB, L.thigh), ftB = seg(knB, P.shinB, L.shin);
    return { P, L, hip, chest, neck, head, shF, shB, elF, hdF, elB, hdB, knF, ftF, knB, ftB };
  }

  // x, y = feet; s = height in px; dir = 1 faces right, -1 faces left.
  function fighter(g, x, y, s, pose, opt = {}) {
    const R = rig(pose), col = opt.color || '#22c3ff', glow = opt.glow || col, d = opt.dir || 1, t = opt.t || 0;
    const T = (p) => [x + p[0] * s * d, y + p[1] * s];
    const limbs = [
      [R.hip, R.knB, 0.1], [R.knB, R.ftB, 0.08], [R.shB, R.elB, 0.075], [R.elB, R.hdB, 0.065],
      [R.hip, R.knF, 0.105], [R.knF, R.ftF, 0.085], [R.shF, R.elF, 0.08], [R.elF, R.hdF, 0.07]
    ];
    const up = -Math.PI / 2 + R.P.lean, side = up + Math.PI / 2;
    const torso = () => {
      const sh = 0.12, wa = 0.07, N = R.neck, H = R.hip;
      return [
        T([N[0] + Math.cos(side) * sh, N[1] + Math.sin(side) * sh]), T([N[0] - Math.cos(side) * sh, N[1] - Math.sin(side) * sh]),
        T([H[0] - Math.cos(side) * wa, H[1] - Math.sin(side) * wa]), T([H[0] + Math.cos(side) * wa, H[1] + Math.sin(side) * wa])
      ];
    };
    const scarf = (grow) => {
      const N = T(R.neck), back = -d, wave = Math.sin(t * 9) * 0.04, flow = 0.55 + (R.P.lean > 0.3 ? 0.2 : 0);
      g.beginPath();
      g.moveTo(N[0] + back * 0.02 * s, N[1] - 0.03 * s - grow);
      g.bezierCurveTo(N[0] + back * flow * 0.4 * s, N[1] - (0.12 + wave) * s, N[0] + back * flow * 0.7 * s, N[1] + (0.02 - wave) * s, N[0] + back * flow * s, N[1] - (0.06 + wave) * s);
      g.lineTo(N[0] + back * (flow - 0.05) * s, N[1] + (0.04 + wave) * s + grow);
      g.bezierCurveTo(N[0] + back * flow * 0.6 * s, N[1] + (0.08 - wave) * s, N[0] + back * flow * 0.3 * s, N[1] + 0.02 * s, N[0] - back * 0.02 * s, N[1] + 0.04 * s + grow);
      g.closePath(); g.fill();
    };
    const drawBody = (fill, grow, dx, dy) => {
      g.save(); g.translate(dx, dy); g.strokeStyle = fill; g.fillStyle = fill; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [a, b, w] of limbs) { const A = T(a), B = T(b); g.lineWidth = w * s + grow; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); }
      const tp = torso(); poly(g, tp); g.lineWidth = grow + 0.03 * s; g.stroke(); g.fill();
      const Hd = T(R.head); g.beginPath(); g.arc(Hd[0], Hd[1], R.L.head * s * 1.05 + grow / 2, 0, Math.PI * 2); g.fill();
      // hood spike
      g.beginPath(); g.moveTo(Hd[0] - d * 0.06 * s, Hd[1] - 0.06 * s - grow / 2); g.lineTo(Hd[0] - d * 0.2 * s, Hd[1] - 0.13 * s - grow); g.lineTo(Hd[0] - d * 0.09 * s, Hd[1] + 0.01 * s); g.closePath(); g.fill();
      // feet as wedges
      for (const [kn, ft] of [[R.knF, R.ftF], [R.knB, R.ftB]]) { const F = T(ft); g.beginPath(); g.moveTo(F[0] - d * 0.03 * s, F[1] - 0.03 * s - grow / 2); g.lineTo(F[0] + d * 0.09 * s + grow / 2, F[1] + grow / 3); g.lineTo(F[0] - d * 0.04 * s, F[1] + 0.012 * s + grow / 2); g.closePath(); g.fill(); }
      g.restore();
    };
    // scarf behind the body, in the player's colour
    g.save(); g.fillStyle = INK; scarf(0.012 * s); g.fillStyle = col; scarf(0); g.restore();
    drawBody(INK, 0.035 * s, 0, 0);                       // outline
    drawBody(col, 0, -0.02 * s * d, -0.014 * s);          // rim light
    drawBody(INK, -0.014 * s, 0.006 * s * d, 0.004 * s);   // body
    // headband
    const Hd = T(R.head); g.save(); g.strokeStyle = col; g.lineWidth = 0.025 * s; g.beginPath(); g.arc(Hd[0], Hd[1], R.L.head * s * 1.02, -Math.PI * 0.95, -Math.PI * 0.05); g.stroke(); g.restore();
    // eye
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(Hd[0] + 0.05 * s * d, Hd[1] + 0.005 * s, 0.032 * s, 0.012 * s, -0.12 * d, 0, Math.PI * 2); g.fill();
    // blade
    const hd = T(R.hdF), ang = R.P.blade, bl = 0.48 * s;
    const dx = Math.cos(ang) * bl * d, dy = Math.sin(ang) * bl;
    g.save(); g.lineCap = 'round';
    g.strokeStyle = glow; g.globalAlpha = 0.45; g.lineWidth = 0.07 * s; g.beginPath(); g.moveTo(hd[0], hd[1]); g.lineTo(hd[0] + dx, hd[1] + dy); g.stroke();
    g.globalAlpha = 1; g.strokeStyle = INK; g.lineWidth = 0.034 * s; g.beginPath(); g.moveTo(hd[0], hd[1]); g.lineTo(hd[0] + dx, hd[1] + dy); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.018 * s; g.beginPath(); g.moveTo(hd[0] + dx * 0.12, hd[1] + dy * 0.12); g.lineTo(hd[0] + dx, hd[1] + dy); g.stroke();
    g.restore();
  }

  // Quad panel: fill, clip, draw contents, ink border.
  function panel(g, pts, draw, opt = {}) {
    g.save(); poly(g, pts); g.fillStyle = opt.bg || PAPER; g.fill(); g.clip();
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    draw(g, box);
    g.restore();
    poly(g, pts); g.lineWidth = opt.border || 9; g.strokeStyle = INK; g.lineJoin = 'miter'; g.stroke();
  }

  root.Comic = { INK, PAPER, rng, poly, halftone, speedLines, streaks, burst, sfx, caption, fighter, panel, POSES, blend, rig };
})(typeof window !== 'undefined' ? window : globalThis);
