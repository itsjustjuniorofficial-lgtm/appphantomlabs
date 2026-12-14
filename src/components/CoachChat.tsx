import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { activeQuestions, type CoachQuestion } from '../lib/coach';
import type { Answers } from '../lib/plan/answers';
import { colors, radius, space, type } from '../lib/theme';
import type { CheckIn } from '../lib/types';
import { Button, Chip } from './ui';

type Entry = { key: string; display: string };
type Bubble = { from: 'coach' | 'me'; text: string };

const MAX_TYPED = 300;

/**
 * Chat-style check-in. The coach asks one question at a time; tap an answer
 * or type your own. "Back" undoes the last answer.
 */
export function CoachChat({ name, onDone, onClose }: { name: string; onDone: (c: CheckIn) => Promise<void>; onClose?: () => void }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [log, setLog] = useState<Entry[]>([]);
  const [typing, setTyping] = useState(false);
  const [custom, setCustom] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const questions = useMemo(() => activeQuestions(answers), [answers]);
  const answered = new Set(log.map((e) => e.key));
  const q: CoachQuestion | undefined = questions.find((x) => !answered.has(x.key));
  const finished = !q;
  const total = questions.length;
  const done = Math.min(log.length, total);

  // The conversation so far: each question, then the answer to it.
  const bubbles: Bubble[] = [];
  log.forEach((e, i) => {
    const asked = questions.find((x) => x.key === e.key);
    const prev = i > 0 ? log[i - 1] : null;
    const prevQ = prev ? questions.find((x) => x.key === prev.key) : undefined;
    const lead = prev && prevQ?.react ? prevQ.react(prev.display, answers) : '';
    if (asked) bubbles.push({ from: 'coach', text: lead + asked.prompt(name, answers) });
    bubbles.push({ from: 'me', text: e.display });
  });
  if (!typing) {
    const last = log[log.length - 1];
    const lastQ = last ? questions.find((x) => x.key === last.key) : undefined;
    const lead = last && lastQ?.react ? lastQ.react(last.display, answers) : '';
    if (q) bubbles.push({ from: 'coach', text: lead + q.prompt(name, answers) });
    else
      bubbles.push({
        from: 'coach',
        text:
          lead +
          'That’s everything. I built your plan: a weekly workout with exact exercises, sets and reps, plus your cardio; your daily calories, protein, carbs and fat with a food list and meal ideas; food swaps; and a bedtime plan. After this, head to Track and set your own habits and goals. You choose them.',
      });
  }

  useEffect(() => {
    const t = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [log.length, typing, custom]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  function answer(display: string, value: string | string[]) {
    if (!q) return;
    setAnswers((a) => ({ ...a, [q.key]: value }));
    setLog((l) => [...l, { key: q.key, display }]);
    setPicked([]);
    setText('');
    setInputError(null);
    setCustom(false);
    setTyping(true);
    timer.current = setTimeout(() => setTyping(false), 650);
  }

  function back() {
    const last = log[log.length - 1];
    if (!last) return;
    if (timer.current) clearTimeout(timer.current);
    setTyping(false);
    setLog((l) => l.slice(0, -1));
    setAnswers((a) => {
      const next = { ...a };
      delete next[last.key];
      return next;
    });
    setPicked([]);
    setText('');
    setInputError(null);
    setCustom(false);
  }

  /** Send what they typed, unless the question says it doesn't make sense. */
  function sendTyped() {
    if (!q || !typed) return;
    const problem = q.check?.(typed) ?? null;
    if (problem) {
      setInputError(problem);
      return;
    }
    if (q.multi) {
      setPicked((m) => (m.includes(typed) ? m : [...m, typed]));
      setText('');
      setCustom(false);
    } else answer(typed, typed);
  }

  async function finish() {
    setSaving(true);
    setSaveError(null);
    // Keep only answers to questions that still apply.
    const keep: Answers = {};
    for (const x of activeQuestions(answers)) if (answers[x.key] !== undefined) keep[x.key] = answers[x.key];
    try {
      await onDone({ ...keep, completedAt: new Date().toISOString() } as CheckIn);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save. Check your connection and try again.');
      setSaving(false);
    }
  }

  const typed = text.trim();
  const showInput = q && (q.freeText || custom);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <View style={styles.coachAvatar}>
          <Ionicons name="sparkles" size={16} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>Phantom Coach</Text>
          <Text style={type.small}>{finished ? 'Check-in complete' : `Question ${done + 1} of ${total}`}</Text>
        </View>
        {log.length > 0 && !saving ? (
          <Pressable onPress={back} hitSlop={10} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Change last answer">
            <Ionicons name="arrow-undo" size={14} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '600' }}>Back</Text>
          </Pressable>
        ) : null}
        {onClose ? (
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(done / Math.max(total, 1)) * 100}%` }]} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView ref={scroller} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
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
            typing ? null : (
              <View style={{ gap: space.sm }}>
                {saveError ? <Text style={[type.small, { color: colors.danger }]}>{saveError}</Text> : null}
                <Button label={saving ? 'Building your plan…' : 'See my plan'} disabled={saving} icon="arrow-forward" onPress={finish} />
              </View>
            )
          ) : typing ? null : (
            <View style={{ gap: space.md }}>
              {/* Options (quick picks for typed questions) */}
              {q.options && !custom ? (
                <View style={styles.chips}>
                  {(q.multi ? [...q.options, ...picked.filter((p) => !q.options!.includes(p))] : q.options).map((o) => (
                    <Chip
                      key={o}
                      label={o}
                      selected={picked.includes(o)}
                      onPress={() => (q.multi ? setPicked((m) => (m.includes(o) ? m.filter((x) => x !== o) : [...m, o])) : answer(o, o))}
                    />
                  ))}
                  {!q.freeText ? <Chip label={q.multi ? 'Add my own' : 'Type my own'} icon="create-outline" onPress={() => setCustom(true)} /> : null}
                </View>
              ) : null}

              {showInput ? (
                <View style={{ gap: space.sm }}>
                  <View style={styles.inputRow}>
                    <TextInput
                      value={text}
                      onChangeText={(t) => {
                        setText(t);
                        if (inputError) setInputError(null);
                      }}
                      keyboardType={q.numeric ? Platform.select({ ios: 'numbers-and-punctuation', default: 'default' }) : 'default'}
                      placeholder={q.placeholder ?? 'Type your answer'}
                      placeholderTextColor={colors.textFaint}
                      style={styles.input}
                      multiline
                      maxLength={MAX_TYPED}
                      autoFocus={custom}
                    />
                    <Pressable
                      onPress={sendTyped}
                      style={[styles.send, { opacity: typed ? 1 : 0.4 }]}
                      accessibilityRole="button"
                      accessibilityLabel={q.multi ? 'Add answer' : 'Send answer'}
                    >
                      <Ionicons name={q.multi ? 'add' : 'arrow-up'} size={20} color="#fff" />
                    </Pressable>
                  </View>
                  {inputError ? <Text style={[type.small, { color: colors.danger }]}>{inputError}</Text> : null}
                  {custom ? (
                    <Pressable onPress={() => setCustom(false)} hitSlop={8}>
                      <Text style={{ color: colors.textMuted, fontSize: 13 }}>← Back to options</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {q.multi && !custom ? <Button label="Done" disabled={picked.length === 0} onPress={() => answer(picked.join(', '), picked)} /> : null}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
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
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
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
  composer: { padding: space.xl, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, gap: space.sm },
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
