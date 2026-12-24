import { RANKS } from './ranks';
import type { WorkoutDay } from './types';

/**
 * Muscle ranks for the Gym page. Every finished workout adds points to the
 * muscles that day trained: 10 for the main movers, 4 for the helpers. Each
 * muscle climbs the same Iron → Phantom ladder as your account.
 */
export const MUSCLES = [
  'chest',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'upperBack',
  'lats',
  'lowerBack',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  upperBack: 'Upper back & traps',
  lats: 'Lats',
  lowerBack: 'Lower back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
};

export const PRIMARY_POINTS = 10;
export const SECONDARY_POINTS = 4;
/** Points needed for each tier, matching RANKS by index. Any training at all = Iron. */
export const MUSCLE_THRESHOLDS = [0, 20, 50, 90, 140, 200, 280, 380, 500, 650];

type Rule = [test: RegExp, primary: Muscle[], secondary: Muscle[]];

/** First match wins, so specific names come before general ones. */
const RULES: Rule[] = [
  [/finisher|walk|cooldown|stretch|rest\b|practice|bike ride/i, [], []],
  [/calf/i, ['calves'], []],
  [/hamstring (curl|walkout)|leg curl|nordic/i, ['hamstrings'], ['glutes']],
  [/leg extension/i, ['quads'], []],
  [/glute kickback|hip (ab|ad)duction/i, ['glutes'], []],
  [/hip thrust|glute bridge|side-lying leg/i, ['glutes'], ['hamstrings']],
  [/romanian|good morning|deadlift|swing/i, ['hamstrings', 'glutes'], ['lowerBack', 'forearms']],
  [/jump|sprint/i, ['quads', 'glutes'], ['calves', 'hamstrings']],
  [/squat|leg press|lunge|step-up/i, ['quads', 'glutes'], ['hamstrings', 'abs']],
  [/face pull|rear[- ]delt|y-raise|reverse (pec|fly)/i, ['shoulders', 'upperBack'], []],
  [/lateral raise/i, ['shoulders'], []],
  [/shrug/i, ['upperBack'], ['forearms']],
  [/overhead press|shoulder press|military|arnold|pike|landmine|handstand/i, ['shoulders'], ['triceps', 'upperBack']],
  [/chest dip/i, ['chest'], ['triceps', 'shoulders']],
  [/pushdown|extension|dips|kickback|close-grip|diamond|skull|tricep/i, ['triceps'], ['chest', 'shoulders']],
  [/curl|chin-up hold/i, ['biceps'], ['forearms']],
  [/pull-up|pulldown|chin-up|superman/i, ['lats'], ['biceps', 'upperBack', 'forearms']],
  [/row\b|rows\b/i, ['upperBack', 'lats'], ['biceps', 'forearms', 'shoulders']],
  [/side plank|twist|side bend/i, ['obliques'], ['abs']],
  [/knee raise|leg raise|crunch|dead bug|plank|sit-?up|\bab\b|\babs\b/i, ['abs'], ['obliques']],
  [/scap|push-up plus/i, ['chest', 'shoulders'], []],
  [/bench|floor press|push-up|chest press|incline .*press|fly|pec deck|chest throw/i, ['chest'], ['triceps', 'shoulders']],
];

export function musclesForExercise(line: string): { primary: Muscle[]; secondary: Muscle[] } {
  const name = line.split(' · ')[0];
  for (const [test, primary, secondary] of RULES) if (test.test(name)) return { primary, secondary };
  return { primary: [], secondary: [] };
}

/** Muscles a plan day works, from its exercise names (also works for older plans). */
export function musclesForDay(day: WorkoutDay): { primary: Muscle[]; secondary: Muscle[] } {
  const primary = new Set<Muscle>();
  const secondary = new Set<Muscle>();
  for (const line of day.exercises) {
    if (/^(cardio|sauna):/i.test(line.trim())) continue;
    const m = musclesForExercise(line);
    m.primary.forEach((x) => primary.add(x));
    m.secondary.forEach((x) => secondary.add(x));
  }
  // Only cardio: it still works something.
  if (!primary.size && day.exercises.length && day.exercises.every((l) => /^(cardio|sauna):/i.test(l.trim()))) {
    const swim = day.exercises.some((l) => /swim/i.test(l));
    (swim ? (['lats', 'shoulders'] as const) : (['quads', 'calves'] as const)).forEach((x) => primary.add(x));
  }
  // Exercises typed in by hand that we don't recognize: go by the day's name.
  if (!primary.size && day.warmup) {
    const f = day.focus.toLowerCase();
    const guess: Muscle[] = /push/.test(f)
      ? ['chest', 'shoulders', 'triceps']
      : /pull/.test(f)
        ? ['lats', 'upperBack', 'biceps']
        : /leg|lower/.test(f)
          ? ['quads', 'glutes', 'hamstrings']
          : /upper/.test(f)
            ? ['chest', 'lats', 'shoulders']
            : ['quads', 'chest', 'upperBack'];
    guess.forEach((x) => primary.add(x));
  }
  primary.forEach((x) => secondary.delete(x));
  const order = (s: Set<Muscle>) => MUSCLES.filter((m) => s.has(m));
  return { primary: order(primary), secondary: order(secondary) };
}

export type WorkoutLog = { day: string; focus: string; primary: string[]; secondary: string[] };

export function musclePoints(logs: WorkoutLog[]): Record<Muscle, number> {
  const pts = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const l of logs) {
    for (const m of l.primary) if (m in pts) pts[m as Muscle] += PRIMARY_POINTS;
    for (const m of l.secondary) if (m in pts) pts[m as Muscle] += SECONDARY_POINTS;
  }
  return pts;
}

/** Tier index 0..9; -1 means not trained yet. */
export function muscleTier(points: number): number {
  if (points <= 0) return -1;
  let tier = 0;
  MUSCLE_THRESHOLDS.forEach((min, i) => {
    if (points >= min) tier = i;
  });
  return tier;
}

export function muscleRank(points: number) {
  const tier = muscleTier(points);
  if (tier < 0) return { rank: null, next: RANKS[0], toNext: 0, progress: 0 };
  const rank = RANKS[tier];
  const nextMin = MUSCLE_THRESHOLDS[tier + 1];
  const curMin = MUSCLE_THRESHOLDS[tier];
  return {
    rank,
    next: tier + 1 < RANKS.length ? RANKS[tier + 1] : null,
    toNext: nextMin === undefined ? 0 : nextMin - points,
    progress: nextMin === undefined ? 1 : (points - curMin) / (nextMin - curMin),
  };
}

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function todayName(d: Date = new Date()): string {
  return WEEK[d.getDay()];
}
