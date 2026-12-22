// Plays two quick CPU-vs-player matches, then opens the wall and a page in the viewer.
const S = require('./shots.js');
const R = globalThis.Rules;
const g = S.make({ seed: 21 });
for (let k = 0; k < 2; k++) {
  g.key('KeyA');
  S.until(g, (x) => x.state === 'page', 400, (x) => { const d = x.duel; if (x.state === 'match' && d.phase === 'flash' && d.t > 0.25 && d.t < d.flashDur) x.input(0, R.MOVES[Math.floor(Math.random() * 3)]); });
  S.step(g, 3); g.key('Escape');
}
g.key('KeyP'); S.step(g, 0.1); S.shot(g, 'w1-wall');
g.tap(640 + 135, 200 + 180); S.step(g, 0.1); S.shot(g, 'w2-viewer');
g.key('ArrowLeft'); S.shot(g, 'w3-viewer-older');
g.key('Escape'); console.log('viewer after esc', g.viewer, g.state);
