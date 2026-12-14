/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

/** Monday 00:00 of the current week. */
export function startOfWeek(d: Date = new Date()): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - offset);
  return copy;
}

export function startOfMonth(d: Date = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function startOfDay(d: Date = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Consecutive days ending today (or yesterday, if today isn't done yet). */
export function currentStreak(completions: string[]): number {
  const set = new Set(completions);
  let cursor = new Date();
  if (!set.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  while (set.has(dayKey(cursor))) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function bestStreak(completions: string[]): number {
  const days = [...new Set(completions)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    if (prev && dayKey(addDays(new Date(prev + 'T12:00:00'), 1)) === d) run++;
    else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function greeting(d: Date = new Date()): string {
  const h = d.getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Age on a given day from a YYYY-MM-DD birthdate. */
export function ageOn(birthdate: string, today = new Date()): number {
  const [y, m, d] = birthdate.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--;
  return age;
}

/** "Dec ’26": month and short year, unambiguous next to a day of the month. */
export function monthYear(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { month: 'short' })} ’${String(d.getFullYear()).slice(-2)}`;
}

/** Monday (YYYY-MM-DD) of the week a day falls in. */
function mondayOf(day: string): string {
  const d = new Date(day + 'T12:00:00');
  return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
}

export type Streak = {
  /** Days in a row you did something. */
  days: number;
  /** True if this week's streak freeze hasn't been used yet. */
  freezeReady: boolean;
  /** Missed days that a freeze covered. */
  frozen: string[];
};

/**
 * The app-wide streak: days in a row you did *something* (a habit, a workout
 * or a quest). Today is "in progress" until midnight. Once a week (Mon–Sun) a
 * single missed day is covered by a streak freeze, if you were active the day
 * before it. Must match public.streak_of() in the social migration.
 */
export function streakOf(activeDays: string[], today: string = dayKey()): Streak {
  const set = new Set(activeDays);
  const usedWeeks = new Set<string>();
  const frozen: string[] = [];
  const prev = (day: string) => dayKey(addDays(new Date(day + 'T12:00:00'), -1));
  let cur = set.has(today) ? today : prev(today);
  let days = 0;
  for (;;) {
    if (set.has(cur)) {
      days++;
      cur = prev(cur);
    } else if (!usedWeeks.has(mondayOf(cur)) && set.has(prev(cur))) {
      usedWeeks.add(mondayOf(cur));
      frozen.push(cur);
      cur = prev(cur);
    } else break;
  }
  return { days, freezeReady: !usedWeeks.has(mondayOf(today)), frozen };
}
