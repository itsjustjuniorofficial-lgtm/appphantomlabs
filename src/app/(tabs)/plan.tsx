import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Header, ProgressBar, Screen, SectionLabel, Segmented, type IconName } from '../../components/ui';
import { currentStreak, dayKey } from '../../lib/dates';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

const TODAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];

/** Everything in one place: workout routine, diet, sleep, habits and goals. */
export default function PlanScreen() {
  const { plan, habits, goals } = useStore();
  const [openDay, setOpenDay] = useState<string>(TODAY_ABBR);
  const [mealDay, setMealDay] = useState('Day A');
  const [got, setGot] = useState<Set<string>>(new Set());
  const today = dayKey();

  if (!plan) return null;
  const diet = plan.diet;
  const days = diet.days?.length ? diet.days : [{ name: 'Sample day', meals: diet.sampleDay }];
  const shownDay = days.find((d) => d.name === mealDay) ?? days[0];
  const protein = shownDay.meals.reduce((n, m) => n + (m.protein ?? 0), 0);

  return (
    <Screen>
      <Header eyebrow="Your system" title="Plan" />

      {plan.basedOn?.length ? (
        <View style={styles.tags}>
          {plan.basedOn.map((t) => (
            <Text key={t} style={styles.tag}>
              {t}
            </Text>
          ))}
        </View>
      ) : null}

      {/* ── Workouts ── */}
      <SectionLabel>Workout routine</SectionLabel>
      <Card style={{ padding: 0 }}>
        {plan.workout.map((d, i) => {
          const open = openDay === d.day;
          const isToday = d.day === TODAY_ABBR;
          const training = !!d.warmup;
          return (
            <Pressable
              key={d.day}
              onPress={() => setOpenDay(open ? '' : d.day)}
              style={[styles.dayRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
            >
              <View style={styles.dayHead}>
                <Text style={[styles.dayName, isToday && { color: colors.accent }]}>{d.day}</Text>
                <Text style={[type.heading, { flex: 1, color: training ? colors.text : colors.textMuted }]}>{d.focus}</Text>
                {isToday ? <Text style={styles.todayTag}>TODAY</Text> : null}
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textFaint} />
              </View>
              {open ? (
                <View style={styles.exercises}>
                  {d.warmup ? (
                    <Text style={[type.small, { color: colors.textMuted }]}>
                      <Text style={{ color: colors.accent, fontWeight: '700' }}>Warm-up </Text>
                      {d.warmup}
                    </Text>
                  ) : null}
                  {d.exercises.map((e, n) => {
                    const [name, ...rest] = e.split(' · ');
                    return (
                      <View key={e} style={styles.exercise}>
                        {training ? <Text style={styles.num}>{n + 1}</Text> : <View style={styles.dot} />}
                        <View style={{ flex: 1 }}>
                          <Text style={type.body}>{name}</Text>
                          {rest.length ? <Text style={[type.small, { color: colors.textMuted }]}>{rest.join(' · ')}</Text> : null}
                        </View>
                      </View>
                    );
                  })}
                  {d.minutes ? <Text style={[type.small, { color: colors.textFaint }]}>About {d.minutes} minutes</Text> : null}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </Card>
      {plan.workoutNotes?.length ? (
        <Card style={{ gap: space.sm }}>
          <Text style={type.label}>How to run it</Text>
          {plan.workoutNotes.map((n) => (
            <Bullet key={n} text={n} />
          ))}
        </Card>
      ) : null}

      {/* ── Food ── */}
      <SectionLabel>Diet</SectionLabel>
      <Card style={{ gap: space.md }}>
        <Text style={type.title}>{diet.headline}</Text>
        {diet.proteinTarget ? <Target icon="barbell-outline" label="Protein" value={diet.proteinTarget} /> : null}
        {diet.waterTarget ? <Target icon="water-outline" label="Water" value={diet.waterTarget} /> : null}
        <View style={styles.divider} />
        {diet.rules.map((r) => (
          <View key={r} style={styles.ruleRow}>
            <Ionicons name="checkmark" size={16} color={colors.accent} style={{ marginTop: 2 }} />
            <Text style={[type.body, { flex: 1 }]}>{r}</Text>
          </View>
        ))}
      </Card>

      <SectionLabel>What to eat</SectionLabel>
      <Card style={{ gap: space.md }}>
        {days.length > 1 ? (
          <Segmented options={days.map((d) => ({ value: d.name, label: d.name }))} value={shownDay.name} onChange={setMealDay} />
        ) : null}
        {shownDay.meals.map((m) => (
          <View key={m.meal + m.idea} style={styles.mealRow}>
            <Text style={styles.mealName}>{m.meal}</Text>
            <View style={{ flex: 1 }}>
              <Text style={type.body}>{m.idea}</Text>
              {m.protein ? <Text style={[type.small, { color: colors.textFaint }]}>~{m.protein} g protein</Text> : null}
            </View>
          </View>
        ))}
        {protein ? <Text style={[type.small, { color: colors.accent }]}>About {protein} g of protein this day</Text> : null}
        {days.length > 1 ? <Text style={[type.small, { color: colors.textFaint }]}>Rotate the days, or repeat your favorite. Same results.</Text> : null}
      </Card>

      {diet.shoppingList?.length ? (
        <>
          <SectionLabel>Shopping list</SectionLabel>
          <Card style={{ gap: space.lg }}>
            <Text style={[type.small, { color: colors.textMuted }]}>Everything for the 3 meal days. Tap items as you grab them.</Text>
            {diet.shoppingList.map((s) => (
              <View key={s.section} style={{ gap: 6 }}>
                <Text style={type.label}>{s.section}</Text>
                {s.items.map((item) => {
                  const have = got.has(item);
                  return (
                    <Pressable
                      key={item}
                      style={styles.shopRow}
                      onPress={() =>
                        setGot((g) => {
                          const next = new Set(g);
                          if (next.has(item)) next.delete(item);
                          else next.add(item);
                          return next;
                        })
                      }
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: have }}
                    >
                      <Ionicons name={have ? 'checkbox' : 'square-outline'} size={18} color={have ? colors.success : colors.textFaint} />
                      <Text style={[type.body, have && { color: colors.textFaint, textDecorationLine: 'line-through' }]}>{item}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {diet.swaps?.length ? (
        <>
          <SectionLabel>Easy swaps</SectionLabel>
          <Card style={{ gap: space.md }}>
            {diet.swaps.map((s) => (
              <View key={s.instead} style={styles.swapRow}>
                <Text style={[type.body, { flex: 1, color: colors.textMuted }]}>{s.instead}</Text>
                <Ionicons name="arrow-forward" size={14} color={colors.accent} />
                <Text style={[type.body, { flex: 1.4 }]}>{s.try}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}
      {diet.notes?.length ? (
        <View style={{ gap: 6 }}>
          {diet.notes.map((n) => (
            <Text key={n} style={[type.small, { color: colors.textFaint }]}>
              {n}
            </Text>
          ))}
        </View>
      ) : null}

      {/* ── Sleep ── */}
      {plan.sleep ? (
        <>
          <SectionLabel>Sleep</SectionLabel>
          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', gap: space.xl }}>
              <View>
                <Text style={type.small}>Asleep by</Text>
                <Text style={type.title}>{plan.sleep.bedtime}</Text>
              </View>
              {plan.sleep.wake ? (
                <View>
                  <Text style={type.small}>Wake up</Text>
                  <Text style={type.title}>{plan.sleep.wake}</Text>
                </View>
              ) : null}
            </View>
            {plan.sleep.tips.map((t) => (
              <Bullet key={t} text={t} />
            ))}
          </Card>
        </>
      ) : null}

      {/* ── Habits & goals (yours) ── */}
      <SectionLabel right={<Link label="Track" />}>Habits</SectionLabel>
      <Card style={{ gap: space.md }}>
        {habits.length === 0 ? <Text style={type.small}>No habits yet. Add your own on the Track tab.</Text> : null}
        {habits.map((h) => (
          <View key={h.id} style={styles.listRow}>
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
        {goals.length === 0 ? <Text style={type.small}>No goals yet. Set your own on the Track tab.</Text> : null}
        {goals.map((g) => {
          const done = g.milestones.filter((m) => m.done).length;
          return (
            <View key={g.id} style={{ gap: 8 }}>
              <View style={styles.listRow}>
                <Text style={[type.body, { flex: 1 }]}>{g.title}</Text>
                <Text style={type.small}>
                  {done}/{g.milestones.length}
                </Text>
              </View>
              <ProgressBar value={g.milestones.length ? done / g.milestones.length : 0} color={g.completedAt ? colors.gold : colors.primary} />
            </View>
          );
        })}
      </Card>

      <Button label="Redo check-in & rebuild plan" variant="ghost" icon="refresh" onPress={() => router.push('/check-in')} />
    </Screen>
  );
}

function Target({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.ruleRow}>
      <Ionicons name={icon} size={18} color={colors.accent} style={{ marginTop: 1 }} />
      <Text style={[type.body, { flex: 1 }]}>
        <Text style={{ fontWeight: '700' }}>{label}: </Text>
        {value}
      </Text>
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.ruleRow}>
      <View style={[styles.dot, { marginTop: 8 }]} />
      <Text style={[type.body, { flex: 1, color: colors.textMuted }]}>{text}</Text>
    </View>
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
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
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
  exercises: { marginTop: space.md, marginLeft: 48, gap: 12 },
  exercise: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  num: { width: 18, color: colors.accent, fontWeight: '800', fontSize: 13, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 9 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 2 },
  ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mealRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  mealName: { width: 74, color: colors.textMuted, fontSize: 13, fontWeight: '600', marginTop: 2 },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3 },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
