import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as api from '../lib/api';
import { dayKey } from '../lib/dates';
import { tapFeel } from '../lib/feel';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';
import { InviteButton } from './Invite';
import { Avatar, Card, SectionLabel } from './ui';

/**
 * Track tab: nudges your friends sent you, and a row of your friends with
 * what they did today. You can nudge a friend who hasn't done anything yet.
 */
export function FriendsToday() {
  const { user, can } = useStore();
  const [friends, setFriends] = useState<api.FriendToday[] | null>(null);
  const [nudges, setNudges] = useState<api.Nudge[]>([]);
  const [error, setError] = useState('');
  const on = !!user && can('ranks');

  useFocusEffect(
    useCallback(() => {
      if (!on) return;
      let alive = true;
      api.friendsToday(dayKey()).then((f) => alive && setFriends(f));
      api.myNudges().then((n) => alive && setNudges(n));
      return () => {
        alive = false;
      };
    }, [on])
  );

  if (!on) return null;

  function nudge(f: api.FriendToday) {
    tapFeel();
    setError('');
    setFriends((prev) => prev?.map((x) => (x.userId === f.userId ? { ...x, nudged: true } : x)) ?? prev);
    api.nudgeFriend(f.userId, dayKey()).catch((e) => {
      setFriends((prev) => prev?.map((x) => (x.userId === f.userId ? { ...x, nudged: false } : x)) ?? prev);
      setError(errorText(e));
    });
  }

  function gotIt() {
    setNudges([]);
    api.nudgesSeen().catch(() => {});
  }

  const names = nudges.map((n) => `@${n.username}`);
  const who = names.length <= 2 ? names.join(' and ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;

  return (
    <>
      {nudges.length ? (
        <View style={styles.nudgeBanner} accessibilityLabel="Nudge from a friend">
          <Text style={{ fontSize: 22 }}>👋</Text>
          <View style={{ flex: 1 }}>
            <Text style={type.body}>
              <Text style={{ fontWeight: '800' }}>{who}</Text> nudged you. Check off a habit to show them you’re on it.
            </Text>
          </View>
          <Pressable onPress={gotIt} style={styles.gotIt} accessibilityRole="button" accessibilityLabel="Got it">
            <Text style={[type.small, { color: colors.text, fontWeight: '800' }]}>Got it</Text>
          </Pressable>
        </View>
      ) : null}

      {friends && friends.length ? (
        <>
          <SectionLabel
            right={
              <Pressable onPress={() => router.push('/friends')} accessibilityRole="link">
                <Text style={[type.small, { color: colors.accent, fontWeight: '700' }]}>All friends ›</Text>
              </Pressable>
            }
          >
            Friends today
          </SectionLabel>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingRight: space.md }}>
            {friends.map((f) => {
              const active = f.habitsDone > 0 || f.workedOut;
              return (
                <View key={f.userId} style={styles.friend} accessibilityLabel={`Friend ${f.username}`}>
                  <Pressable onPress={() => router.push(`/user/${f.username}`)} style={{ alignItems: 'center', gap: 4 }}>
                    <Avatar uri={f.avatarUri} name={f.name || f.username} size={44} ringColor={active ? colors.success : undefined} />
                    <Text style={styles.name} numberOfLines={1}>
                      {f.name.split(' ')[0] || f.username}
                    </Text>
                  </Pressable>
                  <Text style={styles.stat}>
                    {f.habitsDone} habit{f.habitsDone === 1 ? '' : 's'}
                    {f.workedOut ? ' · 💪' : ''}
                  </Text>
                  {f.streak > 0 ? <Text style={styles.stat}>🔥 {f.streak}</Text> : null}
                  {f.together > 1 ? (
                    <Text style={[styles.stat, { color: colors.gold }]} accessibilityLabel={`${f.together} days in a row together`}>
                      🤝 {f.together} together
                    </Text>
                  ) : null}
                  {!active ? (
                    <Pressable
                      onPress={() => nudge(f)}
                      disabled={f.nudged}
                      style={[styles.nudgeBtn, f.nudged && { opacity: 0.55 }]}
                      accessibilityRole="button"
                      accessibilityLabel={f.nudged ? `Nudged ${f.username}` : `Nudge ${f.username}`}
                    >
                      <Text style={styles.nudgeText}>{f.nudged ? 'Nudged ✓' : '👋 Nudge'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
          <Text style={[type.small, { fontSize: 11, color: colors.textFaint }]}>
            🤝 = days in a row you’ve both done something. Keep it going together.
          </Text>
          {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
        </>
      ) : friends ? (
        <Card style={{ gap: space.sm }}>
          <Text style={type.heading}>Better with friends</Text>
          <Text style={type.small}>See what your friends get done every day and keep a streak going together. When a friend joins with your link, you both get +50 XP.</Text>
          <InviteButton />
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  nudgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.accent, 0.45),
    backgroundColor: soft(colors.accent, 0.1),
  },
  gotIt: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  friend: {
    width: 104,
    alignItems: 'center',
    gap: 3,
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  name: { color: colors.text, fontWeight: '700', fontSize: 13, maxWidth: 88 },
  stat: { color: colors.textMuted, fontSize: 12 },
  nudgeBtn: { marginTop: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.primary },
  nudgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
