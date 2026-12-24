import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LockedScreen } from '../components/Locked';
import { Scoreboard } from '../components/Scoreboard';
import { Avatar, BackHeader, Button, Card, Screen, SectionLabel } from '../components/ui';
import * as api from '../lib/api';
import { confirmAsk } from '../lib/confirm';
import { bigWinFeel, tapFeel, winFeel } from '../lib/feel';
import { CHALLENGE_DRAW_XP, CHALLENGE_KINDS, CHALLENGE_WIN_XP, challengeKind, type ChallengeKind } from '../lib/games';
import { rankFor } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

/** 7-day 1v1 battles with friends: send, accept, live scoreboard, rematch. */
function ChallengesUnlocked() {
  const { friends, refreshSocial } = useStore();
  const params = useLocalSearchParams<{ friend?: string }>();
  const [list, setList] = useState<api.Challenge[] | null>(null);
  const [error, setError] = useState('');
  const [kind, setKind] = useState<ChallengeKind>('xp');
  const [pick, setPick] = useState<string | null>(typeof params.friend === 'string' ? params.friend : null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');

  const load = useCallback(async () => {
    try {
      setList(await api.myChallenges());
      setError('');
    } catch (e) {
      setError(errorText(e));
      setList((prev) => prev ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      refreshSocial().catch(() => {});
    }, [load, refreshSocial])
  );

  const mates = friends.filter((f) => f.status === 'friend');
  const busyWith = new Set((list ?? []).filter((c) => c.status === 'pending' || c.status === 'active').map((c) => c.otherId));
  const incoming = (list ?? []).filter((c) => c.status === 'pending' && !c.mineSent);
  const active = (list ?? []).filter((c) => c.status === 'active');
  const waiting = (list ?? []).filter((c) => c.status === 'pending' && c.mineSent);
  const done = (list ?? []).filter((c) => c.status === 'finished' || c.status === 'declined');

  const run = (fn: () => Promise<void>, feel: () => void = tapFeel) => {
    feel();
    setError('');
    fn()
      .then(load)
      .catch((e) => setError(errorText(e)));
  };

  async function send(userId: string, k: string) {
    setBusy(true);
    setError('');
    setSent('');
    try {
      await api.challengeFriend(userId, k);
      winFeel();
      const who = mates.find((m) => m.userId === userId)?.username ?? (list ?? []).find((c) => c.otherId === userId)?.otherUsername;
      setSent(`Challenge sent${who ? ` to @${who}` : ''}. It starts when they accept.`);
      setPick(null);
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackHeader eyebrow="Friend challenges" title="Challenges" />

      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {list === null ? <ActivityIndicator color={colors.primary} /> : null}

      {incoming.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{`Challenged you (${incoming.length})`}</SectionLabel>
          {incoming.map((c) => (
            <Card key={c.id} style={{ gap: space.md, borderColor: colors.flame }}>
              <View style={styles.rowTop}>
                <Avatar uri={c.otherAvatar} name={c.otherUsername} size={36} />
                <Text style={[type.body, { flex: 1 }]}>
                  <Text style={{ fontWeight: '800' }}>@{c.otherUsername}</Text> wants a 7-day {challengeKind(c.kind).short} battle ⚔️
                </Text>
              </View>
              <Text style={type.small}>{challengeKind(c.kind).how}</Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Button label="Not now" variant="ghost" onPress={() => run(() => api.answerChallenge(c.id, false))} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button label="Accept" icon="flash" onPress={() => run(() => api.answerChallenge(c.id, true), bigWinFeel)} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {active.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Live</SectionLabel>
          {active.map((c) => (
            <Scoreboard key={c.id} c={c} />
          ))}
        </View>
      ) : null}

      <Card style={{ gap: space.md }}>
        <Text style={type.heading}>Start a challenge</Text>
        <View style={{ gap: space.sm }}>
          {CHALLENGE_KINDS.map((k) => (
            <Pressable
              key={k.kind}
              onPress={() => setKind(k.kind)}
              style={[styles.kind, kind === k.kind && styles.kindOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: kind === k.kind }}
              accessibilityLabel={k.title}
            >
              <Ionicons name={k.icon} size={18} color={kind === k.kind ? colors.flame : colors.textMuted} />
              <View style={{ flex: 1 }}>
                <Text style={[type.body, { fontWeight: '700' }]}>{k.title}</Text>
                <Text style={[type.small, { fontSize: 12 }]}>{k.how}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        {mates.length ? (
          <>
            <Text style={type.label}>Who?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {mates.map((f) => {
                const taken = busyWith.has(f.userId);
                return (
                  <Pressable
                    key={f.userId}
                    disabled={taken}
                    onPress={() => setPick(pick === f.userId ? null : f.userId)}
                    style={[styles.friend, pick === f.userId && styles.friendOn, taken && { opacity: 0.4 }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: pick === f.userId, disabled: taken }}
                    accessibilityLabel={`Pick ${f.username}`}
                  >
                    <Avatar uri={f.avatarUri} name={f.username} size={24} ringColor={rankFor(f.totalXp).color} />
                    <Text style={{ color: colors.text, fontWeight: '600' }}>@{f.username}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Button
              label={busy ? 'Sending…' : 'Send challenge'}
              icon="flash"
              disabled={!pick || busy || busyWith.has(pick)}
              onPress={() => pick && send(pick, kind)}
            />
            <Text style={[type.small, { fontSize: 12 }]}>
              Winner gets +{CHALLENGE_WIN_XP} XP and a win in Community. A draw is +{CHALLENGE_DRAW_XP} XP each. Up to 3 at a time.
            </Text>
          </>
        ) : (
          <View style={{ gap: space.sm }}>
            <Text style={type.small}>Challenges are with friends. Add someone first.</Text>
            <Button label="Add friends" icon="person-add" variant="ghost" onPress={() => router.push('/friends')} />
          </View>
        )}
        {sent ? <Text style={[type.small, { color: colors.success }]}>{sent}</Text> : null}
      </Card>

      {waiting.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Waiting for them</SectionLabel>
          {waiting.map((c) => (
            <View key={c.id} style={styles.row}>
              <Avatar uri={c.otherAvatar} name={c.otherUsername} size={32} />
              <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
                @{c.otherUsername} · {challengeKind(c.kind).title}
              </Text>
              <Pressable
                onPress={() => confirmAsk('Cancel this challenge?', `@${c.otherUsername} hasn’t accepted yet.`, 'Cancel it', () => run(() => api.cancelChallenge(c.id)))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Cancel challenge to ${c.otherUsername}`}
              >
                <Text style={[type.small, { color: colors.accent, fontWeight: '700' }]}>Cancel</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {done.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Recent</SectionLabel>
          {done.map((c) => {
            const k = challengeKind(c.kind);
            const result = c.status === 'declined' ? 'Declined' : c.won ? 'You won 🏆' : c.draw ? 'Draw 🤝' : 'They won';
            const color = c.status === 'declined' ? colors.textFaint : c.won ? colors.gold : c.draw ? colors.accent : colors.textMuted;
            return (
              <View key={c.id} style={styles.row}>
                <Avatar uri={c.otherAvatar} name={c.otherUsername} size={32} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.body, { fontWeight: '700', color }]}>{result}</Text>
                  <Text style={[type.small, { fontSize: 12 }]} numberOfLines={1}>
                    vs @{c.otherUsername} · {k.title}
                    {c.status === 'finished' ? ` · ${c.myScore ?? 0}–${c.otherScore ?? 0}` : ''}
                    {c.status === 'finished' && c.won ? ` · +${CHALLENGE_WIN_XP} XP` : c.status === 'finished' && c.draw && (c.myScore ?? 0) > 0 ? ` · +${CHALLENGE_DRAW_XP} XP` : ''}
                  </Text>
                </View>
                {c.status === 'finished' && !busyWith.has(c.otherId) && mates.some((m) => m.userId === c.otherId) ? (
                  <Pressable onPress={() => send(c.otherId, c.kind)} disabled={busy} style={styles.rematch} accessibilityRole="button" accessibilityLabel={`Rematch ${c.otherUsername}`}>
                    <Ionicons name="refresh" size={14} color={colors.flame} />
                    <Text style={{ color: colors.flame, fontWeight: '800', fontSize: 13 }}>Rematch</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: colors.surface, borderRadius: radius.md },
  kind: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  kindOn: { borderColor: colors.flame, backgroundColor: soft(colors.flame, 0.12) },
  friend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  friendOn: { borderColor: colors.flame, backgroundColor: soft(colors.flame, 0.15) },
  rematch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: soft(colors.flame, 0.15),
  },
});

/** Locked on plans without ranks (same as friends). */
export default function Challenges() {
  const { can } = useStore();
  return can('ranks') ? <ChallengesUnlocked /> : <LockedScreen feature="ranks" eyebrow="Friend challenges" title="Challenges" />;
}
