import type { CheckIn, Plan } from '../types';
import { buildDiet, buildSleep } from './diet';
import { buildWorkout } from './workout';

/**
 * Turns the coach check-in into a full plan: weekly workouts with exercises,
 * sets, reps and rest, plus cardio; daily calories and macros; a food list;
 * meal ideas; swaps; and a
 * bedtime. Rule-based for now; a real AI model can replace this later through
 * the backend.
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
