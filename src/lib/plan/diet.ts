import type { Meal, Plan } from '../types';
import { firstNumber, list, mentions, str, type Answers } from './answers';

type Tag = 'meat' | 'beef' | 'pork' | 'fish' | 'egg' | 'dairy' | 'nuts' | 'peanut' | 'gluten' | 'soy' | 'cheap' | 'quick' | 'buy';
type Slot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
type Section = 'Protein' | 'Fruit & veg' | 'Grains & bread' | 'Dairy & eggs' | 'Pantry' | 'Frozen';

type MealDef = {
  slot: Slot;
  idea: string;
  protein: number;
  tags: Tag[];
  /** "Item|Section" pairs for the shopping list. */
  shop: string[];
};

const P = (item: string, section: Section) => `${item}|${section}`;

const MEALS: MealDef[] = [
  // Breakfast
  {
    slot: 'Breakfast',
    idea: 'Greek yogurt bowl: 1 cup plain Greek yogurt, 1 banana, a handful of granola, drizzle of honey',
    protein: 25,
    tags: ['dairy', 'gluten', 'quick'],
    shop: [P('Plain Greek yogurt (big tub)', 'Dairy & eggs'), P('Bananas', 'Fruit & veg'), P('Granola', 'Pantry'), P('Honey', 'Pantry')],
  },
  {
    slot: 'Breakfast',
    idea: '3 scrambled eggs on 2 slices of whole-wheat toast + an orange',
    protein: 25,
    tags: ['egg', 'gluten', 'cheap'],
    shop: [P('Eggs (18-pack)', 'Dairy & eggs'), P('Whole-wheat bread', 'Grains & bread'), P('Oranges', 'Fruit & veg')],
  },
  {
    slot: 'Breakfast',
    idea: 'Overnight oats (make the night before): ½ cup oats, 1 cup milk, ½ cup Greek yogurt, a handful of berries',
    protein: 25,
    tags: ['dairy', 'cheap', 'quick'],
    shop: [P('Rolled oats', 'Grains & bread'), P('Milk', 'Dairy & eggs'), P('Plain Greek yogurt (big tub)', 'Dairy & eggs'), P('Frozen berries', 'Frozen')],
  },
  {
    slot: 'Breakfast',
    idea: 'Breakfast burrito: 2 eggs, shredded cheese and salsa in a large tortilla',
    protein: 22,
    tags: ['egg', 'dairy', 'gluten', 'cheap'],
    shop: [P('Eggs (18-pack)', 'Dairy & eggs'), P('Shredded cheese', 'Dairy & eggs'), P('Large flour tortillas', 'Grains & bread'), P('Salsa', 'Pantry')],
  },
  {
    slot: 'Breakfast',
    idea: '2 slices whole-wheat toast with 2 tbsp peanut butter and a sliced banana + a glass of milk',
    protein: 22,
    tags: ['peanut', 'gluten', 'dairy', 'cheap', 'quick'],
    shop: [P('Peanut butter', 'Pantry'), P('Whole-wheat bread', 'Grains & bread'), P('Bananas', 'Fruit & veg'), P('Milk', 'Dairy & eggs')],
  },
  {
    slot: 'Breakfast',
    idea: 'Tofu scramble: ½ block firm tofu, spinach and peppers, salsa, with 2 corn tortillas',
    protein: 24,
    tags: ['soy', 'cheap'],
    shop: [P('Firm tofu', 'Protein'), P('Baby spinach', 'Fruit & veg'), P('Bell peppers', 'Fruit & veg'), P('Salsa', 'Pantry'), P('Corn tortillas', 'Grains & bread')],
  },
  {
    slot: 'Breakfast',
    idea: 'Protein oats: ½ cup oats cooked in soy milk, 1 scoop plant protein, berries and 1 tbsp chia seeds',
    protein: 30,
    tags: ['soy', 'quick'],
    shop: [P('Rolled oats', 'Grains & bread'), P('Soy milk', 'Dairy & eggs'), P('Plant protein powder', 'Pantry'), P('Frozen berries', 'Frozen'), P('Chia seeds', 'Pantry')],
  },
  {
    slot: 'Breakfast',
    idea: 'Grab-and-go: 2 hard-boiled eggs, a banana and a protein shake from the store',
    protein: 32,
    tags: ['egg', 'dairy', 'buy', 'quick'],
    shop: [P('Eggs (18-pack)', 'Dairy & eggs'), P('Bananas', 'Fruit & veg'), P('Ready-to-drink protein shakes', 'Dairy & eggs')],
  },

  // Lunch
  {
    slot: 'Lunch',
    idea: 'Chicken rice bowl: 6 oz chicken thigh, 1 cup rice, ½ cup black beans, salsa and lettuce',
    protein: 48,
    tags: ['meat', 'cheap'],
    shop: [P('Chicken thighs (boneless)', 'Protein'), P('Rice (big bag)', 'Grains & bread'), P('Canned black beans', 'Pantry'), P('Salsa', 'Pantry'), P('Romaine lettuce', 'Fruit & veg')],
  },
  {
    slot: 'Lunch',
    idea: 'Turkey & cheese sandwich on whole-wheat with lettuce and tomato + baby carrots + an apple',
    protein: 32,
    tags: ['meat', 'dairy', 'gluten', 'quick'],
    shop: [P('Sliced turkey', 'Protein'), P('Sliced cheese', 'Dairy & eggs'), P('Whole-wheat bread', 'Grains & bread'), P('Tomatoes', 'Fruit & veg'), P('Baby carrots', 'Fruit & veg'), P('Apples', 'Fruit & veg')],
  },
  {
    slot: 'Lunch',
    idea: 'Tuna wrap: 1 can tuna mixed with a spoon of mayo, lettuce and cucumber in a large tortilla + grapes',
    protein: 35,
    tags: ['fish', 'egg', 'gluten', 'cheap', 'quick'],
    shop: [P('Canned tuna', 'Protein'), P('Mayo', 'Pantry'), P('Large flour tortillas', 'Grains & bread'), P('Cucumber', 'Fruit & veg'), P('Grapes', 'Fruit & veg')],
  },
  {
    slot: 'Lunch',
    idea: 'Beef burrito bowl: 5 oz lean ground beef with taco seasoning, rice, beans, corn and salsa',
    protein: 40,
    tags: ['meat', 'beef', 'cheap'],
    shop: [P('Lean ground beef (93%)', 'Protein'), P('Taco seasoning', 'Pantry'), P('Rice (big bag)', 'Grains & bread'), P('Canned black beans', 'Pantry'), P('Frozen corn', 'Frozen')],
  },
  {
    slot: 'Lunch',
    idea: 'Lentil & quinoa bowl: 1 cup cooked lentils, ½ cup quinoa, roasted veggies and a spoon of hummus',
    protein: 26,
    tags: ['cheap'],
    shop: [P('Dry lentils', 'Pantry'), P('Quinoa', 'Grains & bread'), P('Frozen roasted vegetables', 'Frozen'), P('Hummus', 'Protein')],
  },
  {
    slot: 'Lunch',
    idea: 'Chickpea pasta with marinara and spinach + a side salad',
    protein: 28,
    tags: ['quick'],
    shop: [P('Chickpea pasta', 'Grains & bread'), P('Marinara sauce', 'Pantry'), P('Baby spinach', 'Fruit & veg'), P('Salad mix', 'Fruit & veg')],
  },
  {
    slot: 'Lunch',
    idea: 'Egg fried rice: 3 eggs, 1 cup leftover rice, frozen peas & carrots, a splash of soy sauce',
    protein: 24,
    tags: ['egg', 'gluten', 'cheap', 'quick'],
    shop: [P('Eggs (18-pack)', 'Dairy & eggs'), P('Rice (big bag)', 'Grains & bread'), P('Frozen peas & carrots', 'Frozen'), P('Soy sauce', 'Pantry')],
  },
  {
    slot: 'Lunch',
    idea: 'Burrito-bowl restaurant: double chicken, rice, black beans, fajita veggies, salsa (skip the chips)',
    protein: 55,
    tags: ['meat', 'buy'],
    shop: [],
  },
  {
    slot: 'Lunch',
    idea: 'Sub shop: 6-inch turkey or grilled chicken on wheat, extra veggies, water instead of soda',
    protein: 30,
    tags: ['meat', 'gluten', 'buy'],
    shop: [],
  },

  // Dinner
  {
    slot: 'Dinner',
    idea: 'Baked salmon (6 oz) with roasted potatoes and broccoli',
    protein: 38,
    tags: ['fish'],
    shop: [P('Salmon fillets (frozen is fine)', 'Protein'), P('Potatoes', 'Fruit & veg'), P('Broccoli', 'Fruit & veg')],
  },
  {
    slot: 'Dinner',
    idea: 'Chicken stir-fry: 6 oz chicken breast, a bag of frozen stir-fry veggies, 1 cup rice, teriyaki or soy sauce',
    protein: 45,
    tags: ['meat', 'gluten', 'cheap', 'quick'],
    shop: [P('Chicken breast', 'Protein'), P('Frozen stir-fry vegetables', 'Frozen'), P('Rice (big bag)', 'Grains & bread'), P('Teriyaki sauce', 'Pantry')],
  },
  {
    slot: 'Dinner',
    idea: 'Beef tacos: 5 oz lean ground beef, 3 corn tortillas, lettuce, salsa and a little cheese',
    protein: 38,
    tags: ['meat', 'beef', 'dairy', 'cheap'],
    shop: [P('Lean ground beef (93%)', 'Protein'), P('Corn tortillas', 'Grains & bread'), P('Romaine lettuce', 'Fruit & veg'), P('Salsa', 'Pantry'), P('Shredded cheese', 'Dairy & eggs')],
  },
  {
    slot: 'Dinner',
    idea: 'Sheet-pan chicken thighs with sweet potatoes and green beans (one pan, 35 min at 425°F)',
    protein: 42,
    tags: ['meat', 'cheap'],
    shop: [P('Chicken thighs (boneless)', 'Protein'), P('Sweet potatoes', 'Fruit & veg'), P('Green beans', 'Fruit & veg'), P('Olive oil', 'Pantry')],
  },
  {
    slot: 'Dinner',
    idea: 'Turkey meatballs (frozen) with whole-wheat spaghetti, marinara and a side salad',
    protein: 36,
    tags: ['meat', 'gluten', 'quick'],
    shop: [P('Frozen turkey meatballs', 'Frozen'), P('Whole-wheat spaghetti', 'Grains & bread'), P('Marinara sauce', 'Pantry'), P('Salad mix', 'Fruit & veg')],
  },
  {
    slot: 'Dinner',
    idea: 'Black bean & sweet potato chili with rice (makes 4 servings: eat 1, save the rest)',
    protein: 22,
    tags: ['cheap'],
    shop: [P('Canned black beans', 'Pantry'), P('Sweet potatoes', 'Fruit & veg'), P('Canned diced tomatoes', 'Pantry'), P('Onions', 'Fruit & veg'), P('Rice (big bag)', 'Grains & bread')],
  },
  {
    slot: 'Dinner',
    idea: 'Crispy tofu stir-fry: 1 block firm tofu, frozen veggies, rice, teriyaki sauce',
    protein: 30,
    tags: ['soy', 'gluten', 'cheap'],
    shop: [P('Firm tofu', 'Protein'), P('Frozen stir-fry vegetables', 'Frozen'), P('Rice (big bag)', 'Grains & bread'), P('Teriyaki sauce', 'Pantry')],
  },
  {
    slot: 'Dinner',
    idea: '3-egg veggie omelette with peppers, onion and cheese + roasted potatoes + fruit',
    protein: 28,
    tags: ['egg', 'dairy', 'cheap', 'quick'],
    shop: [P('Eggs (18-pack)', 'Dairy & eggs'), P('Bell peppers', 'Fruit & veg'), P('Onions', 'Fruit & veg'), P('Shredded cheese', 'Dairy & eggs'), P('Potatoes', 'Fruit & veg')],
  },
  {
    slot: 'Dinner',
    idea: 'Rotisserie chicken (half) with a microwave rice pouch and a bagged salad',
    protein: 50,
    tags: ['meat', 'buy', 'quick'],
    shop: [P('Rotisserie chicken', 'Protein'), P('Microwave rice pouches', 'Grains & bread'), P('Bagged salad kit', 'Fruit & veg')],
  },

  // Snacks
  { slot: 'Snack', idea: 'Beef jerky (1 bag) + an apple', protein: 15, tags: ['meat', 'beef', 'quick'], shop: [P('Beef jerky', 'Protein'), P('Apples', 'Fruit & veg')] },
  { slot: 'Snack', idea: '2 string cheeses + grapes', protein: 14, tags: ['dairy', 'quick'], shop: [P('String cheese', 'Dairy & eggs'), P('Grapes', 'Fruit & veg')] },
  { slot: 'Snack', idea: 'Protein shake with milk + a banana', protein: 35, tags: ['dairy', 'quick'], shop: [P('Protein powder (whey)', 'Pantry'), P('Milk', 'Dairy & eggs'), P('Bananas', 'Fruit & veg')] },
  { slot: 'Snack', idea: 'Greek yogurt cup + a handful of berries', protein: 15, tags: ['dairy', 'quick'], shop: [P('Greek yogurt cups', 'Dairy & eggs'), P('Frozen berries', 'Frozen')] },
  { slot: 'Snack', idea: '2 hard-boiled eggs + baby carrots', protein: 12, tags: ['egg', 'cheap', 'quick'], shop: [P('Eggs (18-pack)', 'Dairy & eggs'), P('Baby carrots', 'Fruit & veg')] },
  { slot: 'Snack', idea: 'Handful of almonds + a banana', protein: 7, tags: ['nuts', 'quick'], shop: [P('Almonds', 'Pantry'), P('Bananas', 'Fruit & veg')] },
  { slot: 'Snack', idea: 'Hummus with baby carrots and pita', protein: 8, tags: ['gluten', 'quick'], shop: [P('Hummus', 'Protein'), P('Baby carrots', 'Fruit & veg'), P('Pita bread', 'Grains & bread')] },
  { slot: 'Snack', idea: '1 cup shelled edamame with salt', protein: 17, tags: ['soy', 'quick'], shop: [P('Frozen shelled edamame', 'Frozen')] },
  { slot: 'Snack', idea: 'Rice cakes with peanut butter and banana slices', protein: 9, tags: ['peanut', 'cheap', 'quick'], shop: [P('Rice cakes', 'Pantry'), P('Peanut butter', 'Pantry'), P('Bananas', 'Fruit & veg')] },
  { slot: 'Snack', idea: 'Soy milk protein shake (plant protein) + an apple', protein: 30, tags: ['soy', 'quick'], shop: [P('Plant protein powder', 'Pantry'), P('Soy milk', 'Dairy & eggs'), P('Apples', 'Fruit & veg')] },
];

const SECTIONS: Section[] = ['Protein', 'Fruit & veg', 'Grains & bread', 'Dairy & eggs', 'Frozen', 'Pantry'];

type Rules = { banned: Set<Tag>; vegetarian: boolean; vegan: boolean; halal: boolean };

function restrictions(a: Answers): Rules {
  const style = list(a, 'dietStyle').join(', ');
  const avoid = list(a, 'avoidFoods').join(', ');
  const all = `${style}, ${avoid}`;
  const banned = new Set<Tag>();
  const vegan = mentions(all, ['vegan', 'plant-based', 'plant based']);
  const vegetarian = vegan || mentions(all, ['vegetarian', 'no meat']);
  const halal = mentions(all, ['halal']);
  if (vegetarian) (['meat', 'pork', 'fish'] as Tag[]).forEach((t) => banned.add(t));
  if (vegan) (['egg', 'dairy'] as Tag[]).forEach((t) => banned.add(t));
  if (halal || mentions(all, ['no pork', 'pork', 'kosher'])) banned.add('pork');
  if (mentions(all, ['no dairy', 'dairy', 'lactose', 'milk', 'cheese', 'yogurt'])) banned.add('dairy');
  if (mentions(all, ['gluten', 'celiac', 'coeliac', 'wheat'])) banned.add('gluten');
  if (mentions(all, ['egg'])) banned.add('egg');
  if (mentions(all, ['fish', 'seafood', 'tuna', 'salmon', 'shellfish', 'shrimp'])) banned.add('fish');
  if (mentions(all, ['nut', 'almond', 'cashew', 'walnut', 'tree nut'])) banned.add('nuts');
  if (mentions(all, ['peanut'])) banned.add('peanut');
  if (mentions(all, ['soy', 'tofu'])) banned.add('soy');
  if (mentions(all, ['beef', 'red meat'])) banned.add('beef');
  return { banned, vegetarian, vegan, halal };
}

/** Weight in pounds from an answer like "150–180 lb", "165", "75 kg". */
function weightLb(a: Answers): number | null {
  const t = str(a, 'weight');
  if (!t || /skip|rather not|no$/i.test(t)) return null;
  const nums = t.match(/\d+/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  let lb = nums.length >= 2 ? (nums[0] + nums[1]) / 2 : nums[0];
  if (/under/i.test(t)) lb = nums[0] - 10;
  if (/\+|over/i.test(t)) lb = nums[0] + 10;
  if (/kg|kilo/i.test(t)) lb = lb * 2.2;
  return lb > 60 && lb < 500 ? lb : null;
}

function wakeHour(a: Answers): number {
  const t = str(a, 'wakeTime');
  if (/before 6/i.test(t)) return 5.5;
  if (/6–7|6-7/.test(t)) return 6.5;
  if (/7–8|7-8/.test(t)) return 7.5;
  if (/after 8/i.test(t)) return 8.5;
  const n = firstNumber(t);
  return n && n >= 4 && n <= 12 ? n : 7;
}

export function clock(h: number): string {
  const total = Math.round((((h % 24) + 24) % 24) * 4) / 4;
  const hr = Math.floor(total);
  const min = Math.round((total - hr) * 60);
  const am = hr < 12;
  const h12 = hr % 12 === 0 ? 12 : hr % 12;
  return `${h12}${min ? `:${String(min).padStart(2, '0')}` : ''}${am ? 'am' : 'pm'}`;
}

function goalOf(a: Answers): 'muscle' | 'fat' | 'strength' | 'athletic' | 'health' {
  const g = str(a, 'fitnessGoal').toLowerCase();
  if (/muscle|bulk|bigger|size|gain/.test(g)) return 'muscle';
  if (/fat|lose|lean|weight|cut|abs/.test(g)) return 'fat';
  if (/strong|strength/.test(g)) return 'strength';
  if (/athlet|sport|fast|speed|jump/.test(g)) return 'athletic';
  return 'health';
}

export function buildDiet(a: Answers, age: number | null): Plan['diet'] {
  const rules = restrictions(a);
  const goal = goalOf(a);
  const teen = age !== null && age < 18;
  const cooking = str(a, 'cooking');
  const buys = /buy|eat out|order/i.test(cooking);
  const family = /family|parent|mom|dad/i.test(cooking);
  const lowBudget = /under \$?40|low|tight|cheap|broke/i.test(str(a, 'budget'));
  const usual = str(a, 'usualFood').toLowerCase();
  const eating = str(a, 'eating');

  const allowed = MEALS.filter((m) => !m.tags.some((t) => rules.banned.has(t)));
  const plantBased = rules.vegetarian || rules.vegan;
  const score = (m: MealDef) =>
    m.protein +
    (lowBudget && m.tags.includes('cheap') ? 15 : 0) +
    (buys && m.tags.includes('buy') ? 20 : 0) +
    (m.tags.includes('quick') ? 4 : 0) -
    (!buys && m.tags.includes('buy') ? 30 : 0) -
    (!plantBased && m.tags.includes('soy') ? 40 : 0);

  const slots: Slot[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];
  const ranked: Record<Slot, MealDef[]> = { Breakfast: [], Lunch: [], Snack: [], Dinner: [] };
  for (const s of slots) ranked[s] = allowed.filter((m) => m.slot === s).sort((x, y) => score(y) - score(x));

  const extraSnack = goal === 'muscle' || goal === 'athletic';
  const dayNames = ['Day A', 'Day B', 'Day C'];
  const days = dayNames.map((name, d) => {
    const meals: Meal[] = [];
    for (const s of slots) {
      const options = ranked[s];
      if (!options.length) continue;
      const m = options[d % options.length];
      meals.push({ meal: s, idea: m.idea, protein: m.protein });
      if (s === 'Snack' && extraSnack && options.length > 1) {
        const shake = (x: MealDef) => /shake/i.test(x.idea);
        const m2 = options.slice(1).map((_, k) => options[(d + 1 + k) % options.length]).find((x) => x !== m && !(shake(x) && shake(m)));
        if (m2) meals.push({ meal: 'Snack 2', idea: m2.idea, protein: m2.protein });
      }
    }
    if (family) {
      const dinner = meals.find((m) => m.meal === 'Dinner');
      if (dinner) dinner.idea = `Family dinner. If you get a say, try: ${dinner.idea.charAt(0).toLowerCase()}${dinner.idea.slice(1)}`;
    }
    return { name, meals };
  });

  // Shopping list from every meal used, grouped by store section.
  const used = new Set(days.flatMap((d) => d.meals.map((m) => m.idea.replace(/^Family dinner\. If you get a say, try: /, ''))));
  const items = new Map<Section, Set<string>>();
  for (const m of allowed) {
    const match = [...used].some((u) => u.toLowerCase() === m.idea.toLowerCase());
    if (!match) continue;
    for (const pair of m.shop) {
      const [item, section] = pair.split('|') as [string, Section];
      if (!items.has(section)) items.set(section, new Set());
      items.get(section)!.add(item);
    }
  }
  const shoppingList = SECTIONS.filter((s) => items.get(s)?.size).map((s) => ({ section: s, items: [...items.get(s)!] }));

  const ok = (t: Tag) => !rules.banned.has(t);
  const sources = [
    ok('meat') && 'chicken',
    ok('beef') && ok('meat') && 'lean beef',
    ok('fish') && 'fish',
    ok('egg') && 'eggs',
    ok('soy') && 'tofu',
    'beans',
    'lentils',
    ok('dairy') && 'Greek yogurt',
  ].filter(Boolean) as string[];
  const backup = [ok('meat') && ok('beef') && 'jerky', 'a protein bar', 'a banana', ok('nuts') && 'a handful of almonds'].filter(Boolean) as string[];
  const staples = [ok('egg') && 'eggs', 'rice', 'oats', 'beans', 'lentils', ok('fish') && 'canned tuna', ok('meat') && 'chicken thighs', 'frozen veg']
    .filter(Boolean)
    .join(', ');

  // Protein target.
  const lb = weightLb(a);
  const perLb = goal === 'health' ? [0.6, 0.8] : goal === 'athletic' ? [0.7, 0.9] : [0.8, 1.0];
  const base = lb ? Math.min(lb, 220) : null;
  const proteinTarget = base
    ? `${Math.round((base * perLb[0]) / 5) * 5}–${Math.round((base * perLb[1]) / 5) * 5} g a day, about ${Math.round((base * (perLb[0] + perLb[1])) / 2 / 4 / 5) * 5} g per meal`
    : `25–40 g at every meal: a palm-to-hand-sized serving of ${sources.slice(0, -1).join(', ')} or ${sources[sources.length - 1]}`;

  const water = str(a, 'water');
  const waterTarget = /barely|none|1–3|1-3/i.test(water)
    ? 'Start at 4 glasses a day, then add 1 more each week until you hit 8–10 (about 2–3 liters)'
    : '8–10 glasses a day (2–3 liters): finish one big bottle by lunch and another by dinner';

  // Rules, most specific first.
  const wake = wakeHour(a);
  const list_: string[] = [];
  list_.push(`Breakfast by ${clock(wake + 1)}, lunch around ${clock(Math.max(wake + 5, 12))}, a snack after school or work, dinner by ${clock(19)}.`);
  if (eating === 'I skip meals' || mentions(usual, ['skip', 'no breakfast', "don't eat breakfast", 'barely eat'])) {
    list_.push(`Never go more than 5 hours without eating. Keep a backup snack in your bag: ${backup.slice(0, 3).join(', ')}.`);
  }
  if (eating === 'Lots of fast food' || mentions(usual, ['fast food', 'mcdonald', 'burger', 'fries', 'taco bell', 'wendy', 'pizza'])) {
    list_.push('Fast food max 2× a week. When you go: grilled chicken sandwich or a burrito bowl, water instead of soda, small fries or none.');
  }
  if (mentions(usual, ['school lunch', 'cafeteria'])) list_.push('At school lunch: take the main protein and the fruit or veg, skip the chips and sugary drink.');
  if (mentions(usual, ['late', 'midnight', 'night'])) list_.push('Kitchen closes 2 hours before bed. If you’re hungry late, have Greek yogurt or a glass of milk.');

  switch (goal) {
    case 'muscle':
      list_.push('Eat 4–5 times a day. If the scale hasn’t gone up in 2 weeks, add a glass of milk or a peanut butter sandwich each day.');
      break;
    case 'fat':
      list_.push(
        teen
          ? 'You’re still growing, so don’t skip meals or crash diet. Swap instead: grilled for fried, water for soda, and fill half your plate with vegetables.'
          : 'Fill half your plate with vegetables and keep rice, pasta or bread to about one fist per meal. Aim to lose 0.5–1 lb a week, not faster.'
      );
      break;
    case 'strength':
      list_.push('Eat a carb + protein meal 1–2 hours before lifting (chicken and rice, or a peanut butter banana sandwich).');
      break;
    case 'athletic':
      list_.push('Before practice or games: a carb-heavy meal 2–3 hours before. After: protein + carbs within an hour (chocolate milk works).');
      break;
    default:
      list_.push('Aim for 5 different colors of fruit and veg a day.');
  }
  if (family) list_.push('Your family cooks, so you don’t need separate meals. Ask for a few things from the shopping list to be added to the family shop.');
  if (buys) list_.push('Buying most of your food: the meals marked as store or restaurant options are already on your days.');
  if (rules.halal) list_.push('Buy halal-certified chicken, beef and turkey. Everything else on the list is fine as is.');
  if (lowBudget) list_.push(`On a budget: ${staples} give you the most protein and nutrition per dollar.`);

  // Swaps, based on what they said they eat.
  const swaps: { instead: string; try: string }[] = [];
  const add = (when: boolean, instead: string, tryThis: string) => when && swaps.push({ instead, try: tryThis });
  add(mentions(usual, ['soda', 'coke', 'sprite', 'pop']) || eating === 'Lots of fast food', 'Soda', 'Sparkling water, or a zero-sugar soda while you cut back');
  add(mentions(usual, ['energy drink', 'monster', 'red bull', 'celsius']), 'Energy drinks', 'Water first thing; if you need caffeine, one coffee or tea before 2pm');
  add(mentions(usual, ['chips', 'doritos', 'takis', 'hot cheetos']), 'Chips', ok('beef') && ok('meat') ? 'Popcorn, beef jerky or roasted chickpeas' : 'Popcorn or roasted chickpeas');
  add(mentions(usual, ['candy', 'sweets', 'chocolate', 'cookies', 'dessert']), 'Candy and sweets', 'Frozen grapes, a protein bar, or dark chocolate after dinner');
  add(mentions(usual, ['ramen', 'noodles', 'cup noodle']), 'Plain instant ramen', 'Ramen + 2 eggs + a handful of frozen veg');
  add(mentions(usual, ['cereal', 'pop-tart', 'poptart', 'donut', 'pastry']), 'Sugary cereal or pastries', 'Overnight oats or the Greek yogurt bowl');
  add(mentions(usual, ['fries', 'fast food', 'burger']) || eating === 'Lots of fast food', 'Fries', 'A side salad, fruit, or a small fries once a week');
  if (swaps.length < 3) {
    add(true, 'Juice', 'Whole fruit (same sweetness, more fiber, keeps you full)');
    add(swaps.length < 3, 'White bread', 'Whole-wheat bread or wraps');
    add(swaps.length < 3, 'Snacking straight from the bag', 'Put one portion in a bowl and put the bag away');
  }

  const notes: string[] = [];
  if (teen) notes.push('You’re still growing: eating enough matters more than eating perfectly. No crash diets or skipping meals.');
  notes.push('This is a guide, not medical advice. If you have a health condition, or food has ever felt hard to be around, talk to a doctor first.');

  const headline =
    goal === 'muscle'
      ? 'Eat to grow: protein at every meal'
      : goal === 'fat'
        ? teen
          ? 'Lose fat the healthy way: swap, don’t starve'
          : 'Lean out: real food, a small deficit'
        : goal === 'strength'
          ? 'Fuel your lifts'
          : goal === 'athletic'
            ? 'Fuel for performance'
            : 'Simple, real food';

  return {
    headline,
    rules: list_,
    sampleDay: days[0]?.meals ?? [],
    proteinTarget,
    waterTarget,
    days,
    shoppingList,
    swaps: swaps.slice(0, 5),
    notes,
  };
}

export function buildSleep(a: Answers, age: number | null): NonNullable<Plan['sleep']> {
  const wake = wakeHour(a);
  const need = age !== null && age < 18 ? 9 : 8;
  const target = wake - need;
  const bed = str(a, 'bedtime');
  const current = /before 10/i.test(bed) ? 21.75 : /10–11|10-11/.test(bed) ? 22.5 : /11pm–12|11-12/.test(bed) ? 23.5 : /12–1|12-1/.test(bed) ? 24.5 : /after 1/i.test(bed) ? 25.5 : 23;
  const lateBy = current - (target < 12 ? target + 24 : target);
  const tips = [
    `To get ${need} hours before a ${clock(wake)} wake-up, be asleep by ${clock(target)}.`,
    lateBy > 0.75
      ? `You’re falling asleep around ${clock(current)}. This week, aim for ${clock(current - 0.25)}, then move 15 minutes earlier each week until you hit ${clock(target)}. Small steps stick.`
      : 'Your bedtime is already close. Now keep it the same every night, weekends included (within an hour).',
    'Phone on the charger across the room 30 minutes before bed.',
    'No caffeine after 2pm (soda, energy drinks and coffee count).',
    'Dark, cool room. Same wake-up time every day, even after a late night.',
  ];
  return { bedtime: clock(target), wake: clock(wake), tips };
}
