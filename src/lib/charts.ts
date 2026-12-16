import { addDays, dayKey, startOfWeek } from './dates';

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

/** A clean top for the y-axis: 1, 2, 5 or 10 × a power of ten, at least `max`. */
export function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= max) return m * pow;
  return 10 * pow;
}
