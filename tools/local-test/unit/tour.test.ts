// The app tour: which cards each plan sees, and that it never advertises routine editing.
import { TOUR_STEPS, tourStepsFor } from '../../../src/lib/tour';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

const all = tourStepsFor(() => true);
ok('everything unlocked → 7 cards', all.length === 7, all.map((s) => s.id));
ok('one card per tab, in tab order', all.filter((s) => typeof s.target === 'number').map((s) => s.target).join() === '0,1,2,3,4');
const free = tourStepsFor((f) => !['ranks', 'community', 'quests'].includes(f));
ok('Free skips Ranks, Community and the coach button', free.map((s) => s.id).join() === 'track,plan,you,sunday', free.map((s) => s.id));
ok('last card is Sunday', all.at(-1)!.id === 'sunday');
const text = TOUR_STEPS.flatMap((s) => [s.title, ...s.lines]).join(' ');
ok('routine editing not advertised', !/edit (your )?(workout|routine)|swap (an )?exercise/i.test(text));
ok('no looks scores mentioned', !/score|rating/i.test(text));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
