import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BodyMap } from '../components/BodyMap';
import { Dropdown } from '../components/Dropdown';
import { RankIcon } from '../components/RankIcon';
import { BackHeader, Button, Chip, ProgressBar, Screen } from '../components/ui';
import { dayKey } from '../lib/dates';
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
import { confirmAsk } from '../lib/confirm';
import { takeProofPhoto } from '../lib/photos';
import { partIsNew } from '../lib/checkIn';
import { asSplit, DAY_NAMES, isTraining, makeDay, sameWeek, suggestedWeek, toItem, weekIsEmpty } from '../lib/plan/custom';
import { liftingDays, PHANTOM_SPLIT } from '../lib/plan/splits';
import { injuriesIn } from '../lib/plan/workout';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import type { WorkoutDay } from '../lib/types';

type SectionId = 'today' | 'muscles' | 'week' | 'ideas';
// Which drop-downs are open, kept while the app is open.
let remembered: SectionId[] = ['today'];
const remember = (ids: SectionId[]) => {
  remembered = ids;
};

/** Gym: today's workout, the week you made yourself, suggestions, and muscle ranks. */
export default function GymScreen() {
  const { plan, workouts, logWorkout, switchRoutine, saveWorkoutDays, checkIn } = useStore();
  const [open, setOpen] = useState<SectionId[]>(remembered);
  const toggle = (id: SectionId) => {
    const next = open.includes(id) ? open.filter((x) => x !== id) : [...open, id];
    remember(next);
    setOpen(next);
  };
  const isOpen = (id: SectionId) => open.includes(id);
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState<Muscle | null>(null);
  const [openDay, setOpenDay] = useState(todayName());
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  // The live database still asks for a photo until the no-photo SQL file is run.
  const [stillNeedsPhoto, setStillNeedsPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [idea, setIdea] = useState<'built' | 'phantom'>('built');
  const [ideaDay, setIdeaDay] = useState('');
  const [ideaMsg, setIdeaMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [switching, setSwitching] = useState(false);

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
    let photo: string | undefined;
    if (stillNeedsPhoto) {
      const taken = await takeProofPhoto();
      if (!taken) return;
      if ('error' in taken) {
        setMessage({ text: taken.error, bad: true });
        return;
      }
      photo = taken.uri;
    }
    setBusy(true);
    try {
      const result = await logWorkout({ focus: chosen.focus, primary: chosenMuscles.primary, secondary: chosenMuscles.secondary }, photo);
      if (result === 'needs-photo') {
        setStillNeedsPhoto(true);
        setMessage({ text: 'One-tap finish isn’t switched on yet, so this one still needs a photo. Tap Finish workout again to take it.', bad: true });
        return;
      }
      setMessage(
        result === 'done'
          ? { text: `Workout logged. +35 XP, and your ${chosenMuscles.primary.map((m) => MUSCLE_NAMES[m].toLowerCase()).join(', ')} got stronger.` }
          : { text: 'You already logged a workout today. Come back tomorrow.', bad: true }
      );
      setPickedDay(null);
    } catch (e) {
      setMessage({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }

  // ── Suggestions: the week built from their check-in, and the Phantom split ──
  const empty = weekIsEmpty(plan.workout);
  const built = suggestedWeek(checkIn);
  const todayIdea = built.find((d) => d.day === todayName() && isTraining(d));
  const ideaDays = idea === 'phantom' ? PHANTOM_SPLIT.days : built;
  const onIdea = idea === 'phantom' ? plan.routine?.id === PHANTOM_SPLIT.id : sameWeek(plan.workout, built);
  const previous = plan.routine && !weekIsEmpty(plan.routine.previous.workout) ? plan.routine.previous.workout : null;
  const hurts = checkIn ? injuriesIn(checkIn) : [];
  const hurtsNote =
    idea === 'phantom' && hurts.length
      ? `You told us about your ${hurts.join(' and ')}. This split isn’t built around ${hurts.length > 1 ? 'them' : 'that'} (it has box jumps, sprints, running and heavy presses), so skip anything that hurts.`
      : '';

  async function saved(work: () => Promise<void>, text: string) {
    setIdeaMsg(null);
    setSwitching(true);
    try {
      await work();
      setIdeaMsg({ text });
      setPickedDay(null);
      setOpenDay(todayName());
      if (!open.includes('week')) toggle('week');
    } catch (e) {
      setIdeaMsg({ text: errorText(e), bad: true });
    } finally {
      setSwitching(false);
    }
  }

  function takeIdea() {
    const go = () => saved(() => switchRoutine(idea === 'phantom' ? PHANTOM_SPLIT : asSplit(built)), 'It’s your week now. Change any day you like.');
    if (empty) {
      go();
      return;
    }
    confirmAsk(
      'Use this week?',
      `It replaces the workouts in your week. Your muscle ranks stay, and your old week is saved so you can switch back.${hurtsNote ? `\n\n${hurtsNote}` : ''}`,
      'Use it',
      go
    );
  }

  function goBack() {
    confirmAsk('Switch back to your old week?', 'Any changes you made since you switched are dropped.', 'Switch back', () =>
      saved(() => switchRoutine(null), 'Your old week is back.')
    );
  }

  async function takeToday() {
    if (!plan || !todayIdea) return;
    setMessage(null);
    setBusy(true);
    try {
      await saveWorkoutDays(plan.workout.map((d) => (d.day === todayIdea.day ? makeDay(d.day, todayIdea.focus, todayIdea.exercises.map(toItem), todayIdea) : d)));
    } catch (e) {
      setMessage({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }

  const make = (day: string) => router.push({ pathname: '/workout', params: { day } });

  const sel = selected ? muscleRank(points[selected]) : null;
  const ranked = [...MUSCLES].sort((a, b) => points[b] - points[a]);
  const top = ranked[0] && points[ranked[0]] ? ranked[0] : null;

  return (
    <Screen>
      <BackHeader eyebrow="My plan" title="Gym" />

      {/* ── Today ── */}
      <Dropdown
        title="Today"
        icon="barbell"
        color={colors.gym}
        summary={todayDone ? `${todayDone.focus}: done ✓` : chosen ? chosen.focus : empty ? 'No workout yet' : `${planned?.focus ?? 'Rest'} day`}
        open={isOpen('today')}
        onToggle={() => toggle('today')}
      >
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
              <Button label="Finish workout · +35 XP" icon="checkmark-circle-outline" onPress={finish} />
            )}
            <Button label="Edit workout" variant="ghost" icon="create-outline" onPress={() => make(chosen.day)} />
          </>
        ) : (
          <>
            {empty ? (
              <View>
                <Text style={type.title}>What are you training today?</Text>
                <Text style={type.small}>Make your own workout, or start from the suggestion.</Text>
              </View>
            ) : (
              <View style={styles.row}>
                <Ionicons name="bed-outline" size={22} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={type.heading}>{planned?.focus ?? 'Rest'} today</Text>
                  <Text style={type.small}>Recovery is when muscle is built. Trained anyway? Pick the workout you did below, or make one.</Text>
                </View>
              </View>
            )}
            <Button label="Make my own workout" variant={empty ? 'primary' : 'ghost'} icon="add" onPress={() => make(todayName())} />
            {todayIdea ? (
              <View style={styles.idea}>
                <Text style={type.label}>Suggested for today</Text>
                <Text style={type.heading}>{todayIdea.focus}</Text>
                <Text style={type.small}>{todayIdea.exercises.map((l) => l.split(' · ')[0]).join(', ')}</Text>
                {busy ? <ActivityIndicator color={colors.primary} /> : <Button label="Use it today" variant="ghost" icon="sparkles-outline" onPress={takeToday} />}
              </View>
            ) : null}
          </>
        )}
        {!todayDone && trainingDays.some((d) => d.day !== chosen?.day || pickedDay) ? (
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
      </Dropdown>

      {/* ── Week ── */}
      <Dropdown
        title="Your week"
        icon="calendar"
        color={colors.accent}
        summary={empty ? 'Nothing planned yet' : `${plan.routine?.id === PHANTOM_SPLIT.id ? 'Phantom split · ' : ''}${trainingDays.length} training day${trainingDays.length === 1 ? '' : 's'}`}
        open={isOpen('week')}
        onToggle={() => toggle('week')}
        flush
      >
        <DayRows days={plan.workout} openDay={openDay} onOpen={setOpenDay} onEdit={make} showToday />
      </Dropdown>

      {/* ── Suggestions ── */}
      <Dropdown
        title="Suggested workouts"
        icon="sparkles"
        color={colors.gym}
        summary="Not sure what to do? Start from one of these"
        open={isOpen('ideas')}
        onToggle={() => toggle('ideas')}
        flush
      >
        <View style={styles.ideaText}>
          <View style={styles.chips}>
            <Chip label="Built for you" selected={idea === 'built'} onPress={() => setIdea('built')} />
            <Chip label={PHANTOM_SPLIT.name} selected={idea === 'phantom'} onPress={() => setIdea('phantom')} />
          </View>
          <Text style={type.body}>{idea === 'phantom' ? PHANTOM_SPLIT.tagline : 'A week that fits your check-in: your goal, your gear and how many days you train.'}</Text>
          {idea === 'phantom' ? (
            <Text style={type.small}>
              {liftingDays(PHANTOM_SPLIT)} lifting days, 2 cardio, Sunday off. {PHANTOM_SPLIT.needs}
            </Text>
          ) : null}
          {hurtsNote ? <Text style={[type.small, { color: colors.gold }]}>{hurtsNote}</Text> : null}
          {idea === 'built' && partIsNew(checkIn, 'gym') ? (
            <Pressable
              onPress={() => router.push({ pathname: '/check-in', params: { part: 'gym' } })}
              style={styles.row}
              accessibilityRole="button"
              accessibilityLabel="Add your workout length and cardio"
            >
              <Text style={[type.small, { flex: 1, color: colors.accent, fontWeight: '700' }]}>Make it fit better: how long can you train, and what cardio do you like?</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.accent} />
            </Pressable>
          ) : null}
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
          <DayRows days={ideaDays} openDay={ideaDay} onOpen={setIdeaDay} />
        </View>
        <View style={[styles.ideaText, { borderTopWidth: 1, borderTopColor: colors.border }]}>
          {onIdea ? <Text style={[type.small, { textAlign: 'center' }]}>This is your week ✓</Text> : <Button label="Use this week" icon="checkmark" onPress={takeIdea} disabled={switching} />}
          {previous ? <Button label="Switch back to my old week" variant="ghost" icon="arrow-undo" onPress={goBack} disabled={switching} /> : null}
          {ideaMsg ? <Text style={[type.small, { color: ideaMsg.bad ? colors.danger : colors.success }]}>{ideaMsg.text}</Text> : null}
        </View>
      </Dropdown>

      {/* ── Muscle ranks ── */}
      <Dropdown
        title="Muscle ranks"
        icon="body"
        color={colors.looks}
        summary={top ? `Top: ${MUSCLE_NAMES[top]} · ${muscleRank(points[top]).rank?.name ?? 'Unranked'}` : 'Log a workout to start ranking up'}
        open={isOpen('muscles')}
        onToggle={() => toggle('muscles')}
      >
      <View style={{ gap: space.lg, alignItems: 'stretch' }}>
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
      </View>

        <View style={{ marginHorizontal: -space.lg, borderTopWidth: 1, borderTopColor: colors.border }}>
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
        </View>
        <Text style={[type.small, { color: colors.textFaint }]}>
          Each logged workout gives its main muscles +{PRIMARY_POINTS} and helper muscles +{SECONDARY_POINTS}. One workout a day counts.
        </Text>
      </Dropdown>

      <Text style={[type.small, { color: colors.textFaint }]}>
        General fitness information, not medical advice. Stop if something hurts. If you have an injury or a health condition, talk to a doctor first.
      </Text>
    </Screen>
  );
}

/** The days of a week; tap one to see its warm-up and exercises. */
function DayRows({
  days,
  openDay,
  onOpen,
  onEdit,
  showToday,
}: {
  days: WorkoutDay[];
  openDay: string;
  onOpen: (day: string) => void;
  onEdit?: (day: string) => void;
  showToday?: boolean;
}) {
  return (
    <>
      {days.map((d, i) => {
        const open = openDay === d.day;
        const isToday = showToday && d.day === todayName();
        return (
          <View key={d.day} style={i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }}>
            <Pressable onPress={() => onOpen(open ? '' : d.day)} style={[styles.row, styles.dayRow]} accessibilityRole="button" accessibilityState={{ expanded: open }}>
              <Text style={[styles.dayName, isToday && { color: colors.accent }]}>{d.day}</Text>
              <Text style={[type.heading, { flex: 1, color: isTraining(d) ? colors.text : colors.textMuted }]}>{d.focus}</Text>
              {isToday ? <Text style={styles.todayTag}>TODAY</Text> : null}
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textFaint} />
            </Pressable>
            {open ? (
              <View style={styles.dayBody}>
                {d.warmup ? (
                  <Text style={type.small}>
                    <Text style={{ color: colors.accent, fontWeight: '700' }}>Warm-up </Text>
                    {d.warmup}
                  </Text>
                ) : null}
                <ExerciseList day={d} />
                {onEdit ? (
                  <Button
                    label={d.exercises.length ? `Edit ${DAY_NAMES[d.day]}` : `Add a ${DAY_NAMES[d.day]} workout`}
                    variant="ghost"
                    icon={d.exercises.length ? 'create-outline' : 'add'}
                    onPress={() => onEdit(d.day)}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </>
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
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
  dayBody: { gap: 12, paddingHorizontal: space.lg, paddingBottom: space.lg },
  ideaText: { padding: space.lg, gap: space.md },
  idea: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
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
