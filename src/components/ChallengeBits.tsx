import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { amount, challengeLine, iconFor, isOver, mine, timeAgo, timeLeft, type ChallengeIconName } from '../lib/challenges';
import { tapFeel } from '../lib/feel';
import type { Challenge, Log } from '../lib/group';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { Avatar, ProgressBar } from './ui';

// "run" from Material Design Icons (Apache 2.0): Ionicons has no runner, and one shape beats a whole font.
const RUN =
  'M13.5 5.5C14.59 5.5 15.5 4.58 15.5 3.5C15.5 2.38 14.59 1.5 13.5 1.5C12.39 1.5 11.5 2.38 11.5 3.5C11.5 4.58 12.39 5.5 13.5 5.5M9.89 19.38L10.89 15L13 17V23H15V15.5L12.89 13.5L13.5 10.5C14.79 12 16.79 13 19 13V11C17.09 11 15.5 10 14.69 8.58L13.69 7C13.29 6.38 12.69 6 12 6C11.69 6 11.5 6.08 11.19 6.08L6 8.28V13H8V9.58L9.79 8.88L8.19 17L3.29 16L2.89 18L9.89 19.38Z';

export function ChallengeIcon({ name, size = 20, color = colors.text }: { name: ChallengeIconName; size?: number; color?: string }) {
  if (name !== 'run') return <Ionicons name={name} size={size} color={color} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={RUN} fill={color} />
    </Svg>
  );
}

/** A challenge in a list: what it is, where you are, how long is left. */
export function ChallengeCard({ c }: { c: Challenge }) {
  const { user, nameOf } = useStore();
  const me = user?.id ?? '';
  const over = isOver(c);
  const my = mine(c, me);
  const first = c.people[0];
  const line = over && first?.finishedAt ? (first.id === me ? 'You won this one.' : `${nameOf(first.id)} won.${my?.finishedAt ? ' You finished too.' : ''}`) : over ? 'Nobody finished it.' : challengeLine(c, me, nameOf);
  return (
    <Pressable onPress={() => router.push(`/challenge/${c.id}`)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={`${c.title}. ${line}`}>
      <View style={styles.icon}>
        <ChallengeIcon name={iconFor(c)} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.between}>
          <Text style={[type.heading, { flexShrink: 1 }]} numberOfLines={1}>
            {c.title}
          </Text>
          <Text style={type.small}>{over ? `ended ${timeAgo(c.endsAt)}` : timeLeft(c.endsAt)}</Text>
        </View>
        <Text style={[type.small, { marginTop: 2, marginBottom: over ? 0 : 9 }]}>{line}</Text>
        {over ? null : <ProgressBar value={(my ?? first)?.total ? (my ?? first).total / c.target : 0} />}
      </View>
    </Pressable>
  );
}

/** "riley added 30. Do you buy it?" with the two buttons, or Undo on your own. */
export function LogRow({ c, log, showTitle }: { c: Challenge; log: Log; showTitle?: boolean }) {
  const { user, group, nameOf, vote, undoLog } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const own = log.user === user?.id;
  const over = isOver(c);
  const who = group?.members.find((m) => m.id === log.user);
  const name = own ? 'You' : nameOf(log.user);

  async function act(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    tapFeel();
    try {
      await work();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const said = log.legit || log.no ? [log.legit ? `${log.legit} legit` : '', log.no ? `${log.no} no way` : ''].filter(Boolean).join(' · ') : '';
  const sub = log.struck
    ? `${own ? 'Your friends' : 'The group'} didn’t buy it, so it doesn’t count.`
    : own || log.mine !== null || over
      ? [timeAgo(log.at), log.camera ? 'counted by camera' : '', said].filter(Boolean).join(' · ')
      : `${log.camera ? 'Counted by camera. ' : ''}Do you buy it?`;
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.log}>
        <Avatar uri={who?.avatarUri} name={who?.username ?? '?'} size={34} me={own} />
        <View style={{ flex: 1 }}>
          <Text style={[type.heading, { fontSize: 15 }, log.struck && { textDecorationLine: 'line-through', color: colors.textFaint }]} numberOfLines={2}>
            {name} added {amount(log.amount, c.unit)}
          </Text>
          <Text style={type.small}>{showTitle ? `${c.title}${log.camera ? ', counted by camera' : ''}` : sub}</Text>
        </View>
        {over ? null : own ? (
          <Vote label="Undo" disabled={busy} onPress={() => act(() => undoLog(log.id))} />
        ) : (
          <>
            <Vote label="No way" on={log.mine === false} picked={log.mine === false} disabled={busy} onPress={() => act(() => vote(log.id, log.mine === false ? null : false))} />
            <Vote label="Legit" on={log.mine !== false} picked={log.mine === true} disabled={busy} onPress={() => act(() => vote(log.id, log.mine === true ? null : true))} />
          </>
        )}
      </View>
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

function Vote({ label, on, picked, disabled, onPress }: { label: string; /** White. */ on?: boolean; /** Your vote. */ picked?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={[styles.vote, on && { backgroundColor: colors.primary, borderColor: colors.primary }, disabled && { opacity: 0.4 }]}
      accessibilityRole="button"
      aria-selected={!!picked}
      accessibilityLabel={label}
    >
      <Text style={{ fontSize: 12, fontWeight: '700', color: on ? colors.onPrimary : colors.text }}>{picked ? `${label} ✓` : label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: space.md,
    alignItems: 'flex-start',
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  log: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  vote: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 10 },
});
