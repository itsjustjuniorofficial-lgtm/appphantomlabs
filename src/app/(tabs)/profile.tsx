import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ProgressBar, RankBadge, Screen, SectionLabel, Stat } from '../../components/ui';
import { bestStreak } from '../../lib/dates';
import { RANKS, rankFor, rankProgress } from '../../lib/ranks';
import { useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

/** Everything about you, so you can look back on how far you've come. */
export default function Profile() {
  const { user, checkIn, habits, goals, xpLog, totalXp, signOut } = useStore();
  const current = rankFor(totalXp);

  const totalCompletions = habits.reduce((n, h) => n + h.completions.length, 0);
  const longest = habits.reduce((n, h) => Math.max(n, bestStreak(h.completions)), 0);
  const activeDays = new Set(habits.flatMap((h) => h.completions)).size;
  const goalsDone = goals.filter((g) => g.completedAt).length;
  const recent = [...xpLog].reverse().slice(0, 15);

  function doSignOut() {
    const go = () => signOut();
    const msg = 'Sign out? Your progress is only saved on this phone for now, so it will be erased.';
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(msg)) go();
      return;
    }
    Alert.alert('Sign out', msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: go },
    ]);
  }

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={[styles.avatar, { borderColor: current.color }]}>
          <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() ?? '?'}</Text>
        </View>
        <Text style={type.display}>{user?.name}</Text>
        <Text style={type.small}>@{user?.username}</Text>
        <RankBadge xp={totalXp} />
      </View>

      <Card style={{ flexDirection: 'row' }}>
        <Stat label="Total XP" value={totalXp.toLocaleString()} />
        <Stat label="Best streak" value={`${longest}d`} />
        <Stat label="Active days" value={activeDays} />
      </Card>
      <Card style={{ flexDirection: 'row' }}>
        <Stat label="Habits done" value={totalCompletions} />
        <Stat label="Goals done" value={goalsDone} />
        <Stat label="Member since" value={checkIn ? new Date(checkIn.completedAt).toLocaleDateString(undefined, { month: 'short', year: '2-digit' }) : '-'} />
      </Card>

      <SectionLabel>Rank ladder</SectionLabel>
      <Card style={{ gap: 10 }}>
        {RANKS.map((r) => {
          const reached = totalXp >= r.minXp;
          const isCurrent = r.tier === current.tier;
          return (
            <View key={r.tier} style={{ gap: 6 }}>
              <View style={styles.rankRow}>
                <Text style={[styles.tier, { color: reached ? r.color : colors.textFaint }]}>{r.tier}</Text>
                <Text style={[type.body, { flex: 1, color: reached ? colors.text : colors.textFaint }, isCurrent && { fontWeight: '700' }]}>
                  {r.name}
                </Text>
                <Text style={[type.small, { color: reached ? colors.textMuted : colors.textFaint }]}>{r.minXp.toLocaleString()} XP</Text>
                <Ionicons name={reached ? 'checkmark-circle' : 'lock-closed-outline'} size={16} color={reached ? r.color : colors.textFaint} />
              </View>
              {isCurrent && r.tier < 10 ? <ProgressBar value={rankProgress(totalXp)} color={r.color} height={4} /> : null}
            </View>
          );
        })}
      </Card>

      {checkIn ? (
        <>
          <SectionLabel>Your check-in</SectionLabel>
          <Card style={{ gap: space.md }}>
            <Answer label="Sleep" value={`${checkIn.sleep} hours`} />
            <Answer label="Eating" value={checkIn.eating} />
            <Answer label="Workouts" value={`${checkIn.workouts} · ${checkIn.trainingSpot}`} />
            <Answer label="Working on" value={checkIn.focusAreas.join(', ')} />
            <Answer label="90-day goal" value={checkIn.bigGoal} />
            <Text style={[type.small, { fontSize: 12 }]}>Last updated {new Date(checkIn.completedAt).toLocaleDateString()}</Text>
          </Card>
        </>
      ) : null}

      <SectionLabel>Recent activity</SectionLabel>
      <Card style={{ gap: 10 }}>
        {recent.length === 0 ? <Text style={type.small}>Nothing yet. Go complete a habit.</Text> : null}
        {recent.map((e) => (
          <View key={e.id} style={styles.rankRow}>
            <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
              {e.reason}
            </Text>
            <Text style={type.small}>{new Date(e.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
            <Text style={{ color: colors.success, fontWeight: '700', width: 48, textAlign: 'right' }}>+{e.amount}</Text>
          </View>
        ))}
      </Card>

      <Button label="Redo check-in" variant="ghost" icon="sparkles-outline" onPress={() => router.push('/check-in')} />
      <Button label="Sign out" variant="danger" icon="log-out-outline" onPress={doSignOut} />
    </Screen>
  );
}

function Answer({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <Text style={[type.small, { width: 92 }]}>{label}</Text>
      <Text style={[type.body, { flex: 1 }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, paddingVertical: space.md },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  avatarText: { color: colors.text, fontSize: 34, fontWeight: '800' },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tier: { width: 22, fontWeight: '800', fontSize: 13 },
});
