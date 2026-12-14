import type { Macros } from '../types';
import { fitnessGoalOf, list, str, type Answers, type FitnessGoal } from './answers';

// ───────────────────── Body stats from typed answers ─────────────────────

const skipped = (t: string) => !t.trim() || /skip|rather not|not sure|don.?t know|idk|none|no idea|^no$|^n\/a$/i.test(t.trim());

/**
 * Body weight in pounds from what someone typed: "165", "165 lb", "165.5 lbs",
 * "85 kg". Older check-ins stored a range like "150–180 lb"; that still works.
 * Null if skipped or not believable.
 */
export function parseWeightLb(text: string): number | null {
  const t = (text ?? '').trim();
  if (skipped(t)) return null;
  const nums = t.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  let lb = nums.length >= 2 && /[–-]|to/.test(t) ? (nums[0] + nums[1]) / 2 : nums[0];
  if (/under/i.test(t)) lb = nums[0] - 10;
  if (/\+|over/i.test(t)) lb = nums[0] + 10;
  if (/kg|kilo/i.test(t)) lb = lb * 2.2046;
  return lb >= 70 && lb <= 600 ? Math.round(lb * 10) / 10 : null;
}

/** Height in inches from "5'10", "5 ft 10 in", "5 10", "70 in", "178 cm", "1.78 m". */
export function parseHeightIn(text: string): number | null {
  const t = (text ?? '').trim().toLowerCase();
  if (skipped(t)) return null;
  const nums = t.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  let inches: number;
  if (/cm/.test(t)) inches = nums[0] / 2.54;
  else if (/\d\s*m\b|meter|metre/.test(t) || (nums[0] < 3 && nums.length === 1)) inches = nums[0] * 39.37;
  else if (/in(ch)?|"|''/.test(t) && !/'(?!')|ft|feet|foot/.test(t)) inches = nums[0];
  else if (nums[0] >= 3 && nums[0] <= 8) inches = nums[0] * 12 + (nums[1] ?? 0);
  else if (nums[0] >= 100) inches = nums[0] / 2.54;
  else inches = nums[0];
  return inches >= 48 && inches <= 90 ? Math.round(inches * 10) / 10 : null;
}

/** Body fat percentage from "12", "12%", "about 15 %". */
export function parseBodyFat(text: string): number | null {
  const t = (text ?? '').trim();
  if (skipped(t)) return null;
  const n = t.match(/\d+(\.\d+)?/)?.[0];
  if (!n) return null;
  const v = Number(n);
  return v >= 3 && v <= 60 ? v : null;
}

/** For the check-in: an error message if the typed answer doesn't make sense, else null. */
export function checkWeight(text: string): string | null {
  if (skipped(text)) return null;
  return parseWeightLb(text) ? null : 'Type your weight as a number, like 165 (pounds) or 75 kg. Or tap “Rather not say”.';
}
export function checkHeight(text: string): string | null {
  if (skipped(text)) return null;
  return parseHeightIn(text) ? null : 'Type your height like 5’10 or 178 cm. Or tap “Rather not say”.';
}
export function checkBodyFat(text: string): string | null {
  if (skipped(text)) return null;
  return parseBodyFat(text) ? null : 'Type a number between 3 and 60, like 15%. Or tap “Not sure”.';
}

// ───────────────────── Daily calories and macros ─────────────────────

const round = (n: number, to: number) => Math.round(n / to) * to;

/** How many of their cardio picks are real cardio (not "I don't like cardio"). */
export function cardioPicks(a: Answers): string[] {
  return list(a, 'cardio').filter((c) => !/don.?t|hate|none|no cardio/i.test(c));
}

function trainingDaysOf(a: Answers): number {
  const n = Number(str(a, 'trainingDays').match(/\d+/)?.[0] ?? 3);
  return Math.max(2, Math.min(6, n));
}

/** Calories a day per pound to maintain, from how much they move. */
function maintenancePerLb(a: Answers): number {
  const days = trainingDaysOf(a);
  let per = days <= 2 ? 14 : days <= 4 ? 15 : days === 5 ? 16 : 16.5;
  const lotsOfCardio =
    cardioPicks(a).length >= 2 || /cardio|run|sport|practice|basketball|soccer|swim/i.test(str(a, 'currentRoutine'));
  if (lotsOfCardio) per += 1;
  return per;
}

const GOAL_CHANGE: Record<FitnessGoal, number> = {
  muscle: 0.1,
  leanMuscle: 0.05,
  shred: -0.1,
  fat: -0.15,
  strength: 0.05,
  athletic: 0.05,
  health: 0,
};

/** Grams of protein per pound (of body weight, or of a healthy reference weight). */
const PROTEIN_PER_LB: Record<FitnessGoal, number> = {
  muscle: 1,
  leanMuscle: 1.05,
  shred: 1.1,
  fat: 1.1,
  strength: 1,
  athletic: 0.9,
  health: 0.8,
};

/**
 * Exact daily calories, protein, carbs and fat, with the reason for each.
 * Needs a weight; height and body fat make it more accurate for bigger
 * bodies. Under-18s never get a calorie deficit: they're still growing.
 * The reasons never repeat the weight itself (plans can be shared with the
 * AI connector, and weight stays private).
 */
export function buildMacros(a: Answers, age: number | null): Macros | null {
  const weight = parseWeightLb(str(a, 'weight'));
  if (!weight) return null;
  const height = parseHeightIn(str(a, 'height'));
  const bodyFat = parseBodyFat(str(a, 'bodyFat'));
  const goal = fitnessGoalOf(a);
  const teen = age !== null && age < 18;

  // Very high body fat would push protein and calories too high, so use a
  // healthy reference weight instead.
  let ref = weight;
  let refWhy = '';
  const lean = bodyFat ? weight * (1 - bodyFat / 100) : null;
  if (lean && bodyFat! > 30) {
    ref = lean / 0.75;
    refWhy = ' (worked out from your lean mass, since body fat is on the higher side)';
  } else if (!bodyFat && height) {
    const bmi = (703 * weight) / (height * height);
    if (bmi > 30) {
      ref = (27 * height * height) / 703;
      refWhy = ' (worked out for your height, so it isn’t set too high)';
    }
  }

  const perLb = maintenancePerLb(a);
  const maintenance = ref * perLb;
  const change = teen && GOAL_CHANGE[goal] < 0 ? 0 : GOAL_CHANGE[goal];
  const floor = teen ? 2000 : 1500;
  const calories = round(Math.max(floor, maintenance * (1 + change)), 25);

  let protein = ref * PROTEIN_PER_LB[goal];
  if (lean) protein = Math.min(protein, lean * 1.25);
  protein = Math.max(60, Math.min(260, round(protein, 5)));
  const fat = round(Math.max(ref * 0.4, (calories * 0.25) / 9), 5);
  const carbs = Math.max(50, round((calories - protein * 4 - fat * 9) / 4, 5));

  const days = trainingDaysOf(a);
  const cardio = cardioPicks(a);
  const cardioText = cardio.length ? ` plus ${cardio.slice(0, 2).join(' and ').toLowerCase()}` : '';
  const goalText: Record<FitnessGoal, string> = {
    muscle: 'About 10% above that, so you have the extra fuel to build muscle.',
    leanMuscle: 'About 5% above that: enough extra to build muscle while staying lean (a “lean bulk”).',
    shred: teen
      ? 'You’re still growing, so there’s no calorie cut. Leaning out comes from hitting your protein, lifting and cardio, not from eating less.'
      : 'About 10% below that, so you lose fat slowly while keeping your muscle. That’s what brings out definition and veins.',
    fat: teen
      ? 'You’re still growing, so there’s no calorie cut. Swap junk for the foods below and let training do the work.'
      : 'About 15% below that, so you lose around 0.5–1 lb a week without losing muscle.',
    strength: 'A little above that, so you recover between heavy sessions.',
    athletic: 'A little above that, to fuel training and practice.',
    health: 'Right at that, so your weight stays steady while you get fitter.',
  };
  const perMeal = round(protein / 4, 5);
  const proteinWhy =
    `${PROTEIN_PER_LB[goal]} g per pound of body weight${refWhy}. Studies on people who lift show muscle growth tops out around 0.7–1 g per pound; ` +
    (goal === 'shred' || goal === 'fat' || goal === 'leanMuscle'
      ? 'going a bit higher keeps you full and protects muscle while you get leaner. '
      : 'this puts you at the top of that range. ') +
    `Split it over 4 meals: about ${perMeal} g each.`;

  return {
    calories,
    protein,
    carbs,
    fat,
    why: {
      calories: `Your body burns roughly this much with ${days} training days a week${cardioText}. ${goalText[goal]} It’s an estimate: weigh yourself once a week and adjust by 100–200 a day if you aren’t moving the way you want.`,
      protein: proteinWhy,
      carbs: 'The rest of your calories. Carbs fuel heavy lifts and cardio and refill your muscles (that full, pumped look). Eat most of them in the meals before and after you train.',
      fat: 'At least a quarter of your calories. Going too low on fat can drop hormones like testosterone and makes it harder to absorb vitamins. Get it mostly from avocado, nuts, olive oil, eggs and salmon.',
    },
  };
}
