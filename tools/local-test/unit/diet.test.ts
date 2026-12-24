// Diet and fitness round: exact body stats, macros, the food list, cardio, pool and sauna.
// All people here are made up.
import { buildPlan } from '../../../src/lib/plan/index';
import { parseWeightLb, parseHeightIn, parseBodyFat, buildMacros, checkWeight, checkHeight, checkBodyFat } from '../../../src/lib/plan/macros';
import { liftsInRoutine, editableExercises } from '../../../src/lib/plan/workout';
import { musclesForDay } from '../../../src/lib/muscles';
import { activeQuestions, answerRows, mergeAnswers, partIsNew } from '../../../src/lib/coach';
import { rebuildPlan } from '../../../src/lib/plan';
import { isTraining, suggestedWeek, weekIsEmpty } from '../../../src/lib/plan/custom';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

// ── Parsing what people type ──
ok('weight 165', parseWeightLb('165') === 165);
ok('weight 165 lb', parseWeightLb('165 lb') === 165);
ok('weight 172.5 lbs', parseWeightLb('172.5 lbs') === 172.5);
ok('weight 75 kg', Math.abs(parseWeightLb('75 kg')! - 165.3) < 0.2, parseWeightLb('75 kg'));
ok('weight old range', parseWeightLb('150–180 lb') === 165);
ok('weight old under', parseWeightLb('Under 120 lb') === 110);
ok('weight skip', parseWeightLb('Rather not say') === null && parseWeightLb('Skip') === null);
ok('weight nonsense', parseWeightLb('abc') === null && parseWeightLb('20') === null && parseWeightLb('2000') === null);
ok("height 5'10", parseHeightIn("5'10") === 70, parseHeightIn("5'10"));
ok('height 5’10 (curly)', parseHeightIn('5’10') === 70, parseHeightIn('5’10'));
ok('height 5 ft 10 in', parseHeightIn('5 ft 10 in') === 70);
ok("height 5' 10\"", parseHeightIn("5' 10\"") === 70);
ok('height 178 cm', Math.abs(parseHeightIn('178 cm')! - 70.1) < 0.1);
ok('height 1.78 m', Math.abs(parseHeightIn('1.78 m')! - 70.1) < 0.1);
ok('height 70 in', parseHeightIn('70 in') === 70);
ok('height 6', parseHeightIn('6') === 72);
ok('height nonsense', parseHeightIn('12 ft') === null && parseHeightIn('Rather not say') === null);
ok('bf 15%', parseBodyFat('15%') === 15 && parseBodyFat('about 12.5 %') === 12.5);
ok('bf skip/nonsense', parseBodyFat('Not sure') === null && parseBodyFat('80') === null);
ok('check messages', !!checkWeight('a lot') && checkWeight('165') === null && checkWeight('Rather not say') === null && !!checkHeight('tall') && !!checkBodyFat('99'));

// ── Macros ──
const base = { workouts: '5+ a week', experience: '2+ years', trainingSpot: 'Gym', trainingDays: '6', sessionTime: '60 min', injuries: ['None'], completedAt: '' } as any;
const leanBulk = { ...base, fitnessGoal: 'Build muscle & stay lean', weight: '182', height: "5'11", bodyFat: '13%', cardio: ['StairMaster', 'Running', 'Swimming'], gymExtras: ['Pool', 'Sauna', 'StairMaster'] };
const m = buildMacros(leanBulk, 17)!;
console.log('lean bulk 182 lb, 6 days + cardio:', m.calories, 'cal', m.protein, 'P', m.carbs, 'C', m.fat, 'F');
ok('protein about 1.05 g/lb', m.protein === 190, m.protein);
ok('fat is at least 25% of calories', m.fat * 9 >= m.calories * 0.24, m);
ok('macros add up to calories', Math.abs(m.protein * 4 + m.carbs * 4 + m.fat * 9 - m.calories) <= 25, m);
ok('lots of carbs for 6 days + cardio', m.carbs > 380 && m.calories > 3100 && m.calories < 3600, m);
ok('why never says the weight', !Object.values(m.why).join(' ').includes('182'), m.why);

const teenCut = buildMacros({ ...leanBulk, fitnessGoal: 'Get lean & vascular' }, 16)!;
const teenSame = buildMacros({ ...leanBulk, fitnessGoal: 'Just be healthier' }, 16)!;
ok('teen lean & vascular: no calorie cut', teenCut.calories === teenSame.calories, [teenCut.calories, teenSame.calories]);
ok('teen why says no cut', /still growing/.test(teenCut.why.calories));
const adultCut = buildMacros({ ...leanBulk, fitnessGoal: 'Get lean & vascular' }, 24)!;
ok('adult lean & vascular: a deficit', adultCut.calories < teenSame.calories, adultCut.calories);
ok('adult cut: higher protein', adultCut.protein >= m.protein, adultCut.protein);
const small = buildMacros({ ...base, trainingDays: '2', fitnessGoal: 'Lose fat', weight: '105', cardio: ['I don’t like cardio'] }, 14)!;
ok('teen floor: at least 2000 cal', small.calories >= 2000, small.calories);
const big = buildMacros({ ...base, trainingDays: '3', fitnessGoal: 'Lose fat', weight: '300', height: "5'8" }, 30)!;
ok('high BMI: protein from a reference weight', big.protein < 300 && big.protein > 170 && /height/.test(big.why.protein), big);
ok('no weight: no macros', buildMacros({ ...base, weight: 'Rather not say' }, 17) === null);

// ── The diet plan ──
const p = buildPlan(leanBulk, 17);
ok('plan has macros', p.diet.macros?.protein === 190);
ok('protein target text', /^190 g a day/.test(p.diet.proteinTarget ?? ''), p.diet.proteinTarget);
ok('no shopping list', !p.diet.shoppingList);
const groups = (p.diet.foods ?? []).map((g) => g.group);
ok('food groups', ['Protein', 'Carbs', 'Healthy fats', 'Fruit', 'Veggies'].every((g) => groups.includes(g)), groups);
const proteins = p.diet.foods!.find((g) => g.group === 'Protein')!.items.map((i) => i.name);
ok('ground beef 90/10 and 80/20, thighs, breast, steaks', ['90/10 ground beef', '80/20 ground beef', 'Chicken thighs (skinless)', 'Chicken breast (skinless)', 'Sirloin steak', 'Ribeye steak'].every((n) => proteins.includes(n)), proteins);
const fruit = p.diet.foods!.find((g) => g.group === 'Fruit')!.items.map((i) => i.name);
ok('fruit list', ['Mango', 'Blueberries', 'Banana', 'Orange', 'Kiwi'].every((n) => fruit.includes(n)), fruit);
ok('kiwi sleep tip', p.sleep!.tips.some((t) => /kiwi/i.test(t)));
ok('lean notes: no water cutting', (p.diet.leanNotes ?? []).some((n) => /Never cut water/.test(n)));
for (const d of p.diet.days ?? []) {
  const total = d.meals.reduce((n, x) => n + (x.protein ?? 0), 0);
  const added = (d.topUp ?? []).reduce((n, t) => n + Number(t.match(/\+(\d+) g/)![1]), 0);
  ok(`${d.name}: meals + top-ups reach the target`, total + added >= 190 - 10 || (d.topUp ?? []).length === 4, [total, added, d.topUp]);
}

const vegan = buildPlan({ ...leanBulk, dietStyle: ['Vegan'], avoidFoods: 'kiwi' }, 17);
const vNames = vegan.diet.foods!.flatMap((g) => g.items.map((i) => i.name)).join(' | ');
ok('vegan: no meat, eggs, dairy or fish', !/beef|chicken|steak|Eggs|yogurt|Whey|Salmon|Tuna|Cottage/i.test(vNames), vNames);
ok('vegan: has tofu and lentils', /tofu/i.test(vNames) && /Lentils/.test(vNames));
ok('kiwi allergy: no kiwi anywhere', !/Kiwi/.test(vNames) && !vegan.sleep!.tips.some((t) => /kiwi/i.test(t)));
ok('vegan top-ups are plant-based', (vegan.diet.days ?? []).flatMap((d) => d.topUp ?? []).every((t) => !/chicken|beef|yogurt|egg|tuna|cottage/i.test(t)));

const noWeight = buildPlan({ ...leanBulk, weight: 'Rather not say' }, 17);
ok('no weight: per-meal protein guide', !noWeight.diet.macros && /at every meal/.test(noWeight.diet.proteinTarget ?? ''));

// ── Workouts: cardio, pool, sauna ──
const all = p.workout.flatMap((d) => d.exercises);
console.log(p.workout.map((d) => `${d.day} ${d.focus}: ${d.exercises.filter((l) => /^(Cardio|Sauna)/.test(l)).join(' / ')}`).join('\n'));
ok('StairMaster in the week', all.some((l) => /^Cardio: StairMaster/.test(l)));
ok('running in the week', all.some((l) => /^Cardio: easy run/.test(l)));
ok('swimming in the week', all.some((l) => /^Cardio: swim/.test(l)));
ok('3 sauna sessions', all.filter((l) => /^Sauna:/.test(l)).length === 3);
ok('3 cardio sessions for lean bulk', all.filter((l) => /^Cardio:/.test(l)).length === 3);
ok('cardio is not a lift', !liftsInRoutine(p.workout).some((n) => /cardio|sauna|stair/i.test(n)));
ok('cardio is not editable', p.workout.every((d) => !editableExercises(d).some((n) => /^Cardio|^Sauna/.test(n))));
ok('why notes', (p.workoutNotes ?? []).some((n) => /^Why cardio/.test(n)) && (p.workoutNotes ?? []).some((n) => /^Why the sauna/.test(n)) && (p.workoutNotes ?? []).some((n) => /^Why lift heavy/.test(n)));
ok('basedOn shows goal and cardio', (p.basedOn ?? []).includes('Build muscle & stay lean') && (p.basedOn ?? []).includes('Your cardio'), p.basedOn);
ok('a day with cardio still logs its muscles', p.workout.filter((d) => d.warmup).every((d) => musclesForDay(d).primary.length > 0));

const shred = buildPlan({ ...base, trainingDays: '4', fitnessGoal: 'Get lean & vascular', weight: '170', cardio: ['StairMaster'], injuries: ['Knees'] }, 22);
const sAll = shred.workout.flatMap((d) => d.exercises);
ok('shred: 4 cardio sessions', sAll.filter((l) => /^Cardio:/.test(l)).length === 4, sAll.filter((l) => /^Cardio:/.test(l)));
ok('shred: lifts heavy (6–10 reps)', sAll.some((l) => /4 × 6–10|3 × 6–10/.test(l)));
ok('shred: some intervals', sAll.some((l) => /intervals/.test(l)));
const hater = buildPlan({ ...base, trainingDays: '3', fitnessGoal: 'Build muscle', cardio: ['I don’t like cardio'] }, 17);
ok('no cardio for someone who hates it', !hater.workout.some((d) => d.exercises.some((l) => /^Cardio:/.test(l))));
ok('…but they get the steps note', (hater.workoutNotes ?? []).some((n) => /8,000–10,000 steps/.test(n)));
const runnerKnees = buildPlan({ ...base, trainingDays: '3', fitnessGoal: 'Lose fat', cardio: ['Running'], injuries: ['Knees'] }, 25);
ok('bad knees: running becomes biking', !runnerKnees.workout.some((d) => d.exercises.some((l) => /easy run/.test(l))));

// ── Check-in questions ──
const qs = (a: any, part?: any) => activeQuestions(a, part).map((q) => q.key);
ok('first check-in: 6 questions, 7 with equipment', qs({}).length === 6 && qs({ trainingSpot: 'Gym' }).length === 6 && qs({ trainingSpot: 'At home' }).length === 7, qs({}));
ok('no body numbers in the first check-in', !['weight', 'height', 'bodyFat'].some((k) => qs({}).includes(k)));
ok('injuries and allergies are always asked', qs({}).includes('injuries') && activeQuestions({}).some((q) => q.key === 'dietStyle' && /allergic/.test(q.prompt('x', {}))));
ok('weight is typed, with a skip button', (() => { const q = activeQuestions({}, 'diet').find((x) => x.key === 'weight')!; return !!q.freeText && !!q.check && q.options!.includes('Rather not say'); })());
ok('height + body fat only after a weight', !qs({ weight: 'Rather not say' }, 'diet').includes('height') && qs({ weight: '165' }, 'diet').includes('height') && qs({ weight: '165' }, 'diet').includes('bodyFat'));
ok('gym extras only for gym', qs({ trainingSpot: 'Gym' }, 'gym').includes('gymExtras') && !qs({ trainingSpot: 'At home' }, 'gym').includes('gymExtras'));

// ── Only the short answers ──
const short: any = { fitnessGoal: 'Build muscle', experience: '6 months – 2 years', trainingSpot: 'Gym', trainingDays: '4', injuries: ['None'], dietStyle: ['No nuts or peanuts', 'No fish or shellfish'] };
const quick = buildPlan(short, 16);
ok('a full week from the short check-in', quick.workout.filter((d) => d.warmup).length === 4 && quick.workout.every((d) => d.exercises.length > 0));
ok('allergies off the food list and meals', !/almond|peanut|cashew|walnut|salmon|tuna|shrimp/i.test(JSON.stringify([quick.diet.foods, quick.diet.days])), JSON.stringify(quick.diet.days));
ok('no numbers, and no made-up wake time', !quick.diet.macros && !!quick.diet.proteinTarget && quick.sleep!.wake === undefined && !quick.sleep!.tips.some((t) => /falling asleep around/.test(t)), quick.sleep);
const fresh = buildPlan({ ...short, experience: 'Just starting', trainingDays: '6' }, 25);
ok('just starting: 3 days, full body, told why', fresh.workout.filter((d) => d.warmup).length === 3 && /Full body/.test(fresh.workout[0].focus) && fresh.workoutNotes!.some((n) => /Start with 3/.test(n)), fresh.workout[0].focus);

// ── Redoing one part keeps the rest ──
const before: any = { ...short, workouts: '3–4x a week', trainingSpot: 'At home', equipment: ['Dumbbells'], weight: '165', height: "5'10", bigGoal: 'Bench 225', skinType: 'Oily' };
const redo = mergeAnswers(before, { experience: 'Just starting', trainingSpot: 'Gym' });
ok('redo keeps weight, looks and old answers', redo.weight === '165' && redo.skinType === 'Oily' && redo.bigGoal === 'Bench 225');
ok('redo drops equipment at a gym and the old "how often"', redo.equipment === undefined && redo.workouts === undefined);
ok('taking your weight back drops your height', mergeAnswers(before, { weight: 'Rather not say' }).height === undefined);
ok('old answers still show on the profile', answerRows(before).some((r) => r.label === '90-day goal' && r.value === 'Bench 225') && !answerRows({ scent: '', cooking: '' } as any).length);
const mine: any = { ...quick, workout: quick.workout.map((d, i) => (i ? d : { ...d, focus: 'My day' })), routine: { id: 'phantom', name: 'The Phantom split', previous: { workout: [] } } };
const kept = rebuildPlan({ ...short, weight: '165' }, 16, mine);
ok('a check-in never touches their week', kept.workout[0].focus === 'My day' && kept.routine?.id === 'phantom' && !!kept.diet.macros);
const newbie = rebuildPlan(short, 16, null);
ok('new people start with an empty week', weekIsEmpty(newbie.workout) && newbie.workout.length === 7 && !!newbie.diet && suggestedWeek(short).filter(isTraining).length > 0);
ok('part names', partIsNew(short, 'gym') && !partIsNew({ ...short, cardio: ['Running'] }, 'gym') && partIsNew(null, 'diet'));

console.log(bad ? `${bad} failed` : 'ALL PASSED');
