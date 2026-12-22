// Plays three quick matches, then opens the wall's comic book and turns pages with the arrow keys.
const S = require('./shots.js'); const R = globalThis.Rules;
const g = S.make({ seed: 21 });
for (let k = 0; k < 3; k++) { g.key('KeyA'); S.until(g, (x) => x.state === 'page', 400, (x) => { const d = x.duel; if (x.state === 'match' && d.phase === 'flash' && d.t > 0.25 && d.t < d.flashDur) x.input(0, R.MOVES[Math.floor(Math.random() * 3)]); }); S.step(g, 3); g.key('Escape'); }
g.key('KeyP'); S.step(g, 0.1); S.shot(g, 'v0-wall'); g.tap(640 + 300 + 135, 200 + 180); S.shot(g, 'v1-book');
console.log('right page', g.viewer);
g.key('ArrowRight'); S.step(g, 0.2); S.shot(g, 'v2-turn-a'); S.step(g, 0.25); S.shot(g, 'v3-turn-b'); S.step(g, 0.25); S.shot(g, 'v4-turn-c'); S.step(g, 0.4); S.shot(g, 'v5-after');
console.log('right page', g.viewer);
g.key('ArrowLeft'); g.key('ArrowLeft'); S.step(g, 0.35); S.shot(g, 'v6-back'); S.step(g, 2); console.log('right page after two backs', g.viewer); S.shot(g, 'v7-first');
g.key('Escape'); console.log('closed', g.viewer);
