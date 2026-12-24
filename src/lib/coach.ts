import { list, str, type Answers } from './plan/answers';
import { checkBodyFat, checkHeight, checkWeight, parseWeightLb } from './plan/macros';
import type { Difficulty } from './types';

/**
 * The Phantom Coach check-in. The first one only asks what the plan can't be
 * built without (6 taps, 7 at home). Everything else is optional and asked
 * where it matters: Gym and Diet have their own short parts, sleep times are
 * asked on the sleep page, and Looks has a form (components/LooksBits.tsx).
 * The plan is built from the answers in src/lib/plan.
 */
export type CheckInPart = 'start' | 'gym' | 'diet' | 'sleep';

export type CoachQuestion = {
  key: string;
  part: CheckInPart;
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

const atGym = (a: Answers) => /gym|both/i.test(str(a, 'trainingSpot'));
const gaveWeight = (a: Answers) => !!parseWeightLb(str(a, 'weight'));

export const COACH_QUESTIONS: CoachQuestion[] = [
  // ── The first check-in ──
  {
    key: 'fitnessGoal',
    part: 'start',
    label: 'Fitness goal',
    prompt: () => 'What’s your main goal?',
    options: ['Build muscle', 'Build muscle & stay lean', 'Get lean & vascular', 'Lose fat', 'Get stronger', 'Get more athletic', 'Just be healthier'],
    react: () => 'Love it. ',
  },
  {
    key: 'experience',
    part: 'start',
    label: 'Training for',
    prompt: () => 'How long have you been working out?',
    options: ['Just starting', 'Under 6 months', '6 months – 2 years', '2+ years'],
    react: (v) => (/just starting/i.test(v) ? 'All good, everyone starts at zero. ' : 'Good, we can build on that. '),
  },
  {
    key: 'trainingSpot',
    part: 'start',
    label: 'Trains at',
    prompt: () => 'Where are you going to train?',
    options: ['Gym', 'At home', 'Both', 'Outside / park'],
  },
  {
    key: 'equipment',
    part: 'start',
    label: 'Equipment',
    prompt: () => 'What do you have to train with? Pick everything you’ve got.',
    options: ['Nothing', 'Dumbbells', 'Pull-up bar', 'Resistance bands', 'Bench', 'Kettlebell', 'Barbell & rack'],
    multi: true,
    when: (a) => /home|outside|park/i.test(str(a, 'trainingSpot')),
    react: (v) => (/nothing/i.test(v) ? 'Bodyweight it is. You can get really strong with zero equipment. ' : 'Perfect, I’ll use those. '),
  },
  {
    key: 'trainingDays',
    part: 'start',
    label: 'Days a week',
    prompt: () => 'How many days a week can you really train?',
    options: ['2', '3', '4', '5', '6'],
  },
  {
    key: 'injuries',
    part: 'start',
    label: 'Injuries',
    prompt: () => 'Any injuries or pain I should plan around?',
    options: ['None', 'Knees', 'Lower back', 'Shoulders', 'Wrists'],
    multi: true,
    react: (v) => (/^none$/i.test(v) ? 'Great. ' : 'Thanks for telling me. I’ll swap out anything that usually aggravates that. '),
  },
  {
    key: 'dietStyle',
    part: 'start',
    label: 'Doesn’t eat',
    prompt: () => 'Last one: anything you don’t eat or are allergic to?',
    options: ['I eat everything', 'No nuts or peanuts', 'No dairy', 'No eggs', 'No fish or shellfish', 'No gluten', 'No pork', 'Halal', 'Vegetarian', 'Vegan'],
    multi: true,
  },

  // ── Gym details (Gym page) ──
  {
    key: 'sessionTime',
    part: 'gym',
    label: 'Workout length',
    prompt: () => 'How long can each workout be?',
    options: ['20 min', '30–45 min', '60 min', '90 min'],
  },
  {
    key: 'gymExtras',
    part: 'gym',
    label: 'Gym has',
    prompt: () => 'Does your gym have any of these?',
    options: ['Pool', 'Sauna', 'StairMaster', 'Treadmill / track', 'Bikes or rower', 'None of these'],
    multi: true,
    when: atGym,
    react: (v) => (/pool|sauna/i.test(v) ? 'Nice setup. ' : 'Got it. '),
  },
  {
    key: 'cardio',
    part: 'gym',
    label: 'Cardio I like',
    prompt: () => 'What cardio do you actually like? Pick everything, or add your own.',
    options: ['StairMaster', 'Running', 'Swimming', 'Incline walking', 'Biking', 'Jump rope', 'Sports', 'I don’t like cardio'],
    multi: true,
    react: (v) => (/don.?t like/i.test(v) ? 'Fair. I’ll keep it to walking and steps; it still counts. ' : 'Perfect, that’s going in your plan. '),
  },

  // ── Diet numbers (Diet page) ──
  {
    key: 'weight',
    part: 'diet',
    label: 'Weight',
    prompt: () =>
      'How much do you weigh right now? Type the number, like 165 (or 75 kg). It stays private: it’s only used to work out your calories, protein, carbs and fat.',
    freeText: true,
    numeric: true,
    placeholder: 'e.g. 165',
    options: ['Rather not say'],
    check: checkWeight,
    react: (v) => (parseWeightLb(v) ? 'Got it. ' : 'No problem. Your diet will use portion sizes instead of exact numbers. '),
  },
  {
    key: 'height',
    part: 'diet',
    label: 'Height',
    prompt: () => 'How tall are you? Like 5’10 or 178 cm.',
    freeText: true,
    numeric: true,
    placeholder: 'e.g. 5’10',
    options: ['Rather not say'],
    check: checkHeight,
    when: gaveWeight,
  },
  {
    key: 'bodyFat',
    part: 'diet',
    label: 'Body fat',
    prompt: () => 'Do you know your body fat percentage? If not, no worries.',
    freeText: true,
    numeric: true,
    placeholder: 'e.g. 15%',
    options: ['Not sure'],
    check: checkBodyFat,
    when: gaveWeight,
  },
  {
    key: 'avoidFoods',
    part: 'diet',
    label: 'Won’t eat',
    prompt: () => 'Any other foods you hate or are allergic to? I’ll keep them off your plan.',
    freeText: true,
    placeholder: 'e.g. mushrooms, soy',
    options: ['None'],
  },
  {
    key: 'cooking',
    part: 'diet',
    label: 'Food made by',
    prompt: () => 'Who makes most of your food?',
    options: ['My family cooks', 'I cook for myself', 'I mostly buy food', 'A mix'],
  },
  {
    key: 'budget',
    part: 'diet',
    label: 'Food budget',
    prompt: () => 'About how much can you spend on food a week?',
    options: ['Under $40', '$40–80', '$80+', 'Not sure'],
    when: (a) => !/family/i.test(str(a, 'cooking')),
  },

  // ── Sleep times (Looks → Sleep) ──
  {
    key: 'bedtime',
    part: 'sleep',
    label: 'Falls asleep',
    prompt: () => 'What time do you actually fall asleep on a school or work night?',
    options: ['Before 10pm', '10–11pm', '11pm–12am', '12–1am', 'After 1am'],
    react: (v) => (/12|after 1|1am|2am|3am/i.test(v) ? 'Late nights, got it. We’ll fix that gradually. ' : 'Nice. '),
  },
  {
    key: 'wakeTime',
    part: 'sleep',
    label: 'Wakes up',
    prompt: () => 'And what time do you have to wake up?',
    options: ['Before 6am', '6–7am', '7–8am', 'After 8am'],
  },
];

/** What the coach says before the first question of each part, and once it's done. */
export const PART_TEXT: Record<CheckInPart, { hello: (name: string) => string; done: string; button: string; title: string }> = {
  start: {
    hello: (n) => `Hey ${n}, I’m your Phantom Coach. A few quick taps and your plan is ready. `,
    done: 'Done. Your food plan is ready, and there’s a suggested workout week on the Gym page if you don’t want to make your own. Next, add your first habits on Track.',
    button: 'See my plan',
    title: 'Check-in',
  },
  gym: { hello: () => 'Let’s make your suggested workouts fit you. ', done: 'That’s it. I’ll update your suggested week. The workouts you made stay as they are.', button: 'Update my plan', title: 'Gym details' },
  diet: { hello: () => 'Let’s get your numbers right. ', done: 'That’s it. I’ll work out your numbers.', button: 'Update my plan', title: 'Diet numbers' },
  sleep: { hello: () => 'Two quick ones. ', done: 'That’s it. I’ll update your sleep plan.', button: 'Update my plan', title: 'Sleep times' },
};

/** The questions in a part that apply, given the answers so far. */
export function activeQuestions(a: Answers, part: CheckInPart = 'start'): CoachQuestion[] {
  return COACH_QUESTIONS.filter((q) => q.part === part && (!q.when || q.when(a)));
}

/** True if someone has never answered a question in this part. */
export function partIsNew(a: Answers | null | undefined, part: CheckInPart): boolean {
  return !COACH_QUESTIONS.some((q) => q.part === part && a?.[q.key] !== undefined);
}

/**
 * New answers on top of the old ones, so redoing one part keeps the rest.
 * Answers that no longer make sense (equipment once you train at a gym) go.
 */
export function mergeAnswers(old: Answers | null | undefined, fresh: Answers): Answers {
  const all: Answers = { ...old, ...fresh };
  // "How often do you work out?" used to be its own question.
  if (fresh.experience !== undefined) delete all.workouts;
  for (const q of COACH_QUESTIONS) if (all[q.key] !== undefined && q.when && !q.when(all)) delete all[q.key];
  return all;
}

/** Questions the check-in used to ask. Old answers still show on the profile. */
const RETIRED_LABELS: Record<string, string> = {
  goalWhy: 'Why I started',
  sleep: 'Sleep (hours)',
  workouts: 'Works out',
  currentRoutine: 'Current workouts',
  eating: 'Eating style',
  usualFood: 'Usually eats',
  water: 'Water a day',
  focusAreas: 'Working on',
  obstacle: 'Usually quits because',
  bigGoal: '90-day goal',
};

/** Label + answer pairs for showing a check-in on the profile. */
export function answerRows(a: Answers): { label: string; value: string }[] {
  const labels: [string, string][] = [...COACH_QUESTIONS.map((q): [string, string] => [q.key, q.label]), ...Object.entries(RETIRED_LABELS)];
  return labels.map(([key, label]) => ({ label, value: list(a, key).join(', ') })).filter((r) => r.value);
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
