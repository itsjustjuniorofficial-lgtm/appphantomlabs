import { Ionicons } from '@expo/vector-icons';
import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { activeQuestions, PART_TEXT, type CheckInPart, type Question } from '../lib/checkIn';
import type { Answers } from '../lib/plan/answers';
import { colors, radius, space, type } from '../lib/theme';
import { Button, Chip } from './ui';

const MAX_TYPED = 300;

/**
 * The check-in, or one short part of it: one question on the screen at a time.
 * Tap an answer or type your own. "Back" undoes the last answer.
 */
export function CheckInForm({
  name,
  part = 'start',
  current = null,
  onDone,
  onClose,
}: {
  name: string;
  part?: CheckInPart;
  /** Answers from last time. Only what's asked here changes. */
  current?: Answers | null;
  onDone: (answers: Answers) => Promise<void>;
  onClose?: () => void;
}) {
  const words = PART_TEXT[part];
  const hello = part === 'start' && current ? 'Let’s refresh your plan.' : words.hello;
  const [answers, setAnswers] = useState<Answers>({});
  const [log, setLog] = useState<string[]>([]);
  const [custom, setCustom] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const waiting = useRef(false);

  const questions = useMemo(() => activeQuestions({ ...current, ...answers }, part), [answers, current, part]);
  const answered = new Set(log);
  const q: Question | undefined = questions.find((x) => !answered.has(x.key));
  const finished = !q;
  const total = questions.length;
  const done = Math.min(log.length, total);

  function answer(value: string | string[]) {
    // A double tap shouldn't also answer the next question.
    if (!q || waiting.current) return;
    waiting.current = true;
    setTimeout(() => (waiting.current = false), 250);
    setAnswers((a) => ({ ...a, [q.key]: value }));
    setLog((l) => [...l, q.key]);
    clearInput();
  }

  function clearInput() {
    setPicked([]);
    setText('');
    setInputError(null);
    setCustom(false);
  }

  function back() {
    const last = log[log.length - 1];
    if (!last) return;
    setLog((l) => l.slice(0, -1));
    setAnswers((a) => {
      const next = { ...a };
      delete next[last];
      return next;
    });
    clearInput();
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
    } else answer(typed);
  }

  async function finish() {
    setSaving(true);
    setSaveError(null);
    // Keep only answers to questions that still apply.
    const keep: Answers = {};
    for (const x of questions) if (answers[x.key] !== undefined) keep[x.key] = answers[x.key];
    try {
      await onDone(keep);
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
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>{finished ? `${words.title} complete` : words.title}</Text>
          <Text style={type.small}>{finished ? 'All done' : `Question ${done + 1} of ${total}`}</Text>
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
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {finished ? (
            <View style={styles.finished}>
              <Ionicons name="checkmark-circle" size={64} color={colors.success} />
              <Text style={[type.title, { textAlign: 'center' }]}>That’s it, {name.split(' ')[0]}</Text>
              <Text style={[type.body, { textAlign: 'center', color: colors.textMuted }]}>{words.done}</Text>
            </View>
          ) : (
            <View style={{ gap: space.lg }}>
              <View style={{ gap: space.sm }}>
                {!log.length ? <Text style={[type.body, { color: colors.textMuted }]}>{hello}</Text> : null}
                <Text style={type.title} accessibilityRole="header">
                  {q.prompt(name, answers)}
                </Text>
              </View>
              {/* Options (quick picks for typed questions) */}
              {q.options && !custom ? (
                <View style={styles.chips}>
                  {(q.multi ? [...q.options, ...picked.filter((p) => !q.options!.includes(p))] : q.options).map((o) => (
                    <Chip
                      key={o}
                      label={o}
                      selected={picked.includes(o)}
                      onPress={() => (q.multi ? setPicked((m) => (m.includes(o) ? m.filter((x) => x !== o) : [...m, o])) : answer(o))}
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
                      <Ionicons name={q.multi ? 'add' : 'arrow-up'} size={20} color={colors.onPrimary} />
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

            </View>
          )}
        </ScrollView>

        {finished ? (
          <View style={styles.bottom}>
            {saveError ? <Text style={[type.small, { color: colors.danger }]}>{saveError}</Text> : null}
            <Button label={saving ? 'Building your plan…' : words.button} disabled={saving} icon="arrow-forward" onPress={finish} />
          </View>
        ) : q.multi && !custom ? (
          <View style={styles.bottom}>
            <Button label="Done" disabled={picked.length === 0} onPress={() => answer(picked)} />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.md },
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
  body: { padding: space.xl, paddingTop: space.xxl, flexGrow: 1 },
  finished: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  bottom: { padding: space.xl, paddingTop: space.md, gap: space.sm },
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
