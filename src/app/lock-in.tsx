import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Squares } from '../components/LockIn';
import { Avatar, BackHeader, Button, Card, Chip, ProgressBar, Screen, SectionLabel, type IconName } from '../components/ui';
import * as api from '../lib/api';
import { confirmAsk } from '../lib/confirm';
import { dayKey } from '../lib/dates';
import { bigWinFeel, tapFeel } from '../lib/feel';
import { LOCK_IN_DAYS, LOCK_IN_IDEAS, LOCK_IN_MAX_HABITS, LOCK_IN_XP, lockInText, lockInView, type LockInIdea } from '../lib/lockIn';
import { rankFor } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

type Mate = { id: string; username: string; avatarUri?: string; totalXp: number; days: number };

/** The 30-day Lock In: pick habits, fill 30 squares, alone or with your crew. */
export default function LockInScreen() {
  const { user, habits, lockIn, can, stopLockIn } = useStore();
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  // Undefined until loaded, null without a crew.
  const [mates, setMates] = useState<Mate[] | null | undefined>(undefined);
  const community = can('community');
  const v = lockInView(lockIn, habits, dayKey());

  useFocusEffect(
    useCallback(() => {
      if (!community) return;
      let alive = true;
      Promise.all([api.myCrew(), api.crewActivity()])
        .then(([crew, activity]) => {
          if (!alive) return;
          setMates(crew && crew.members.map((m) => ({ id: m.id, username: m.username, avatarUri: m.avatarUri, totalXp: m.totalXp, days: activity[m.id]?.lockDays ?? 0 })));
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [community])
  );

  if (!lockIn) {
    return (
      <Screen>
        <BackHeader title="30-day Lock In" />
        <Text style={type.body}>This isn’t switched on yet. Check back soon.</Text>
      </Screen>
    );
  }

  if (picking || v.state === 'none') {
    return <Picker editing={v.state === 'on'} start={v.state === 'on' ? v.habits.map((h) => h.id) : []} onDone={() => setPicking(false)} onCancel={v.state === 'none' ? undefined : () => setPicking(false)} />;
  }

  // Your own row counts today's taps right away.
  const crew = mates?.map((m) => (m.id === user?.id ? { ...m, days: v.filled } : m)).sort((a, b) => b.days - a.days);
  const on = v.state === 'on';

  return (
    <Screen>
      <BackHeader title="30-day Lock In" />

      <View style={styles.hero}>
        <Text style={type.display}>{on ? `${v.filled} of ${LOCK_IN_DAYS}` : '30 for 30 🔒'}</Text>
        <Text style={[type.body, { color: v.todayFilled ? colors.success : colors.textMuted }]}>{lockInText(v)}</Text>
        <Squares filled={v.filled} perRow={6} numbers />
      </View>

      <Button label={on ? 'Share my squares' : 'Share it'} icon="share-social" variant={on && !v.todayFilled ? 'ghost' : 'primary'} onPress={() => router.push('/recap?card=lockin')} />
      {!on ? <Button label="Go again" icon="refresh" variant="ghost" onPress={() => setPicking(true)} /> : null}

      {on ? (
        <Card style={{ gap: space.md }}>
          <Text style={type.heading}>Today</Text>
          {v.habits.map((h) => {
            const done = h.completions.includes(dayKey());
            return (
              <View key={h.id} style={styles.row}>
                <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={done ? colors.success : colors.textFaint} />
                <Text style={[type.body, { flex: 1 }, done && { color: colors.textMuted }]}>{h.title}</Text>
              </View>
            );
          })}
          {!v.todayFilled && v.habits.length ? <Button label="Check them off" icon="checkmark" onPress={() => router.navigate('/')} /> : null}
          <Button label="Change habits" variant="ghost" icon="create-outline" onPress={() => setPicking(true)} />
        </Card>
      ) : null}

      {community && crew ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Your crew</SectionLabel>
          {crew.map((m) => (
            <View key={m.id} style={styles.mate}>
              <Avatar uri={m.avatarUri} name={m.username} size={32} ringColor={rankFor(m.totalXp).color} />
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row' }}>
                  <Text style={[type.body, { flex: 1, fontWeight: '700' }]} numberOfLines={1}>
                    {m.id === user?.id ? 'You' : `@${m.username}`}
                  </Text>
                  <Text style={type.small}>{m.days ? `${m.days}/${LOCK_IN_DAYS}` : 'Not yet'}</Text>
                </View>
                <ProgressBar value={m.days / LOCK_IN_DAYS} color={colors.sleep} height={6} />
              </View>
            </View>
          ))}
          <Button label="Tell your crew" icon="chatbubbles" variant="ghost" onPress={() => router.push('/crew-chat')} />
        </View>
      ) : community && crew === null ? (
        <Card style={{ gap: space.md }}>
          <Text style={type.heading}>Do it with a crew</Text>
          <Text style={type.small}>You’ll see each other’s squares fill up. They never see which habits you picked.</Text>
          <Button label="Find a crew" icon="people" variant="ghost" onPress={() => router.navigate({ pathname: '/community', params: { tab: 'crew' } })} />
        </Card>
      ) : null}

      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {on ? (
        <Button
          label="Stop this Lock In"
          variant="danger"
          onPress={() =>
            confirmAsk('Stop this Lock In?', `You’ll lose your ${v.filled} square${v.filled === 1 ? '' : 's'}. Your habits and XP stay. If you only missed a few days, just keep going: nothing resets.`, 'Stop', () => {
              setError('');
              stopLockIn().catch((e) => setError(errorText(e)));
            })
          }
        />
      ) : null}
    </Screen>
  );
}

function Picker({ editing, start, onDone, onCancel }: { editing: boolean; start: string[]; onDone: () => void; onCancel?: () => void }) {
  const { habits, setLockIn } = useStore();
  const [ids, setIds] = useState<string[]>(start);
  const [ideas, setIdeas] = useState<LockInIdea[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const count = ids.length + ideas.length;
  const full = count >= LOCK_IN_MAX_HABITS;
  const have = habits.map((h) => h.title.trim().toLowerCase());
  const groups = LOCK_IN_IDEAS.map((g) => ({ ...g, items: g.items.filter((i) => !have.includes(i.title.toLowerCase())) })).filter((g) => g.items.length);

  async function go() {
    setBusy(true);
    setError('');
    try {
      await setLockIn(ids, ideas);
      if (!editing) bigWinFeel();
      onDone();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackHeader title={editing ? 'Change your habits' : '30-day Lock In'} />
      {editing ? (
        <Text style={type.body}>Your squares stay. From now on, a day counts when you finish the ones you pick here.</Text>
      ) : (
        <View style={styles.hero}>
          <Rule icon="checkbox" text="Pick a few habits. A day you finish them all fills a square." />
          <Rule icon="heart" text="Miss a day? Your squares stay. You never start over." />
          <Rule icon="trophy" text={`Fill all ${LOCK_IN_DAYS} for +${LOCK_IN_XP} XP, a badge and a card to post.`} />
        </View>
      )}

      {habits.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Your habits</SectionLabel>
          {habits.map((h) => {
            const on = ids.includes(h.id);
            return (
              <Pressable
                key={h.id}
                onPress={() => {
                  tapFeel();
                  setIds((x) => (on ? x.filter((i) => i !== h.id) : full ? x : [...x, h.id]));
                }}
                style={[styles.pick, on && styles.picked, !on && full && { opacity: 0.45 }]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={h.title}
              >
                <Ionicons name={h.icon as IconName} size={18} color={on ? colors.sleep : colors.accent} />
                <Text style={[type.body, { flex: 1, fontWeight: '600' }]}>{h.title}</Text>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.sleep : colors.textFaint} />
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {groups.map((g) => (
        <View key={g.group} style={{ gap: space.sm }}>
          <SectionLabel>{g.group}</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {g.items.map((i) => {
              const on = ideas.some((x) => x.title === i.title);
              return (
                <Chip
                  key={i.title}
                  label={i.title}
                  icon={on ? 'checkmark' : 'add'}
                  selected={on}
                  onPress={() => {
                    tapFeel();
                    setIdeas((x) => (on ? x.filter((y) => y.title !== i.title) : full ? x : [...x, i]));
                  }}
                />
              );
            })}
          </View>
        </View>
      ))}

      <Text style={[type.small, { textAlign: 'center' }]}>
        {full ? `${LOCK_IN_MAX_HABITS} is the most. Fewer is easier to keep up.` : count === 0 ? 'Two or three is a good start.' : `${count} picked. New ones get added to your habits.`}
      </Text>
      {error ? <Text style={[type.small, { color: colors.danger, textAlign: 'center' }]}>{error}</Text> : null}
      <Button label={busy ? 'Saving…' : editing ? 'Save' : 'Lock in'} icon={editing ? 'checkmark' : 'lock-closed'} disabled={busy || count === 0} onPress={go} />
      {onCancel ? <Button label="Cancel" variant="ghost" onPress={onCancel} /> : null}
    </Screen>
  );
}

function Rule({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.sleep} />
      <Text style={[type.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: soft(colors.sleep, 0.07),
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.sleep, 0.4),
    padding: space.lg,
    gap: space.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  mate: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: colors.surface, borderRadius: radius.md },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  picked: { borderColor: colors.sleep, backgroundColor: soft(colors.sleep, 0.12) },
});
