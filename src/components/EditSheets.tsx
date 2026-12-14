import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { XP_BY_DIFFICULTY, type Difficulty, type Goal, type Habit } from '../lib/types';
import { Button, Chip } from './ui';

function confirmDelete(title: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(title)) onYes();
    return;
  }
  Alert.alert(title, 'This can’t be undone. XP you already earned stays.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onYes },
  ]);
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={[type.title, { flex: 1 }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: space.md }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Hold a habit on the Track tab to open this. */
export function HabitEditor({ habit, onClose }: { habit: Habit; onClose: () => void }) {
  const { editHabit, removeHabit } = useStore();
  const [title, setTitle] = useState(habit.title);
  const [difficulty, setDifficulty] = useState<Difficulty>(habit.difficulty);
  const [photo, setPhoto] = useState(!!habit.proofPrompt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onClose();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Sheet title="Edit habit" onClose={onClose}>
      <TextInput
        value={title}
        onChangeText={setTitle}
        style={styles.input}
        maxLength={60}
        placeholder="Habit name"
        placeholderTextColor={colors.textFaint}
        accessibilityLabel="Habit name"
      />
      <View style={styles.chips}>
        {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
          <Chip key={d} label={`${d} · ${XP_BY_DIFFICULTY[d]} XP`} selected={difficulty === d} onPress={() => setDifficulty(d)} />
        ))}
      </View>
      <Pressable onPress={() => setPhoto((p) => !p)} style={styles.toggle} accessibilityRole="checkbox" accessibilityState={{ checked: photo }}>
        <Ionicons name={photo ? 'checkbox' : 'square-outline'} size={20} color={photo ? colors.primary : colors.textMuted} />
        <Text style={[type.body, { flex: 1 }]}>Needs a photo to earn XP</Text>
      </Pressable>
      <Text style={[type.small, { fontSize: 12 }]}>Changes count from now on. XP you already earned stays.</Text>
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {busy ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Button
            label="Save changes"
            disabled={!title.trim()}
            onPress={() => run(() => editHabit(habit.id, { title, difficulty, photoProof: photo }))}
          />
          <Pressable
            onPress={() => confirmDelete(`Delete “${habit.title}”?`, () => run(() => removeHabit(habit.id)))}
            style={styles.delete}
            accessibilityRole="button"
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
            <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete habit</Text>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

/** Hold a goal on the Track tab to open this. */
export function GoalEditor({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { editGoal, removeGoal } = useStore();
  const [title, setTitle] = useState(goal.title);
  const [steps, setSteps] = useState(goal.milestones.map((m) => ({ id: m.id as string | undefined, title: m.title, done: m.done, key: m.id })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onClose();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  const valid = title.trim() && steps.some((s) => s.title.trim());

  return (
    <Sheet title="Edit goal" onClose={onClose}>
      <TextInput
        value={title}
        onChangeText={setTitle}
        style={styles.input}
        maxLength={80}
        placeholder="Goal"
        placeholderTextColor={colors.textFaint}
        accessibilityLabel="Goal name"
      />
      <Text style={type.label}>Milestones</Text>
      {steps.map((s, i) => (
        <View key={s.key} style={styles.stepRow}>
          <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={s.done ? colors.success : colors.textFaint} />
          <TextInput
            value={s.title}
            onChangeText={(t) => setSteps((all) => all.map((x, j) => (j === i ? { ...x, title: t } : x)))}
            style={[styles.input, { flex: 1, paddingVertical: 10 }]}
            maxLength={80}
            placeholder="Milestone"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={`Milestone ${i + 1}`}
          />
          <Pressable
            onPress={() => setSteps((all) => all.filter((_, j) => j !== i))}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Remove milestone ${i + 1}`}
          >
            <Ionicons name="remove-circle-outline" size={22} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}
      {steps.length < 8 ? (
        <Pressable
          onPress={() => setSteps((all) => [...all, { id: undefined, title: '', done: false, key: `new-${Date.now()}` }])}
          style={styles.addStep}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={18} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: '600' }}>Add milestone</Text>
        </Pressable>
      ) : null}
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {busy ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Button
            label="Save changes"
            disabled={!valid}
            onPress={() => run(() => editGoal(goal.id, { title, milestones: steps.map(({ id, title: t }) => ({ id, title: t })) }))}
          />
          <Pressable
            onPress={() => confirmDelete(`Delete goal “${goal.title}”?`, () => run(() => removeGoal(goal.id)))}
            style={styles.delete}
            accessibilityRole="button"
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
            <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete goal</Text>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg * 1.5,
    borderTopRightRadius: radius.lg * 1.5,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.xl,
    paddingBottom: space.xl * 1.5,
    maxHeight: '88%',
    gap: space.md,
  },
  head: { flexDirection: 'row', alignItems: 'center' },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  addStep: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: space.md },
});
