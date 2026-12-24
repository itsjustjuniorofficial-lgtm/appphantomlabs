// The Track "Getting started" card.
import { CHECKLIST, checklistFor } from '../../../src/lib/checklist';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

const none = { habits: 0, checkOffs: 0, dietDone: false, workouts: 0, friends: 0, posted: false, askedCoach: false };
const all = checklistFor(() => true, none);
ok('everything unlocked → 7 steps, 0 done', all.total === 7 && all.done === 0 && !all.finished);
const free = checklistFor((f) => !['ranks', 'community', 'quests', 'diet'].includes(f), { ...none, habits: 2, checkOffs: 1, workouts: 1 });
ok('Free: 3 steps, all done → finished', free.total === 3 && free.finished, free);
const some = checklistFor(() => true, { ...none, habits: 1, friends: 1, askedCoach: true });
ok('counts what is done', some.done === 3 && some.steps.find((s) => s.id === 'friend')!.done);
const text = CHECKLIST.map((s) => s.title).join(' ');
ok('routine editing not advertised', !/edit|swap|routine/i.test(text));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
