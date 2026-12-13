import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Header, ProgressBar, Screen, SectionLabel, type IconName } from '../../components/ui';
import { currentStreak, dayKey } from '../../lib/dates';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

const TODAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];

/** Everything in one place: workout routine, diet, habits and goals. */
export default function PlanScreen() {
  const { plan, habits, goals } = useStore();
  const [openDay, setOpenDay] = useState<string>(TODAY_ABBR);
  const today = dayKey();

  if (!plan) return null;

  return (
    <Screen>
      <Header eyebrow="Your system" title="Plan" />

      <SectionLabel>Workout routine</SectionLabel>
      <Card style={{ padding: 0 }}>
        {plan.workout.map((d, i) => {
          const open = openDay === d.day;
          const isToday = d.day === TODAY_ABBR;
          return (
            <Pressable
              key={d.day}
              onPress={() => setOpenDay(open ? '' : d.day)}
              style={[styles.dayRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
            >
              <View style={styles.dayHead}>
                <Text style={[styles.dayName, isToday && { color: colors.accent }]}>{d.day}</Text>
                <Text style={[type.heading, { flex: 1 }]}>{d.focus}</Text>
                {isToday ? <Text style={styles.todayTag}>TODAY</Text> : null}
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textFaint} />
              </View>
              {open ? (
                <View style={styles.exercises}>
                  {d.exercises.map((e) => (
                    <View key={e} style={styles.exercise}>
                      <View style={styles.dot} />
                      <Text style={type.body}>{e}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </Card>

      <SectionLabel>Diet</SectionLabel>
      <Card style={{ gap: space.md }}>
        <Text style={type.title}>{plan.diet.headline}</Text>
        {plan.diet.rules.map((r) => (
          <View key={r} style={styles.exercise}>
            <Ionicons name="checkmark" size={16} color={colors.accent} />
            <Text style={[type.body, { flex: 1 }]}>{r}</Text>
          </View>
        ))}
        <View style={styles.divider} />
        <Text style={type.label}>Sample day</Text>
        {plan.diet.sampleDay.map((m) => (
          <View key={m.meal} style={styles.mealRow}>
            <Text style={[type.small, { width: 80, color: colors.textMuted }]}>{m.meal}</Text>
            <Text style={[type.body, { flex: 1 }]}>{m.idea}</Text>
          </View>
        ))}
      </Card>

      <SectionLabel right={<Link label="Track" />}>Habits</SectionLabel>
      <Card style={{ gap: space.md }}>
        {habits.length === 0 ? <Text style={type.small}>No habits yet.</Text> : null}
        {habits.map((h) => (
          <View key={h.id} style={styles.mealRow}>
            <Ionicons name={h.icon as IconName} size={18} color={colors.accent} />
            <Text style={[type.body, { flex: 1 }]}>{h.title}</Text>
            <Text style={type.small}>{currentStreak(h.completions)}d</Text>
            <Ionicons
              name={h.completions.includes(today) ? 'checkmark-circle' : 'ellipse-outline'}
              size={18}
              color={h.completions.includes(today) ? colors.success : colors.textFaint}
            />
          </View>
        ))}
      </Card>

      <SectionLabel right={<Link label="Track" />}>Goals</SectionLabel>
      <Card style={{ gap: space.lg }}>
        {goals.length === 0 ? <Text style={type.small}>No goals yet.</Text> : null}
        {goals.map((g) => {
          const done = g.milestones.filter((m) => m.done).length;
          return (
            <View key={g.id} style={{ gap: 8 }}>
              <View style={styles.mealRow}>
                <Text style={[type.body, { flex: 1 }]}>{g.title}</Text>
                <Text style={type.small}>
                  {done}/{g.milestones.length}
                </Text>
              </View>
              <ProgressBar
                value={g.milestones.length ? done / g.milestones.length : 0}
                color={g.completedAt ? colors.gold : colors.primary}
              />
            </View>
          );
        })}
      </Card>

      <Button label="Redo check-in & rebuild plan" variant="ghost" icon="refresh" onPress={() => router.push('/check-in')} />
    </Screen>
  );
}

function Link({ label }: { label: string }) {
  return (
    <Pressable onPress={() => router.navigate('/')} hitSlop={8}>
      <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>{label} →</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dayRow: { paddingHorizontal: space.lg, paddingVertical: 14 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dayName: { width: 36, color: colors.textMuted, fontWeight: '700', fontSize: 13 },
  todayTag: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  exercises: { marginTop: space.md, marginLeft: 48, gap: 8 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
