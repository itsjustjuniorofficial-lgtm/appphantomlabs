import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Linkified } from '../../components/Linkified';
import { Avatar, Card, ProgressBar, RankBadge, Stat } from '../../components/ui';
import { nextRank, RANKS, rankFor, rankProgress } from '../../lib/ranks';
import { sampleProfile, SEED_MESSAGES } from '../../lib/sampleData';
import { useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

/**
 * Someone else's public profile: picture, rank, XP and bio. Until the backend
 * exists, other players are sample profiles.
 */
export default function PublicProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { user } = useStore();
  const name = String(username ?? '');

  // A sample player who posted in chat keeps the rank shown next to their message.
  const seeded = SEED_MESSAGES.find((m) => m.author === name);
  const tier = seeded ? RANKS.find((r) => r.name === seeded.rank) : undefined;
  const profile = tier ? sampleProfile(name, tier.minXp, RANKS[tier.tier]?.minXp ?? tier.minXp + 5000) : sampleProfile(name);

  const rank = rankFor(profile.xp);
  const next = nextRank(profile.xp);
  const isMe = user?.username === name;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.hero}>
          <Avatar uri={profile.avatarUri} name={name} size={96} ringColor={rank.color} />
          <Text style={type.title}>@{name}</Text>
          <RankBadge xp={profile.xp} />
          {profile.bio ? <Linkified text={profile.bio} style={[type.body, styles.bio]} /> : null}
        </View>

        <Card style={{ flexDirection: 'row' }}>
          <Stat label="Total XP" value={profile.xp.toLocaleString()} />
          <Stat label="Rank" value={`${rank.tier}/10`} />
          <Stat label="Joined" value={new Date(profile.joined).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })} />
        </Card>

        <Card style={{ gap: space.sm }}>
          <Text style={type.small}>{next ? `${(next.minXp - profile.xp).toLocaleString()} XP to ${next.name}` : 'Max rank reached'}</Text>
          <ProgressBar value={rankProgress(profile.xp)} color={rank.color} />
        </Card>

        {isMe ? null : (
          <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>
            See something wrong? Hold one of their messages in Community to report it.
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  body: { padding: space.xl, paddingTop: 0, gap: space.lg },
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  bio: { textAlign: 'center', color: colors.textMuted, maxWidth: 320, marginTop: 4 },
});
