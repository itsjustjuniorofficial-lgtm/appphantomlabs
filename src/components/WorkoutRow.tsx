import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayKey } from '../lib/dates';
import { useHidden } from '../lib/hidden';
import { todayName } from '../lib/muscles';
import { isTraining, weekIsEmpty } from '../lib/plan/custom';
import { useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

/** Track: today's workout, one tap from the Gym page. Rest days show nothing. */
export function WorkoutRow() {
  const { user, plan, workouts } = useStore();
  // Not into the gym? The invitation can go. Real workouts always show.
  const { hidden, hide } = useHidden('gymRow', user?.id);
  if (!plan) return null;
  const done = workouts.some((w) => w.day === dayKey());
  const empty = weekIsEmpty(plan.workout);
  const today = plan.workout.find((d) => d.day === todayName());
  if (!done && (empty ? hidden : !(today && isTraining(today)))) return null;

  const title = done ? 'Workout done' : empty ? 'Make your workout week' : (today?.focus ?? 'Workout');
  const sub = done ? 'Rest up. Muscle grows while you sleep.' : empty ? 'Build your own, or start from a suggested one.' : `${today?.exercises.length ?? 0} exercise${today?.exercises.length === 1 ? '' : 's'}`;
  return (
    <View style={[styles.row, done && styles.done]}>
      <Pressable
        onPress={() => router.push('/gym')}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.8 }]}
        accessibilityRole="button"
        accessibilityLabel={`Today’s workout: ${title}`}
      >
        <View style={[styles.icon, done && { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
          <Ionicons name={done ? 'checkmark' : 'barbell'} size={18} color={done ? colors.success : colors.gym} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.label, { color: done ? colors.success : colors.gym }]}>{done || empty ? 'Gym' : 'Today’s workout'}</Text>
          <Text style={[type.heading, done && { color: colors.textMuted }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={type.small}>{sub}</Text>
        </View>
        {done || empty ? null : <Text style={styles.xp}>+35</Text>}
      </Pressable>
      {empty && !done ? (
        <Pressable onPress={hide} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Hide the gym card">
          <Ionicons name="close" size={16} color={colors.textFaint} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.gym, 0.45),
    backgroundColor: soft(colors.gym, 0.08),
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 11, paddingHorizontal: space.md },
  close: { paddingRight: space.md, paddingVertical: space.md },
  done: { borderColor: soft(colors.success, 0.35), backgroundColor: colors.surface },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: soft(colors.gym, 0.5),
    backgroundColor: soft(colors.gym, 0.15),
    alignItems: 'center',
    justifyContent: 'center',
  },
  xp: { color: colors.gym, fontWeight: '700', fontSize: 14 },
});
