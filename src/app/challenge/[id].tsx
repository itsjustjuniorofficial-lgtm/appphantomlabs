import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { LogRow } from '../../components/ChallengeBits';
import { Avatar, BackHeader, Button, Card, ProgressBar, Screen, SectionLabel } from '../../components/ui';
import { amount, isDaily, isExercise, isOver, isPushups, mine, num, parseAmount, place, quickAdds, timeLeft } from '../../lib/challenges';
import { confirmAsk } from '../../lib/confirm';
import { dayKey } from '../../lib/dates';
import { tapFeel } from '../../lib/feel';
import type { Challenge } from '../../lib/group';
import { errorText, useLiveGroup, useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

/** One challenge: your number, everyone's bars, and what people added. */
export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { group, user, nameOf, cancelChallenge } = useStore();
  const [error, setError] = useState('');
  useLiveGroup();
  const c = group?.live.find((x) => x.id === id) ?? group?.past.find((x) => x.id === id);
  if (!group || !user) return null;
  if (!c) {
    return (
      <Screen>
        <BackHeader title="It’s gone" />
        <Text style={type.body}>This challenge was called off, or it ended a while ago.</Text>
      </Screen>
    );
  }
  const me = user.id;
  const my = mine(c, me);
  const over = isOver(c);
  const winner = c.people[0]?.finishedAt ? c.people[0] : null;
  const canCancel = !over && !c.logs.length && (c.by === me || group.leader === me);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen>
        <BackHeader title={c.title} right={<Text style={[type.small, { paddingBottom: 5 }]}>{over ? 'over' : timeLeft(c.endsAt)}</Text>} />

        {my && !over ? <Mine c={c} total={my.total} finished={!!my.finishedAt} /> : null}
        {over ? (
          <Card style={{ gap: space.md }}>
            <Text style={type.title}>{!winner ? 'Nobody finished this one.' : winner.id === me ? 'You won this one.' : `${nameOf(winner.id)} won this one.`}</Text>
            <Button
              label="Run it back"
              icon="refresh"
              onPress={() => router.push({ pathname: '/challenge/new', params: { days: c.days, ...(c.preset ? { preset: c.preset } : { title: c.title, unit: c.unit, target: c.target }) } })}
            />
            {my?.finishedAt ? <Button label="Share it" icon="share-outline" variant="ghost" onPress={() => router.push({ pathname: '/share', params: { c: c.id } })} /> : null}
          </Card>
        ) : null}

        <Card style={{ gap: 18 }}>
          {c.people.map((p, i) => {
            const m = group.members.find((x) => x.id === p.id);
            return (
              <View key={p.id} style={styles.person} accessibilityLabel={`${p.id === me ? 'You' : (m?.username ?? '')}: ${amount(p.total, c.unit)}`}>
                <Avatar uri={m?.avatarUri} name={m?.username ?? '?'} size={32} me={p.id === me} />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.between}>
                    <Text style={[type.heading, { flexShrink: 1 }]} numberOfLines={1}>
                      {p.id === me ? 'You' : m?.username}
                    </Text>
                    <Text style={[type.small, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{p.finishedAt ? `${place(i + 1)} · ${num(p.total)}` : num(p.total)}</Text>
                  </View>
                  <ProgressBar value={p.total / c.target} height={8} />
                </View>
              </View>
            );
          })}
        </Card>

        {c.logs.length ? (
          <View style={{ gap: 10 }}>
            <SectionLabel>What people added</SectionLabel>
            <Card style={{ gap: space.lg }}>
              {c.logs.map((l) => (
                <LogRow key={l.id} c={c} log={l} />
              ))}
            </Card>
            {over || group.members.length < 3 ? null : <Text style={type.small}>Two “No way” votes, and more of them than “Legit”, and it stops counting. Nobody sees who voted what.</Text>}
          </View>
        ) : null}

        {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
        {canCancel ? (
          <Button
            label="Call it off"
            variant="danger"
            onPress={() =>
              confirmAsk('Call it off?', 'Nobody has started yet, so it just goes away.', 'Call it off', () => {
                cancelChallenge(c.id).then(
                  () => (router.canGoBack() ? router.back() : router.replace('/')),
                  (e) => setError(errorText(e))
                );
              })
            }
          />
        ) : null}
        {!over ? (
          <Text style={[type.small, { textAlign: 'center' }]}>
            {c.xp} XP for doing all of it, as you go. The first one done gets 25 more.
            {isExercise(c.unit) ? ' Go at your own pace, and stop if something hurts.' : ''}
          </Text>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** Your number, and the ways to add to it. */
function Mine({ c, total, finished }: { c: Challenge; total: number; finished: boolean }) {
  const { user, addLog } = useStore();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const place_ = c.people.findIndex((p) => p.id === user?.id) + 1;
  const daily = isDaily(c.unit);
  const doneToday = daily && c.logs.some((l) => l.user === user?.id && l.day === dayKey());
  const [a, b] = quickAdds(c.unit, c.target);

  async function add(n: number) {
    setBusy(true);
    setNote(null);
    tapFeel();
    try {
      const r = await addLog(c.id, n);
      setNote({ text: r.xp > 0 ? `+${r.xp} XP` : 'Added.' });
      setTyping(false);
      setText('');
    } catch (e) {
      setNote({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }
  function addTyped() {
    const n = parseAmount(text, c.unit, c.target);
    if (typeof n === 'string') setNote({ text: n, bad: true });
    else add(n);
  }

  const big = num(total);
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text style={[styles.big, { fontSize: Math.min(104, Math.floor(420 / Math.max(4, big.length))) }]} accessibilityLabel={`You’re at ${amount(total, c.unit)}`}>
          {big}
        </Text>
        <Text style={[type.body, { color: colors.textMuted }]}>
          {finished ? (c.people.length === 1 ? 'Done.' : place_ === 1 ? 'Done. You were first.' : `Done. You were ${place(place_)}.`) : `${amount(Math.max(0, c.target - total), c.unit)} to go`}
        </Text>
        {note ? <Text style={[type.small, { color: note.bad ? colors.danger : colors.text, fontWeight: '700' }]}>{note.text}</Text> : null}
      </View>

      {finished ? (
        <Button label="Share it" icon="share-outline" onPress={() => router.push({ pathname: '/share', params: { c: c.id } })} />
      ) : daily ? (
        <Button label={doneToday ? 'Done for today' : c.unit === 'nights' ? 'I did it last night' : 'I did it today'} icon="checkmark" disabled={busy || doneToday} onPress={() => add(1)} />
      ) : typing ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TextInput
            value={text}
            onChangeText={(t) => {
              setText(t.replace(/[^0-9.,]/g, ''));
              setNote(null);
            }}
            placeholder={c.unit === 'reps' || c.unit === 'times' ? 'How many?' : `How many ${c.unit}?`}
            placeholderTextColor={colors.textFaint}
            inputMode="decimal"
            autoFocus
            maxLength={8}
            style={styles.input}
            accessibilityLabel="How many you did"
            onSubmitEditing={addTyped}
          />
          <View style={{ width: 110 }}>
            <Button label={busy ? '…' : 'Add'} disabled={busy || !text} onPress={addTyped} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label={`+${num(a)}`} variant="ghost" disabled={busy} onPress={() => add(a)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={`+${num(b)}`} variant="ghost" disabled={busy} onPress={() => add(b)} />
          </View>
          <View style={{ flex: 1.5 }}>
            <Button label="Add mine" disabled={busy} onPress={() => setTyping(true)} />
          </View>
        </View>
      )}
      {!finished && isPushups(c) ? <Button label="Count them for me" icon="videocam-outline" variant="ghost" onPress={() => router.push({ pathname: '/challenge/count', params: { id: c.id } })} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.text, fontWeight: '800', letterSpacing: -4, lineHeight: 112 },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
});
