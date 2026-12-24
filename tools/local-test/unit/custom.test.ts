// Workouts people make themselves, and the suggestions they can start from.
import { musclesForDay, MUSCLES } from '../../../src/lib/muscles';
import { cleanExerciseName } from '../../../src/lib/plan/workout';
import { cardioItem, emptyWeek, findExercises, makeDay, MAX_EXERCISES, MORE_EXERCISES, newItem, suggestedWeek, toItem, toLine, weekIsEmpty } from '../../../src/lib/plan/custom';
import { musclesForExercise } from '../../../src/lib/muscles';
import { PHANTOM_SPLIT } from '../../../src/lib/plan/splits';
import { MUSCLE_GROUPS } from '../../../src/lib/plan/workout';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };
const a: any = { fitnessGoal: 'Build muscle', experience: '6 months – 2 years', trainingSpot: 'Gym', trainingDays: '4', injuries: ['None'] };
const home: any = { ...a, trainingSpot: 'At home', equipment: ['Dumbbells'] };

// Opening and saving without changes keeps every line as it was.
const lines = [...suggestedWeek(a), ...suggestedWeek(home), ...PHANTOM_SPLIT.days].flatMap((d) => d.exercises);
const changed = lines.filter((l) => toLine(toItem(l)) !== l);
ok(`${lines.length} lines survive the workout maker`, changed.length === 0, changed);

const bench = newItem('Barbell bench press', 0, a);
ok('a new exercise gets sets and reps', bench.kind === 'lift' && /^\d/.test(bench.sets) && /\d/.test(bench.reps), bench);
const day = makeDay('Mon', '  Push   day ', [bench, cardioItem('Swimming')]);
ok('saved day: name, warm-up, lines', day.focus === 'Push day' && !!day.warmup && day.exercises[1] === 'Cardio: Swimming · 20 min', day);
ok('no name → named after the day', makeDay('Tue', ' ', [bench]).focus === 'Tuesday workout');
const run = makeDay('Tue', '', [cardioItem('Running')]);
ok('cardio-only days don’t say to lift first, and get the lifting warm-up once there are lifts', !/light sets/.test(run.warmup!) && /light sets/.test(makeDay('Tue', '', [bench], run).warmup!));
ok('no exercises → rest day', makeDay('Tue', 'Push', []).focus === 'Rest' && !makeDay('Tue', 'Push', []).warmup);
ok('typed separators can’t break a line', toLine({ kind: 'lift', name: 'Curl', sets: '3·', reps: '10 · each\n' }) === 'Curl · 3 × 10 each');
ok('sets only, or reps only', toLine({ kind: 'lift', name: 'Curl', sets: '3', reps: '' }) === 'Curl · 3 sets' && toLine({ kind: 'lift', name: 'Curl', sets: '', reps: '' }) === 'Curl');
ok('empty week', weekIsEmpty(emptyWeek()) && !weekIsEmpty([day]));

// Every workout someone can save has 1 to 14 muscles, which is what the server takes.
const fine = (d: any) => { const m = musclesForDay(d).primary; return m.length >= 1 && m.length <= MUSCLES.length; };
ok('typed, cardio-only and full days all count', [makeDay('Mon', 'x', [toItem('Dragon flags of doom')]), makeDay('Mon', 'Cardio', [cardioItem('Running')]), makeDay('Mon', 'Everything', MUSCLE_GROUPS.flatMap((g) => findExercises('', g, a).slice(0, 2)).slice(0, MAX_EXERCISES).map((n, i) => newItem(n, i, a)))].every(fine));
ok('running is legs, swimming is lats', musclesForDay(makeDay('Mon', '', [cardioItem('Running')])).primary.includes('quads') && musclesForDay(makeDay('Mon', '', [cardioItem('Swimming')])).primary.includes('lats'));

// Picking exercises.
const missing = Object.values(MORE_EXERCISES).flat().filter((n) => !musclesForExercise(n).primary.length);
ok('every listed exercise trains a muscle', missing.length === 0, missing);
const wrong = (['Chest', 'Back', 'Shoulders', 'Abs', 'Calves'] as const).flatMap((g) => MORE_EXERCISES[g].filter((n) => !musclesForExercise(n).primary.some((m) => ({ Chest: ['chest'], Back: ['upperBack', 'lats'], Shoulders: ['shoulders', 'upperBack'], Abs: ['abs', 'obliques'], Calves: ['calves'] })[g].includes(m))));
ok('…the right one', wrong.length === 0, wrong);
ok('at home: dumbbell moves come first', /dumbbell|push-up/i.test(findExercises('', 'Chest', home)[0]), findExercises('', 'Chest', home));
ok('search finds across groups', findExercises('curl', 'Chest', a).includes('Hammer curl') && findExercises('leg press', null, a).some((n) => /^Leg press/.test(n)));
ok('nothing twice', new Set(findExercises('', 'Back', a).map((x) => x.toLowerCase())).size === findExercises('', 'Back', a).length && !findExercises('hammer', null, a, ['Hammer curl']).length);
ok('typed names are cleaned up', cleanExerciseName('  hack squat · 3x5 ') === 'Hack squat 3x5' && cleanExerciseName('ok') === null && cleanExerciseName('!!!!') === null);

console.log(bad ? `${bad} failed` : 'ALL PASSED');
if (bad) process.exit(1);
