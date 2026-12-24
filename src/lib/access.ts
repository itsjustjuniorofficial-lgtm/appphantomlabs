import { Platform } from 'react-native';

/**
 * Plans and what each one unlocks. The database enforces the same rules
 * (public.feature_level, last set in supabase/migrations/20261222000000_connector.sql,
 * and FEATURE_LEVEL in supabase/functions/mcp/index.ts): change all three together.
 */
export type PlanKey = 'free' | 'basic' | 'plus' | 'pro';
export const LEVEL: Record<PlanKey, number> = { free: 0, basic: 1, plus: 2, pro: 3 };

export type Feature = 'connector' | 'ranks' | 'community' | 'quests' | 'progress' | 'recap' | 'diet' | 'looks' | 'coach_ai' | 'products';

/** The cheapest plan that includes each feature. */
export const FEATURE_PLAN: Record<Feature, PlanKey> = {
  connector: 'free',
  ranks: 'basic',
  community: 'basic',
  quests: 'basic',
  progress: 'basic',
  recap: 'basic',
  diet: 'basic',
  looks: 'basic',
  coach_ai: 'plus',
  products: 'plus',
};

export const FEATURE_NAME: Record<Feature, string> = {
  connector: 'Claude & ChatGPT connector',
  ranks: 'Ranks & friends',
  community: 'Community',
  quests: 'Weekly quests',
  progress: 'Progress photos',
  recap: 'Weekly recap card',
  diet: 'Your diet plan',
  looks: 'The Looks guide',
  coach_ai: 'The AI coach',
  products: 'Product picks',
};

export type Plan = { key: PlanKey; name: string; price: number; blurb: string; perks: string[] };

export const PLANS: Plan[] = [
  {
    key: 'free',
    name: 'Free',
    price: 0,
    blurb: 'The basics, forever.',
    perks: ['Habits, boss fights and your streak', 'Your gym routine and muscle ranks', 'Badges'],
  },
  {
    key: 'basic',
    name: 'Basic',
    price: 5,
    blurb: 'The full app, minus the AI.',
    perks: ['Everything in Free', 'Ranks, friends and friend challenges', 'Community chat, wins and crews', 'Diet plan and Looks guide', 'Weekly quests', 'Progress photos and weekly recap'],
  },
  {
    key: 'plus',
    name: 'Plus',
    price: 10,
    blurb: 'Your own AI coach.',
    perks: ['Everything in Basic', 'AI coach: 20 messages a day', 'Product picks for skin, hair and more'],
  },
  {
    key: 'pro',
    name: 'Pro',
    price: 15,
    blurb: 'Everything, first.',
    perks: ['Everything in Plus', 'AI photo feedback (coming soon)', 'New features before anyone else'],
  },
];

export const planInfo = (key: PlanKey) => PLANS.find((p) => p.key === key)!;

/** Your plan as stored on the server. */
export type Access = {
  plan: PlanKey;
  planExpiresAt?: string;
  trialEndsAt?: string;
  /** False until the plans SQL is run; then everything stays unlocked. */
  enabled: boolean;
};

export const NO_ACCESS_INFO: Access = { plan: 'free', enabled: false };

/** Your level right now: a paid plan that hasn't run out, or the trial. */
export function levelOf(a: Access, now = Date.now()): number {
  if (!a.enabled) return LEVEL.pro;
  const paid = a.planExpiresAt && new Date(a.planExpiresAt).getTime() > now ? LEVEL[a.plan] : 0;
  return Math.max(paid, inTrial(a, now) ? LEVEL.pro : 0);
}

export function inTrial(a: Access, now = Date.now()): boolean {
  return a.enabled && !!a.trialEndsAt && new Date(a.trialEndsAt).getTime() > now && !hasPaidPlan(a, now);
}

export function hasPaidPlan(a: Access, now = Date.now()): boolean {
  return a.plan !== 'free' && !!a.planExpiresAt && new Date(a.planExpiresAt).getTime() > now;
}

/** Days left in the trial, rounded up (0 when it's over). */
export function trialDaysLeft(a: Access, now = Date.now()): number {
  if (!a.trialEndsAt) return 0;
  return Math.max(0, Math.ceil((new Date(a.trialEndsAt).getTime() - now) / 86_400_000));
}

export function canUse(a: Access, f: Feature, now = Date.now()): boolean {
  return levelOf(a, now) >= LEVEL[FEATURE_PLAN[f]];
}

/** The name of the plan you're effectively on ("Free", "Plus", "Free trial"…). */
export function currentPlanName(a: Access, now = Date.now()): string {
  if (!a.enabled) return 'Early access';
  if (hasPaidPlan(a, now)) return planInfo(a.plan).name;
  return inTrial(a, now) ? 'Free trial' : 'Free';
}

/**
 * The phone apps can't show prices or point to plans until they can sell them
 * through Apple's and Google's own payments (App Store rule 3.1.1).
 */
export const SHOWS_PLANS = Platform.OS !== 'ios' && Platform.OS !== 'android';

/** A "locked:<feature>" error from the server becomes a friendly line. */
export function lockedMessage(message: string): string | null {
  const m = /locked:(\w+)/.exec(message);
  if (!m) return null;
  const f = m[1] as Feature;
  if (!SHOWS_PLANS) return `${FEATURE_NAME[f] ?? 'This'} isn’t part of your plan.`;
  const plan = FEATURE_PLAN[f] ? planInfo(FEATURE_PLAN[f]) : planInfo('basic');
  return `${FEATURE_NAME[f] ?? 'This'} is part of ${plan.name} ($${plan.price}/month). See plans on the You tab.`;
}
