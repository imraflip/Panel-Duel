// Booth soak: many players in a row, mixed inputs, idle walk-aways, Esc presses. The game must always come back to attract.
const S = require('./shots.js');
const R = globalThis.Rules;
const g = S.make({ seed: 7 }); const r = R.rng(99);
let matches = 0, aborts = 0, maxMatch = 0, t = 0, matchStart = 0, prevState = 'attract', pageSeen = 0;
const dt = 1 / 60;
for (let step = 0; step < 60 * 60 * 40; step++) { // 40 minutes of booth time
  g.update(dt); t += dt;
  if (g.state !== prevState) {
    if (g.state === 'match') matchStart = t;
    if (prevState === 'match') { const len = t - matchStart; maxMatch = Math.max(maxMatch, len); if (g.state === 'name') { matches++; pageSeen++; } else aborts++; }
    prevState = g.state;
  }
  if (g.state === 'attract' && r() < 0.004) g.input(r() < 0.5 ? 0 : 1, 'guard');
  if (g.state === 'join' && r() < 0.003) g.input(r() < 0.5 ? 0 : 1, 'strike');
  if (g.state === 'match') {
    const d = g.duel, walkaway = (Math.floor(t / 300) % 5) === 4; // every 5th stretch the player walks off
    if (!walkaway && (d.phase === 'flash' || d.phase === 'standoff') && r() < (d.phase === 'flash' ? 0.12 : 0.004)) for (const s of [0, 1]) g.input(s, R.MOVES[Math.floor(r() * 3)]);
    if (r() < 0.00002) g.key('Escape');
  }
  if (g.state === 'name' && r() < 0.02) { const k = r(); if (k < 0.6) { const ch = String.fromCharCode(65 + Math.floor(r() * 26)); g.key('Key' + ch, ch); } else if (k < 0.75) g.key('Enter'); else if (k < 0.85) g.input(0, R.MOVES[Math.floor(r() * 3)]); else if (k < 0.87) g.key('Escape'); }
  if (g.state === 'page' && r() < 0.01) g.input(0, 'dash');
  if (step % 600 === 0) { const c = { width: 1, height: 1 }; }
}
const saved = S.mem.matches.length;
console.log({ matches, aborts, longestMatchSec: maxMatch.toFixed(0), saved, issue: S.mem.issue, finalState: g.state, pageCache: g.pageCache.size });
if (maxMatch > 180) throw new Error('a match ran over 3 minutes');
