import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Feature } from './access';

/**
 * The "Getting started" card on Track: a few first steps that teach the app
 * by doing. It goes away once every step is done, or when the person hides it.
 */

export type StepId = 'habit' | 'check' | 'diet' | 'workout' | 'friend' | 'crew';

export type ChecklistStep = {
  id: StepId;
  title: string;
  /** Where the step's button goes. */
  path: '/' | '/check-in?part=diet' | '/gym' | '/friends' | '/community?tab=crew';
  needs?: Feature;
};

export const CHECKLIST: ChecklistStep[] = [
  { id: 'habit', title: 'Add a habit', path: '/' },
  { id: 'check', title: 'Check off a habit', path: '/' },
  { id: 'diet', title: 'Get your diet numbers', path: '/check-in?part=diet', needs: 'diet' },
  { id: 'workout', title: 'Finish a workout', path: '/gym' },
  { id: 'friend', title: 'Add a friend', path: '/friends', needs: 'ranks' },
  { id: 'crew', title: 'Join or start a crew', path: '/community?tab=crew', needs: 'community' },
];

export type ChecklistFacts = {
  habits: number;
  checkOffs: number;
  /** They answered (or skipped) the weight question. */
  dietDone: boolean;
  workouts: number;
  friends: number;
  inCrew: boolean;
};

const DONE: Record<StepId, (f: ChecklistFacts) => boolean> = {
  habit: (f) => f.habits > 0,
  check: (f) => f.checkOffs > 0,
  diet: (f) => f.dietDone,
  workout: (f) => f.workouts > 0,
  friend: (f) => f.friends > 0,
  crew: (f) => f.inCrew,
};

export function checklistFor(can: (f: Feature) => boolean, facts: ChecklistFacts) {
  const steps = CHECKLIST.filter((s) => !s.needs || can(s.needs)).map((s) => ({ ...s, done: DONE[s.id](facts) }));
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: steps.length, finished: done === steps.length };
}

const hiddenKey = (userId: string) => `phantom.checklistHidden.${userId}`;

export async function checklistHidden(userId: string) {
  return (await AsyncStorage.getItem(hiddenKey(userId)).catch(() => null)) === '1';
}
export function hideChecklist(userId: string) {
  return AsyncStorage.setItem(hiddenKey(userId), '1').catch(() => {});
}
