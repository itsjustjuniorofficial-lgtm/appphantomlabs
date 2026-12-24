import { useEffect, useSyncExternalStore } from 'react';
import { ghostsOf } from './api';
import type { Outfit } from './gear';

/**
 * What other people's ghosts are wearing. Chat, crews and leaderboards show
 * many people at once, so requests made at the same moment go out as one, and
 * answers are remembered for 5 minutes.
 */
const FRESH_MS = 5 * 60 * 1000;
const known = new Map<string, { outfit: Outfit | null; at: number }>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

const tell = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

function ask(id: string) {
  const have = known.get(id);
  if ((have && Date.now() - have.at < FRESH_MS) || waiting.has(id)) return;
  waiting.add(id);
  timer ??= setTimeout(async () => {
    timer = null;
    const ids = [...waiting];
    waiting.clear();
    // Fails until the daily SQL file is run: then nobody has gear, and we don't keep asking.
    const got = await ghostsOf(ids).catch(() => ({}) as Record<string, Outfit>);
    for (const i of ids) known.set(i, { outfit: got[i] ?? null, at: Date.now() });
    tell();
  }, 40);
}

/** Your own ghost changed: show it everywhere right away. */
export function rememberGhost(id: string, outfit: Outfit) {
  known.set(id, { outfit, at: Date.now() });
  tell();
}

/** Someone's outfit, or null while loading or if they wear nothing. */
export function useGhost(userId: string | undefined): Outfit | null {
  const outfit = useSyncExternalStore(
    subscribe,
    () => (userId ? (known.get(userId)?.outfit ?? null) : null),
    () => null
  );
  useEffect(() => {
    if (userId) ask(userId);
  }, [userId]);
  return outfit;
}
