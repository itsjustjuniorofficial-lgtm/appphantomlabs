import type { GearCounts, Outfit, Slot } from './gear';
import { sinceMidnight, type Adventure } from './path';
import { File } from 'expo-file-system';
import { lockedMessage, NO_ACCESS_INFO, type Access, type PlanKey } from './access';
import { Platform } from 'react-native';
import { addDays, dayKey } from './dates';
import { supabase, SUPABASE_URL } from './supabase';
import type { ChatMessage, CheckIn, Difficulty, Goal, Habit, Plan, PublicProfile, User, WeeklyReview, XpEvent } from './types';
import type { WorkoutLog } from './muscles';
import { uid } from './uid';

/**
 * Every call to the Supabase database goes through this file. The database
 * enforces the real rules (see supabase/migrations); this file just moves
 * data between the app's shapes and the tables.
 */

export class ApiError extends Error {}

function fail(error: { message: string } | null): never | void {
  if (!error) return;
  if (/rate limit/i.test(error.message)) throw new ApiError('Too many emails were sent in the last hour. Please try again a bit later.');
  const locked = lockedMessage(error.message);
  if (locked) throw new ApiError(locked);
  throw new ApiError(error.message);
}

// ─────────────────────────────── Accounts ───────────────────────────────

export type SignUpInput = { email: string; password: string; name: string; username: string; birthdate: string };

/** Returns true if the account is ready, false if the email must be confirmed first. */
export async function signUp(input: SignUpInput): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    // Saved with the account so the profile can be created after the email is confirmed.
    options: { data: { display_name: input.name, username: input.username, birthdate: input.birthdate } },
  });
  fail(error);
  return !!data.session;
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return;
  if (error.message === 'Invalid login credentials') throw new ApiError('Wrong email or password.');
  if (/not confirmed/i.test(error.message)) throw new ApiError(NOT_CONFIRMED);
  throw new ApiError(error.message);
}

export const NOT_CONFIRMED = 'Your email isn’t confirmed yet. Tap the link we emailed you (check spam too), or resend it below.';

export async function signOut() {
  await supabase.auth.signOut();
}

export async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({ type: 'signup', email });
  fail(error);
}

export async function sendPasswordReset(email: string, website: string) {
  // The link opens the website, where src/lib/recovery.ts picks it up.
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${website}/` });
  // Supabase's built-in mailer only writes to the project's own team (docs/APPSTORE.md, "Emails").
  if (error && /not authorized/i.test(error.message)) throw new ApiError('Password emails aren’t working right now. Please try again later.');
  fail(error);
}

/** Sets the new password with the one-time login from the email link, and signs in. */
export async function setPasswordFromLink(link: { access: string; refresh: string }, password: string) {
  const { error } = await supabase.auth.setSession({ access_token: link.access, refresh_token: link.refresh });
  if (error) throw new ApiError('That link doesn’t work anymore. Ask for a new one: Log in → Forgot password.');
  const { error: e } = await supabase.auth.updateUser({ password });
  fail(e);
}

/** Checks the current password first, so a phone left unlocked isn't enough. */
export async function changePassword(current: string, next: string) {
  const { data } = await supabase.auth.getSession();
  const email = data.session?.user.email;
  if (!email) throw new ApiError('Log in again first.');
  const { error } = await supabase.auth.signInWithPassword({ email, password: current });
  if (error) throw new ApiError(error.message === 'Invalid login credentials' ? 'That’s not your current password.' : error.message);
  const { error: e } = await supabase.auth.updateUser({ password: next });
  fail(e);
}

export async function createProfile(username: string, name: string, birthdate: string) {
  const { error } = await supabase.rpc('create_profile', { p_username: username, p_display_name: name, p_birthdate: birthdate });
  fail(error);
}

async function removeAllFiles(bucket: 'avatars' | 'proofs', folder: string, depth = 0): Promise<void> {
  // Files are stored as "<user id>/<file>" (progress photos one folder deeper);
  // remove them in pages of 100. Folders show up in the list with no id.
  for (;;) {
    const { data } = await supabase.storage.from(bucket).list(folder, { limit: 100 });
    const files = (data ?? []).filter((f) => f.id);
    if (depth < 2) for (const sub of (data ?? []).filter((f) => !f.id)) await removeAllFiles(bucket, `${folder}/${sub.name}`, depth + 1);
    if (!files.length) return;
    const { error } = await supabase.storage.from(bucket).remove(files.map((f) => `${folder}/${f.name}`));
    if (error) return;
  }
}

export async function deleteAccount(userId: string) {
  await Promise.all([removeAllFiles('avatars', userId), removeAllFiles('proofs', userId)]);
  const { error } = await supabase.rpc('delete_my_account');
  fail(error);
  // The account is gone on the server, so only clear this device's session.
  await supabase.auth.signOut({ scope: 'local' });
}

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  total_xp: number;
  created_at: string;
};

const PROFILE_COLUMNS = 'id, username, display_name, avatar_url, bio, total_xp, created_at';

function toPublic(p: ProfileRow): PublicProfile {
  return {
    id: p.id,
    username: p.username,
    name: p.display_name,
    avatarUri: p.avatar_url ?? undefined,
    bio: p.bio,
    xp: p.total_xp,
    joined: p.created_at,
  };
}

/** Your own profile, or null if it hasn't been created yet. */
export async function loadMe(userId: string, email: string): Promise<{ user: User; totalXp: number; weeklyReminder: boolean } | null> {
  const [{ data: p, error: e1 }, { data: priv, error: e2 }] = await Promise.all([
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle<ProfileRow>(),
    supabase.from('private_profiles').select('birthdate, weekly_reminder').eq('id', userId).maybeSingle(),
  ]);
  fail(e1);
  fail(e2);
  if (!p || !priv) return null;
  return {
    user: {
      id: p.id,
      name: p.display_name,
      username: p.username,
      email,
      birthdate: priv.birthdate,
      avatarUri: p.avatar_url ?? undefined,
      bio: p.bio,
      joined: p.created_at,
    },
    totalXp: p.total_xp,
    weeklyReminder: priv.weekly_reminder,
  };
}

/** Your plan and trial. Everything stays unlocked until the plans SQL is run. */
export async function loadAccess(userId: string): Promise<Access> {
  const { data, error } = await supabase
    .from('private_profiles')
    .select('plan, plan_expires_at, trial_ends_at')
    .eq('id', userId)
    .maybeSingle<{ plan: PlanKey; plan_expires_at: string | null; trial_ends_at: string }>();
  if (error || !data) return NO_ACCESS_INFO;
  return { plan: data.plan, planExpiresAt: data.plan_expires_at ?? undefined, trialEndsAt: data.trial_ends_at, enabled: true };
}

export async function getProfileByUsername(username: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('username', username).maybeSingle<ProfileRow>();
  fail(error);
  return data ? toPublic(data) : null;
}

export async function updateBio(userId: string, bio: string) {
  const { error } = await supabase.from('profiles').update({ bio }).eq('id', userId);
  fail(error);
}

export async function setWeeklyReminder(userId: string, on: boolean) {
  const { error } = await supabase.from('private_profiles').update({ weekly_reminder: on }).eq('id', userId);
  fail(error);
}

// ─────────────────────────────── Photos ───────────────────────────────

async function readBytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === 'web' || !uri.startsWith('file:')) return (await fetch(uri)).arrayBuffer();
  return new File(uri).arrayBuffer();
}

function contentType(uri: string): string {
  if (uri.startsWith('data:')) return uri.slice(5, uri.indexOf(';')) || 'image/jpeg';
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'heic' ? 'image/heic' : 'image/jpeg';
}

async function upload(bucket: 'avatars' | 'proofs', userId: string, uri: string, folder?: string): Promise<string> {
  const type = contentType(uri);
  const path = `${userId}/${folder ? folder + '/' : ''}${uid()}.${type.split('/')[1]}`;
  const { error } = await supabase.storage.from(bucket).upload(path, await readBytes(uri), { contentType: type });
  fail(error);
  return path;
}

export async function uploadAvatar(userId: string, uri: string): Promise<string> {
  const path = await upload('avatars', userId, uri);
  const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId);
  fail(error);
  return url;
}

export async function removeAvatar(userId: string) {
  const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId);
  fail(error);
}

// ─────────────────────────────── Your data ───────────────────────────────

export type MyData = {
  checkIn: CheckIn | null;
  plan: Plan | null;
  habits: Habit[];
  goals: Goal[];
  xpLog: XpEvent[];
  weeklyReviews: WeeklyReview[];
  workouts: WorkoutLog[];
  quest: Quest | null;
  /** Daily missions you did, or null until the daily SQL file is run. */
  missions: { day: string; id: string }[] | null;
};

const HISTORY_DAYS = 120;

export async function loadMyData(userId: string): Promise<MyData> {
  const since = dayKey(addDays(new Date(), -HISTORY_DAYS));
  const [checkIns, habits, completions, goals, xp, reviews, workouts, quests, missions] = await Promise.all([
    supabase.from('check_ins').select('answers, plan, created_at').order('created_at', { ascending: false }).limit(1),
    supabase.from('habits').select('id, title, icon, difficulty, proof_prompt, created_at').is('archived_at', null).order('created_at'),
    supabase.from('habit_completions').select('habit_id, day, proof_path').gte('day', since),
    supabase.from('goals').select('id, title, why, created_at, completed_at, milestones(id, title, done, position)').order('created_at'),
    supabase
      .from('xp_events')
      .select('id, amount, reason, ref, created_at')
      .gte('created_at', addDays(new Date(), -HISTORY_DAYS).toISOString())
      .order('created_at'),
    supabase.from('weekly_reviews').select('*').order('week_key'),
    // All of them: muscle ranks add up every workout ever logged (one per day at most).
    supabase.from('workout_logs').select('day, focus, primary_muscles, secondary_muscles').order('day'),
    supabase.from('quests').select(QUEST_COLUMNS).order('week_key', { ascending: false }).limit(1),
    supabase.from('mission_log').select('day, mission').gte('day', since).order('day'),
  ]);
  for (const r of [checkIns, habits, completions, goals, xp, reviews]) fail(r.error);

  // Signed links (valid a week) so your proof photos can be shown.
  const paths = (completions.data ?? []).map((c) => c.proof_path).filter((p): p is string => !!p);
  const signed: Record<string, string> = {};
  if (paths.length) {
    const { data } = await supabase.storage.from('proofs').createSignedUrls(paths.slice(-60), 60 * 60 * 24 * 7);
    for (const s of data ?? []) if (s.path && s.signedUrl) signed[s.path] = s.signedUrl;
  }

  const last = checkIns.data?.[0];
  return {
    checkIn: last ? { ...(last.answers as Omit<CheckIn, 'completedAt'>), completedAt: last.created_at } : null,
    plan: (last?.plan as Plan) ?? null,
    habits: (habits.data ?? []).map((h) => {
      const mine = (completions.data ?? []).filter((c) => c.habit_id === h.id);
      const proofs: Record<string, string> = {};
      for (const c of mine) if (c.proof_path && signed[c.proof_path]) proofs[c.day] = signed[c.proof_path];
      return {
        id: h.id,
        title: h.title,
        icon: h.icon,
        difficulty: h.difficulty as Difficulty,
        proofPrompt: h.proof_prompt ?? undefined,
        createdAt: h.created_at,
        completions: mine.map((c) => c.day),
        proofs,
      };
    }),
    goals: (goals.data ?? []).map((g) => ({
      id: g.id,
      title: g.title,
      why: g.why ?? undefined,
      createdAt: g.created_at,
      completedAt: g.completed_at ?? undefined,
      milestones: [...(g.milestones ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((m) => ({ id: m.id, title: m.title, done: m.done })),
    })),
    xpLog: (xp.data ?? []).map((e) => ({ id: String(e.id), ts: e.created_at, amount: e.amount, reason: e.reason, ref: e.ref })),
    weeklyReviews: (reviews.data ?? []).map((r) => ({
      id: r.id,
      weekKey: r.week_key,
      completedAt: r.created_at,
      feeling: r.feeling,
      adjustment: r.adjustment,
      note: r.note ?? undefined,
      xpThisWeek: r.xp_this_week,
      completionRate: r.completion_rate,
      removedHabits: r.removed_habits,
      addedHabits: r.added_habits,
    })),
    // Missing table = the workouts migration hasn't been run yet; the Gym page still works without ranks.
    workouts: workouts.error
      ? []
      : (workouts.data ?? []).map((w) => ({ day: w.day, focus: w.focus, primary: w.primary_muscles, secondary: w.secondary_muscles })),
    // Same for quests: no table yet means no quests.
    quest: quests.error || !quests.data?.[0] ? null : toQuest(quests.data[0]),
    missions: missions.error ? null : (missions.data ?? []).map((m) => ({ day: m.day, id: m.mission })),
  };
}

// ─────────────────────────────── Quests ───────────────────────────────

export type Quest = {
  key: string;
  title: string;
  /** Monday the quest's week starts (UTC). */
  weekKey: string;
  startedAt: string;
  expiresAt: string;
  swapped: boolean;
  completedAt?: string;
};

const QUEST_COLUMNS = 'quest_key, title, week_key, started_at, expires_at, swapped, completed_at';
type QuestRow = { quest_key: string; title: string; week_key: string; started_at: string; expires_at: string; swapped: boolean; completed_at: string | null };

function toQuest(r: QuestRow): Quest {
  return {
    key: r.quest_key,
    title: r.title,
    weekKey: r.week_key,
    startedAt: r.started_at,
    expiresAt: r.expires_at,
    swapped: r.swapped,
    completedAt: r.completed_at ?? undefined,
  };
}

function questsMissing(error: { message: string } | null) {
  if (error && /quest|schema cache/i.test(error.message)) {
    throw new ApiError('Quests aren’t switched on yet. Run the quests SQL file in Supabase (see the README).');
  }
}

export async function startQuest(): Promise<Quest> {
  const { data, error } = await supabase.rpc('start_quest');
  questsMissing(error);
  fail(error);
  return toQuest(data as QuestRow);
}

export async function swapQuest(): Promise<Quest> {
  const { data, error } = await supabase.rpc('swap_quest');
  questsMissing(error);
  fail(error);
  return toQuest(data as QuestRow);
}

export type QuestResult = 'done' | 'needs-photo' | 'expired' | 'already' | 'none';

export async function completeQuest(userId: string, photoUri: string): Promise<QuestResult> {
  const proofPath = await upload('proofs', userId, photoUri);
  const { data, error } = await supabase.rpc('complete_quest', { p_proof_path: proofPath });
  questsMissing(error);
  fail(error);
  return data as QuestResult;
}

export async function saveCheckIn(c: CheckIn, plan: Plan) {
  const { completedAt: _ignored, ...answers } = c;
  const { error } = await supabase.from('check_ins').insert({ answers, plan });
  fail(error);
}

type NewHabit = { title: string; icon: string; difficulty: Difficulty; proofPrompt?: string };

export async function addHabits(habits: NewHabit[]) {
  if (!habits.length) return;
  const { error } = await supabase
    .from('habits')
    .insert(habits.map((h) => ({ title: h.title, icon: h.icon, difficulty: h.difficulty, proof_prompt: h.proofPrompt ?? null })));
  fail(error);
}

export async function archiveHabits(ids: string[]) {
  if (!ids.length) return;
  const { error } = await supabase.from('habits').update({ archived_at: new Date().toISOString() }).in('id', ids);
  fail(error);
}

export type ToggleResult = 'done' | 'undone' | 'needs-photo' | 'too-many';

export async function toggleHabit(userId: string, habitId: string, day: string, photoUri?: string): Promise<ToggleResult> {
  const proofPath = photoUri ? await upload('proofs', userId, photoUri) : null;
  const { data, error } = await supabase.rpc('toggle_habit', { p_habit_id: habitId, p_day: day, p_proof_path: proofPath });
  fail(error);
  return data as ToggleResult;
}

export type WorkoutResult = 'done' | 'already' | 'needs-photo';

export async function logWorkout(
  userId: string,
  w: { day: string; focus: string; primary: string[]; secondary: string[] },
  photoUri: string
): Promise<WorkoutResult> {
  const proofPath = await upload('proofs', userId, photoUri);
  const { data, error } = await supabase.rpc('log_workout', {
    p_day: w.day,
    p_focus: w.focus,
    p_primary: w.primary,
    p_secondary: w.secondary,
    p_proof_path: proofPath,
  });
  if (error && /log_workout|schema cache/i.test(error.message)) {
    throw new ApiError('Workout logging isn’t switched on yet. Run the workouts SQL file in Supabase (see the README).');
  }
  fail(error);
  return data as WorkoutResult;
}

export async function updateHabit(id: string, h: { title: string; difficulty: Difficulty; proofPrompt: string | null; icon: string }) {
  const { error } = await supabase
    .from('habits')
    .update({ title: h.title, difficulty: h.difficulty, proof_prompt: h.proofPrompt, icon: h.icon })
    .eq('id', id);
  fail(error);
}

export async function submitWeeklyReview(r: {
  weekKey: string;
  feeling: string;
  adjustment: string;
  note?: string;
  completionRate: number;
  removed: string[];
  added: string[];
}) {
  const { error } = await supabase.rpc('submit_weekly_review', {
    p_week_key: r.weekKey,
    p_feeling: r.feeling,
    p_adjustment: r.adjustment,
    p_note: r.note ?? '',
    p_completion_rate: r.completionRate,
    p_removed: r.removed,
    p_added: r.added,
  });
  fail(error);
}

// ─────────────────────────────── Leaderboard ───────────────────────────────

export type Period = 'day' | 'week' | 'month';
export type BoardEntry = { place: number; userId: string; username: string; avatarUri?: string; totalXp: number; xp: number };

export async function leaderboard(period: Period): Promise<{ list: BoardEntry[]; myPlace: number; myXp: number }> {
  const [board, mine] = await Promise.all([
    supabase.rpc('leaderboard', { p_period: period }),
    supabase.rpc('my_place', { p_period: period }).single<{ place: number; xp: number }>(),
  ]);
  fail(board.error);
  fail(mine.error);
  return {
    list: (board.data ?? []).map(
      (r: { place: number; user_id: string; username: string; avatar_url: string | null; total_xp: number; xp: number }) => ({
        place: Number(r.place),
        userId: r.user_id,
        username: r.username,
        avatarUri: r.avatar_url ?? undefined,
        totalXp: r.total_xp,
        xp: Number(r.xp),
      })
    ),
    myPlace: Number(mine.data?.place ?? 1),
    myXp: Number(mine.data?.xp ?? 0),
  };
}

// ─────────────────────────────── Community ───────────────────────────────

const BASE_MESSAGE_COLUMNS = 'id, body, created_at, user_id, author:profiles!messages_user_id_fkey(username, avatar_url, total_xp)';
// "via" (posted through Claude / ChatGPT) comes with the connector SQL; until
// it's run, messages load without it.
let messageColumns = `${BASE_MESSAGE_COLUMNS}, via`;

async function withMessageColumns<T extends { error: { message: string } | null }>(query: (columns: string) => PromiseLike<T>): Promise<T> {
  const res = await query(messageColumns);
  if (res.error && /\bvia\b/.test(res.error.message) && messageColumns !== BASE_MESSAGE_COLUMNS) {
    messageColumns = BASE_MESSAGE_COLUMNS;
    return query(messageColumns);
  }
  return res;
}

type MessageRow = {
  id: number;
  body: string;
  created_at: string;
  user_id: string;
  via?: string | null;
  author: { username: string; avatar_url: string | null; total_xp: number } | null;
};

function toMessage(r: MessageRow, me: string): ChatMessage {
  return {
    id: String(r.id),
    userId: r.user_id,
    author: r.author?.username ?? 'unknown',
    avatarUri: r.author?.avatar_url ?? undefined,
    xp: r.author?.total_xp ?? 0,
    text: r.body,
    ts: r.created_at,
    mine: r.user_id === me,
    viaAi: !!r.via,
  };
}

// Crew chats share the messages table (crew_id set). The public room only
// shows messages without a crew. Before the community games SQL is run there's
// no crew_id column, so the public room loads everything (all public anyway).
let crewColumn = true;

async function inRoom<T extends { error: { message: string } | null }>(crewId: string | null, query: (useCrew: boolean) => PromiseLike<T>): Promise<T> {
  if (!crewColumn && !crewId) return query(false);
  const res = await query(true);
  if (res.error && /crew_id/.test(res.error.message) && !crewId) {
    crewColumn = false;
    return query(false);
  }
  if (res.error && crewId) gamesMissing(res.error);
  return res;
}

/** The latest 100 messages in a room: the public chat, or a crew's chat. */
export async function loadMessages(me: string, crewId: string | null = null): Promise<ChatMessage[]> {
  const { data, error } = await inRoom(crewId, (useCrew) =>
    withMessageColumns((columns) => {
      let q = supabase.from('messages').select(columns);
      if (useCrew) q = crewId ? q.eq('crew_id', crewId) : q.is('crew_id', null);
      return q.order('created_at', { ascending: false }).limit(100).returns<MessageRow[]>();
    })
  );
  fail(error);
  return (data ?? []).reverse().map((r) => toMessage(r, me));
}

export async function loadMessage(id: number, me: string, crewId: string | null = null): Promise<ChatMessage | null> {
  const { data } = await inRoom(crewId, (useCrew) =>
    withMessageColumns((columns) => {
      let q = supabase.from('messages').select(columns).eq('id', id);
      if (useCrew) q = crewId ? q.eq('crew_id', crewId) : q.is('crew_id', null);
      return q.maybeSingle<MessageRow>();
    })
  );
  return data ? toMessage(data, me) : null;
}

export async function postMessage(body: string, me: string, crewId: string | null = null): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('messages')
    .insert(crewId ? { body, crew_id: crewId } : { body })
    .select(BASE_MESSAGE_COLUMNS)
    .single<MessageRow>();
  if (crewId) gamesMissing(error);
  fail(error);
  return toMessage(data!, me);
}

export async function reportMessage(id: string, reason = 'other') {
  fail((await supabase.from('message_reports').insert({ message_id: Number(id), reason })).error);
}

/** Calls `onNew` with each new message in a room. Returns a function that stops listening. */
export function subscribeToMessages(me: string, onNew: (m: ChatMessage) => void, crewId: string | null = null): () => void {
  const channel = supabase
    .channel(crewId ? `crew:${crewId}` : 'community')
    .on(
      'postgres_changes',
      crewId
        ? { event: 'INSERT', schema: 'public', table: 'messages', filter: `crew_id=eq.${crewId}` }
        : { event: 'INSERT', schema: 'public', table: 'messages' },
      async (payload) => {
        const row = payload.new as { id: number; crew_id?: string | null };
        if (!crewId && row.crew_id) return;
        const m = await loadMessage(row.id, me, crewId);
        if (m) onNew(m);
      }
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ──────────────────────────────── Coach AI ────────────────────────────────

export type CoachTurn = { role: 'user' | 'assistant'; text: string };
export type CoachAnswer =
  | { kind: 'reply'; text: string; urgent?: boolean; remaining?: number; limit?: number }
  | { kind: 'limit'; limit?: number }
  /** The AI isn't set up or is down: the app answers from its own tips instead. */
  | { kind: 'offline' };

let coachUp: Promise<boolean> | null = null;
/** Is the AI coach set up on Supabase? Asked once; a missing function answers 404. */
export function coachLive(): Promise<boolean> {
  coachUp ??= fetch(`${SUPABASE_URL}/functions/v1/coach`)
    .then((r) => r.status !== 404)
    .catch(() => {
      coachUp = null;
      return false;
    });
  return coachUp;
}

/** Ask the real AI coach (the "coach" Supabase Edge Function). Never throws. */
export async function askCoach(turns: CoachTurn[], context: string): Promise<CoachAnswer> {
  try {
    const { data, error } = await supabase.functions.invoke('coach', { body: { messages: turns, context } });
    if (error) {
      const res = (error as { context?: unknown }).context;
      if (res instanceof Response && res.status === 429) {
        const body = await res.json().catch(() => ({}));
        return { kind: 'limit', limit: body.limit };
      }
      return { kind: 'offline' };
    }
    if (!data || typeof data.text !== 'string') return { kind: 'offline' };
    return { kind: 'reply', text: data.text, urgent: !!data.urgent, remaining: data.remaining, limit: data.limit };
  } catch {
    return { kind: 'offline' };
  }
}

export type FaceTip = { area: string; what: string; how: string };
export type FaceCheck =
  | { kind: 'tips'; isFace: boolean; note: string; strengths: string[]; workOn: FaceTip[]; colorsNote: string; remaining?: number; limit?: number }
  | { kind: 'limit'; limit?: number }
  | { kind: 'too-big' }
  /** The AI coach function isn't set up on Supabase yet. */
  | { kind: 'off' }
  | { kind: 'offline' };

/**
 * Face check: sends one face photo to the coach function, which answers with
 * what's working and what to work on. Never a score. The photo isn't stored.
 * Never throws.
 */
export async function faceCheck(image: string, mediaType: string): Promise<FaceCheck> {
  try {
    const { data, error } = await supabase.functions.invoke('coach', { body: { mode: 'face', image, mediaType } });
    if (error) {
      const res = (error as { context?: unknown }).context;
      if (res instanceof Response && res.status === 429) {
        const body = await res.json().catch(() => ({}));
        return { kind: 'limit', limit: body.limit };
      }
      if (res instanceof Response && res.status === 413) return { kind: 'too-big' };
      if (res instanceof Response && res.status === 404) return { kind: 'off' };
      if (res instanceof Response && res.status === 503) {
        const body = await res.json().catch(() => ({}));
        if (body.error === 'not-configured') return { kind: 'off' };
      }
      return { kind: 'offline' };
    }
    if (!data || typeof data.is_face !== 'boolean') return { kind: 'offline' };
    return {
      kind: 'tips',
      isFace: data.is_face,
      note: String(data.note ?? ''),
      strengths: Array.isArray(data.strengths) ? data.strengths.map(String) : [],
      workOn: Array.isArray(data.work_on) ? data.work_on : [],
      colorsNote: String(data.colors_note ?? ''),
      remaining: data.remaining,
      limit: data.limit,
    };
  } catch {
    return { kind: 'offline' };
  }
}

// ─────────────────────── Friends, badges, progress photos ───────────────────────

/** Friendly message when the social SQL file hasn't been run yet. */
function socialMissing(error: { message: string } | null) {
  if (error && /friend|badges_of|progress_photos|schema cache/i.test(error.message)) {
    throw new ApiError('Friends, badges and progress photos aren’t switched on yet. Run the social SQL file in Supabase (see the README).');
  }
}

export type FriendStatus = 'me' | 'friend' | 'incoming' | 'outgoing' | 'none';
export type Friend = {
  userId: string;
  username: string;
  name: string;
  avatarUri?: string;
  totalXp: number;
  /** Only for friends and you. */
  weekXp?: number;
  streak?: number;
  freezeReady?: boolean;
  status: Exclude<FriendStatus, 'none'>;
};

export async function friendsOverview(): Promise<Friend[]> {
  const { data, error } = await supabase.rpc('friends_overview');
  socialMissing(error);
  fail(error);
  return (
    (data ?? []) as {
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      total_xp: number;
      week_xp: number | null;
      streak: number | null;
      freeze_ready: boolean | null;
      status: Friend['status'];
    }[]
  ).map((r) => ({
    userId: r.user_id,
    username: r.username,
    name: r.display_name,
    avatarUri: r.avatar_url ?? undefined,
    totalXp: r.total_xp,
    weekXp: r.week_xp ?? undefined,
    streak: r.streak ?? undefined,
    freezeReady: r.freeze_ready ?? undefined,
    status: r.status,
  }));
}

export type FriendRequestResult = 'sent' | 'accepted' | 'already' | 'pending' | 'not-found' | 'self' | 'limit';

export async function friendRequest(username: string): Promise<FriendRequestResult> {
  const { data, error } = await supabase.rpc('friend_request', { p_username: username });
  socialMissing(error);
  fail(error);
  return data as FriendRequestResult;
}

export async function friendRespond(userId: string, accept: boolean) {
  const { error } = await supabase.rpc('friend_respond', { p_user: userId, p_accept: accept });
  socialMissing(error);
  fail(error);
}

export async function friendRemove(userId: string) {
  const { error } = await supabase.rpc('friend_remove', { p_user: userId });
  socialMissing(error);
  fail(error);
}

/** Never throws: 'none' if it can't be checked. */
export async function friendStatus(userId: string): Promise<FriendStatus> {
  const { data, error } = await supabase.rpc('friend_status', { p_user: userId });
  return error ? 'none' : (data as FriendStatus);
}

/** Badge keys someone has earned (see lib/badges.ts). Empty if badges aren't set up yet. */
export async function badgesOf(userId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc('badges_of', { p_user: userId });
  return error ? [] : ((data as string[] | null) ?? []);
}

export type ProgressKind = 'face' | 'physique' | 'other';
export type ProgressPhoto = { id: string; day: string; kind: ProgressKind; path: string; uri: string };

export async function loadProgressPhotos(): Promise<ProgressPhoto[]> {
  const { data, error } = await supabase.from('progress_photos').select('id, day, kind, path').order('day').order('created_at');
  socialMissing(error);
  fail(error);
  const rows = (data ?? []) as { id: string; day: string; kind: ProgressKind; path: string }[];
  if (!rows.length) return [];
  const { data: signed } = await supabase.storage.from('proofs').createSignedUrls(
    rows.map((r) => r.path),
    60 * 60
  );
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return rows.filter((r) => urls.get(r.path)).map((r) => ({ ...r, uri: urls.get(r.path)! }));
}

export async function addProgressPhoto(userId: string, uri: string, kind: ProgressKind) {
  const path = await upload('proofs', userId, uri, 'progress');
  const { error } = await supabase.from('progress_photos').insert({ day: dayKey(), kind, path });
  if (error) {
    await supabase.storage.from('proofs').remove([path]);
    if (/row-level security/i.test(error.message)) {
      throw new ApiError(
        kind === 'physique' ? 'Couldn’t save it. Body photos are 18+ only, and you can add 3 photos a day.' : 'That’s 3 progress photos today already. Come back tomorrow.'
      );
    }
    socialMissing(error);
    fail(error);
  }
}

/** Deletes the photo file and its entry for good. */
export async function deleteProgressPhoto(p: ProgressPhoto) {
  await supabase.storage.from('proofs').remove([p.path]);
  const { error } = await supabase.from('progress_photos').delete().eq('id', p.id);
  fail(error);
}

// ───────────────────────── Editing your routine ─────────────────────────

function liftsMissing(error: { message: string } | null) {
  if (error && /lift_records|schema cache|permission denied for table check_ins/i.test(error.message)) {
    throw new ApiError('Routine editing isn’t switched on yet. Run the lifts SQL file in Supabase (see the README).');
  }
}

/** Saves an edited plan over your latest check-in's plan (no new check-in). */
export async function savePlan(plan: Plan) {
  const { data, error } = await supabase.from('check_ins').select('id').order('created_at', { ascending: false }).limit(1);
  fail(error);
  const id = data?.[0]?.id;
  if (!id) throw new ApiError('Finish your check-in first.');
  const res = await supabase.from('check_ins').update({ plan }).eq('id', id);
  liftsMissing(res.error);
  fail(res.error);
}

// ──────────────── Friends today, nudges, reactions, blocking, moderators ────────────────

/** Friendly message when the friends & safety SQL file hasn't been run yet. */
function safetyMissing(error: { message: string } | null) {
  if (error && /friends_today|nudge|message_reactions|block|my_blocks|mod_|is_moderator|schema cache|does not exist/i.test(error.message)) {
    throw new ApiError('This isn’t switched on yet. Run the friends & safety SQL file in Supabase (see the README).');
  }
}

export type FriendToday = {
  userId: string;
  username: string;
  name: string;
  avatarUri?: string;
  habitsDone: number;
  workedOut: boolean;
  streak: number;
  /** Days in a row you were both active. */
  together: number;
  nudged: boolean;
};

/** Your friends today. Empty (never throws) if the SQL isn't run or friends are locked. */
export async function friendsToday(day = dayKey()): Promise<FriendToday[]> {
  const { data, error } = await supabase.rpc('friends_today', { p_day: day });
  if (error) return [];
  return (
    (data ?? []) as {
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      habits_done: number;
      worked_out: boolean;
      streak: number;
      together: number;
      nudged: boolean;
    }[]
  ).map((r) => ({
    userId: r.user_id,
    username: r.username,
    name: r.display_name,
    avatarUri: r.avatar_url ?? undefined,
    habitsDone: r.habits_done,
    workedOut: r.worked_out,
    streak: r.streak,
    together: r.together,
    nudged: r.nudged,
  }));
}

export async function nudgeFriend(userId: string, day = dayKey()): Promise<'sent' | 'already' | 'not-friend'> {
  const { data, error } = await supabase.rpc('nudge_friend', { p_user: userId, p_day: day });
  safetyMissing(error);
  fail(error);
  return data as 'sent' | 'already' | 'not-friend';
}

export type Nudge = { id: string; fromUser: string; username: string; avatarUri?: string; ts: string };

/** Nudges you haven't seen. Empty (never throws) if the SQL isn't run. */
export async function myNudges(): Promise<Nudge[]> {
  const { data, error } = await supabase.rpc('my_nudges');
  if (error) return [];
  return ((data ?? []) as { id: number; from_user: string; username: string; avatar_url: string | null; created_at: string }[]).map((r) => ({
    id: String(r.id),
    fromUser: r.from_user,
    username: r.username,
    avatarUri: r.avatar_url ?? undefined,
    ts: r.created_at,
  }));
}

export async function nudgesSeen() {
  await supabase.rpc('nudges_seen');
}

export const REACTIONS = ['🔥', '💪', '😂', '👻'] as const;
export type Reaction = (typeof REACTIONS)[number];
export type ReactionCount = { emoji: Reaction; count: number; mine: boolean };

/** Reactions on these messages, by message id. Empty (never throws) if the SQL isn't run. */
export async function loadReactions(messageIds: string[], me: string): Promise<Record<string, ReactionCount[]>> {
  if (!messageIds.length) return {};
  const { data, error } = await supabase
    .from('message_reactions')
    .select('message_id, user_id, emoji')
    .in('message_id', messageIds.map(Number));
  if (error) return {};
  const out: Record<string, ReactionCount[]> = {};
  for (const r of (data ?? []) as { message_id: number; user_id: string; emoji: Reaction }[]) {
    const list = (out[String(r.message_id)] ??= []);
    let c = list.find((x) => x.emoji === r.emoji);
    if (!c) list.push((c = { emoji: r.emoji, count: 0, mine: false }));
    c.count++;
    if (r.user_id === me) c.mine = true;
  }
  for (const list of Object.values(out)) list.sort((a, b) => REACTIONS.indexOf(a.emoji) - REACTIONS.indexOf(b.emoji));
  return out;
}

export async function setReaction(messageId: string, emoji: Reaction, on: boolean) {
  const { error } = on
    ? await supabase.from('message_reactions').insert({ message_id: Number(messageId), emoji })
    : await supabase.from('message_reactions').delete().eq('message_id', Number(messageId)).eq('emoji', emoji);
  if (error && /duplicate key/i.test(error.message)) return;
  safetyMissing(error);
  fail(error);
}

/** True if you've ever posted in Community (for the getting-started checklist). */
export async function hasPosted(me: string): Promise<boolean> {
  const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true }).eq('user_id', me);
  return (count ?? 0) > 0;
}

export async function blockUser(userId: string) {
  const { error } = await supabase.rpc('block_user', { p_user: userId });
  safetyMissing(error);
  fail(error);
}

export async function unblockUser(userId: string) {
  const { error } = await supabase.rpc('unblock_user', { p_user: userId });
  safetyMissing(error);
  fail(error);
}

export type BlockedPerson = { userId: string; username: string; avatarUri?: string };

export async function myBlocks(): Promise<BlockedPerson[]> {
  const { data, error } = await supabase.rpc('my_blocks');
  safetyMissing(error);
  fail(error);
  return ((data ?? []) as { user_id: string; username: string; avatar_url: string | null }[]).map((r) => ({
    userId: r.user_id,
    username: r.username,
    avatarUri: r.avatar_url ?? undefined,
  }));
}

/** False (never throws) if you aren't one or the SQL isn't run. */
export async function isModerator(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_moderator');
  return !error && data === true;
}

export type ReportedMessage = {
  messageId: string;
  text: string;
  authorId: string;
  author: string;
  postedAt: string;
  hidden: boolean;
  reports: number;
  reasons: string[];
  lastReport: string;
  authorBanned: boolean;
};

export async function modQueue(): Promise<ReportedMessage[]> {
  const { data, error } = await supabase.rpc('mod_queue');
  safetyMissing(error);
  fail(error);
  return (
    (data ?? []) as {
      message_id: number;
      body: string;
      author_id: string;
      author: string;
      posted_at: string;
      hidden: boolean;
      reports: number;
      reasons: string[];
      last_report: string;
      author_banned: boolean;
    }[]
  ).map((r) => ({
    messageId: String(r.message_id),
    text: r.body,
    authorId: r.author_id,
    author: r.author,
    postedAt: r.posted_at,
    hidden: r.hidden,
    reports: r.reports,
    reasons: r.reasons ?? [],
    lastReport: r.last_report,
    authorBanned: r.author_banned,
  }));
}

export async function modAct(messageId: string, action: 'remove' | 'keep' | 'ban') {
  const { error } = await supabase.rpc('mod_act', { p_message: Number(messageId), p_action: action });
  fail(error);
}

export type BannedPerson = { userId: string; username: string; bannedAt: string };

export async function modBans(): Promise<BannedPerson[]> {
  const { data, error } = await supabase.rpc('mod_bans');
  safetyMissing(error);
  fail(error);
  return ((data ?? []) as { user_id: string; username: string; banned_at: string }[]).map((r) => ({
    userId: r.user_id,
    username: r.username,
    bannedAt: r.banned_at,
  }));
}

export async function modUnban(userId: string) {
  const { error } = await supabase.rpc('mod_unban', { p_user: userId });
  fail(error);
}

export type InviteResult = 'joined' | 'friends' | 'already' | 'not-found' | 'self' | 'blocked' | 'limit' | 'locked';

/** Accept a friend's invite: you become friends (and maybe both get XP). */
export async function acceptInvite(username: string): Promise<InviteResult> {
  const { data, error } = await supabase.rpc('accept_invite', { p_username: username });
  if (error && /accept_invite|schema cache|does not exist/i.test(error.message)) {
    throw new ApiError('Invites aren’t switched on yet. Run the invites SQL file in Supabase (see the README).');
  }
  fail(error);
  return data as InviteResult;
}

/** How many people joined with your link. 0 (never throws) if the SQL isn't run. */
export async function invitesJoined(me: string): Promise<number> {
  const { count, error } = await supabase.from('invites').select('invitee', { count: 'exact', head: true }).eq('inviter', me);
  return error ? 0 : (count ?? 0);
}

// ──────────────────────────── Community games ────────────────────────────
// Crews, the wins feed, friend challenges and the weekly community challenge
// (supabase/migrations/20261225000000_community_games.sql).

/** Friendly message when the community games SQL file hasn't been run yet. */
function gamesMissing(error: { message: string } | null) {
  // Only "missing table / function / column" errors: the game rules' own
  // messages ("You're already in a crew") mention crews too.
  if (error && /schema cache|does not exist|could not find/i.test(error.message)) {
    throw new ApiError('Crews, wins and challenges aren’t switched on yet. Run the community games SQL file in Supabase (see the README).');
  }
}

export type CrewMember = { id: string; username: string; avatarUri?: string; totalXp: number; weekXp: number; leader: boolean };
export type MyCrew = {
  id: string;
  name: string;
  emoji: string;
  code: string;
  isOpen: boolean;
  isLeader: boolean;
  weekXp: number;
  goal: number;
  goalHit: boolean;
  place: number;
  members: CrewMember[];
};
export type CrewRow = { id: string; name: string; emoji: string; isOpen: boolean; members: number; weekXp: number; place: number; mine: boolean };

/** Your crew, or null if you're not in one. Also pays the weekly goal bonus when it's reached. */
export async function myCrew(): Promise<MyCrew | null> {
  const { data, error } = await supabase.rpc('my_crew');
  gamesMissing(error);
  fail(error);
  const r = ((data ?? []) as Record<string, unknown>[])[0];
  if (!r) return null;
  const members = ((r.members ?? []) as { id: string; username: string; avatar_url: string | null; total_xp: number; week_xp: number; leader: boolean }[])
    .map((m) => ({
      id: m.id,
      username: m.username,
      avatarUri: m.avatar_url ?? undefined,
      totalXp: Number(m.total_xp),
      weekXp: Number(m.week_xp),
      leader: !!m.leader,
    }))
    .sort((a, b) => b.weekXp - a.weekXp);
  return {
    id: String(r.id),
    name: String(r.name),
    emoji: String(r.emoji),
    code: String(r.code),
    isOpen: !!r.is_open,
    isLeader: !!r.is_leader,
    weekXp: Number(r.week_xp),
    goal: Number(r.goal),
    goalHit: !!r.goal_hit,
    place: Number(r.place),
    members,
  };
}

/** Crews in your age group, most XP this week first. */
export async function crewBoard(): Promise<CrewRow[]> {
  const { data, error } = await supabase.rpc('crew_board');
  gamesMissing(error);
  fail(error);
  return ((data ?? []) as { id: string; name: string; emoji: string; is_open: boolean; members: number; week_xp: number; place: number; mine: boolean }[]).map(
    (r) => ({ id: r.id, name: r.name, emoji: r.emoji, isOpen: r.is_open, members: Number(r.members), weekXp: Number(r.week_xp), place: Number(r.place), mine: r.mine })
  );
}

export async function createCrew(name: string, emoji: string, open: boolean): Promise<string> {
  const { data, error } = await supabase.rpc('create_crew', { p_name: name, p_emoji: emoji, p_open: open });
  gamesMissing(error);
  fail(error);
  return String(data);
}

export async function joinCrew(by: { code: string } | { id: string }): Promise<string> {
  const { data, error } = await supabase.rpc('join_crew', 'code' in by ? { p_code: by.code } : { p_crew: by.id });
  gamesMissing(error);
  fail(error);
  return String(data);
}

export async function leaveCrew() {
  const { error } = await supabase.rpc('leave_crew');
  gamesMissing(error);
  fail(error);
}

export async function kickFromCrew(userId: string) {
  const { error } = await supabase.rpc('kick_from_crew', { p_user: userId });
  gamesMissing(error);
  fail(error);
}

export async function updateCrew(name: string, emoji: string, open: boolean) {
  const { error } = await supabase.rpc('update_crew', { p_name: name, p_emoji: emoji, p_open: open });
  gamesMissing(error);
  fail(error);
}

export type Win = { id: string; userId: string; username: string; avatarUri?: string; totalXp: number; kind: string; key: string; ts: string; mine: boolean };

/** The latest wins from everyone (people you blocked are left out by the database). */
export async function loadWins(me: string): Promise<Win[]> {
  const { data, error } = await supabase
    .from('wins')
    .select('id, kind, key, created_at, user_id, author:profiles!wins_user_id_fkey(username, avatar_url, total_xp)')
    .order('created_at', { ascending: false })
    .limit(60);
  gamesMissing(error);
  fail(error);
  return (
    (data ?? []) as unknown as {
      id: number;
      kind: string;
      key: string;
      created_at: string;
      user_id: string;
      author: { username: string; avatar_url: string | null; total_xp: number } | null;
    }[]
  ).map((r) => ({
    id: String(r.id),
    userId: r.user_id,
    username: r.author?.username ?? 'someone',
    avatarUri: r.author?.avatar_url ?? undefined,
    totalXp: r.author?.total_xp ?? 0,
    kind: r.kind,
    key: r.key,
    ts: r.created_at,
    mine: r.user_id === me,
  }));
}

/** Reactions on these wins, by win id. Empty (never throws) if the SQL isn't run. */
export async function loadWinReactions(winIds: string[], me: string): Promise<Record<string, ReactionCount[]>> {
  if (!winIds.length) return {};
  const { data, error } = await supabase
    .from('win_reactions')
    .select('win_id, emoji, user_id')
    .in('win_id', winIds.map(Number));
  if (error) return {};
  const out: Record<string, ReactionCount[]> = {};
  for (const r of (data ?? []) as { win_id: number; emoji: Reaction; user_id: string }[]) {
    const list = (out[String(r.win_id)] ??= []);
    const hit = list.find((x) => x.emoji === r.emoji);
    if (hit) {
      hit.count += 1;
      hit.mine ||= r.user_id === me;
    } else list.push({ emoji: r.emoji, count: 1, mine: r.user_id === me });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => REACTIONS.indexOf(a.emoji) - REACTIONS.indexOf(b.emoji));
  return out;
}

export async function setWinReaction(winId: string, emoji: Reaction, on: boolean) {
  const { error } = on
    ? await supabase.from('win_reactions').insert({ win_id: Number(winId), emoji })
    : await supabase.from('win_reactions').delete().eq('win_id', Number(winId)).eq('emoji', emoji);
  if (error && /duplicate/i.test(error.message)) return;
  gamesMissing(error);
  fail(error);
}

/** Whether your wins are posted. null when the SQL isn't run yet. */
export async function loadShareWins(me: string): Promise<boolean | null> {
  const { data, error } = await supabase.from('private_profiles').select('share_wins').eq('id', me).maybeSingle<{ share_wins: boolean }>();
  if (error || !data) return null;
  return data.share_wins;
}

export async function setShareWins(on: boolean) {
  const { error } = await supabase.rpc('set_share_wins', { p_on: on });
  gamesMissing(error);
  fail(error);
}

export type Challenge = {
  id: string;
  kind: string;
  status: 'pending' | 'active' | 'declined' | 'cancelled' | 'finished';
  /** You sent it. */
  mineSent: boolean;
  otherId: string;
  otherUsername: string;
  otherAvatar?: string;
  myScore: number | null;
  otherScore: number | null;
  startsAt: string | null;
  endsAt: string | null;
  won: boolean;
  draw: boolean;
};

/** Your friend challenges (wraps up any that just ended, paying the winner). */
export async function myChallenges(): Promise<Challenge[]> {
  const { data, error } = await supabase.rpc('my_challenges');
  gamesMissing(error);
  fail(error);
  return (
    (data ?? []) as {
      id: string;
      kind: string;
      status: Challenge['status'];
      mine_sent: boolean;
      other_id: string;
      other_username: string;
      other_avatar: string | null;
      my_score: number | null;
      other_score: number | null;
      starts_at: string | null;
      ends_at: string | null;
      won: boolean;
      draw: boolean;
    }[]
  ).map((r) => ({
    id: r.id,
    kind: r.kind,
    status: r.status,
    mineSent: r.mine_sent,
    otherId: r.other_id,
    otherUsername: r.other_username,
    otherAvatar: r.other_avatar ?? undefined,
    myScore: r.my_score == null ? null : Number(r.my_score),
    otherScore: r.other_score == null ? null : Number(r.other_score),
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    won: !!r.won,
    draw: !!r.draw,
  }));
}

export async function challengeFriend(userId: string, kind: string) {
  const { error } = await supabase.rpc('challenge_friend', { p_user: userId, p_kind: kind });
  gamesMissing(error);
  fail(error);
}

export async function answerChallenge(id: string, accept: boolean) {
  const { error } = await supabase.rpc('challenge_respond', { p_id: id, p_accept: accept });
  gamesMissing(error);
  fail(error);
}

export async function cancelChallenge(id: string) {
  const { error } = await supabase.rpc('challenge_cancel', { p_id: id });
  gamesMissing(error);
  fail(error);
}

export type CommunityChallenge = { kind: string; target: number; progress: number; helpers: number; mine: number; completed: boolean; endsAt: string };

/** This week's community challenge (also pays everyone who helped once it's reached). */
export async function communityChallenge(): Promise<CommunityChallenge | null> {
  const { data, error } = await supabase.rpc('community_challenge');
  gamesMissing(error);
  fail(error);
  const r = ((data ?? []) as { kind: string; target: number; progress: number; helpers: number; mine: number; completed: boolean; ends_at: string }[])[0];
  if (!r) return null;
  return {
    kind: r.kind,
    target: Number(r.target),
    progress: Number(r.progress),
    helpers: Number(r.helpers),
    mine: Number(r.mine),
    completed: !!r.completed,
    endsAt: r.ends_at,
  };
}

// ─────────────────────────── The Phantom's path ───────────────────────────
export async function myAdventure(): Promise<Adventure> {
  const { data, error } = await supabase.rpc('my_adventure', { p_since: sinceMidnight() });
  gamesMissing(error);
  fail(error);
  const r = ((data ?? []) as { state: Adventure['state']; steps: number; path: number; hp: number; damage: number; beaten: number; just_won: boolean }[])[0];
  if (!r) throw new ApiError('Couldn’t load your path. Try again.');
  return {
    state: r.state,
    steps: Number(r.steps),
    path: Number(r.path),
    hp: Number(r.hp),
    damage: Number(r.damage),
    beaten: Number(r.beaten),
    justWon: !!r.just_won,
  };
}

// ─────────────── Every day: missions, ghost gear, reminders, numbers ───────────────
// supabase/migrations/20261226000000_daily.sql and the `push` Edge Function.

function dailyMissing(error: { message: string } | null) {
  if (error && /schema cache|does not exist|could not find/i.test(error.message)) {
    throw new ApiError('This isn’t switched on yet. Run the daily SQL file in Supabase (see the README).');
  }
}

/** True if it counted, false if today's was already done. */
export async function completeMission(day: string, id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('complete_mission', { p_day: day, p_mission: id });
  dailyMissing(error);
  fail(error);
  return !!data;
}

export type MyGhost = { counts: GearCounts; outfit: Outfit };

/** Your gear, or null until the SQL is run. */
export async function myGhost(): Promise<MyGhost | null> {
  const { data, error } = await supabase.rpc('my_ghost');
  const r = error ? null : ((data ?? []) as (GearCounts & Outfit)[])[0];
  if (!r) return null;
  return {
    counts: { perfect: Number(r.perfect), bosses: Number(r.bosses), crew: Number(r.crew), missions: Number(r.missions) },
    outfit: { hat: r.hat, face: r.face, cape: r.cape, aura: r.aura, trail: r.trail },
  };
}

export async function setGhost(slot: Slot, item: string | null) {
  const { error } = await supabase.rpc('set_ghost', { p_slot: slot, p_item: item });
  dailyMissing(error);
  fail(error);
}

export async function ghostsOf(ids: string[]): Promise<Record<string, Outfit>> {
  const { data, error } = await supabase.from('ghosts').select('user_id, hat, face, cape, aura, trail').in('user_id', ids);
  fail(error);
  return Object.fromEntries((data ?? []).map(({ user_id, ...outfit }) => [user_id, outfit as Outfit]));
}

/**
 * The reminder function's address on Supabase. The code is in
 * supabase/functions/push; Supabase picked this name when it was created, and
 * the address can't be changed. The clock in the daily SQL file calls it too.
 */
const PUSH_FUNCTION = 'rapid-task';

/** The reminder function's public key, or null if it isn't set up yet. */
export async function pushKey(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke(PUSH_FUNCTION, { body: { action: 'key' } });
  return !error && typeof data?.key === 'string' ? data.key : null;
}

/** Sends one reminder to your own phone. */
export async function pushTest(): Promise<'sent' | 'none' | 'wait' | 'failed'> {
  const { data, error } = await supabase.functions.invoke(PUSH_FUNCTION, { body: { action: 'test' } });
  const res = (error as { context?: unknown } | null)?.context;
  if (res instanceof Response && res.status === 429) return 'wait';
  if (error) return 'failed';
  return data?.sent > 0 ? 'sent' : 'none';
}

export async function pushOn(endpoint: string, p256dh: string, auth: string, tz: string) {
  const { error } = await supabase.rpc('push_on', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth, p_tz: tz });
  dailyMissing(error);
  fail(error);
}

export async function pushOff(endpoint: string) {
  const { error } = await supabase.rpc('push_off', { p_endpoint: endpoint });
  fail(error);
}

export type PushPrefs = { hour: number; daily: boolean; friends: boolean };

export async function pushPrefs(): Promise<PushPrefs> {
  const { data, error } = await supabase.from('push_prefs').select('hour, daily, friends').maybeSingle();
  dailyMissing(error);
  fail(error);
  return data ?? { hour: 18, daily: true, friends: true };
}

export async function setPushPrefs(p: PushPrefs) {
  const { error } = await supabase.rpc('push_set', { p_hour: p.hour, p_daily: p.daily, p_friends: p.friends });
  dailyMissing(error);
  fail(error);
}

export type AppStats = {
  people: number;
  today: number;
  week: number;
  /** % of people active on a day who were back the next day. Null if there's no data yet. */
  back: number | null;
  devices: number;
  last_tick: string | null;
  days: { day: string; active: number; joined: number }[];
};

/** Moderators only: totals, no names. */
export async function appStats(): Promise<AppStats> {
  const { data, error } = await supabase.rpc('app_stats');
  dailyMissing(error);
  fail(error);
  return data as AppStats;
}
