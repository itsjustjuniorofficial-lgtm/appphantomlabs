import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RankIcon } from '../components/RankIcon';
import { Chip } from '../components/ui';
import {
  addChoices,
  addToDay,
  cleanExerciseName,
  editableExercises,
  isExtra,
  MUSCLE_GROUPS,
  removeFromDay,
  swapChoices,
  swapInDay,
  type MuscleGroup,
  type SwapReason,
} from '../lib/plan/workout';
import { RANKS } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import type { WorkoutDay } from '../lib/types';

/**
 * Edit your workout routine by chatting with the Phantom Coach. It's a
 * scripted chat (no AI), so it works on every plan: pick a day, pick the
 * exercise you don't like, say why, and pick a swap (or type your own).
 * Every change saves right away.
 */

const FULL: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};
const isTraining = (d: WorkoutDay) => !!d.warmup;

type Msg = { from: 'me' | 'coach'; text: string; list?: string[]; note?: string };

type Step =
  | { k: 'day' }
  | { k: 'exercise'; day: string }
  | { k: 'why'; day: string; name: string }
  | { k: 'swap'; day: string; name: string; options: string[] }
  | { k: 'group'; day: string }
  | { k: 'add'; day: string; options: string[] }
  | { k: 'after'; day: string }
  | { k: 'done' };

type Action =
  | { a: 'pickDay'; day: string }
  | { a: 'pickExercise'; name: string }
  | { a: 'addStart' }
  | { a: 'why'; reason?: SwapReason }
  | { a: 'remove' }
  | { a: 'keep' }
  | { a: 'swapTo'; name: string }
  | { a: 'group'; group: MuscleGroup }
  | { a: 'addName'; name: string }
  | { a: 'more' }
  | { a: 'otherDay' }
  | { a: 'undo' }
  | { a: 'done' }
  | { a: 'unknown' };

type Option = { label: string; action: Action };

const REASONS: { label: string; reason: SwapReason }[] = [
  { label: 'It hurts or feels off', reason: 'hurts' },
  { label: 'I don’t have the equipment', reason: 'equipment' },
  { label: 'Too hard', reason: 'hard' },
  { label: 'Too easy', reason: 'easy' },
  { label: 'Bored of it', reason: 'bored' },
];

const GROUP_WORDS: [RegExp, MuscleGroup][] = [
  [/chest|pec/i, 'Chest'],
  [/glute|hamstring|booty|butt/i, 'Glutes & hamstrings'],
  [/back|lat|row/i, 'Back'],
  [/shoulder|delt/i, 'Shoulders'],
  [/arm|bicep|tricep/i, 'Arms'],
  [/leg|quad|squat/i, 'Legs'],
  [/\babs?\b|core|six/i, 'Abs'],
  [/calf|calves/i, 'Calves'],
];

/** Best match for typed text among names, by shared words ("squat" → "Goblet squat"). */
function closest(text: string, names: string[]): string | null {
  const t = text.toLowerCase();
  let best: string | null = null;
  let bestScore = 0;
  for (const n of names) {
    if (t.includes(n.toLowerCase())) return n;
    const words = n.toLowerCase().replace(/[()]/g, '').split(/\s+/).filter((w) => w.length >= 3);
    const score = words.filter((w) => t.includes(w.replace(/s$/, ''))).length;
    if (score > bestScore) {
      best = n;
      bestScore = score;
    }
  }
  return best;
}

function dayIn(text: string, days: WorkoutDay[]): WorkoutDay | null {
  const short = Object.keys(FULL).find((d) => new RegExp(`\\b${d}`, 'i').test(text));
  if (short) return days.find((d) => d.day === short) ?? null;
  const t = text.toLowerCase();
  return days.find((d) => isTraining(d) && t.includes(d.focus.split(/[:\s(]/)[0].toLowerCase())) ?? null;
}

function lineText(line: string): string {
  const [name, ...rest] = line.split(' · ');
  return rest.length ? `${name} — ${rest.join(' · ')}` : name;
}

export default function EditRoutineScreen() {
  const { plan, checkIn, saveWorkoutDays } = useStore();
  const answers = checkIn ?? {};
  const [days, setDays] = useState<WorkoutDay[]>(plan?.workout ?? []);
  const [history, setHistory] = useState<WorkoutDay[][]>([]);
  const [step, setStep] = useState<Step>({ k: 'day' });
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    {
      from: 'coach',
      text: 'Let’s make your workouts yours. Which day do you want to change?',
      list: (plan?.workout ?? []).filter(isTraining).map((d) => `${FULL[d.day]}: ${d.focus}`),
    },
  ]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
  }, [msgs, busy]);

  if (!plan) return null;
  const dayOf = (d: string) => days.find((x) => x.day === d)!;

  // ── What the coach says at each step ──
  function dayPrompt(d: WorkoutDay): Msg {
    return {
      from: 'coach',
      text: `Here’s ${FULL[d.day]}, ${d.focus}. Which exercise do you want to change? Or add a new one.`,
      list: d.exercises.filter((l) => !isExtra(l)).map((l, i) => `${i + 1}. ${lineText(l)}`),
    };
  }

  function swapPrompt(name: string, reason: SwapReason | undefined, options: string[]): Msg {
    const lead: Record<SwapReason, string> = {
      hurts: 'Don’t push through pain. These are easier on your joints and work the same muscles:',
      equipment: 'No problem. These need less gear:',
      hard: 'These work the same muscles and are easier to learn. Whatever you pick, start light and nail the form:',
      easy: 'Quick tip first: adding a little weight or 1–2 reps is how you keep growing. If you still want something new, these work the same muscles:',
      bored: 'Fair. Something new keeps it fun. Same muscles, different move:',
    };
    if (!options.length) {
      return {
        from: 'coach',
        text: `I don’t have a close match for ${name} with your equipment. Type the exercise you want instead, or remove it.`,
      };
    }
    return {
      from: 'coach',
      text: reason ? lead[reason] : 'These work the same muscles:',
      list: options,
      note: reason === 'hurts' ? 'If it keeps hurting, get it checked by a doctor or physio.' : 'Or type the exercise you want.',
    };
  }

  /** Saves a change; on failure the coach says so and nothing changes. */
  async function commit(next: WorkoutDay[]): Promise<boolean> {
    setBusy(true);
    try {
      await saveWorkoutDays(next);
      setHistory((h) => [...h, days]);
      setDays(next);
      return true;
    } catch (e) {
      say({ from: 'coach', text: `That didn’t save: ${errorText(e)}` });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function say(...m: Msg[]) {
    setMsgs((prev) => [...prev, ...m]);
  }

  function afterChange(day: string, text: string, next: WorkoutDay[]) {
    const count = editableExercises(next.find((d) => d.day === day)!).length;
    say({
      from: 'coach',
      text: `${text} Anything else?`,
      note: count >= 8 ? `${FULL[day]} has ${count} exercises now. That’s a long session, so drop one if you run short on time.` : undefined,
    });
    setStep({ k: 'after', day });
  }

  // ── Turning typed text into an action ──
  function parse(input: string): Action {
    const t = input.trim();
    if (/^(done|i'?m done|im done|that'?s (it|all)|finish(ed)?|no( thanks)?|nope|all good|nothing|close)\b/i.test(t)) return { a: 'done' };
    if (/\bundo\b|go back|change it back/i.test(t)) return { a: 'undo' };
    if (/(another|different|other) day/i.test(t)) return { a: 'otherDay' };
    switch (step.k) {
      case 'day': {
        const d = dayIn(t, days);
        return d ? { a: 'pickDay', day: d.day } : { a: 'unknown' };
      }
      case 'exercise': {
        if (/\badd\b|new (one|exercise)|more/i.test(t)) return { a: 'addStart' };
        const d = dayIn(t, days);
        if (d && d.day !== step.day) return { a: 'pickDay', day: d.day };
        const n = closest(t, editableExercises(dayOf(step.day)));
        return n ? { a: 'pickExercise', name: n } : { a: 'unknown' };
      }
      case 'why':
        if (/remove|delete|drop|get rid|take (it )?out/i.test(t)) return { a: 'remove' };
        if (/\bkeep\b|never ?mind|nvm/i.test(t)) return { a: 'keep' };
        if (/hurt|pain|knee|back|shoulder|wrist|elbow|hip|feel|injur|sore/i.test(t)) return { a: 'why', reason: 'hurts' };
        if (/equip|don'?t have|no (barbell|machine|cable|bench|dumbbell|gym)|home/i.test(t)) return { a: 'why', reason: 'equipment' };
        if (/easy|light|boring.*easy/i.test(t)) return { a: 'why', reason: 'easy' };
        if (/hard|heavy|can'?t|difficult|tough/i.test(t)) return { a: 'why', reason: 'hard' };
        if (/bor|hate|don'?t like|dislike|new|different|switch|swap|change/i.test(t)) return { a: 'why', reason: 'bored' };
        return { a: 'why' };
      case 'swap': {
        if (/remove|delete|drop|get rid/i.test(t)) return { a: 'remove' };
        if (/\bkeep\b|never ?mind|nvm/i.test(t)) return { a: 'keep' };
        const n = closest(t, step.options);
        const typed = cleanExerciseName(t.replace(/^(switch|swap|change|replace)( it)? (to|for|with) /i, ''));
        // A clear match to an option wins; otherwise use what they typed.
        if (n && (t.toLowerCase().includes(n.toLowerCase()) || !typed)) return { a: 'swapTo', name: n };
        return typed ? { a: 'swapTo', name: typed } : { a: 'unknown' };
      }
      case 'group': {
        const g = GROUP_WORDS.find(([re]) => re.test(t));
        return g ? { a: 'group', group: g[1] } : { a: 'unknown' };
      }
      case 'add': {
        const n = closest(t, step.options);
        const typed = cleanExerciseName(t.replace(/^(add|i want( to add)?) /i, ''));
        if (n && (t.toLowerCase().includes(n.toLowerCase()) || !typed)) return { a: 'addName', name: n };
        return typed ? { a: 'addName', name: typed } : { a: 'unknown' };
      }
      case 'after': {
        const d = dayIn(t, days);
        if (d && d.day !== step.day) return { a: 'pickDay', day: d.day };
        if (/\badd\b/i.test(t)) return { a: 'addStart' };
        const n = closest(t, editableExercises(dayOf(step.day)));
        if (n) return { a: 'pickExercise', name: n };
        if (/yes|yeah|yep|sure|more|else|another/i.test(t)) return { a: 'more' };
        return { a: 'unknown' };
      }
      default:
        return { a: 'unknown' };
    }
  }

  // ── Doing it ──
  async function act(action: Action) {
    switch (action.a) {
      case 'done':
        say({
          from: 'coach',
          text: history.length
            ? 'Saved. Your Gym page has the new routine. Come back anytime to change it again.'
            : 'All good. Your routine stays the same. Come back anytime.',
          note: history.length ? 'Heads up: redoing your check-in builds a fresh plan and replaces these edits.' : undefined,
        });
        setStep({ k: 'done' });
        return;
      case 'undo': {
        const prev = history[history.length - 1];
        if (!prev) {
          say({ from: 'coach', text: 'Nothing to undo yet.' });
          return;
        }
        setBusy(true);
        try {
          await saveWorkoutDays(prev);
          setDays(prev);
          setHistory((h) => h.slice(0, -1));
          say({ from: 'coach', text: 'Undone. It’s back to how it was. What next?' });
          setStep(step.k === 'day' || step.k === 'done' ? { k: 'day' } : { k: 'after', day: 'day' in step ? step.day : 'Mon' });
        } catch (e) {
          say({ from: 'coach', text: `That didn’t save: ${errorText(e)}` });
        } finally {
          setBusy(false);
        }
        return;
      }
      case 'otherDay':
        say({ from: 'coach', text: 'Which day?', list: days.filter(isTraining).map((d) => `${FULL[d.day]}: ${d.focus}`) });
        setStep({ k: 'day' });
        return;
      case 'pickDay': {
        const d = dayOf(action.day);
        if (!isTraining(d)) {
          say({
            from: 'coach',
            text: `${FULL[d.day]} is a rest day. Rest is when your muscles actually grow, so I’d keep it. Want to train more days? Redo your check-in. Which training day do you want to change?`,
          });
          setStep({ k: 'day' });
          return;
        }
        say(dayPrompt(d));
        setStep({ k: 'exercise', day: d.day });
        return;
      }
      case 'more':
        say(dayPrompt(dayOf('day' in step ? step.day : 'Mon')));
        if ('day' in step) setStep({ k: 'exercise', day: step.day });
        return;
      case 'pickExercise':
        if (!('day' in step)) return;
        say({ from: 'coach', text: `What don’t you like about ${action.name}?` });
        setStep({ k: 'why', day: step.day, name: action.name });
        return;
      case 'why': {
        if (step.k !== 'why') return;
        const options = swapChoices(step.name, answers, dayOf(step.day), days, action.reason);
        say(swapPrompt(step.name, action.reason, options));
        setStep({ k: 'swap', day: step.day, name: step.name, options });
        return;
      }
      case 'keep':
        if (!('day' in step)) return;
        say({ from: 'coach', text: 'Keeping it. Anything else?' });
        setStep({ k: 'after', day: step.day });
        return;
      case 'remove': {
        if (step.k !== 'why' && step.k !== 'swap') return;
        const day = dayOf(step.day);
        if (editableExercises(day).length <= 1) {
          say({ from: 'coach', text: `That’s the only exercise on ${FULL[step.day]}. Swap it for something else, or add another one first.` });
          return;
        }
        const next = days.map((d) => (d.day === step.day ? removeFromDay(d, step.name) : d));
        if (await commit(next)) afterChange(step.day, `Done. Took ${step.name} off ${FULL[step.day]}.`, next);
        return;
      }
      case 'swapTo': {
        if (step.k !== 'swap') return;
        const next = days.map((d) => (d.day === step.day ? swapInDay(d, step.name, action.name, answers) : d));
        if (await commit(next)) afterChange(step.day, `Done. ${step.name} → ${action.name} on ${FULL[step.day]}, with sets and reps to match.`, next);
        return;
      }
      case 'addStart':
        if (!('day' in step)) return;
        say({ from: 'coach', text: 'What do you want to work more? Pick a muscle.' });
        setStep({ k: 'group', day: step.day });
        return;
      case 'group': {
        if (step.k !== 'group') return;
        const options = addChoices(action.group, answers, dayOf(step.day));
        say(
          options.length
            ? { from: 'coach', text: `For ${action.group.toLowerCase()}, these fit your equipment:`, list: options, note: 'Or type the exercise you want.' }
            : { from: 'coach', text: `${FULL[step.day]} already has my picks for that. Type the exercise you want to add.` }
        );
        setStep({ k: 'add', day: step.day, options });
        return;
      }
      case 'addName': {
        if (step.k !== 'add') return;
        if (editableExercises(dayOf(step.day)).some((n) => n.toLowerCase() === action.name.toLowerCase())) {
          say({ from: 'coach', text: `${action.name} is already on ${FULL[step.day]}. Pick something else.` });
          return;
        }
        if (editableExercises(dayOf(step.day)).length >= 10) {
          say({ from: 'coach', text: `${FULL[step.day]} is full (10 exercises). Remove or swap one instead.` });
          setStep({ k: 'after', day: step.day });
          return;
        }
        const next = days.map((d) => (d.day === step.day ? addToDay(d, action.name, answers) : d));
        if (await commit(next)) afterChange(step.day, `Added ${action.name} to ${FULL[step.day]}.`, next);
        return;
      }
      case 'unknown':
        say({ from: 'coach', text: hint() });
        return;
    }
  }

  function hint(): string {
    switch (step.k) {
      case 'day':
        return 'Tell me a day, like “Monday”, or tap one below.';
      case 'exercise':
        return 'Which exercise? Type part of its name, or tap one below.';
      case 'group':
        return 'Pick a muscle below, like chest, back or legs.';
      case 'after':
        return 'Want to change something else? Tap an option below.';
      default:
        return 'Tap one of the options below.';
    }
  }

  function send(label: string, action?: Action) {
    const q = label.trim();
    if (!q || busy || step.k === 'done') return;
    setText('');
    say({ from: 'me', text: q });
    act(action ?? parse(q));
  }

  // ── Buttons under the chat ──
  function options(): Option[] {
    const done: Option = { label: 'I’m done', action: { a: 'done' } };
    const otherDay: Option = { label: 'Another day', action: { a: 'otherDay' } };
    const undo: Option[] = history.length ? [{ label: 'Undo last change', action: { a: 'undo' } }] : [];
    switch (step.k) {
      case 'day':
        return [...days.filter(isTraining).map((d) => ({ label: `${d.day} · ${d.focus.split(':')[0]}`, action: { a: 'pickDay', day: d.day } as Action })), ...undo, done];
      case 'exercise':
        return [
          ...editableExercises(dayOf(step.day)).map((n) => ({ label: n, action: { a: 'pickExercise', name: n } as Action })),
          { label: '+ Add an exercise', action: { a: 'addStart' } },
          otherDay,
          done,
        ];
      case 'why':
        return [
          ...REASONS.map((r) => ({ label: r.label, action: { a: 'why', reason: r.reason } as Action })),
          { label: 'Remove it', action: { a: 'remove' } },
          { label: 'Keep it', action: { a: 'keep' } },
        ];
      case 'swap':
        return [
          ...step.options.map((n) => ({ label: n, action: { a: 'swapTo', name: n } as Action })),
          { label: 'Remove it', action: { a: 'remove' } },
          { label: 'Keep it', action: { a: 'keep' } },
        ];
      case 'group':
        return MUSCLE_GROUPS.map((g) => ({ label: g, action: { a: 'group', group: g } as Action }));
      case 'add':
        return [...step.options.map((n) => ({ label: n, action: { a: 'addName', name: n } as Action })), { label: 'Never mind', action: { a: 'keep' } }];
      case 'after':
        return [{ label: `Change more on ${step.day}`, action: { a: 'more' } }, otherDay, ...undo, done];
      default:
        return [];
    }
  }

  const typing = step.k === 'swap' || step.k === 'add';

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <RankIcon rank={RANKS[9]} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>Phantom Coach</Text>
          <Text style={type.small}>Editing your workouts</Text>
        </View>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.navigate('/gym'))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={24} color={colors.textMuted} />
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView ref={scroller} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
          {msgs.map((m, i) => (
            <View key={i} style={[styles.bubble, m.from === 'me' ? styles.mine : styles.theirs]}>
              <Text style={[type.body, { color: m.from === 'me' ? '#fff' : colors.text }]}>{m.text}</Text>
              {m.list?.map((l) => (
                <Text key={l} style={[type.body, styles.listItem]}>
                  {l}
                </Text>
              ))}
              {m.note ? <Text style={[type.small, { color: colors.accent }]}>{m.note}</Text> : null}
            </View>
          ))}
          {busy ? (
            <View style={[styles.bubble, styles.theirs]}>
              <ActivityIndicator color={colors.textMuted} size="small" />
            </View>
          ) : null}
        </ScrollView>
        <View style={styles.composer}>
          {step.k === 'done' ? (
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/gym'))} style={styles.doneButton} accessibilityRole="button">
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Back to my plan</Text>
            </Pressable>
          ) : (
            <>
              <ScrollView style={{ maxHeight: 150 }} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
                {options().map((o) => (
                  <Chip key={o.label} label={o.label} onPress={() => send(o.label, o.action)} />
                ))}
              </ScrollView>
              <View style={styles.inputRow}>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder={typing ? 'Or type an exercise…' : 'Type here…'}
                  placeholderTextColor={colors.textFaint}
                  style={styles.input}
                  onSubmitEditing={() => send(text)}
                  returnKeyType="send"
                  maxLength={120}
                  accessibilityLabel="Message the coach"
                />
                <Pressable
                  onPress={() => send(text)}
                  style={[styles.send, (!text.trim() || busy) && { opacity: 0.4 }]}
                  disabled={!text.trim() || busy}
                  accessibilityRole="button"
                  accessibilityLabel="Send"
                >
                  <Ionicons name="arrow-up" size={20} color="#fff" />
                </Pressable>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.md },
  thread: { padding: space.xl, paddingTop: space.sm, gap: space.md },
  bubble: { maxWidth: '88%', paddingVertical: 11, paddingHorizontal: 14, borderRadius: radius.lg, gap: 6 },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  mine: { backgroundColor: colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  listItem: { color: colors.textMuted, fontSize: 14 },
  composer: { padding: space.xl, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  input: {
    flex: 1,
    minHeight: 46,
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
  doneButton: { height: 50, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
