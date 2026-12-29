import { addDays, dayKey } from '../lib/dates';

/**
 * The rules, with no screens and no storage, so they can be tested.
 *
 *  - A day is worth 0 to 100: Routine 60, Lock In 20 (25 minutes for all of it), Debrief 20.
 *  - The Discipline Score is the average of the last 14 days that count, so a
 *    fully missed day costs about 7 points and is forgotten two weeks later.
 *  - Rest days and Alibis don't count, for or against.
 *  - Card stock is earned by holding a score. It is never taken back.
 */
export type Focus = { planned: number; done: number; early: boolean; what?: string };
export type Mark = 'done' | 'skipped';
export type Day = {
  /** The Routine as it was that day (habit ids). Changing habits later never rewrites the past. */
  plan: string[];
  marks: Record<string, Mark>;
  /** How long the Routine took. */
  secs?: number;
  focus: Focus[];
  /** Set the night before. */
  targets: { text: string; hit: boolean }[];
  /** The honest line. Its being there means the Debrief is done. */
  line?: string;
  rest?: boolean;
  /** They chose to work on a rest day. */
  worked?: boolean;
  alibi?: boolean;
};
export type Days = Record<string, Day>;

export const WINDOW = 14;
export const KEPT = 50;
export const ALIBIS = 2;
export const FOCUS_FULL = 25;
export const PARTS = { routine: 60, focus: 20, debrief: 20 };

/** Days turn over at 4 in the morning, so a Debrief at half past midnight still belongs to the evening. */
export const keyAt = (t: Date) => dayKey(new Date(t.getTime() - 4 * 3600000));
export const shiftKey = (key: string, n: number) => dayKey(addDays(new Date(key + 'T12:00:00'), n));
export const weekdayOf = (key: string) => new Date(key + 'T12:00:00').getDay();

export const emptyDay = (plan: string[], targets: string[] = [], rest = false): Day => ({
  plan,
  marks: {},
  focus: [],
  targets: targets.map((text) => ({ text, hit: false })),
  ...(rest ? { rest: true } : {}),
});

export const doneCount = (d: Day) => d.plan.filter((id) => d.marks[id] === 'done').length;
export const minutesOf = (d: Day) => d.focus.reduce((n, f) => n + f.done, 0);
export const routineOver = (d: Day) => d.plan.every((id) => d.marks[id]);
export const debriefed = (d: Day) => d.line !== undefined;

/** What a day is worth, 0 to 100. */
export function points(d: Day | undefined): number {
  if (!d) return 0;
  const routine = d.plan.length ? doneCount(d) / d.plan.length : 0;
  const focus = Math.min(1, minutesOf(d) / FOCUS_FULL);
  return Math.round(routine * PARTS.routine + focus * PARTS.focus + (debriefed(d) ? PARTS.debrief : 0));
}

const excused = (d: Day | undefined) => !!(d && (d.rest || d.alibi));

/** The score at the end of a given day: the last 14 days that count. Days before someone joined count as 0. */
export function scoreOn(days: Days, key: string): number {
  let sum = 0;
  let n = 0;
  for (let k = key, back = 0; n < WINDOW && back < 60; k = shiftKey(k, -1), back++) {
    if (excused(days[k])) continue;
    sum += points(days[k]);
    n++;
  }
  return Math.round(sum / WINDOW);
}

/** The score now. Today only counts once it helps: nobody wakes up to a lower number because it's 7am. */
export function scoreNow(days: Days, today: string): number {
  return Math.max(scoreOn(days, shiftKey(today, -1)), scoreOn(days, today));
}

/** Days in a row worth at least 50. Rest days and Alibis are stepped over. Today can add to it but never break it. */
export function streakNow(days: Days, today: string): number {
  let n = points(days[today]) >= KEPT && !excused(days[today]) ? 1 : 0;
  for (let k = shiftKey(today, -1); days[k]; k = shiftKey(k, -1)) {
    if (excused(days[k])) continue;
    if (points(days[k]) < KEPT) break;
    n++;
  }
  return n;
}

export function bestStreak(days: Days, today: string): number {
  let best = 0;
  let run = 0;
  for (const k of Object.keys(days).sort()) {
    if (k > today || excused(days[k])) continue;
    run = points(days[k]) >= KEPT ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** Alibis left in the month a day falls in. */
export function alibisLeft(days: Days, key: string): number {
  const month = key.slice(0, 7);
  return Math.max(0, ALIBIS - Object.keys(days).filter((k) => k.startsWith(month) && days[k].alibi).length);
}

/** Only a day that's over, was missed, and is still in the window can be excused. */
export function canExcuse(days: Days, key: string, today: string): boolean {
  const d = days[key];
  return !!d && key < today && key >= shiftKey(today, -WINDOW) && !excused(d) && points(d) < KEPT && alibisLeft(days, key) > 0;
}

export type StockId = 'standard' | 'bone' | 'eggshell' | 'embossed' | 'black' | 'obsidian';
export const STOCKS: { id: StockId; name: string; score: number; days: number; note: string }[] = [
  { id: 'standard', name: 'Standard', score: 0, days: 0, note: 'Office paper. It says what it has to.' },
  { id: 'bone', name: 'Bone', score: 40, days: 7, note: 'Uncoated cotton. The ink sits a little below the surface.' },
  { id: 'eggshell', name: 'Eggshell', score: 55, days: 14, note: 'Fine grain, engraved lettering, one hairline border.' },
  { id: 'embossed', name: 'Embossed', score: 70, days: 30, note: 'The city, pressed in from behind without ink.' },
  { id: 'black', name: 'Black', score: 80, days: 60, note: 'Dyed through. Foil lettering. Gilded edge.' },
  { id: 'obsidian', name: 'Obsidian', score: 90, days: 100, note: 'Not paper at all. Polished until the city shows in it.' },
];

/** How many days in a row, up to now, the score has been at least this high. */
export function heldFor(days: Days, today: string, score: number): number {
  let n = scoreOn(days, today) >= score ? 1 : 0;
  for (let k = shiftKey(today, -1); days[k] && scoreOn(days, k) >= score; k = shiftKey(k, -1)) n++;
  return n;
}

/** The best stock the record has ever earned. */
export function stockEarned(days: Days, today: string): number {
  const keys = Object.keys(days).sort().filter((k) => k <= today);
  const runs = STOCKS.map(() => 0);
  let best = 0;
  for (const k of keys) {
    const s = scoreOn(days, k);
    STOCKS.forEach((stock, i) => {
      runs[i] = s >= stock.score ? runs[i] + 1 : 0;
      if (i > best && runs[i] >= stock.days) best = i;
    });
  }
  return best;
}

export type Thing = 'timer' | 'card' | 'rest' | 'routine' | 'lockin' | 'debrief' | 'idle' | 'night';

/** The one thing to do right now. */
export function thingNow(day: Day, t: Date, more: { timer: boolean; newCard: boolean }): Thing {
  const evening = t.getHours() >= 20 || t.getHours() < 4;
  if (more.timer) return 'timer';
  if (more.newCard) return 'card';
  if (day.rest && !day.worked) return 'rest';
  if (evening) return debriefed(day) ? 'night' : 'debrief';
  if (!routineOver(day)) return 'routine';
  if (minutesOf(day) < FOCUS_FULL) return 'lockin';
  return 'idle';
}
