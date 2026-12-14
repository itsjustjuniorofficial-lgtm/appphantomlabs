export type Rank = { tier: number; name: string; minXp: number; color: string };

// 10 ranks, metal and gem tiers. Thresholds are a first pass: tune once real usage data exists.
export const RANKS: Rank[] = [
  { tier: 1, name: 'Iron', minXp: 0, color: '#8A9099' },
  { tier: 2, name: 'Bronze', minXp: 250, color: '#C27C46' },
  { tier: 3, name: 'Silver', minXp: 750, color: '#C9D1DC' },
  { tier: 4, name: 'Gold', minXp: 1500, color: '#F0C23B' },
  { tier: 5, name: 'Platinum', minXp: 3000, color: '#7FE0D6' },
  { tier: 6, name: 'Emerald', minXp: 5000, color: '#34C77B' },
  { tier: 7, name: 'Diamond', minXp: 8000, color: '#72C6FF' },
  { tier: 8, name: 'Master', minXp: 12000, color: '#A86BFF' },
  { tier: 9, name: 'Grandmaster', minXp: 18000, color: '#FF5470' },
  { tier: 10, name: 'Phantom', minXp: 25000, color: '#5B8CFF' },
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
