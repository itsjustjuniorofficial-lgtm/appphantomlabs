import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildPlan, buildStarterGoal, buildStarterHabits } from './coach';
import { dayKey } from './dates';
import { SEED_MESSAGES } from './sampleData';
import {
  XP_BY_DIFFICULTY,
  XP_GOAL_COMPLETE,
  XP_MILESTONE,
  XP_PERFECT_DAY,
  type ChatMessage,
  type CheckIn,
  type Difficulty,
  type Goal,
  type Habit,
  type Plan,
  type User,
  type XpEvent,
} from './types';
import { uid } from './uid';

/**
 * All app data lives here for now and is saved on the phone. When a backend
 * (accounts, real leaderboards, real chat) is added, these actions become
 * API calls and the shape of the data stays the same.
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
};

const STORAGE_KEY = 'phantom-labs:v1';

type Store = State & {
  ready: boolean;
  totalXp: number;
  signIn: (u: User) => void;
  signOut: () => void;
  completeCheckIn: (c: CheckIn) => void;
  toggleHabit: (id: string) => void;
  addHabit: (title: string, difficulty: Difficulty) => void;
  removeHabit: (id: string) => void;
  addGoal: (title: string, milestones: string[]) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;
  removeGoal: (id: string) => void;
  postMessage: (text: string, rankName: string) => void;
  hideMessage: (id: string) => void;
};

const Ctx = createContext<Store | null>(null);

function xpEvent(amount: number, reason: string, ref?: string): XpEvent {
  return { id: uid(), ts: new Date().toISOString(), amount, reason, ref };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setState({ ...EMPTY, ...JSON.parse(raw) });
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

  const signIn = useCallback((user: User) => setState((s) => ({ ...s, user })), []);

  const signOut = useCallback(() => setState(EMPTY), []);

  const completeCheckIn = useCallback((checkIn: CheckIn) => {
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
  }, []);

  const toggleHabit = useCallback((id: string) => {
    setState((s) => {
      const today = dayKey();
      const target = s.habits.find((h) => h.id === id);
      if (!target) return s;
      const doneBefore = target.completions.includes(today);
      const xp = XP_BY_DIFFICULTY[target.difficulty];

      const habits = s.habits.map((h) =>
        h.id !== id
          ? h
          : { ...h, completions: doneBefore ? h.completions.filter((d) => d !== today) : [...h.completions, today] }
      );

      let xpLog = s.xpLog;
      const perfectRef = `perfect:${today}`;
      if (doneBefore) {
        // Undo: take back the XP (and the perfect-day bonus if it was earned).
        xpLog = xpLog.filter((e) => !(e.ref === `habit:${id}:${today}` || e.ref === perfectRef));
      } else {
        xpLog = [...xpLog, xpEvent(xp, target.title, `habit:${id}:${today}`)];
        const allDone = habits.length > 0 && habits.every((h) => h.completions.includes(today));
        if (allDone && !xpLog.some((e) => e.ref === perfectRef)) {
          xpLog = [...xpLog, xpEvent(XP_PERFECT_DAY, 'Perfect day: every habit done', perfectRef)];
        }
      }
      return { ...s, habits, xpLog };
    });
  }, []);

  const addHabit = useCallback((title: string, difficulty: Difficulty) => {
    const h: Habit = {
      id: uid(),
      title: title.trim(),
      icon: 'checkmark-circle-outline',
      difficulty,
      completions: [],
      createdAt: new Date().toISOString(),
    };
    setState((s) => ({ ...s, habits: [...s.habits, h] }));
  }, []);

  const removeHabit = useCallback((id: string) => {
    setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
  }, []);

  const addGoal = useCallback((title: string, milestones: string[]) => {
    const g: Goal = {
      id: uid(),
      title: title.trim(),
      createdAt: new Date().toISOString(),
      milestones: milestones.filter((m) => m.trim()).map((m) => ({ id: uid(), title: m.trim(), done: false })),
    };
    setState((s) => ({ ...s, goals: [...s.goals, g] }));
  }, []);

  const toggleMilestone = useCallback((goalId: string, milestoneId: string) => {
    setState((s) => {
      let xpLog = s.xpLog;
      const goals = s.goals.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = g.milestones.map((m) => (m.id === milestoneId ? { ...m, done: !m.done } : m));
        const nowDone = milestones.find((m) => m.id === milestoneId)?.done;
        const mRef = `milestone:${milestoneId}`;
        const gRef = `goal:${goalId}`;
        xpLog = nowDone
          ? [...xpLog, xpEvent(XP_MILESTONE, `Milestone: ${milestones.find((m) => m.id === milestoneId)?.title}`, mRef)]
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
  }, []);

  const removeGoal = useCallback((id: string) => {
    setState((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== id) }));
  }, []);

  const postMessage = useCallback((text: string, rankName: string) => {
    setState((s) => ({
      ...s,
      messages: [
        ...s.messages,
        { id: uid(), author: s.user?.username ?? 'you', rank: rankName, text: text.trim(), ts: new Date().toISOString(), mine: true },
      ],
    }));
  }, []);

  const hideMessage = useCallback((id: string) => {
    setState((s) => ({ ...s, hiddenMessageIds: [...s.hiddenMessageIds, id] }));
  }, []);

  const totalXp = useMemo(() => state.xpLog.reduce((sum, e) => sum + e.amount, 0), [state.xpLog]);

  const value: Store = {
    ...state,
    ready,
    totalXp,
    signIn,
    signOut,
    completeCheckIn,
    toggleHabit,
    addHabit,
    removeHabit,
    addGoal,
    toggleMilestone,
    removeGoal,
    postMessage,
    hideMessage,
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
