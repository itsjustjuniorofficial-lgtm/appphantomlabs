import { startOfDay } from './dates';

/**
 * The Phantom's path on Track: every habit, workout or daily mission moves
 * your ghost one step. At the end a boss wakes up the next day; earn its HP in XP in one day
 * to beat it. The server keeps score (my_adventure() in the community games
 * SQL file); this file is the look and the words.
 */

export const PATH_STEPS = 12;
export const BOSS_REWARD = 100;

export type Adventure = {
  /** 'tomorrow' = reached the boss, it wakes up tomorrow. */
  state: 'walking' | 'tomorrow' | 'fight';
  steps: number;
  path: number;
  hp: number;
  damage: number;
  beaten: number;
  /** True once, on the load that notices the win. */
  justWon: boolean;
};

export type Boss = { name: string; color: string; line: string; shape: 'blob' | 'spike' | 'horns' };

/** Each boss is a bad habit. After the last one they come back around. */
export const BOSSES: Boss[] = [
  { name: 'The Snoozer', color: '#7C93FF', line: 'Just five more minutes…', shape: 'blob' },
  { name: 'Doomscroll', color: '#43D2F5', line: 'One more video won’t hurt.', shape: 'spike' },
  { name: 'The Excuse Ogre', color: '#3DDC97', line: 'You can start on Monday!', shape: 'horns' },
  { name: 'Captain Later', color: '#FF9548', line: 'Why do it now?', shape: 'blob' },
  { name: 'The Quitter', color: '#FF6B86', line: 'You’ve done enough. Stop here.', shape: 'spike' },
  { name: 'Old You', color: '#B58CFF', line: 'You’ll never change.', shape: 'horns' },
];

/** The boss at the end of the path after beating `beaten` of them. */
export function bossAt(beaten: number): Boss {
  return BOSSES[Math.max(0, beaten) % BOSSES.length];
}

/** Steps to show: the server's count plus habits tapped since it answered. */
export function shownSteps(a: Adventure, tappedSince: number): number {
  if (a.state !== 'walking') return a.path;
  return Math.max(0, Math.min(a.path, a.steps + tappedSince));
}

export function pathText(a: Adventure, steps: number): { title: string; sub: string } {
  const boss = bossAt(a.beaten);
  if (a.state === 'fight') {
    const left = Math.max(0, a.hp - a.damage);
    return {
      title: `Boss fight: ${boss.name}`,
      sub: `Earn ${left} more XP today to beat it. Win = +${BOSS_REWARD} XP.`,
    };
  }
  const left = a.path - steps;
  if (a.state === 'tomorrow' || left <= 0) {
    return { title: `You reached ${boss.name}!`, sub: 'It wakes up tomorrow. Get ready for a big XP day.' };
  }
  return {
    title: `${left} step${left === 1 ? '' : 's'} to ${boss.name}`,
    sub: steps === 0 ? 'Every habit, workout or mission moves you one step.' : 'Keep moving. One habit = one step.',
  };
}

/** Where step i sits on the scene (320 × 132 units). */
export function pathPoint(i: number): { x: number; y: number } {
  return { x: 24 + i * 18.5, y: 92 + 13 * Math.sin(i * 0.9) };
}

/** Midnight today on this phone, for the server. */
export const sinceMidnight = () => new Date(startOfDay()).toISOString();

// The celebration pop-up lives in the root layout; the path tells it about a win.
const listeners = new Set<(beaten: number) => void>();
export function bossBeaten(beaten: number) {
  listeners.forEach((l) => l(beaten));
}
export function onBossBeaten(l: (beaten: number) => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
