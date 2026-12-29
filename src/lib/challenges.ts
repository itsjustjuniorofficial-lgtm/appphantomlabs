import type { Challenge, Group, Member } from './group';

/**
 * Challenges: the ready-made list and all the words around them. The rules
 * (XP, votes, limits) live in SQL:
 * supabase/migrations/20261230000000_friend_challenges.sql.
 */

export const UNITS = ['reps', 'miles', 'km', 'minutes', 'hours', 'steps', 'pages', 'times', 'days', 'nights'] as const;
export type Unit = (typeof UNITS)[number];
export const LENGTHS = [1, 3, 7] as const;
export type Days = (typeof LENGTHS)[number];
export const LENGTH_NAME: Record<Days, string> = { 1: '1 day', 3: '3 days', 7: '1 week' };

export type ChallengeIconName = 'run' | 'barbell' | 'body' | 'footsteps' | 'stopwatch' | 'phone-portrait' | 'bicycle' | 'flame' | 'book' | 'school' | 'sunny' | 'infinite' | 'flash' | 'time' | 'moon';

export type Preset = { key: string; title: string; unit: Unit; target: number; xp: number; /** The shortest time it can run. */ minDays: Days; icon: ChallengeIconName };

/** Must match challenge_presets in the SQL (a unit test checks). The first ones show without tapping "More". */
export const PRESETS: Preset[] = [
  { key: 'pullups', title: '100 pull-ups', unit: 'reps', target: 100, xp: 100, minDays: 3, icon: 'barbell' },
  { key: 'run5', title: 'Run 5 miles', unit: 'miles', target: 5, xp: 100, minDays: 1, icon: 'run' },
  { key: 'pushups', title: '300 push-ups', unit: 'reps', target: 300, xp: 100, minDays: 3, icon: 'body' },
  { key: 'steps', title: '50,000 steps', unit: 'steps', target: 50000, xp: 80, minDays: 3, icon: 'footsteps' },
  { key: 'plank', title: '10 minutes of plank', unit: 'minutes', target: 10, xp: 60, minDays: 1, icon: 'stopwatch' },
  { key: 'nophone', title: 'No phone in bed, 5 nights', unit: 'nights', target: 5, xp: 80, minDays: 7, icon: 'phone-portrait' },
  { key: 'pushups100', title: '100 push-ups', unit: 'reps', target: 100, xp: 50, minDays: 1, icon: 'body' },
  { key: 'squats', title: '300 squats', unit: 'reps', target: 300, xp: 80, minDays: 3, icon: 'barbell' },
  { key: 'situps', title: '300 sit-ups', unit: 'reps', target: 300, xp: 80, minDays: 3, icon: 'body' },
  { key: 'burpees', title: '100 burpees', unit: 'reps', target: 100, xp: 100, minDays: 1, icon: 'flame' },
  { key: 'rope', title: '1,000 jump rope skips', unit: 'reps', target: 1000, xp: 60, minDays: 1, icon: 'infinite' },
  { key: 'run1', title: 'Run 1 mile', unit: 'miles', target: 1, xp: 30, minDays: 1, icon: 'run' },
  { key: 'bike', title: 'Bike 20 miles', unit: 'miles', target: 20, xp: 100, minDays: 1, icon: 'bicycle' },
  { key: 'early', title: 'Up before 7, 5 days', unit: 'days', target: 5, xp: 80, minDays: 7, icon: 'sunny' },
  { key: 'read', title: 'Read 100 pages', unit: 'pages', target: 100, xp: 80, minDays: 3, icon: 'book' },
  { key: 'study', title: 'Study 5 hours', unit: 'hours', target: 5, xp: 80, minDays: 3, icon: 'school' },
];
export const FIRST_SHOWN = 6;
/** Your own challenge always pays this, so nobody can make an easy one worth more. Must match start_challenge(). */
export const OWN_XP = 50;
/** For the first one to finish. Must match challenge_due(). */
export const FIRST_XP = 25;
/** This many "No way" votes (and more of them than "Legit") and it stops counting. Must match log_struck(). */
export const NO_WAY_VOTES = 2;

const UNIT_ICON: Record<Unit, ChallengeIconName> = {
  reps: 'barbell', miles: 'run', km: 'run', minutes: 'stopwatch', hours: 'time', steps: 'footsteps', pages: 'book', times: 'flash', days: 'sunny', nights: 'moon',
};
export const iconFor = (c: { preset: string | null; unit: Unit }): ChallengeIconName => PRESETS.find((p) => p.key === c.preset)?.icon ?? UNIT_ICON[c.unit];

/** "50,000", "3.2" */
export function num(n: number): string {
  return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
}
const ONE: Partial<Record<Unit, string>> = { miles: 'mile', minutes: 'minute', hours: 'hour', steps: 'step', pages: 'page', times: 'time', days: 'day', nights: 'night' };
/** "30" for reps, "3.2 miles", "1 night". */
export function amount(n: number, unit: Unit): string {
  if (unit === 'reps' || unit === 'times') return num(n);
  return `${num(n)} ${n === 1 ? (ONE[unit] ?? unit) : unit}`;
}

/** Days and nights are ticked once a day; everything else is a number you add. */
export const isDaily = (unit: Unit) => unit === 'days' || unit === 'nights';
/** Half a mile is fine, half a push-up isn't. */
export const canSplit = (unit: Unit) => unit === 'miles' || unit === 'km' || unit === 'hours';

/** The two quick buttons. */
export function quickAdds(unit: Unit, target: number): [number, number] {
  if (canSplit(unit)) return target <= 3 ? [0.25, 0.5] : [0.5, 1];
  if (unit === 'steps') return [1000, 5000];
  if (unit === 'minutes') return target <= 30 ? [1, 2] : [10, 20];
  if (unit === 'times') return target <= 20 ? [1, 2] : [5, 10];
  return target >= 1000 ? [50, 100] : target >= 200 ? [10, 25] : target >= 20 ? [5, 10] : [1, 2];
}

/** A typed amount ("3,2" and "3.2" both work), or why it can't be added. */
export function parseAmount(text: string, unit: Unit, target: number): number | string {
  const n = Number(text.trim().replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
  if (!text.trim() || !Number.isFinite(n) || n <= 0) return 'Type how many you did.';
  if (!canSplit(unit) && n !== Math.trunc(n)) return 'Use a whole number.';
  if (n > target * 3) return 'That’s way past the goal. Check the number.';
  return Math.round(n * 100) / 100;
}

/** Things nobody should be dared to do. Must match challenge_unsafe() in the SQL. */
const UNSAFE = new RegExp(
  [
    String.raw`\bfasting\b|starv|purge|laxative|calorie|diet pill`,
    String.raw`(no|not|without|don'?t|do not|stop|quit) (eat|food|meals|breakfast|lunch|dinner|carbs)|skip(ping)? (\w+ )?(meal|breakfast|lunch|dinner|food|eating)`,
    String.raw`(lose|drop|cut) \d+ ?(lb|pound|kg|kilo)|lose weight|weight loss`,
    String.raw`no sleep|without sleep|stay (up|awake)|all.?nighter|hold (your|my|our)? ?breath|choke|pass out|black.?out`,
    String.raw`get (drunk|high|wasted)|(drink|chug|shotgun|down) .*(beer|vodka|liquor|alcohol|wine|shots?)`,
    String.raw`(cut|hurt|burn|punch|hit) (your|my|our)?(self|selves|someone|somebody|each other| self)|steal|shoplift|trespass|fight (a|some|the)`,
    String.raw`kill (you|me|my|your|our|him|her|them)|suicid|self.?harm|\bkms\b|end (it all|my life|your life)`,
  ].join('|'),
  'i'
);
export const isUnsafe = (title: string) => UNSAFE.test(title.replace(/’/g, "'"));

/** Push-ups can be counted by the camera. */
export const isPushups = (c: { title: string; unit: Unit }) => c.unit === 'reps' && /push.?ups?\b/i.test(c.title);
/** The ones that deserve a "stop if it hurts". */
export const isExercise = (unit: Unit) => ['reps', 'miles', 'km', 'minutes', 'steps', 'times'].includes(unit);

/** "2 days left", "5 h left", "12 min left". */
export function timeLeft(endsAt: string, now = Date.now()): string {
  const min = (new Date(endsAt).getTime() - now) / 60000;
  if (min <= 0) return 'time’s up';
  const days = Math.round(min / 1440);
  if (days >= 2) return `${days} days left`;
  if (min > 1440) return '1 day left';
  if (min >= 90) return `${Math.round(min / 60)} h left`;
  return min >= 60 ? '1 h left' : `${Math.max(1, Math.floor(min))} min left`;
}

/** "just now", "5 min ago", "yesterday". */
export function timeAgo(at: string, now = Date.now()): string {
  const min = Math.floor((now - new Date(at).getTime()) / 60000);
  if (min < 2) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  return h < 48 ? 'yesterday' : `${Math.floor(h / 24)} days ago`;
}

export const isOver = (c: Pick<Challenge, 'endsAt'>, now = Date.now()) => new Date(c.endsAt).getTime() <= now;
export const mine = (c: Challenge, me: string) => c.people.find((p) => p.id === me);
export const place = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** One line under a challenge: "You’re at 3.2. sky already finished." */
export function challengeLine(c: Challenge, me: string, name: (id: string) => string): string {
  const my = mine(c, me);
  const others = c.people.filter((p) => p.id !== me);
  const done = others.filter((p) => p.finishedAt);
  if (!my) return others.length ? `${list(others.map((p) => name(p.id)))} ${others.length === 1 ? 'is' : 'are'} on it.` : '';
  if (my.finishedAt) {
    const n = c.people.findIndex((p) => p.id === me) + 1;
    return n === 1 ? (others.length ? 'You finished first.' : 'You finished it.') : `You finished ${place(n)}.`;
  }
  const you = my.total ? `You’re at ${num(my.total)}.` : 'You haven’t started.';
  if (!others.length) return you;
  if (done.length) return `${you} ${done.length === 1 ? name(done[0].id) : `${done.length} people`} already finished.`;
  if (others[0].total) return `${you} ${name(others[0].id)} is at ${num(others[0].total)}.`;
  return my.total ? `${you} Nobody else has started.` : 'Nobody has started. Be the first.';
}

/** Under the board: how far you are from the next place. */
export function boardLine(members: Member[], me: string): string {
  const i = members.findIndex((m) => m.id === me);
  if (i < 0 || members.length < 2) return '';
  const my = members[i].weekXp;
  const top = members[0].weekXp;
  if (!top) return 'Nobody has any XP yet this week. Go first.';
  const tied = members.filter((m) => m.weekXp === top).length > 1;
  if (my === top) {
    if (tied) return 'You’re tied for first. One more and it’s yours.';
    const gap = my - members[1].weekXp;
    return `You’re first, ${gap.toLocaleString('en-US')} XP ahead.`;
  }
  return `${(top - my + 1).toLocaleString('en-US')} XP and you’re first.`;
}

/** "quinn", "quinn and riley", "quinn, riley and sky" */
export function list(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** What friends added in the last two days that you haven't voted on, newest first. */
export function toJudge(g: Group, me: string, now = Date.now()): { challenge: Challenge; log: Challenge['logs'][number] }[] {
  return g.live
    .filter((c) => !isOver(c, now))
    .flatMap((challenge) => challenge.logs.filter((l) => l.user !== me && l.mine === null && !l.struck && now - new Date(l.at).getTime() < 48 * 3600000).map((log) => ({ challenge, log })))
    .sort((a, b) => b.log.at.localeCompare(a.log.at));
}
