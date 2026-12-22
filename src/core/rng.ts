export type Rng = () => number;

// Seeded random numbers from 0 up to 1. The same seed always gives the same match.
export function rng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
