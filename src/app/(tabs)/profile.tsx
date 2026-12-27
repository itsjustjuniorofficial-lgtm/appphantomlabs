import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { BadgeGrid } from '../../components/Badges';
import { LockBadge } from '../../components/Locked';
import { currentPlanName, hasPaidPlan, inTrial, SHOWS_PLANS, trialDaysLeft } from '../../lib/access';
import { InviteButton } from '../../components/Invite';
import { ShareWinsToggle } from '../../components/Wins';
import { Dropdown } from '../../components/Dropdown';
import { Linkified } from '../../components/Linkified';
import { Ghost } from '../../components/PathArt';
import { RankIcon } from '../../components/RankIcon';
import { Avatar, Button, Card, Chip, ProgressBar, RankBadge, Screen, Stat, type IconName } from '../../components/ui';
import { isModerator } from '../../lib/api';
import { badgesFor } from '../../lib/badges';
import type { Feature } from '../../lib/access';
import { answerRows, type CheckInPart } from '../../lib/checkIn';
import { bestStreak } from '../../lib/dates';
import { cancelDailyNudge, cancelWeeklyReview, dailyNudgeHour, NUDGE_HOURS, scheduleDailyNudge, scheduleWeeklyReview } from '../../lib/notifications';
import { nextRank, RANKS, rankFor, rankProgress } from '../../lib/ranks';
import { errorText, useStore } from '../../lib/store';
import { colors, radius, soft, space, type } from '../../lib/theme';
import { startTour } from '../../lib/tour';

/** Everything about you, so you can look back on how far you've come. */
export default function Profile() {
  const {
    user,
    checkIn,
    habits,
    xpLog,
    totalXp,
    signOut,
    deleteAccount,
    weeklyReviews,
    weeklyReminder,
    setWeeklyReminder,
    badges,
    ghost,
    lockIn,
    wake,
    friends,
    streak,
    refreshSocial,
    access,
    can,
  } = useStore();
  useFocusEffect(
    useCallback(() => {
      refreshSocial().catch(() => {});
    }, [refreshSocial])
  );
  const friendCount = friends.filter((f) => f.status === 'friend').length;
  const requests = friends.filter((f) => f.status === 'incoming').length;
  const current = rankFor(totalXp);

  const totalCompletions = habits.reduce((n, h) => n + h.completions.length, 0);
  const longest = Math.max(streak.days, habits.reduce((n, h) => Math.max(n, bestStreak(h.completions)), 0));
  const recent = [...xpLog].reverse().slice(0, 15);
  const photos = habits
    .flatMap((h) => Object.entries(h.proofs ?? {}).map(([day, uri]) => ({ day, uri, title: h.title })))
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 30);
  const reviews = [...weeklyReviews].reverse();

  // One section open at a time keeps the page short.
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (name: string) => setOpen((o) => (o === name ? null : name));
  const next = nextRank(totalXp);
  const ladder = next ? `${(next.minXp - totalXp).toLocaleString()} XP to ${next.name}` : 'Max rank';

  const [nudge, setNudge] = useState<number | null>(null);
  const [mod, setMod] = useState(false);
  useEffect(() => {
    dailyNudgeHour().then(setNudge);
    isModerator().then(setMod);
  }, []);

  async function setDaily(hour: number | null) {
    if (hour === null) {
      await cancelDailyNudge();
      return setNudge(null);
    }
    const ok = await scheduleDailyNudge(hour);
    setNudge(ok ? hour : null);
    if (!ok) Alert.alert('Notifications are off', 'Turn on notifications for Phantom Labs in Settings to get your daily reminder.');
  }

  async function toggleReminder(on: boolean) {
    if (on) {
      const ok = await scheduleWeeklyReview();
      setWeeklyReminder(ok).catch(() => {});
      if (!ok && Platform.OS !== 'web')
        Alert.alert('Notifications are off', 'Turn on notifications for Phantom Labs in Settings to get your Sunday check-in.');
    } else {
      await cancelWeeklyReview();
      setWeeklyReminder(false).catch(() => {});
    }
  }

  function ask(title: string, msg: string, action: string, go: () => void) {
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${title}\n\n${msg}`)) go();
      return;
    }
    Alert.alert(title, msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: 'destructive', onPress: go },
    ]);
  }

  const doSignOut = () => ask('Sign out?', 'Your progress is saved to your account. Log back in any time.', 'Sign out', () => signOut());

  const doDelete = () =>
    ask(
      'Delete your account?',
      'This permanently deletes your profile, XP, habits, goals, photos and messages. It cannot be undone.',
      'Delete forever',
      () =>
        deleteAccount().catch((e) => {
          if (Platform.OS === 'web') globalThis.alert?.(errorText(e));
          else Alert.alert('Could not delete account', errorText(e));
        })
    );

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <Pressable onPress={() => router.push('/edit-profile')} accessibilityLabel="Edit profile picture">
            <Avatar uri={user?.avatarUri} name={user?.name ?? '?'} size={96} ringColor={current.color} />
          </Pressable>
          {ghost ? (
            <Pressable onPress={() => router.push('/ghost')} style={{ alignItems: 'center' }} accessibilityRole="button" accessibilityLabel="Dress your ghost">
              <View>
                <Ghost size={92} color={current.color} outfit={ghost.outfit} />
              </View>
              <Text style={{ color: colors.gold, fontWeight: '700', fontSize: 12 }}>Gear ›</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={[type.display, { marginTop: space.sm }]}>{user?.name}</Text>
        <Text style={type.small}>@{user?.username}</Text>
        <RankBadge xp={totalXp} />
        {user?.bio ? <Linkified text={user.bio} style={[type.body, styles.bio]} /> : null}
        <Pressable onPress={() => router.push('/edit-profile')} style={styles.editBtn}>
          <Ionicons name="create-outline" size={15} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>
            {user?.bio || user?.avatarUri ? 'Edit profile' : 'Add a photo & bio'}
          </Text>
        </Pressable>
      </View>

      <Card style={{ flexDirection: 'row' }}>
        <Stat label="Total XP" value={totalXp.toLocaleString()} />
        <Stat label="Best streak" value={`${longest}d`} />
        <Stat label="Habits done" value={totalCompletions} />
      </Card>
      {access.enabled && SHOWS_PLANS ? (
        <Pressable onPress={() => router.push('/plans')} style={styles.planRow} accessibilityRole="button" accessibilityLabel="Your plan">
          <Ionicons name={inTrial(access) ? 'sparkles' : 'diamond-outline'} size={20} color={colors.gold} />
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { fontWeight: '700' }]}>{currentPlanName(access)}</Text>
            <Text style={[type.small, { fontSize: 12 }]}>
              {inTrial(access)
                ? `${trialDaysLeft(access)} ${trialDaysLeft(access) === 1 ? 'day' : 'days'} left · everything unlocked`
                : hasPaidPlan(access)
                  ? `Renews ${new Date(access.planExpiresAt!).toLocaleDateString()}`
                  : 'Habits, boss fights and your gym routine'}
            </Text>
          </View>
          <Text style={[type.small, { color: colors.accent, fontWeight: '700' }]}>See plans ›</Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Shortcut
          icon="people"
          color={colors.sleep}
          label="Friends"
          sub={!can('ranks') ? 'Basic' : requests ? `${requests} new` : String(friendCount)}
          alert={requests > 0 && can('ranks')}
          locked={!can('ranks')}
          onPress={() => router.push('/friends')}
        />
        <Shortcut
          icon="images"
          color={colors.looks}
          label="Progress"
          sub={can('progress') ? 'Private' : 'Basic'}
          locked={!can('progress')}
          onPress={() => router.push('/progress')}
        />
        <Shortcut
          icon="share-social"
          color={colors.gold}
          label="My week"
          sub={can('recap') ? 'Share' : 'Basic'}
          locked={!can('recap')}
          onPress={() => router.push('/recap')}
        />
      </View>

      {can('ranks') ? <InviteButton variant="ghost" showCount /> : null}
      {lockIn ? <Button label="30-day Lock In" variant="ghost" icon="lock-closed-outline" onPress={() => router.push('/lock-in')} /> : null}
      <Button label={wake.set.on ? 'Wake-up push-ups: on' : 'Wake-up push-ups'} variant="ghost" icon="alarm-outline" onPress={() => router.push('/push-ups')} />

      <Dropdown title="Badges" icon="ribbon" color={colors.gold} summary={`${badges.length} of ${badgesFor(badges).length} unlocked`} open={open === 'Badges'} onToggle={() => toggle('Badges')}>
        <BadgeGrid earned={badges} showLocked />
      </Dropdown>

      <Dropdown title="Rank ladder" icon="trophy" color={colors.primary} summary={ladder} open={open === 'Rank ladder'} onToggle={() => toggle('Rank ladder')}>
        {RANKS.map((r) => {
          const reached = totalXp >= r.minXp;
          const isCurrent = r.tier === current.tier;
          return (
            <View key={r.tier} style={{ gap: 6 }}>
              <View style={styles.rankRow}>
                <RankIcon rank={r} size={30} locked={!reached} />
                <Text style={[type.body, { flex: 1, color: reached ? colors.text : colors.textFaint }, isCurrent && { fontWeight: '700' }]}>
                  {r.name}
                </Text>
                <Text style={[type.small, { color: reached ? colors.textMuted : colors.textFaint }]}>{r.minXp.toLocaleString()} XP</Text>
                <Ionicons
                  name={reached ? 'checkmark-circle' : 'lock-closed-outline'}
                  size={16}
                  color={reached ? r.color : colors.textFaint}
                />
              </View>
              {isCurrent && r.tier < 10 ? <ProgressBar value={rankProgress(totalXp)} color={r.color} height={4} /> : null}
            </View>
          );
        })}
      </Dropdown>

      {checkIn ? (
        <Dropdown title="Your check-in" icon="clipboard" color={colors.accent} summary="Your answers" open={open === 'Your check-in'} onToggle={() => toggle('Your check-in')}>
          {answerRows(checkIn).map((r) => (
            <Answer key={r.label} label={r.label} value={r.value} />
          ))}
          <Text style={[type.small, { fontSize: 12 }]}>Last updated {new Date(checkIn.completedAt).toLocaleDateString()}</Text>
          <Button label="Redo check-in" variant="ghost" icon="sparkles-outline" onPress={() => router.push('/check-in')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {DETAILS.filter((d) => !d.needs || can(d.needs)).map((d) => (
              <Chip key={d.part} label={d.label} onPress={() => router.push({ pathname: '/check-in', params: { part: d.part } })} />
            ))}
          </View>
        </Dropdown>
      ) : null}

      {photos.length > 0 ? (
        <Dropdown title="Photo check-ins" icon="camera" color={colors.looks} summary={`${photos.length} photo${photos.length === 1 ? '' : 's'}`} open={open === 'Photo check-ins'} onToggle={() => toggle('Photo check-ins')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {photos.map((p) => (
              <View key={p.day + p.uri} style={{ gap: 4, width: 96 }}>
                <Image source={{ uri: p.uri }} style={styles.photo} accessibilityLabel={`${p.title} on ${p.day}`} />
                <Text style={[type.small, { fontSize: 11 }]} numberOfLines={1}>
                  {new Date(p.day + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {p.title}
                </Text>
              </View>
            ))}
          </ScrollView>
        </Dropdown>
      ) : null}

      <Dropdown title="Weekly check-ins" icon="calendar" color={colors.sleep} summary={`${reviews.length} done`} open={open === 'Weekly check-ins'} onToggle={() => toggle('Weekly check-ins')}>
        {reviews.length === 0 ? <Text style={type.small}>Your first one shows up on Sunday.</Text> : null}
        {reviews.slice(0, 8).map((r) => (
          <View key={r.id} style={{ gap: 4 }}>
            <View style={styles.rankRow}>
              <Text style={[type.heading, { flex: 1 }]}>
                Week of {new Date(r.weekKey + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </Text>
              <Text style={type.small}>{r.feeling}</Text>
            </View>
            <Text style={type.small}>
              {r.xpThisWeek} XP · {Math.round(r.completionRate * 100)}% of habits · {r.adjustment}
            </Text>
            {r.removedHabits.length ? <Text style={type.small}>Dropped: {r.removedHabits.join(', ')}</Text> : null}
            {r.addedHabits.length ? <Text style={type.small}>Added: {r.addedHabits.join(', ')}</Text> : null}
            {r.note ? <Text style={[type.body, { fontStyle: 'italic', color: colors.textMuted }]}>“{r.note}”</Text> : null}
          </View>
        ))}
        <Button label="Do a check-in now" variant="ghost" icon="calendar-outline" onPress={() => router.push('/weekly-review')} />
      </Dropdown>

      <Dropdown title="Recent activity" icon="time" color={colors.success} summary={recent.length ? `Last: ${recent[0].reason}` : 'Nothing yet'} open={open === 'Recent activity'} onToggle={() => toggle('Recent activity')}>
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
      </Dropdown>

      <Dropdown title="Settings" icon="settings" color={colors.textMuted} summary="Reminders, privacy, account" open={open === 'Settings'} onToggle={() => toggle('Settings')}>
        {Platform.OS === 'web' ? (
          <Button label="Reminders" variant="ghost" icon="notifications-outline" onPress={() => router.push('/reminders')} />
        ) : (
          <>
            <View style={styles.rankRow}>
              <View style={{ flex: 1 }}>
                <Text style={type.body}>Sunday reminder</Text>
                <Text style={[type.small, { fontSize: 12 }]}>
                  Every Sunday at 6pm
                </Text>
              </View>
              <Switch
                value={weeklyReminder}
                onValueChange={toggleReminder}
                trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
              />
            </View>
            <View style={[styles.rankRow, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md }]}>
              <View style={{ flex: 1 }}>
                <Text style={type.body}>Daily reminder</Text>
                <Text style={[type.small, { fontSize: 12 }]}>
                  {nudge === null ? 'Off' : `Every day at ${hourLabel(nudge)}`}
                </Text>
              </View>
              <Switch
                value={nudge !== null}
                onValueChange={(on) => setDaily(on ? 19 : null)}
                trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
              />
            </View>
            {nudge !== null ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {NUDGE_HOURS.map((h) => (
                  <Chip key={h} label={hourLabel(h)} selected={nudge === h} onPress={() => setDaily(h)} />
                ))}
              </View>
            ) : null}
          </>
        )}
        <ShareWinsToggle />
        <Button label="App tutorial" variant="ghost" icon="help-circle-outline" onPress={startTour} />
        <Button label="Help & support" variant="ghost" icon="chatbubble-ellipses-outline" onPress={() => router.push('/legal/support')} />
        <Button label="Change password" variant="ghost" icon="key-outline" onPress={() => router.push('/change-password')} />
        <Button label="Sign out" variant="ghost" icon="log-out-outline" onPress={doSignOut} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: space.md }}>
          <Pressable onPress={() => router.push('/blocked')} style={{ padding: space.sm }} accessibilityRole="link">
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>Blocked people</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/legal/privacy')} style={{ padding: space.sm }} accessibilityRole="link">
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>Privacy policy</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/legal/terms')} style={{ padding: space.sm }} accessibilityRole="link">
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>Terms</Text>
          </Pressable>
          <Pressable onPress={doDelete} style={{ padding: space.sm }}>
            <Text style={{ color: colors.danger, fontSize: 13 }}>Delete account</Text>
          </Pressable>
        </View>
      </Dropdown>
      {mod ? (
        <>
          <Button label="Community reports" variant="ghost" icon="shield-checkmark-outline" onPress={() => router.push('/moderate')} />
          <Button label="App numbers" variant="ghost" icon="stats-chart-outline" onPress={() => router.push('/stats')} />
        </>
      ) : null}
    </Screen>
  );
}

/** The optional parts of the check-in. */
const DETAILS: { part: CheckInPart; label: string; needs?: Feature }[] = [
  { part: 'gym', label: 'Gym details' },
  { part: 'diet', label: 'Diet numbers', needs: 'diet' },
  { part: 'sleep', label: 'Sleep times', needs: 'looks' },
];

function Answer({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <Text style={[type.small, { width: 110 }]}>{label}</Text>
      <Text style={[type.body, { flex: 1 }]}>{value}</Text>
    </View>
  );
}

function hourLabel(h: number): string {
  return h === 12 ? '12pm' : h < 12 ? `${h}am` : `${h - 12}pm`;
}

function Shortcut({
  icon,
  color,
  label,
  sub,
  alert,
  locked,
  onPress,
}: {
  icon: IconName;
  color: string;
  label: string;
  sub: string;
  alert?: boolean;
  locked?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.shortcut, { borderColor: soft(color, 0.4) }]} accessibilityRole="button" accessibilityLabel={`${label}, ${sub}`}>
      <View style={[styles.shortcutIcon, { backgroundColor: soft(color, 0.18) }]}>
        <Ionicons name={icon} size={20} color={color} />
        {locked ? <LockBadge /> : null}
      </View>
      <Text style={[type.body, { fontWeight: '700' }]}>{label}</Text>
      <Text style={[type.small, { fontSize: 12 }, alert && { color: colors.danger, fontWeight: '700' }]}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.gold, 0.4),
    backgroundColor: soft(colors.gold, 0.08),
  },
  shortcut: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  shortcutIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', gap: 6, paddingVertical: space.md },
  bio: { textAlign: 'center', color: colors.textMuted, maxWidth: 320, marginTop: 4 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: space.sm,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photo: { width: 96, height: 96, borderRadius: 12, backgroundColor: colors.surfaceRaised },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tier: { width: 22, fontWeight: '800', fontSize: 13 },
});
