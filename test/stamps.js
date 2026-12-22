const S = require('./shots.js');
const g = S.make({ seed: 5 });
g.key('KeyA'); S.until(g, (x) => x.state === 'match' && x.duel.phase === 'standoff');
S.step(g, 0.4); g.key('KeyS'); S.step(g, 0.3); S.shot(g, 's1-early');
S.until(g, (x) => x.duel.phase === 'ready'); S.until(g, (x) => x.duel.phase === 'flash'); S.step(g, 0.25); g.key('KeyD'); S.step(g, 0.15); S.shot(g, 's2-sharp'); S.until(g, (x) => x.duel.phase === 'reveal'); S.step(g, 0.4); S.shot(g, 's3-pop');
