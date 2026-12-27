import { bossAt, type Boss } from './path';
import { badgeFor } from './badges';
import type { IconName } from '../components/ui';
import { RANKS } from './ranks';
import { colors } from './theme';

/**
 * Community games: crews, the wins feed, friend challenges and the weekly
 * community challenge. Words and numbers only; the rules live in SQL
 * (supabase/migrations/20261225000000_community_games.sql).
 */

// Must match crew_emojis() in the SQL.
export const CREW_EMOJIS = ['👻', '🔥', '💪', '⚡', '🐺', '🦁', '🐉', '🦅', '🦈', '🗿', '👑', '💎', '🚀', '🎯', '🏆', '⚔️'] as const;
export const CREW_MAX = 8;
/** A crew needs this many people for the weekly goal bonus. Must match settle_crew() in the SQL. */
export const CREW_MIN = 3;
/** Weekly crew goal: this much XP per member. Must match settle_crew() in the SQL. */
export const CREW_XP_PER_MEMBER = 300;

/** The giant boss your whole crew fights this week. A new one every Monday. Bad habits only, like the solo bosses. */
export const CREW_BOSSES: Boss[] = [
  { name: 'The Couch King', color: '#F2708E', line: 'Sit down. All of you.', shape: 'horns' },
  { name: 'Lord of Later', color: '#5FA8FF', line: 'You have all week, don’t you?', shape: 'spike' },
  { name: 'The Algorithm', color: '#38D6C4', line: 'Keep scrolling, little ghosts.', shape: 'blob' },
  { name: 'Snooze Dragon', color: '#A98BFF', line: 'Nobody gets up early here.', shape: 'spike' },
  { name: 'The Great Excuse', color: '#FFB547', line: 'I have a thousand reasons.', shape: 'horns' },
];
/** The crew boss for the week starting on this Monday, at 00:00 UTC. */
export function crewBoss(weekEnds: string): Boss {
  const week = Math.round(new Date(weekEnds).getTime() / (7 * 86400000));
  return CREW_BOSSES[week % CREW_BOSSES.length];
}

export type ChallengeKind = 'xp' | 'workouts' | 'days';
export const CHALLENGE_KINDS: { kind: ChallengeKind; title: string; short: string; how: string; unit: (n: number) => string; icon: IconName }[] = [
  { kind: 'xp', title: 'Most XP', short: 'XP', how: 'Whoever earns more XP in 7 days wins.', unit: (n) => `${n.toLocaleString()} XP`, icon: 'flash' },
  { kind: 'workouts', title: 'Most workouts', short: 'workout', how: 'Whoever finishes more workouts in 7 days wins.', unit: (n) => `${n} workout${n === 1 ? '' : 's'}`, icon: 'barbell' },
  { kind: 'days', title: 'Most active days', short: 'active-day', how: 'A day counts when you check off a habit or work out. Most days in 7 wins.', unit: (n) => `${n} day${n === 1 ? '' : 's'}`, icon: 'calendar' },
];
export const challengeKind = (k: string) => CHALLENGE_KINDS.find((c) => c.kind === k) ?? CHALLENGE_KINDS[0];
export const CHALLENGE_WIN_XP = 100;
export const CHALLENGE_DRAW_XP = 40;

export type CommunityKind = 'workouts' | 'habits' | 'days';
const COMMUNITY: Record<CommunityKind, { goal: (n: number) => string; mine: (n: number) => string; icon: IconName }> = {
  workouts: { goal: (n) => `${n.toLocaleString()} workouts together`, mine: (n) => `You’ve added ${n} workout${n === 1 ? '' : 's'}`, icon: 'barbell' },
  habits: { goal: (n) => `${n.toLocaleString()} habits checked off together`, mine: (n) => `You’ve checked off ${n} habit${n === 1 ? '' : 's'}`, icon: 'checkmark-done' },
  days: { goal: (n) => `${n.toLocaleString()} active days together`, mine: (n) => `You’ve added ${n} active day${n === 1 ? '' : 's'}`, icon: 'calendar' },
};
export const communityText = (kind: string) => COMMUNITY[(kind as CommunityKind) in COMMUNITY ? (kind as CommunityKind) : 'workouts'];
export const COMMUNITY_XP = 50;

export type WinKind = 'rank' | 'badge' | 'goal' | 'challenge' | 'crew_goal';

/** What a win says: "reached Gold rank". The person's name goes in front. */
export function winText(kind: string, key: string): { text: string; icon: IconName; color: string; emoji: string } {
  switch (kind) {
    case 'rank': {
      const r = RANKS.find((x) => x.name === key);
      return { text: `reached ${key} rank`, icon: 'trending-up', color: r?.color ?? colors.accent, emoji: '🏅' };
    }
    case 'badge': {
      const b = badgeFor(key);
      return { text: `earned the ${b?.title ?? 'new'} badge`, icon: b?.icon ?? 'ribbon', color: b?.color ?? colors.gold, emoji: '🎖️' };
    }
    case 'goal':
      return { text: 'finished a goal', icon: 'trophy', color: colors.gold, emoji: '🎯' };
    case 'challenge':
      return { text: `won a 7-day ${challengeKind(key).short} challenge`, icon: 'flash', color: colors.flame, emoji: '⚔️' };
    case 'crew_goal':
      return { text: `led ${key || 'their crew'} to beat the crew boss`, icon: 'people', color: colors.sleep, emoji: '👥' };
    case 'lockin':
      return { text: 'finished a 30-day Lock In', icon: 'lock-closed', color: colors.sleep, emoji: '🔒' };
    case 'boss': {
      const boss = bossAt((Number(key) || 1) - 1);
      return { text: `beat ${boss.name}`, icon: 'skull-outline', color: boss.color, emoji: '💀' };
    }
    default:
      return { text: 'had a win', icon: 'sparkles', color: colors.accent, emoji: '✨' };
  }
}

/** "2 days left", "5 h left", "ending now". */
export function timeLeft(endsAt: string | null | undefined, now = Date.now()): string {
  if (!endsAt) return '';
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return 'ending now';
  const h = Math.floor(ms / 3600000);
  if (h >= 48) return `${Math.floor(h / 24)} days left`;
  if (h >= 24) return '1 day left';
  if (h >= 1) return `${h} h left`;
  return `${Math.max(1, Math.floor(ms / 60000))} min left`;
}

/** Who's ahead in a challenge, from your side. */
export function challengeLead(mine: number, theirs: number): 'ahead' | 'behind' | 'tied' {
  return mine > theirs ? 'ahead' : mine < theirs ? 'behind' : 'tied';
}

/** Tidy a crew name the way the server does (trim, single spaces). */
export function tidyCrewName(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

/** Crew codes are 6 letters/digits; people type them any which way. */
export function tidyCrewCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

/** 0..1, capped. */
export const fraction = (n: number, of: number) => (of > 0 ? Math.max(0, Math.min(1, n / of)) : 0);

/** When the game week ends: next Monday 00:00 UTC (leaderboards use UTC too). */
export function weekEndsAt(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysToMonday = ((8 - d.getUTCDay()) % 7) || 7;
  d.setUTCDate(d.getUTCDate() + daysToMonday);
  return d.toISOString();
}
