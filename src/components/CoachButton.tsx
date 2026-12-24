import { router, usePathname } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { questState } from '../lib/quests';
import { RANKS } from '../lib/ranks';
import { useStore } from '../lib/store';
import { colors } from '../lib/theme';
import { RankIcon } from './RankIcon';

const TAB_PATHS = ['/', '/plan', '/ranks', '/community', '/profile'];
const HIDDEN = ['/coach', '/check-in', '/weekly-review', '/edit-profile', '/plans', '/recap', '/edit-routine', '/oauth/consent', '/legal/privacy', '/crew-chat'];

/** The Phantom Coach, one tap away on every screen. A dot means this week's quest is waiting. */
export function CoachButton() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { quest, can } = useStore();
  // Free has no coach (no AI, no quests).
  if (HIDDEN.includes(pathname) || pathname.startsWith('/invite/') || !can('quests')) return null;

  const onTabs = TAB_PATHS.includes(pathname);
  const tabBar = onTabs ? ((Platform.OS === 'web' ? 62 : 49) + insets.bottom) : insets.bottom;
  // Sit above the chat box on Community.
  const bottom = tabBar + (pathname === '/community' ? 96 : 16);
  const state = questState(quest);
  const questWaiting = state === 'none' || state === 'active';

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 10 }]}>
      <Pressable
        onPress={() => router.push('/coach')}
        style={({ pressed }) => [styles.fab, { bottom }, pressed && { transform: [{ scale: 0.94 }] }]}
        accessibilityRole="button"
        accessibilityLabel={questWaiting ? 'Phantom Coach (quest waiting)' : 'Phantom Coach'}
      >
        <RankIcon rank={RANKS[9]} size={40} />
        {questWaiting ? <View style={styles.dot} /> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  dot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.gold,
    borderWidth: 2,
    borderColor: colors.surfaceRaised,
  },
});
