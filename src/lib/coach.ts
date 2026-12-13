import type { CheckIn, Difficulty, Goal, Habit, Plan, WorkoutDay } from './types';
import { uid } from './uid';

/**
 * The onboarding coach. For now the questions are scripted and the plan is
 * built by rules below. Later this is where a real AI model plugs in (through
 * a backend, so the API key never ships inside the app).
 */
export type CoachQuestion = {
  key: keyof Omit<CheckIn, 'completedAt'>;
  prompt: (name: string) => string;
  options?: string[];
  multi?: boolean;
  freeText?: boolean;
  placeholder?: string;
};

export const COACH_QUESTIONS: CoachQuestion[] = [
  {
    key: 'sleep',
    prompt: (n) => `Hey ${n}. I'm your Phantom coach. Let's see where you're starting from. How many hours do you usually sleep a night?`,
    options: ['Under 5', '5–6', '7–8', '9+'],
  },
  {
    key: 'eating',
    prompt: () => 'How would you describe the way you eat right now?',
    options: ['I skip meals', 'Lots of fast food', 'Pretty balanced', 'I track what I eat'],
  },
  {
    key: 'workouts',
    prompt: () => 'How often do you work out?',
    options: ['Never', '1–2x a week', '3–4x a week', '5+ a week'],
  },
  {
    key: 'trainingSpot',
    prompt: () => 'Where would you train?',
    options: ['Gym', 'At home', 'Both'],
  },
  {
    key: 'focusAreas',
    prompt: () => 'What do you want to improve? Pick as many as you want.',
    options: ['Sleep', 'Fitness', 'Nutrition', 'Focus', 'Mindset', 'Screen time', 'Social', 'Money'],
    multi: true,
  },
  {
    key: 'bigGoal',
    prompt: () => "Last one. 90 days from now, what's the one thing you want to be different?",
    freeText: true,
    placeholder: 'e.g. Lose 10 lbs and stop staying up till 3am',
  },
];

type HabitSeed = { title: string; icon: string; difficulty: Difficulty; proofPrompt?: string };

export const GYM_PROOF = 'Are you at the gym? Snap a photo to earn your XP.';
export const WATER_PROOF = 'Show us your water bottle to earn your XP.';

/** Suggest photo proof for habits that are easy to show in a picture. */
export function suggestProof(title: string): string | undefined {
  const t = title.toLowerCase();
  if (/gym|workout|lift|train|run|exercise/.test(t)) return GYM_PROOF;
  if (/water|hydrat/.test(t)) return WATER_PROOF;
  return undefined;
}

export function habitFrom(seed: HabitSeed): Habit {
  return { ...seed, id: uid(), completions: [], createdAt: new Date().toISOString() };
}

export function buildStarterHabits(c: CheckIn): Habit[] {
  const seeds: HabitSeed[] = [];
  const wants = (a: string) => c.focusAreas.includes(a);

  if (c.sleep === 'Under 5' || c.sleep === '5–6' || wants('Sleep')) {
    seeds.push({ title: 'In bed by 11pm', icon: 'moon-outline', difficulty: 'medium' });
  }
  if (c.workouts === 'Never' || c.workouts === '1–2x a week') {
    seeds.push({ title: 'Move for 20 minutes', icon: 'walk-outline', difficulty: 'medium' });
  } else {
    seeds.push({ title: "Finish today's workout", icon: 'barbell-outline', difficulty: 'hard', proofPrompt: GYM_PROOF });
  }
  seeds.push({ title: 'Drink 8 glasses of water', icon: 'water-outline', difficulty: 'easy', proofPrompt: WATER_PROOF });
  if (c.eating === 'I skip meals' || c.eating === 'Lots of fast food' || wants('Nutrition')) {
    seeds.push({ title: 'Eat 3 real meals', icon: 'restaurant-outline', difficulty: 'medium' });
  }
  if (wants('Focus')) seeds.push({ title: '45 min of deep work', icon: 'timer-outline', difficulty: 'hard' });
  if (wants('Mindset')) seeds.push({ title: 'Journal for 5 minutes', icon: 'create-outline', difficulty: 'easy' });
  if (wants('Screen time')) seeds.push({ title: 'Under 2h of social media', icon: 'phone-portrait-outline', difficulty: 'hard' });
  if (wants('Social')) seeds.push({ title: 'Reach out to one person', icon: 'chatbubble-outline', difficulty: 'easy' });
  if (wants('Money')) seeds.push({ title: 'Log what I spent', icon: 'wallet-outline', difficulty: 'easy' });

  return seeds.slice(0, 6).map(habitFrom);
}

export function buildStarterGoal(c: CheckIn): Goal {
  const title = c.bigGoal.trim() || 'Become a better version of myself in 90 days';
  return {
    id: uid(),
    title,
    why: 'Set during your first check-in.',
    createdAt: new Date().toISOString(),
    milestones: ['Hit a 7-day streak on any habit', 'Make it to day 30', 'Make it to day 60', 'Day 90: look back at how far you came'].map(
      (t) => ({ id: uid(), title: t, done: false })
    ),
  };
}

/** Extra habits the weekly review can offer when someone wants to push harder. */
export const STRETCH_HABITS: HabitSeed[] = [
  { title: 'Wake up before 7am', icon: 'sunny-outline', difficulty: 'hard' },
  { title: '10 min of stretching', icon: 'body-outline', difficulty: 'easy' },
  { title: 'Read 10 pages', icon: 'book-outline', difficulty: 'medium' },
  { title: 'No sugar today', icon: 'nutrition-outline', difficulty: 'hard' },
  { title: '10,000 steps', icon: 'footsteps-outline', difficulty: 'medium' },
  { title: 'Cold shower', icon: 'snow-outline', difficulty: 'medium' },
];

const GYM_SPLIT: WorkoutDay[] = [
  { day: 'Mon', focus: 'Push', exercises: ['Bench press 4×8', 'Overhead press 3×10', 'Incline DB press 3×10', 'Triceps pushdown 3×12'] },
  { day: 'Tue', focus: 'Pull', exercises: ['Lat pulldown 4×10', 'Barbell row 4×8', 'Face pulls 3×15', 'Biceps curl 3×12'] },
  { day: 'Wed', focus: 'Recovery', exercises: ['20–30 min walk', '10 min stretching'] },
  { day: 'Thu', focus: 'Legs', exercises: ['Squat 4×6', 'Romanian deadlift 3×8', 'Leg press 3×12', 'Calf raises 4×15'] },
  { day: 'Fri', focus: 'Upper', exercises: ['Pull-ups 4×max', 'DB bench 3×10', 'Cable row 3×12', 'Lateral raises 3×15'] },
  { day: 'Sat', focus: 'Conditioning', exercises: ['Intervals: 10× 30s hard / 60s easy', 'Core circuit 3 rounds'] },
  { day: 'Sun', focus: 'Rest', exercises: ['Full rest, sleep in, plan the week'] },
];

const HOME_SPLIT: WorkoutDay[] = [
  { day: 'Mon', focus: 'Full body A', exercises: ['Push-ups 4×max', 'Bodyweight squats 4×20', 'Plank 3×45s', 'Glute bridges 3×15'] },
  { day: 'Tue', focus: 'Cardio', exercises: ['25 min jog or brisk walk'] },
  {
    day: 'Wed',
    focus: 'Full body B',
    exercises: ['Pike push-ups 3×10', 'Reverse lunges 3×12/leg', 'Superman holds 3×30s', 'Mountain climbers 3×30s'],
  },
  { day: 'Thu', focus: 'Recovery', exercises: ['10 min mobility', 'Light walk'] },
  { day: 'Fri', focus: 'Full body A', exercises: ['Push-ups 4×max', 'Split squats 3×10/leg', 'Side plank 3×30s', 'Burpees 3×10'] },
  { day: 'Sat', focus: 'Long cardio', exercises: ['40 min walk, bike or hike'] },
  { day: 'Sun', focus: 'Rest', exercises: ['Full rest, sleep in, plan the week'] },
];

const STARTER_SPLIT: WorkoutDay[] = [
  { day: 'Mon', focus: 'Full body', exercises: ['Push-ups 3×8', 'Squats 3×12', 'Plank 3×20s'] },
  { day: 'Tue', focus: 'Walk', exercises: ['20 min walk'] },
  { day: 'Wed', focus: 'Rest', exercises: ['Stretch for 5 minutes'] },
  { day: 'Thu', focus: 'Full body', exercises: ['Incline push-ups 3×10', 'Lunges 3×8/leg', 'Glute bridges 3×12'] },
  { day: 'Fri', focus: 'Walk', exercises: ['20 min walk'] },
  { day: 'Sat', focus: 'Fun', exercises: ['Any sport or activity you enjoy'] },
  { day: 'Sun', focus: 'Rest', exercises: ['Full rest'] },
];

export function buildPlan(c: CheckIn): Plan {
  const beginner = c.workouts === 'Never';
  const workout = beginner ? STARTER_SPLIT : c.trainingSpot === 'At home' ? HOME_SPLIT : GYM_SPLIT;

  const rules: string[] = ['Protein in every meal', 'Water before coffee or soda', 'Fruit or veg with 2 meals a day'];
  if (c.eating === 'I skip meals') rules.unshift('Never skip breakfast: even something small');
  if (c.eating === 'Lots of fast food') rules.unshift('Fast food max 2x a week, then 1x');
  if (c.eating === 'I track what I eat') rules.push('Keep tracking: aim for consistency, not perfection');

  return {
    workout,
    diet: {
      headline: beginner ? 'Simple, steady fuel' : 'Fuel for training',
      rules,
      sampleDay: [
        { meal: 'Breakfast', idea: 'Eggs or Greek yogurt, fruit, toast' },
        { meal: 'Lunch', idea: 'Chicken or beans, rice, vegetables' },
        { meal: 'Snack', idea: 'Nuts, banana, protein shake' },
        { meal: 'Dinner', idea: 'Protein + potatoes or pasta + a vegetable' },
      ],
    },
  };
}
