import { list, str, type Answers } from './plan/answers';
import { checkBodyFat, checkHeight, checkWeight, parseWeightLb } from './plan/macros';
import {
  EYE_COLORS,
  FACIAL_HAIR,
  HAIR_COLORS,
  HAIR_CONCERNS,
  HAIR_TYPES,
  LOOKS_EFFORT,
  LOOKS_WILLING,
  SCENTS,
  SKIN_CONCERNS,
  SKIN_TYPES,
  SUN_REACT,
  SUN_TAN,
  VEINS,
} from './looks';
import type { Difficulty } from './types';

export { buildPlan } from './plan';

/**
 * The Phantom Coach check-in. Every question can be answered by tapping an
 * option or typing your own answer. Some questions only show up when an
 * earlier answer makes them relevant (e.g. equipment if you train at home).
 * The plan is built from these answers in src/lib/plan.
 */
export type CoachQuestion = {
  key: string;
  /** Short label for showing the answer on your profile. */
  label: string;
  prompt: (name: string, a: Answers) => string;
  options?: string[];
  /** Pick several. */
  multi?: boolean;
  /** Typing is the main way to answer; options are quick picks. */
  freeText?: boolean;
  placeholder?: string;
  /** Typed answers are checked with this; it returns what's wrong, or null if fine. */
  check?: (text: string) => string | null;
  /** Show a number keyboard first. */
  numeric?: boolean;
  /** Only ask when this is true. */
  when?: (a: Answers) => boolean;
  /** What the coach says back before the next question. */
  react?: (answer: string, a: Answers) => string;
};

const trains = (a: Answers) => str(a, 'workouts') !== 'Never';
const wantsLooks = (a: Answers) => list(a, 'focusAreas').includes('Looks');

export const COACH_QUESTIONS: CoachQuestion[] = [
  // ── Getting to know you ──
  {
    key: 'goalWhy',
    label: 'Why I started',
    prompt: (n) =>
      `Hey ${n}, I’m your Phantom Coach. I’m going to ask you some quick questions so I can build a plan that’s actually yours. Tap an answer or type your own. First: what made you want to start?`,
    options: ['Get in shape', 'Build discipline', 'Feel better mentally', 'Look better', 'Get better at my sport', 'Fix my sleep'],
    react: () => 'Love that. Let’s make it happen. ',
  },
  {
    key: 'bedtime',
    label: 'Falls asleep',
    prompt: () => 'Let’s start with sleep, because everything else runs on it. What time do you actually fall asleep on a school or work night?',
    options: ['Before 10pm', '10–11pm', '11pm–12am', '12–1am', 'After 1am'],
    react: (v) => (/12|after 1|1am|2am|3am/i.test(v) ? 'Late nights, got it. We’ll fix that gradually. ' : 'Nice. '),
  },
  {
    key: 'wakeTime',
    label: 'Wakes up',
    prompt: () => 'And what time do you have to wake up?',
    options: ['Before 6am', '6–7am', '7–8am', 'After 8am'],
  },

  // ── Training ──
  {
    key: 'workouts',
    label: 'Works out',
    prompt: () => 'Now training. How often do you work out right now?',
    options: ['Never', '1–2x a week', '3–4x a week', '5+ a week'],
    react: (v) => (v === 'Never' ? 'All good, everyone starts at zero. ' : 'Good, we can build on that. '),
  },
  {
    key: 'currentRoutine',
    label: 'Current workouts',
    prompt: () => 'What are your workouts right now? Tell me what you actually do, like “bench, curls and treadmill” or “basketball practice”.',
    freeText: true,
    placeholder: 'e.g. push/pull/legs, or I just run',
    options: ['Lifting, no real plan', 'I follow a split', 'Mostly cardio', 'Sports practice', 'Home workouts'],
    when: trains,
    react: () => 'Got it. ',
  },
  {
    key: 'experience',
    label: 'Training for',
    prompt: () => 'How long have you been training?',
    options: ['Under 6 months', '6 months – 2 years', '2+ years'],
    when: trains,
  },
  {
    key: 'trainingSpot',
    label: 'Trains at',
    prompt: () => 'Where are you going to train?',
    options: ['Gym', 'At home', 'Both', 'Outside / park'],
  },
  {
    key: 'equipment',
    label: 'Equipment',
    prompt: () => 'What equipment do you have there? Pick everything you’ve got.',
    options: ['Nothing', 'Dumbbells', 'Pull-up bar', 'Resistance bands', 'Bench', 'Kettlebell', 'Barbell & rack'],
    multi: true,
    when: (a) => /home|outside|park/i.test(str(a, 'trainingSpot')),
    react: (v) => (/nothing/i.test(v) ? 'Bodyweight it is. You can get really strong with zero equipment. ' : 'Perfect, I’ll use those. '),
  },
  {
    key: 'fitnessGoal',
    label: 'Fitness goal',
    prompt: () => 'What’s your main fitness goal?',
    options: ['Build muscle', 'Build muscle & stay lean', 'Get lean & vascular', 'Lose fat', 'Get stronger', 'Get more athletic', 'Just be healthier'],
    react: (v) => (/lean|vascular/i.test(v) ? 'Love it. Lean and vascular comes from muscle plus low body fat, so we’ll dial in both. ' : 'Got it. '),
  },
  {
    key: 'weight',
    label: 'Weight',
    prompt: () =>
      'Now I need a few numbers so your diet is exact, not a guess. How much do you weigh right now? Type the number, like 165 (or 75 kg). It stays private: it’s only used to work out your calories, protein, carbs and fat.',
    freeText: true,
    numeric: true,
    placeholder: 'e.g. 165',
    options: ['Rather not say'],
    check: checkWeight,
    react: (v) => (parseWeightLb(v) ? 'Got it. ' : 'No problem. Your diet will use portion sizes instead of exact numbers. '),
  },
  {
    key: 'height',
    label: 'Height',
    prompt: () => 'How tall are you? Like 5’10 or 178 cm.',
    freeText: true,
    numeric: true,
    placeholder: 'e.g. 5’10',
    options: ['Rather not say'],
    check: checkHeight,
    when: (a) => !!parseWeightLb(str(a, 'weight')),
  },
  {
    key: 'bodyFat',
    label: 'Body fat',
    prompt: () => 'Do you know your body fat percentage? A gym scale, a DEXA scan or a trainer can tell you. If not, no worries.',
    freeText: true,
    numeric: true,
    placeholder: 'e.g. 15%',
    options: ['Not sure'],
    check: checkBodyFat,
    when: (a) => !!parseWeightLb(str(a, 'weight')),
  },
  {
    key: 'trainingDays',
    label: 'Days a week',
    prompt: () => 'Realistically, how many days a week can you train? Be honest. A plan you actually follow beats a perfect one.',
    options: ['2', '3', '4', '5', '6'],
  },
  {
    key: 'sessionTime',
    label: 'Workout length',
    prompt: () => 'How long can each workout be?',
    options: ['20 min', '30–45 min', '60 min', '90 min'],
  },
  {
    key: 'injuries',
    label: 'Injuries',
    prompt: () => 'Any injuries or pain I should plan around?',
    options: ['None', 'Knees', 'Lower back', 'Shoulders', 'Wrists'],
    multi: true,
    react: (v) => (/^none$/i.test(v) ? 'Great. ' : 'Thanks for telling me. I’ll swap out anything that usually aggravates that. '),
  },

  {
    key: 'gymExtras',
    label: 'Gym has',
    prompt: () => 'Does your gym have any of these? A pool and a sauna are great for recovery, so I’ll use them if you’ve got them.',
    options: ['Pool', 'Sauna', 'StairMaster', 'Treadmill / track', 'Bikes or rower', 'None of these'],
    multi: true,
    when: (a) => /gym|both/i.test(str(a, 'trainingSpot')),
    react: (v) => (/pool|sauna/i.test(v) ? 'Nice setup. ' : 'Got it. '),
  },
  {
    key: 'cardio',
    label: 'Cardio I like',
    prompt: () => 'What cardio do you actually like doing? Pick everything, or add your own. I’ll build your week around it.',
    options: ['StairMaster', 'Running', 'Swimming', 'Incline walking', 'Biking', 'Jump rope', 'Sports', 'I don’t like cardio'],
    multi: true,
    react: (v) => (/don.?t like/i.test(v) ? 'Fair. I’ll keep it to walking and steps; it still counts. ' : 'Perfect, that’s going in your plan. '),
  },

  // ── Food ──
  {
    key: 'eating',
    label: 'Eating style',
    prompt: () => 'Now food. How would you describe the way you eat right now?',
    options: ['I skip meals', 'Lots of fast food', 'Pretty balanced', 'I track what I eat'],
    react: (v) => (/balanced|track/i.test(v) ? 'Nice, good foundation. ' : 'No judgment, that’s what we’re here for. '),
  },
  {
    key: 'usualFood',
    label: 'Usually eats',
    prompt: () => 'Walk me through what you usually eat in a day: breakfast, lunch, dinner and snacks. The more detail, the better your plan.',
    freeText: true,
    placeholder: 'e.g. skip breakfast, school lunch, chips, pasta for dinner, soda',
    options: ['I skip breakfast', 'School lunch', 'Lots of fast food', 'Mostly home-cooked', 'Lots of snacks & soda'],
    react: () => 'That helps a lot. ',
  },
  {
    key: 'dietStyle',
    label: 'Diet',
    prompt: () => 'Do you eat everything, or is there anything you don’t eat?',
    options: ['I eat everything', 'No pork', 'Halal', 'Vegetarian', 'Vegan', 'No dairy', 'No gluten'],
    multi: true,
  },
  {
    key: 'avoidFoods',
    label: 'Won’t eat',
    prompt: () => 'Any foods you hate or are allergic to? I’ll keep them off your plan.',
    freeText: true,
    placeholder: 'e.g. mushrooms, shellfish allergy',
    options: ['None', 'Eggs', 'Fish', 'Nuts', 'Peanuts', 'Dairy'],
  },
  {
    key: 'cooking',
    label: 'Food made by',
    prompt: () => 'Who makes most of your food?',
    options: ['My family cooks', 'I cook for myself', 'I mostly buy food', 'A mix'],
  },
  {
    key: 'budget',
    label: 'Food budget',
    prompt: () => 'About how much can you spend on food a week?',
    options: ['Under $40', '$40–80', '$80+', 'Not sure'],
    when: (a) => !/family/i.test(str(a, 'cooking')),
  },
  {
    key: 'water',
    label: 'Water a day',
    prompt: () => 'How much water do you drink a day?',
    options: ['Barely any', '1–3 glasses', '4–7 glasses', '8+ glasses'],
  },
  // ── Mindset ──
  {
    key: 'focusAreas',
    label: 'Working on',
    prompt: () => 'Almost done. Besides fitness and food, what else do you want to improve? Pick as many as you want.',
    options: ['Looks', 'Sleep', 'Focus', 'Mindset', 'Screen time', 'Confidence', 'Social', 'Money', 'Grades'],
    multi: true,
    react: (v) => (/looks/i.test(v) ? 'Great picks. A few quick ones about your skin and hair so I can build your looks routine. ' : 'Great picks. '),
  },
  // ── Looks (only if picked) ──
  {
    key: 'skinType',
    label: 'Skin type',
    prompt: () => 'What’s your skin like by midday? Shiny all over is oily, tight or flaky is dry, shiny only on the forehead and nose is combination.',
    options: [...SKIN_TYPES],
    when: wantsLooks,
  },
  {
    key: 'skinConcerns',
    label: 'Skin concerns',
    prompt: () => 'Anything you want to fix with your skin?',
    options: SKIN_CONCERNS,
    multi: true,
    when: wantsLooks,
  },
  {
    key: 'hairType',
    label: 'Hair type',
    prompt: () => 'What’s your hair type?',
    options: [...HAIR_TYPES],
    when: wantsLooks,
  },
  {
    key: 'hairConcerns',
    label: 'Hair concerns',
    prompt: () => 'Any hair or scalp problems?',
    options: HAIR_CONCERNS,
    multi: true,
    when: wantsLooks,
  },
  {
    key: 'facialHair',
    label: 'Facial hair',
    prompt: () => 'And facial hair?',
    options: FACIAL_HAIR,
    when: wantsLooks,
  },
  {
    key: 'looksEffort',
    label: 'Looks: how far',
    prompt: () => 'Real question: how far do you want to take your looks right now?',
    options: LOOKS_EFFORT,
    when: wantsLooks,
    react: (v) => (/all in/i.test(v) ? 'Say less. Let’s build the full glow-up. ' : 'Got it. '),
  },
  {
    key: 'looksWilling',
    label: 'Up for',
    prompt: () => 'What are you up for? Pick everything you’d actually do.',
    options: LOOKS_WILLING,
    multi: true,
    when: wantsLooks,
  },
  {
    key: 'sunTan',
    label: 'Tan',
    prompt: () => 'Are you tan, or do you barely go outside? Want more color?',
    options: SUN_TAN,
    when: wantsLooks,
  },
  {
    key: 'sunReact',
    label: 'In the sun',
    prompt: () => 'What does your skin do in the sun?',
    options: SUN_REACT,
    when: wantsLooks,
  },
  {
    key: 'veins',
    label: 'Wrist veins',
    prompt: () =>
      'Now color theory, so I can tell you which colors make you look best. Look at the veins on the inside of your wrist in daylight. What color are they?',
    options: VEINS,
    when: wantsLooks,
  },
  {
    key: 'hairColor',
    label: 'Hair color',
    prompt: () => 'Natural hair color?',
    options: HAIR_COLORS,
    when: wantsLooks,
  },
  {
    key: 'eyeColor',
    label: 'Eye color',
    prompt: () => 'Eye color?',
    options: EYE_COLORS,
    when: wantsLooks,
  },
  {
    key: 'scent',
    label: 'Scent',
    prompt: () => 'Last looks one: what kind of scent fits you? I’ll match a cologne, body wash and lotion to it.',
    options: SCENTS,
    when: wantsLooks,
    react: () => 'Got it. Your Looks page will be built around all of this. ',
  },
  {
    key: 'obstacle',
    label: 'Usually quits because',
    prompt: () => 'Real talk: what usually makes you quit when you start something like this?',
    options: ['I lose motivation', 'No time', 'I don’t know what to do', 'I get bored', 'People around me'],
    react: (v) =>
      /know what/i.test(v)
        ? 'That’s exactly what the plan fixes. '
        : /time/i.test(v)
          ? 'Your workouts fit the time you gave me, so that’s handled. '
          : 'Streaks, XP and the leaderboard are built for exactly that. ',
  },
  {
    key: 'bigGoal',
    label: '90-day goal',
    prompt: () => 'Last one. 90 days from now, what’s the one thing you want to be different?',
    freeText: true,
    placeholder: 'e.g. Lose 10 lbs and stop staying up till 3am',
  },
];

/** The questions that apply, given the answers so far. */
export function activeQuestions(a: Answers): CoachQuestion[] {
  return COACH_QUESTIONS.filter((q) => !q.when || q.when(a));
}

/** Label + answer pairs for showing a check-in on the profile. */
export function answerRows(a: Answers): { label: string; value: string }[] {
  return COACH_QUESTIONS.filter((q) => a[q.key] !== undefined && (!q.when || q.when(a))).map((q) => ({
    label: q.label,
    value: list(a, q.key).join(', '),
  }));
}

export const GYM_PROOF = 'Are you at the gym? Snap a photo to earn your XP.';
export const WATER_PROOF = 'Show us your water bottle to earn your XP.';

/** Suggest photo proof for habits that are easy to show in a picture. */
export function suggestProof(title: string): string | undefined {
  const t = title.toLowerCase();
  if (/gym|workout|lift|train|run|exercise/.test(t)) return GYM_PROOF;
  if (/water|hydrat/.test(t)) return WATER_PROOF;
  return undefined;
}

type HabitSeed = { title: string; icon: string; difficulty: Difficulty; proofPrompt?: string };

/** Extra habits the weekly review can offer when someone asks to be pushed harder. */
export const STRETCH_HABITS: HabitSeed[] = [
  { title: 'Wake up before 7am', icon: 'sunny-outline', difficulty: 'hard' },
  { title: '10 min of stretching', icon: 'body-outline', difficulty: 'easy' },
  { title: 'Read 10 pages', icon: 'book-outline', difficulty: 'medium' },
  { title: 'No sugar today', icon: 'nutrition-outline', difficulty: 'hard' },
  { title: '10,000 steps', icon: 'footsteps-outline', difficulty: 'medium' },
  { title: 'Cold shower', icon: 'snow-outline', difficulty: 'medium' },
];

/** Ideas shown on an empty Track tab. Tapping one only fills in the form. */
export const HABIT_IDEAS = ['Drink 8 glasses of water', 'Go to the gym', 'In bed by 11pm', 'Read 10 pages', 'No phone for the first hour'];
export const GOAL_IDEAS = ['Bench 135 lb', 'Run a mile under 8 min', 'Sleep 8 hours for 30 days', 'Lose 10 lb'];
