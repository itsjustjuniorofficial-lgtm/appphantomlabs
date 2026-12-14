import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

const WEEKLY_ID = 'weekly-review';
export const WEEKLY_ROUTE = '/weekly-review';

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
 * Every Sunday at 6pm: "How did this week go?" Tapping it opens the weekly
 * review. These are local notifications scheduled on the phone, so they work
 * without a server.
 */
export async function scheduleWeeklyReview(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return false;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('weekly', {
        name: 'Weekly check-in',
        importance: AndroidImportance.DEFAULT,
      });
    }
    await Notifications.cancelScheduledNotificationAsync(WEEKLY_ID).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: WEEKLY_ID,
      content: {
        title: 'How did this week go?',
        body: 'Take 1 minute to look back, adjust your plan and earn +50 XP.',
        data: { url: WEEKLY_ROUTE },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 1, // Sunday
        hour: 18,
        minute: 0,
        channelId: 'weekly',
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelWeeklyReview() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(WEEKLY_ID).catch(() => {});
}

// ─────────────────────────── Daily nudge ───────────────────────────

const NUDGE_KEY = 'phantom.dailyNudgeHour';
const NUDGE_ID = (weekday: number) => `daily-nudge-${weekday}`;
export const NUDGE_HOURS = [8, 12, 17, 19, 21];

/** One line per weekday (1 = Sunday), so the reminder doesn't feel like a robot. */
const NUDGES: Record<number, { title: string; body: string }> = {
  1: { title: 'Sunday reset 🔁', body: 'Knock out your habits, then plan the week. Future you says thanks.' },
  2: { title: 'New week, new quest 🏁', body: 'This week’s quest is live. 3× XP if you finish it.' },
  3: { title: 'Keep the fire going 🔥', body: 'Two minutes on your habits keeps your streak alive.' },
  4: { title: 'Halfway to Thursday 💪', body: 'Check off one habit right now. Momentum beats motivation.' },
  5: { title: 'The leaderboard moved 👀', body: 'Your habits are waiting. Every one is XP.' },
  6: { title: 'Friday flex 😤', body: 'Finish your habits before the weekend hits.' },
  7: { title: 'Weekend mode ≠ off mode', body: 'One habit today keeps the streak. Go.' },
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
      router.push(url as typeof WEEKLY_ROUTE);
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
