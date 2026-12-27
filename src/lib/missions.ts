import type { IconName } from '../components/ui';

/**
 * One small mission a day, the same for everyone: +15 XP, one step on the
 * path, and it keeps your streak. Quick, free, no equipment, and always about
 * looking after yourself. Don't add anything about eating less, weight or
 * looks (13+ app). The server only counts one a day (complete_mission() in
 * the daily SQL file).
 */
export type Mission = { id: string; title: string; how: string; icon: IconName; /** Exercise, or taking care of yourself. */ kind: 'move' | 'care' };

export const MISSION_XP = 15;

export const MISSIONS: Mission[] = [
  { id: 'water', title: 'Drink a big glass of water', how: 'Right now, before you scroll.', icon: 'water', kind: 'care' },
  { id: 'pushups', title: 'Do 10 push-ups', how: 'On your knees or against a wall counts.', icon: 'fitness', kind: 'move' },
  { id: 'bed', title: 'Make your bed', how: 'One small win you can see all day.', icon: 'bed', kind: 'care' },
  { id: 'walk', title: 'Take a 10-minute walk', how: 'Outside if you can.', icon: 'walk', kind: 'move' },
  { id: 'phone', title: 'Put your phone away for 30 minutes', how: 'Another room works best.', icon: 'phone-portrait', kind: 'care' },
  { id: 'squats', title: 'Do 20 squats', how: 'Slow down, stand up strong.', icon: 'barbell', kind: 'move' },
  { id: 'read', title: 'Read 5 pages', how: 'Any book you like.', icon: 'book', kind: 'care' },
  { id: 'plank', title: 'Hold a 30-second plank', how: 'Elbows under your shoulders, belly tight.', icon: 'timer', kind: 'move' },
  { id: 'daylight', title: 'Get 10 minutes of daylight', how: 'It helps you sleep better tonight.', icon: 'sunny', kind: 'care' },
  { id: 'jacks', title: 'Do 30 jumping jacks', how: 'Or march in place for a minute.', icon: 'flash', kind: 'move' },
  { id: 'tidy', title: 'Tidy your room for 5 minutes', how: 'Set a timer and go.', icon: 'home', kind: 'care' },
  { id: 'stretch', title: 'Stretch for 5 minutes', how: 'Hamstrings, hips, chest. Easy, no pain.', icon: 'body', kind: 'move' },
  { id: 'floss', title: 'Floss your teeth', how: 'Two minutes. Your dentist will notice.', icon: 'happy', kind: 'care' },
  { id: 'lunges', title: 'Do 10 lunges on each leg', how: 'Hold a wall if you wobble.', icon: 'footsteps', kind: 'move' },
  { id: 'breathe', title: 'Take 10 slow breaths', how: 'In for 4, out for 6.', icon: 'leaf', kind: 'care' },
  { id: 'wallsit', title: 'Hold a 30-second wall sit', how: 'Back flat on the wall, knees bent.', icon: 'stopwatch', kind: 'move' },
  { id: 'fruit', title: 'Eat a piece of fruit', how: 'Any kind. Add it to a meal or snack.', icon: 'nutrition', kind: 'care' },
  { id: 'dance', title: 'Move to one whole song', how: 'Dance, shadowbox, whatever. Nobody’s watching.', icon: 'musical-notes', kind: 'move' },
  { id: 'meal', title: 'Eat one meal with no phone', how: 'Face down or in another room. Just the food and whoever’s there.', icon: 'restaurant', kind: 'care' },
  { id: 'quietwalk', title: 'Walk for 10 minutes, phone in your pocket', how: 'No music, no scrolling. Look around.', icon: 'trail-sign', kind: 'move' },
  { id: 'morning', title: 'No phone for the next hour', how: 'Turn on Do Not Disturb and go do something else.', icon: 'notifications-off', kind: 'care' },
  { id: 'calves', title: 'Do 25 calf raises', how: 'On a step if you have one. Slow on the way down.', icon: 'trending-up', kind: 'move' },
];

/** The mission for a day (YYYY-MM-DD). `swapped` gives the other kind, for people who can't do that one today. */
export function missionFor(day: string, swapped = false): Mission {
  const [y, m, d] = day.split('-').map(Number);
  const n = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  // The list goes care, move, care, move: an odd jump always changes the kind.
  return MISSIONS[(n + (swapped ? 5 : 0)) % MISSIONS.length];
}

export const missionById = (id: string) => MISSIONS.find((m) => m.id === id);
