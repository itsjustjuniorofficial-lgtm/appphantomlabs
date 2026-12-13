import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar, Header, RankBadge, Screen, Segmented } from '../../components/ui';
import { startOfDay, startOfMonth, startOfWeek } from '../../lib/dates';
import { sampleBoard, type BoardEntry, type Period } from '../../lib/sampleData';
import { useStore, xpSince } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

const LIMIT: Record<Period, number> = { day: 10, week: 500, month: 500 };
const TITLE: Record<Period, string> = { day: 'Top 10 today', week: 'Top 500 this week', month: 'Top 500 this month' };
const SINCE: Record<Period, () => Date> = { day: startOfDay, week: startOfWeek, month: startOfMonth };

/** Leaderboards. Ranked by XP earned in the period (not all-time XP). */
export default function Ranks() {
  const { user, xpLog, totalXp } = useStore();
  const [period, setPeriod] = useState<Period>('day');

  const { list, myPlace, myXp } = useMemo(() => {
    const myXp = xpSince(xpLog, SINCE[period]());
    const seed = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''));
    const all: BoardEntry[] = [...sampleBoard(period, seed), { username: user?.username ?? 'you', xp: myXp, you: true }];
    all.sort((a, b) => b.xp - a.xp || (a.you ? -1 : 1));
    const myPlace = all.findIndex((e) => e.you) + 1;
    return { list: all.slice(0, LIMIT[period]), myPlace, myXp };
  }, [period, xpLog, user]);

  const inList = myPlace <= LIMIT[period];

  return (
    <Screen scroll={false}>
      <FlatList
        data={list}
        keyExtractor={(e, i) => e.username + i}
        initialNumToRender={20}
        contentContainerStyle={{ padding: space.xl, paddingBottom: 120, gap: 6 }}
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.md }}>
            <Header eyebrow="Leaderboard" title={TITLE[period]} />
            <Segmented
              options={[
                { value: 'day', label: 'Day' },
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
              ]}
              value={period}
              onChange={setPeriod}
            />
            <View style={styles.you}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={type.label}>Your place</Text>
                <Text style={styles.place}>
                  #{myPlace.toLocaleString()}
                  {!inList ? <Text style={type.small}> · not in the {TITLE[period].toLowerCase()} yet</Text> : null}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <RankBadge xp={totalXp} size="sm" />
                <Text style={styles.xp}>{myXp.toLocaleString()} XP</Text>
              </View>
            </View>
            <Text style={[type.small, { fontSize: 12 }]}>Showing sample players until online accounts are live.</Text>
          </View>
        }
        renderItem={({ item, index }) => <Row entry={item} place={index + 1} avatarUri={item.you ? user?.avatarUri : undefined} />}
      />
    </Screen>
  );
}

const MEDAL = ['#F5C451', '#C9D3E6', '#D08A55'];

function Row({ entry, place, avatarUri }: { entry: BoardEntry; place: number; avatarUri?: string }) {
  return (
    <Pressable
      onPress={() => (entry.you ? router.navigate('/profile') : router.push(`/user/${entry.username}`))}
      style={({ pressed }) => [styles.row, entry.you && styles.rowYou, pressed && { opacity: 0.8 }]}
    >
      <Text style={[styles.rowPlace, place <= 3 && { color: MEDAL[place - 1] }]}>{place}</Text>
      <Avatar uri={avatarUri} name={entry.username} size={28} />
      <Text style={[type.body, { flex: 1 }, entry.you && { fontWeight: '700' }]} numberOfLines={1}>
        {entry.you ? `${entry.username} (you)` : entry.username}
      </Text>
      <Text style={styles.rowXp}>{entry.xp.toLocaleString()}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  you: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  place: { color: colors.text, fontSize: 26, fontWeight: '800' },
  xp: { color: colors.text, fontWeight: '700', fontSize: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 12,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  rowYou: { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  rowPlace: { width: 34, color: colors.textMuted, fontWeight: '800', fontSize: 14 },
  rowXp: { color: colors.accent, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
