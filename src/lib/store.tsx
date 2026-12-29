import type { Session } from '@supabase/supabase-js';
import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as api from './api';
import { celebrate } from './celebrate';
import { dayKey } from './dates';
import { forgetCode, type Group, type LogResult, type NewChallenge } from './group';
import { turnOffPush } from './push';
import { supabase } from './supabase';
import type { User } from './types';

/**
 * App state, backed by the Supabase database. Screens read from here and call
 * the actions; actions save to the server and then load your group again.
 */
type State = {
  user: User | null;
  totalXp: number;
  /** Your group with everything going on in it, or null when you're not in one. */
  group: Group | null;
  /** Why groups can't load (the SQL file hasn't been run). */
  groupError: string | null;
};
const EMPTY: State = { user: null, totalXp: 0, group: null, groupError: null };

/** 'signed-out' → 'needs-profile' → 'ready' */
export type AuthStage = 'loading' | 'offline' | 'signed-out' | 'needs-profile' | 'ready';

type Store = State & {
  stage: AuthStage;
  session: Session | null;
  /** Why the profile couldn't be created automatically (e.g. username taken). */
  profileError: string | null;
  /** Try loading again after a connection problem. */
  retry: () => void;
  /** Someone's username in your group ("someone" when they left). */
  nameOf: (id: string | null) => string;
  refreshGroup: () => Promise<void>;
  signUp: (input: api.SignUpInput) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createProfile: (username: string, name: string, birthdate: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfile: (p: { avatarUri?: string | null; bio?: string }) => Promise<void>;
  createGroup: (name: string) => Promise<void>;
  joinGroup: (code: string) => Promise<void>;
  leaveGroup: () => Promise<void>;
  renameGroup: (name: string) => Promise<void>;
  kick: (userId: string) => Promise<void>;
  /** Gives back the new challenge's id. */
  startChallenge: (c: NewChallenge) => Promise<string>;
  cancelChallenge: (id: string) => Promise<void>;
  addLog: (id: string, amount: number, camera?: boolean) => Promise<LogResult>;
  undoLog: (logId: string) => Promise<void>;
  vote: (logId: string, legit: boolean | null) => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function errorText(e: unknown): string {
  if (e instanceof api.ApiError) return e.message;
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
    let group: Group | null = null;
    let groupError: string | null = null;
    try {
      group = await api.myGroup();
    } catch (e) {
      // The SQL isn't run yet: say so. A bad connection goes to "Try again" instead.
      if (!(e instanceof api.ApiError) || !/switched on/.test(e.message)) throw e;
      groupError = e.message;
    }
    setState({ ...me, group, groupError });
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

  // Stable, so screens can call it from focus effects. Only the newest answer counts.
  const asked = useRef(0);
  const refreshGroup = useCallback(async () => {
    if (!session) return;
    const n = ++asked.current;
    const group = await api.myGroup();
    if (n !== asked.current) return;
    const my = group?.members.find((m) => m.id === session.user.id);
    setState((s) => ({ ...s, group, groupError: null, totalXp: my ? my.totalXp : s.totalXp }));
  }, [session]);

  const requireUser = () => {
    if (!session) throw new api.ApiError('Please sign in again.');
    return session.user.id;
  };
  /** Do it on the server, then show the group as it is now. */
  const then = async <T,>(work: Promise<T>): Promise<T> => {
    const out = await work;
    // It worked either way; a failed reload fixes itself on the next one.
    await refreshGroup().catch(() => {});
    return out;
  };

  const store: Store = {
    ...state,
    stage,
    session,
    profileError,
    retry,
    refreshGroup,
    nameOf: (id) => (id && id === state.user?.id ? 'you' : (state.group?.members.find((m) => m.id === id)?.username ?? 'someone')),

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

    async createGroup(name) {
      await api.createGroup(name);
      forgetCode();
      await refreshGroup();
    },
    async joinGroup(code) {
      await api.joinGroup(code);
      forgetCode();
      await refreshGroup();
    },
    async leaveGroup() {
      await api.leaveGroup();
      setState((s) => ({ ...s, group: null }));
    },
    renameGroup: (name) => then(api.renameGroup(name)),
    kick: (userId) => then(api.kickFromGroup(userId)),

    startChallenge: (c) => then(api.startChallenge(c)),
    cancelChallenge: (id) => then(api.cancelChallenge(id)),
    async addLog(id, amount, camera) {
      const c = state.group?.live.find((x) => x.id === id);
      const r = await then(api.logChallenge(id, amount, dayKey(), camera));
      if (r.finished && c) celebrate({ kind: 'finish', id, title: c.title, first: r.first, people: c.people.length });
      return r;
    },
    undoLog: (logId) => then(api.undoLog(logId)),
    vote: (logId, legit) => then(api.voteLog(logId, legit)),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** While a screen is open: load the group now, then every 15 seconds, so you see friends move. */
export function useLiveGroup() {
  const { refreshGroup } = useStore();
  useFocusEffect(
    useCallback(() => {
      const go = () => {
        if (typeof document === 'undefined' || !document.hidden) refreshGroup().catch(() => {});
      };
      go();
      const t = setInterval(go, 15000);
      return () => clearInterval(t);
    }, [refreshGroup])
  );
}
