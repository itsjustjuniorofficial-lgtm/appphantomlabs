import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BackHeader, Button, Card, SectionLabel, Screen } from '../components/ui';
import { confirmAsk } from '../lib/confirm';
import { dayKey } from '../lib/dates';
import { bigWinFeel, winFeel } from '../lib/feel';
import { formatLift, isNewPr, summarize, useLifts } from '../lib/lifts';
import { liftsInRoutine } from '../lib/plan/workout';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';

const shortDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** One lift: your starting weight, your PR, and every entry. */
export default function LiftScreen() {
  const { lift: param } = useLocalSearchParams<{ lift?: string }>();
  const { user, plan } = useStore();
  const lifts = useLifts(user?.id);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  // Only lifts in your routine have a page.
  const lift = plan ? liftsInRoutine(plan.workout).find((l) => l.toLowerCase() === String(param ?? '').toLowerCase()) : undefined;
  if (!lift) {
    return (
      <Screen>
        <BackHeader eyebrow="Lift tracker" title="Not in your routine" />
        <Text style={type.body}>This lift isn’t in your workout routine anymore.</Text>
        <Button label="Back to Gym" onPress={() => router.navigate('/gym')} />
      </Screen>
    );
  }

  const s = summarize(lifts.records, lift);
  const first = !s.start;

  async function save() {
    setMessage(null);
    const w = Number(weight.replace(',', '.'));
    const r = Math.round(Number(reps));
    if (!Number.isFinite(w) || w <= 0 || w > 2000) {
      setMessage({ text: 'Enter the weight in pounds, like 95.', bad: true });
      return;
    }
    if (!Number.isFinite(r) || r < 1 || r > 100) {
      setMessage({ text: 'Enter how many reps you did, like 8.', bad: true });
      return;
    }
    const weightLb = Math.round(w * 2) / 2;
    const pr = isNewPr(s, weightLb, r);
    setBusy(true);
    try {
      await lifts.add({ lift: lift!, weight: weightLb, reps: r, day: dayKey() });
      setWeight('');
      setReps('');
      if (first) {
        winFeel();
        setMessage({ text: 'Starting weight saved. Now go beat it.' });
      } else if (pr) {
        bigWinFeel();
        setMessage({ text: `New PR! ${formatLift({ weight: weightLb, reps: r })}.` });
      } else {
        setMessage({ text: 'Saved. Keep stacking sessions and the PR will come.' });
      }
    } catch (e) {
      setMessage({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackHeader eyebrow="Lift tracker" title={lift} />

      <View style={styles.stats}>
        <Card style={styles.stat}>
          <Text style={type.label}>Started at</Text>
          <Text style={styles.big}>{s.start ? formatLift(s.start) : '—'}</Text>
          {s.start ? <Text style={type.small}>{shortDate(s.start.day)}</Text> : null}
        </Card>
        <Card style={[styles.stat, s.pr && s.pr !== s.start && { borderColor: colors.gold }]}>
          <Text style={type.label}>Your PR</Text>
          <Text style={[styles.big, s.pr && s.pr !== s.start && { color: colors.gold }]}>{s.pr ? formatLift(s.pr) : '—'}</Text>
          {s.gained > 0 ? <Text style={[type.small, { color: colors.success }]}>+{s.gained} lb since you started</Text> : null}
        </Card>
      </View>

      <Card style={{ gap: space.md }}>
        <Text style={type.heading}>{first ? 'What are you starting at?' : 'Log a lift'}</Text>
        <Text style={type.small}>
          {first ? 'Your working weight today: the weight and reps of your best set.' : 'Your best set today. Heavier than your PR (or same weight, more reps) is a new PR.'}
        </Text>
        <View style={styles.inputs}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={type.small}>Weight (lb)</Text>
            <TextInput
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder="95"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              maxLength={6}
              accessibilityLabel="Weight in pounds"
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={type.small}>Reps</Text>
            <TextInput
              value={reps}
              onChangeText={setReps}
              keyboardType="number-pad"
              placeholder="8"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              maxLength={3}
              accessibilityLabel="Reps"
              onSubmitEditing={save}
            />
          </View>
        </View>
        {busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Button label={first ? 'Save starting weight' : 'Save'} icon="barbell-outline" onPress={save} disabled={!weight.trim() || !reps.trim()} />
        )}
        {message ? <Text style={[type.small, { color: message.bad ? colors.danger : colors.success }]}>{message.text}</Text> : null}
        {lifts.error ? <Text style={[type.small, { color: colors.danger }]}>{lifts.error}</Text> : null}
      </Card>

      {s.entries.length ? (
        <>
          <SectionLabel>History</SectionLabel>
          <Card style={{ padding: 0 }}>
            {[...s.entries].reverse().map((r, i) => (
              <View key={r.id} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                <Text style={[type.small, { width: 64 }]}>{shortDate(r.day)}</Text>
                <Text style={[type.body, { flex: 1 }]}>{formatLift(r)}</Text>
                {r === s.pr && s.entries.length > 1 ? <Text style={styles.tag}>PR</Text> : r === s.start ? <Text style={[styles.tag, styles.startTag]}>START</Text> : null}
                <Pressable
                  onPress={() => confirmAsk('Delete this entry?', formatLift(r), 'Delete', () => lifts.remove(r.id).catch((e) => setMessage({ text: errorText(e), bad: true })))}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${formatLift(r)} on ${shortDate(r.day)}`}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textFaint} />
                </Pressable>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <Text style={[type.small, { color: colors.textFaint }]}>
        Going for a PR? Use a spotter or safety bars, warm up first, and stop the set if your form breaks. Never max out alone.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, gap: 4 },
  big: { color: colors.text, fontSize: 20, fontWeight: '800' },
  inputs: { flexDirection: 'row', gap: space.md },
  input: {
    minHeight: 46,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12 },
  tag: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    borderWidth: 1,
    borderColor: colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  startTag: { color: colors.accent, borderColor: colors.primary },
});
