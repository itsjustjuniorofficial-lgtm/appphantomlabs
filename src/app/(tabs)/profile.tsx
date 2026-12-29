import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Dropdown } from '../../components/Dropdown';
import { Linkified } from '../../components/Linkified';
import { RankIcon } from '../../components/RankIcon';
import { Avatar, Button, Card, LinkRow, ProgressBar, RankBadge, Screen, Stat } from '../../components/ui';
import { nextRank, RANKS, rankFor, rankProgress } from '../../lib/ranks';
import { useLiveGroup, useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

/** You: your picture, your rank and what you've won. */
export default function Profile() {
  const { user, totalXp, group } = useStore();
  const [open, setOpen] = useState(false);
  useLiveGroup();
  if (!user || !group) return null;
  const current = rankFor(totalXp);
  const next = nextRank(totalXp);

  return (
    <Screen>
      <View style={styles.hero}>
        <Pressable onPress={() => router.push('/edit-profile')} accessibilityRole="button" accessibilityLabel="Edit profile picture">
          <Avatar uri={user.avatarUri} name={user.username} size={96} ringColor={current.color} me />
        </Pressable>
        <Text style={[type.display, { marginTop: space.sm }]}>{user.username}</Text>
        <RankBadge xp={totalXp} />
        {user.bio ? <Linkified text={user.bio} style={[type.body, styles.bio]} /> : null}
        <Pressable onPress={() => router.push('/edit-profile')} style={styles.edit} accessibilityRole="button">
          <Ionicons name="create-outline" size={15} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>{user.bio || user.avatarUri ? 'Edit profile' : 'Add a photo & bio'}</Text>
        </Pressable>
      </View>

      <Card style={{ flexDirection: 'row' }}>
        <Stat label="Total XP" value={totalXp.toLocaleString('en-US')} />
        <Stat label="Finished" value={group.finished} />
        <Stat label="Finished first" value={group.firsts} />
      </Card>

      <Dropdown title="Rank ladder" icon="trophy" summary={next ? `${(next.minXp - totalXp).toLocaleString('en-US')} XP to ${next.name}` : 'Max rank'} open={open} onToggle={() => setOpen(!open)}>
        {RANKS.map((r) => {
          const reached = totalXp >= r.minXp;
          const now = r.tier === current.tier;
          return (
            <View key={r.tier} style={{ gap: 6 }}>
              <View style={styles.rank}>
                <RankIcon rank={r} size={30} locked={!reached} />
                <Text style={[type.body, { flex: 1, color: reached ? colors.text : colors.textFaint }, now && { fontWeight: '700' }]}>{r.name}</Text>
                <Text style={[type.small, { color: reached ? colors.textMuted : colors.textFaint }]}>{r.minXp.toLocaleString('en-US')} XP</Text>
              </View>
              {now && next ? <ProgressBar value={rankProgress(totalXp)} color={r.color} height={4} /> : null}
            </View>
          );
        })}
      </Dropdown>

      <Button label="Share my rank" icon="share-outline" variant="ghost" onPress={() => router.push('/share')} />
      <Card style={{ paddingVertical: 4 }}>
        <LinkRow icon="people-outline" label={group.name} sub={`${group.members.length} of 8 people`} onPress={() => router.push('/group')} />
        <LinkRow icon="settings-outline" label="Settings" sub="Reminders, password, help, sign out" onPress={() => router.push('/settings')} last />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  bio: { textAlign: 'center', color: colors.textMuted, maxWidth: 320, marginTop: 4 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: space.sm },
  rank: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
