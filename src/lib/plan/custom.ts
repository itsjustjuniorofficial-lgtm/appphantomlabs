import type { WorkoutDay } from '../types';
import type { Answers } from './answers';
import type { ReadySplit } from './splits';
import { buildWorkout, doseFor, groupLibrary, isExtra, type MuscleGroup } from './workout';

/**
 * Workouts people make themselves (src/app/workout.tsx). The week built from
 * the check-in, and the Phantom split, are only suggestions to start from.
 */

export const DAY_NAMES: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};
const WEEK = Object.keys(DAY_NAMES);

/** A training day has a warm-up line; days off don't (the plan builder does the same). */
export const isTraining = (d: WorkoutDay) => !!d.warmup;

export function emptyWeek(): WorkoutDay[] {
  return WEEK.map((day) => ({ day, focus: 'Rest', exercises: [] }));
}

/** Nothing made or picked yet. */
export function weekIsEmpty(days: WorkoutDay[]): boolean {
  return !days.some(isTraining);
}

/** The suggested week for someone's check-in answers. */
export function suggestedWeek(a: Answers | null | undefined): WorkoutDay[] {
  return a ? buildWorkout(a).days : [];
}

export function asSplit(days: WorkoutDay[]): ReadySplit {
  return { id: 'suggested', name: 'Your suggested week', tagline: '', needs: '', days, notes: [] };
}

export const sameWeek = (a: WorkoutDay[], b: WorkoutDay[]) =>
  a.length === b.length && a.every((d, i) => d.focus === b[i].focus && d.exercises.join('\n') === b[i].exercises.join('\n'));

/** One row in the workout maker. Cardio and other extras are a single line of text. */
export type Item = { kind: 'lift'; name: string; sets: string; reps: string; rest?: string } | { kind: 'extra'; text: string };

/** "Goblet squat · 3 × 10–12 · rest 90 sec" → a row you can edit. */
export function toItem(line: string): Item {
  if (isExtra(line)) return { kind: 'extra', text: line };
  const [name, dose = '', ...rest] = line.split(' · ');
  const m = /^\s*(\d+(?:[–-]\d+)?)\s*[×x]\s*(.+)$/.exec(dose);
  return { kind: 'lift', name, sets: m ? m[1] : '', reps: m ? m[2] : dose, rest: rest.join(' · ') || undefined };
}

const clean = (t: string, max: number) => t.replace(/[·\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function toLine(i: Item): string {
  if (i.kind === 'extra') return i.text;
  const sets = clean(i.sets, 5);
  const reps = clean(i.reps, 80);
  const dose = sets && reps ? `${sets} × ${reps}` : sets ? `${sets} sets` : reps;
  return [i.name, dose, i.rest].filter(Boolean).join(' · ');
}

/** A new row for an exercise, with sets and reps that suit their goal. */
export function newItem(name: string, index: number, a: Answers): Item {
  return toItem(`${name} · ${doseFor(a, Math.max(index, 1), name)}`);
}

export const CARDIO = ['Running', 'Biking', 'StairMaster', 'Incline walk', 'Swimming', 'Jump rope', 'Rowing', 'Sports'] as const;
export function cardioItem(name: string, minutes = 20): Item {
  return { kind: 'extra', text: `Cardio: ${name} · ${minutes} min` };
}

export const MAX_EXERCISES = 12;
const WARMUP = '5 min easy cardio, then 1–2 light sets of your first exercise';
const CARDIO_WARMUP = 'First 5 min easy, then pick it up';

/** The finished day. No exercises means a rest day. */
export function makeDay(day: string, title: string, items: Item[], old?: WorkoutDay): WorkoutDay {
  if (!items.length) return { day, focus: 'Rest', exercises: [] };
  const lines = items.map(toLine);
  const onlyCardio = lines.every((l) => l.startsWith('Cardio:'));
  const kept = old?.warmup && old.warmup !== WARMUP && old.warmup !== CARDIO_WARMUP ? old.warmup : null;
  return { day, focus: clean(title, 40) || `${DAY_NAMES[day]} workout`, exercises: lines, warmup: kept ?? (onlyCardio ? CARDIO_WARMUP : WARMUP) };
}

/** Common gym exercises the plan builder doesn't use, for people making their own. */
export const MORE_EXERCISES: Record<MuscleGroup, string[]> = {
  Chest: ['Machine chest press', 'Incline barbell bench press', 'Pec deck', 'Chest dips'],
  Back: ['T-bar row', 'Machine row', 'Straight-arm pulldown', 'Shrugs'],
  Shoulders: ['Machine shoulder press', 'Arnold press', 'Reverse pec deck'],
  Arms: ['Hammer curl', 'Preacher curl', 'Barbell curl', 'Skull crushers'],
  Legs: ['Leg extension', 'Hack squat', 'Front squat', 'Smith machine squat'],
  'Glutes & hamstrings': ['Deadlift', 'Seated hamstring curl', 'Cable glute kickback', 'Hip abduction machine'],
  Abs: ['Crunches', 'Lying leg raises', 'Russian twists', 'Ab wheel'],
  Calves: ['Seated calf raises'],
};

/** Exercises to pick from: a muscle group, or a search over all of them. What fits their gear comes first. */
export function findExercises(query: string, group: MuscleGroup | null, a: Answers, taken: string[] = []): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = words.length || !group ? (Object.keys(MORE_EXERCISES) as MuscleGroup[]) : [group];
  const have = new Set(taken.map((t) => t.toLowerCase()));
  const out: string[] = [];
  const rows = groups.flatMap((g) => {
    const { fits, others } = groupLibrary(g, a);
    return [...fits.map((name) => ({ name, at: 0 })), ...MORE_EXERCISES[g].map((name) => ({ name, at: 1 })), ...others.map((name) => ({ name, at: 2 }))];
  });
  for (const r of rows.sort((x, y) => x.at - y.at)) {
    const n = r.name.toLowerCase();
    if (have.has(n) || !words.every((w) => n.includes(w))) continue;
    have.add(n);
    out.push(r.name);
  }
  return out;
}
