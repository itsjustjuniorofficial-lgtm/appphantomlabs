import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import type { Challenge, Group, GroupPeek, LogResult, NewChallenge } from './group';
import { supabase } from './supabase';
import type { ChatMessage, PublicProfile, User } from './types';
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
  if (/failed to fetch|network request failed|load failed|networkerror/i.test(error.message)) throw new ApiError('No connection. Check your internet and try again.');
  throw new ApiError(error.message);
}

/** A table or function isn't there yet: the owner still has to run that SQL file. */
function missing(error: { message: string } | null, what: string) {
  if (error && /schema cache|does not exist|could not find/i.test(error.message)) {
    throw new ApiError(`${what} aren’t switched on yet. Run the newest SQL file in Supabase (see the README).`);
  }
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
export async function loadMe(userId: string, email: string): Promise<{ user: User; totalXp: number } | null> {
  const [{ data: p, error: e1 }, { data: priv, error: e2 }] = await Promise.all([
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle<ProfileRow>(),
    supabase.from('private_profiles').select('birthdate').eq('id', userId).maybeSingle(),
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
  };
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

export async function uploadAvatar(userId: string, uri: string): Promise<string> {
  const type = contentType(uri);
  const path = `${userId}/${uid()}.${type.split('/')[1]}`;
  const up = await supabase.storage.from('avatars').upload(path, await readBytes(uri), { contentType: type });
  fail(up.error);
  const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId);
  fail(error);
  return url;
}

export async function removeAvatar(userId: string) {
  const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId);
  fail(error);
}

// ─────────────────────────────── Your group ───────────────────────────────
// supabase/migrations/20261230000000_friend_challenges.sql

type ChallengeRow = Omit<Challenge, 'createdAt' | 'endsAt' | 'people' | 'logs'> & {
  created_at: string;
  ends_at: string;
  people: { id: string; total: number; finished_at: string | null }[];
  logs: (Omit<Challenge['logs'][number], 'id'> & { id: number })[];
};
type GroupRow = {
  id: string;
  name: string;
  code: string;
  teen: boolean;
  leader: string;
  members: { id: string; username: string; avatar_url: string | null; total_xp: number; week_xp: number }[];
  last_week: { id: string; xp: number } | null;
  live: ChallengeRow[];
  past: ChallengeRow[];
  finished: number;
  firsts: number;
};

const toChallenge = ({ created_at, ends_at, people, logs, ...c }: ChallengeRow): Challenge => ({
  ...c,
  createdAt: created_at,
  endsAt: ends_at,
  people: people.map((p) => ({ id: p.id, total: p.total, finishedAt: p.finished_at })),
  logs: logs.map((l) => ({ ...l, id: String(l.id) })),
});

/** Everything about your group, or null when you're not in one. */
export async function myGroup(): Promise<Group | null> {
  const { data, error } = await supabase.rpc('my_group');
  missing(error, 'Groups');
  fail(error);
  const g = data as GroupRow | null;
  if (!g) return null;
  return {
    id: g.id,
    name: g.name,
    code: g.code,
    teen: g.teen,
    leader: g.leader,
    // Most XP this week first.
    members: g.members
      .map((m) => ({ id: m.id, username: m.username, avatarUri: m.avatar_url ?? undefined, totalXp: m.total_xp, weekXp: m.week_xp }))
      .sort((a, b) => b.weekXp - a.weekXp || a.username.localeCompare(b.username)),
    lastWeek: g.last_week,
    live: g.live.map(toChallenge),
    past: g.past.map(toChallenge),
    finished: g.finished,
    firsts: g.firsts,
  };
}

/** Whose group a code belongs to, before joining. */
export async function peekGroup(code: string): Promise<GroupPeek> {
  const { data, error } = await supabase.rpc('peek_group', { p_code: code });
  missing(error, 'Groups');
  fail(error);
  const p = data as { state: GroupPeek['state']; teen?: boolean; name?: string; people?: { username: string; avatar_url: string | null }[] };
  return { state: p.state, teen: p.teen, name: p.name ?? '', people: (p.people ?? []).map((x) => ({ username: x.username, avatarUri: x.avatar_url ?? undefined })) };
}

export async function createGroup(name: string) {
  const { error } = await supabase.rpc('create_crew', { p_name: name, p_emoji: '👻', p_open: false });
  missing(error, 'Groups');
  fail(error);
}

export async function joinGroup(code: string) {
  const { data, error } = await supabase.rpc('join_crew', { p_code: code });
  missing(error, 'Groups');
  fail(error);
  if (!data) throw new ApiError('No group has that code. Check it with your friend.');
}

export async function leaveGroup() {
  fail((await supabase.rpc('leave_crew')).error);
}

/** Leader only. */
export async function renameGroup(name: string) {
  fail((await supabase.rpc('update_crew', { p_name: name, p_emoji: '👻', p_open: false })).error);
}

/** Leader only. They can't rejoin. */
export async function kickFromGroup(userId: string) {
  fail((await supabase.rpc('kick_from_crew', { p_user: userId })).error);
}

/** Gives back the new challenge's id. */
export async function startChallenge(c: NewChallenge): Promise<string> {
  const { data, error } = await supabase.rpc('start_challenge', {
    p_preset: 'preset' in c ? c.preset : null,
    p_title: 'title' in c ? c.title : null,
    p_unit: 'unit' in c ? c.unit : null,
    p_target: 'target' in c ? c.target : null,
    p_days: c.days,
    p_people: c.people,
  });
  missing(error, 'Challenges');
  fail(error);
  return data as string;
}

export async function cancelChallenge(id: string) {
  fail((await supabase.rpc('cancel_group_challenge', { p_id: id })).error);
}

/** `day` is today on this phone. `camera`: the push-up counter counted them. */
export async function logChallenge(id: string, amount: number, day: string, camera = false): Promise<LogResult> {
  const { data, error } = await supabase.rpc('log_challenge', { p_id: id, p_amount: amount, p_day: day, p_camera: camera });
  fail(error);
  return data as LogResult;
}

export async function undoLog(logId: string) {
  fail((await supabase.rpc('undo_log', { p_log: Number(logId) })).error);
}

/** true = legit, false = no way, null = take your vote back. */
export async function voteLog(logId: string, legit: boolean | null) {
  fail((await supabase.rpc('vote_log', { p_log: Number(logId), p_legit: legit })).error);
}

// ─────────────────────────────── Group chat ───────────────────────────────

const MESSAGE_COLUMNS = 'id, body, created_at, user_id, author:profiles!messages_user_id_fkey(username, avatar_url, total_xp)';

type MessageRow = {
  id: number;
  body: string;
  created_at: string;
  user_id: string;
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
  };
}

/** The latest 100 messages in your group's chat. */
export async function loadMessages(me: string, groupId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('crew_id', groupId)
    .order('created_at', { ascending: false })
    .limit(100)
    .returns<MessageRow[]>();
  fail(error);
  return (data ?? []).reverse().map((r) => toMessage(r, me));
}

export async function postMessage(body: string, me: string, groupId: string): Promise<ChatMessage> {
  const { data, error } = await supabase.from('messages').insert({ body, crew_id: groupId }).select(MESSAGE_COLUMNS).single<MessageRow>();
  fail(error);
  return toMessage(data!, me);
}

export async function reportMessage(id: string, reason = 'other') {
  fail((await supabase.from('message_reports').insert({ message_id: Number(id), reason })).error);
}

/** Calls `onNew` with each new message. Returns a function that stops listening. */
export function subscribeToMessages(me: string, groupId: string, onNew: (m: ChatMessage) => void): () => void {
  const channel = supabase
    .channel(`crew:${groupId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `crew_id=eq.${groupId}` }, async (payload) => {
      const id = (payload.new as { id: number }).id;
      const { data } = await supabase.from('messages').select(MESSAGE_COLUMNS).eq('id', id).maybeSingle<MessageRow>();
      if (data) onNew(toMessage(data, me));
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ─────────────────────── Reactions, blocking, moderators ───────────────────────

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
  fail(error);
}

export async function blockUser(userId: string) {
  const { error } = await supabase.rpc('block_user', { p_user: userId });
  fail(error);
}

export async function unblockUser(userId: string) {
  const { error } = await supabase.rpc('unblock_user', { p_user: userId });
  fail(error);
}

export type BlockedPerson = { userId: string; username: string; avatarUri?: string };

export async function myBlocks(): Promise<BlockedPerson[]> {
  const { data, error } = await supabase.rpc('my_blocks');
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

// ─────────────────────────────── Reminders ───────────────────────────────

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
  fail(error);
}

export async function pushOff(endpoint: string) {
  const { error } = await supabase.rpc('push_off', { p_endpoint: endpoint });
  fail(error);
}

export type PushPrefs = { hour: number; daily: boolean; friends: boolean };

export async function pushPrefs(): Promise<PushPrefs> {
  const { data, error } = await supabase.from('push_prefs').select('hour, daily, friends').maybeSingle();
  fail(error);
  return data ?? { hour: 18, daily: true, friends: true };
}

export async function setPushPrefs(p: PushPrefs) {
  const { error } = await supabase.rpc('push_set', { p_hour: p.hour, p_daily: p.daily, p_friends: p.friends });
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
  fail(error);
  return data as AppStats;
}
