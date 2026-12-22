// Plays many headless matches to check length and fairness.
require('../src/rules.js');
const R = globalThis.Rules;
const dt = 1 / 60;
function play(seed, sides, human) {
  const d = new R.Duel({ seed, sides }); let time = 0; const hr = R.rng(seed * 7 + 1); let plan = null;
  while (!d.done && time < 900) {
    d.update(dt); time += dt;
    for (const e of d.drain()) if (e.type === 'standoff' && human) { plan = human(d, hr); if (d.feintAt != null && plan.at > d.standoffDur && hr() < (human.flinch ?? 0.3)) plan.at = d.feintAt + 0.3; }
    if (plan && !d.locks[0].move && !d.locks[0].flinch && (d.phase === 'standoff' || d.phase === 'flash') && d.timeline >= plan.at) d.press(0, plan.move);
  }
  return { time, d };
}
const humans = {
  casual: (d, r) => ({ move: R.MOVES[Math.floor(r() * 3)], at: r() < 0.6 ? d.standoffDur + 0.35 + r() * 0.3 : 0.3 + r() * (d.standoffDur - 0.4) }),
  spammer: (d) => ({ move: 'strike', at: d.standoffDur + 0.4 }),
  repeater: (d, r) => ({ move: R.MOVES[Math.floor(d.match.clashes.length / 3) % 3], at: d.standoffDur + 0.4 }),
  reader: (d, r) => { // reads the CPU's tell and counters, otherwise random
    const t = d.tells[1]; const m = t && r() < 0.8 ? R.COUNTER[t] : R.MOVES[Math.floor(r() * 3)];
    return { move: m, at: d.standoffDur + 0.3 + r() * 0.15 };
  },
  fast: (d, r) => ({ move: R.MOVES[Math.floor(r() * 3)], at: d.standoffDur + 0.22 + r() * 0.08 })
};
const N = 600;
humans.spammer.flinch = 0.5; humans.fast.flinch = 0.15; humans.reader.flinch = 0.1;
for (const st of Object.keys(R.STYLES)) {
  const row = [];
  for (const [hn, h] of Object.entries(humans)) {
    let win = 0, tsum = 0, tmax = 0, clashes = 0, aborted = 0;
    for (let i = 0; i < N; i++) { const { time, d } = play(i + 1, [{}, { cpu: st }], h); if (d.aborted) aborted++; if (d.match.winner === 0) win++; tsum += time; tmax = Math.max(tmax, time); clashes += d.match.clashes.length; }
    row.push(`${hn} wins ${(100 * win / N).toFixed(0)}% avg ${(tsum / N).toFixed(0)}s max ${tmax.toFixed(0)}s clashes ${(clashes / N).toFixed(1)}${aborted ? ' aborted ' + aborted : ''}`);
  }
  console.log(st.padEnd(8), '\n  ' + row.join('\n  '));
}
// CPU vs CPU
const styles = Object.keys(R.STYLES);
for (const a of styles) for (const b of styles) {
  let w = 0, ts = 0, tm = 0; for (let i = 0; i < 300; i++) { const { time, d } = play(i + 99, [{ cpu: a }, { cpu: b }]); if (d.match.winner === 0) w++; ts += time; tm = Math.max(tm, time); }
  console.log(`${a} vs ${b}: blue ${(100 * w / 300).toFixed(0)}% avg ${(ts / 300).toFixed(0)}s max ${tm.toFixed(0)}s`);
}
