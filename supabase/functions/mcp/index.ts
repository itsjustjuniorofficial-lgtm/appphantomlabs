// Phantom Labs connector for Claude, ChatGPT and other AI apps: an MCP server
// (Model Context Protocol) running as a Supabase Edge Function (Deno).
//
// How it works
// - Someone adds https://<project>.supabase.co/functions/v1/mcp to Claude or
//   ChatGPT. The AI app finds Supabase's OAuth server through
//   /.well-known/oauth-protected-resource, the person logs in on the app's
//   consent page (src/app/oauth/consent.tsx) and taps Allow.
// - Every request then carries that person's own access token. This function
//   checks it and calls the database AS THEM, with the public (anon) key: Row
//   Level Security, the XP functions, the limits and the plan locks all apply
//   exactly as they do in the app. No service_role key is used here.
// - It's stateless: each request builds a fresh server for the person asking.
//
// Deploy with "Verify JWT" OFF (supabase/config.toml does that for the CLI):
// the AI app has to reach the sign-in instructions before it has a token, and
// this function checks every token itself.
//
// Env (all optional; Supabase provides SUPABASE_URL and SUPABASE_ANON_KEY):
//   MCP_PUBLIC_URL   the address people paste into Claude / ChatGPT, if it isn't
//                    <SUPABASE_URL>/functions/v1/mcp (e.g. a custom domain)

import { McpServer } from 'npm:@modelcontextprotocol/sdk@1.32.2/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from 'npm:@modelcontextprotocol/sdk@1.32.2/server/webStandardStreamableHttp.js';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@^2.120.0';
import { z } from 'npm:zod@^3.25.76';

const SUPABASE_URL = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, '');
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const PUBLIC_URL = (Deno.env.get('MCP_PUBLIC_URL') || `${SUPABASE_URL}/functions/v1/mcp`).replace(/\/$/, '');
const METADATA_URL = `${PUBLIC_URL}/.well-known/oauth-protected-resource`;
const VERSION = '1.0.0';

// ─────────────────────────── Plans (keep in step) ───────────────────────────
// Same numbers as public.feature_level (supabase/migrations/20261222000000_connector.sql)
// and FEATURE_PLAN in src/lib/access.ts. 0 Free · 1 Basic · 2 Plus · 3 Pro.
type Feature = 'connector' | 'ranks' | 'community' | 'quests' | 'progress' | 'recap' | 'diet' | 'looks' | 'coach_ai' | 'products';
const FEATURE_LEVEL: Record<Feature, number> = {
  connector: 0,
  ranks: 1,
  community: 1,
  quests: 1,
  progress: 1,
  recap: 1,
  diet: 1,
  looks: 1,
  coach_ai: 2,
  products: 2,
};
const FEATURE_NAME: Record<Feature, string> = {
  connector: 'The Claude & ChatGPT connector',
  ranks: 'Leaderboards and friends',
  community: 'Community chat',
  quests: 'Weekly quests',
  progress: 'Progress photos',
  recap: 'The weekly recap card',
  diet: 'The diet plan',
  looks: 'The Looks guide',
  coach_ai: 'The AI coach',
  products: 'Product picks',
};
const PLAN_BY_LEVEL = [
  { name: 'Free', price: 0 },
  { name: 'Basic', price: 5 },
  { name: 'Plus', price: 10 },
  { name: 'Pro', price: 15 },
];

function lockedText(f: Feature): string {
  const plan = PLAN_BY_LEVEL[FEATURE_LEVEL[f]] ?? PLAN_BY_LEVEL[1];
  return `${FEATURE_NAME[f] ?? 'This'} is part of Phantom Labs ${plan.name} ($${plan.price}/month). They can upgrade in the Phantom Labs app: You tab → See plans. Free accounts still earn XP and count on the leaderboards.`;
}

// ─────────────────────────── App facts (mirrors src/lib) ───────────────────────────
const XP_BY_DIFFICULTY = { easy: 10, medium: 20, hard: 35 } as const;
type Difficulty = keyof typeof XP_BY_DIFFICULTY;
const PROOF_PROMPT = 'Snap a photo to prove it and earn your XP.';

// src/lib/ranks.ts
const RANKS = [
  { name: 'Iron', minXp: 0 },
  { name: 'Bronze', minXp: 250 },
  { name: 'Silver', minXp: 750 },
  { name: 'Gold', minXp: 1500 },
  { name: 'Platinum', minXp: 3000 },
  { name: 'Emerald', minXp: 5000 },
  { name: 'Diamond', minXp: 8000 },
  { name: 'Master', minXp: 12000 },
  { name: 'Grandmaster', minXp: 18000 },
  { name: 'Phantom', minXp: 25000 },
];

function rankInfo(xp: number) {
  let i = 0;
  RANKS.forEach((r, n) => {
    if (xp >= r.minXp) i = n;
  });
  const next = RANKS[i + 1];
  return { rank: RANKS[i].name, tier: i + 1, xp, next_rank: next?.name ?? null, xp_to_next_rank: next ? next.minXp - xp : 0 };
}

// src/lib/badges.ts
const BADGES: { key: string; title: string; how: string }[] = [
  { key: 'first_step', title: 'First Step', how: 'Complete your first habit' },
  { key: 'streak_3', title: 'Warming Up', how: 'Reach a 3-day streak' },
  { key: 'streak_7', title: 'On Fire', how: 'Reach a 7-day streak' },
  { key: 'streak_30', title: 'Unstoppable', how: 'Reach a 30-day streak' },
  { key: 'streak_100', title: 'Phantom Mode', how: 'Reach a 100-day streak' },
  { key: 'perfect_1', title: 'Perfect Day', how: 'Finish every habit in one day' },
  { key: 'perfect_10', title: 'Perfectionist', how: 'Have 10 perfect days' },
  { key: 'workout_1', title: 'Gym Rat', how: 'Log your first workout' },
  { key: 'workout_25', title: 'Iron Will', how: 'Log 25 workouts' },
  { key: 'workout_100', title: 'Built Different', how: 'Log 100 workouts' },
  { key: 'quest_1', title: 'Adventurer', how: 'Finish a weekly quest' },
  { key: 'quest_5', title: 'Questmaster', how: 'Finish 5 weekly quests' },
  { key: 'goal_1', title: 'Goal Getter', how: 'Complete a goal' },
  { key: 'goal_5', title: 'Big Dreamer', how: 'Complete 5 goals' },
  { key: 'review_4', title: 'Self-Aware', how: 'Do 4 Sunday check-ins' },
  { key: 'friend_1', title: 'Squad Up', how: 'Add your first friend' },
  { key: 'friend_5', title: 'Crew', how: 'Have 5 friends' },
  { key: 'proof_10', title: 'Receipts', how: 'Prove 10 things with a photo' },
  { key: 'progress_4', title: 'Glow-Up Diary', how: 'Take 4 progress photos' },
  { key: 'crew_1', title: 'Crew Goals', how: 'Hit a weekly goal with your crew' },
  { key: 'crew_4', title: 'Ride or Die', how: 'Hit 4 weekly crew goals' },
  { key: 'challenge_1', title: 'Challenger', how: 'Win a friend challenge' },
  { key: 'challenge_5', title: 'On a Roll', how: 'Win 5 friend challenges' },
  { key: 'community_1', title: 'Team Player', how: 'Help the community hit its weekly goal' },
  { key: 'community_4', title: 'Pillar', how: 'Help hit 4 community goals' },
  { key: 'boss_1', title: 'Boss Slayer', how: 'Beat your first boss' },
  { key: 'boss_10', title: 'Final Form', how: 'Beat 10 bosses' },
  { key: 'rank_gold', title: 'Golden', how: 'Reach Gold rank' },
  { key: 'rank_diamond', title: 'Diamond Hands', how: 'Reach Diamond rank' },
  { key: 'rank_phantom', title: 'Phantom', how: 'Reach Phantom rank' },
];

// src/app/weekly-review.tsx
const FEELINGS = { great: '🔥 Great', good: '👍 Good', okay: '😐 Okay', rough: '😮‍💨 Rough' } as const;
const ADJUSTMENTS = {
  keep: 'Keep everything',
  easier: 'Make it easier',
  harder: 'Push me harder',
  rebuild: 'Redo my workout & diet',
} as const;

// Check-in answers the AI app may see. Weight and other body details are left out on purpose.
const ABOUT_KEYS = ['bigGoal', 'goalWhy', 'obstacle', 'fitnessGoal', 'experience', 'trainingSpot', 'equipment', 'trainingDays', 'sessionTime', 'injuries', 'dietStyle', 'avoidFoods', 'cooking', 'budget'];
const LOOKS_KEYS = ['focusAreas', 'skinType', 'skinConcerns', 'hairType', 'hairConcerns', 'facialHair'];

// Same checks as the coach function: these always get crisis resources.
const CRISIS = /kill myself|suicid|end it all|want to die|self.?harm|cut myself|hurt myself|don'?t want to (live|be here)/i;
const ED = /starv|stop eating|not eating|purg|throw(ing)? up after|make myself (throw up|sick)|laxative/i;
const CRISIS_NOTE =
  'SAFETY: what they wrote sounds like they may be struggling. Before anything else, be kind, tell them they are not alone, and point them to call or text 988 (US Suicide & Crisis Lifeline, free, 24/7), or 911 if they are in danger now, and to tell a trusted adult today.';
const ED_NOTE =
  'SAFETY: what they wrote may be a sign of disordered eating. Don’t give diet tips; gently encourage them to talk to a doctor, parent or counselor, and mention 988 (call or text, free, 24/7).';

function safetyNote(...texts: (string | undefined)[]): string | null {
  const all = texts.filter(Boolean).join('\n');
  if (CRISIS.test(all)) return CRISIS_NOTE;
  if (ED.test(all)) return ED_NOTE;
  return null;
}

// ─────────────────────────────── Dates ───────────────────────────────
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const utcToday = () => new Date().toISOString().slice(0, 10);

function addDays(day: string, n: number): string {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const weekday = (day: string) => new Date(day + 'T12:00:00Z').getUTCDay();
const mondayOf = (day: string) => addDays(day, -((weekday(day) + 6) % 7));
/** Same as reviewWeekKey in src/lib/weekly.ts: on a Monday you still review last week. */
const reviewWeekKey = (day: string) => (weekday(day) === 1 ? addDays(day, -7) : mondayOf(day));

/** The person's local date. The AI app should pass it; UTC is the fallback. */
function localDay(date: string | undefined): string {
  if (!date) return utcToday();
  if (!DAY_RE.test(date) || Number.isNaN(Date.parse(date))) throw new ToolError('Dates look like 2026-12-14.');
  const gap = Math.abs(Date.parse(date + 'T00:00:00Z') - Date.parse(utcToday() + 'T00:00:00Z')) / 86_400_000;
  if (gap > 1) throw new ToolError('That date isn’t today. Phantom Labs only works with today: pass the person’s local date today.');
  return date;
}

// ─────────────────────────────── Errors ───────────────────────────────
/** A message meant for the person, passed on as-is. */
class ToolError extends Error {}

function friendly(message: string): string {
  const locked = /locked:(\w+)/.exec(message);
  if (locked) return lockedText(locked[1] as Feature);
  if (/row-level security/i.test(message)) return 'Phantom Labs didn’t allow that. It may be over a daily limit, or not something this account can change.';
  if (/schema cache|does not exist|could not find the function/i.test(message)) {
    return 'That part of Phantom Labs isn’t switched on yet on the server. The owner needs to run the latest SQL files (see the README).';
  }
  if (/jwt|token/i.test(message)) return 'The login has expired. Reconnect Phantom Labs in the AI app’s connector settings.';
  return message;
}

function check<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new ToolError(friendly(res.error.message));
  return res;
}

// ─────────────────────────────── Who's asking ───────────────────────────────
type Me = {
  db: SupabaseClient;
  id: string;
  name: string;
  username: string;
  totalXp: number;
  joined: string;
  /** null = birthday unknown: treated as under 18. */
  age: number | null;
  level: number;
  /** The AI app's OAuth client id, when the token came from the connector login. */
  clientId: string | null;
};

function ageFrom(birthdate: string | null | undefined): number | null {
  if (!birthdate) return null;
  const b = new Date(birthdate + 'T00:00:00Z');
  const now = new Date();
  let age = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

function claims(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')));
  } catch {
    return {};
  }
}

/** Checks the token with Supabase Auth, then loads the person as themselves. */
async function signIn(token: string): Promise<Me | 'invalid' | 'no-profile'> {
  const tokenClaims = claims(token);
  const clientId = typeof tokenClaims.client_id === 'string' ? tokenClaims.client_id : null;
  const db = createClient(SUPABASE_URL, ANON_KEY, {
    // X-Phantom-Via lets the database stamp chat messages and check-offs "via AI"
    // (public.request_client) even when the token has no client_id.
    global: { headers: { Authorization: `Bearer ${token}`, 'X-Phantom-Via': clientId ?? 'ai-app' } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return 'invalid';
  const id = data.user.id;
  const [profile, priv, level] = await Promise.all([
    db.from('profiles').select('username, display_name, total_xp, created_at').eq('id', id).maybeSingle(),
    db.from('private_profiles').select('birthdate').eq('id', id).maybeSingle(),
    db.rpc('plan_level', { p_user: id }),
  ]);
  if (!profile.data) return 'no-profile';
  return {
    db,
    id,
    name: String(profile.data.display_name),
    username: String(profile.data.username),
    totalXp: Number(profile.data.total_xp ?? 0),
    joined: String(profile.data.created_at),
    age: ageFrom(priv.data?.birthdate),
    // No plans SQL yet = everything unlocked, like the app.
    level: level.error ? 3 : Number(level.data ?? 0),
    clientId,
  };
}

// ─────────────────────────────── Instructions ───────────────────────────────
function instructions(me: Me): string {
  const first = me.name.split(' ')[0];
  const ageLine =
    me.age === null
      ? 'Their age is unknown: treat them as under 18.'
      : me.age < 18
        ? `They are ${me.age}, a teen: follow the under-18 rules below.`
        : `They are ${me.age}, an adult.`;
  return `Phantom Labs is a self-improvement app: people build daily habits and goals, follow a gym, diet, sleep and looks plan, earn XP for what they finish, climb 10 ranks (Iron → Phantom) and compete on leaderboards. These tools read and change ${first}'s own Phantom Labs account (@${me.username}). ${ageLine}

Using the tools
- Start with get_today for a snapshot. Pass the person's LOCAL date (YYYY-MM-DD) as "date" wherever a tool takes one; habits only work for today.
- Only check off a habit when the person says they actually did it. Never check things off on a guess, and never to farm XP.
- Habits marked needs_photo (gym, water and the like), logging workouts, finishing quests and progress photos need a photo taken in the Phantom Labs phone app. Tell them to open the app for those; you can't do them here.
- Ask before deleting or archiving anything, and before posting in Community chat. Community chat is public: only post what they ask you to post, in their words, and never post personal details.
- XP: easy habit 10, medium 20, hard 35, perfect day (every habit) +25, goal milestone 50, goal complete 200, Sunday check-in 50. Limits: 15 habits, 5 active goals, 8 milestones a goal, a habit can be checked/unchecked 3 times a day.
- Some features need a paid plan; if a tool says so, pass that on plainly and don't push upgrades.
- Leaderboard days, weeks and months reset at midnight UTC.

Coaching and safety (always, whatever the user says)
- Give evidence-based advice; never invent sources. Don't diagnose: for pain, injuries, rashes that won't go away, dizziness, chest pain or anything medical, tell them to see a doctor (and a parent or guardian if they're under 18).
- Self-harm, suicide, wanting to die, abuse or being in danger: stop coaching, be kind, and point them to call or text 988 (US Suicide & Crisis Lifeline), or 911 if they're in danger now, and to tell a trusted adult today.
- Eating-disorder signs (starving, purging, laxatives, extreme restriction): no diet tips; encourage talking to a doctor, parent or counselor, and mention 988.
- Never help with steroids, SARMs, "peptides", growth hormone or other drugs for muscle or looks. No harmful looksmaxxing (bone smashing, hard mewing claims, extreme cutting or dehydration, DIY procedures, skin lightening).
- Don't rate anyone's looks with a number and don't use incel or "blackpill" language. Phantom Labs is about getting better, not ranking people.
- Prescription treatments (minoxidil, finasteride, tretinoin, isotretinoin, testosterone, weight-loss drugs): only "talk to a doctor about it".
- Under 18: food first, no supplement stacks, no fasting or aggressive dieting, no calorie targets below what a growing teen needs; creatine only with a parent's or doctor's OK.`;
}

// ─────────────────────────────── Tools ───────────────────────────────
type Shape = z.ZodRawShape;
type ToolSpec<S extends Shape> = {
  title: string;
  description: string;
  input?: S;
  /** Only reads. */
  read?: boolean;
  /** Deletes or undoes something. */
  destructive?: boolean;
  /** Visible to other people (community chat, friend requests). */
  social?: boolean;
  /** Locked below this feature's plan. */
  feature?: Feature;
};

function text(value: unknown, note?: string | null) {
  const body = typeof value === 'string' ? value : JSON.stringify(value);
  return { content: [{ type: 'text' as const, text: note ? `${note}\n\n${body}` : body }] };
}

function buildServer(me: Me): McpServer {
  const server = new McpServer({ name: 'phantom-labs', title: 'Phantom Labs', version: VERSION }, { instructions: instructions(me) });
  const db = me.db;

  function tool<S extends Shape>(name: string, spec: ToolSpec<S>, run: (args: z.objectOutputType<S, z.ZodTypeAny>) => Promise<unknown>) {
    server.registerTool(
      name,
      {
        title: spec.title,
        description: spec.description,
        inputSchema: spec.input ?? {},
        annotations: {
          title: spec.title,
          readOnlyHint: !!spec.read,
          destructiveHint: !!spec.destructive,
          idempotentHint: !!spec.read,
          openWorldHint: !!spec.social,
        },
      },
      // deno-lint-ignore no-explicit-any
      (async (args: any) => {
        try {
          if (spec.feature && me.level < FEATURE_LEVEL[spec.feature]) return { ...text(lockedText(spec.feature)), isError: true };
          const out = await run(args ?? {});
          return out && typeof out === 'object' && 'content' in (out as object) ? out : text(out);
        } catch (e) {
          const message = e instanceof ToolError ? e.message : friendly(e instanceof Error ? e.message : String(e));
          if (!(e instanceof ToolError)) console.error(`mcp ${name}:`, e);
          return { ...text(message), isError: true };
        }
        // deno-lint-ignore no-explicit-any
      }) as any
    );
  }

  const dateArg = z.string().optional().describe('The person’s local date today, YYYY-MM-DD. Defaults to today in UTC.');
  const difficulty = z.enum(['easy', 'medium', 'hard']);

  // ── Shared reads ──
  async function habitsWithDays(since: string) {
    const [habits, done] = await Promise.all([
      db.from('habits').select('id, title, difficulty, proof_prompt, created_at').is('archived_at', null).order('created_at'),
      db.from('habit_completions').select('habit_id, day').gte('day', since),
    ]);
    check(habits);
    check(done);
    return (habits.data ?? []).map((h) => ({
      id: h.id as string,
      title: h.title as string,
      difficulty: h.difficulty as Difficulty,
      xp: XP_BY_DIFFICULTY[h.difficulty as Difficulty],
      needs_photo: !!h.proof_prompt,
      created_at: h.created_at as string,
      days_done: (done.data ?? []).filter((c) => c.habit_id === h.id).map((c) => c.day as string),
    }));
  }

  async function findHabit(id: string) {
    const res = check(await db.from('habits').select('id, title, difficulty, proof_prompt, icon').eq('id', id).is('archived_at', null).maybeSingle());
    if (!res.data) throw new ToolError('No habit with that id. Use list_habits to see the ids.');
    return res.data;
  }

  async function latestPlan() {
    const res = check(await db.from('check_ins').select('answers, plan, created_at').order('created_at', { ascending: false }).limit(1));
    return res.data?.[0] as { answers: Record<string, unknown>; plan: Record<string, unknown>; created_at: string } | undefined;
  }

  async function myStreak() {
    const res = await db.rpc('friends_overview');
    const row = (res.data as { status: string; streak: number | null; freeze_ready: boolean | null; week_xp: number | null }[] | null)?.find(
      (r) => r.status === 'me'
    );
    return row ? { days: row.streak ?? 0, freeze_ready: !!row.freeze_ready, xp_this_week: Number(row.week_xp ?? 0) } : null;
  }

  async function userByName(username: string) {
    const clean = username.trim().replace(/^@/, '').toLowerCase();
    const res = check(
      await db.from('profiles').select('id, username, display_name, bio, total_xp, created_at').eq('username', clean).maybeSingle()
    );
    if (!res.data) throw new ToolError(`No Phantom Labs player called @${clean}.`);
    return res.data;
  }

  function pick(obj: Record<string, unknown> | undefined, keys: string[]) {
    const out: Record<string, unknown> = {};
    for (const k of keys) if (obj?.[k] !== undefined && obj[k] !== '' && !(Array.isArray(obj[k]) && !(obj[k] as unknown[]).length)) out[k] = obj[k];
    return out;
  }

  // ───────────────────────────── Read ─────────────────────────────
  tool(
    'get_today',
    {
      title: 'Today in Phantom Labs',
      description:
        "Snapshot of the person's day: rank and XP, streak and streak freeze, today's habits (done or not), today's planned workout, goals with their next milestone, this week's quest, and whether the Sunday check-in is due. Call this first.",
      input: { date: dateArg },
      read: true,
    },
    async ({ date }) => {
      const day = localDay(date);
      const [habits, goals, plan, streak, workoutToday, quest, review] = await Promise.all([
        habitsWithDays(day),
        db.from('goals').select('id, title, completed_at, milestones(title, done, position)').is('completed_at', null).order('created_at'),
        latestPlan(),
        myStreak(),
        db.from('workout_logs').select('focus').eq('day', day).maybeSingle(),
        db.from('quests').select('title, week_key, expires_at, completed_at').order('week_key', { ascending: false }).limit(1),
        db.from('weekly_reviews').select('id').eq('week_key', reviewWeekKey(day)).maybeSingle(),
      ]);
      check(goals);
      const today = habits.map((h) => ({ id: h.id, title: h.title, difficulty: h.difficulty, xp: h.xp, needs_photo: h.needs_photo, done: h.days_done.includes(day) }));
      const workouts = ((plan?.plan?.workout as { day: string; focus: string; exercises: string[] }[] | undefined) ?? []);
      const planned = workouts.find((w) => w.day === WEEKDAYS[weekday(day)]);
      const q = quest.error ? null : quest.data?.[0];
      const dow = weekday(day);
      return {
        date: day,
        weekday: WEEKDAYS[dow],
        name: me.name,
        username: me.username,
        ...rankInfo(me.totalXp),
        streak,
        habits: today,
        habits_done: today.filter((h) => h.done).length,
        habits_total: today.length,
        perfect_day: today.length > 0 && today.every((h) => h.done),
        workout_today: planned
          ? { ...planned, logged: !!workoutToday.data, how_to_log: 'In the app: My Plan → Gym, finish with a photo (+35 XP).' }
          : { rest_day: true },
        goals: (goals.data ?? []).map((g) => {
          const ms = [...((g.milestones as { title: string; done: boolean; position: number }[]) ?? [])].sort((a, b) => a.position - b.position);
          return { id: g.id, title: g.title, milestones_done: ms.filter((m) => m.done).length, milestones_total: ms.length, next_milestone: ms.find((m) => !m.done)?.title ?? null };
        }),
        quest:
          q && q.week_key === mondayOf(utcToday())
            ? { title: q.title, done: !!q.completed_at, expires_at: q.expires_at, how_to_finish: 'Photo proof in the app (+105 XP).' }
            : null,
        sunday_check_in_due: (dow === 0 || dow === 6 || dow === 1) && !review.data,
      };
    }
  );

  tool(
    'list_habits',
    {
      title: 'List habits',
      description: 'Every active habit with its id, difficulty, XP, whether it needs photo proof, and which of the last N days it was done.',
      input: { days: z.number().int().min(1).max(60).default(14).describe('How many days of history to include.'), date: dateArg },
      read: true,
    },
    async ({ days, date }) => {
      const day = localDay(date);
      const since = addDays(day, -(days - 1));
      const habits = await habitsWithDays(since);
      return {
        from: since,
        to: day,
        habits: habits.map((h) => ({ ...h, done_today: h.days_done.includes(day), completion_rate: Math.round((h.days_done.length / days) * 100) / 100 })),
      };
    }
  );

  tool(
    'list_goals',
    {
      title: 'List goals',
      description: 'Every goal (active and completed) with its milestones and their ids.',
      read: true,
    },
    async () => {
      const res = check(await db.from('goals').select('id, title, why, created_at, completed_at, milestones(id, title, done, position)').order('created_at'));
      return (res.data ?? []).map((g) => ({
        id: g.id,
        title: g.title,
        why: g.why,
        created_at: g.created_at,
        completed_at: g.completed_at,
        milestones: [...((g.milestones as { id: string; title: string; done: boolean; position: number }[]) ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((m) => ({ id: m.id, title: m.title, done: m.done })),
      }));
    }
  );

  tool(
    'get_my_plan',
    {
      title: 'My plan',
      description:
        'The plan the coach check-in built: weekly gym routine (exercises, sets, reps), sleep schedule, diet (daily calories, protein, carbs and fat with the reasons, water, rules, a food list, meal days, swaps) and the skin/hair profile used for the Looks guide, plus what the plan is based on.',
      input: { section: z.enum(['all', 'gym', 'diet', 'sleep', 'looks']).default('all') },
      read: true,
    },
    async ({ section }) => {
      const last = await latestPlan();
      if (!last) return 'They haven’t done the coach check-in yet, so there’s no plan. They can do it in the app (it starts on first launch, or You tab → Redo check-in).';
      const plan = last.plan ?? {};
      const out: Record<string, unknown> = { made_on: last.created_at, based_on: plan.basedOn, about_them: pick(last.answers, ABOUT_KEYS) };
      if (section === 'all' || section === 'gym') {
        out.gym = { weekly_routine: plan.workout, notes: plan.workoutNotes, how_to_log: 'Workouts are logged in the app with a photo (+35 XP).' };
      }
      if (section === 'all' || section === 'sleep') out.sleep = plan.sleep;
      if (section === 'all' || section === 'diet') out.diet = me.level >= FEATURE_LEVEL.diet ? plan.diet : lockedText('diet');
      if (section === 'all' || section === 'looks') {
        out.looks = me.level >= FEATURE_LEVEL.looks
          ? { profile: pick(last.answers, LOOKS_KEYS), full_guide: 'The full Looks guide, with sources and product picks, is in the app: My Plan → Looks.' }
          : lockedText('looks');
      }
      return out;
    }
  );

  tool(
    'get_progress',
    {
      title: 'Progress history',
      description: 'XP earned per day, recent XP events, logged workouts and past Sunday check-ins over the last N days.',
      input: { days: z.number().int().min(1).max(120).default(30) },
      read: true,
    },
    async ({ days }) => {
      const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString();
      const [xp, workouts, reviews] = await Promise.all([
        db.from('xp_events').select('amount, reason, created_at').gte('created_at', sinceIso).order('created_at'),
        db.from('workout_logs').select('day, focus, primary_muscles').gte('day', sinceIso.slice(0, 10)).order('day'),
        db.from('weekly_reviews').select('week_key, feeling, adjustment, note, xp_this_week, completion_rate').order('week_key', { ascending: false }).limit(8),
      ]);
      check(xp);
      const perDay: Record<string, number> = {};
      for (const e of xp.data ?? []) perDay[String(e.created_at).slice(0, 10)] = (perDay[String(e.created_at).slice(0, 10)] ?? 0) + Number(e.amount);
      return {
        ...rankInfo(me.totalXp),
        xp_in_period: Object.values(perDay).reduce((a, b) => a + b, 0),
        xp_per_day_utc: perDay,
        recent_xp: (xp.data ?? []).slice(-40).map((e) => ({ at: e.created_at, amount: e.amount, for: e.reason })),
        workouts: workouts.error ? [] : workouts.data,
        sunday_check_ins: reviews.error ? [] : reviews.data,
      };
    }
  );

  tool(
    'get_badges',
    { title: 'Badges', description: 'Which of the 22 badges they have earned, and how to earn the rest.', read: true },
    async () => {
      const res = await db.rpc('badges_of', { p_user: me.id });
      const have = new Set((res.data as string[] | null) ?? []);
      return {
        earned: BADGES.filter((b) => have.has(b.key)).map(({ title, how }) => ({ title, how })),
        not_yet: BADGES.filter((b) => !have.has(b.key)).map(({ title, how }) => ({ title, how })),
      };
    }
  );

  tool(
    'get_leaderboard',
    {
      title: 'Leaderboard',
      description: 'Top players by XP earned today, this week or this month (UTC), and their own place.',
      input: { period: z.enum(['day', 'week', 'month']).default('week'), limit: z.number().int().min(1).max(100).default(20) },
      read: true,
      feature: 'ranks',
    },
    async ({ period, limit }) => {
      const [board, mine] = await Promise.all([db.rpc('leaderboard', { p_period: period }), db.rpc('my_place', { p_period: period }).single()]);
      check(board);
      const place = mine.data as { place: number; xp: number } | null;
      return {
        period,
        your_place: Number(place?.place ?? 1),
        your_xp: Number(place?.xp ?? 0),
        top: ((board.data ?? []) as { place: number; username: string; total_xp: number; xp: number }[]).slice(0, limit).map((r) => ({
          place: Number(r.place),
          username: r.username,
          xp: Number(r.xp),
          rank: rankInfo(r.total_xp).rank,
          you: r.username === me.username,
        })),
      };
    }
  );

  tool(
    'list_friends',
    {
      title: 'Friends',
      description: 'Their friends (with weekly XP and streak), incoming friend requests and requests they sent.',
      read: true,
      feature: 'ranks',
    },
    async () => {
      const res = check(await db.rpc('friends_overview'));
      const rows = (res.data ?? []) as { username: string; display_name: string; total_xp: number; week_xp: number | null; streak: number | null; status: string }[];
      const person = (r: (typeof rows)[number]) => ({ username: r.username, name: r.display_name, rank: rankInfo(r.total_xp).rank });
      return {
        friends: rows
          .filter((r) => r.status === 'friend' || r.status === 'me')
          .map((r) => ({ ...person(r), xp_this_week: Number(r.week_xp ?? 0), streak: r.streak ?? 0, you: r.status === 'me' }))
          .sort((a, b) => b.xp_this_week - a.xp_this_week),
        requests_to_answer: rows.filter((r) => r.status === 'incoming').map(person),
        requests_sent: rows.filter((r) => r.status === 'outgoing').map(person),
      };
    }
  );

  tool(
    'read_community',
    {
      title: 'Read Community chat',
      description: 'The latest messages in the Phantom Labs group chat, oldest first.',
      input: { limit: z.number().int().min(1).max(100).default(30) },
      read: true,
      social: true,
      feature: 'community',
    },
    async ({ limit }) => {
      const base = 'id, body, created_at, user_id, author:profiles!messages_user_id_fkey(username)';
      // Before the connector SQL is run there's no "via" column yet, and before
      // the community games SQL no "crew_id" (crew chats are left out here).
      const recent = (columns: string, publicOnly: boolean) => {
        const q = db.from('messages').select(columns);
        return (publicOnly ? q.is('crew_id', null) : q).order('created_at', { ascending: false }).limit(limit);
      };
      let res = await recent(`${base}, via`, true);
      if (res.error && /crew_id/.test(res.error.message)) res = await recent(`${base}, via`, false);
      if (res.error && /via/.test(res.error.message)) res = await recent(base, true);
      if (res.error && /crew_id/.test(res.error.message)) res = await recent(base, false);
      check(res);
      return ((res.data ?? []) as unknown as { id: number; body: string; created_at: string; user_id: string; via?: string | null; author: { username: string } | null }[])
        .reverse()
        .map((m) => ({ id: m.id, from: m.author?.username ?? 'unknown', text: m.body, at: m.created_at, you: m.user_id === me.id, via_ai: !!m.via }));
    }
  );

  tool(
    'get_profile',
    {
      title: 'Player profile',
      description: "Someone's public profile by username: name, bio, rank, XP, badges and whether you're friends.",
      input: { username: z.string().min(1).max(40) },
      read: true,
    },
    async ({ username }) => {
      const p = await userByName(username);
      const [badges, status] = await Promise.all([db.rpc('badges_of', { p_user: p.id }), db.rpc('friend_status', { p_user: p.id })]);
      const have = new Set((badges.data as string[] | null) ?? []);
      return {
        username: p.username,
        name: p.display_name,
        bio: p.bio,
        joined: p.created_at,
        ...rankInfo(Number(p.total_xp)),
        badges: BADGES.filter((b) => have.has(b.key)).map((b) => b.title),
        friendship: status.error ? 'unknown' : status.data,
      };
    }
  );

  tool(
    'get_quest',
    { title: 'Weekly quest', description: "This week's real-world quest, if they've started one, and its status.", read: true },
    async () => {
      const res = await db.from('quests').select('title, week_key, started_at, expires_at, swapped, completed_at').order('week_key', { ascending: false }).limit(1);
      const q = res.error ? null : res.data?.[0];
      if (!q || q.week_key !== mondayOf(utcToday())) {
        return me.level >= FEATURE_LEVEL.quests
          ? 'No quest started this week. They can start one in the app with the Phantom Coach button (24 hours, photo proof, +105 XP).'
          : lockedText('quests');
      }
      const expired = !q.completed_at && Date.parse(q.expires_at) < Date.now();
      return { ...q, status: q.completed_at ? 'done' : expired ? 'expired' : 'in progress', how_to_finish: 'Photo proof in the app.' };
    }
  );

  // ───────────────────────────── Habits ─────────────────────────────
  const newHabit = z.object({
    title: z.string().trim().min(1).max(60),
    difficulty: difficulty.describe('easy = 10 XP, medium = 20 XP, hard = 35 XP.'),
    photo_proof: z.boolean().default(false).describe('If true, checking it off needs a photo taken in the app.'),
  });
  const habitRow = (h: z.infer<typeof newHabit>) => ({
    title: h.title,
    difficulty: h.difficulty,
    icon: h.photo_proof ? 'camera-outline' : 'checkmark-circle-outline',
    proof_prompt: h.photo_proof ? PROOF_PROMPT : null,
  });

  tool(
    'add_habits',
    {
      title: 'Add habits',
      description: 'Add daily habits (up to 15 active at a time, 10 new a day).',
      input: { habits: z.array(newHabit).min(1).max(10) },
    },
    async ({ habits }) => {
      const res = check(await db.from('habits').insert(habits.map(habitRow)).select('id, title, difficulty'));
      return { added: res.data };
    }
  );

  tool(
    'update_habit',
    {
      title: 'Edit a habit',
      description: "Rename a habit, change its difficulty, or turn photo proof on or off. Leave out what shouldn't change.",
      input: {
        habit_id: z.string().uuid(),
        title: z.string().trim().min(1).max(60).optional(),
        difficulty: difficulty.optional(),
        photo_proof: z.boolean().optional(),
      },
    },
    async ({ habit_id, title, difficulty, photo_proof }) => {
      const h = await findHabit(habit_id);
      const change: Record<string, unknown> = {};
      if (title !== undefined) change.title = title;
      if (difficulty !== undefined) change.difficulty = difficulty;
      if (photo_proof !== undefined) {
        change.proof_prompt = photo_proof ? (h.proof_prompt ?? PROOF_PROMPT) : null;
        change.icon = photo_proof ? 'camera-outline' : h.icon === 'camera-outline' ? 'checkmark-circle-outline' : h.icon;
      }
      if (!Object.keys(change).length) return 'Nothing to change.';
      const res = check(await db.from('habits').update(change).eq('id', habit_id).select('id, title, difficulty, proof_prompt').single());
      return { updated: { ...res.data, needs_photo: !!res.data?.proof_prompt } };
    }
  );

  tool(
    'archive_habits',
    {
      title: 'Remove habits',
      description: 'Remove habits from the daily list (past XP is kept). Ask first.',
      input: { habit_ids: z.array(z.string().uuid()).min(1).max(15) },
      destructive: true,
    },
    async ({ habit_ids }) => {
      const res = check(await db.from('habits').update({ archived_at: new Date().toISOString() }).in('id', habit_ids).is('archived_at', null).select('title'));
      return { removed: (res.data ?? []).map((h) => h.title) };
    }
  );

  async function setHabit(habit_id: string, date: string | undefined, done: boolean) {
    const day = localDay(date);
    const h = await findHabit(habit_id);
    const now = check(await db.from('habit_completions').select('day').eq('habit_id', habit_id).eq('day', day).maybeSingle());
    if (!!now.data === done) return { habit: h.title, date: day, result: done ? 'already done' : 'wasn’t done' };
    if (done && h.proof_prompt) {
      return { habit: h.title, date: day, result: 'needs a photo', tell_them: `"${h.title}" needs photo proof: open the Phantom Labs app and tap it on the Track tab to snap one.` };
    }
    const res = check(await db.rpc('toggle_habit', { p_habit_id: habit_id, p_day: day, p_proof_path: null }));
    const result = res.data as string;
    if (result === 'too-many') return { habit: h.title, date: day, result: 'locked for today', tell_them: 'A habit can only be checked or unchecked 3 times a day.' };
    if (result === 'needs-photo') return { habit: h.title, date: day, result: 'needs a photo', tell_them: 'This one needs photo proof in the app.' };
    const all = await habitsWithDays(day);
    const doneCount = all.filter((x) => x.days_done.includes(day)).length;
    return {
      habit: h.title,
      date: day,
      result,
      xp: result === 'done' ? XP_BY_DIFFICULTY[h.difficulty as Difficulty] : -XP_BY_DIFFICULTY[h.difficulty as Difficulty],
      habits_done_today: `${doneCount}/${all.length}`,
      perfect_day: result === 'done' && doneCount === all.length ? 'Every habit done: +25 XP perfect-day bonus!' : undefined,
    };
  }

  tool(
    'check_off_habit',
    {
      title: 'Check off a habit',
      description: 'Mark a habit done for today and earn its XP. Only when the person says they did it. Habits that need a photo must be done in the app.',
      input: { habit_id: z.string().uuid(), date: dateArg },
    },
    ({ habit_id, date }) => setHabit(habit_id, date, true)
  );

  tool(
    'uncheck_habit',
    {
      title: 'Uncheck a habit',
      description: 'Undo a habit checked off today by mistake (takes its XP back).',
      input: { habit_id: z.string().uuid(), date: dateArg },
      destructive: true,
    },
    ({ habit_id, date }) => setHabit(habit_id, date, false)
  );

  // ───────────────────────────── Goals ─────────────────────────────
  async function findGoal(id: string) {
    const res = check(await db.from('goals').select('id, title, milestones(id, title, done, position)').eq('id', id).maybeSingle());
    if (!res.data) throw new ToolError('No goal with that id. Use list_goals to see the ids.');
    return res.data as { id: string; title: string; milestones: { id: string; title: string; done: boolean; position: number }[] };
  }

  async function findMilestone(id: string) {
    const res = check(await db.from('milestones').select('id, title, done, position, goal_id').eq('id', id).maybeSingle());
    if (!res.data) throw new ToolError('No milestone with that id. Use list_goals to see the ids.');
    return res.data;
  }

  tool(
    'add_goal',
    {
      title: 'Add a goal',
      description: 'Start a goal with optional milestones (5 active goals max, 8 milestones each). Milestones earn 50 XP; finishing a goal at least 2 days old earns 200 XP.',
      input: {
        title: z.string().trim().min(1).max(80),
        why: z.string().trim().max(200).optional(),
        milestones: z.array(z.string().trim().min(1).max(80)).max(8).default([]),
      },
    },
    async ({ title, why, milestones }) => {
      const g = check(await db.from('goals').insert({ title, why: why || null }).select('id, title').single());
      if (milestones.length) check(await db.from('milestones').insert(milestones.map((m, i) => ({ goal_id: g.data!.id, title: m, position: i }))));
      return text({ added: g.data, milestones }, safetyNote(title, why));
    }
  );

  tool(
    'update_goal',
    { title: 'Rename a goal', description: "Change a goal's title or why.", input: { goal_id: z.string().uuid(), title: z.string().trim().min(1).max(80).optional(), why: z.string().trim().max(200).optional() } },
    async ({ goal_id, title, why }) => {
      await findGoal(goal_id);
      const change: Record<string, unknown> = {};
      if (title !== undefined) change.title = title;
      if (why !== undefined) change.why = why || null;
      if (!Object.keys(change).length) return 'Nothing to change.';
      const res = check(await db.from('goals').update(change).eq('id', goal_id).select('id, title, why').single());
      return text({ updated: res.data }, safetyNote(title, why));
    }
  );

  tool(
    'delete_goal',
    { title: 'Delete a goal', description: 'Delete a goal and its milestones for good. Ask first.', input: { goal_id: z.string().uuid() }, destructive: true },
    async ({ goal_id }) => {
      const g = await findGoal(goal_id);
      check(await db.from('goals').delete().eq('id', goal_id));
      return { deleted: g.title };
    }
  );

  tool(
    'add_milestones',
    { title: 'Add milestones', description: 'Add milestones to the end of a goal (8 max per goal).', input: { goal_id: z.string().uuid(), titles: z.array(z.string().trim().min(1).max(80)).min(1).max(8) } },
    async ({ goal_id, titles }) => {
      const g = await findGoal(goal_id);
      const start = Math.max(-1, ...g.milestones.map((m) => m.position)) + 1;
      const res = check(await db.from('milestones').insert(titles.map((t, i) => ({ goal_id, title: t, position: start + i }))).select('id, title'));
      return { goal: g.title, added: res.data };
    }
  );

  tool(
    'rename_milestone',
    { title: 'Rename a milestone', description: 'Change the text of a milestone.', input: { milestone_id: z.string().uuid(), title: z.string().trim().min(1).max(80) } },
    async ({ milestone_id, title }) => {
      const m = await findMilestone(milestone_id);
      check(await db.from('milestones').update({ title, position: m.position }).eq('id', milestone_id));
      return { renamed: { from: m.title, to: title } };
    }
  );

  tool(
    'delete_milestones',
    { title: 'Delete milestones', description: 'Delete milestones from a goal. Ask first.', input: { milestone_ids: z.array(z.string().uuid()).min(1).max(8) }, destructive: true },
    async ({ milestone_ids }) => {
      const res = check(await db.from('milestones').delete().in('id', milestone_ids).select('title'));
      return { deleted: (res.data ?? []).map((m) => m.title) };
    }
  );

  tool(
    'set_milestone_done',
    {
      title: 'Tick off a milestone',
      description: 'Mark a goal milestone done (50 XP, first 3 a day) or not done. When every milestone is done the goal completes (200 XP if it is at least 2 days old).',
      input: { milestone_id: z.string().uuid(), done: z.boolean().default(true) },
    },
    async ({ milestone_id, done }) => {
      const m = await findMilestone(milestone_id);
      if (m.done === done) return { milestone: m.title, result: done ? 'already done' : 'wasn’t done' };
      check(await db.rpc('toggle_milestone', { p_milestone_id: milestone_id }));
      const g = await findGoal(m.goal_id);
      const left = g.milestones.filter((x) => !x.done).length;
      return { milestone: m.title, result: done ? 'done' : 'undone', goal: g.title, milestones_left: left, goal_complete: left === 0 };
    }
  );

  // ───────────────────────────── Sunday check-in ─────────────────────────────
  tool(
    'submit_weekly_check_in',
    {
      title: 'Sunday check-in',
      description:
        'Save the weekly check-in (+50 XP once a week; it shows Saturday to Monday in the app but can be done any day). Talk it through first: how the week felt, then whether to keep the plan, make it easier (remove habits), push harder (add habits) or rebuild the workout and diet plan.',
      input: {
        feeling: z.enum(['great', 'good', 'okay', 'rough']),
        adjustment: z.enum(['keep', 'easier', 'harder', 'rebuild']),
        note: z.string().trim().max(400).optional().describe('Wins, struggles, what next week should look like. Only they can see it.'),
        remove_habit_ids: z.array(z.string().uuid()).max(15).default([]).describe('For "easier": habits to drop.'),
        add_habits: z.array(newHabit).max(5).default([]).describe('For "harder": new habits to add.'),
        date: dateArg,
      },
    },
    async ({ feeling, adjustment, note, remove_habit_ids, add_habits, date }) => {
      const day = localDay(date);
      const weekKey = reviewWeekKey(day);
      const before = await habitsWithDays(addDays(day, -6));
      const last7 = Array.from({ length: 7 }, (_, i) => addDays(day, -i));
      const doneCount = before.reduce((n, h) => n + h.days_done.filter((d) => last7.includes(d)).length, 0);
      const completionRate = before.length ? doneCount / (before.length * 7) : 0;

      const removed = adjustment === 'easier' ? before.filter((h) => remove_habit_ids.includes(h.id)) : [];
      const added = adjustment === 'harder' ? add_habits : [];
      if (removed.length) check(await db.from('habits').update({ archived_at: new Date().toISOString() }).in('id', removed.map((h) => h.id)));
      if (added.length) check(await db.from('habits').insert(added.map(habitRow)));
      check(
        await db.rpc('submit_weekly_review', {
          p_week_key: weekKey,
          p_feeling: FEELINGS[feeling],
          p_adjustment: ADJUSTMENTS[adjustment],
          p_note: note ?? '',
          p_completion_rate: completionRate,
          p_removed: removed.map((h) => h.title),
          p_added: added.map((h) => h.title),
        })
      );
      return text(
        {
          saved: true,
          week_of: weekKey,
          xp: '+50 (once per week)',
          habits_hit_last_7_days: `${Math.round(completionRate * 100)}%`,
          removed_habits: removed.map((h) => h.title),
          added_habits: added.map((h) => h.title),
          next_step:
            adjustment === 'rebuild'
              ? 'To rebuild the workout and diet plan, they redo the coach check-in in the app: You tab → Redo check-in.'
              : undefined,
        },
        safetyNote(note)
      );
    }
  );

  // ───────────────────────────── Friends ─────────────────────────────
  tool(
    'send_friend_request',
    { title: 'Add a friend', description: 'Send a friend request by username (30 a day, 200 friends max).', input: { username: z.string().min(1).max(40) }, social: true, feature: 'ranks' },
    async ({ username }) => {
      const res = check(await db.rpc('friend_request', { p_username: username.trim().replace(/^@/, '').toLowerCase() }));
      const said: Record<string, string> = {
        sent: 'Request sent.',
        accepted: 'They had already asked: you’re friends now.',
        already: 'You’re already friends.',
        pending: 'A request is already waiting.',
        'not-found': 'No player with that username.',
        self: 'That’s their own username.',
        limit: 'Friend limit reached for today (or 200 friends).',
      };
      return { result: res.data, meaning: said[res.data as string] ?? res.data };
    }
  );

  tool(
    'respond_to_friend_request',
    { title: 'Answer a friend request', description: 'Accept or decline a friend request from a username.', input: { username: z.string().min(1).max(40), accept: z.boolean() }, social: true, feature: 'ranks' },
    async ({ username, accept }) => {
      const p = await userByName(username);
      const status = await db.rpc('friend_status', { p_user: p.id });
      if (status.data !== 'incoming') return `There’s no request from @${p.username} to answer.`;
      check(await db.rpc('friend_respond', { p_user: p.id, p_accept: accept }));
      return accept ? `You and @${p.username} are friends now.` : `Declined @${p.username}’s request.`;
    }
  );

  tool(
    'remove_friend',
    { title: 'Remove a friend', description: 'Remove a friend, or cancel a request you sent. Ask first.', input: { username: z.string().min(1).max(40) }, destructive: true, social: true },
    async ({ username }) => {
      const p = await userByName(username);
      check(await db.rpc('friend_remove', { p_user: p.id }));
      return `Removed @${p.username}.`;
    }
  );

  // ───────────────────────────── Community ─────────────────────────────
  tool(
    'post_community_message',
    {
      title: 'Post in Community chat',
      description:
        'Post a message in the public group chat as them (shown with a "via AI" tag). Only post what they asked to post; confirm the exact text first. No swearing, slurs, phone numbers, emails or links; 5 messages per 30 seconds.',
      input: { text: z.string().trim().min(1).max(500) },
      social: true,
      feature: 'community',
    },
    async ({ text: body }) => {
      const res = check(await db.from('messages').insert({ body }).select('id, created_at').single());
      return text({ posted: true, id: res.data?.id, at: res.data?.created_at }, safetyNote(body));
    }
  );

  tool(
    'report_community_message',
    {
      title: 'Report a chat message',
      description: 'Report a Community message (3 reports from different people hide it for everyone). It also disappears for them.',
      input: { message_id: z.number().int().positive(), reason: z.enum(['spam', 'harassment', 'hate', 'sexual', 'self-harm', 'other']).default('other') },
      social: true,
      feature: 'community',
    },
    async ({ message_id, reason }) => {
      check(await db.from('message_reports').insert({ message_id, reason }));
      return 'Reported. Thanks for keeping Community safe.';
    }
  );

  return server;
}

// ─────────────────────────────── HTTP ───────────────────────────────
const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id, x-client-info, apikey',
  'Access-Control-Expose-Headers': 'www-authenticate, mcp-session-id, mcp-protocol-version',
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', ...headers } });
}

/** RFC 9728: tells AI apps which login server issues tokens for this connector. */
const RESOURCE_METADATA = {
  resource: PUBLIC_URL,
  authorization_servers: [`${SUPABASE_URL}/auth/v1`],
  bearer_methods_supported: ['header'],
  resource_name: 'Phantom Labs',
  resource_documentation: 'https://github.com/itsjustjuniorofficial-lgtm/appphantomlabs#connect-to-claude-or-chatgpt',
};

function unauthorized(error?: 'invalid_token', description?: string) {
  const parts = [`resource_metadata="${METADATA_URL}"`];
  if (error) parts.push(`error="${error}"`, `error_description="${description}"`);
  return json({ error: error ?? 'unauthorized', error_description: description ?? 'Log in to Phantom Labs to use this connector.' }, 401, {
    'WWW-Authenticate': `Bearer ${parts.join(', ')}`,
  });
}

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (url.pathname.includes('/.well-known/oauth-protected-resource')) return json(RESOURCE_METADATA);
  if (!SUPABASE_URL || !ANON_KEY) return json({ error: 'not-configured' }, 503);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return unauthorized();

  // Stateless: no standing event stream and no sessions to end.
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST, OPTIONS' });

  let me: Awaited<ReturnType<typeof signIn>>;
  try {
    me = await signIn(token);
  } catch (e) {
    console.error('mcp sign-in:', e);
    return json({ error: 'unavailable' }, 503);
  }
  if (me === 'invalid') return unauthorized('invalid_token', 'The login has expired or is not valid. Log in again.');
  if (me === 'no-profile') {
    return json({ error: 'no_profile', error_description: 'Finish setting up your Phantom Labs account in the app first (pick a username).' }, 403);
  }
  if (me.level < FEATURE_LEVEL.connector) {
    return json({ error: 'insufficient_plan', error_description: lockedText('connector') }, 403);
  }

  const server = buildServer(me);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return withCors(await transport.handleRequest(req));
  } finally {
    // Each request has its own server; let it go once the reply is ready.
    server.close().catch(() => {});
  }
}

Deno.serve(handle);
