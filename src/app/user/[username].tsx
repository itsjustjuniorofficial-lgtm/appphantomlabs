import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Linkified } from '../../components/Linkified';
import { Avatar, Card, ProgressBar, RankBadge, Stat } from '../../components/ui';
import { getProfileByUsername } from '../../lib/api';
import { nextRank, rankFor, rankProgress } from '../../lib/ranks';
import { errorText, useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';
import type { PublicProfile } from '../../lib/types';

/** Someone's public profile: picture, rank, XP and bio. */
export default function PublicProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { user } = useStore();
  const name = String(username ?? '');
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getProfileByUsername(name)
      .then(setProfile)
      .catch((e) => setError(errorText(e)));
  }, [name]);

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
        <View style={styles.body}>
          <View style={styles.hero}>
            <Avatar uri={profile.avatarUri} name={profile.username} size={96} ringColor={rankFor(profile.xp).color} />
            <Text style={type.title}>@{profile.username}</Text>
            <RankBadge xp={profile.xp} />
            {profile.bio ? <Linkified text={profile.bio} style={[type.body, styles.bio]} /> : null}
          </View>

          <Card style={{ flexDirection: 'row' }}>
            <Stat label="Total XP" value={profile.xp.toLocaleString()} />
            <Stat label="Rank" value={`${rankFor(profile.xp).tier}/10`} />
            <Stat label="Joined" value={new Date(profile.joined).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })} />
          </Card>

          <Card style={{ gap: space.sm }}>
            <Text style={type.small}>
              {nextRank(profile.xp)
                ? `${(nextRank(profile.xp)!.minXp - profile.xp).toLocaleString()} XP to ${nextRank(profile.xp)!.name}`
                : 'Max rank reached'}
            </Text>
            <ProgressBar value={rankProgress(profile.xp)} color={rankFor(profile.xp).color} />
          </Card>

          {isMe ? null : (
            <Text style={[type.small, styles.center, { fontSize: 12 }]}>
              See something wrong? Hold one of their messages in Community to report it.
            </Text>
          )}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  body: { padding: space.xl, paddingTop: 0, gap: space.lg },
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  bio: { textAlign: 'center', color: colors.textMuted, maxWidth: 320, marginTop: 4 },
  center: { textAlign: 'center', padding: space.xl },
});
