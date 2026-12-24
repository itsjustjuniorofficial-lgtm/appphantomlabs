import { Platform } from 'react-native';

/**
 * "Forgot password" emails link to the website with a one-time login after the
 * "#". Supabase falls back to the Site URL when an address isn't on its list, so
 * the link can land on any page: this reads it before anything else runs and
 * takes it out of the address bar.
 */
export type Recovery = { access: string; refresh: string } | 'expired';

export function parseRecovery(hash: string): Recovery | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const access = q.get('access_token');
  const refresh = q.get('refresh_token');
  if (q.get('type') === 'recovery' && access && refresh) return { access, refresh };
  if (q.get('error_code') === 'otp_expired') return 'expired';
  return null;
}

function take(): Recovery | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const found = parseRecovery(window.location.hash);
  if (found) hideLogin();
  return found;
}

/** Takes the one-time login out of the address bar and the browser's history. */
export function hideLogin() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.location.hash) return;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
}

/** Done with the link: load the page fresh, so the router can't put the old address back. */
export function leaveRecovery() {
  if (Platform.OS === 'web') window.location.replace(window.location.pathname + window.location.search);
}

export const openedRecovery = take();
