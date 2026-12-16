import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { canUse, NO_ACCESS_INFO, type Access, type Feature } from './access';
import * as api from './api';
import { buildPlan, STRETCH_HABITS, suggestProof } from './coach';
import { ageOn, dayKey, streakOf, type Streak } from './dates';
import type { WorkoutLog } from './muscles';
import { applySplit, leaveSplit, type ReadySplit } from './plan/splits';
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
  /** Badge keys you've earned (see lib/badges). */
  badges: string[];
  /** You, your friends and pending requests. */
  friends: api.Friend[];
  /** Your plan and free trial. */
  access: Access;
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
  badges: [],
  friends: [],
  access: NO_ACCESS_INFO,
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
  completeCheckIn: (c: CheckIn) => Promise<void>;
  toggleHabit: (id: string, photoUri?: string) => Promise<api.ToggleResult>;
  addHabit: (title: string, difficulty: Difficulty, proofPrompt?: string) => Promise<void>;
  removeHabit: (id: string) => Promise<void>;
  editHabit: (id: string, changes: { title: string; difficulty: Difficulty; photoProof: boolean }) => Promise<void>;
  addGoal: (title: string, milestones: string[]) => Promise<void>;
  /** Milestones keep their id when renamed; ones without an id are new. */
  editGoal: (id: string, changes: { title: string; milestones: { id?: string; title: string }[] }) => Promise<void>;
  toggleMilestone: (goalId: string, milestoneId: string) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;
  submitWeeklyReview: (r: ReviewInput) => Promise<void>;
  /** Finish today's plan workout with a photo: +35 XP and muscle points. */
  logWorkout: (w: { focus: string; primary: string[]; secondary: string[] }, photoUri: string) => Promise<api.WorkoutResult>;
  /** Save your edited week of workouts (from the Edit chat on the Gym page). */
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
    const [data, badges, friends, access] = await Promise.all([
      api.loadMyData(s.user.id),
      api.badgesOf(s.user.id),
      api.friendsOverview().catch(() => [] as api.Friend[]),
      api.loadAccess(s.user.id),
    ]);
    setState({ ...me, ...data, badges, friends, access });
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
    signOut: api.signOut,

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

    async completeCheckIn(c) {
      requireUser();
      // Habits and goals are left for you to set yourself.
      const age = state.user ? ageOn(state.user.birthdate) : null;
      await api.saveCheckIn(c, buildPlan(c, age));
      await refresh();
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

    async editGoal(id, { title, milestones }) {
      const goal = state.goals.find((g) => g.id === id);
      if (!goal) return;
      const keep = milestones.map((m) => ({ ...m, title: m.title.trim() })).filter((m) => m.title);
      const removed = goal.milestones.filter((m) => !keep.some((k) => k.id === m.id)).map((m) => m.id);
      await api.updateGoal(id, title.trim());
      await api.deleteMilestones(removed);
      for (const [i, m] of keep.entries()) {
        const before = goal.milestones.find((x) => x.id === m.id);
        if (m.id && before) {
          const pos = goal.milestones.indexOf(before);
          if (before.title !== m.title || pos !== i) await api.updateMilestone(m.id, m.title, i);
        }
      }
      await api.addMilestones(
        id,
        keep.flatMap((m, i) => (m.id ? [] : [{ title: m.title, position: i }]))
      );
      await refresh();
    },

    async addGoal(title, milestones) {
      await api.addGoal(title.trim(), undefined, milestones.map((m) => m.trim()).filter(Boolean));
      await refresh();
    },

    async toggleMilestone(goalId, milestoneId) {
      setState((s) => ({
        ...s,
        goals: s.goals.map((g) =>
          g.id !== goalId ? g : { ...g, milestones: g.milestones.map((m) => (m.id === milestoneId ? { ...m, done: !m.done } : m)) }
        ),
      }));
      await api.toggleMilestone(milestoneId);
      await refresh();
    },

    async removeGoal(id) {
      await api.deleteGoal(id);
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
export function activeDays(s: Pick<State, 'habits' | 'workouts' | 'quest'>): string[] {
  const days = [...s.habits.flatMap((h) => h.completions), ...s.workouts.map((w) => w.day)];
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
