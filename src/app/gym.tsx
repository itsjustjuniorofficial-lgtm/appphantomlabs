import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BodyMap } from '../components/BodyMap';
import { RankIcon } from '../components/RankIcon';
import { BackHeader, Button, Card, Chip, ProgressBar, Screen, SectionLabel } from '../components/ui';
import { dayKey } from '../lib/dates';
import { formatLift, summarize, useLifts } from '../lib/lifts';
import {
  MUSCLE_NAMES,
  MUSCLES,
  muscleRank,
  musclePoints,
  musclesForDay,
  PRIMARY_POINTS,
  SECONDARY_POINTS,
  todayName,
  type Muscle,
} from '../lib/muscles';
import { takeProofPhoto } from '../lib/photos';
import { liftsInRoutine } from '../lib/plan/workout';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import type { WorkoutDay } from '../lib/types';

const isTraining = (d: WorkoutDay) => !!d.warmup;

/** Gym: muscle ranks on a body map, today's workout, and the weekly routine. */
export default function GymScreen() {
  const { plan, workouts, logWorkout, user } = useStore();
  const lifts = useLifts(user?.id);
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState<Muscle | null>(null);
  const [openDay, setOpenDay] = useState(todayName());
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  if (!plan) return null;
  const points = musclePoints(workouts);
  const todayDone = workouts.find((w) => w.day === dayKey());
  const planned = plan.workout.find((d) => d.day === todayName());
  const trainingDays = plan.workout.filter(isTraining);
  const chosen =
    plan.workout.find((d) => d.day === pickedDay) ?? (planned && isTraining(planned) ? planned : undefined);
  const chosenMuscles = chosen ? musclesForDay(chosen) : { primary: [], secondary: [] };
  const figureWidth = Math.min(160, (Math.min(width, 560) - space.xl * 2 - space.lg * 2 - 8) / 2);

  async function finish() {
    if (!chosen) return;
    setMessage(null);
    const photo = await takeProofPhoto();
    if (!photo) return;
    if ('error' in photo) {
      setMessage({ text: photo.error, bad: true });
      return;
    }
    setBusy(true);
    try {
      const result = await logWorkout(
        { focus: chosen.focus, primary: chosenMuscles.primary, secondary: chosenMuscles.secondary },
        photo.uri
      );
      setMessage(
        result === 'done'
          ? { text: `Workout logged. +35 XP, and your ${chosenMuscles.primary.map((m) => MUSCLE_NAMES[m].toLowerCase()).join(', ')} got stronger.` }
          : result === 'already'
            ? { text: 'You already logged a workout today. Come back tomorrow.', bad: true }
            : { text: 'That photo didn’t upload. Try again.', bad: true }
      );
      setPickedDay(null);
    } catch (e) {
      setMessage({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }

  const sel = selected ? muscleRank(points[selected]) : null;
  const routineLifts = liftsInRoutine(plan.workout);
  const ranked = [...MUSCLES].sort((a, b) => points[b] - points[a]);

  return (
    <Screen>
      <BackHeader
        eyebrow="My plan"
        title="Gym"
        right={
          <Pressable onPress={() => router.push('/edit-routine')} style={styles.edit} hitSlop={8} accessibilityRole="button" accessibilityLabel="Edit your workout routine">
            <Ionicons name="create-outline" size={16} color={colors.accent} />
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        }
      />

      {/* ── Body map ── */}
      <Card style={{ gap: space.lg, alignItems: 'stretch' }}>
        <BodyMap points={points} selected={selected} today={todayDone ? [] : chosenMuscles.primary} onSelect={setSelected} width={figureWidth} />
        {selected && sel ? (
          <View style={styles.detail}>
            {sel.rank ? <RankIcon rank={sel.rank} size={36} /> : <RankIcon rank={sel.next!} size={36} locked />}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={type.heading}>
                {MUSCLE_NAMES[selected]} · <Text style={{ color: sel.rank?.color ?? colors.textMuted }}>{sel.rank?.name ?? 'Unranked'}</Text>
              </Text>
              <ProgressBar value={sel.progress} color={sel.rank?.color ?? colors.primary} />
              <Text style={type.small}>
                {!sel.rank
                  ? 'Train it once to reach Iron.'
                  : sel.next
                    ? `${points[selected]} pts · ${sel.toNext} to ${sel.next.name}`
                    : `${points[selected]} pts · max rank`}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={[type.small, { textAlign: 'center' }]}>
            Tap a muscle to see its rank.{!todayDone && chosenMuscles.primary.length ? ' Dashed outlines = today’s workout.' : ''}
          </Text>
        )}
      </Card>

      {/* ── Today ── */}
      <SectionLabel>Today</SectionLabel>
      <Card style={{ gap: space.md }}>
        {todayDone ? (
          <View style={styles.row}>
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>{todayDone.focus}: done</Text>
              <Text style={type.small}>Muscles grow while you rest. See you next session.</Text>
            </View>
          </View>
        ) : chosen ? (
          <>
            <Text style={type.title}>{chosen.focus}</Text>
            <View style={styles.chips}>
              {chosenMuscles.primary.map((m) => (
                <Text key={m} style={[styles.muscleTag, styles.muscleMain]}>
                  {MUSCLE_NAMES[m]} +{PRIMARY_POINTS}
                </Text>
              ))}
              {chosenMuscles.secondary.map((m) => (
                <Text key={m} style={styles.muscleTag}>
                  {MUSCLE_NAMES[m]} +{SECONDARY_POINTS}
                </Text>
              ))}
            </View>
            {chosen.warmup ? (
              <Text style={type.small}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>Warm-up </Text>
                {chosen.warmup}
              </Text>
            ) : null}
            <ExerciseList day={chosen} />
            {busy ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Button label="Finish workout · +35 XP" icon="camera-outline" onPress={finish} />
            )}
            <Text style={[type.small, { color: colors.textFaint, textAlign: 'center' }]}>Snap a photo at the gym (or your workout spot) to log it.</Text>
          </>
        ) : (
          <View style={styles.row}>
            <Ionicons name="bed-outline" size={22} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>{planned?.focus ?? 'Rest'} today</Text>
              <Text style={type.small}>Recovery is when muscle is built. Trained anyway? Pick the workout you did below.</Text>
            </View>
          </View>
        )}
        {!todayDone && trainingDays.length ? (
          <View style={{ gap: space.sm }}>
            <Text style={type.label}>Did a different day’s workout?</Text>
            <View style={styles.chips}>
              {trainingDays.map((d) => (
                <Chip
                  key={d.day}
                  label={`${d.day} · ${d.focus.split(':')[0]}`}
                  selected={chosen?.day === d.day}
                  onPress={() => setPickedDay(d.day)}
                />
              ))}
            </View>
          </View>
        ) : null}
        {message ? <Text style={[type.small, { color: message.bad ? colors.danger : colors.success }]}>{message.text}</Text> : null}
      </Card>

      {/* ── Lift tracker ── */}
      {routineLifts.length ? (
        <>
          <SectionLabel>Lift tracker</SectionLabel>
          <Card style={{ padding: 0 }}>
            {routineLifts.map((l, i) => {
              const s = summarize(lifts.records, l);
              return (
                <Pressable
                  key={l}
                  onPress={() => router.push({ pathname: '/lifts', params: { lift: l } })}
                  style={[styles.rankRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
                  accessibilityRole="button"
                  accessibilityLabel={s.pr ? `${l}: started at ${formatLift(s.start!)}, PR ${formatLift(s.pr)}` : `${l}: add your starting weight`}
                >
                  <Ionicons name="barbell-outline" size={20} color={s.pr ? colors.accent : colors.textFaint} />
                  <View style={{ flex: 1 }}>
                    <Text style={type.body}>{l}</Text>
                    {s.start ? (
                      <Text style={type.small}>
                        Start {formatLift(s.start)}
                        {s.gained > 0 ? <Text style={{ color: colors.success }}> · +{s.gained} lb</Text> : null}
                      </Text>
                    ) : null}
                  </View>
                  {s.pr ? (
                    <Text style={[type.small, { color: colors.gold, fontWeight: '700' }]}>PR {formatLift(s.pr)}</Text>
                  ) : (
                    <Text style={[type.small, { color: colors.accent, fontWeight: '700' }]}>Add start</Text>
                  )}
                  <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                </Pressable>
              );
            })}
          </Card>
          <Text style={[type.small, { color: colors.textFaint }]}>
            {lifts.error ?? 'Just the weighted lifts in your routine. Change your routine and this list follows.'}
          </Text>
        </>
      ) : null}

      {/* ── Muscle ranks ── */}
      <SectionLabel>Muscle ranks</SectionLabel>
      <Card style={{ padding: 0 }}>
        {ranked.map((m, i) => {
          const r = muscleRank(points[m]);
          return (
            <Pressable
              key={m}
              onPress={() => setSelected(m)}
              style={[styles.rankRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
              accessibilityRole="button"
              accessibilityLabel={`${MUSCLE_NAMES[m]}: ${r.rank?.name ?? 'unranked'}, ${points[m]} points`}
            >
              {r.rank ? <RankIcon rank={r.rank} size={24} /> : <RankIcon rank={r.next!} size={24} locked />}
              <Text style={[type.body, { flex: 1 }]}>{MUSCLE_NAMES[m]}</Text>
              <Text style={[type.small, { color: r.rank?.color ?? colors.textFaint, fontWeight: '700' }]}>{r.rank?.name ?? '—'}</Text>
              <Text style={[type.small, { width: 52, textAlign: 'right' }]}>{points[m]} pts</Text>
            </Pressable>
          );
        })}
      </Card>
      <Text style={[type.small, { color: colors.textFaint }]}>
        Each logged workout gives its main muscles +{PRIMARY_POINTS} and helper muscles +{SECONDARY_POINTS}. One workout a day counts.
      </Text>

      {/* ── Week ── */}
      <SectionLabel>Your week</SectionLabel>
      <Card style={{ padding: 0 }}>
        {plan.workout.map((d, i) => {
          const open = openDay === d.day;
          const isToday = d.day === todayName();
          return (
            <Pressable
              key={d.day}
              onPress={() => setOpenDay(open ? '' : d.day)}
              style={[styles.dayRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
            >
              <View style={styles.row}>
                <Text style={[styles.dayName, isToday && { color: colors.accent }]}>{d.day}</Text>
                <Text style={[type.heading, { flex: 1, color: isTraining(d) ? colors.text : colors.textMuted }]}>{d.focus}</Text>
                {isToday ? <Text style={styles.todayTag}>TODAY</Text> : null}
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textFaint} />
              </View>
              {open ? (
                <View style={{ marginTop: space.md, marginLeft: 48, gap: 12 }}>
                  {d.warmup ? (
                    <Text style={type.small}>
                      <Text style={{ color: colors.accent, fontWeight: '700' }}>Warm-up </Text>
                      {d.warmup}
                    </Text>
                  ) : null}
                  <ExerciseList day={d} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </Card>

      {plan.workoutNotes?.length ? (
        <Card style={{ gap: space.sm }}>
          <Text style={type.label}>How to run it</Text>
          {plan.workoutNotes.map((n) => (
            <Bullet key={n} text={n} />
          ))}
        </Card>
      ) : null}

      <Card style={{ gap: space.sm }}>
        <Text style={type.label}>The science</Text>
        <Bullet text="Training each muscle about twice a week builds more muscle than once a week (Schoenfeld et al., Sports Med 2016)." />
        <Bullet text="More weekly sets per muscle means more growth, up to about 10+ hard sets a week (Schoenfeld et al., J Sports Sci 2017)." />
        <Bullet text="About 1.6 g of protein per kg of body weight a day maximizes muscle gain from lifting (Morton et al., Br J Sports Med 2018)." />
        <Bullet text="Doing cardio alongside lifting doesn’t hold back muscle growth or strength for most people (Schumann et al., Sports Med 2022)." />
        <Bullet text="Lifting is safe and healthy for teens with good form and sensible progression (NSCA youth position statement, Faigenbaum et al. 2009)." />
      </Card>
    </Screen>
  );
}

function ExerciseList({ day }: { day: WorkoutDay }) {
  return (
    <View style={{ gap: 12 }}>
      {day.exercises.map((e, n) => {
        const extra = /^(cardio|sauna):\s*/i.exec(e);
        if (extra) {
          const sauna = /^sauna/i.test(e);
          return (
            <View key={e} style={styles.exercise}>
              <Ionicons name={sauna ? 'thermometer-outline' : /swim/i.test(e) ? 'water-outline' : 'heart-outline'} size={18} color={sauna ? colors.gold : colors.gym} style={{ width: 22, marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[type.small, { color: sauna ? colors.gold : colors.gym, fontWeight: '700' }]}>{sauna ? 'Sauna' : 'Cardio'}</Text>
                <Text style={type.body}>{e.slice(extra[0].length).replace(/^./, (c) => c.toUpperCase())}</Text>
              </View>
            </View>
          );
        }
        const [name, ...rest] = e.split(' · ');
        return (
          <View key={e} style={styles.exercise}>
            {isTraining(day) ? <Text style={styles.num}>{n + 1}</Text> : <View style={styles.dot} />}
            <View style={{ flex: 1 }}>
              <Text style={type.body}>{name}</Text>
              {rest.length ? <Text style={type.small}>{rest.join(' · ')}</Text> : null}
            </View>
          </View>
        );
      })}
      {day.minutes ? <Text style={[type.small, { color: colors.textFaint }]}>About {day.minutes} minutes</Text> : null}
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={[styles.dot, { marginTop: 8 }]} />
      <Text style={[type.body, { flex: 1, color: colors.textMuted }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  editText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  muscleTag: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  muscleMain: { color: colors.accent, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 11 },
  dayRow: { paddingHorizontal: space.lg, paddingVertical: 14 },
  dayName: { width: 36, color: colors.textMuted, fontWeight: '700', fontSize: 13 },
  todayTag: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  exercise: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  num: { width: 18, color: colors.accent, fontWeight: '800', fontSize: 13, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 9 },
});
