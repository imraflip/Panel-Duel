import { BAR, STEP, createBand, type Band } from './band.ts';

// The theme tune. Five notes with no half-steps: E G A B D.

// [step in the bar, note, loudness]
export const HOOK: readonly (readonly (readonly [number, number, number?])[])[] = [
  [
    [0, 64],
    [2, 64],
    [3, 67],
    [4, 69, 0.6],
    [8, 71],
    [10, 69],
    [11, 67],
    [12, 64],
  ],
  [
    [0, 71],
    [3, 74],
    [4, 71],
    [6, 69],
    [8, 67, 0.55],
    [11, 64],
    [14, 62],
  ],
  [
    [0, 64],
    [2, 64],
    [3, 67],
    [4, 69],
    [6, 71],
    [8, 76, 0.6],
    [12, 74],
    [14, 71],
  ],
  [
    [0, 74, 0.55],
    [2, 71],
    [4, 69],
    [6, 67],
    [8, 64, 0.65],
  ],
];
const ROOTS = [40, 40, 45, 40];
// Over bars 2 to 7 of the loop: [bar, step, note, steps]
const FLUTE = [
  [2, 0, 76, 8],
  [2, 8, 79, 8],
  [3, 0, 81, 6],
  [3, 6, 79, 4],
  [3, 10, 76, 6],
  [6, 0, 83, 8],
  [6, 8, 81, 8],
  [7, 0, 79, 6],
  [7, 8, 76, 8],
] as const;

export interface BarParts {
  drums?: boolean;
  bass?: boolean;
  hook?: boolean;
  // The hook an octave lower as well.
  low?: boolean;
}

// One bar of the tune, starting at time t.
export function themeBar(band: Band, bar: number, t: number, parts: BarParts): void {
  const i = bar % 4;
  const at = (step: number) => t + step * STEP;
  if (parts.drums) {
    band.taiko(at(0));
    band.taiko(at(7), 0.45);
    if (bar % 2) band.taiko(at(10), 0.6);
    for (const s of [4, 12]) band.rim(at(s));
    for (const s of [2, 6, 9, 14]) band.wood(at(s), s === 14 ? 820 : 1050, 0.16);
  }
  if (parts.bass) {
    const r = ROOTS[i];
    const line = [
      [0, r, 3],
      [3, r + 12, 2],
      [6, r + 7, 2],
      [8, r, 3],
      [11, r + 10, 2],
      [14, r + 7, 2],
    ];
    for (const [s, note, len] of line) band.bass(at(s), note, len * STEP);
  }
  if (parts.hook) {
    for (const [s, note, peak = 0.45] of HOOK[i]) {
      band.pluck(at(s), note, peak);
      if (parts.low) band.pluck(at(s) + 0.012, note - 12, peak * 0.5);
    }
  }
}

export const LOOP_BARS = 8;

// The tune as the game plays it, over and over.
export function themeLoop(ac: BaseAudioContext): void {
  const band = createBand(ac);
  for (let bar = 0; bar < LOOP_BARS; bar++) {
    themeBar(band, bar, bar * BAR, { drums: true, bass: true, hook: true, low: bar >= 4 });
  }
  for (const [bar, step, note, len] of FLUTE) band.flute(bar * BAR + step * STEP, note, len * STEP);
}
