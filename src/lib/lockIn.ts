import type { IconName } from '../components/ui';
import type { Difficulty, Habit } from './types';

/**
 * The 30-day Lock In: pick a few of your habits, and every day you finish all
 * of them fills one of 30 squares. A missed day costs nothing. The rules live
 * in lock_in_mark() in 20261228000000_lock_in.sql.
 */
export const LOCK_IN_DAYS = 30;
export const LOCK_IN_XP = 300;
export const LOCK_IN_MAX_HABITS = 5;

export type LockIn = {
  startedOn: string;
  finishedAt: string | null;
  habitIds: string[];
  /** The days that filled a square, oldest first. */
  days: string[];
};

/** `now` is the one that's on, or the last one finished. */
export type LockInInfo = { now: LockIn | null; finished: number };

export type LockInView = {
  state: 'none' | 'on' | 'finished';
  /** Squares filled, today included. */
  filled: number;
  /** Picked habits that still exist. */
  habits: Habit[];
  doneToday: number;
  todayFilled: boolean;
};

/** What to show, with today's taps counted right away (the server catches up a moment later). */
export function lockInView(info: LockInInfo | null, habits: Habit[], today: string): LockInView {
  const now = info?.now;
  if (!now) return { state: 'none', filled: 0, habits: [], doneToday: 0, todayFilled: false };
  const picked = now.habitIds.flatMap((id) => habits.find((h) => h.id === id) ?? []);
  const doneToday = picked.filter((h) => h.completions.includes(today)).length;
  if (now.finishedAt) return { state: 'finished', filled: LOCK_IN_DAYS, habits: picked, doneToday, todayFilled: true };
  const todayFilled = picked.length > 0 && doneToday === picked.length;
  const before = now.days.filter((d) => d !== today).length;
  return { state: 'on', filled: Math.min(LOCK_IN_DAYS, before + (todayFilled ? 1 : 0)), habits: picked, doneToday, todayFilled };
}

export function lockInText(v: LockInView): string {
  if (v.state === 'finished') return `All ${LOCK_IN_DAYS} days done. That’s who you are now.`;
  if (!v.habits.length) return 'You deleted the habits you picked. Pick new ones, your squares stay.';
  const left = LOCK_IN_DAYS - v.filled;
  if (v.todayFilled) return left === 1 ? 'Today is locked in. One more day!' : `Today is locked in. ${left} to go.`;
  const need = v.habits.length - v.doneToday;
  return v.doneToday === 0
    ? `Do your ${v.habits.length === 1 ? 'habit' : `${v.habits.length} habits`} to fill today’s square.`
    : `${need} more habit${need === 1 ? '' : 's'} to fill today’s square.`;
}

export type LockInIdea = { title: string; icon: IconName; difficulty: Difficulty };

/** Ideas for people who don't have the habit yet. Nothing about food limits, weight or looks. */
export const LOCK_IN_IDEAS: { group: string; items: LockInIdea[] }[] = [
  {
    group: 'Gym and moving',
    items: [
      { title: 'Lift weights or do push-ups', icon: 'barbell-outline', difficulty: 'hard' },
      { title: '30-minute walk', icon: 'walk-outline', difficulty: 'medium' },
      { title: '10 min of stretching', icon: 'body-outline', difficulty: 'easy' },
    ],
  },
  {
    group: 'Less phone',
    items: [
      { title: 'No phone for the first hour', icon: 'phone-portrait-outline', difficulty: 'medium' },
      { title: '2 hours with no scrolling', icon: 'hourglass-outline', difficulty: 'medium' },
      { title: 'Phone out of my room at night', icon: 'moon-outline', difficulty: 'hard' },
    ],
  },
  {
    group: 'Everyday',
    items: [
      { title: 'In bed by 11pm', icon: 'bed-outline', difficulty: 'medium' },
      { title: 'Read 10 pages', icon: 'book-outline', difficulty: 'medium' },
      { title: 'Homework or work before games', icon: 'school-outline', difficulty: 'medium' },
    ],
  },
];
