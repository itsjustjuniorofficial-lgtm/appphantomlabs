import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Small phone vibrations that make wins feel like wins. Silent on the website. */
const on = Platform.OS !== 'web';

/** A light tap: checking something off. */
export function tapFeel() {
  if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** A "success" buzz: XP earned. */
export function winFeel() {
  if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** A double hit: perfect day, rank up, quest done. */
export function bigWinFeel() {
  if (!on) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), 160);
}
