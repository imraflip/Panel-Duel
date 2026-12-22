import type { MatchRecord } from './types.ts';

// Today's board: player wins first, then the biggest margin, then sharp moves, then who got there first.
// Only the fields it needs, so it also ranks old saves.
export type RankedMatch = Pick<MatchRecord, 'issue' | 'sides' | 'score' | 'winner' | 'sharp' | 'humans'>;

const won = (m: RankedMatch): number => (m.winner === 0 ? 1 : 0);
const margin = (m: RankedMatch): number => m.score[0] - m.score[1];

export function rankList<T extends RankedMatch>(matches: readonly T[]): T[] {
  return matches
    .filter((m) => m.humans === 1 && !m.sides[0].cpu)
    .sort((a, b) => won(b) - won(a) || margin(b) - margin(a) || (b.sharp || 0) - (a.sharp || 0) || a.issue - b.issue);
}
