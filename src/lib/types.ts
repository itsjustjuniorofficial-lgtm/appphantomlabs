export type Difficulty = 'easy' | 'medium' | 'hard';

export const XP_BY_DIFFICULTY: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 35 };
export const XP_MILESTONE = 50;
export const XP_GOAL_COMPLETE = 200;
export const XP_PERFECT_DAY = 25;
export const XP_WEEKLY_REVIEW = 50;

/** How many times a habit can be checked/unchecked in one day before it locks. */
export const MAX_HABIT_CHANGES_PER_DAY = 3;

export const MIN_AGE = 13;

export type User = {
  id: string;
  name: string;
  username: string;
  email: string;
  birthdate: string; // YYYY-MM-DD
  avatarUri?: string;
  bio?: string;
  joined: string; // ISO date the account was created
};

/**
 * Answers from the coach check-in, keyed by question (see COACH_QUESTIONS).
 * A tapped option and a typed answer are both stored as text; multi-pick
 * questions store a list.
 */
export type CheckIn = { completedAt: string } & Record<string, string | string[]>;

export type Habit = {
  id: string;
  title: string;
  icon: string; // Ionicons name
  difficulty: Difficulty;
  completions: string[]; // YYYY-MM-DD
  createdAt: string;
  /** If set, completing the habit needs a photo taken with the camera. */
  proofPrompt?: string;
  /** Photo proof per day: YYYY-MM-DD -> image uri */
  proofs?: Record<string, string>;
};

export type Milestone = { id: string; title: string; done: boolean };

export type Goal = {
  id: string;
  title: string;
  why?: string;
  milestones: Milestone[];
  createdAt: string;
  completedAt?: string;
};

export type WorkoutDay = {
  day: string;
  focus: string;
  /** One line per exercise, e.g. "Goblet squat · 3 × 10–12 · rest 90s". */
  exercises: string[];
  warmup?: string;
  minutes?: number;
};

export type Meal = { meal: string; idea: string; protein?: number };

/** Daily targets in grams (calories in kcal), with the reason for each. */
export type Macros = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  why: { calories: string; protein: string; carbs: string; fat: string };
};

/** One food on the food list, per serving. */
export type FoodItem = { name: string; serving: string; protein: number; carbs: number; fat: number; calories: number; note?: string };
export type FoodGroup = { group: string; why: string; items: FoodItem[] };

export type Plan = {
  /** What the plan was built around, e.g. ["Build muscle", "4 days a week", "Gym"]. */
  basedOn?: string[];
  workout: WorkoutDay[];
  workoutNotes?: string[];
  /** Set when they switched to a ready-made routine (lib/plan/splits.ts); `previous` is their own week. */
  routine?: { id: string; name: string; previous: { workout: WorkoutDay[]; workoutNotes?: string[] } };
  diet: {
    headline: string;
    rules: string[];
    /** Kept for plans saved before meal days existed. */
    sampleDay: Meal[];
    proteinTarget?: string;
    waterTarget?: string;
    /** Exact daily targets. Only when they gave their weight. */
    macros?: Macros;
    /** Best foods by group (protein, carbs, fats, fruit, veg) with their numbers. */
    foods?: FoodGroup[];
    /** Why the targets and rules are what they are, for leaner and vascular goals. */
    leanNotes?: string[];
    /** `topUp`: what to add to reach the protein target that day. */
    days?: { name: string; meals: Meal[]; topUp?: string[] }[];
    /** Older plans only; new plans have `foods` instead. */
    shoppingList?: { section: string; items: string[] }[];
    swaps?: { instead: string; try: string }[];
    notes?: string[];
  };
  sleep?: { bedtime: string; wake?: string; tips: string[] };
};

export type XpEvent = { id: string; ts: string; amount: number; reason: string; ref?: string };

export type ChatMessage = {
  id: string;
  userId: string;
  author: string;
  avatarUri?: string;
  xp: number;
  text: string;
  ts: string;
  mine?: boolean;
  /** Posted through the Claude / ChatGPT connector. */
  viaAi?: boolean;
};

/** What anyone can see about a player. */
export type PublicProfile = {
  id: string;
  username: string;
  name: string;
  avatarUri?: string;
  bio: string;
  xp: number;
  joined: string;
};

export type WeeklyReview = {
  id: string;
  weekKey: string; // YYYY-MM-DD of the Monday
  completedAt: string;
  feeling: string;
  adjustment: string;
  note?: string;
  xpThisWeek: number;
  completionRate: number; // 0..1
  removedHabits: string[];
  addedHabits: string[];
};
