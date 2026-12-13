export type Rank = { tier: number; name: string; minXp: number; color: string };

// 10 ranks. Thresholds are a first pass: tune once real usage data exists.
export const RANKS: Rank[] = [
  { tier: 1, name: 'Initiate', minXp: 0, color: '#6B7896' },
  { tier: 2, name: 'Shade', minXp: 250, color: '#7F8FB5' },
  { tier: 3, name: 'Wisp', minXp: 750, color: '#8FB0FF' },
  { tier: 4, name: 'Specter', minXp: 1500, color: '#6E95FF' },
  { tier: 5, name: 'Wraith', minXp: 3000, color: '#4F7BFF' },
  { tier: 6, name: 'Revenant', minXp: 5000, color: '#3D6BFF' },
  { tier: 7, name: 'Eclipse', minXp: 8000, color: '#7C5CFF' },
  { tier: 8, name: 'Sovereign', minXp: 12000, color: '#A35CFF' },
  { tier: 9, name: 'Apex', minXp: 18000, color: '#D6A64B' },
  { tier: 10, name: 'Phantom', minXp: 25000, color: '#F5C451' },
];

export function rankFor(xp: number): Rank {
  let current = RANKS[0];
  for (const r of RANKS) if (xp >= r.minXp) current = r;
  return current;
}

export function nextRank(xp: number): Rank | null {
  return RANKS.find((r) => r.minXp > xp) ?? null;
}

/** 0..1 progress from the current rank to the next one. */
export function rankProgress(xp: number): number {
  const cur = rankFor(xp);
  const next = nextRank(xp);
  if (!next) return 1;
  return (xp - cur.minXp) / (next.minXp - cur.minXp);
}
