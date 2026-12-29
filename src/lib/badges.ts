import type { IconName } from '../components/ui';

/**
 * Every badge. The server decides who has which (public.badges_of in the
 * social migration); this list gives each key its name, icon and how to earn it.
 */
export type Badge = { key: string; title: string; how: string; icon: IconName; color: string };

/** Goals left the app, so these only show for people who already have them. */
const RETIRED = ['goal_1', 'goal_5'];

export const BADGES: Badge[] = [
  { key: 'first_step', title: 'First Step', how: 'Complete your first habit', icon: 'footsteps', color: '#FFFFFF' },
  { key: 'streak_3', title: 'Warming Up', how: 'Reach a 3-day streak', icon: 'flame-outline', color: '#FFFFFF' },
  { key: 'streak_7', title: 'On Fire', how: 'Reach a 7-day streak', icon: 'flame', color: '#FFFFFF' },
  { key: 'streak_30', title: 'Unstoppable', how: 'Reach a 30-day streak', icon: 'bonfire', color: '#FFFFFF' },
  { key: 'streak_100', title: 'Phantom Mode', how: 'Reach a 100-day streak', icon: 'infinite', color: '#FFFFFF' },
  { key: 'perfect_1', title: 'Perfect Day', how: 'Finish every habit in one day', icon: 'checkmark-done-circle', color: '#FFFFFF' },
  { key: 'perfect_10', title: 'Perfectionist', how: 'Have 10 perfect days', icon: 'ribbon', color: '#FFFFFF' },
  { key: 'workout_1', title: 'Gym Rat', how: 'Log your first workout', icon: 'barbell', color: '#FFFFFF' },
  { key: 'workout_25', title: 'Iron Will', how: 'Log 25 workouts', icon: 'fitness', color: '#FFFFFF' },
  { key: 'workout_100', title: 'Built Different', how: 'Log 100 workouts', icon: 'body', color: '#FFFFFF' },
  { key: 'quest_1', title: 'Adventurer', how: 'Finish a weekly quest', icon: 'flag', color: '#FFFFFF' },
  { key: 'quest_5', title: 'Questmaster', how: 'Finish 5 weekly quests', icon: 'compass', color: '#FFFFFF' },
  { key: 'goal_1', title: 'Goal Getter', how: 'Complete a goal', icon: 'trophy', color: '#FFFFFF' },
  { key: 'goal_5', title: 'Big Dreamer', how: 'Complete 5 goals', icon: 'rocket', color: '#FFFFFF' },
  { key: 'review_4', title: 'Self-Aware', how: 'Do 4 Sunday check-ins', icon: 'calendar', color: '#FFFFFF' },
  { key: 'friend_1', title: 'Squad Up', how: 'Add your first friend', icon: 'people', color: '#FFFFFF' },
  { key: 'friend_5', title: 'Crew', how: 'Have 5 friends', icon: 'people-circle', color: '#FFFFFF' },
  { key: 'proof_10', title: 'Receipts', how: 'Prove 10 things with a photo', icon: 'camera', color: '#FFFFFF' },
  { key: 'progress_4', title: 'Glow-Up Diary', how: 'Take 4 progress photos', icon: 'images', color: '#FFFFFF' },
  { key: 'crew_1', title: 'Crew Goals', how: 'Hit a weekly goal with your crew', icon: 'people', color: '#FFFFFF' },
  { key: 'crew_4', title: 'Ride or Die', how: 'Hit 4 weekly crew goals', icon: 'shield', color: '#FFFFFF' },
  { key: 'challenge_1', title: 'Challenger', how: 'Win a friend challenge', icon: 'flash', color: '#FFFFFF' },
  { key: 'challenge_5', title: 'On a Roll', how: 'Win 5 friend challenges', icon: 'flame', color: '#FFFFFF' },
  { key: 'community_1', title: 'Team Player', how: 'Help the community hit its weekly goal', icon: 'globe', color: '#FFFFFF' },
  { key: 'community_4', title: 'Pillar', how: 'Help hit 4 community goals', icon: 'earth', color: '#FFFFFF' },
  { key: 'lockin_1', title: 'Locked In', how: 'Finish a 30-day Lock In', icon: 'lock-closed', color: '#FFFFFF' },
  { key: 'lockin_3', title: 'No Days Wasted', how: 'Finish 3 Lock Ins', icon: 'key', color: '#FFFFFF' },
  { key: 'boss_1', title: 'Boss Slayer', how: 'Beat your first boss', icon: 'skull-outline', color: '#FFFFFF' },
  { key: 'boss_10', title: 'Final Form', how: 'Beat 10 bosses', icon: 'flash', color: '#FFFFFF' },
  { key: 'rank_gold', title: 'Golden', how: 'Reach Gold rank', icon: 'medal', color: '#FFFFFF' },
  { key: 'rank_diamond', title: 'Diamond Hands', how: 'Reach Diamond rank', icon: 'diamond', color: '#FFFFFF' },
  { key: 'rank_phantom', title: 'Phantom', how: 'Reach Phantom rank', icon: 'skull', color: '#FFFFFF' },
];

export const badgeFor = (key: string) => BADGES.find((b) => b.key === key);

/** The badges to show someone: everything they can still earn, plus what they have. */
export const badgesFor = (earned: string[]) => BADGES.filter((b) => !RETIRED.includes(b.key) || earned.includes(b.key));
