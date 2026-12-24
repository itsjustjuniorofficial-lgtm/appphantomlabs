import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BackHeader, Button, Card, Chip, Screen } from '../components/ui';
import { confirmAsk } from '../lib/confirm';
import { CARDIO, cardioItem, DAY_NAMES, findExercises, isTraining, makeDay, MAX_EXERCISES, newItem, suggestedWeek, toItem, type Item } from '../lib/plan/custom';
import { cleanExerciseName, MUSCLE_GROUPS, type MuscleGroup } from '../lib/plan/workout';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';

const NAMES = ['Push', 'Pull', 'Legs', 'Upper body', 'Lower body', 'Full body', 'Cardio'];
type Row = { id: number; item: Item };

/** Make or change the workout for one day: /workout?day=Mon */
export default function WorkoutMaker() {
  const params = useLocalSearchParams<{ day?: string }>();
  const { plan } = useStore();
  if (!plan) return null;
  if (!params.day || !(params.day in DAY_NAMES)) return <Redirect href="/gym" />;
  return <Maker key={params.day} day={params.day} />;
}

function Maker({ day }: { day: string }) {
  const { plan, checkIn, saveWorkoutDays } = useStore();
  const answers = checkIn ?? {};
  const old = plan?.workout.find((d) => d.day === day);
  const has = !!old?.exercises.length;
  const [title, setTitle] = useState(has ? old.focus : '');
  const [rows, setRows] = useState<Row[]>(has ? old.exercises.map((l, id) => ({ id, item: toItem(l) })) : []);
  const [nextId, setNextId] = useState(100);
  const [group, setGroup] = useState<MuscleGroup | 'Cardio'>('Chest');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(!has);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestion = suggestedWeek(checkIn).find((d) => d.day === day && isTraining(d));
  const lifts = rows.filter((r) => r.item.kind === 'lift').length;
  const taken = rows.map((r) => (r.item.kind === 'lift' ? r.item.name : ''));
  const found = group === 'Cardio' && !query.trim() ? [] : findExercises(query, group === 'Cardio' ? null : group, answers, taken);
  const typed = cleanExerciseName(query);
  const own = typed && !found.some((f) => f.toLowerCase() === typed.toLowerCase()) ? typed : null;
  const full = rows.length >= MAX_EXERCISES;

  const leave = () => (router.canGoBack() ? router.back() : router.navigate('/gym'));
  const add = (item: Item) => {
    setRows((r) => [...r, { id: nextId, item }]);
    setNextId((n) => n + 1);
    setQuery('');
    setError(null);
  };
  const change = (id: number, item: Item) => setRows((r) => r.map((x) => (x.id === id ? { id, item } : x)));
  const up = (i: number) => setRows((r) => [...r.slice(0, i - 1), r[i], r[i - 1], ...r.slice(i + 1)]);

  async function save(items: Item[]) {
    if (!plan) return;
    setSaving(true);
    setError(null);
    try {
      await saveWorkoutDays(plan.workout.map((d) => (d.day === day ? makeDay(day, title, items, old) : d)));
      leave();
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen>
        <BackHeader eyebrow="Your workout" title={DAY_NAMES[day]} />

        <View style={{ gap: space.sm }}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Name it, e.g. Push day"
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            maxLength={40}
            accessibilityLabel="Workout name"
          />
          {title ? null : (
            <View style={styles.chips}>
              {NAMES.map((n) => (
                <Chip key={n} label={n} onPress={() => setTitle(n)} />
              ))}
            </View>
          )}
        </View>

        {!rows.length && suggestion ? (
          <Card style={{ gap: space.sm }}>
            <Text style={type.label}>Suggestion</Text>
            <Text style={type.heading}>{suggestion.focus}</Text>
            <Text style={type.small}>{suggestion.exercises.map((l) => l.split(' · ')[0]).join(', ')}</Text>
            <Button
              label="Start from this"
              variant="ghost"
              icon="sparkles-outline"
              onPress={() => {
                setTitle((t) => t || suggestion.focus);
                setRows(suggestion.exercises.map((l, id) => ({ id, item: toItem(l) })));
                setAdding(false);
              }}
            />
          </Card>
        ) : null}

        {rows.length ? (
          <Card style={{ gap: space.md }}>
            {rows.map(({ id, item }, i) => (
              <View key={id} style={[{ gap: 6 }, i > 0 && styles.line]}>
                <View style={styles.row}>
                  <Text style={[type.heading, { flex: 1 }]}>{item.kind === 'lift' ? item.name : item.text}</Text>
                  {i > 0 ? (
                    <Pressable onPress={() => up(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Move ${item.kind === 'lift' ? item.name : 'cardio'} up`}>
                      <Ionicons name="arrow-up" size={18} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => setRows((r) => r.filter((x) => x.id !== id))}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.kind === 'lift' ? item.name : 'cardio'}`}
                  >
                    <Ionicons name="close" size={20} color={colors.textMuted} />
                  </Pressable>
                </View>
                {item.kind === 'lift' ? (
                  <View style={styles.row}>
                    <TextInput
                      value={item.sets}
                      onChangeText={(sets) => change(id, { ...item, sets })}
                      style={[styles.small, { width: 52, textAlign: 'center' }]}
                      maxLength={5}
                      keyboardType="numbers-and-punctuation"
                      accessibilityLabel={`${item.name} sets`}
                    />
                    <Text style={type.small}>sets of</Text>
                    <TextInput
                      value={item.reps}
                      onChangeText={(reps) => change(id, { ...item, reps })}
                      style={[styles.small, { flex: 1, minWidth: 0 }]}
                      maxLength={80}
                      placeholder="reps"
                      placeholderTextColor={colors.textFaint}
                      accessibilityLabel={`${item.name} reps`}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </Card>
        ) : null}

        {full ? (
          <Text style={type.small}>That’s {MAX_EXERCISES} exercises, plenty for one day. Remove one to add another.</Text>
        ) : !adding ? (
          <Button label="Add an exercise" variant="ghost" icon="add" onPress={() => setAdding(true)} />
        ) : (
          <Card style={{ gap: space.md }}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search, or type your own exercise"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              maxLength={60}
              accessibilityLabel="Search exercises"
            />
            {query.trim() ? null : (
              <View style={styles.chips}>
                {[...MUSCLE_GROUPS, 'Cardio' as const].map((g) => (
                  <Chip key={g} label={g} selected={g === group} onPress={() => setGroup(g)} />
                ))}
              </View>
            )}
            <View>
              {own ? <Pickable name={own} note="your own" onPress={() => add(newItem(own, lifts, answers))} /> : null}
              {found.slice(0, 12).map((n) => (
                <Pickable key={n} name={n} onPress={() => add(newItem(n, lifts, answers))} />
              ))}
              {group === 'Cardio' && !query.trim() ? CARDIO.map((n) => <Pickable key={n} name={n} note="20 min" onPress={() => add(cardioItem(n))} />) : null}
            </View>
          </Card>
        )}

        {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
        <Button label={saving ? 'Saving…' : 'Save workout'} icon="checkmark" disabled={saving || !rows.length} onPress={() => save(rows.map((r) => r.item))} />
        {has ? (
          <Button
            label="Make it a rest day"
            variant="ghost"
            icon="bed-outline"
            disabled={saving}
            onPress={() => confirmAsk(`Clear ${DAY_NAMES[day]}?`, 'This workout is removed and the day becomes a rest day.', 'Clear it', () => save([]))}
          />
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Pickable({ name, note, onPress }: { name: string; note?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.pick} accessibilityRole="button" accessibilityLabel={`Add ${name}`}>
      <Ionicons name="add-circle-outline" size={20} color={colors.accent} />
      <Text style={[type.body, { flex: 1 }]}>{name}</Text>
      {note ? <Text style={type.small}>{note}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  line: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md },
  pick: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10 },
  input: {
    minHeight: 46,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontSize: 16,
  },
  small: {
    height: 40,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    color: colors.text,
    fontSize: 16,
  },
});
