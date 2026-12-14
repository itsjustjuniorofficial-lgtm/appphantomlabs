import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, ProgressBar, SectionLabel, Stat } from '../components/ui';
import { STRETCH_HABITS } from '../lib/coach';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { XP_WEEKLY_REVIEW } from '../lib/types';
import { reviewWeekKey, weekStats } from '../lib/weekly';

const FEELINGS = ['🔥 Great', '👍 Good', '😐 Okay', '😮‍💨 Rough'];
const ADJUST = {
  keep: 'Keep everything',
  easier: 'Make it easier',
  harder: 'Push me harder',
  rebuild: 'Redo my workout & diet',
} as const;
type Adjust = keyof typeof ADJUST;

/** Sunday check-in: look back at the week and tune the plan. */
export default function WeeklyReviewScreen() {
  const { user, habits, xpLog, weeklyReviews, submitWeeklyReview, can } = useStore();
  const stats = useMemo(() => weekStats(habits, xpLog), [habits, xpLog]);
  const weekKey = reviewWeekKey();
  const already = weeklyReviews.some((r) => r.weekKey === weekKey);

  const [feeling, setFeeling] = useState<string | null>(null);
  const [adjust, setAdjust] = useState<Adjust | null>(null);
  // Pre-select the habit that slipped the most when someone wants it easier.
  const [remove, setRemove] = useState<string[]>([]);
  const [add, setAdd] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const offers = STRETCH_HABITS.filter((s) => !habits.some((h) => h.title === s.title)).slice(0, 4);

  function chooseAdjust(a: Adjust) {
    setAdjust(a);
    setRemove(a === 'easier' && stats.worst && stats.worst.rate < 0.5 ? [stats.worst.habit.id] : []);
    setAdd([]);
  }

  async function save() {
    if (!feeling || !adjust) return;
    setSaving(true);
    setError(null);
    try {
      await submitWeeklyReview({
        weekKey,
        feeling,
        adjustment: ADJUST[adjust],
        note,
        completionRate: stats.completionRate,
        removeHabitIds: adjust === 'easier' ? remove : [],
        addHabitTitles: adjust === 'harder' ? add : [],
      });
      router.back();
      if (adjust === 'rebuild') setTimeout(() => router.push('/check-in'), 300);
      else if (can('recap')) setTimeout(() => router.push('/recap'), 300);
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  }

  const pct = Math.round(stats.completionRate * 100);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={type.label}>Weekly check-in</Text>
          <Text style={type.title}>How did this week go, {user?.name}?</Text>
        </View>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Close">
          <Ionicons name="close" size={24} color={colors.textMuted} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Card style={{ flexDirection: 'row' }}>
          <Stat label="XP this week" value={stats.xp.toLocaleString()} />
          <Stat label="Habits hit" value={`${pct}%`} />
          <Stat label="Best habit" value={stats.best && stats.best.done > 0 ? `${stats.best.done}/7` : '-'} />
        </Card>

        <Card style={{ gap: space.md }}>
          {stats.perHabit.map(({ habit, done, rate }) => (
            <View key={habit.id} style={{ gap: 6 }}>
              <View style={styles.row}>
                <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
                  {habit.title}
                </Text>
                <Text style={type.small}>{done}/7</Text>
              </View>
              <ProgressBar value={rate} height={4} color={rate >= 0.7 ? colors.success : rate >= 0.4 ? colors.primary : colors.danger} />
            </View>
          ))}
          {stats.perHabit.length === 0 ? <Text style={type.small}>No habits yet.</Text> : null}
        </Card>

        <SectionLabel>How did it feel?</SectionLabel>
        <View style={styles.chips}>
          {FEELINGS.map((f) => (
            <Chip key={f} label={f} selected={feeling === f} onPress={() => setFeeling(f)} />
          ))}
        </View>

        <SectionLabel>Anything we should adjust?</SectionLabel>
        <View style={styles.chips}>
          {(Object.keys(ADJUST) as Adjust[]).map((a) => (
            <Chip key={a} label={ADJUST[a]} selected={adjust === a} onPress={() => chooseAdjust(a)} />
          ))}
        </View>

        {adjust === 'easier' ? (
          <Card style={{ gap: space.md }}>
            <Text style={type.small}>Drop a habit or two so you can nail the rest. Pick any to remove:</Text>
            {habits.map((h) => {
              const on = remove.includes(h.id);
              return (
                <Pressable
                  key={h.id}
                  style={styles.row}
                  onPress={() => setRemove((r) => (on ? r.filter((x) => x !== h.id) : [...r, h.id]))}
                >
                  <Ionicons name={on ? 'remove-circle' : 'ellipse-outline'} size={22} color={on ? colors.danger : colors.textFaint} />
                  <Text style={[type.body, { flex: 1 }, on && { color: colors.textMuted, textDecorationLine: 'line-through' }]}>
                    {h.title}
                  </Text>
                </Pressable>
              );
            })}
          </Card>
        ) : null}

        {adjust === 'harder' ? (
          <Card style={{ gap: space.md }}>
            <Text style={type.small}>Love it. Add a new challenge for next week:</Text>
            {offers.map((o) => {
              const on = add.includes(o.title);
              return (
                <Pressable
                  key={o.title}
                  style={styles.row}
                  onPress={() => setAdd((a) => (on ? a.filter((x) => x !== o.title) : [...a, o.title]))}
                >
                  <Ionicons name={on ? 'add-circle' : 'ellipse-outline'} size={22} color={on ? colors.success : colors.textFaint} />
                  <Text style={[type.body, { flex: 1 }]}>{o.title}</Text>
                  <Text style={type.small}>{o.difficulty}</Text>
                </Pressable>
              );
            })}
          </Card>
        ) : null}

        {adjust === 'rebuild' ? (
          <Text style={type.small}>After you save, the coach will ask a few questions and rebuild your workout and diet plan.</Text>
        ) : null}

        <SectionLabel>Anything else on your mind? (optional)</SectionLabel>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Wins, struggles, what you want next week to look like…"
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          multiline
          maxLength={400}
        />
        <Text style={[type.small, { fontSize: 12 }]}>Only you can see this. It’s saved on your profile so you can look back.</Text>

        {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
        <Button
          label={saving ? 'Saving…' : already ? 'Update check-in' : `Save check-in · +${XP_WEEKLY_REVIEW} XP`}
          disabled={!feeling || !adjust || saving}
          onPress={save}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.md },
  body: { padding: space.xl, paddingTop: space.sm, gap: space.lg, paddingBottom: 60 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: {
    minHeight: 90,
    textAlignVertical: 'top',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
});
