// The Gym page charts and the Track "Getting started" card.
import { chartableLifts, liftPoints, niceMax, perWeek } from '../../../src/lib/charts';
import { CHECKLIST, checklistFor } from '../../../src/lib/checklist';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

// Wednesday Dec 16 2026; weeks start Monday.
const today = new Date(2026, 11, 16);
const w = perWeek(['2026-12-14', '2026-12-16', '2026-12-16', '2026-12-13', '2026-12-07', '2026-10-01'], 8, today);
ok('8 weeks', w.length === 8);
ok('newest week starts Monday Dec 14', w[7].start === '2026-12-14' && w[7].label === 'Dec 14', w[7]);
ok('oldest week starts Oct 26', w[0].start === '2026-10-26', w[0]);
ok('this week counts 3 (repeats count)', w[7].count === 3, w);
ok('Sunday Dec 13 is last week', w[6].count === 2, w[6]);
ok('too-old days dropped', w.reduce((n, x) => n + x.count, 0) === 5);

const recs = [
  { id: '1', lift: 'Bench press', weight: 95, reps: 8, day: '2026-12-01' },
  { id: '2', lift: 'Bench press', weight: 100, reps: 6, day: '2026-12-01' },
  { id: '3', lift: 'bench press', weight: 105, reps: 5, day: '2026-12-08' },
  { id: '4', lift: 'Squat', weight: 135, reps: 5, day: '2026-12-08' },
];
const pts = liftPoints(recs, 'Bench press');
ok('one point per day, best set', pts.length === 2 && pts[0].weight === 100 && pts[1].weight === 105, pts);
ok('labels', pts[0].label === 'Dec 1');
ok('only lifts with 2+ days get a line', chartableLifts(recs, ['Bench press', 'Squat', 'Deadlift']).join() === 'Bench press');
ok('niceMax', niceMax(0) === 1 && niceMax(3) === 5 && niceMax(7) === 10 && niceMax(12) === 20 && niceMax(1) === 1, [niceMax(3), niceMax(7), niceMax(12)]);

const none = { habits: 0, checkOffs: 0, workouts: 0, friends: 0, posted: false, askedCoach: false };
const all = checklistFor(() => true, none);
ok('everything unlocked → 6 steps, 0 done', all.total === 6 && all.done === 0 && !all.finished);
const free = checklistFor((f) => !['ranks', 'community', 'quests'].includes(f), { ...none, habits: 2, checkOffs: 1, workouts: 1 });
ok('Free: 3 steps, all done → finished', free.total === 3 && free.finished, free);
const some = checklistFor(() => true, { ...none, habits: 1, friends: 1, askedCoach: true });
ok('counts what is done', some.done === 3 && some.steps.find((s) => s.id === 'friend')!.done);
const text = CHECKLIST.map((s) => s.title).join(' ');
ok('routine editing not advertised', !/edit|swap|routine/i.test(text));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
