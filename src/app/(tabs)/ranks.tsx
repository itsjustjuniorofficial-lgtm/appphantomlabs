import { Ionicons } from '@expo/vector-icons';
import { LockedScreen } from '../../components/Locked';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { RankIcon } from '../../components/RankIcon';
import { MiniGhost } from '../../components/PathArt';
import { rankFor } from '../../lib/ranks';
import { Avatar, Header, RankBadge, Screen, Segmented } from '../../components/ui';
import { leaderboard, type BoardEntry, type Friend, type Period } from '../../lib/api';
import { errorText, useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

type View_ = Period | 'friends';
const LIMIT: Record<Period, number> = { day: 10, week: 500, month: 500 };
const TITLE: Record<View_, string> = { day: 'Top 10 today', week: 'Top 500 this week', month: 'Top 500 this month', friends: 'Friends this week' };

type Board = { list: BoardEntry[]; myPlace: number; myXp: number };

/** Leaderboards, ranked by XP earned in the period (not all-time XP). */
function RanksUnlocked() {
  const { user, totalXp, friends, refreshSocial } = useStore();
  const [period, setPeriod] = useState<View_>('day');
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (p: View_) => {
    try {
      setError(null);
      if (p === 'friends') await refreshSocial();
      else setBoard(await leaderboard(p));
    } catch (e) {
      setError(errorText(e));
    }
  }, [refreshSocial]);

  // Reload whenever the tab is opened or the period changes.
  useFocusEffect(
    useCallback(() => {
      load(period);
    }, [load, period])
  );

  const inList = board && period !== 'friends' ? board.myPlace <= LIMIT[period] : false;
  const crew = friends
    .filter((f) => f.status === 'friend' || f.status === 'me')
    .sort((a, b) => (b.weekXp ?? 0) - (a.weekXp ?? 0) || b.totalXp - a.totalXp);
  const requests = friends.filter((f) => f.status === 'incoming').length;
  const onFriends = period === 'friends';

  return (
    <Screen scroll={false}>
      <FlatList<BoardEntry | Friend>
        data={onFriends ? crew : (board?.list ?? [])}
        keyExtractor={(e) => e.userId}
        initialNumToRender={20}
        contentContainerStyle={{ padding: space.xl, paddingBottom: 120, gap: 6 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.textMuted}
            onRefresh={async () => {
              setRefreshing(true);
              await load(period);
              setRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.md }}>
            <Header eyebrow="Leaderboard" title={TITLE[period]} />
            <Segmented
              options={[
                { value: 'day', label: 'Day' },
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
                { value: 'friends', label: 'Friends' },
              ]}
              value={period}
              onChange={(p) => {
                setBoard(null);
                setPeriod(p);
              }}
            />
            {onFriends ? (
              <Pressable onPress={() => router.push('/friends')} style={styles.manage} accessibilityRole="button">
                <Ionicons name="people" size={20} color={colors.accent} />
                <Text style={[type.body, { flex: 1, fontWeight: '600' }]}>
                  {crew.length > 1 ? 'Add or manage friends' : 'Add friends to race them every week'}
                </Text>
                {requests ? <Text style={styles.reqBadge}>{requests}</Text> : null}
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            ) : (
              <>
                <View style={styles.you}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={type.label}>Your place</Text>
                    <Text style={styles.place}>
                      {board ? `#${board.myPlace.toLocaleString()}` : '–'}
                      {board && !inList ? <Text style={type.small}>{`  ·  not in the ${TITLE[period].toLowerCase()} yet`}</Text> : null}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <RankBadge xp={totalXp} size="sm" />
                    <Text style={styles.xp}>{(board?.myXp ?? 0).toLocaleString()} XP</Text>
                  </View>
                </View>
                {!board && !error ? <ActivityIndicator color={colors.primary} /> : null}
                {board && board.list.length === 0 ? (
                  <Text style={[type.small, { textAlign: 'center' }]}>
                    No one has earned XP {period === 'day' ? 'today' : `this ${period}`} yet. Be the first.
                  </Text>
                ) : null}
              </>
            )}
            {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
          </View>
        }
        renderItem={({ item, index }) =>
          'place' in item ? <Row entry={item} you={item.userId === user?.id} /> : <FriendRow f={item} place={index + 1} />
        }
      />
    </Screen>
  );
}

const MEDAL = ['#F5C451', '#C9D3E6', '#D08A55'];

function Row({ entry, you }: { entry: BoardEntry; you: boolean }) {
  return (
    <Pressable
      onPress={() => (you ? router.navigate('/profile') : router.push(`/user/${entry.username}`))}
      style={({ pressed }) => [styles.row, you && styles.rowYou, pressed && { opacity: 0.8 }]}
    >
      <Text style={[styles.rowPlace, entry.place <= 3 && { color: MEDAL[entry.place - 1] }]}>{entry.place}</Text>
      <Avatar uri={entry.avatarUri} name={entry.username} size={28} />
      <RankIcon rank={rankFor(entry.totalXp)} size={22} />
      <Text style={[type.body, { flex: 1 }, you && { fontWeight: '700' }]} numberOfLines={1}>
        {you ? `${entry.username} (you)` : entry.username}
      </Text>
      <MiniGhost userId={entry.userId} xp={entry.totalXp} size={30} />
      <Text style={styles.rowXp}>{entry.xp.toLocaleString()}</Text>
    </Pressable>
  );
}

function FriendRow({ f, place }: { f: Friend; place: number }) {
  const you = f.status === 'me';
  return (
    <Pressable
      onPress={() => (you ? router.navigate('/profile') : router.push(`/user/${f.username}`))}
      style={({ pressed }) => [styles.row, you && styles.rowYou, pressed && { opacity: 0.8 }]}
    >
      <Text style={[styles.rowPlace, place <= 3 && { color: MEDAL[place - 1] }]}>{place}</Text>
      <Avatar uri={f.avatarUri} name={f.username} size={28} />
      <RankIcon rank={rankFor(f.totalXp)} size={22} />
      <View style={{ flex: 1 }}>
        <Text style={[type.body, you && { fontWeight: '700' }]} numberOfLines={1}>
          {you ? `${f.username} (you)` : f.username}
        </Text>
        <Text style={[type.small, { fontSize: 12 }]}>
          🔥 {f.streak ?? 0} day streak{f.freezeReady ? ' · ❄️' : ''}
        </Text>
      </View>
      <MiniGhost userId={f.userId} xp={f.totalXp} size={30} />
      <Text style={styles.rowXp}>{(f.weekXp ?? 0).toLocaleString()}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  manage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  reqBadge: {
    backgroundColor: colors.danger,
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
    minWidth: 22,
    textAlign: 'center',
    borderRadius: 11,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
  },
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

/** Locked on plans without ranks. */
export default function Ranks() {
  const { can } = useStore();
  return can('ranks') ? <RanksUnlocked /> : <LockedScreen feature="ranks" eyebrow="Leaderboard" title="Ranks" tab />;
}
