import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LockedScreen } from '../components/Locked';
import { BackHeader, Button, Card, GradientCard, Screen } from '../components/ui';
import { bigWinFeel } from '../lib/feel';
import { takeProofPhoto } from '../lib/photos';
import { daysToNextQuest, QUEST_TIPS, QUEST_XP, questState, timeLeft } from '../lib/quests';
import { errorText, useStore } from '../lib/store';
import { colors, gradients, radius, space, type } from '../lib/theme';

/** This week's quest: a real-world challenge with 24 hours to do it. */
export default function Quest() {
  const { can } = useStore();
  return can('quests') ? <QuestUnlocked /> : <LockedScreen feature="quests" eyebrow="Track" title="Weekly quest" />;
}

function QuestUnlocked() {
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
    <Screen>
      <BackHeader eyebrow="One a week · 5× XP" title="Weekly quest" />
      {state === 'none' ? (
        <GradientCard colors={gradients.quest} style={{ alignItems: 'center', padding: space.xl }}>
          <Ionicons name="flag" size={40} color="#fff" />
          <Text style={[type.title, { textAlign: 'center', color: '#fff' }]}>This week’s quest is waiting</Text>
          <Text style={[type.body, { color: 'rgba(255,255,255,0.92)', textAlign: 'center' }]}>
            A real-world challenge: a run, a hike, a swim… Finish it with a photo for +{QUEST_XP} XP (more than 5 habits’ worth). You get 24 hours once you start, and one swap if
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
    </Screen>
  );
}

const styles = StyleSheet.create({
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
