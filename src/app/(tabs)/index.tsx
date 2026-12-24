import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  GradientCard,
  Header,
  ProgressBar,
  RankBadge,
  Screen,
  SectionLabel,
  Segmented,
  StreakFlame,
  type IconName,
} from '../../components/ui';
import { GoalEditor, HabitEditor } from '../../components/EditSheets';
import { FriendsToday } from '../../components/FriendsToday';
import { ThisWeek } from '../../components/ThisWeek';
import { GettingStarted } from '../../components/GettingStarted';
import { InviteWelcome } from '../../components/Invite';
import { PlanBanner } from '../../components/Locked';
import { GOAL_IDEAS, HABIT_IDEAS, suggestProof } from '../../lib/coach';
import { tipOfTheDay } from '../../lib/coachTalk';
import { addDays, currentStreak, dayKey, greeting, startOfDay } from '../../lib/dates';
import { tapFeel, winFeel } from '../../lib/feel';
import { takeProofPhoto } from '../../lib/photos';
import { nextRank, rankProgress } from '../../lib/ranks';
import { activeDays, errorText, useStore, xpSince, type ToggleResult } from '../../lib/store';
import { colors, gradients, radius, soft, space, type } from '../../lib/theme';
import {
  XP_BY_DIFFICULTY,
  XP_GOAL_COMPLETE,
  XP_MILESTONE,
  XP_WEEKLY_REVIEW,
  type Difficulty,
  type Goal,
  type Habit,
} from '../../lib/types';
import { reviewIsDue } from '../../lib/weekly';

/** Habits & goals tracker: the screen people open every day. */
export default function Track() {
  const { user, habits, goals, totalXp, xpLog, weeklyReviews, workouts, quest, streak: myStreak } = useStore();
  const [tab, setTab] = useState<'habits' | 'goals'>('habits');
  const [toast, setToast] = useState<Toast | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);
  const today = dayKey();
  const doneToday = habits.filter((h) => h.completions.includes(today)).length;
  const next = nextRank(totalXp);
  const streak = myStreak.days;
  const activeToday = activeDays({ habits, workouts, quest }).includes(today);
  // A freeze covered yesterday (or the day before, if today isn't done yet).
  const savedBy = myStreak.frozen.find((d) => d >= dayKey(addDays(new Date(), -2)));
  const tip = tipOfTheDay();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <Header
          eyebrow={greeting()}
          title={user?.name.split(' ')[0] ?? 'Welcome'}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <StreakFlame days={streak} activeToday={activeToday} />
              <RankBadge xp={totalXp} />
            </View>
          }
        />

        <PlanBanner />

        <GradientCard colors={gradients.hero}>
          <View style={styles.row}>
            <View>
              <Text style={styles.heroLabel}>Today</Text>
              <Text style={styles.bigNumber}>
                +{xpSince(xpLog, startOfDay())} <Text style={styles.unit}>XP</Text>
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.heroLabel}>Habits done</Text>
              <Text style={styles.bigNumber}>
                {doneToday}
                <Text style={styles.unit}>/{habits.length}</Text>
              </Text>
            </View>
          </View>
          <ProgressBar value={rankProgress(totalXp)} color="#fff" trackColor="rgba(255,255,255,0.25)" />
          <Text style={styles.heroSmall}>
            {next
              ? `${totalXp.toLocaleString()} XP · ${(next.minXp - totalXp).toLocaleString()} to ${next.name}`
              : `${totalXp.toLocaleString()} XP · Max rank`}
          </Text>
        </GradientCard>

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

        <InviteWelcome />

        <GettingStarted
          onAddHabit={() => {
            setTab('habits');
            setAdding(true);
          }}
        />

        <FriendsToday />

        <ThisWeek />

        <Pressable onPress={() => router.push('/coach')} style={styles.tip} accessibilityRole="button" accessibilityLabel="Today’s secret. Ask the coach for more">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Ionicons name="bulb" size={16} color={colors.gold} />
            <Text style={[type.label, { color: colors.gold }]}>Today’s secret · {tip.topic}</Text>
          </View>
          <Text style={type.body}>{tip.text}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {tip.source ? <Text style={[type.small, { flex: 1, fontSize: 11, color: colors.textFaint }]}>{tip.source}</Text> : <View style={{ flex: 1 }} />}
            <Text style={[type.small, { color: colors.accent, fontWeight: '700' }]}>Ask the coach ›</Text>
          </View>
        </Pressable>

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

        <Segmented
          options={[
            { value: 'habits', label: 'Habits' },
            { value: 'goals', label: 'Goals' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'habits' ? <HabitList habits={habits} setToast={setToast} adding={adding} setAdding={setAdding} /> : <GoalList goals={goals} setToast={setToast} />}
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
  const { toggleHabit, addHabit } = useStore();
  const [editing, setEditing] = useState<Habit | null>(null);
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [photoProof, setPhotoProof] = useState(false);
  const [proofFor, setProofFor] = useState<Habit | null>(null);
  const [busy, setBusy] = useState(false);
  const today = dayKey();

  const fail = (e: unknown) => setToast({ text: errorText(e), tone: 'bad' });

  async function tap(h: Habit) {
    let result: ToggleResult;
    try {
      result = await toggleHabit(h.id);
    } catch (e) {
      return fail(e);
    }
    if (result === 'done') winFeel();
    else if (result === 'undone') tapFeel();
    if (result === 'needs-photo') setProofFor(h);
    else if (result === 'too-many')
      setToast({ text: "You've changed this habit too many times today. It's locked until tomorrow.", tone: 'bad' });
    else if (result === 'done') setToast({ text: `+${XP_BY_DIFFICULTY[h.difficulty]} XP · ${h.title}`, tone: 'good' });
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
      if (result === 'done') {
        winFeel();
        setToast({ text: `📸 Verified · +${XP_BY_DIFFICULTY[proofFor.difficulty]} XP`, tone: 'good' });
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
              <Text style={type.small}>
                {streak > 0 ? `🔥 ${streak} day streak · ` : ''}
                {h.difficulty}
                {h.proofPrompt ? ' · 📸 photo' : ''}
              </Text>
            </View>
            <Text style={[styles.xp, done && { color: colors.success }]}>+{XP_BY_DIFFICULTY[h.difficulty]}</Text>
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
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
              <Chip key={d} label={`${d} · ${XP_BY_DIFFICULTY[d]} XP`} selected={difficulty === d} onPress={() => setDifficulty(d)} />
            ))}
          </View>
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
                    difficulty,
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
      <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>Tap to complete · hold to edit or delete · finish all for +25 bonus</Text>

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

function GoalList({ goals, setToast }: { goals: Goal[]; setToast: (t: Toast) => void }) {
  const { toggleMilestone, addGoal } = useStore();
  const [editing, setEditing] = useState<Goal | null>(null);
  const fail = (e: unknown) => setToast({ text: errorText(e), tone: 'bad' });
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [steps, setSteps] = useState('');

  const active = goals.filter((g) => !g.completedAt);
  const done = goals.filter((g) => g.completedAt);

  const renderGoal = (g: Goal) => {
    const complete = g.milestones.filter((m) => m.done).length;
    return (
      <Card key={g.id} style={{ gap: space.md }}>
        <Pressable onLongPress={() => setEditing(g)} delayLongPress={350}>
          <View style={styles.row}>
            <Text style={[type.heading, { flex: 1 }]}>{g.title}</Text>
            {g.completedAt ? <Ionicons name="trophy" size={18} color={colors.gold} /> : null}
          </View>
          <Text style={[type.small, { marginTop: 4 }]}>
            {complete}/{g.milestones.length} milestones · +{XP_MILESTONE} each · +{XP_GOAL_COMPLETE} to finish
          </Text>
        </Pressable>
        <ProgressBar
          value={g.milestones.length ? complete / g.milestones.length : 0}
          color={g.completedAt ? colors.gold : colors.primary}
        />
        {g.milestones.map((m) => (
          <Pressable key={m.id} onPress={() => toggleMilestone(g.id, m.id).catch(fail)} style={styles.milestone}>
            <Ionicons name={m.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={m.done ? colors.success : colors.textFaint} />
            <Text style={[type.body, { flex: 1 }, m.done && { color: colors.textMuted, textDecorationLine: 'line-through' }]}>
              {m.title}
            </Text>
          </Pressable>
        ))}
      </Card>
    );
  };

  return (
    <View style={{ gap: space.md }}>
      {active.length === 0 && !adding ? (
        <Card style={{ gap: space.md }}>
          <Text style={type.heading}>Set your own goals</Text>
          <Text style={type.small}>
            A goal is something bigger, broken into milestones. +{XP_MILESTONE} XP per milestone (up to 3 a day), and +{XP_GOAL_COMPLETE} for finishing a goal you’ve worked on for at least 2 days. Tap an idea to fill it in.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {GOAL_IDEAS.map((idea) => (
              <Chip
                key={idea}
                label={idea}
                onPress={() => {
                  setTitle(idea);
                  setAdding(true);
                }}
              />
            ))}
          </View>
        </Card>
      ) : null}
      {active.map(renderGoal)}

      {adding ? (
        <Card style={{ gap: space.md }}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Goal, e.g. Run a 5K"
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            autoFocus
            maxLength={80}
          />
          <TextInput
            value={steps}
            onChangeText={setSteps}
            placeholder={'Milestones, one per line\nRun 1 mile without stopping\nRun 3K\nRun 5K'}
            placeholderTextColor={colors.textFaint}
            style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
            multiline
          />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button label="Cancel" variant="ghost" onPress={() => setAdding(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Add goal"
                disabled={!title.trim() || !steps.trim()}
                onPress={() => {
                  addGoal(title, steps.split('\n')).catch(fail);
                  setTitle('');
                  setSteps('');
                  setAdding(false);
                }}
              />
            </View>
          </View>
        </Card>
      ) : (
        <Button label="New goal" variant="ghost" icon="add" onPress={() => setAdding(true)} />
      )}

      {active.length + done.length > 0 ? (
        <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>Tap a milestone to check it off · hold a goal to edit or delete</Text>
      ) : null}
      {editing ? <GoalEditor goal={editing} onClose={() => setEditing(null)} /> : null}

      {done.length > 0 ? (
        <>
          <SectionLabel>Completed</SectionLabel>
          {done.map(renderGoal)}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bigNumber: { color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 2 },
  unit: { color: 'rgba(255,255,255,0.75)', fontSize: 15, fontWeight: '600' },
  heroLabel: { ...type.label, color: 'rgba(255,255,255,0.8)' },
  heroSmall: { ...type.small, color: 'rgba(255,255,255,0.88)' },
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
  tip: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.gold, 0.35),
    backgroundColor: soft(colors.gold, 0.07),
  },
  habit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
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
  milestone: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 2 },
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
