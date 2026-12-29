import { InviteButton } from '../components/Invite';
import { Ionicons } from '@expo/vector-icons';
import { LockedScreen } from '../components/Locked';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { RankIcon } from '../components/RankIcon';
import { Avatar, BackHeader, Button, Card, Screen, SectionLabel } from '../components/ui';
import type { Friend, FriendRequestResult } from '../lib/api';
import { confirmAsk } from '../lib/confirm';
import { tapFeel, winFeel } from '../lib/feel';
import { rankFor } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

const RESULT: Record<FriendRequestResult, string> = {
  sent: 'Request sent. They’ll show up here once they accept.',
  accepted: 'They’d already asked you, so you’re friends now 🎉',
  already: 'You’re already friends.',
  pending: 'You already sent them a request.',
  'not-found': 'No one has that username. Check the spelling.',
  self: 'That’s you 😄',
  limit: 'You’ve sent a lot of requests today. Try again tomorrow.',
};

/** Add friends, answer requests, and see your friends' streaks this week. */
function FriendsScreenUnlocked() {
  const { user, friends, refreshSocial, addFriend, answerFriend, removeFriend } = useStore();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      refreshSocial().catch((e) => setError(errorText(e)));
    }, [refreshSocial])
  );

  const incoming = friends.filter((f) => f.status === 'incoming');
  const outgoing = friends.filter((f) => f.status === 'outgoing');
  const crew = friends
    .filter((f) => f.status === 'friend' || f.status === 'me')
    .sort((a, b) => (b.weekXp ?? 0) - (a.weekXp ?? 0) || b.totalXp - a.totalXp);
  const friendCount = crew.length - 1;

  async function send() {
    const u = name.trim().replace(/^@/, '');
    if (!u) return;
    setBusy(true);
    setNote(null);
    try {
      const result = await addFriend(u);
      const ok = result === 'sent' || result === 'accepted';
      setNote({ text: RESULT[result], ok });
      if (ok) {
        winFeel();
        setName('');
      }
    } catch (e) {
      setNote({ text: errorText(e), ok: false });
    } finally {
      setBusy(false);
    }
  }

  const act = (fn: () => Promise<void>) => {
    tapFeel();
    fn().catch((e) => setError(errorText(e)));
  };

  const invite = () =>
    Share.share({ message: `Add me on Phantom Labs: @${user?.username}. Let’s see who keeps their streak longer 🔥` }).catch(() => {});

  return (
    <Screen>
      <BackHeader eyebrow="Friends" title="Your crew" />

      <Card style={{ gap: space.md }}>
        <Text style={type.heading}>Add a friend</Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t);
              setNote(null);
            }}
            placeholder="@username"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={31}
            onSubmitEditing={send}
            returnKeyType="send"
            style={styles.input}
            accessibilityLabel="Friend’s username"
          />
          <Pressable
            onPress={send}
            disabled={busy || !name.trim()}
            style={[styles.addBtn, (busy || !name.trim()) && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Send friend request"
          >
            {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Ionicons name="person-add" size={18} color={colors.onPrimary} />}
          </Pressable>
        </View>
        {note ? <Text style={[type.small, { color: note.ok ? colors.success : colors.danger }]}>{note.text}</Text> : null}
        <Text style={type.small}>
          Your username is <Text style={{ color: colors.text, fontWeight: '700' }}>@{user?.username}</Text>. Friends see your weekly XP and streak;
          nothing else.
        </Text>
        <Text style={[type.small, { marginTop: space.sm }]}>Not on Phantom Labs yet? Send them your link: when they join, you’re friends and you both get +50 XP.</Text>
        <InviteButton variant="ghost" />
      </Card>

      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}

      {friendCount > 0 ? <Button label="Friend challenges" icon="flash" variant="ghost" onPress={() => router.push('/challenges')} /> : null}

      {incoming.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{`Requests (${incoming.length})`}</SectionLabel>
          {incoming.map((f) => (
            <View key={f.userId} style={styles.row}>
              <Person f={f} />
              <Pressable onPress={() => act(() => answerFriend(f.userId, true))} style={styles.accept} accessibilityLabel={`Accept ${f.username}`}>
                <Text style={styles.acceptText}>Accept</Text>
              </Pressable>
              <Pressable onPress={() => act(() => answerFriend(f.userId, false))} hitSlop={8} accessibilityLabel={`Decline ${f.username}`}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionLabel>This week</SectionLabel>
        {crew.map((f, i) => (
          <Pressable
            key={f.userId}
            onPress={() => (f.status === 'me' ? router.navigate('/profile') : router.push(`/user/${f.username}`))}
            onLongPress={
              f.status === 'friend'
                ? () => confirmAsk(`Remove @${f.username}?`, 'You’ll stop seeing each other’s streaks.', 'Remove', () => act(() => removeFriend(f.userId)))
                : undefined
            }
            style={[styles.row, f.status === 'me' && styles.rowMe]}
          >
            <Text style={styles.place}>{i + 1}</Text>
            <Person f={f} />
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.xp}>{(f.weekXp ?? 0).toLocaleString()} XP</Text>
              <Text style={[type.small, { fontSize: 12 }]}>
                🔥 {f.streak ?? 0}
                {f.freezeReady ? '  ❄️' : ''}
              </Text>
            </View>
            {f.status === 'friend' ? (
              <Pressable
                onPress={() => router.push({ pathname: '/challenges', params: { friend: f.userId } })}
                hitSlop={8}
                style={styles.duel}
                accessibilityRole="button"
                accessibilityLabel={`Challenge ${f.username}`}
              >
                <Ionicons name="flash" size={16} color={colors.flame} />
              </Pressable>
            ) : null}
          </Pressable>
        ))}
        {friendCount < 1 ? (
          <Card style={{ alignItems: 'center', gap: space.sm }}>
            <Text style={{ fontSize: 36 }}>👥</Text>
            <Text style={[type.heading, { textAlign: 'center' }]}>It’s easier with a crew</Text>
            <Text style={[type.small, { textAlign: 'center' }]}>
              People with friends on the app keep their streaks way longer. Send them your username.
            </Text>
            <Button label="Invite a friend" icon="share-outline" onPress={invite} />
          </Card>
        ) : (
          <Text style={[type.small, { fontSize: 12, textAlign: 'center' }]}>❄️ = streak freeze ready · ⚡ = challenge · hold a friend to remove them</Text>
        )}
      </View>

      {outgoing.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Waiting for them</SectionLabel>
          {outgoing.map((f) => (
            <View key={f.userId} style={styles.row}>
              <Person f={f} />
              <Pressable onPress={() => act(() => removeFriend(f.userId))} hitSlop={8} accessibilityLabel={`Cancel request to ${f.username}`}>
                <Text style={[type.small, { color: colors.accent, fontWeight: '700' }]}>Cancel</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function Person({ f }: { f: Friend }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Avatar uri={f.avatarUri} name={f.username} size={36} ringColor={rankFor(f.totalXp).color} />
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { fontWeight: '700' }]} numberOfLines={1}>
          {f.status === 'me' ? 'You' : f.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <RankIcon rank={rankFor(f.totalXp)} size={14} />
          <Text style={[type.small, { fontSize: 12 }]} numberOfLines={1}>
            @{f.username}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
  addBtn: { width: 48, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  rowMe: { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  place: { width: 22, color: colors.textMuted, fontWeight: '800' },
  xp: { color: colors.accent, fontWeight: '700', fontVariant: ['tabular-nums'] },
  duel: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: soft(colors.flame, 0.15) },
  accept: { backgroundColor: soft(colors.success, 0.2), borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  acceptText: { color: colors.success, fontWeight: '700' },
});

/** Locked on plans without ranks. */
export default function FriendsScreen() {
  const { can } = useStore();
  return can('ranks') ? <FriendsScreenUnlocked /> : <LockedScreen feature="ranks" eyebrow="Friends" title="Your crew" />;
}
