// Drives the real game headless and saves screenshots of chosen moments.
const fs = require('fs'), path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
GlobalFonts.registerFromPath(path.join(__dirname, '..', 'assets', 'bangers-latin-400-normal.woff2'), 'Bangers');
['comic', 'rules', 'game'].forEach((f) => require('../src/' + f + '.js'));
const { Game } = globalThis.PanelDuel;
const OUT = path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
let mem = null;
const sounds = [];
function make(opt = {}) {
  return new Game({ seed: opt.seed || 42, makeCanvas: (w, h) => createCanvas(w, h), store: { load: () => mem, save: (d) => { mem = JSON.parse(JSON.stringify(d)); } }, sound: (n) => sounds.push(n), dayKey: () => '2026-12-21', dateLabel: () => 'MON 21 DEC 2026', wallOnly: opt.wall });
}
const screen = createCanvas(1920, 1080), sg = screen.getContext('2d');
function shot(game, name) { sg.setTransform(1, 0, 0, 1, 0, 0); game.draw(sg); fs.writeFileSync(path.join(OUT, name + '.png'), screen.toBuffer('image/png')); console.log('shot', name, game.state, game.duel && game.duel.phase); }
function step(game, secs, each) { const dt = 1 / 60; for (let t = 0; t < secs; t += dt) { game.update(dt); if (each) each(game); } }
function until(game, pred, max = 60, each) { const dt = 1 / 60; let t = 0; while (!pred(game) && t < max) { game.update(dt); t += dt; if (each) each(game); } if (t >= max) throw new Error('timeout'); }
module.exports = { make, shot, step, until, sounds, get mem() { return mem; }, set mem(v) { mem = v; } };
if (require.main === module) {
  const g = make();
  shot(g, '01-attract'); step(g, 4.6); shot(g, '02-attract-later');
  g.key('KeyA'); step(g, 0.5); shot(g, '03-join');
  until(g, (x) => x.state === 'match'); step(g, 0.9); shot(g, '04-chapter-card');
  until(g, (x) => x.duel.phase === 'standoff'); step(g, 0.6); shot(g, '05-standoff');
  g.key('KeyS'); step(g, 0.3); shot(g, '06-locked');
  until(g, (x) => x.duel.phase === 'flash'); step(g, 0.08); shot(g, '07-flash');
  until(g, (x) => x.duel.phase === 'action'); step(g, 0.2); shot(g, '08-action');
  until(g, (x) => x.duel.phase === 'impact'); step(g, 0.02); shot(g, '09-impact');
  until(g, (x) => x.duel.phase === 'reveal'); step(g, 1.2); shot(g, '10-reveal');
  until(g, (x) => x.duel.phase === 'ready'); step(g, 0.22); shot(g, '11-flight');
  const want = { train: false, trainCard: false, feint: false, flinch: false, late: false, storm: false, superReady: false, superReveal: false, end: false, tell: false };
  let k = 0;
  until(g, (x) => x.state === 'page', 400, (x) => {
    const d = x.duel; if (!d || x.state !== 'match') return;
    const m = d.match, ci = m.chapterIndex;
    // aim for sharp moves (fills the meter), sometimes take a fake
    if (d.phase === 'standoff' && d.feintActive && !want.flinch && ci === 1 && d.t > d.feintAt + 0.2) { shot(x, '13-feint'); want.feint = true; x.input(0, 'strike'); step(x, 0.25); shot(x, '14-flinched'); want.flinch = true; }
    if (d.phase === 'flash' && ci === 2 && !want.late && d.t > d.flashDur + 0.1) { shot(x, '17-late'); want.late = true; }
    if (d.phase === 'flash' && d.t > 0.2 && d.t < d.flashDur - 0.02) x.input(0, ['strike', 'dash', 'guard'][(k++) % 3]);
    if (d.phase === 'chapter' && ci === 1 && d.t > 1 && !want.trainCard) { want.trainCard = true; shot(x, '12-train-card'); }
    if (d.phase === 'standoff' && ci === 2 && !want.storm && d.t > 0.4) { want.storm = true; shot(x, '16-storm'); }
    if (d.phase === 'standoff' && !want.superReady && (m.superReady(0) || m.superReady(1)) && d.t > 0.5) { want.superReady = true; shot(x, '15-super-ready'); }
    if (d.phase === 'reveal' && d.result && d.result.super && !want.superReveal && d.t > 1.0) { want.superReveal = true; shot(x, '18-super-reveal'); }
    if (d.phase === 'end' && d.t > 0.8 && !want.end) { want.end = true; shot(x, '19-end'); }
  });
  console.log('seen', JSON.stringify(want));
  step(g, 3.3); shot(g, '20-page');
  g.key('KeyW'); shot(g, '21-wall');
  console.log('sounds', [...new Set(sounds)].join(' '));
}
