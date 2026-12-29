import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Habit } from './copy';
import { canExcuse, Day, Days, emptyDay, Focus, keyAt, Mark, shiftKey, stockEarned, weekdayOf } from './rules';
import { sampleDays, SAMPLE_HABITS } from './sample';
import { Look, lookAt, sunHere } from './sun';

/**
 * Everything the preview remembers. It lives on this device only: no account,
 * no server, nothing from the live app. (Crews will need the server; see docs/REGIMEN.md.)
 */
export type Regimen = {
  v: 1;
  name: string;
  title: string;
  /** Member number on the card. */
  no: number;
  joined: string;
  habits: Habit[];
  /** 0 is Sunday. At most two. */
  restDays: number[];
  mode: 'auto' | Look;
  days: Days;
  /** Tomorrow's targets, set in the Debrief. */
  next: { for: string; targets: string[] } | null;
  stock: number;
  /** The last card they were shown. A difference means a new one is waiting. */
  stockSeen: number;
  timer: { start: number; planned: number; what?: string } | null;
  /** The last look the home screen had, so the sunset plays once an evening. */
  lastLook: Look;
  /** Preview tool: pretend it's another time. */
  shift: number;
  /** Preview tool: looking at a card that isn't earned. */
  trying?: boolean;
};

const KEY = 'regimen.preview.v1';
let state: Regimen | null = null;
let loaded = false;
let writing: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** The time, including the preview's "pretend it's evening". */
export const nowMs = () => Date.now() + (state?.shift ?? 0);
export const nowDate = () => new Date(nowMs());
export const todayKey = () => keyAt(nowDate());

function write(next: Regimen | null) {
  state = next;
  emit();
  if (writing) clearTimeout(writing);
  writing = setTimeout(() => {
    writing = null;
    (state ? AsyncStorage.setItem(KEY, JSON.stringify(state)) : AsyncStorage.removeItem(KEY)).catch(() => {});
  }, 50);
}

export async function load() {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Regimen) : null;
    if (!loaded && saved?.v === 1) state = settle(saved, keyAt(new Date(Date.now() + saved.shift)));
  } catch {
    // Private windows can refuse storage. The preview still works, it just forgets.
  }
  loaded = true;
  emit();
}

/** Opens today's page, and a blank one for every day nobody showed up. A day's rest flag is fixed once it has begun. */
export function settle(s: Regimen, today: string): Regimen {
  const days = { ...s.days };
  const last = Object.keys(days).filter((k) => k <= today).sort().pop() ?? shiftKey(today, -1);
  let changed = false;
  for (let k = shiftKey(last, 1), n = 0; k <= today && n < 400; k = shiftKey(k, 1), n++) {
    days[k] = emptyDay(s.habits.map((h) => h.id), s.next?.for === k ? s.next.targets : [], k !== s.joined && s.restDays.includes(weekdayOf(k)));
    changed = true;
  }
  const stock = s.trying ? s.stock : Math.max(s.stock, stockEarned(days, today));
  return changed || stock !== s.stock ? { ...s, days, stock } : s;
}

function change(f: (s: Regimen, today: string) => Partial<Regimen>) {
  if (!state) return;
  const today = todayKey();
  const s = settle(state, today);
  write(settle({ ...s, ...f(s, today) }, today));
}
const changeDay = (f: (d: Day) => Partial<Day>) => change((s, today) => ({ days: { ...s.days, [today]: { ...s.days[today], ...f(s.days[today]) } } }));

export function join(name: string, title: string, habits: Habit[]) {
  const today = keyAt(new Date());
  write(
    settle(
      {
        v: 1, name, title, no: 1000 + (Math.floor(Date.now() / 1000) % 9000), joined: today, habits, restDays: [0], mode: 'auto', days: {}, next: null,
        stock: 0, stockSeen: 0, timer: null, lastLook: lookAt(new Date(), sunHere(new Date())), shift: 0,
      },
      today
    )
  );
}

/** A member with four months behind them, so there is something to look at. */
export function joinSample() {
  const today = keyAt(new Date());
  const days = sampleDays(today);
  const stock = stockEarned(days, today);
  write({
    v: 1, name: 'Phantom', title: 'Works nights', no: 427, joined: Object.keys(days).sort()[0], habits: SAMPLE_HABITS, restDays: [0], mode: 'auto', days, next: null,
    stock, stockSeen: stock, timer: null, lastLook: lookAt(new Date(), sunHere(new Date())), shift: 0,
  });
}

export const startOver = () => write(null);

export const act = {
  mark: (id: string, m: Mark | null) =>
    changeDay((d) => {
      const marks = { ...d.marks };
      if (m) marks[id] = m;
      else delete marks[id];
      return { marks };
    }),
  routineTook: (secs: number) => changeDay((d) => (d.secs ? {} : { secs })),
  startTimer: (planned: number, what?: string) => change(() => ({ timer: { start: nowMs(), planned, ...(what ? { what } : {}) } })),
  /** Ends the timer. Minutes past the end don't count, and an unfinished minute doesn't either. */
  endTimer: (): Focus | null => {
    const t = state?.timer;
    if (!t) return null;
    const done = Math.min(t.planned, Math.floor((nowMs() - t.start) / 60000));
    const f: Focus = { planned: t.planned, done, early: done < t.planned, ...(t.what ? { what: t.what } : {}) };
    // It belongs to the day it started on, even when it ends past the turn of the day.
    change((s, today) => {
      const key = s.days[keyAt(new Date(t.start))] ? keyAt(new Date(t.start)) : today;
      return { timer: null, days: { ...s.days, [key]: { ...s.days[key], focus: [...s.days[key].focus, f] } } };
    });
    return f;
  },
  hit: (i: number) => changeDay((d) => ({ targets: d.targets.map((t, k) => (k === i ? { ...t, hit: !t.hit } : t)) })),
  file: (line: string, targets: string[]) =>
    change((s, today) => ({ days: { ...s.days, [today]: { ...s.days[today], line } }, next: { for: shiftKey(today, 1), targets } })),
  work: () => changeDay(() => ({ worked: true })),
  excuse: (key: string) => change((s, today) => (canExcuse(s.days, key, today) ? { days: { ...s.days, [key]: { ...s.days[key], alibi: true } } } : {})),
  seeCard: () => change((s) => ({ stockSeen: s.stock })),
  looked: (lastLook: Look) => state && state.lastLook !== lastLook && change(() => ({ lastLook })),
  settle: () => change(() => ({})),
  /** Habits, name, rest days, light. Today's page follows the new habits; marks already made stay. */
  set: (p: Partial<Pick<Regimen, 'name' | 'title' | 'mode' | 'restDays' | 'habits'>>) =>
    change((s, today) => {
      if (!p.habits) return p;
      const d = s.days[today];
      return { ...p, days: { ...s.days, [today]: { ...d, plan: p.habits.map((h) => h.id) } } };
    }),
  // Preview tools
  pretend: (h: number | null, m = 0) => {
    const t = nowDate(); // stays on the day being pretended
    if (h !== null) t.setHours(h, m, 0, 0);
    change(() => ({ shift: h === null ? 0 : t.getTime() - Date.now() }));
    act.settle();
  },
  nextMorning: () => {
    const t = new Date(shiftKey(todayKey(), 1) + 'T07:02:00');
    change(() => ({ shift: t.getTime() - Date.now() }));
    act.settle();
  },
  tryCard: (stock: number) => change(() => ({ stock, stockSeen: stock, trying: true })),
};

/** The saved state (null: not joined yet) and whether it has been read. */
export function useRegimen(): { s: Regimen | null; ready: boolean } {
  const s = useSyncExternalStore(subscribe, () => state, () => null);
  const ready = useSyncExternalStore(subscribe, () => loaded, () => false);
  return { s, ready };
}

/** The time, refreshed now and then so the screen notices sunset, eight o'clock and a new day. */
export function useNow(every = 20000): Date {
  const [t, setT] = useState(nowDate);
  useEffect(() => {
    const tick = () => setT(nowDate());
    const id = setInterval(tick, every);
    const off = subscribe(tick);
    return () => {
      clearInterval(id);
      off();
    };
  }, [every]);
  return t;
}

export const lookFor = (s: Regimen | null, t: Date): Look => (s && s.mode !== 'auto' ? s.mode : lookAt(t, sunHere(t)));
