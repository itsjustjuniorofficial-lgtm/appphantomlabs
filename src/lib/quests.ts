import type { Quest } from './api';

/** How-to and photo ideas for each quest the server can pick (see the quests migration). */
export const QUEST_TIPS: Record<string, { how: string; photo: string; safety?: string }> = {
  mile: {
    how: 'Any pace counts, it just has to be nonstop. Warm up with 5 minutes of walking, then run a mile (4 laps of a track, or about 1.6 km on a running app).',
    photo: 'Your running app or watch showing the mile, or you at the track.',
  },
  hike: {
    how: 'Find a trail or park with hills and go for 45 minutes or more. Bring water and tell someone where you’re going.',
    photo: 'You on the trail, or the view from the top.',
    safety: 'Go with a friend or family member if it’s a trail you don’t know.',
  },
  swim: {
    how: '20 minutes in the water: laps, or treading water and swimming across the pool. Rest at the wall whenever you need.',
    photo: 'You at the pool or beach.',
    safety: 'Only swim where there’s a lifeguard or someone with you.',
  },
  bike: {
    how: '30 minutes on a bike or a gym bike at a pace where talking is hard but possible.',
    photo: 'You with your bike, or the bike screen at the gym.',
    safety: 'Helmet on.',
  },
  walk3: {
    how: 'About an hour of walking. Split it into two walks if you want; it has to happen today.',
    photo: 'Your step counter or a map of the route.',
  },
  steps: {
    how: 'Walk between classes, take stairs, walk after dinner. Most phones count steps in the Health or Fit app.',
    photo: 'A screenshot of your step count.',
  },
  hills: {
    how: 'Find a hill or a long staircase. Sprint up hard, walk down slowly to recover, 10 times. Warm up for 5 minutes first.',
    photo: 'You at the hill or stairs.',
  },
  pickup: {
    how: 'Basketball, soccer, football, volleyball: anything with other people where you’re moving for 45 minutes.',
    photo: 'The court or field (and your crew).',
  },
  sunrise: {
    how: 'Get outside before 8am and train: a run, a walk, a bodyweight circuit in the park. Morning light also helps you sleep better tonight.',
    photo: 'You outside in the morning light.',
  },
  pushups: {
    how: 'Split them up: 10 sets of 10, or as many as you can each time until you reach 100. Knees down is fine.',
    photo: 'You mid push-up, or your tally.',
  },
};

export const QUEST_XP = 105;

export type QuestState = 'none' | 'active' | 'done' | 'missed';

/** Monday of this week in UTC, matching the server's quest week. */
export function questWeekKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function questState(q: Quest | null, now = new Date()): QuestState {
  if (!q || q.weekKey !== questWeekKey(now)) return 'none';
  if (q.completedAt) return 'done';
  if (now.getTime() > new Date(q.expiresAt).getTime()) return 'missed';
  return 'active';
}

export function timeLeft(expiresAt: string, now = new Date()): string {
  const ms = Math.max(0, new Date(expiresAt).getTime() - now.getTime());
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}

/** Days until next Monday (UTC), for "new quest in N days". */
export function daysToNextQuest(now = new Date()): number {
  const day = (now.getUTCDay() + 6) % 7; // 0 = Monday
  return 7 - day;
}
