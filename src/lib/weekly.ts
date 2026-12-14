import { addDays, dayKey, startOfDay, startOfWeek } from './dates';
import { xpSince } from './store';
import type { Habit, WeeklyReview, XpEvent } from './types';

/**
 * Which week a review counts for: the Monday of the week that just ended on
 * Sunday. Opening it on Monday (say, from a late tap on the notification)
 * still reviews the week before.
 */
export function reviewWeekKey(today = new Date()): string {
  const monday = today.getDay() === 1 ? addDays(startOfWeek(today), -7) : startOfWeek(today);
  return dayKey(monday);
}

/** Show the "weekly check-in" card on Saturday, Sunday and Monday until it's done. */
export function reviewIsDue(reviews: WeeklyReview[], today = new Date(), joined?: string): boolean {
  // Nothing to look back on yet in your first few days.
  if (joined && today.getTime() - new Date(joined).getTime() < 3 * 24 * 60 * 60 * 1000) return false;
  const day = today.getDay();
  if (day !== 6 && day !== 0 && day !== 1) return false;
  const key = reviewWeekKey(today);
  return !reviews.some((r) => r.weekKey === key);
}

export type HabitWeek = { habit: Habit; done: number; rate: number };

/** Stats for the last 7 days, today included. */
export function weekStats(habits: Habit[], xpLog: XpEvent[], today = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => dayKey(addDays(today, -i)));
  const perHabit: HabitWeek[] = habits.map((habit) => {
    const done = days.filter((d) => habit.completions.includes(d)).length;
    return { habit, done, rate: done / 7 };
  });
  const totalDone = perHabit.reduce((n, h) => n + h.done, 0);
  const completionRate = habits.length ? totalDone / (habits.length * 7) : 0;
  const xp = xpSince(xpLog, startOfDay(addDays(today, -6)));
  const sorted = [...perHabit].sort((a, b) => b.rate - a.rate);
  return { perHabit, completionRate, xp, best: sorted[0], worst: sorted[sorted.length - 1] };
}
