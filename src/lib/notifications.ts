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
