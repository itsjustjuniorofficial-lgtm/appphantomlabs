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

export type CheckIn = {
  sleep: string;
  eating: string;
  workouts: string;
  trainingSpot: string;
  focusAreas: string[];
  bigGoal: string;
  completedAt: string; // ISO
};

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

export type WorkoutDay = { day: string; focus: string; exercises: string[] };

export type Plan = {
  workout: WorkoutDay[];
  diet: { headline: string; rules: string[]; sampleDay: { meal: string; idea: string }[] };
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
