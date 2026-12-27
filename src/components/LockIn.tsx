import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, dayKey } from '../lib/dates';
import { useHidden } from '../lib/hidden';
import { LOCK_IN_DAYS, lockInText, lockInView } from '../lib/lockIn';
import { useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

/** The 30 squares, in rows. The next one to fill is outlined. */
export function Squares({ filled, perRow, numbers }: { filled: number; perRow: number; numbers?: boolean }) {
  const rows = Array.from({ length: LOCK_IN_DAYS / perRow }, (_, r) => Array.from({ length: perRow }, (_, c) => r * perRow + c));
  return (
    <View style={{ gap: numbers ? 8 : 4 }} accessibilityLabel={`${filled} of ${LOCK_IN_DAYS} squares filled`}>
      {rows.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', gap: numbers ? 8 : 4 }}>
          {row.map((i) => {
            const on = i < filled;
            return (
              <View key={i} style={[styles.square, { borderRadius: numbers ? 12 : 4 }, on && styles.on, i === filled && styles.next]}>
                {numbers ? (
                  on ? (
                    <Ionicons name="checkmark" size={20} color={colors.bg} />
                  ) : (
                    <Text style={[type.small, { fontSize: 13, color: i === filled ? colors.sleep : colors.textFaint }]}>{i + 1}</Text>
                  )
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Track: your Lock In, or a short invitation to start one (which can be hidden). */
export function LockInCard() {
  const { user, habits, lockIn } = useStore();
  const { hidden, hide } = useHidden('lockIn', user?.id);

  if (!lockIn) return null;
  const today = dayKey();
  const v = lockInView(lockIn, habits, today);
  // A finished one stays up for a few days, then the invitation comes back.
  const justFinished = v.state === 'finished' && dayKey(new Date(lockIn.now!.finishedAt!)) >= dayKey(addDays(new Date(), -3));

  if (v.state === 'on' || justFinished) {
    return (
      <Pressable
        onPress={() => router.push('/lock-in')}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={`30-day Lock In, ${v.filled} of ${LOCK_IN_DAYS}`}
      >
        <View style={styles.top}>
          <Ionicons name="lock-closed" size={16} color={colors.sleep} />
          <Text style={[type.heading, { flex: 1 }]}>30-day Lock In</Text>
          <Text style={{ color: colors.sleep, fontWeight: '800' }}>
            {v.filled}/{LOCK_IN_DAYS}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
        </View>
        <Squares filled={v.filled} perRow={15} />
        <Text style={[type.small, v.todayFilled && { color: colors.success }]}>{lockInText(v)}</Text>
      </Pressable>
    );
  }

  if (hidden) return null;
  return (
    <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
      <Pressable
        onPress={() => router.push('/lock-in')}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}
        accessibilityRole="button"
        accessibilityLabel="Start a 30-day Lock In"
      >
        <Text style={{ fontSize: 26 }}>🔒</Text>
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>30-day Lock In</Text>
          <Text style={type.small}>Pick a few habits, fill 30 squares. Miss a day? You never start over.</Text>
        </View>
        <Text style={{ color: colors.sleep, fontWeight: '800' }}>Start</Text>
      </Pressable>
      <Pressable
        onPress={hide}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Hide the Lock In card"
      >
        <Ionicons name="close" size={16} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: soft(colors.sleep, 0.07),
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.sleep, 0.4),
    padding: space.lg,
    gap: space.md,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  square: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  on: { backgroundColor: colors.sleep },
  next: { borderColor: colors.sleep, backgroundColor: 'transparent' },
});
