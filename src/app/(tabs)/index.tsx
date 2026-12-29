import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  RankBadge,
  Screen,
  StreakFlame,
  type IconName,
} from '../../components/ui';
import { HabitEditor } from '../../components/EditSheets';
import { FriendsToday, NudgeBanner } from '../../components/FriendsToday';
import { LockInCard } from '../../components/LockIn';
import { MissionRow } from '../../components/MissionRow';
import { PhantomPath } from '../../components/PhantomPath';
import { RemindersCard } from '../../components/Reminders';
import { ThisWeek } from '../../components/ThisWeek';
import { WorkoutRow } from '../../components/WorkoutRow';
import { XpRing } from '../../components/XpRing';
import { GettingStarted } from '../../components/GettingStarted';
import { InviteWelcome } from '../../components/Invite';
import { PlanBanner } from '../../components/Locked';
import { HABIT_IDEAS, suggestProof } from '../../lib/checkIn';
import { addDays, currentStreak, dayKey, greeting, startOfDay } from '../../lib/dates';
import { tapFeel, winFeel } from '../../lib/feel';
import { takeProofPhoto } from '../../lib/photos';
import { activeDays, errorText, useStore, xpSince, type ToggleResult } from '../../lib/store';
import { colors, radius, soft, space, type } from '../../lib/theme';
import {
  PAID_HABITS_PER_DAY,
  XP_HABIT,
  XP_WEEKLY_REVIEW,
  type Habit,
} from '../../lib/types';
import { reviewIsDue } from '../../lib/weekly';

/** Your XP, your path to the next boss and your habits: the screen people open every day. */
export default function Track() {
  const { user, habits, totalXp, xpLog, weeklyReviews, workouts, quest, missions, streak: myStreak } = useStore();
  const [toast, setToast] = useState<Toast | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);
  const today = dayKey();
  const doneToday = habits.filter((h) => h.completions.includes(today)).length;
  const streak = myStreak.days;
  const activeToday = activeDays({ habits, workouts, quest, missions }).includes(today);
  // A freeze covered yesterday (or the day before, if today isn't done yet).
  const savedBy = myStreak.frozen.find((d) => d >= dayKey(addDays(new Date(), -2)));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={styles.top}>
          <View style={{ flex: 1, gap: space.lg }}>
            <View>
              <Text style={type.label}>{greeting()}</Text>
              <Text style={[type.display, { marginTop: 4 }]} numberOfLines={1}>
                {user?.name.split(' ')[0] ?? 'Welcome'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: space.xl }}>
              <View>
                <Text style={styles.big}>+{xpSince(xpLog, startOfDay())}</Text>
                <Text style={type.small}>XP today</Text>
              </View>
              <View>
                <Text style={styles.big}>
                  {doneToday}/{habits.length}
                </Text>
                <Text style={type.small}>habits</Text>
              </View>
            </View>
          </View>
          <View style={{ alignItems: 'center', gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <StreakFlame days={streak} activeToday={activeToday} />
              <RankBadge xp={totalXp} />
            </View>
            <XpRing xp={totalXp} />
          </View>
        </View>

        <PlanBanner />

        {!activeToday && streak > 0 ? (
          <View style={styles.nudge}>
            <Ionicons name="flame" size={20} color={colors.flame} />
            <Text style={[type.body, { flex: 1 }]}>
              Do one habit today to keep your <Text style={{ color: colors.flame, fontWeight: '800' }}>{streak}-day streak</Text> alive.
              {myStreak.freezeReady && !savedBy ? (
                <Text style={type.small}>{'\n'}❄️ Your streak freeze is ready: miss one day this week and your streak is safe.</Text>
              ) : null}
            </Text>
          </View>
        ) : null}

        {savedBy && streak > 0 ? (
          <View style={[styles.nudge, { borderColor: soft(colors.sleep, 0.45), backgroundColor: soft(colors.sleep, 0.1) }]}>
            <Text style={{ fontSize: 18 }}>❄️</Text>
            <Text style={[type.body, { flex: 1 }]}>
              Your streak freeze saved your <Text style={{ color: colors.sleep, fontWeight: '800' }}>{streak}-day streak</Text>. You get a new one
              every Monday.
            </Text>
          </View>
        ) : null}

        {reviewIsDue(weeklyReviews, new Date(), user?.joined) ? (
          <Pressable onPress={() => router.push('/weekly-review')} style={styles.reviewCard}>
            <Ionicons name="calendar-outline" size={22} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>How did this week go?</Text>
              <Text style={type.small}>Your weekly check-in is ready · +{XP_WEEKLY_REVIEW} XP</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}

        <InviteWelcome />

        <NudgeBanner />

        {/* Right above the habits, so you see your ghost move when you tap one. */}
        <PhantomPath />
        <HabitList habits={habits} setToast={setToast} adding={adding} setAdding={setAdding} />

        <LockInCard />

        <RemindersCard />

        <GettingStarted onAddHabit={() => setAdding(true)} />

        <FriendsToday />

        <ThisWeek />
      </Screen>
      {toast ? (
        <View
          pointerEvents="none"
          style={[styles.toast, toast.tone === 'bad' && { borderColor: colors.danger, backgroundColor: '#2A1424' }]}
        >
          <Text style={[type.body, { color: toast.tone === 'bad' ? colors.danger : colors.success }]}>{toast.text}</Text>
        </View>
      ) : null}
    </View>
  );
}

type Toast = { text: string; tone: 'good' | 'bad' };

const doneText = (result: ToggleResult, h: Habit) =>
  result === 'done' ? `+${XP_HABIT} XP · ${h.title}` : `Done · ${h.title}. XP is for your first ${PAID_HABITS_PER_DAY} a day, but this still counts.`;

function HabitList({
  habits,
  setToast,
  adding,
  setAdding,
}: {
  habits: Habit[];
  setToast: (t: Toast) => void;
  adding: boolean;
  setAdding: (on: boolean) => void;
}) {
  const { toggleHabit, addHabit, missions, xpLog } = useStore();
  const [editing, setEditing] = useState<Habit | null>(null);
  const [title, setTitle] = useState('');
  const [photoProof, setPhotoProof] = useState(false);
  const [proofFor, setProofFor] = useState<Habit | null>(null);
  const [busy, setBusy] = useState(false);
  const today = dayKey();

  const allDone = habits.length > 0 && habits.every((h) => h.completions.includes(today)) && (!missions || missions.some((m) => m.day === today));

  // What today's habits paid, by habit. Past the limit, a habit shows a check but no XP.
  const paid = new Map(
    xpLog.flatMap((e): [string, number][] => {
      const [kind, id, day] = (e.ref ?? '').split(':');
      return kind === 'habit' && day === today ? [[id, e.amount]] : [];
    })
  );
  const xpOf = (h: Habit) => paid.get(h.id) ?? (paid.size >= PAID_HABITS_PER_DAY ? 0 : XP_HABIT);

  const fail = (e: unknown) => setToast({ text: errorText(e), tone: 'bad' });

  async function tap(h: Habit) {
    let result: ToggleResult;
    try {
      result = await toggleHabit(h.id);
    } catch (e) {
      return fail(e);
    }
    if (result === 'done' || result === 'done-no-xp') winFeel();
    else if (result === 'undone') tapFeel();
    if (result === 'needs-photo') setProofFor(h);
    else if (result === 'too-many')
      setToast({ text: "You've changed this habit too many times today. It's locked until tomorrow.", tone: 'bad' });
    else if (result === 'done' || result === 'done-no-xp') setToast({ text: doneText(result, h), tone: 'good' });
  }

  async function snap() {
    if (!proofFor) return;
    setBusy(true);
    try {
      const res = await takeProofPhoto();
      if (!res) return; // cancelled: keep the prompt open
      if ('error' in res) {
        setToast({ text: res.error, tone: 'bad' });
        setProofFor(null);
        return;
      }
      const result = await toggleHabit(proofFor.id, res.uri);
      if (result === 'done' || result === 'done-no-xp') {
        winFeel();
        setToast({ text: `📸 ${doneText(result, proofFor)}`, tone: 'good' });
      }
      if (result === 'too-many')
        setToast({ text: "You've changed this habit too many times today. It's locked until tomorrow.", tone: 'bad' });
      setProofFor(null);
    } catch (e) {
      fail(e);
      setProofFor(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      <MissionRow onResult={setToast} />
      <WorkoutRow />
      {habits.length === 0 && !adding ? (
        <Card style={{ gap: space.md }}>
          <Text style={type.heading}>Build your own routine</Text>
          <Text style={type.small}>
            Add the habits you want to track every day. You earn XP each time you complete one. Need a starting point? Tap an idea to fill it in.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {HABIT_IDEAS.map((idea) => (
              <Chip
                key={idea}
                label={idea}
                onPress={() => {
                  setTitle(idea);
                  setPhotoProof(!!suggestProof(idea));
                  setAdding(true);
                }}
              />
            ))}
          </View>
        </Card>
      ) : null}
      {habits.map((h) => {
        const done = h.completions.includes(today);
        const streak = currentStreak(h.completions);
        return (
          <Pressable
            key={h.id}
            onPress={() => tap(h)}
            onLongPress={() => setEditing(h)}
            delayLongPress={350}
            style={({ pressed }) => [styles.habit, done && styles.habitDone, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.habitIcon, done && { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
              <Ionicons name={(done ? 'checkmark' : h.icon) as IconName} size={18} color={done ? colors.success : colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.heading, done && { color: colors.textMuted, textDecorationLine: 'line-through' }]}>{h.title}</Text>
              {streak > 0 || h.proofPrompt ? (
                <Text style={type.small}>{[streak > 0 && `🔥 ${streak} day streak`, h.proofPrompt && '📸 photo'].filter(Boolean).join(' · ')}</Text>
              ) : null}
            </View>
            {xpOf(h) ? <Text style={[styles.xp, done && { color: colors.success }]}>+{xpOf(h)}</Text> : null}
          </Pressable>
        );
      })}

      {adding ? (
        <Card style={{ gap: space.md }}>
          <TextInput
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              if (!title && suggestProof(t)) setPhotoProof(true);
            }}
            placeholder="New habit, e.g. Read 10 pages"
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            autoFocus
            maxLength={60}
          />
          <Pressable onPress={() => setPhotoProof((p) => !p)} style={styles.proofToggle}>
            <Ionicons name={photoProof ? 'checkbox' : 'square-outline'} size={20} color={photoProof ? colors.primary : colors.textMuted} />
            <View style={{ flex: 1 }}>
              <Text style={type.body}>Needs a photo to earn XP</Text>
              <Text style={[type.small, { fontSize: 12 }]}>Great for the gym, water, meals: anything you can show.</Text>
            </View>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button label="Cancel" variant="ghost" onPress={() => setAdding(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Add habit"
                disabled={!title.trim()}
                onPress={() => {
                  addHabit(
                    title,
                    photoProof ? (suggestProof(title) ?? 'Snap a photo to prove it and earn your XP.') : undefined
                  ).catch(fail);
                  setTitle('');
                  setPhotoProof(false);
                  setAdding(false);
                }}
              />
            </View>
          </View>
        </Card>
      ) : (
        <Button label="Add habit" variant="ghost" icon="add" onPress={() => setAdding(true)} />
      )}
      <Text style={[type.small, { textAlign: 'center', fontSize: 12 }, allDone && { color: colors.success, fontSize: 13, fontWeight: '700' }]}>
        {allDone ? 'Everything done today 🏆 See you tomorrow.' : 'Tap to complete · hold to edit or delete · finish all for +25 bonus'}
      </Text>
      {habits.length > PAID_HABITS_PER_DAY ? (
        <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>
          Your first {PAID_HABITS_PER_DAY} habits each day pay {XP_HABIT} XP. The rest still move your ghost and keep your streak.
        </Text>
      ) : null}

      {editing ? <HabitEditor habit={editing} onClose={() => setEditing(null)} /> : null}

      <Modal visible={!!proofFor} transparent animationType="fade" onRequestClose={() => setProofFor(null)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.camIcon}>
              <Ionicons name="camera" size={28} color={colors.accent} />
            </View>
            <Text style={[type.title, { textAlign: 'center' }]}>{proofFor?.title}</Text>
            <Text style={[type.small, { fontSize: 15, textAlign: 'center' }]}>{proofFor?.proofPrompt}</Text>
            <View style={{ alignSelf: 'stretch', gap: space.sm, marginTop: space.sm }}>
              {busy ? <ActivityIndicator color={colors.primary} /> : <Button label="Take photo" icon="camera-outline" onPress={snap} />}
              <Button label="Not yet" variant="ghost" onPress={() => setProofFor(null)} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  big: { color: colors.text, fontSize: 26, fontWeight: '800' },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.flame, 0.5),
    backgroundColor: soft(colors.flame, 0.1),
  },
  habit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: 11,
    paddingHorizontal: space.md,
  },
  habitDone: { borderColor: 'rgba(61, 220, 151, 0.35)' },
  habitIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xp: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  reviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  proofToggle: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  toast: {
    position: 'absolute',
    left: space.xl,
    right: space.xl,
    bottom: space.lg,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.success,
    backgroundColor: '#123029',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: space.xl },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.xl,
    alignItems: 'center',
    gap: space.sm,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  camIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
});
