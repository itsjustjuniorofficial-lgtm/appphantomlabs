import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

/**
 * The publishable key is meant to ship inside the app: on its own it can only
 * do what the database's Row Level Security rules allow. Never put the
 * secret / service_role key in the app.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://accpgpaaidjbnftfgcrf.supabase.co';
/** What people paste into Claude or ChatGPT to connect (supabase/functions/mcp). */
export const CONNECTOR_URL = process.env.EXPO_PUBLIC_CONNECTOR_URL ?? `${SUPABASE_URL}/functions/v1/mcp`;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_8xK_A9arEZoTwH4wHeJFtw_esKfrtXP';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Only refresh the login token while the app is open (Supabase's recommended setup for mobile).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
