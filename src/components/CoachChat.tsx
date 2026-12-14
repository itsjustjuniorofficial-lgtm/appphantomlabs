import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COACH_QUESTIONS } from '../lib/coach';
import type { CheckIn } from '../lib/types';
import { colors, radius, space, type } from '../lib/theme';
import { Button, Chip } from './ui';

type Bubble = { from: 'coach' | 'me'; text: string };

/** Chat-style check-in: the coach asks, the user taps an answer or types one. */
export function CoachChat({ name, onDone, onClose }: { name: string; onDone: (c: CheckIn) => Promise<void>; onClose?: () => void }) {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<CheckIn>>({});
  const [bubbles, setBubbles] = useState<Bubble[]>([{ from: 'coach', text: COACH_QUESTIONS[0].prompt(name) }]);
  const [multi, setMulti] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);

  const q = COACH_QUESTIONS[step];
  const finished = step >= COACH_QUESTIONS.length;

  useEffect(() => {
    const t = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [bubbles, typing]);

  function answer(display: string, value: string | string[]) {
    const next = { ...answers, [q.key]: value };
    setAnswers(next);
    setBubbles((b) => [...b, { from: 'me', text: display }]);
    setMulti([]);
    setText('');
    setTyping(true);

    setTimeout(() => {
      setTyping(false);
      const nextStep = step + 1;
      if (nextStep < COACH_QUESTIONS.length) {
        setBubbles((b) => [...b, { from: 'coach', text: reaction(q.key, value) + COACH_QUESTIONS[nextStep].prompt(name) }]);
      } else {
        setBubbles((b) => [
          ...b,
          {
            from: 'coach',
            text: 'Got it. I built your starter habits, a 90-day goal, a weekly workout plan and simple diet rules. You can change any of it later.',
          },
        ]);
      }
      setStep(nextStep);
    }, 700);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <View style={styles.coachAvatar}>
          <Ionicons name="sparkles" size={16} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>Phantom Coach</Text>
          <Text style={type.small}>
            Check-in · {Math.min(step + 1, COACH_QUESTIONS.length)} of {COACH_QUESTIONS.length}
          </Text>
        </View>
        {onClose ? (
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(Math.min(step, COACH_QUESTIONS.length) / COACH_QUESTIONS.length) * 100}%` }]} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView ref={scroller} contentContainerStyle={styles.thread}>
          {bubbles.map((b, i) => (
            <View key={i} style={[styles.bubble, b.from === 'me' ? styles.mine : styles.theirs]}>
              <Text style={[type.body, b.from === 'me' && { color: '#fff' }]}>{b.text}</Text>
            </View>
          ))}
          {typing ? (
            <View style={[styles.bubble, styles.theirs]}>
              <Text style={type.small}>typing…</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.composer}>
          {finished ? (
            <View style={{ gap: space.sm }}>
              {saveError ? <Text style={[type.small, { color: colors.danger }]}>{saveError}</Text> : null}
              <Button
                label={saving ? 'Building your plan…' : 'See my plan'}
                disabled={saving}
                icon="arrow-forward"
                onPress={async () => {
                  setSaving(true);
                  setSaveError(null);
                  try {
                    await onDone({ ...(answers as CheckIn), completedAt: new Date().toISOString() });
                  } catch (e) {
                    setSaveError(e instanceof Error ? e.message : 'Could not save. Check your connection and try again.');
                    setSaving(false);
                  }
                }}
              />
            </View>
          ) : typing ? null : q.freeText ? (
            <View style={styles.inputRow}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={q.placeholder}
                placeholderTextColor={colors.textFaint}
                style={styles.input}
                multiline
                maxLength={200}
              />
              <Pressable
                onPress={() => text.trim() && answer(text.trim(), text.trim())}
                style={[styles.send, { opacity: text.trim() ? 1 : 0.4 }]}
                accessibilityRole="button"
                accessibilityLabel="Send answer"
              >
                <Ionicons name="arrow-up" size={20} color="#fff" />
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              <View style={styles.chips}>
                {q.options!.map((o) => (
                  <Chip
                    key={o}
                    label={o}
                    selected={multi.includes(o)}
                    onPress={() => (q.multi ? setMulti((m) => (m.includes(o) ? m.filter((x) => x !== o) : [...m, o])) : answer(o, o))}
                  />
                ))}
              </View>
              {q.multi ? <Button label="Done" disabled={multi.length === 0} onPress={() => answer(multi.join(', '), multi)} /> : null}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function reaction(key: string, value: string | string[]): string {
  if (key === 'sleep')
    return value === '7–8' || value === '9+' ? 'Solid, sleep is the base of everything. ' : "Noted. We'll work on getting you more rest. ";
  if (key === 'eating')
    return value === 'Pretty balanced' || value === 'I track what I eat'
      ? 'Nice, good foundation. '
      : "No judgment, that's what we're here for. ";
  if (key === 'workouts') return value === 'Never' ? "We'll start small and build up. " : 'Good, we can build on that. ';
  if (key === 'focusAreas') return 'Great picks. ';
  return '';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.md },
  coachAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: { height: 2, backgroundColor: colors.surfaceRaised, marginHorizontal: space.xl, borderRadius: 2 },
  progressFill: { height: 2, backgroundColor: colors.primary, borderRadius: 2 },
  thread: { padding: space.xl, gap: space.md },
  bubble: { maxWidth: '85%', paddingVertical: 11, paddingHorizontal: 14, borderRadius: radius.lg },
  theirs: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  mine: { backgroundColor: colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  composer: { padding: space.xl, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
