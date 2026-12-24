import type { CheckIn, Plan } from '../types';
import { emptyWeek } from './custom';
import { buildDiet, buildSleep } from './diet';
import { buildWorkout } from './workout';

/**
 * Turns the coach check-in into a full plan: weekly workouts with exercises,
 * sets, reps and rest, plus cardio; daily calories and macros; a food list;
 * meal ideas; swaps; and a
 * bedtime. All rules, no AI.
 */
export function buildPlan(c: CheckIn, age: number | null): Plan {
  const workout = buildWorkout(c);
  const diet = buildDiet(c, age);
  const basedOn = [...workout.basedOn];
  const style = c.dietStyle;
  if (Array.isArray(style)) basedOn.push(...style.filter((s) => !/everything/i.test(s)));
  return {
    basedOn,
    workout: workout.days,
    workoutNotes: workout.notes,
    diet,
    sleep: buildSleep(c, age),
  };
}

/**
 * A new plan after a check-in. The week of workouts is the person's own, so it
 * stays as it is (empty for someone new); the built week is only a suggestion
 * on the Gym page (lib/plan/custom.ts).
 */
export function rebuildPlan(c: CheckIn, age: number | null, current: Plan | null): Plan {
  const { workout: _suggested, workoutNotes: _notes, ...next } = buildPlan(c, age);
  if (!current) return { ...next, workout: emptyWeek() };
  const { workout, workoutNotes, routine } = current;
  return { ...next, workout, ...(workoutNotes ? { workoutNotes } : null), ...(routine ? { routine } : null) };
}
