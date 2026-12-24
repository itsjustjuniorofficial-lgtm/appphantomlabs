import { buildPlan } from '../../../src/lib/plan/index';
import { asSplit } from '../../../src/lib/plan/custom';
import { applySplit, leaveSplit, liftingDays, PHANTOM_SPLIT } from '../../../src/lib/plan/splits';
import { editableExercises, injuriesIn, isExtra, liftsInRoutine, swapChoices } from '../../../src/lib/plan/workout';
import { musclesForDay, musclesForExercise } from '../../../src/lib/muscles';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

const s = PHANTOM_SPLIT;
ok('7 days Mon..Sun', s.days.map((d) => d.day).join() === 'Mon,Tue,Wed,Thu,Fri,Sat,Sun');
ok('4 lifting days (Mon, Tue, Thu, Sat)', liftingDays(s) === 4 && s.days.filter((d) => d.warmup).map((d) => d.day).join() === 'Mon,Tue,Thu,Sat');
ok('Sunday is rest', s.days[6].focus === 'Rest' && !s.days[6].warmup);

// Every exercise on a lifting day works a muscle we can name (muscle ranks).
const unmapped = s.days.filter((d) => d.warmup).flatMap((d) => d.exercises.filter((l) => !isExtra(l) && musclesForExercise(l).primary.length === 0));
ok('every lift maps to muscles', unmapped.length === 0, unmapped);
const m = (name: string) => musclesForExercise(name).primary.join(',');
ok('incline press → chest', m('Incline dumbbell press') === 'chest', m('Incline dumbbell press'));
ok('incline curl → biceps', m('Incline dumbbell curl') === 'biceps');
ok('overhead press → shoulders', m('Barbell overhead press') === 'shoulders');
ok('close-grip row → back', m('Seated cable row (close grip)').includes('upperBack'));
ok('leg raises → abs', m('Leg raises (hanging from a bar, or seated)') === 'abs');
ok('handstand → shoulders', m('Handstand holds (against a wall)') === 'shoulders');
ok('hamstring curl → hamstrings', m('Hamstring curl') === 'hamstrings');
const mon = musclesForDay(s.days[0]).primary;
ok('Monday trains back, chest, shoulders, arms', ['lats', 'chest', 'shoulders', 'biceps', 'triceps'].every((x) => mon.includes(x as never)), mon);
const tue = musclesForDay(s.days[1]).primary;
ok('Tuesday trains legs + abs', ['quads', 'glutes', 'hamstrings', 'abs'].every((x) => tue.includes(x as never)), tue);

const lifts = liftsInRoutine(s.days);
console.log('split lifts:', lifts.join(' | '));
ok('tracker has the big lifts', ['Hex bar squat', 'Barbell bench press', 'Romanian deadlift', 'Barbell overhead press', 'Seated cable row', 'Lat pulldown'].every((l) => lifts.includes(l)), lifts);
ok('tracker skips bodyweight, abs, cardio', !lifts.some((l) => /pull-up|push-up|dips|crunch|leg raise|jump|handstand|sprint|stair|swim|run|sauna/i.test(l)), lifts);
ok('curls are biceps, not chest (swaps)', swapChoices('Incline dumbbell curl', { trainingSpot: 'Gym' } as any, s.days[0], s.days).some((x) => /curl/i.test(x)));
ok('cardio + sauna are extras', s.days[2].exercises.every(isExtra) && s.days[4].exercises.every(isExtra));
ok('sauna capped at 15 min', s.days.flatMap((d) => d.exercises).filter((l) => /^sauna/i.test(l)).every((l) => /10–15 min/.test(l)));
ok('Saturday sprints ride along', isExtra(s.days[5].exercises[5]) && editableExercises(s.days[5]).length === 5);

// Switching and switching back.
const answers = { workouts: '3–4x a week', experience: '6 months – 2 years', trainingSpot: 'Gym', fitnessGoal: 'Build muscle', trainingDays: '3', sessionTime: '60 min', injuries: ['Knees'], completedAt: '' } as any;
const plan = buildPlan(answers, 16);
const on = applySplit(plan, s);
ok('switch: week is the split', JSON.stringify(on.workout) === JSON.stringify(s.days) && on.workoutNotes![0] === s.notes[0]);
ok('switch: a copy, not the shared template', on.workout !== s.days && on.workout[0] !== s.days[0]);
ok('switch: old week kept', on.routine?.id === 'phantom' && on.routine.previous.workout === plan.workout && on.routine.previous.workoutNotes === plan.workoutNotes);
ok('switch: diet untouched', on.diet === plan.diet);
const twice = applySplit(on, asSplit(plan.workout));
ok('untouched split → another week: the original old week is kept', twice.routine?.previous.workout === plan.workout && twice.routine?.id === 'suggested');
const edited = { ...on, workout: on.workout.map((d, i) => (i ? d : { ...d, focus: 'Mine' })) };
ok('edited split → another week: the edited one is kept', applySplit(edited, asSplit(plan.workout)).routine?.previous.workout === edited.workout);
const back = leaveSplit(on);
ok('switch back: old week + notes, no routine', back.workout === plan.workout && back.workoutNotes === plan.workoutNotes && !('routine' in back));
ok('leave when not on one: same plan', leaveSplit(plan) === plan);
ok('injuries read from the check-in', injuriesIn(answers).join() === 'knees' && injuriesIn({ injuries: ['None'] } as any).length === 0);

console.log(bad ? `${bad} failed` : 'ALL PASSED');
if (bad) process.exit(1);
