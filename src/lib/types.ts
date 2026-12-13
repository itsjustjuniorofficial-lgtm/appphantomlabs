export type Difficulty = 'easy' | 'medium' | 'hard';

export const XP_BY_DIFFICULTY: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 35 };
export const XP_MILESTONE = 50;
export const XP_GOAL_COMPLETE = 200;
export const XP_PERFECT_DAY = 25;

export type User = { name: string; username: string; email: string };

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
  author: string;
  rank: string;
  text: string;
  ts: string;
  mine?: boolean;
};
