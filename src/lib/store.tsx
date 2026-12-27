import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { canUse, NO_ACCESS_INFO, type Access, type Feature } from './access';
import * as api from './api';
import { mergeAnswers, STRETCH_HABITS, suggestProof } from './checkIn';
import { ageOn, dayKey, streakOf, type Streak } from './dates';
import type { Outfit, Slot } from './gear';
import { rememberGhost } from './ghosts';
import type { LockInIdea, LockInInfo } from './lockIn';
import type { WorkoutLog } from './muscles';
import { rebuildPlan } from './plan';
import type { Answers } from './plan/answers';
import { applySplit, leaveSplit, type ReadySplit } from './plan/splits';
import { turnOffPush } from './push';
import { loadWakeUp, saveWakeUp, saveWakeUpDay, WAKE_OFF, type WakeUp } from './pushups';
import { supabase } from './supabase';
import type { CheckIn, Difficulty, Goal, Habit, Plan, User, WeeklyReview, WorkoutDay, XpEvent } from './types';

export type { ToggleResult } from './api';

/**
 * App state, backed by the Supabase database. Screens read from here and call
 * the actions; actions save to the server and then refresh.
 */
type State = {
  user: User | null;
  totalXp: number;
  weeklyReminder: boolean;
  checkIn: CheckIn | null;
  plan: Plan | null;
  habits: Habit[];
  goals: Goal[];
  xpLog: XpEvent[];
  weeklyReviews: WeeklyReview[];
  workouts: WorkoutLog[];
  /** The latest quest (this week's, or an older one). */
  quest: api.Quest | null;
  /** Daily missions you did, or null until the daily SQL file is run. */
  missions: { day: string; id: string }[] | null;
  /** Your ghost's gear, or null until that SQL is run. */
  ghost: api.MyGhost | null;
  /** The 30-day Lock In, or null until that SQL is run. */
  lockIn: LockInInfo | null;
  /** Badge keys you've earned (see lib/badges). */
  badges: string[];
  /** You, your friends and pending requests. */
  friends: api.Friend[];
  /** Your plan and free trial. */
  access: Access;
  /** The morning push-up lock: your settings, and the last day it was done or skipped. */
  wake: { set: WakeUp; doneDay: string | null };
};

const EMPTY: State = {
  user: null,
  totalXp: 0,
  weeklyReminder: false,
  checkIn: null,
  plan: null,
  habits: [],
  goals: [],
  xpLog: [],
  weeklyReviews: [],
  workouts: [],
  quest: null,
  missions: null,
  ghost: null,
  lockIn: null,
  badges: [],
  friends: [],
  access: NO_ACCESS_INFO,
  wake: { set: WAKE_OFF, doneDay: null },
};

/** 'signed-out' → 'needs-profile' → 'ready' */
export type AuthStage = 'loading' | 'offline' | 'signed-out' | 'needs-profile' | 'ready';

export type ReviewInput = {
  weekKey: string;
  feeling: string;
  adjustment: string;
  note?: string;
  completionRate: number;
  removeHabitIds: string[];
  addHabitTitles: string[];
};

type Store = State & {
  /** Days in a row you did something, with this week's streak freeze. */
  streak: Streak;
  /** Whether your plan (or the trial) includes a feature. */
  can: (f: Feature) => boolean;
  stage: AuthStage;
  session: Session | null;
  /** Why the profile couldn't be created automatically (e.g. username taken). */
  profileError: string | null;
  refresh: () => Promise<void>;
  /** Try loading again after a connection problem. */
  retry: () => void;
  signUp: (input: api.SignUpInput) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createProfile: (username: string, name: string, birthdate: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfile: (p: { avatarUri?: string | null; bio?: string }) => Promise<void>;
  /** Saves new answers on top of your old ones and rebuilds the plan. */
  completeCheckIn: (answers: Answers) => Promise<void>;
  toggleHabit: (id: string, photoUri?: string) => Promise<api.ToggleResult>;
  /** Finish today's mission: +15 XP. False if it was already done. */
  completeMission: (id: string) => Promise<boolean>;
  /** Put gear on your ghost, or take a slot off (null). */
  wear: (slot: Slot, item: string | null) => Promise<void>;
  addHabit: (title: string, difficulty: Difficulty, proofPrompt?: string) => Promise<void>;
  /** Start a Lock In (or change its habits) with habits you have, plus ideas that become new habits. */
  setLockIn: (habitIds: string[], ideas: LockInIdea[]) => Promise<void>;
  stopLockIn: () => Promise<void>;
  removeHabit: (id: string) => Promise<void>;
  editHabit: (id: string, changes: { title: string; difficulty: Difficulty; photoProof: boolean }) => Promise<void>;
  submitWeeklyReview: (r: ReviewInput) => Promise<void>;
  /** Finish today's plan workout with a photo: +35 XP and muscle points. */
  logWorkout: (w: { focus: string; primary: string[]; secondary: string[] }, photoUri?: string) => Promise<api.WorkoutResult>;
  setWakeUp: (w: WakeUp) => Promise<void>;
  /** Can't do push-ups this morning: the app opens anyway. */
  skipWakeUp: () => void;
  /** Push-ups done. True if it paid XP, false if today's already did, null if that SQL isn't run. */
  finishPushups: (reps: number) => Promise<boolean | null>;
  /** Save your week of workouts (the workout maker, or the edit chat). */
  saveWorkoutDays: (days: WorkoutDay[]) => Promise<void>;
  /** Switch to a ready-made routine, or back to your own week (null). */
  switchRoutine: (split: ReadySplit | null) => Promise<void>;
  startQuest: () => Promise<void>;
  swapQuest: () => Promise<void>;
  completeQuest: (photoUri: string) => Promise<api.QuestResult>;
  setWeeklyReminder: (on: boolean) => Promise<void>;
  /** Reload friends and badges only (quick). */
  refreshSocial: () => Promise<void>;
  addFriend: (username: string) => Promise<api.FriendRequestResult>;
  answerFriend: (userId: string, accept: boolean) => Promise<void>;
  removeFriend: (userId: string) => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  return 'Something went wrong. Check your connection and try again.';
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(EMPTY);
  const [stage, setStage] = useState<AuthStage>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const triedAutoProfile = useRef(false);

  const load = useCallback(async (s: Session) => {
    let me = await api.loadMe(s.user.id, s.user.email ?? '');
    if (!me) {
      // Account exists but no profile yet: create it from the sign-up details once.
      const meta = s.user.user_metadata as { username?: string; display_name?: string; birthdate?: string };
      if (!triedAutoProfile.current && meta.username && meta.display_name && meta.birthdate) {
        triedAutoProfile.current = true;
        try {
          await api.createProfile(meta.username, meta.display_name, meta.birthdate);
          me = await api.loadMe(s.user.id, s.user.email ?? '');
        } catch (e) {
          setProfileError(errorText(e));
        }
      }
    }
    if (!me) {
      setState(EMPTY);
      setStage('needs-profile');
      return;
    }
    // Badges and friends are extras: if they fail (or the social SQL isn't
    // run yet) the app still works without them.
    const [data, badges, friends, access, ghost, wake, lockIn] = await Promise.all([
      api.loadMyData(s.user.id),
      api.badgesOf(s.user.id),
      api.friendsOverview().catch(() => [] as api.Friend[]),
      api.loadAccess(s.user.id),
      api.myGhost().catch(() => null),
      loadWakeUp(s.user.id),
      api.myLockIn(dayKey()).catch(() => undefined),
    ]);
    // A Lock In that didn't load this time (bad connection) stays as it was.
    setState((old) => ({ ...me, ...data, badges, friends, access, ghost, wake, lockIn: lockIn === undefined ? (old.user?.id === me.user?.id ? old.lockIn : null) : lockIn }));
    if (ghost) rememberGhost(s.user.id, ghost.outfit);
    setStage('ready');
  }, []);

  // Follow the login state. Supabase reports the saved session first
  // (INITIAL_SESSION), then any sign-in / sign-out after that.
  const loadedFor = useRef<string | null>(null);
  const loadSafely = useCallback(
    (s: Session) => {
      loadedFor.current = s.user.id;
      setStage((st) => (st === 'ready' ? st : 'loading'));
      load(s).catch(() => setStage('offline'));
    },
    [load]
  );

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        loadedFor.current = null;
        triedAutoProfile.current = false;
        setState(EMPTY);
        setStage('signed-out');
      } else if (loadedFor.current !== s.user.id) {
        // Deferred: Supabase asks not to call it again from inside this callback.
        setTimeout(() => loadSafely(s), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [loadSafely]);

  const retry = useCallback(() => {
    if (session) loadSafely(session);
  }, [session, loadSafely]);

  const refresh = useCallback(async () => {
    if (session) await load(session);
  }, [session, load]);

  // Stable, so screens can call it from focus effects.
  const refreshSocial = useCallback(async () => {
    if (!session) return;
    const [badges, friends] = await Promise.all([api.badgesOf(session.user.id), api.friendsOverview()]);
    setState((s) => ({ ...s, badges, friends }));
  }, [session]);

  const requireUser = () => {
    if (!session) throw new api.ApiError('Please sign in again.');
    return session.user.id;
  };

  const store: Store = {
    ...state,
    streak: myStreak(state),
    can: (f) => canUse(state.access, f),
    stage,
    session,
    profileError,
    refresh,
    retry,

    signUp: api.signUp,
    signIn: api.signIn,
    async signOut() {
      // Stop reminders on this phone first (it needs you signed in), but never wait long for it.
      if (session) await Promise.race([turnOffPush(session.user.id).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
      await api.signOut();
    },

    async createProfile(username, name, birthdate) {
      await api.createProfile(username, name, birthdate);
      setProfileError(null);
      await refresh();
    },

    async deleteAccount() {
      await api.deleteAccount(requireUser());
    },

    async updateProfile(p) {
      const id = requireUser();
      if (p.bio !== undefined) await api.updateBio(id, p.bio);
      if (p.avatarUri === null) await api.removeAvatar(id);
      else if (p.avatarUri && p.avatarUri !== state.user?.avatarUri) await api.uploadAvatar(id, p.avatarUri);
      await refresh();
    },

    async completeCheckIn(answers) {
      requireUser();
      // Habits are left for you to set yourself.
      const c = { ...mergeAnswers(state.checkIn, answers), completedAt: new Date().toISOString() } as CheckIn;
      const age = state.user ? ageOn(state.user.birthdate) : null;
      await api.saveCheckIn(c, rebuildPlan(c, age, state.plan));
      await refresh();
    },

    async completeMission(id) {
      requireUser();
      const day = dayKey();
      const before = state.missions;
      if (before?.some((m) => m.day === day)) return false;
      // Show it right away, like habits.
      setState((s) => ({ ...s, missions: [...(s.missions ?? []), { day, id }] }));
      try {
        const counted = await api.completeMission(day, id);
        refresh().catch(() => {});
        return counted;
      } catch (e) {
        setState((s) => ({ ...s, missions: before }));
        throw e;
      }
    },

    async wear(slot, item) {
      const me = requireUser();
      const before = state.ghost;
      if (!before) return;
      const show = (outfit: Outfit) => {
        setState((s) => (s.ghost ? { ...s, ghost: { ...s.ghost, outfit } } : s));
        rememberGhost(me, outfit);
      };
      show({ ...before.outfit, [slot]: item });
      try {
        await api.setGhost(slot, item);
      } catch (e) {
        show(before.outfit);
        throw e;
      }
    },

    async toggleHabit(id, photoUri) {
      const me = requireUser();
      const today = dayKey();
      const habit = state.habits.find((h) => h.id === id);
      if (!habit) return 'undone';
      const doneBefore = habit.completions.includes(today);
      if (!doneBefore && habit.proofPrompt && !photoUri) return 'needs-photo';

      // Show the change right away; the server has the final say.
      const flip = (done: boolean) =>
        setState((s) => ({
          ...s,
          habits: s.habits.map((h) =>
            h.id !== id
              ? h
              : {
                  ...h,
                  completions: done ? [...h.completions, today] : h.completions.filter((d) => d !== today),
                  proofs: done && photoUri ? { ...h.proofs, [today]: photoUri } : h.proofs,
                }
          ),
        }));
      flip(!doneBefore);
      try {
        const result = await api.toggleHabit(me, id, today, photoUri);
        if (result === 'too-many' || result === 'needs-photo') flip(doneBefore);
        refresh().catch(() => {});
        return result;
      } catch (e) {
        flip(doneBefore);
        throw e;
      }
    },

    async addHabit(title, difficulty, proofPrompt) {
      await api.addHabits([
        { title: title.trim(), icon: proofPrompt ? 'camera-outline' : 'checkmark-circle-outline', difficulty, proofPrompt },
      ]);
      await refresh();
    },

    async setLockIn(habitIds, ideas) {
      const added = await api.addHabits(ideas);
      try {
        await api.setLockIn([...habitIds, ...added], dayKey());
      } catch (e) {
        // Don't leave half a Lock In behind as loose habits.
        await api.archiveHabits(added).catch(() => {});
        throw e;
      }
      await refresh();
    },

    async stopLockIn() {
      await api.stopLockIn();
      await refresh();
    },

    async removeHabit(id) {
      await api.archiveHabits([id]);
      await refresh();
    },

    async editHabit(id, { title, difficulty, photoProof }) {
      const habit = state.habits.find((h) => h.id === id);
      if (!habit) return;
      const proofPrompt = photoProof ? (habit.proofPrompt ?? suggestProof(title) ?? 'Snap a photo to prove it and earn your XP.') : null;
      await api.updateHabit(id, {
        title: title.trim(),
        difficulty,
        proofPrompt,
        icon: photoProof ? 'camera-outline' : habit.icon === 'camera-outline' ? 'checkmark-circle-outline' : habit.icon,
      });
      await refresh();
    },

    async submitWeeklyReview(r) {
      const removed = state.habits.filter((h) => r.removeHabitIds.includes(h.id));
      const added = STRETCH_HABITS.filter((h) => r.addHabitTitles.includes(h.title));
      await api.archiveHabits(removed.map((h) => h.id));
      await api.addHabits(added);
      await api.submitWeeklyReview({
        weekKey: r.weekKey,
        feeling: r.feeling,
        adjustment: r.adjustment,
        note: r.note,
        completionRate: r.completionRate,
        removed: removed.map((h) => h.title),
        added: added.map((h) => h.title),
      });
      await refresh();
    },

    async logWorkout(w, photoUri) {
      const result = await api.logWorkout(requireUser(), { ...w, day: dayKey() }, photoUri);
      await refresh();
      return result;
    },

    async setWakeUp(set) {
      const id = requireUser();
      setState((s) => ({ ...s, wake: { ...s.wake, set } }));
      await saveWakeUp(id, set);
    },

    skipWakeUp() {
      const day = dayKey();
      setState((s) => ({ ...s, wake: { ...s.wake, doneDay: day } }));
      saveWakeUpDay(requireUser(), day);
    },

    async finishPushups(reps) {
      const day = dayKey();
      // Unlock first: a bad connection shouldn't keep anyone locked out.
      setState((s) => ({ ...s, wake: { ...s.wake, doneDay: day } }));
      await saveWakeUpDay(requireUser(), day);
      const paid = await api.logPushups(day, reps);
      if (paid) await refresh();
      return paid;
    },

    async saveWorkoutDays(days) {
      requireUser();
      if (!state.plan) return;
      const plan = { ...state.plan, workout: days };
      await api.savePlan(plan);
      setState((s) => ({ ...s, plan }));
    },

    async switchRoutine(split) {
      requireUser();
      if (!state.plan) return;
      const plan = split ? applySplit(state.plan, split) : leaveSplit(state.plan);
      await api.savePlan(plan);
      setState((s) => ({ ...s, plan }));
    },

    async startQuest() {
      const quest = await api.startQuest();
      setState((s) => ({ ...s, quest }));
    },

    async swapQuest() {
      const quest = await api.swapQuest();
      setState((s) => ({ ...s, quest }));
    },

    async completeQuest(photoUri) {
      const result = await api.completeQuest(requireUser(), photoUri);
      await refresh();
      return result;
    },

    refreshSocial,

    async addFriend(username) {
      const result = await api.friendRequest(username);
      await refreshSocial();
      return result;
    },

    async answerFriend(userId, accept) {
      await api.friendRespond(userId, accept);
      await refreshSocial();
    },

    async removeFriend(userId) {
      await api.friendRemove(userId);
      await refreshSocial();
    },

    async setWeeklyReminder(on) {
      setState((s) => ({ ...s, weeklyReminder: on }));
      await api.setWeeklyReminder(requireUser(), on);
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** Days with any activity: a habit, a workout or a finished quest. */
export function activeDays(s: Pick<State, 'habits' | 'workouts' | 'quest' | 'missions'>): string[] {
  const days = [...s.habits.flatMap((h) => h.completions), ...s.workouts.map((w) => w.day), ...(s.missions ?? []).map((m) => m.day)];
  if (s.quest?.completedAt) days.push(dayKey(new Date(s.quest.completedAt)));
  return days;
}

function myStreak(s: State): Streak {
  const local = streakOf(activeDays(s));
  // Habit history only goes back ~4 months; past that, trust the server's count.
  const server = s.friends.find((f) => f.status === 'me')?.streak ?? 0;
  return local.days >= 100 && server > local.days ? { ...local, days: server } : local;
}

/** XP earned since a given moment. */
export function xpSince(log: XpEvent[], since: Date): number {
  const t = since.getTime();
  return log.reduce((sum, e) => (new Date(e.ts).getTime() >= t ? sum + e.amount : sum), 0);
}
