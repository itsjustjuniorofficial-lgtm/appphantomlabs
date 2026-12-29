import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/**
 * One reminder a day in the phone app, scheduled on the phone itself, so it works
 * without a server. The website uses web push instead (lib/push.ts).
 */
const NUDGE_KEY = 'phantom.dailyNudgeHour';
const NUDGE_ID = (weekday: number) => `daily-nudge-${weekday}`;

/** One line per weekday (1 = Sunday), so the reminder doesn't feel like a robot. Never guilt. */
const NUDGES: Record<number, { title: string; body: string }> = {
  1: { title: 'Last day of the week', body: 'The board starts over tomorrow. Get your last XP in.' },
  2: { title: 'New week, everyone’s at zero', body: 'Send your group a challenge before they send you one.' },
  3: { title: 'See who moved', body: 'Check your challenges and add what you did today.' },
  4: { title: 'Halfway through the week', body: 'Your group’s board is waiting.' },
  5: { title: 'Got ten minutes?', body: 'Enough to add something to a challenge.' },
  6: { title: 'It’s Friday', body: 'Good day to finish what you started.' },
  7: { title: 'Free day', body: 'Run it, ride it or plank it. Then add it.' },
};

/** The hour of the daily reminder, or null if it's off. */
export async function dailyNudgeHour(): Promise<number | null> {
  const v = await AsyncStorage.getItem(NUDGE_KEY).catch(() => null);
  return v ? Number(v) : null;
}

/** A reminder every day at `hour` (local time). Returns false if notifications aren't allowed. */
export async function scheduleDailyNudge(hour: number): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return false;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('daily', { name: 'Daily reminder', importance: AndroidImportance.DEFAULT });
    }
    await cancelDailyNudge();
    for (let weekday = 1; weekday <= 7; weekday++) {
      await Notifications.scheduleNotificationAsync({
        identifier: NUDGE_ID(weekday),
        content: { ...NUDGES[weekday], data: { url: '/' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute: 0, channelId: 'daily' },
      });
    }
    await AsyncStorage.setItem(NUDGE_KEY, String(hour));
    return true;
  } catch {
    return false;
  }
}

export async function cancelDailyNudge() {
  await AsyncStorage.removeItem(NUDGE_KEY).catch(() => {});
  if (Platform.OS === 'web') return;
  for (let weekday = 1; weekday <= 7; weekday++) {
    await Notifications.cancelScheduledNotificationAsync(NUDGE_ID(weekday)).catch(() => {});
  }
}

/** Opens the screen a notification points to when the user taps it. */
export function useNotificationRouting(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== 'string') return;
      router.push(url as '/');
      // Handled: clear it so the screen doesn't reopen every time the app starts.
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    };
    // A tap that opened the app from closed, then taps while it's running.
    Notifications.getLastNotificationResponseAsync()
      .then(open)
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [enabled]);
}
