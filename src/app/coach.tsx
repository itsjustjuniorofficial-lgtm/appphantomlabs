import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RankIcon } from '../components/RankIcon';
import { LockedScreen } from '../components/Locked';
import { Button, Card, Chip, GradientCard, Segmented } from '../components/ui';
import { markAskedCoach } from '../lib/checklist';
import { greeting, replyTo, safetyReply, STARTERS, wantsRoutineEdit, type CoachReply } from '../lib/coachTalk';
import { ageOn } from '../lib/dates';
import { bigWinFeel } from '../lib/feel';
import { takeProofPhoto } from '../lib/photos';
import { daysToNextQuest, QUEST_TIPS, QUEST_XP, questState, timeLeft } from '../lib/quests';
import { RANKS } from '../lib/ranks';
import { weekIsEmpty } from '../lib/plan/custom';
import { errorText, useStore } from '../lib/store';
import { colors, gradients, radius, space, type } from '../lib/theme';

type Msg = { from: 'me' | 'coach'; text: string; reply?: CoachReply };

// Kept for the session so closing and reopening the coach keeps the chat.
let saved: { userId?: string; msgs: Msg[] } = { msgs: [] };
const seen = new Set<string>();

/** The Phantom Coach: "Just talk" for tips, or this week's Quest. */
export default function CoachScreen() {
  const [mode, setMode] = useState<'talk' | 'quest'>('talk');
  const { can } = useStore();
  if (!can('quests')) return <LockedScreen feature="quests" eyebrow="Phantom Coach" title="Your coach" />;
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <RankIcon rank={RANKS[9]} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>Phantom Coach</Text>
          <Text style={type.small}>{mode === 'talk' ? 'Ask me anything' : 'One quest a week · 3× XP'}</Text>
        </View>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={24} color={colors.textMuted} />
        </Pressable>
      </View>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.md }}>
        <Segmented
          options={[
            { value: 'talk', label: 'Just talk' },
            { value: 'quest', label: 'Quest' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </View>
      {mode === 'talk' ? <Talk /> : <QuestView />}
    </SafeAreaView>
  );
}

function Talk() {
  const { user, plan } = useStore();
  const name = user?.name.split(' ')[0] ?? 'there';
  const fresh = saved.userId === user?.id;
  const [msgs, setMsgs] = useState<Msg[]>(fresh && saved.msgs.length ? saved.msgs : [{ from: 'coach', text: greeting(name) }]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    saved = { userId: user?.id, msgs };
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
  }, [msgs, typing, user?.id]);

  function send(input: string) {
    const q = input.trim();
    if (!q || typing) return;
    setText('');
    if (user) markAskedCoach(user.id);
    setMsgs((m) => [...m, { from: 'me', text: q }]);
    setTyping(true);
    const ctx = { name, plan, adult: user ? (ageOn(user.birthdate) ?? 0) >= 18 : false };
    let answer: Msg;
    const safe = safetyReply(q, ctx);
    if (safe) answer = { from: 'coach', text: safe.text, reply: safe };
    else if (wantsRoutineEdit(q)) {
      // Nothing to change yet: the Gym page is where you make one.
      const none = !plan || weekIsEmpty(plan.workout);
      answer = { from: 'coach', text: none ? 'Let’s make your first workout. Opening the Gym page…' : 'Let’s do it. Opening your workouts so we can change them together…' };
      setTimeout(() => router.push(none ? '/gym' : '/edit-routine'), 900);
    } else {
      const reply = replyTo(q, ctx, seen);
      answer = { from: 'coach', text: reply.text, reply };
    }
    // A short pause feels more natural.
    setTimeout(() => {
      setMsgs((m) => [...m, answer]);
      setTyping(false);
    }, answer.reply && !answer.reply.urgent ? 600 : 0);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView ref={scroller} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
        {msgs.map((m, i) => (
          <View key={i} style={[styles.bubble, m.from === 'me' ? styles.mine : styles.theirs, m.reply?.urgent && styles.urgent]}>
            <Text style={[type.body, { color: m.from === 'me' ? '#fff' : colors.text }]}>{m.text}</Text>
            {m.reply?.secrets.map((s, n) => (
              <View key={s.id} style={styles.secret}>
                <Text style={styles.secretNum}>{n + 1}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={type.body}>{s.text}</Text>
                  {s.source ? <Text style={[type.small, { fontSize: 11, color: colors.textFaint }]}>{s.source}</Text> : null}
                </View>
              </View>
            ))}
            {m.reply?.secrets.length ? (
              <Text style={[type.small, { color: colors.accent, marginTop: 4 }]}>Ask again for more.</Text>
            ) : null}
          </View>
        ))}
        {typing ? (
          <View style={[styles.bubble, styles.theirs]}>
            <ActivityIndicator color={colors.textMuted} size="small" />
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.composer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} keyboardShouldPersistTaps="handled">
          {STARTERS.map((s) => (
            <Chip key={s} label={s} onPress={() => send(s)} />
          ))}
        </ScrollView>
        <View style={styles.inputRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Ask the coach…"
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            onSubmitEditing={() => send(text)}
            returnKeyType="send"
            maxLength={300}
            accessibilityLabel="Message the coach"
          />
          <Pressable
            onPress={() => send(text)}
            style={[styles.send, !text.trim() && { opacity: 0.4 }]}
            disabled={!text.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send to coach"
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </Pressable>
        </View>
        <Text style={[type.small, { fontSize: 11, textAlign: 'center' }]}>General tips, not medical advice.</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

function QuestView() {
  const { quest, startQuest, swapQuest, completeQuest } = useStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [, tick] = useState(0);
  const state = questState(quest);

  // Keep the countdown fresh.
  useEffect(() => {
    if (state !== 'active') return;
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, [state]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setMessage({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setMessage(null);
    const photo = await takeProofPhoto();
    if (!photo) return;
    if ('error' in photo) return setMessage({ text: photo.error, bad: true });
    await run(async () => {
      const r = await completeQuest(photo.uri);
      if (r === 'done') {
        bigWinFeel();
        setMessage({ text: `Quest complete. +${QUEST_XP} XP. Legend.` });
      }
      else if (r === 'expired') setMessage({ text: 'Time ran out on this one. New quest Monday.', bad: true });
      else if (r === 'needs-photo') setMessage({ text: 'That photo didn’t upload. Try again.', bad: true });
      else if (r === 'already') setMessage({ text: 'Already done this week.' });
    });
  }

  const tips = quest ? QUEST_TIPS[quest.key] : undefined;
  const nextIn = daysToNextQuest();

  return (
    <ScrollView contentContainerStyle={{ padding: space.xl, paddingTop: space.sm, gap: space.lg }}>
      {state === 'none' ? (
        <GradientCard colors={gradients.quest} style={{ alignItems: 'center', padding: space.xl }}>
          <Ionicons name="flag" size={40} color="#fff" />
          <Text style={[type.title, { textAlign: 'center', color: '#fff' }]}>This week’s quest is waiting</Text>
          <Text style={[type.body, { color: 'rgba(255,255,255,0.92)', textAlign: 'center' }]}>
            A real-world challenge: a run, a hike, a swim… Finish it with a photo for +{QUEST_XP} XP (3× a hard habit). You get 24 hours once you start, and one swap if
            you can’t do it.
          </Text>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <View style={{ alignSelf: 'stretch' }}>
              <Button label="Start my quest" icon="flash" onPress={() => run(startQuest)} />
            </View>
          )}
        </GradientCard>
      ) : null}

      {quest && state !== 'none' ? (
        <Card style={[{ gap: space.md }, state === 'active' && { borderColor: colors.primary }, state === 'done' && { borderColor: colors.success }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Text style={type.label}>This week’s quest</Text>
            <View style={{ flex: 1 }} />
            {state === 'active' ? <Text style={styles.timer}>{timeLeft(quest.expiresAt)}</Text> : null}
            {state === 'done' ? <Text style={[styles.timer, { color: colors.success, borderColor: colors.success }]}>DONE</Text> : null}
            {state === 'missed' ? <Text style={[styles.timer, { color: colors.danger, borderColor: colors.danger }]}>MISSED</Text> : null}
          </View>
          <Text style={type.title}>{quest.title}</Text>
          <Text style={{ color: colors.gold, fontWeight: '800' }}>+{QUEST_XP} XP</Text>
          {tips && state === 'active' ? (
            <>
              <Text style={[type.body, { color: colors.textMuted }]}>{tips.how}</Text>
              <Text style={type.small}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>Photo idea: </Text>
                {tips.photo}
              </Text>
              {tips.safety ? <Text style={[type.small, { color: colors.gold }]}>{tips.safety}</Text> : null}
            </>
          ) : null}
          {state === 'active' ? (
            busy ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <View style={{ gap: space.sm }}>
                <Button label="I did it · take photo" icon="camera-outline" onPress={finish} />
                {!quest.swapped ? <Button label="Can’t do this one? Swap (1 left)" variant="ghost" icon="shuffle" onPress={() => run(swapQuest)} /> : null}
              </View>
            )
          ) : null}
          {state === 'done' ? <Text style={type.small}>Next quest in {nextIn} day{nextIn === 1 ? '' : 's'} (Monday).</Text> : null}
          {state === 'missed' ? <Text style={type.small}>The 24 hours ran out. New quest in {nextIn} day{nextIn === 1 ? '' : 's'} (Monday).</Text> : null}
        </Card>
      ) : null}

      {message ? <Text style={[type.body, { color: message.bad ? colors.danger : colors.success }]}>{message.text}</Text> : null}

      <Text style={[type.small, { color: colors.textFaint }]}>
        Quests reset every Monday. Pick a safe place, bring water, and go with someone for hikes and swims.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.md },
  thread: { padding: space.xl, paddingTop: space.sm, gap: space.md },
  bubble: { maxWidth: '88%', paddingVertical: 11, paddingHorizontal: 14, borderRadius: radius.lg, gap: 8 },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  mine: { backgroundColor: colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  urgent: { borderColor: colors.gold },
  secret: { flexDirection: 'row', gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
  secretNum: { width: 16, color: colors.accent, fontWeight: '800', marginTop: 2 },
  composer: { padding: space.xl, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, gap: space.md },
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
  timer: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '800',
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
