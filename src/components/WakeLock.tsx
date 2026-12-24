import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isLocked } from '../lib/pushups';
import { rankFor } from '../lib/ranks';
import { useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';
import { Ghost } from './PathArt';
import { Button } from './ui';

/** In the morning, covers the app until your push-ups are done (if you turned it on). */
export function WakeLock() {
  const { wake, user, totalXp, ghost, skipWakeUp } = useStore();
  const path = usePathname();
  // The app can stay open overnight, so look at the clock again when it comes back.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 30_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  if (!isLocked(wake.set, wake.doneDay, now) || path === '/push-ups') return null;
  return (
    <SafeAreaView style={styles.cover} accessibilityViewIsModal>
      <View style={styles.middle}>
        <Ghost size={130} color={rankFor(totalXp).color} outfit={ghost?.outfit} />
        <Text style={[type.label, { marginTop: space.lg }]}>Good morning{user ? `, ${user.name.split(' ')[0]}` : ''}</Text>
        <Text style={[type.display, { textAlign: 'center' }]}>{wake.set.reps} push-ups to unlock</Text>
        <Text style={[type.body, { color: colors.textMuted, textAlign: 'center' }]}>Phone on the floor. I’ll count.</Text>
      </View>
      <View style={{ gap: space.sm }}>
        <Button label="Let’s go" icon="barbell" onPress={() => router.push('/push-ups')} />
        <Button label="I can’t today" variant="ghost" onPress={skipWakeUp} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, zIndex: 50, backgroundColor: colors.bg, padding: space.xl, gap: space.xl },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
