import { STOCKS, Thing } from './rules';

/**
 * The voice: cold, precise, dry, slightly funny. Hard on excuses, never on
 * bodies, weight or worth. Nothing here is a quote from anything.
 */
export type Habit = { id: string; text: string };

export const HABITS: (Habit & { line: string; skip?: string })[] = [
  { id: 'bed', text: 'Make the bed', line: 'Four corners. No lumps.' },
  { id: 'water', text: 'Drink a glass of water', line: 'Before anything else has an opinion.' },
  { id: 'phone', text: 'No scrolling before breakfast', line: 'It will all still be there. That is the problem with it.' },
  { id: 'pushups', text: 'Twenty push-ups', line: 'Nobody is counting. Count anyway.', skip: 'Skipped. People noticed.' },
  { id: 'dress', text: 'Shower and get dressed', line: 'Dressed as if someone might ring the bell.' },
  { id: 'stretch', text: 'Stretch for five minutes', line: 'Slowly. You are not late.' },
  { id: 'read', text: 'Read ten pages', line: 'Ten. Not nine and a feeling.' },
  { id: 'face', text: 'Wash your face', line: 'Cold water. No negotiation.' },
  { id: 'walk', text: 'Walk outside for ten minutes', line: 'Look up. The buildings are better than the phone.' },
  { id: 'desk', text: 'Clear the desk', line: 'A clear desk is not a personality. It helps.' },
  { id: 'train', text: 'Train', line: 'Legs included.', skip: 'You skipped training. People noticed.' },
  { id: 'sleep', text: 'In bed by eleven last night', line: 'Be honest. The clock was there.' },
];
const lineOf = new Map(HABITS.map((h) => [h.id, h]));
export const habitLine = (id: string) => lineOf.get(id)?.line ?? 'You wrote this one yourself. No excuses, then.';
export const skipLine = (id: string) => lineOf.get(id)?.skip ?? 'Skipped. It is on the record.';

export const TITLES = ['Student', 'Athlete', 'Early riser', 'Works nights', 'Musician', 'Builder', 'Between excuses', 'New here'];

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const word = (n: number) => WORDS[n] ?? String(n);
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const clock = (t: Date) => `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`;
export const weekday = (t: Date) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][t.getDay()];
export const longTime = (mins: number) => (mins < 60 ? plural(mins, 'minute') : `${plural(Math.floor(mins / 60), 'hour')}${mins % 60 ? ` ${mins % 60} min` : ''}`);

export type HomeText = { title: string[]; sub: string; button: string | null };
/** The home screen's words for the one thing to do now. */
export function homeText(thing: Thing, x: { left: number; plan: number; hour: number; target?: string; tomorrow: string[]; stock: number }): HomeText {
  switch (thing) {
    case 'timer':
      return { title: ['Lock In'], sub: 'You are in the middle of something.', button: 'Go back in' };
    case 'card':
      return { title: ['New', 'card'], sub: `Your score held. The printer has been told. You are on ${STOCKS[x.stock].name} now.`, button: 'See it' };
    case 'rest':
      return { title: ['Rest day'], sub: 'Even the city sleeps. Nothing you skip today costs you anything.', button: null };
    case 'routine':
      if (x.left < x.plan) return { title: ['The', 'Routine'], sub: `${cap(word(x.left))} left. You stopped halfway, which is worse than it sounds.`, button: 'Finish it' };
      if (x.hour >= 12) return { title: ['The', 'Routine'], sub: 'This was for the morning. It will still have you.', button: 'Begin' };
      return { title: ['The', 'Routine'], sub: `${cap(word(x.plan))} items, under a minute. Nobody is watching. Do it properly.`, button: 'Begin' };
    case 'lockin':
      return { title: ['Lock In'], sub: x.target ? `First on your list: ${x.target}. One thing, no phone.` : 'Twenty-five minutes. One thing. The phone will survive.', button: 'Choose a length' };
    case 'debrief':
      return { title: ['Debrief'], sub: 'One honest line. Three targets for tomorrow. Then sleep.', button: 'Begin' };
    case 'idle':
      return { title: ['Nothing', 'is due'], sub: 'The Debrief opens at eight. Go outside. Look normal.', button: 'Lock in again' };
    case 'night':
      return { title: ['Good', 'night'], sub: x.tomorrow.length ? `Filed. Tomorrow starts with: ${x.tomorrow[0]}.` : 'Filed. Tomorrow already knows what it is doing.', button: null };
  }
}

/** After the Routine. */
export function routineVerdict(done: number, total: number): { title: string; sub: string } {
  if (done === total) return { title: 'Impeccable.', sub: 'Do it again tomorrow. That is the whole trick.' };
  if (done === 0) return { title: 'Nothing.', sub: 'An unusual approach. You can still change your answers in the Debrief.' };
  return { title: `${cap(word(done))} of ${word(total)}.`, sub: total - done === 1 ? 'The other one is on the record.' : 'The rest are on the record.' };
}

export function focusVerdict(done: number, early: boolean): { title: string; sub: string } {
  if (early) return { title: 'Logged.', sub: `You left after ${longTime(done)}. The minutes count. So does the leaving.` };
  if (done >= 90) return { title: 'Remarkable.', sub: `${cap(longTime(done))}. The city kept going without you.` };
  return { title: 'Done.', sub: `${cap(longTime(done))}. Nobody clapped. It still counts.` };
}

export function reviewLine(points: number): string {
  if (points >= 80) return 'Hard to argue with.';
  if (points >= 50) return 'Respectable. Not memorable.';
  if (points > 0) return 'Something happened. Not much.';
  return 'A blank page. Tomorrow has one too.';
}

/** Two cards on a table. */
export function compareLine(mine: number, theirs: number, name: string): string {
  const above = [`${name}’s card is nicer than yours. It is the paper.`, 'You put yours away first.', 'Look at it for a while. Then go and do the Routine.'];
  const below = ['Yours is nicer. There is no need to mention it.', `Yours is heavier. ${name} noticed.`, `${name} asked where you got yours.`, `${name} is working on it.`, 'Everyone starts on this one. You did.'];
  if (theirs > mine) return above[Math.min(theirs - mine, above.length) - 1];
  if (theirs < mine) return below[Math.min(mine - theirs, below.length) - 1];
  return 'Same paper. The score will have to settle it.';
}
