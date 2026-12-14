import { buildPlan } from '../../../src/lib/plan/index';
import { liftsInRoutine, swapChoices, addChoices, swapInDay, removeFromDay, addToDay, editableExercises, isWeighted, cleanExerciseName } from '../../../src/lib/plan/workout';
import { musclesForDay } from '../../../src/lib/muscles';
import { wantsRoutineEdit } from '../../../src/lib/coachTalk';
import { summarize, isNewPr, formatLift } from '../../../src/lib/lifts';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

const gym = { workouts: '3–4x a week', experience: '6 months – 2 years', trainingSpot: 'Gym', fitnessGoal: 'Build muscle', trainingDays: '4', sessionTime: '60 min', injuries: ['None'], completedAt: '' } as any;
const home = { workouts: 'Never', trainingSpot: 'At home', equipment: ['Nothing'], fitnessGoal: 'Lose fat', trainingDays: '3', sessionTime: '30–45 min', injuries: ['Knees'], completedAt: '' } as any;
const dbHome = { workouts: '1–2x a week', trainingSpot: 'At home', equipment: ['Dumbbells', 'Pull-up bar'], fitnessGoal: 'Get stronger', trainingDays: '3', sessionTime: '45 min', injuries: ['Shoulders'], completedAt: '' } as any;

const pg = buildPlan(gym, 17), ph = buildPlan(home, 15), pd = buildPlan(dbHome, 16);
const lg = liftsInRoutine(pg.workout), lh = liftsInRoutine(ph.workout), ld = liftsInRoutine(pd.workout);
console.log('gym lifts:', lg.join(' | '));
console.log('home lifts:', lh.join(' | '));
console.log('db lifts:', ld.join(' | '));
ok('gym has bench + squat', lg.includes('Barbell bench press') && lg.includes('Barbell back squat'), lg);
ok('gym squat first', lg[0] === 'Barbell back squat', lg[0]);
ok('gym: no push-ups/planks/crunch', !lg.some((l) => /push-up|plank|dead bug|pull-up|crunch/i.test(l)), lg);
ok('no-equipment home has no lifts', lh.length === 0, lh);
ok('dumbbell home only dumbbell lifts', ld.length > 0 && ld.every((l) => /dumbbell|goblet|curl|raise|row|press|split|lunge|fly|extension/i.test(l)), ld);
ok('leg press shortened', liftsInRoutine([{ day: 'Mon', focus: 'x', warmup: 'w', exercises: ['Leg press (pain-free depth) · 3 × 10'] }])[0] === 'Leg press');
ok('isWeighted custom', isWeighted('Hack squat') && isWeighted('Smith machine bench') && !isWeighted('Push-ups') && !isWeighted('Plank'));

const mon = pg.workout.find((d) => d.warmup)!;
const first = editableExercises(mon)[0];
const sw = swapChoices(first, gym, mon, pg.workout);
console.log('swaps for', first, '→', sw.join(' | '));
ok('swap options exist + exclude same day', sw.length > 0 && !sw.some((n) => editableExercises(mon).includes(n)));
const hurt = swapChoices('Barbell back squat', gym, { ...mon, exercises: [] }, pg.workout, 'hurts');
console.log('hurts squat →', hurt.join(' | '));
ok('hurts → joint-friendly first', hurt[0] === 'Leg press (pain-free depth)' || hurt[0] === 'Box squat to a chair (pain-free depth)', hurt);
const eq = swapChoices('Barbell bench press', gym, { ...mon, exercises: [] }, pg.workout, 'equipment');
console.log('equipment bench →', eq.join(' | '));
ok('equipment → no barbell', !eq.some((n) => /barbell|landmine/i.test(n)) && eq.length > 0, eq);
const kneeSquat = swapChoices('Bodyweight squat', home, { ...mon, exercises: [] }, ph.workout);
ok('knees: no squats that hurt knees', !kneeSquat.includes('Goblet squat') && kneeSquat.includes('Box squat to a chair (pain-free depth)'), kneeSquat);
ok('home: no gear options', !kneeSquat.some((n) => /leg press|goblet|barbell/i.test(n)), kneeSquat);
ok('unknown custom exercise → []', swapChoices('Zumba', gym, mon, pg.workout).length === 0);
ok('custom guessed pattern', swapChoices('Hack squat', gym, mon, pg.workout).length > 0);

const arms = addChoices('Arms', gym, mon);
console.log('add arms →', arms.join(' | '));
ok('arms mixes biceps and triceps', arms.some((n) => /curl/i.test(n)) && arms.some((n) => /tricep|extension|pushdown|dip/i.test(n)));

const swapped = swapInDay(mon, first, 'Leg press (pain-free depth)', gym);
ok('swap keeps count', swapped.exercises.length === mon.exercises.length);
ok('swap replaced', editableExercises(swapped)[0] === 'Leg press (pain-free depth)' && / · \d/.test(swapped.exercises[0]), swapped.exercises[0]);
const removed = removeFromDay(mon, first);
ok('remove', removed.exercises.length === mon.exercises.length - 1 && !editableExercises(removed).includes(first));
const fat = buildPlan({ ...gym, fitnessGoal: 'Lose fat' }, 17).workout.find((d) => d.warmup)!;
const added = addToDay(fat, 'Cable curl', gym);
const fin = added.exercises.findIndex((l) => /^Finisher/.test(l));
ok('add goes before finisher', fin === added.exercises.length - 1 && added.exercises[fin - 1].startsWith('Cable curl · '), added.exercises.slice(-2));
ok('original untouched', mon.exercises[0].startsWith(first));

ok('custom name clean', cleanExerciseName('  hack squat · 3x5 ') === 'Hack squat 3x5' && cleanExerciseName('ok') === null && cleanExerciseName('!!!!') === null);
ok('unknown-only day still has muscles', musclesForDay({ day: 'Mon', focus: 'Push: chest', warmup: 'w', exercises: ['Zumba · 3 × 10'] }).primary.length === 3);

for (const t of ['I want to change my work routine', 'can I change my workout routine', 'swap an exercise', 'I don\'t like my workouts', 'edit my routine', 'i want to switch up my exercises', 'my routine needs a change'])
  ok('intent: ' + t, wantsRoutineEdit(t));
for (const t of ['how do i eat more protein', 'my bench is stuck', 'i want to change my diet', 'what workout should i do for abs', 'Gym routine tips'])
  ok('no intent: ' + t, !wantsRoutineEdit(t));

const recs = [
  { id: '1', lift: 'Barbell bench press', weight: 95, reps: 8, day: '2026-12-01' },
  { id: '2', lift: 'Barbell bench press', weight: 115, reps: 5, day: '2026-12-05' },
  { id: '3', lift: 'Barbell bench press', weight: 115, reps: 6, day: '2026-12-08' },
  { id: '4', lift: 'Barbell bench press', weight: 105, reps: 10, day: '2026-12-10' },
  { id: '5', lift: 'Goblet squat', weight: 40, reps: 10, day: '2026-12-10' },
];
const s = summarize(recs, 'barbell bench press');
ok('start', s.start?.id === '1');
ok('pr tie → more reps', s.pr?.id === '3', s.pr);
ok('gained', s.gained === 20);
ok('new pr check', isNewPr(s, 120, 1) && isNewPr(s, 115, 7) && !isNewPr(s, 115, 6) && !isNewPr(s, 110, 12));
ok('empty', summarize(recs, 'Deadlift').pr === undefined && !isNewPr(summarize(recs, 'Deadlift'), 100, 5));
ok('format', formatLift({ weight: 92.5, reps: 5 }) === '92.5 lb × 5' && formatLift({ weight: 95, reps: 8 }) === '95 lb × 8');
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
