import type { ChatMessage } from './types';

/**
 * Sample players and messages so the leaderboard and community screens have
 * something in them before the backend exists. Remove once real data flows.
 */
const FIRST = [
  'nova',
  'kai',
  'atlas',
  'zen',
  'ryo',
  'mila',
  'juno',
  'ezra',
  'sol',
  'lux',
  'onyx',
  'vale',
  'rhea',
  'ash',
  'cruz',
  'ivy',
  'koa',
  'nyx',
  'remy',
  'sage',
];
const LAST = ['grind', 'rises', 'daily', 'lifts', 'focus', 'wolf', 'mode', 'labs', 'runs', 'reset', 'core', 'iron', 'calm', 'peak', 'arc'];

// Small deterministic random so the sample board looks the same every time.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type BoardEntry = { username: string; xp: number; you?: boolean };

export type Period = 'day' | 'week' | 'month';

const PERIOD_SCALE: Record<Period, number> = { day: 180, week: 1100, month: 4200 };

export function sampleBoard(period: Period, seed: number): BoardEntry[] {
  const rand = mulberry32(seed + period.length * 7919);
  const out: BoardEntry[] = [];
  for (let i = 0; i < 520; i++) {
    const name = `${FIRST[Math.floor(rand() * FIRST.length)]}.${LAST[Math.floor(rand() * LAST.length)]}${Math.floor(rand() * 99)}`;
    // Long-tail distribution: a few very active players, most moderate.
    const xp = Math.round(PERIOD_SCALE[period] * Math.pow(rand(), 2.2) * (0.6 + rand()));
    out.push({ username: name, xp });
  }
  return out;
}

const ago = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();

export const SEED_MESSAGES: ChatMessage[] = [
  { id: 's1', author: 'kai.rises12', rank: 'Wraith', text: 'Day 23 of waking up at 6. It actually gets easier.', ts: ago(240) },
  {
    id: 's2',
    author: 'mila.focus7',
    rank: 'Specter',
    text: 'Anyone have tips for not checking my phone first thing in the morning?',
    ts: ago(180),
  },
  {
    id: 's3',
    author: 'atlas.iron40',
    rank: 'Revenant',
    text: 'Charge it across the room. You have to get up to turn off the alarm, and by then you are awake.',
    ts: ago(172),
  },
  { id: 's4', author: 'zen.calm3', rank: 'Wisp', text: 'Just hit my first 7 day streak on journaling 🙌', ts: ago(95) },
  { id: 's5', author: 'nova.daily88', rank: 'Eclipse', text: "Let's go! The first week is the hardest one.", ts: ago(90) },
];

const BIOS = [
  'Early mornings, heavy lifts. 6am club.',
  'Trying to be 1% better every day.',
  'Off social media, on my grind. ig @stayfocused',
  'Runner. Reader. Recovering night owl.',
  'Day by day. No zero days.',
  'Learning to cook and actually sleep 8 hours.',
  'Building discipline > waiting for motivation.',
  '',
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export type PublicProfile = { username: string; xp: number; bio: string; joined: string; avatarUri?: string };

/** A made-up but stable profile for a sample player. */
export function sampleProfile(username: string, minXp = 7000, maxXp = 22000): PublicProfile {
  const rand = mulberry32(hash(username));
  const xp = Math.round(minXp + rand() * (maxXp - minXp));
  const months = 1 + Math.floor(rand() * 10);
  const joined = new Date(Date.now() - months * 30 * 86_400_000).toISOString();
  return { username, xp, bio: BIOS[Math.floor(rand() * BIOS.length)], joined };
}
