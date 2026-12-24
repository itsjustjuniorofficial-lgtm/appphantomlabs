import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Switch, Text, View } from 'react-native';
import * as api from '../lib/api';
import { tapFeel } from '../lib/feel';
import { COMMUNITY_XP, communityText, fraction, timeLeft, winText } from '../lib/games';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';
import { timeAgo } from './ChatRoom';
import { MiniGhost } from './PathArt';
import { Avatar, ProgressBar } from './ui';

/** This week's shared goal for everyone: a progress bar and what you added. */
export function CommunityGoalCard({ cc, compact, onPress }: { cc: api.CommunityChallenge; compact?: boolean; onPress?: () => void }) {
  const t = communityText(cc.kind);
  const pct = fraction(cc.progress, cc.target);
  const body = (
    <View style={[styles.goal, compact && styles.goalCompact]}>
      <View style={styles.goalHead}>
        <Ionicons name={cc.completed ? 'checkmark-circle' : 'globe'} size={14} color={cc.completed ? colors.success : colors.diet} />
        <Text style={[type.label, { color: cc.completed ? colors.success : colors.diet, flex: 1 }]}>Community challenge</Text>
        <Text style={[type.small, { fontSize: 12 }]}>{cc.completed ? 'Reached 🎉' : timeLeft(cc.endsAt)}</Text>
      </View>
      <Text style={compact ? [type.body, { fontWeight: '700' }] : type.heading}>{t.goal(cc.target)}</Text>
      <ProgressBar value={pct} color={cc.completed ? colors.success : colors.diet} height={compact ? 6 : 10} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[type.small, { fontSize: 12, fontVariant: ['tabular-nums'] }]}>
          {cc.progress.toLocaleString()} / {cc.target.toLocaleString()}
        </Text>
        <Text style={[type.small, { fontSize: 12 }]}>
          {cc.helpers} {cc.helpers === 1 ? 'person' : 'people'} helping
        </Text>
      </View>
      {!compact ? (
        <Text style={[type.small, { color: cc.mine ? colors.text : colors.textMuted }]}>
          {cc.completed
            ? cc.mine
              ? `You helped! +${COMMUNITY_XP} XP is yours.`
              : `Help out before Monday and you get +${COMMUNITY_XP} XP too.`
            : cc.mine
              ? `${t.mine(cc.mine)}. Everyone who helps gets +${COMMUNITY_XP} XP when it’s reached.`
              : `Everyone who helps gets +${COMMUNITY_XP} XP when it’s reached.`}
        </Text>
      ) : null}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Community challenge: ${t.goal(cc.target)}`}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

/** The wins feed: rank-ups, badges, boss and challenge wins from everyone. */
export function WinsFeed() {
  const { user } = useStore();
  const me = user?.id ?? '';
  const [wins, setWins] = useState<api.Win[] | null>(null);
  const [cc, setCc] = useState<api.CommunityChallenge | null>(null);
  const [reactions, setReactions] = useState<Record<string, api.ReactionCount[]>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!me) return;
    try {
      const [w, c] = await Promise.all([api.loadWins(me), api.communityChallenge().catch(() => null)]);
      setWins(w);
      setCc(c);
      setError('');
      setReactions(await api.loadWinReactions(w.map((x) => x.id), me));
    } catch (e) {
      setError(errorText(e));
      setWins((prev) => prev ?? []);
    }
  }, [me]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  function react(w: api.Win, emoji: api.Reaction) {
    tapFeel();
    const list = reactions[w.id] ?? [];
    const had = list.find((r) => r.emoji === emoji);
    const on = !had?.mine;
    const next = on
      ? had
        ? list.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r))
        : [...list, { emoji, count: 1, mine: true }].sort((a, b) => api.REACTIONS.indexOf(a.emoji) - api.REACTIONS.indexOf(b.emoji))
      : list.map((r) => (r.emoji === emoji ? { ...r, count: r.count - 1, mine: false } : r)).filter((r) => r.count > 0);
    setReactions((prev) => ({ ...prev, [w.id]: next }));
    setOpenId(null);
    api.setWinReaction(w.id, emoji, on).catch((e) => {
      setReactions((prev) => ({ ...prev, [w.id]: list }));
      setError(errorText(e));
    });
  }

  if (wins === null) return <ActivityIndicator color={colors.primary} style={{ marginTop: space.xl }} />;

  return (
    <FlatList
      data={wins}
      keyExtractor={(w) => w.id}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={() => {
            setRefreshing(true);
            load().finally(() => setRefreshing(false));
          }}
        />
      }
      contentContainerStyle={{ padding: space.xl, paddingTop: space.md, gap: space.sm, paddingBottom: 100 }}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: space.sm }}>
          {cc ? <CommunityGoalCard cc={cc} /> : null}
          {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        error ? undefined : (
          <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl }}>
            <Text style={{ fontSize: 36 }}>🏆</Text>
            <Text style={[type.heading, { textAlign: 'center' }]}>No wins yet this week</Text>
            <Text style={[type.small, { textAlign: 'center' }]}>Rank up, earn a badge or beat a boss and it shows up here for everyone to hype.</Text>
          </View>
        )
      }
      ListFooterComponent={
        wins.length ? (
          <Text style={[type.small, { fontSize: 12, textAlign: 'center', marginTop: space.md }]}>
            Your wins post here by themselves. Turn it off on the You tab.
          </Text>
        ) : undefined
      }
      renderItem={({ item }) => {
        const w = winText(item.kind, item.key);
        const openProfile = () => (item.mine ? router.navigate('/profile') : router.push(`/user/${item.username}`));
        return (
          <Pressable
            onPress={() => setOpenId(openId === item.id ? null : item.id)}
            style={[styles.win, item.mine && styles.winMine]}
            accessibilityHint="Tap to react"
          >
            <View style={styles.winRow}>
              <Pressable onPress={openProfile} accessibilityLabel={`Open ${item.username}'s profile`}>
                <Avatar uri={item.avatarUri} name={item.username} size={36} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={type.body}>
                  <Text style={{ fontWeight: '800', color: item.mine ? colors.accent : colors.text }} onPress={openProfile}>
                    {item.mine ? 'You' : item.username}
                  </Text>{' '}
                  {w.text} {w.emoji}
                </Text>
                <Text style={[type.small, { fontSize: 11 }]}>{timeAgo(item.ts)}</Text>
              </View>
              <MiniGhost userId={item.userId} xp={item.totalXp} size={34} />
              <View style={[styles.winIcon, { backgroundColor: soft(w.color, 0.18) }]}>
                <Ionicons name={w.icon} size={18} color={w.color} />
              </View>
            </View>
            {reactions[item.id]?.length ? (
              <View style={styles.reactRow}>
                {reactions[item.id].map((r) => (
                  <Pressable
                    key={r.emoji}
                    onPress={() => react(item, r.emoji)}
                    style={[styles.reactChip, r.mine && styles.reactMine]}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.emoji} ${r.count}${r.mine ? ', you reacted' : ''}`}
                  >
                    <Text style={{ fontSize: 13 }}>{r.emoji}</Text>
                    <Text style={[styles.reactCount, r.mine && { color: colors.text }]}>{r.count}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {openId === item.id ? (
              <View style={styles.actions}>
                {api.REACTIONS.map((e) => (
                  <Pressable key={e} onPress={() => react(item, e)} style={{ paddingHorizontal: 8 }} accessibilityRole="button" accessibilityLabel={`React ${e}`}>
                    <Text style={{ fontSize: 22 }}>{e}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

/** You tab: post my wins in Community or not. Hidden until the SQL is run. */
export function ShareWinsToggle() {
  const { user, can } = useStore();
  const me = user?.id ?? '';
  const on = !!me && can('community');
  const [share, setShare] = useState<boolean | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!on) return;
    let alive = true;
    api.loadShareWins(me).then((v) => alive && setShare(v));
    return () => {
      alive = false;
    };
  }, [on, me]);

  if (!on || share === null) return null;
  return (
    <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={type.body}>Share my wins</Text>
          <Text style={[type.small, { fontSize: 12 }]}>Rank-ups, badges and boss wins in Community. Off also hides old ones.</Text>
        </View>
        <Switch
          value={share}
          onValueChange={(v) => {
            setShare(v);
            setError('');
            api.setShareWins(v).catch((e) => {
              setShare(!v);
              setError(errorText(e));
            });
          }}
          trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
          accessibilityLabel="Share my wins in Community"
        />
      </View>
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  goal: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.diet, 0.35),
    padding: space.lg,
    gap: space.sm,
  },
  goalCompact: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.bg },
  goalHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  win: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, gap: space.sm, borderWidth: 1, borderColor: colors.border },
  winMine: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  winRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  winIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  reactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginLeft: 48 },
  reactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  reactMine: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  reactCount: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
});
