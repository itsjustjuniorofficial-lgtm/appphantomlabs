import type { CheckIn } from '../types';

export type Answers = Partial<CheckIn>;

/** An answer as text ("" if missing). Lists are joined with commas. */
export function str(a: Answers, key: string): string {
  const v = a[key];
  return Array.isArray(v) ? v.join(', ') : (v ?? '');
}

/** An answer as a list (a single answer becomes a one-item list). */
export function list(a: Answers, key: string): string[] {
  const v = a[key];
  if (Array.isArray(v)) return v;
  return v ? [v] : [];
}

/** True if any of the words appear in the answer (case-insensitive, whole-ish words). */
export function mentions(text: string, words: string[]): boolean {
  const t = text.toLowerCase();
  return words.some((w) => new RegExp(`(^|[^a-z])${w}`, 'i').test(t));
}

/** First number in a typed answer, e.g. "about 45 min" -> 45. */
export function firstNumber(text: string): number | null {
  const m = text.match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** Answers from before the long check-in (sleep hours etc.) still read sensibly. */
export const LEGACY_LABELS: Record<string, string> = {
  sleep: 'Sleep (hours)',
  eating: 'Eating',
  workouts: 'Workouts',
  trainingSpot: 'Trains at',
  focusAreas: 'Working on',
  bigGoal: '90-day goal',
};

/**
 * The fitness goal, in more detail than the workout needs. "Build muscle &
 * stay lean" is a lean bulk; "Get lean & vascular" is a cut (a slow one, or
 * none at all, for under-18s).
 */
export type FitnessGoal = 'muscle' | 'leanMuscle' | 'shred' | 'fat' | 'strength' | 'athletic' | 'health';

export function fitnessGoalOf(a: Answers): FitnessGoal {
  const g = str(a, 'fitnessGoal').toLowerCase();
  const muscle = /muscle|bulk|bigger|size|gain|mass/.test(g);
  const lean = /lean|shred|vascular|veins|defined|ripped|cut|abs/.test(g);
  if (muscle && lean) return 'leanMuscle';
  if (muscle) return 'muscle';
  if (/vascular|veins|shred|ripped|defined|lean/.test(g)) return 'shred';
  if (/fat|lose|weight|cut|abs|slim/.test(g)) return 'fat';
  if (/strong|strength|powerlift/.test(g)) return 'strength';
  if (/athlet|sport|fast|speed|jump|explos/.test(g)) return 'athletic';
  return 'health';
}
