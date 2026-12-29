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
