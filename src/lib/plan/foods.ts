import type { FoodGroup, FoodItem } from '../types';

/** What a food contains, for allergies and diets. */
export type Tag = 'meat' | 'beef' | 'pork' | 'fish' | 'egg' | 'dairy' | 'nuts' | 'peanut' | 'gluten' | 'soy' | 'kiwi' | 'cheap' | 'quick' | 'buy';

type Food = FoodItem & { tags?: Tag[] };

const f = (name: string, serving: string, protein: number, carbs: number, fat: number, calories: number, note?: string, tags: Tag[] = []): Food => ({
  name,
  serving,
  protein,
  carbs,
  fat,
  calories,
  note,
  tags,
});

/**
 * Numbers are per serving, rounded, from USDA FoodData Central (raw weight for
 * meat and fish). Brands differ a little; the label on the pack wins.
 */
const GROUPS: { group: string; why: string; items: Food[] }[] = [
  {
    group: 'Protein',
    why: 'Builds and keeps muscle, and keeps you full. Have a palm-to-hand-sized serving at every meal. Meat is weighed raw: it shrinks about a quarter when cooked.',
    items: [
      f('Chicken breast (skinless)', '4 oz raw', 26, 0, 3, 130, 'The leanest everyday protein.', ['meat']),
      f('Chicken thighs (skinless)', '4 oz raw', 22, 0, 5, 140, 'Juicier and cheaper than breast, a bit more fat.', ['meat', 'cheap']),
      f('93/7 ground beef', '4 oz raw', 24, 0, 8, 170, 'Leanest ground beef. Best when you’re leaning out.', ['meat', 'beef']),
      f('90/10 ground beef', '4 oz raw', 23, 0, 11, 200, 'Lean, still juicy. Great for rice bowls and tacos.', ['meat', 'beef']),
      f('80/20 ground beef', '4 oz raw', 19, 0, 23, 290, 'Twice the fat of 90/10. Fine when you need more calories; go leaner when cutting.', ['meat', 'beef', 'cheap']),
      f('Sirloin steak', '4 oz raw', 24, 0, 6, 160, 'One of the leanest steaks, and cheap for steak.', ['meat', 'beef']),
      f('Flank or skirt steak', '4 oz raw', 24, 0, 6, 155, 'Lean. Slice it thin against the grain.', ['meat', 'beef']),
      f('NY strip steak', '4 oz raw', 23, 0, 9, 175, 'Middle ground: tender, still fairly lean.', ['meat', 'beef']),
      f('Ribeye steak', '4 oz raw', 21, 0, 22, 290, 'Most flavor, most fat. A treat steak when you’re leaning out.', ['meat', 'beef']),
      f('Ground turkey (93/7)', '4 oz raw', 21, 0, 9, 170, 'Swap for ground beef in anything.', ['meat']),
      f('Salmon', '4 oz raw', 23, 0, 13, 210, 'Omega-3 fats for your heart, brain and joints.', ['fish']),
      f('Tuna (canned in water)', '1 can, drained', 25, 0, 1, 110, 'Cheapest lean protein there is.', ['fish', 'cheap']),
      f('Shrimp', '4 oz raw', 23, 0, 1, 95, 'Almost pure protein.', ['fish']),
      f('Eggs', '3 large', 18, 1, 15, 215, 'Cheap, quick, and the yolk has most of the vitamins.', ['egg', 'cheap']),
      f('Egg whites (carton)', '1 cup', 26, 2, 0, 125, 'Pure protein. Mix with whole eggs.', ['egg']),
      f('Plain Greek yogurt (nonfat)', '1 cup', 23, 9, 0, 130, 'Add fruit and honey for a quick high-protein snack.', ['dairy']),
      f('Cottage cheese (2%)', '1 cup', 24, 8, 5, 180, 'Slow-digesting protein. A good snack before bed.', ['dairy']),
      f('Whey protein', '1 scoop', 24, 3, 2, 120, 'Handy, not magic. Real food first; a shake fills the gap.', ['dairy']),
      f('Extra-firm tofu', '½ block (7 oz)', 21, 4, 11, 190, 'Press it, cube it, crisp it in a pan.', ['soy']),
      f('Tempeh', '4 oz', 22, 10, 12, 220, 'More protein than tofu, nutty taste.', ['soy']),
      f('Edamame (shelled)', '1 cup', 18, 14, 8, 190, 'Protein and fiber in one.', ['soy']),
      f('Lentils (cooked)', '1 cup', 18, 40, 1, 230, 'Protein plus slow carbs and iron.', ['cheap']),
      f('Black beans (cooked)', '1 cup', 15, 41, 1, 225, 'Cheap protein and fiber.', ['cheap']),
      f('Plant protein powder', '1 scoop', 20, 5, 2, 120, 'Pea or soy. For when food falls short.', []),
    ],
  },
  {
    group: 'Carbs',
    why: 'Fuel for lifting and cardio, and they refill your muscles after. Eat most of them in the meals before and after you train.',
    items: [
      f('White or jasmine rice', '1 cup cooked', 4, 45, 0, 205, 'Easy on your stomach: perfect before or after training.', ['cheap']),
      f('Oats', '½ cup dry', 5, 27, 3, 150, 'Slow-burning breakfast carbs with fiber.', ['cheap']),
      f('Potatoes', '1 medium', 4, 37, 0, 160, 'Very filling, and more potassium than a banana.', ['cheap']),
      f('Sweet potatoes', '1 medium', 2, 26, 0, 115, 'Fiber and vitamin A.', []),
      f('Pasta', '2 oz dry (about 1 cup cooked)', 7, 42, 1, 200, 'Easy carbs for a big training day.', ['gluten', 'cheap']),
      f('Bagel', '1 plain', 10, 55, 2, 280, 'Quick carbs an hour or two before you train.', ['gluten']),
      f('Whole-wheat bread', '2 slices', 8, 24, 2, 160, 'More fiber than white bread.', ['gluten']),
      f('Quinoa', '1 cup cooked', 8, 39, 4, 220, 'Carbs with a bit of protein. Gluten-free.', []),
    ],
  },
  {
    group: 'Healthy fats',
    why: 'Keep hormones, joints and vitamin absorption working. A little goes a long way: fat has 9 calories a gram, carbs and protein have 4.',
    items: [
      f('Avocado', '½ avocado', 2, 9, 15, 160, 'Heart-healthy fat, fiber and potassium.'),
      f('Almonds', '1 oz (about 23)', 6, 6, 14, 165, 'Vitamin E and magnesium. Easy to keep in your bag.', ['nuts']),
      f('Walnuts', '1 oz (about 14 halves)', 4, 4, 18, 185, 'The nut with the most omega-3s.', ['nuts']),
      f('Peanut butter', '2 tbsp', 7, 7, 16, 190, 'Cheap calories when you need to eat more.', ['peanut', 'cheap']),
      f('Extra-virgin olive oil', '1 tbsp', 0, 0, 14, 120, 'The best oil to cook with or put on salads.'),
      f('Chia seeds', '1 tbsp', 2, 5, 4, 60, 'Fiber and omega-3s. Stir into yogurt or oats.'),
    ],
  },
  {
    group: 'Fruit',
    why: 'Vitamins (especially vitamin C), fiber and quick energy. Aim for 2–4 a day. Vitamin C helps your body make collagen for skin and tendons and absorb iron.',
    items: [
      f('Kiwi', '2 kiwis', 2, 20, 1, 85, 'More vitamin C than an orange (about 130 mg). Sleep trick: in a small study, eating 2 kiwis an hour before bed helped people fall asleep faster and sleep longer.', ['kiwi']),
      f('Orange', '1 medium', 1, 15, 0, 60, 'About 70 mg of vitamin C, most of a day’s worth.'),
      f('Strawberries', '1 cup', 1, 12, 0, 50, 'About 85 mg of vitamin C for 50 calories.'),
      f('Mango', '1 cup', 1, 25, 1, 100, 'Vitamin C and vitamin A. Great on Greek yogurt.'),
      f('Blueberries', '1 cup', 1, 21, 0, 85, 'Antioxidants and fiber. Frozen is just as good and cheaper.'),
      f('Banana', '1 medium', 1, 27, 0, 105, 'Fast carbs and potassium. The easiest pre-workout snack.', ['cheap']),
    ],
  },
  {
    group: 'Veggies',
    why: 'Fiber, vitamins and minerals for very few calories. Fill half your plate with them at lunch and dinner.',
    items: [
      f('Broccoli', '1 cup', 3, 6, 0, 30, 'Fiber plus vitamins C and K.', ['cheap']),
      f('Spinach', '2 cups raw', 2, 2, 0, 15, 'Iron, folate and magnesium. Wilts into anything.'),
      f('Red bell pepper', '1 medium', 1, 7, 0, 30, 'More vitamin C than an orange.'),
      f('Carrots', '1 cup', 1, 12, 0, 50, 'Vitamin A. Easy raw snack.', ['cheap']),
    ],
  },
];

/** The food list without anything they can't or won't eat. */
export function foodList(banned: Set<Tag>): FoodGroup[] {
  return GROUPS.map((g) => ({
    group: g.group,
    why: g.why,
    items: g.items
      .filter((i) => !(i.tags ?? []).some((t) => banned.has(t)))
      .map((i) => ({ name: i.name, serving: i.serving, protein: i.protein, carbs: i.carbs, fat: i.fat, calories: i.calories, note: i.note })),
  })).filter((g) => g.items.length);
}

/** Simple protein add-ons, used to close the gap between a meal day and the target. */
export const TOP_UPS: { text: string; protein: number; tags: Tag[] }[] = [
  { text: 'An extra 4 oz of chicken breast at lunch or dinner', protein: 26, tags: ['meat'] },
  { text: 'A cup of plain Greek yogurt with fruit as a snack', protein: 23, tags: ['dairy'] },
  { text: 'A cup of egg whites with breakfast', protein: 26, tags: ['egg'] },
  { text: 'An extra 4 oz of 90/10 ground beef or sirloin at dinner', protein: 23, tags: ['meat', 'beef'] },
  { text: 'A can of tuna (on rice, or with crackers)', protein: 25, tags: ['fish'] },
  { text: 'A cup of cottage cheese before bed', protein: 24, tags: ['dairy'] },
  { text: 'A cup of edamame as a snack', protein: 18, tags: ['soy'] },
  { text: 'A cup of lentils or black beans with lunch', protein: 16, tags: [] },
  { text: 'A scoop of protein powder in milk or water', protein: 24, tags: [] },
];
