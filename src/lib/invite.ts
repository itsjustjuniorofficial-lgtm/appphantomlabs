import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Share } from 'react-native';
import type { InviteResult } from './api';

/**
 * Invite links: <website>/invite/<username>. Opening one saves who invited
 * you on this device; after sign-up and the check-in, Track offers to add
 * them as a friend (accept_invite in SQL gives you both +50 XP).
 */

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

export function inviteUrl(username: string, routePath: string) {
  return `${siteBase(routePath)}/invite/${encodeURIComponent(username)}`;
}

export function inviteMessage(username: string, routePath: string) {
  return `Join me on Phantom Labs 👻 Build habits, earn XP and climb the ranks with me: ${inviteUrl(username, routePath)}`;
}

/** Opens the share sheet, or copies the link on the web. Says which happened. */
export async function shareInvite(username: string, routePath: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  return shareText(inviteMessage(username, routePath));
}

/** Opens the share sheet with any text, or copies it on the web. */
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

const KEY = 'phantom.invitedBy';
const clean = (u: string) => u.trim().replace(/^@/, '').toLowerCase();

export function savePendingInvite(username: string) {
  return AsyncStorage.setItem(KEY, clean(username)).catch(() => {});
}
export async function pendingInvite(): Promise<string | null> {
  const v = await AsyncStorage.getItem(KEY).catch(() => null);
  return v && /^[a-z0-9._]{3,20}$/.test(v) ? v : null;
}
export function clearPendingInvite() {
  return AsyncStorage.removeItem(KEY).catch(() => {});
}

/** What to tell someone after accept_invite. */
export const INVITE_TEXT: Record<InviteResult, string> = {
  joined: 'You’re friends now, and you both got +50 XP. 👻',
  friends: 'You’re friends now. 👻',
  already: 'You’re already friends.',
  'not-found': 'That invite link doesn’t match anyone. Ask your friend for a new one.',
  self: 'That’s your own invite link. Send it to a friend!',
  blocked: 'You can’t add this person.',
  limit: 'One of you has too many friends to add more.',
  locked: 'Friends are part of a paid plan, so you’re not friends yet. You still got the invite XP if it counted.',
};
