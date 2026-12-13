import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildPlan, buildStarterGoal, buildStarterHabits, habitFrom, STRETCH_HABITS } from './coach';
import { dayKey } from './dates';
import { SEED_MESSAGES } from './sampleData';
import {
  MAX_HABIT_CHANGES_PER_DAY,
  XP_BY_DIFFICULTY,
  XP_GOAL_COMPLETE,
  XP_MILESTONE,
  XP_PERFECT_DAY,
  XP_WEEKLY_REVIEW,
  type ChatMessage,
  type CheckIn,
  type Difficulty,
  type Goal,
  type Habit,
  type Plan,
  type User,
  type WeeklyReview,
  type XpEvent,
} from './types';
import { uid } from './uid';

/**
 * All app data lives here for now and is saved on the phone. When the
 * Supabase backend is added, these actions become API calls and the shape of
 * the data stays the same.
 */
type State = {
  user: User | null;
  checkIn: CheckIn | null;
  habits: Habit[];
  goals: Goal[];
  plan: Plan | null;
  xpLog: XpEvent[];
  messages: ChatMessage[];
  hiddenMessageIds: string[];
  /** `${habitId}:${YYYY-MM-DD}` -> times checked/unchecked that day */
  habitChanges: Record<string, number>;
  weeklyReviews: WeeklyReview[];
  weeklyReminder: boolean;
};

const EMPTY: State = {
  user: null,
  checkIn: null,
  habits: [],
  goals: [],
  plan: null,
  xpLog: [],
  messages: SEED_MESSAGES,
  hiddenMessageIds: [],
  habitChanges: {},
  weeklyReviews: [],
  weeklyReminder: false,
};

const STORAGE_KEY = 'phantom-labs:v1';

export type ToggleResult = 'done' | 'undone' | 'needs-photo' | 'too-many' | 'missing';

export type ReviewInput = {
  weekKey: string;
  feeling: string;
  adjustment: string;
  note?: string;
  xpThisWeek: number;
  completionRate: number;
  removeHabitIds: string[];
  addHabitTitles: string[];
};

type Store = State & {
  ready: boolean;
  totalXp: number;
  signIn: (u: User) => void;
  signOut: () => void;
  updateProfile: (p: Partial<Pick<User, 'avatarUri' | 'bio'>>) => void;
  completeCheckIn: (c: CheckIn) => void;
  /** Check or uncheck a habit for today. Photo-proof habits need `photoUri` to be checked. */
  toggleHabit: (id: string, photoUri?: string) => ToggleResult;
  habitChangesLeft: (id: string) => number;
  addHabit: (title: string, difficulty: Difficulty, proofPrompt?: string) => void;
  removeHabit: (id: string) => void;
  addGoal: (title: string, milestones: string[]) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;
  removeGoal: (id: string) => void;
  postMessage: (text: string, rankName: string) => void;
  hideMessage: (id: string) => void;
  submitWeeklyReview: (r: ReviewInput) => void;
  setWeeklyReminder: (on: boolean) => void;
};

const Ctx = createContext<Store | null>(null);

function xpEvent(amount: number, reason: string, ref?: string): XpEvent {
  return { id: uid(), ts: new Date().toISOString(), amount, reason, ref };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setStateRaw] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);
  // Latest state, so actions can check rules and return a result right away.
  const ref = useRef(state);

  const setState = useCallback((fn: (s: State) => State) => {
    ref.current = fn(ref.current);
    setStateRaw(ref.current);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          ref.current = { ...EMPTY, ...JSON.parse(raw) };
          setStateRaw(ref.current);
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const signIn = useCallback((user: User) => setState((s) => ({ ...s, user })), [setState]);

  const signOut = useCallback(() => setState(() => EMPTY), [setState]);

  const updateProfile = useCallback(
    (p: Partial<Pick<User, 'avatarUri' | 'bio'>>) => setState((s) => (s.user ? { ...s, user: { ...s.user, ...p } } : s)),
    [setState]
  );

  const completeCheckIn = useCallback(
    (checkIn: CheckIn) => {
      setState((s) => {
        const firstTime = s.checkIn === null;
        return {
          ...s,
          checkIn,
          plan: buildPlan(checkIn),
          habits: firstTime ? buildStarterHabits(checkIn) : s.habits,
          goals: firstTime ? [buildStarterGoal(checkIn)] : s.goals,
          xpLog: firstTime ? [...s.xpLog, xpEvent(50, 'Finished your first check-in')] : s.xpLog,
        };
      });
    },
    [setState]
  );

  const habitChangesLeft = useCallback(
    (id: string) => MAX_HABIT_CHANGES_PER_DAY - (ref.current.habitChanges[`${id}:${dayKey()}`] ?? 0),
    []
  );

  const toggleHabit = useCallback(
    (id: string, photoUri?: string): ToggleResult => {
      const s = ref.current;
      const today = dayKey();
      const target = s.habits.find((h) => h.id === id);
      if (!target) return 'missing';
      const changeKey = `${id}:${today}`;
      if ((s.habitChanges[changeKey] ?? 0) >= MAX_HABIT_CHANGES_PER_DAY) return 'too-many';
      const doneBefore = target.completions.includes(today);
      if (!doneBefore && target.proofPrompt && !photoUri) return 'needs-photo';

      setState((s) => {
        const habits = s.habits.map((h) => {
          if (h.id !== id) return h;
          const proofs = { ...(h.proofs ?? {}) };
          if (doneBefore) delete proofs[today];
          else if (photoUri) proofs[today] = photoUri;
          return {
            ...h,
            proofs,
            completions: doneBefore ? h.completions.filter((d) => d !== today) : [...h.completions, today],
          };
        });

        let xpLog = s.xpLog;
        const perfectRef = `perfect:${today}`;
        if (doneBefore) {
          // Undo: take back the XP (and the perfect-day bonus if it was earned).
          xpLog = xpLog.filter((e) => !(e.ref === `habit:${id}:${today}` || e.ref === perfectRef));
        } else {
          xpLog = [...xpLog, xpEvent(XP_BY_DIFFICULTY[target.difficulty], target.title, `habit:${id}:${today}`)];
          const allDone = habits.every((h) => h.completions.includes(today));
          if (allDone && !xpLog.some((e) => e.ref === perfectRef)) {
            xpLog = [...xpLog, xpEvent(XP_PERFECT_DAY, 'Perfect day: every habit done', perfectRef)];
          }
        }
        return {
          ...s,
          habits,
          xpLog,
          habitChanges: { ...s.habitChanges, [changeKey]: (s.habitChanges[changeKey] ?? 0) + 1 },
        };
      });
      return doneBefore ? 'undone' : 'done';
    },
    [setState]
  );

  const addHabit = useCallback(
    (title: string, difficulty: Difficulty, proofPrompt?: string) => {
      const h = habitFrom({
        title: title.trim(),
        icon: proofPrompt ? 'camera-outline' : 'checkmark-circle-outline',
        difficulty,
        proofPrompt,
      });
      setState((s) => ({ ...s, habits: [...s.habits, h] }));
    },
    [setState]
  );

  const removeHabit = useCallback((id: string) => setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) })), [setState]);

  const addGoal = useCallback(
    (title: string, milestones: string[]) => {
      const g: Goal = {
        id: uid(),
        title: title.trim(),
        createdAt: new Date().toISOString(),
        milestones: milestones.filter((m) => m.trim()).map((m) => ({ id: uid(), title: m.trim(), done: false })),
      };
      setState((s) => ({ ...s, goals: [...s.goals, g] }));
    },
    [setState]
  );

  const toggleMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      setState((s) => {
        let xpLog = s.xpLog;
        const goals = s.goals.map((g) => {
          if (g.id !== goalId) return g;
          const milestones = g.milestones.map((m) => (m.id === milestoneId ? { ...m, done: !m.done } : m));
          const changed = milestones.find((m) => m.id === milestoneId);
          const mRef = `milestone:${milestoneId}`;
          const gRef = `goal:${goalId}`;
          xpLog = changed?.done
            ? [...xpLog, xpEvent(XP_MILESTONE, `Milestone: ${changed.title}`, mRef)]
            : xpLog.filter((e) => e.ref !== mRef);

          const complete = milestones.length > 0 && milestones.every((m) => m.done);
          if (complete && !g.completedAt) {
            xpLog = [...xpLog, xpEvent(XP_GOAL_COMPLETE, `Goal complete: ${g.title}`, gRef)];
            return { ...g, milestones, completedAt: new Date().toISOString() };
          }
          if (!complete && g.completedAt) {
            xpLog = xpLog.filter((e) => e.ref !== gRef);
            return { ...g, milestones, completedAt: undefined };
          }
          return { ...g, milestones };
        });
        return { ...s, goals, xpLog };
      });
    },
    [setState]
  );

  const removeGoal = useCallback((id: string) => setState((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== id) })), [setState]);

  const postMessage = useCallback(
    (text: string, rankName: string) => {
      setState((s) => ({
        ...s,
        messages: [
          ...s.messages,
          { id: uid(), author: s.user?.username ?? 'you', rank: rankName, text: text.trim(), ts: new Date().toISOString(), mine: true },
        ],
      }));
    },
    [setState]
  );

  const hideMessage = useCallback((id: string) => setState((s) => ({ ...s, hiddenMessageIds: [...s.hiddenMessageIds, id] })), [setState]);

  const submitWeeklyReview = useCallback(
    (r: ReviewInput) => {
      setState((s) => {
        const removed = s.habits.filter((h) => r.removeHabitIds.includes(h.id)).map((h) => h.title);
        const added = STRETCH_HABITS.filter((h) => r.addHabitTitles.includes(h.title)).map(habitFrom);
        const review: WeeklyReview = {
          id: uid(),
          weekKey: r.weekKey,
          completedAt: new Date().toISOString(),
          feeling: r.feeling,
          adjustment: r.adjustment,
          note: r.note?.trim() || undefined,
          xpThisWeek: r.xpThisWeek,
          completionRate: r.completionRate,
          removedHabits: removed,
          addedHabits: added.map((h) => h.title),
        };
        const xpRef = `review:${r.weekKey}`;
        return {
          ...s,
          habits: [...s.habits.filter((h) => !r.removeHabitIds.includes(h.id)), ...added],
          weeklyReviews: [...s.weeklyReviews.filter((w) => w.weekKey !== r.weekKey), review],
          xpLog: s.xpLog.some((e) => e.ref === xpRef) ? s.xpLog : [...s.xpLog, xpEvent(XP_WEEKLY_REVIEW, 'Weekly check-in', xpRef)],
        };
      });
    },
    [setState]
  );

  const setWeeklyReminder = useCallback((on: boolean) => setState((s) => ({ ...s, weeklyReminder: on })), [setState]);

  const totalXp = useMemo(() => state.xpLog.reduce((sum, e) => sum + e.amount, 0), [state.xpLog]);

  const value: Store = {
    ...state,
    ready,
    totalXp,
    signIn,
    signOut,
    updateProfile,
    completeCheckIn,
    toggleHabit,
    habitChangesLeft,
    addHabit,
    removeHabit,
    addGoal,
    toggleMilestone,
    removeGoal,
    postMessage,
    hideMessage,
    submitWeeklyReview,
    setWeeklyReminder,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** XP earned since a given moment. */
export function xpSince(log: XpEvent[], since: Date): number {
  const t = since.getTime();
  return log.reduce((sum, e) => (new Date(e.ts).getTime() >= t ? sum + e.amount : sum), 0);
}
