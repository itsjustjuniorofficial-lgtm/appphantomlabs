import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { pushKey } from '../lib/api';
import { hidePushCard, pushCardHidden, pushState, refreshPush } from '../lib/push';
import { useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

/** Whether reminders can be turned on at all; asked once per app start. */
let ready: Promise<boolean> | null = null;
const switchedOn = () => (ready ??= pushKey().then((k) => !!k, () => false));

/** Website only: one small card on Track that offers reminders, until it's used or closed. */
export function RemindersCard() {
  const { user, habits } = useStore();
  const me = user?.id;
  const [show, setShow] = useState(false);
  // Not on day one: wait until someone has checked a few things off.
  const settled = habits.reduce((n, h) => n + h.completions.length, 0) >= 3;

  useEffect(() => {
    if (me) refreshPush(me).catch(() => {});
  }, [me]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || !me || !settled) return;
      let alive = true;
      (async () => {
        const state = await pushState(me);
        const offer = (state === 'off' || state === 'home-screen') && !(await pushCardHidden(me)) && (await switchedOn());
        if (alive) setShow(offer);
      })().catch(() => {});
      return () => {
        alive = false;
      };
    }, [me, settled])
  );

  if (!show || !me) return null;
  return (
    <View style={styles.card}>
      <Pressable onPress={() => router.push('/reminders')} style={styles.main} accessibilityRole="button" accessibilityLabel="Turn on reminders">
        <Ionicons name="notifications" size={20} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text style={[type.body, { fontWeight: '700' }]}>Want a reminder?</Text>
          <Text style={type.small}>One a day when you have habits left, and when a friend nudges you.</Text>
        </View>
      </Pressable>
      <Pressable
        onPress={() => {
          setShow(false);
          hidePushCard(me);
        }}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="No thanks, hide reminders"
      >
        <Ionicons name="close" size={18} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.primary, 0.5),
    backgroundColor: colors.primarySoft,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
