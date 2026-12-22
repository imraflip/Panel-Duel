// Plays four matches, enters a name after each, then shows the name screen and the wall's board.
const S = require('./shots.js');
const R = globalThis.Rules;
const g = S.make({ seed: 33 });
const names = ['RAF', 'ZED', 'KIM', null];
for (let k = 0; k < 4; k++) {
  g.key('KeyA');
  const skill = k % 2 ? 0.25 : 0.1;
  S.until(g, (x) => x.state === 'name', 400, (x) => { const d = x.duel; if (x.state === 'match' && d.phase === 'flash' && d.t > skill && d.t < d.flashDur) x.input(0, R.MOVES[Math.floor(Math.random() * 3)]); });
  if (k === 0) { g.key('KeyR', 'r'); g.key('KeyA', 'a'); g.key('KeyF', 'f'); g.key('KeyL', 'l'); g.key('KeyI', 'i'); S.step(g, 0.2); S.shot(g, 'n1-name'); for (const c of 'PERMANA') g.key('Key' + c, c); }
  else if (names[k]) for (const c of names[k]) g.key('Key' + c, c);
  if (names[k]) g.key('Enter'); else S.step(g, 21);
  if (g.state !== 'page') throw new Error('expected page, got ' + g.state);
  if (k === 0) { S.step(g, 1.5); S.shot(g, 'n2-page'); }
  S.step(g, 3); g.key('Escape');
}
console.log('names', S.mem.matches.map((m) => m.name + ' ' + m.score.join('-') + ' w' + m.winner));
g.key('KeyP'); S.step(g, 0.1); S.shot(g, 'n3-wall');
// Esc during the name screen still saves the match
g.key('Escape'); g.key('KeyA'); S.until(g, (x) => x.state === 'name', 400, (x) => { const d = x.duel; if (x.state === 'match' && d.phase === 'flash' && d.t > 0.1 && d.t < d.flashDur) x.input(0, 'guard'); }); g.key('Escape'); console.log('after esc', g.state, S.mem.matches.length);
