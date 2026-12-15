import { addDays, dayKey, startOfWeek } from './dates';
import type { LiftRecord } from './lifts';

/** One bar: a week (Monday to Sunday) and how many things happened in it. */
export type WeekCount = { start: string; label: string; count: number };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}`;

/** Counts the days (YYYY-MM-DD, repeats count) in each of the last `weeks` weeks, oldest first. */
export function perWeek(days: string[], weeks = 8, today = new Date()): WeekCount[] {
  const first = addDays(startOfWeek(today), -7 * (weeks - 1));
  const out: WeekCount[] = [];
  for (let i = 0; i < weeks; i++) {
    const s = addDays(first, 7 * i);
    out.push({ start: dayKey(s), label: short(s), count: 0 });
  }
  const firstKey = out[0].start;
  for (const d of days) {
    if (d < firstKey) continue;
    let i = out.length - 1;
    while (i > 0 && d < out[i].start) i--;
    out[i].count++;
  }
  return out;
}

/** A lift's heaviest weight on each day it was logged, oldest first. */
export type LiftPoint = { day: string; label: string; weight: number; reps: number };

export function liftPoints(records: LiftRecord[], lift: string): LiftPoint[] {
  const byDay = new Map<string, LiftRecord>();
  for (const r of records) {
    if (r.lift.toLowerCase() !== lift.toLowerCase()) continue;
    const had = byDay.get(r.day);
    if (!had || r.weight > had.weight || (r.weight === had.weight && r.reps > had.reps)) byDay.set(r.day, r);
  }
  return [...byDay.values()]
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
    .map((r) => {
      const [y, m, d] = r.day.split('-').map(Number);
      return { day: r.day, label: short(new Date(y, m - 1, d)), weight: r.weight, reps: r.reps };
    });
}

/** Lifts (from `names`) logged on at least 2 different days, so there's a line to draw. */
export function chartableLifts(records: LiftRecord[], names: string[]): string[] {
  return names.filter((n) => liftPoints(records, n).length >= 2);
}

/** A clean top for the y-axis: 1, 2, 5 or 10 × a power of ten, at least `max`. */
export function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= max) return m * pow;
  return 10 * pow;
}
