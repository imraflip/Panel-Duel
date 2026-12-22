const assert = require('assert');
require('../src/rules.js');
const R = globalThis.Rules;
let passed = 0; const ok = (name, fn) => { fn(); passed++; console.log('ok -', name); };
const L = (move, t = 0.3, sharp = true) => ({ move, t, sharp });

ok('triangle', () => {
  assert.deepStrictEqual(R.resolve(L('strike'), L('dash')), { winner: 0, kind: 'strikeWins' });
  assert.deepStrictEqual(R.resolve(L('dash'), L('guard')), { winner: 0, kind: 'dashWins' });
  assert.deepStrictEqual(R.resolve(L('guard'), L('strike')), { winner: 0, kind: 'guardWins' });
  assert.deepStrictEqual(R.resolve(L('dash'), L('strike')), { winner: 1, kind: 'strikeWins' });
  assert.deepStrictEqual(R.resolve(L('guard'), L('dash')), { winner: 1, kind: 'dashWins' });
  assert.deepStrictEqual(R.resolve(L('strike'), L('guard')), { winner: 1, kind: 'guardWins' });
});
ok('ties', () => {
  assert.strictEqual(R.resolve(L('guard'), L('guard')).winner, null);
  assert.strictEqual(R.resolve(L('dash'), L('dash')).kind, 'swap');
  assert.deepStrictEqual(R.resolve(L('strike', 0.4), L('strike', 0.3)), { winner: 1, kind: 'bladeLock', how: 'faster' });
  assert.deepStrictEqual(R.resolve(L('strike', -1, false), L('strike', 0.5, true)), { winner: 1, kind: 'bladeLock', how: 'sharp' });
  assert.deepStrictEqual(R.resolve(L('strike', -1, false), L('strike', -0.5, false)), { winner: 0, kind: 'bladeLock', how: 'faster' });
  assert.strictEqual(R.resolve(L('strike', 0.3), L('strike', 0.3)).kind, 'deadlock');
});
ok('freezing', () => {
  assert.deepStrictEqual(R.resolve(L(null), L('guard')), { winner: 1, kind: 'froze' });
  assert.deepStrictEqual(R.resolve(L(null), L(null)), { winner: null, kind: 'bothFroze' });
});
ok('captions', () => {
  const m = new R.Match();
  const rec = m.record(L(null), L('dash'), R.resolve(L(null), L('dash')));
  assert.strictEqual(rec.caption, 'BLUE FROZE! RED SCORES');
  assert.strictEqual(rec.word, 'FROZE!');
});
ok('chapters, tells and the end of a match', () => {
  const m = new R.Match();
  assert.strictEqual(m.total, 12); assert.strictEqual(m.chapterOf(1), 0); assert.strictEqual(m.chapterOf(5), 1); assert.strictEqual(m.chapterOf(12), 2); assert.strictEqual(m.chapterOf(14), 2);
  for (let i = 0; i < 2; i++) m.record(L('strike'), L('dash'), R.resolve(L('strike'), L('dash')));
  assert.strictEqual(m.tell(0), 'strike'); assert.strictEqual(m.tell(1), 'dash');
  m.record(L('guard'), L('dash'), R.resolve(L('guard'), L('dash')));
  assert.strictEqual(m.tell(0), null);
  assert.strictEqual(m.clashInChapter, 4);
  while (m.clashes.length < 12) m.record(L('guard', -1, false), L('guard', -1, false), R.resolve(L('guard'), L('guard')));
  assert.ok(m.over); assert.strictEqual(m.winner, 0);
});
ok('a tie after 12 goes to sudden death, then a draw after 3 more', () => {
  const m = new R.Match();
  for (let i = 0; i < 12; i++) m.record(L('guard', -1, false), L('guard', -1, false), R.resolve(L('guard'), L('guard')));
  assert.ok(!m.over); assert.ok(m.suddenDeath);
  for (let i = 0; i < 3; i++) m.record(L('guard', -1, false), L('guard', -1, false), R.resolve(L('guard'), L('guard')));
  assert.ok(m.over); assert.strictEqual(m.winner, null);
});
ok('three sharp moves fill the meter; the next win scores 2 and empties it', () => {
  const m = new R.Match();
  for (let i = 0; i < 3; i++) m.record(L('guard', 0.3, true), L('guard', -1, false), R.resolve(L('guard'), L('guard')));
  assert.ok(m.superReady(0)); assert.ok(!m.superReady(1));
  m.record(L('guard', -1, false), L('dash', 0.3, true), R.resolve(L('guard'), L('dash'))); // a loss keeps the meter
  assert.ok(m.superReady(0)); assert.deepStrictEqual(m.score, [0, 1]);
  const rec = m.record(L('strike', 0.3, true), L('dash', -1, false), R.resolve(L('strike'), L('dash')));
  assert.ok(rec.res.super); assert.strictEqual(rec.word, 'SUPER!'); assert.deepStrictEqual(m.score, [2, 1]); assert.strictEqual(m.meter[0], 0);
});
ok('flinching at a fake', () => {
  assert.deepStrictEqual(R.resolve({ move: null, flinch: true }, L('dash')), { winner: 1, kind: 'flinch' });
  const m = new R.Match(); const rec = m.record({ move: null, flinch: true, t: -1 }, L('dash'), R.resolve({ move: null, flinch: true }, L('dash')));
  assert.strictEqual(rec.caption, 'BLUE FLINCHED AT A FAKE! RED SCORES');
});

// Duel flow with a scripted human
function run(duel, human, side = 0, dt = 1 / 60) {
  let time = 0, seenFlash = 0;
  while (!duel.done && time < 600) {
    duel.update(dt); time += dt;
    for (const e of duel.drain()) if (e.type === 'flash') seenFlash = time;
    if (human) human(duel, time, seenFlash);
  }
  return time;
}
ok('sharp lock in the flash, early lock is not sharp', () => {
  const d = new R.Duel({ seed: 3, sides: [{}, { cpu: 'aggro' }] });
  run(d, (d) => { if (d.phase === 'standoff' && d.t > 0.2 && d.clashNo % 2) d.press(0, 'guard'); if (d.phase === 'flash' && d.t > 0.25) d.press(0, 'strike'); });
  for (const c of d.match.clashes) { if (c.a.move === 'guard') assert.ok(!c.a.sharp && c.a.t < 0); if (c.a.move === 'strike') assert.ok(c.a.sharp && c.a.t > 0.2); }
  assert.ok(!d.aborted);
});
ok('pressing during a fake flash is a flinch', () => {
  const d = new R.Duel({ seed: 11, sides: [{}, { cpu: 'patient' }] });
  let flinched = 0, fakes = 0;
  run(d, (d) => { if (d.feintActive && d.t > d.feintAt + 0.2) { if (d.press(0, 'strike')) flinched++; } else if (d.phase === 'flash' && d.t > 0.2) d.press(0, 'guard'); });
  for (const c of d.match.clashes) { if (c.chapter === 0) assert.ok(!c.a.flinch); if (c.a.flinch) fakes++; }
  assert.ok(flinched > 0 && flinched === fakes);
});
ok('a player who never presses is sent back after 3 clashes', () => {
  const d = new R.Duel({ seed: 5, sides: [{}, { cpu: 'patient' }] });
  run(d, null); assert.ok(d.aborted); assert.strictEqual(d.match.clashes.length, 3);
});
ok('only the first pick counts', () => {
  const d = new R.Duel({ seed: 9, sides: [{}, {}] });
  while (d.phase !== 'standoff') d.update(1 / 60);
  assert.ok(d.press(0, 'dash')); assert.ok(!d.press(0, 'strike')); assert.strictEqual(d.locks[0].move, 'dash');
});
console.log(passed + ' tests passed');
