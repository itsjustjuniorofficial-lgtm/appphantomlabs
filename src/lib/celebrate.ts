import type { Rank } from './ranks';

/** Big moments, shown by components/Celebration.tsx from anywhere in the app. */
export type Win = { kind: 'finish'; id: string; title: string; first: boolean; people: number } | { kind: 'rank'; rank: Rank };

const listeners = new Set<(w: Win) => void>();
export function celebrate(w: Win) {
  listeners.forEach((l) => l(w));
}
export function onCelebrate(l: (w: Win) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
