// The app tour: which cards each plan sees.
import { TOUR_STEPS, tourStepsFor } from '../../../src/lib/tour';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

const all = tourStepsFor(() => true);
ok('everything unlocked → 6 cards', all.length === 6, all.map((s) => s.id));
ok('one card per tab, in tab order', all.filter((s) => typeof s.target === 'number').map((s) => s.target).join() === '0,1,2,3,4');
const free = tourStepsFor((f) => !['ranks', 'community', 'quests'].includes(f));
ok('Free skips Ranks and Community', free.map((s) => s.id).join() === 'track,plan,you,sunday', free.map((s) => s.id));
ok('last card is Sunday', all.at(-1)!.id === 'sunday');
const text = TOUR_STEPS.flatMap((s) => [s.title, ...s.lines]).join(' ');
ok('no coach to ask', !/coach/i.test(text));
ok('no looks scores mentioned', !/score|rating/i.test(text));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
