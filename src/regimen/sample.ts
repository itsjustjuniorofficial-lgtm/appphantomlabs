import type { Habit } from './copy';
import { Day, Days, emptyDay, shiftKey, weekdayOf } from './rules';

/** Made-up people and a made-up record, so every screen has something on it. */
export type Person = { name: string; title: string; no: number; stock: number; score: number; streak: number; hours: number };
export const PEOPLE: Person[] = [
  { name: 'Margot Vale', title: 'Early riser', no: 12, stock: 5, score: 93, streak: 104, hours: 212 },
  { name: 'Theo Lindqvist', title: 'Works nights', no: 88, stock: 4, score: 88, streak: 61, hours: 154 },
  { name: 'Ines Caron', title: 'Student', no: 203, stock: 3, score: 79, streak: 33, hours: 71 },
  { name: 'Dev Okafor', title: 'Athlete', no: 341, stock: 2, score: 64, streak: 18, hours: 40 },
  { name: 'June Park', title: 'Between excuses', no: 519, stock: 1, score: 47, streak: 9, hours: 16 },
  { name: 'Wes Harlow', title: 'New here', no: 774, stock: 0, score: 21, streak: 2, hours: 3 },
];

export const SAMPLE_HABITS: Habit[] = [
  { id: 'bed', text: 'Make the bed' },
  { id: 'water', text: 'Drink a glass of water' },
  { id: 'phone', text: 'No scrolling before breakfast' },
  { id: 'pushups', text: 'Twenty push-ups' },
  { id: 'read', text: 'Read ten pages' },
];
const LINES = ['Started late, finished anyway.', 'Said I was tired. I was bored.', 'Good morning, lazy afternoon.', 'Did the hard one first for once.', 'Phone won between four and five.', 'Quiet day. Better than it felt.'];
export const SAMPLE_TARGETS = ['Finish the history essay', 'Gym at five', 'Call the dentist'];

/** 110 days up to and including a fresh today. Always the same for the same date. */
export function sampleDays(today: string): Days {
  const days: Days = {};
  let seed = 41;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // A recent missed day, never on a Sunday (a rest day), so there's something to use an Alibi on.
  const slip = weekdayOf(shiftKey(today, -9)) === 0 ? 10 : 9;
  const ids = SAMPLE_HABITS.map((h) => h.id);
  for (let i = 110; i >= 1; i--) {
    const key = shiftKey(today, -i);
    const rest = weekdayOf(key) === 0;
    const d: Day = emptyDay(ids, [], rest);
    const missed = i === slip || i === 31 || i === 58;
    if (!rest && !missed) {
      const care = i > 90 ? 0.5 : i > 50 ? 0.66 : 0.9; // slow start, better lately
      ids.forEach((id) => (d.marks[id] = roll() < care ? 'done' : 'skipped'));
      d.secs = 34 + Math.floor(roll() * 24);
      if (roll() < care) {
        const planned = roll() < 0.6 ? 25 : 50;
        const early = roll() < 0.12;
        d.focus.push({ planned, done: early ? Math.floor(planned * 0.6) : planned, early });
      }
      if (roll() < care) d.line = LINES[Math.floor(roll() * LINES.length)];
    }
    days[key] = d;
  }
  days[today] = emptyDay(ids, SAMPLE_TARGETS);
  return days;
}
