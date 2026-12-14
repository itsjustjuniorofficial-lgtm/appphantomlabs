import { buildPlan } from '../../../src/lib/plan/index';
const people: Record<string, any> = {
  veganKneesHome: { workouts: 'Never', trainingSpot: 'At home', equipment: ['Nothing'], fitnessGoal: 'Lose fat', trainingDays: '5', sessionTime: '30–45 min', injuries: ['Knees'], eating: 'I skip meals', usualFood: 'skip breakfast, chips and soda after school, pasta', dietStyle: ['Vegan'], avoidFoods: 'peanuts', cooking: 'I cook for myself', budget: 'Under $40', water: 'Barely any', weight: 'Skip', bedtime: '12–1am', wakeTime: '6–7am' },
  halalGym: { workouts: '3–4x a week', currentRoutine: 'bench, curls and treadmill', experience: '6 months – 2 years', trainingSpot: 'Gym', fitnessGoal: 'Build muscle', trainingDays: '4', sessionTime: '60 min', injuries: ['None'], eating: 'Pretty balanced', usualFood: 'eggs, school lunch, rice and chicken', dietStyle: ['Halal'], avoidFoods: 'None', cooking: 'My family cooks', water: '4–7 glasses', weight: '150–180 lb', bedtime: '11pm–12am', wakeTime: '6–7am' },
  athleteFishAllergy: { workouts: '5+ a week', currentRoutine: 'basketball practice', experience: '2+ years', trainingSpot: 'Both', fitnessGoal: 'Get more athletic', trainingDays: '3', sessionTime: '90 min', injuries: ['Lower back', 'sprained ankle last year'], eating: 'Lots of fast food', usualFood: 'mcdonalds, energy drinks, candy', dietStyle: ['I eat everything'], avoidFoods: 'shellfish allergy, mushrooms', cooking: 'I mostly buy food', budget: '$40–80', water: '1–3 glasses', weight: '75 kg', bedtime: 'After 1am', wakeTime: 'Before 6am' },
};
for (const [who, a] of Object.entries(people)) {
  const p = buildPlan({ ...a, completedAt: '' }, who === 'halalGym' ? 17 : 22);
  console.log(`\n===== ${who} =====`);
  console.log('basedOn:', p.basedOn?.join(' | '));
  for (const d of p.workout) console.log(`${d.day} ${d.focus}\n   - ${d.exercises.join('\n   - ')}`);
  console.log('NOTES:\n - ' + p.workoutNotes?.join('\n - '));
  console.log('DIET:', p.diet.headline, '| protein:', p.diet.proteinTarget);
  console.log('RULES:\n - ' + p.diet.rules.join('\n - '));
  for (const d of p.diet.days ?? []) console.log(d.name + ':\n   ' + d.meals.map((m) => `${m.meal}: ${m.idea}`).join('\n   '));
  console.log('MACROS:', p.diet.macros ? `${p.diet.macros.calories} cal, ${p.diet.macros.protein} P, ${p.diet.macros.carbs} C, ${p.diet.macros.fat} F` : 'none (no weight)');
  console.log('FOODS:', p.diet.foods?.map((g) => `${g.group}: ${g.items.map((i) => i.name).join(', ')}`).join(' || '));
  console.log('SWAPS:', p.diet.swaps?.map((s) => `${s.instead} -> ${s.try}`).join(' || '));
  console.log('SLEEP:', p.sleep?.bedtime, p.sleep?.tips.slice(0, 2).join(' '));
}
