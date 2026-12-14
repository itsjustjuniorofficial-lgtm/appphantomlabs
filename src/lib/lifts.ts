import { useCallback, useEffect, useSyncExternalStore } from 'react';
import * as api from './api';

/**
 * Lift tracker: your starting weight and PRs for the lifts in your routine.
 * The first entry for a lift is where you started; the heaviest is your PR
 * (more reps wins a tie). Weights are in pounds.
 */

export type LiftRecord = api.LiftRecord;

export type LiftSummary = {
  start?: LiftRecord;
  pr?: LiftRecord;
  /** Pounds added from the start to the PR. */
  gained: number;
  entries: LiftRecord[];
};

const better = (a: LiftRecord, b: LiftRecord) => a.weight > b.weight || (a.weight === b.weight && a.reps > b.reps);

/** Records come oldest first. */
export function summarize(records: LiftRecord[], lift: string): LiftSummary {
  const entries = records.filter((r) => r.lift.toLowerCase() === lift.toLowerCase());
  const start = entries[0];
  let pr = start;
  for (const r of entries) if (pr && better(r, pr)) pr = r;
  return { start, pr, gained: start && pr ? Math.round((pr.weight - start.weight) * 10) / 10 : 0, entries };
}

/** True if this would beat the current best. */
export function isNewPr(s: LiftSummary, weight: number, reps: number): boolean {
  return !!s.pr && better({ id: '', lift: '', day: '', weight, reps }, s.pr);
}

export function formatLift(r: Pick<LiftRecord, 'weight' | 'reps'>): string {
  return `${Number.isInteger(r.weight) ? r.weight : r.weight.toFixed(1)} lb × ${r.reps}`;
}

// ── Shared between the Gym page and the lift screen ──

type Cache = { records: LiftRecord[]; loaded: boolean; error: string | null; userId?: string };
let cache: Cache = { records: [], loaded: false, error: null };
const listeners = new Set<() => void>();
const emit = (next: Cache) => {
  cache = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useLifts(userId: string | undefined) {
  const state = useSyncExternalStore(subscribe, () => cache);

  const reload = useCallback(async () => {
    try {
      const records = await api.loadLifts();
      emit({ records, loaded: true, error: null, userId });
    } catch (e) {
      emit({ ...cache, loaded: true, error: e instanceof Error ? e.message : 'Couldn’t load your lifts.', userId });
    }
  }, [userId]);

  useEffect(() => {
    if (userId && (cache.userId !== userId || !cache.loaded)) reload();
  }, [userId, reload]);

  const mine = state.userId === userId ? state : { records: [], loaded: false, error: null };
  return {
    records: mine.records,
    loaded: mine.loaded,
    error: mine.error,
    reload,
    async add(r: Omit<LiftRecord, 'id'>) {
      await api.addLift(r);
      await reload();
    },
    async remove(id: string) {
      await api.removeLift(id);
      await reload();
    },
  };
}
