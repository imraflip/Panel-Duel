// Plays many matches without drawing, to check their length and fairness.
import { STYLES } from '../src/core/cpu.ts';
import { Duel, type DuelOptions } from '../src/core/duel.ts';
import { COUNTER, MOVES } from '../src/core/moves.ts';
import { rng, type Rng } from '../src/core/rng.ts';
import type { CpuPlan, CpuStyle, Move } from '../src/core/types.ts';

const FRAME = 1 / 60;
const VS_PLAYER = 600;
const VS_CPU = 300;

interface Player {
  // Chance to fall for a fake flash.
  flinch: number;
  plan(d: Duel, r: Rng): CpuPlan;
}

const anyMove = (r: Rng): Move => MOVES[Math.floor(r() * 3)];

const PLAYERS: Record<string, Player> = {
  casual: {
    flinch: 0.3,
    plan: (d, r) => ({
      move: anyMove(r),
      at: r() < 0.6 ? d.standoffDur + 0.35 + r() * 0.3 : 0.3 + r() * (d.standoffDur - 0.4),
    }),
  },
  spammer: { flinch: 0.5, plan: (d) => ({ move: 'strike', at: d.standoffDur + 0.4 }) },
  repeater: {
    flinch: 0.3,
    plan: (d) => ({ move: MOVES[Math.floor(d.match.clashes.length / 3) % 3], at: d.standoffDur + 0.4 }),
  },
  // Counters a move the computer used twice, otherwise random.
  reader: {
    flinch: 0.1,
    plan: (d, r) => {
      const tell = d.tells[1];
      const move = tell && r() < 0.8 ? COUNTER[tell] : anyMove(r);
      return { move, at: d.standoffDur + 0.3 + r() * 0.15 };
    },
  },
  fast: { flinch: 0.15, plan: (d, r) => ({ move: anyMove(r), at: d.standoffDur + 0.22 + r() * 0.08 }) },
};

function play(seed: number, sides: DuelOptions['sides'], player?: Player): { time: number; d: Duel } {
  const d = new Duel({ seed, sides });
  const r = rng(seed * 7 + 1);
  let time = 0;
  let plan: CpuPlan | null = null;
  while (!d.done && time < 900) {
    d.update(FRAME);
    time += FRAME;
    for (const e of d.drain()) {
      if (e.type !== 'standoff' || !player) continue;
      plan = player.plan(d, r);
      if (d.feintAt !== null && plan.at > d.standoffDur && r() < player.flinch) plan.at = d.feintAt + 0.3;
    }
    const open = d.phase === 'standoff' || d.phase === 'flash';
    if (plan && open && d.timeline >= plan.at) d.press(0, plan.move);
  }
  return { time, d };
}

const percent = (n: number, of: number): string => ((100 * n) / of).toFixed(0) + '%';
const styles = Object.keys(STYLES) as CpuStyle[];

for (const style of styles) {
  console.log(style);
  for (const [name, player] of Object.entries(PLAYERS)) {
    const games = Array.from({ length: VS_PLAYER }, (_, i) => play(i + 1, [{}, { cpu: style }], player));
    const sum = (f: (g: { time: number; d: Duel }) => number) => games.reduce((n, x) => n + f(x), 0);
    const wins = percent(
      sum((x) => (x.d.match.winner === 0 ? 1 : 0)),
      VS_PLAYER,
    );
    const avg = (sum((x) => x.time) / VS_PLAYER).toFixed(0);
    const max = Math.max(...games.map((x) => x.time)).toFixed(0);
    const clashes = (sum((x) => x.d.match.clashes.length) / VS_PLAYER).toFixed(1);
    const aborted = sum((x) => (x.d.aborted ? 1 : 0));
    const note = aborted ? ' aborted ' + aborted : '';
    console.log(`   ${name} wins ${wins} avg ${avg}s max ${max}s clashes ${clashes}${note}`);
  }
}
for (const a of styles) {
  for (const b of styles) {
    const games = Array.from({ length: VS_CPU }, (_, i) => play(i + 99, [{ cpu: a }, { cpu: b }]));
    const wins = percent(games.filter((x) => x.d.match.winner === 0).length, VS_CPU);
    const avg = (games.reduce((n, x) => n + x.time, 0) / VS_CPU).toFixed(0);
    const max = Math.max(...games.map((x) => x.time)).toFixed(0);
    console.log(`${a} vs ${b}: blue ${wins} avg ${avg}s max ${max}s`);
  }
}
