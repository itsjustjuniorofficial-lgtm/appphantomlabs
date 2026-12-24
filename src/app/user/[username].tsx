import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Linkified } from '../../components/Linkified';
import { BadgeGrid } from '../../components/Badges';
import { MiniGhost } from '../../components/PathArt';
import { Avatar, Button, Card, ProgressBar, RankBadge, Stat } from '../../components/ui';
import { badgesOf, blockUser, friendStatus, getProfileByUsername, myBlocks, unblockUser, type FriendStatus } from '../../lib/api';
import { confirmAsk } from '../../lib/confirm';
import { winFeel } from '../../lib/feel';
import { monthYear } from '../../lib/dates';
import { nextRank, rankFor, rankProgress } from '../../lib/ranks';
import { errorText, useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';
import type { PublicProfile } from '../../lib/types';

/** Someone's public profile: picture, rank, XP, bio, badges and a friend button. */
export default function PublicProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { user, friends, addFriend, answerFriend, removeFriend, can } = useStore();
  const name = String(username ?? '');
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<FriendStatus | null>(null);
  const [badges, setBadges] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    getProfileByUsername(name)
      .then(setProfile)
      .catch((e) => setError(errorText(e)));
  }, [name]);

  const id = profile?.id;
  const reload = useCallback(() => {
    if (!id) return;
    friendStatus(id).then(setStatus);
    badgesOf(id).then(setBadges);
    myBlocks()
      .then((b) => setBlocked(b.some((x) => x.userId === id)))
      .catch(() => {});
  }, [id]);
  useEffect(reload, [reload]);
  const friend = friends.find((f) => f.userId === id && f.status === 'friend');

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      reload();
    }
  }

  const isMe = user?.username === name;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} hitSlop={12} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>

      {error ? <Text style={[type.small, styles.center, { color: colors.danger }]}>{error}</Text> : null}
      {profile === undefined && !error ? <ActivityIndicator color={colors.primary} /> : null}
      {profile === null ? <Text style={[type.small, styles.center]}>This player doesn’t exist anymore.</Text> : null}

      {profile ? (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.hero}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Avatar uri={profile.avatarUri} name={profile.username} size={96} ringColor={rankFor(profile.xp).color} />
              <MiniGhost userId={profile.id} xp={profile.xp} size={92} />
            </View>
            <Text style={type.title}>@{profile.username}</Text>
            <RankBadge xp={profile.xp} />
            {profile.bio ? <Linkified text={profile.bio} style={[type.body, styles.bio]} /> : null}
          </View>

          {!isMe && status && status !== 'me' && can('ranks') ? (
            <View style={{ alignSelf: 'center', minWidth: 200 }}>
              {status === 'none' ? (
                <Button
                  label="Add friend"
                  icon="person-add"
                  disabled={busy}
                  onPress={() =>
                    act(async () => {
                      await addFriend(profile.username);
                      winFeel();
                    })
                  }
                />
              ) : status === 'incoming' ? (
                <Button label="Accept friend request" icon="checkmark" disabled={busy} onPress={() => act(() => answerFriend(profile.id, true))} />
              ) : status === 'outgoing' ? (
                <Button label="Requested · cancel" variant="ghost" disabled={busy} onPress={() => act(() => removeFriend(profile.id))} />
              ) : (
                <Button
                  label="Friends ✓"
                  variant="ghost"
                  disabled={busy}
                  onPress={() =>
                    confirmAsk(`Remove @${profile.username}?`, 'You’ll stop seeing each other’s streaks.', 'Remove', () =>
                      act(() => removeFriend(profile.id))
                    )
                  }
                />
              )}
            </View>
          ) : null}

          <Card style={{ flexDirection: 'row' }}>
            <Stat label="Total XP" value={profile.xp.toLocaleString()} />
            {friend ? (
              <>
                <Stat label="Streak" value={`🔥 ${friend.streak ?? 0}`} />
                <Stat label="This week" value={`${(friend.weekXp ?? 0).toLocaleString()} XP`} />
              </>
            ) : (
              <>
                <Stat label="Rank" value={`${rankFor(profile.xp).tier}/10`} />
                <Stat label="Joined" value={monthYear(profile.joined)} />
              </>
            )}
          </Card>

          <Card style={{ gap: space.sm }}>
            <Text style={type.small}>
              {nextRank(profile.xp)
                ? `${(nextRank(profile.xp)!.minXp - profile.xp).toLocaleString()} XP to ${nextRank(profile.xp)!.name}`
                : 'Max rank reached'}
            </Text>
            <ProgressBar value={rankProgress(profile.xp)} color={rankFor(profile.xp).color} />
          </Card>

          {badges.length ? (
            <Card style={{ gap: space.md }}>
              <Text style={type.label}>{`Badges · ${badges.length}`}</Text>
              <BadgeGrid earned={badges} />
            </Card>
          ) : null}

          {isMe ? null : (
            <View style={{ alignItems: 'center', gap: space.sm }}>
              <Text style={[type.small, styles.center, { fontSize: 12, paddingBottom: 0 }]}>
                See something wrong? Tap one of their messages in Community to report it.
              </Text>
              {blocked ? (
                <Button label="Unblock" variant="ghost" icon="ban-outline" disabled={busy} onPress={() => act(() => unblockUser(profile.id))} />
              ) : (
                <Button
                  label={`Block @${profile.username}`}
                  variant="ghost"
                  icon="ban-outline"
                  disabled={busy}
                  onPress={() =>
                    confirmAsk(
                      `Block @${profile.username}?`,
                      'You won’t see their messages in Community, and you won’t be friends. They aren’t told.',
                      'Block',
                      () => act(() => blockUser(profile.id))
                    )
                  }
                />
              )}
            </View>
          )}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  body: { padding: space.xl, paddingTop: 0, gap: space.lg, paddingBottom: 60 },
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  bio: { textAlign: 'center', color: colors.textMuted, maxWidth: 320, marginTop: 4 },
  center: { textAlign: 'center', padding: space.xl },
});
