import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Feature } from './access';
import { BOSS_REWARD } from './path';
import { XP_BY_DIFFICULTY, XP_PERFECT_DAY, XP_WEEKLY_REVIEW } from './types';

/**
 * The app tour: a welcome pop-up the first time someone lands in the app
 * ("Show me around" or "I'll explore on my own"), then one card per tab.
 * It can be replayed from the You tab. Seen-or-not is remembered per account
 * on this device.
 */

export type TourStep = {
  id: string;
  /** The tab it shows, or 'coach' for the floating coach button, or null. */
  target: number | 'coach' | null;
  /** Where to go while this card is up. */
  path?: '/' | '/plan' | '/ranks' | '/community' | '/profile';
  icon: string;
  title: string;
  lines: string[];
  /** Hidden when the person's plan doesn't include it. */
  needs?: Feature;
};

const [easy, , hard] = [XP_BY_DIFFICULTY.easy, XP_BY_DIFFICULTY.medium, XP_BY_DIFFICULTY.hard];

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'track',
    target: 0,
    path: '/',
    icon: 'checkmark-circle',
    title: 'Track: your daily habits',
    lines: [
      `Tap a habit when you’ve done it to earn XP (${easy} to ${hard} XP, by how hard it is).`,
      'Some habits, like the gym, need a quick photo as proof.',
      `Finish every habit in a day for a +${XP_PERFECT_DAY} bonus and to keep your streak alive.`,
      `Today’s mission is one small thing, like 10 push-ups. Missions, habits and workouts each move your ghost one step down the path. At the end there’s a boss: have a big XP day to beat it for +${BOSS_REWARD} XP.`,
    ],
  },
  {
    id: 'plan',
    target: 1,
    path: '/plan',
    icon: 'layers',
    title: 'My Plan: built from your check-in',
    lines: [
      'Gym: today’s workout, a body map with a rank for each muscle, and your progress. Finish a workout with a photo for +35 XP.',
      'Diet: your calories and macros, a food list and meal ideas.',
      'Looks: your glow-up plan, skin routine, colors, scent and product picks.',
    ],
  },
  {
    id: 'ranks',
    target: 2,
    path: '/ranks',
    icon: 'trophy',
    title: 'Ranks: climb the ladder',
    lines: [
      'Your XP moves you up 10 ranks, from Iron all the way to Phantom.',
      'Leaderboards for today, this week, this month, and just your friends.',
    ],
    needs: 'ranks',
  },
  {
    id: 'community',
    target: 3,
    path: '/community',
    icon: 'people',
    title: 'Community: chat, wins and crews',
    lines: [
      'Chat with everyone, hype up wins, or team up in a crew.',
      'Keep it respectful. Press and hold a message to report it.',
    ],
    needs: 'community',
  },
  {
    id: 'you',
    target: 4,
    path: '/profile',
    icon: 'person-circle',
    title: 'You: your profile and stats',
    lines: [
      'Your badges, friends, private progress photos and a shareable recap of your week.',
      'Set your reminders, redo your check-in, or replay this tour here.',
    ],
  },
  {
    id: 'coach',
    target: 'coach',
    icon: 'chatbubble-ellipses',
    title: 'The Phantom Coach',
    lines: [
      'Tap the ghost any time to ask about training, food, sleep, skin or motivation.',
      'A dot on it means this week’s quest is waiting: a real-world challenge for +105 XP.',
    ],
    needs: 'quests',
  },
  {
    id: 'sunday',
    target: null,
    path: '/',
    icon: 'calendar',
    title: 'Every Sunday',
    lines: [
      `Do the weekly check-in for +${XP_WEEKLY_REVIEW} XP: look back at your week and adjust your plan.`,
      'That’s it. Start by checking off your first habit today.',
    ],
  },
];

/** The cards this person sees: skips features their plan doesn't have. */
export function tourStepsFor(can: (f: Feature) => boolean): TourStep[] {
  return TOUR_STEPS.filter((s) => !s.needs || can(s.needs));
}

const key = (userId: string) => `phantom.tourSeen.${userId}`;

export async function tourSeen(userId: string): Promise<boolean> {
  return !!(await AsyncStorage.getItem(key(userId)).catch(() => '1'));
}

export function markTourSeen(userId: string) {
  return AsyncStorage.setItem(key(userId), '1').catch(() => {});
}

// "Replay the tour" from anywhere in the app.
const listeners = new Set<() => void>();
export function startTour() {
  listeners.forEach((l) => l());
}
export function onStartTour(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
