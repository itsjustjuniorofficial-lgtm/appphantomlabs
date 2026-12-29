import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Share } from 'react-native';
import type { Days, Unit } from './challenges';

/** Your group: the shapes the app uses, its code, and the link you share. */

export const GROUP_MAX = 8;

export type Member = { id: string; username: string; avatarUri?: string; totalXp: number; /** From challenges, since Monday. */ weekXp: number };
export type Log = {
  id: string;
  user: string;
  amount: number;
  day: string;
  /** The push-up counter counted these. */
  camera: boolean;
  at: string;
  /** Friends didn't buy it, so it doesn't count. */
  struck: boolean;
  legit: number;
  no: number;
  /** Your vote. */
  mine: boolean | null;
};
export type Challenge = {
  id: string;
  preset: string | null;
  title: string;
  unit: Unit;
  target: number;
  xp: number;
  days: Days;
  everyone: boolean;
  by: string | null;
  createdAt: string;
  endsAt: string;
  /** Whoever finished first is on top, then by how much they did. */
  people: { id: string; total: number; finishedAt: string | null }[];
  logs: Log[];
};
export type Group = {
  id: string;
  name: string;
  code: string;
  teen: boolean;
  leader: string;
  members: Member[];
  lastWeek: { id: string; xp: number } | null;
  live: Challenge[];
  past: Challenge[];
  /** How many you've finished, and finished first. */
  finished: number;
  firsts: number;
};
export type GroupPeek = { state: 'ok' | 'none' | 'age' | 'full' | 'no'; teen?: boolean; name: string; people: { username: string; avatarUri?: string }[] };
export type NewChallenge = { days: Days; /** null = everyone */ people: string[] | null } & ({ preset: string } | { title: string; unit: Unit; target: number });
export type LogResult = { total: number; finished: boolean; first: boolean; xp: number };

export function peekText(p: GroupPeek): string {
  switch (p.state) {
    case 'none':
      return 'No group has that code. Check it with your friend.';
    case 'full':
      return `That group is full (${GROUP_MAX} people).`;
    case 'age':
      return p.teen ? 'That group is for under-18s.' : 'That group is for 18 and over.';
    case 'no':
      return 'You can’t join this group.';
    default:
      return '';
  }
}

/** Tidy a group name the way the server does. */
export const tidyName = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Codes are 6 letters and numbers. Also finds the code in a pasted message or link. */
export function tidyCode(s: string): string {
  const inLink = /join\/([A-Za-z0-9]{6})\b/i.exec(s) ?? /code:?\s*([A-Za-z0-9]{6})\b/i.exec(s);
  return (inLink ? inLink[1] : s.replace(/[^A-Za-z0-9]/g, '')).toUpperCase().slice(0, 6);
}

/** When the week's board starts over: next Monday, 00:00 UTC (the server uses UTC too). */
export function weekEndsAt(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7));
  return d.toISOString();
}

// ── The link you share: <website>/join/<code> ──

/** The live website, for links shared from the phone app. Update it when the custom domain is live. */
export const WEBSITE_URL = 'https://itsjustjuniorofficial-lgtm.github.io/appphantomlabs';

/** The website's address, from the page itself on the web (so a custom domain just works). */
export function siteBase(routePath: string): string {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return WEBSITE_URL;
  const full = window.location.pathname;
  const route = routePath === '/' ? '' : routePath;
  const base = route && full.endsWith(route) ? full.slice(0, full.length - route.length) : full;
  return window.location.origin + base.replace(/\/+$/, '');
}

export function inviteMessage(g: Pick<Group, 'name' | 'code'>, routePath: string) {
  return `Join ${g.name} on Phantom Labs and I’ll challenge you. Code: ${g.code}\n${siteBase(routePath)}/join/${g.code}`;
}

/** Opens the share sheet, or copies the text on a computer. Says which happened. */
export async function shareText(message: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (Platform.OS === 'web') {
    const nav = globalThis.navigator as Navigator | undefined;
    if (nav?.share) {
      try {
        await nav.share({ text: message });
        return 'shared';
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return 'cancelled';
      }
    }
    try {
      await nav?.clipboard?.writeText(message);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  try {
    const r = await Share.share({ message });
    return r.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch {
    return 'failed';
  }
}

// A code from a link someone opened, kept on this device until they're in a group.
const KEY = 'phantom.joinCode';
export const saveCode = (code: string) => AsyncStorage.setItem(KEY, code).catch(() => {});
export const forgetCode = () => AsyncStorage.removeItem(KEY).catch(() => {});
export async function savedCode(): Promise<string | null> {
  const v = await AsyncStorage.getItem(KEY).catch(() => null);
  return v && /^[A-Z0-9]{6}$/.test(v) ? v : null;
}
