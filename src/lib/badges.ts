import type { IconName } from '../components/ui';

/**
 * Every badge. The server decides who has which (public.badges_of in the
 * social migration); this list gives each key its name, icon and how to earn it.
 */
export type Badge = { key: string; title: string; how: string; icon: IconName; color: string };

/** Goals left the app, so these only show for people who already have them. */
const RETIRED = ['goal_1', 'goal_5'];

export const BADGES: Badge[] = [
  { key: 'first_step', title: 'First Step', how: 'Complete your first habit', icon: 'footsteps', color: '#8DB8FF' },
  { key: 'streak_3', title: 'Warming Up', how: 'Reach a 3-day streak', icon: 'flame-outline', color: '#FF9548' },
  { key: 'streak_7', title: 'On Fire', how: 'Reach a 7-day streak', icon: 'flame', color: '#FF7A45' },
  { key: 'streak_30', title: 'Unstoppable', how: 'Reach a 30-day streak', icon: 'bonfire', color: '#FF5C5C' },
  { key: 'streak_100', title: 'Phantom Mode', how: 'Reach a 100-day streak', icon: 'infinite', color: '#B58CFF' },
  { key: 'perfect_1', title: 'Perfect Day', how: 'Finish every habit in one day', icon: 'checkmark-done-circle', color: '#3DDC97' },
  { key: 'perfect_10', title: 'Perfectionist', how: 'Have 10 perfect days', icon: 'ribbon', color: '#3DDC97' },
  { key: 'workout_1', title: 'Gym Rat', how: 'Log your first workout', icon: 'barbell', color: '#FF9548' },
  { key: 'workout_25', title: 'Iron Will', how: 'Log 25 workouts', icon: 'fitness', color: '#FF9548' },
  { key: 'workout_100', title: 'Built Different', how: 'Log 100 workouts', icon: 'body', color: '#FF5C5C' },
  { key: 'quest_1', title: 'Adventurer', how: 'Finish a weekly quest', icon: 'flag', color: '#FFCB57' },
  { key: 'quest_5', title: 'Questmaster', how: 'Finish 5 weekly quests', icon: 'compass', color: '#FFCB57' },
  { key: 'goal_1', title: 'Goal Getter', how: 'Complete a goal', icon: 'trophy', color: '#FFCB57' },
  { key: 'goal_5', title: 'Big Dreamer', how: 'Complete 5 goals', icon: 'rocket', color: '#B58CFF' },
  { key: 'review_4', title: 'Self-Aware', how: 'Do 4 Sunday check-ins', icon: 'calendar', color: '#43D2F5' },
  { key: 'friend_1', title: 'Squad Up', how: 'Add your first friend', icon: 'people', color: '#43D2F5' },
  { key: 'friend_5', title: 'Crew', how: 'Have 5 friends', icon: 'people-circle', color: '#43D2F5' },
  { key: 'proof_10', title: 'Receipts', how: 'Prove 10 things with a photo', icon: 'camera', color: '#8DB8FF' },
  { key: 'progress_4', title: 'Glow-Up Diary', how: 'Take 4 progress photos', icon: 'images', color: '#B58CFF' },
  { key: 'crew_1', title: 'Crew Goals', how: 'Hit a weekly goal with your crew', icon: 'people', color: '#43D2F5' },
  { key: 'crew_4', title: 'Ride or Die', how: 'Hit 4 weekly crew goals', icon: 'shield', color: '#43D2F5' },
  { key: 'challenge_1', title: 'Challenger', how: 'Win a friend challenge', icon: 'flash', color: '#FF7A45' },
  { key: 'challenge_5', title: 'On a Roll', how: 'Win 5 friend challenges', icon: 'flame', color: '#FF5C5C' },
  { key: 'community_1', title: 'Team Player', how: 'Help the community hit its weekly goal', icon: 'globe', color: '#3DDC97' },
  { key: 'community_4', title: 'Pillar', how: 'Help hit 4 community goals', icon: 'earth', color: '#3DDC97' },
  { key: 'lockin_1', title: 'Locked In', how: 'Finish a 30-day Lock In', icon: 'lock-closed', color: '#43D2F5' },
  { key: 'lockin_3', title: 'No Days Wasted', how: 'Finish 3 Lock Ins', icon: 'key', color: '#B58CFF' },
  { key: 'boss_1', title: 'Boss Slayer', how: 'Beat your first boss', icon: 'skull-outline', color: '#FF5C5C' },
  { key: 'boss_10', title: 'Final Form', how: 'Beat 10 bosses', icon: 'flash', color: '#B58CFF' },
  { key: 'rank_gold', title: 'Golden', how: 'Reach Gold rank', icon: 'medal', color: '#F0C23B' },
  { key: 'rank_diamond', title: 'Diamond Hands', how: 'Reach Diamond rank', icon: 'diamond', color: '#72C6FF' },
  { key: 'rank_phantom', title: 'Phantom', how: 'Reach Phantom rank', icon: 'skull', color: '#5B8CFF' },
];

export const badgeFor = (key: string) => BADGES.find((b) => b.key === key);

/** The badges to show someone: everything they can still earn, plus what they have. */
export const badgesFor = (earned: string[]) => BADGES.filter((b) => !RETIRED.includes(b.key) || earned.includes(b.key));
