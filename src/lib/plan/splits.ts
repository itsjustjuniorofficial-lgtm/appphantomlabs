import type { Plan, WorkoutDay } from '../types';
import { sameWeek } from './custom';

/**
 * Ready-made routines anyone can switch to from the Gym page. Switching
 * keeps your own week in `plan.routine.previous`, so you can switch back.
 * Exercise lines use the same "Name · sets × reps · rest" format as the
 * plan builder, so muscle ranks and Edit work on them.
 */
export type ReadySplit = {
  id: string;
  name: string;
  /** One line under the name. */
  tagline: string;
  /** What you need to run it. */
  needs: string;
  days: WorkoutDay[];
  notes: string[];
};

const UPPER_WARMUP =
  '5 min easy cardio, 10 arm circles each way, 10 band pull-aparts or scap push-ups, then 2 light sets of the first exercise';
const LOWER_WARMUP = '5 min easy cardio, 10 leg swings each side, 10 bodyweight squats, then 2 light sets of the first exercise';
const SAUNA = 'Sauna: 10–15 min after your cardio. Drink water before and after; get out if you feel dizzy';

export const PHANTOM_SPLIT: ReadySplit = {
  id: 'phantom',
  name: 'The Phantom split',
  tagline: 'The week the Phantom Labs founder runs: 4 lifting days, 2 cardio and sauna days, Sunday off.',
  needs: 'Made for a gym: barbells, dumbbells, cables, a leg press, a pull-up bar and a pool. No pool? Swap Friday’s swim for any cardio you like.',
  days: [
    {
      day: 'Mon',
      focus: 'Upper A: back, chest, shoulders, arms',
      warmup: UPPER_WARMUP,
      minutes: 90,
      exercises: [
        'Pull-ups · 4 × 6–8 · rest 2 min',
        'Incline dumbbell press · 3 × 8–10 · rest 2 min',
        'Wide-grip cable row · 3 × 8–10 · rest 90 sec',
        'Dumbbell lateral raise · 4 × 12–15 · rest 60 sec',
        'Incline dumbbell curl · 3 × 10–12 · rest 60 sec',
        'Triceps extension · 3 × 10–12 · rest 60 sec',
        'Cardio: StairMaster 30 min at a steady pace',
      ],
    },
    {
      day: 'Tue',
      focus: 'Legs & abs',
      warmup: LOWER_WARMUP,
      minutes: 70,
      exercises: [
        'Hex bar squat · 4 × 6–8 · rest 2–3 min',
        'Romanian deadlift · 3 × 8–10 · rest 2 min',
        'Leg press · 3 × 8–10 · rest 2 min',
        'Hamstring curl · 3 × to failure · rest 90 sec',
        'Weighted crunch · 4 × 12 · rest 60 sec',
        'Leg raises (hanging from a bar, or seated) · 4 × 12 · rest 60 sec',
      ],
    },
    {
      day: 'Wed',
      focus: 'Run & sauna',
      exercises: ['Cardio: run 30 min at an easy pace (you can still talk)', SAUNA],
    },
    {
      day: 'Thu',
      focus: 'Upper B: shoulders, chest, back, arms',
      warmup: UPPER_WARMUP,
      minutes: 75,
      exercises: [
        'Barbell overhead press · 4 × 6–8 · rest 2 min',
        'Barbell bench press · 3 × 6–8 · rest 2 min',
        'Seated cable row (close grip) · 3 × 8–10 · rest 90 sec',
        'Rear-delt fly · 4 × 12–15 · rest 60 sec',
        'Hammer curl · 3 × 10–12 · rest 60 sec',
        'Cable triceps pushdown · 3 × 10–12 · rest 60 sec',
        'Lat pulldown (wide grip, then close grip) · 3 × 10–12 each grip · rest 90 sec',
      ],
    },
    {
      day: 'Fri',
      focus: 'Swim & sauna',
      exercises: ['Cardio: swim 30 min of easy laps (no pool? any cardio you like)', SAUNA],
    },
    {
      day: 'Sat',
      focus: 'Bodyweight & athletic',
      warmup: '5 min easy jog, 10 leg swings each side, 10 arm circles each way, 10 scap push-ups',
      minutes: 60,
      exercises: [
        'Dips · 3 × 10–15 · rest 90 sec',
        'Push-ups · 3 × 20 · rest 60 sec',
        'Pull-ups · 3 × 12 (band or assisted machine until you can) · rest 90 sec',
        'Box jumps (step down) · 3 × 10 · rest 90 sec',
        'Handstand holds (against a wall) · 10 min of practice, rest when you need it',
        'Sprints: 20 min. Sprint 20–30 sec, walk back, repeat',
      ],
    },
    {
      day: 'Sun',
      focus: 'Rest',
      exercises: ['Full rest. Sleep in, eat well, and look over next week’s plan'],
    },
  ],
  notes: [
    'Upper body twice a week (Mon and Thu), legs and abs on Tuesday, and a bodyweight and athletic day on Saturday. Every muscle gets hit about twice a week.',
    'First lifts heavy (6–8 reps), the rest moderate (8–15). End each set 1–2 reps short of failure, except where it says "to failure".',
    'Progress: when you hit the top of the rep range on every set, add a little weight next time (2.5–5 lb on dumbbells, 5–10 lb on a barbell).',
    'Cardio: StairMaster after Monday’s lift, an easy run Wednesday, a swim Friday and sprints Saturday. Easy means you can still talk.',
    'Sauna: 10–15 min is plenty. Skip it if you’re sick or feel off, and never use it to sweat out weight.',
    'Box jumps: jump up, step down. Handstands: against a wall, and come down by stepping off to the side.',
    'Brand new to lifting? Start with 3 sets of everything for the first month, and use the assisted pull-up machine.',
    'Something hurts? Skip it and pick a different exercise. Sharp pain means stop. See a doctor if it keeps hurting.',
  ],
};

export const READY_SPLITS: ReadySplit[] = [PHANTOM_SPLIT];

export function splitById(id: string | undefined): ReadySplit | undefined {
  return READY_SPLITS.find((s) => s.id === id);
}

/** Training days (the ones with a warm-up), like the Gym page counts them. */
export function liftingDays(split: ReadySplit): number {
  return split.days.filter((d) => !!d.warmup).length;
}

/** Your plan with the split's week in place. Your own week is kept to switch back to. */
export function applySplit(plan: Plan, split: ReadySplit): Plan {
  // On an untouched ready-made week: the one worth keeping is from before it.
  const untouched = plan.routine && READY_SPLITS.some((s) => sameWeek(s.days, plan.workout));
  const previous = (untouched ? plan.routine?.previous : undefined) ?? { workout: plan.workout, workoutNotes: plan.workoutNotes };
  return {
    ...plan,
    workout: JSON.parse(JSON.stringify(split.days)) as WorkoutDay[],
    workoutNotes: [...split.notes],
    routine: { id: split.id, name: split.name, previous },
  };
}

/** Your plan back on the week you had before switching. */
export function leaveSplit(plan: Plan): Plan {
  if (!plan.routine) return plan;
  const { routine, ...rest } = plan;
  return { ...rest, workout: routine.previous.workout, workoutNotes: routine.previous.workoutNotes };
}
