import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChallengeIcon } from '../../components/ChallengeBits';
import { BackHeader, Button, Card, Chip, Screen } from '../../components/ui';
import { canSplit, FIRST_SHOWN, isDaily, isUnsafe, LENGTH_NAME, LENGTHS, OWN_XP, PRESETS, UNITS, type Days, type Unit } from '../../lib/challenges';
import { winFeel } from '../../lib/feel';
import { tidyName } from '../../lib/group';
import { checkMessage } from '../../lib/moderation';
import { helpFor } from '../../lib/safety';
import { errorText, useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

const OWN = 'own';

/** Pick a challenge, who it's for and how long it runs. */
export default function NewChallenge() {
  const params = useLocalSearchParams<{ preset?: string; title?: string; unit?: string; target?: string; days?: string }>();
  const { group, user, startChallenge } = useStore();
  const again = PRESETS.find((p) => p.key === params.preset);
  const [pick, setPick] = useState<string>(again?.key ?? (params.title ? OWN : PRESETS[0].key));
  const [more, setMore] = useState(!!again && PRESETS.indexOf(again) >= FIRST_SHOWN);
  const [title, setTitle] = useState(params.title ?? '');
  const [unit, setUnit] = useState<Unit>(UNITS.find((u) => u === params.unit) ?? 'reps');
  const [target, setTarget] = useState(params.target ?? '');
  const [people, setPeople] = useState<string[]>([]);
  const [days, setDays] = useState<Days>(LENGTHS.find((d) => String(d) === params.days) ?? 7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [help, setHelp] = useState<string | null>(null);
  if (!group || !user) return null;

  const preset = PRESETS.find((p) => p.key === pick);
  const number = Number(target.replace(',', '.'));
  const min = preset?.minDays ?? (isDaily(unit) ? (LENGTHS.find((d) => d >= number) ?? 7) : 1);
  const length = days < min ? min : days;
  const others = group.members.filter((m) => m.id !== user.id);
  const clean = tidyName(title);
  const ready = !!preset || (clean.length >= 3 && number > 0);

  function choose(key: string) {
    setPick(key);
    setError('');
  }

  async function send() {
    setError('');
    if (!preset) {
      const careful = helpFor(clean);
      setHelp(careful);
      if (careful) return;
      const ok = checkMessage(clean);
      if (!ok.ok) return setError(ok.reason);
      if (isUnsafe(clean)) return setError('Not that one. Nothing about skipping food or sleep, losing weight, drinking, or getting hurt.');
      if (!canSplit(unit) && number !== Math.trunc(number)) return setError('Use a whole number.');
    }
    setBusy(true);
    try {
      const who = people.length ? people : null;
      const id = await startChallenge(preset ? { preset: preset.key, days: length, people: who } : { title: clean, unit, target: number, days: length, people: who });
      winFeel();
      router.replace(`/challenge/${id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen
        dock={
          <View style={{ gap: space.sm }}>
            {error ? <Text style={[type.small, { color: colors.danger, textAlign: 'center' }]}>{error}</Text> : null}
            <Button label={busy ? 'Sending…' : 'Send it'} disabled={!ready || busy} onPress={send} />
          </View>
        }
      >
        <BackHeader title="New challenge" />
        <View style={{ gap: space.sm }}>
          {(more ? PRESETS : PRESETS.slice(0, FIRST_SHOWN)).map((p) => (
            <Pressable key={p.key} onPress={() => choose(p.key)} style={[styles.option, pick === p.key && styles.optionOn]} accessibilityRole="button" aria-selected={pick === p.key} accessibilityLabel={`${p.title}, ${p.xp} XP`}>
              <ChallengeIcon name={p.icon} />
              <Text style={[type.heading, { flex: 1 }]}>{p.title}</Text>
              <Text style={[type.small, pick === p.key && { color: colors.text }]}>+{p.xp} XP</Text>
            </Pressable>
          ))}
          {more ? null : (
            <Pressable onPress={() => setMore(true)} style={styles.option} accessibilityRole="button">
              <Ionicons name="chevron-down" size={20} color={colors.text} />
              <Text style={[type.heading, { flex: 1 }]}>{PRESETS.length - FIRST_SHOWN} more</Text>
            </Pressable>
          )}
          <Pressable onPress={() => choose(OWN)} style={[styles.option, { borderStyle: 'dashed' }, pick === OWN && styles.optionOn]} accessibilityRole="button" aria-selected={pick === OWN} accessibilityLabel="Make your own">
            <Ionicons name="add" size={20} color={colors.text} />
            <Text style={[type.heading, { flex: 1 }]}>Make your own</Text>
            <Text style={[type.small, pick === OWN && { color: colors.text }]}>+{OWN_XP} XP</Text>
          </Pressable>
        </View>

        {pick === OWN ? (
          <Card style={{ gap: space.md }}>
            <TextInput
              value={title}
              onChangeText={(t) => {
                setTitle(t);
                setError('');
              }}
              placeholder="What is it? Like “50 free throws”"
              placeholderTextColor={colors.textFaint}
              maxLength={40}
              style={styles.input}
              accessibilityLabel="Name of the challenge"
            />
            <TextInput
              value={target}
              onChangeText={(t) => {
                setTarget(t.replace(/[^0-9.,]/g, ''));
                setError('');
              }}
              placeholder="How many?"
              placeholderTextColor={colors.textFaint}
              inputMode="decimal"
              maxLength={7}
              style={styles.input}
              accessibilityLabel="How many"
            />
            <View style={styles.chips}>
              {UNITS.map((u) => (
                <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(u)} />
              ))}
            </View>
            <Text style={type.small}>Your own ones always pay {OWN_XP} XP, so nobody can make an easy one worth more.</Text>
          </Card>
        ) : null}
        {help ? (
          <Card style={{ borderColor: colors.primary }}>
            <Text style={type.body}>{help}</Text>
          </Card>
        ) : null}

        <View style={{ gap: 9 }}>
          <Text style={type.label}>Who</Text>
          <View style={styles.chips}>
            <Chip label="Everyone" selected={!people.length} onPress={() => setPeople([])} />
            {others.map((m) => (
              <Chip key={m.id} label={m.username} selected={people.includes(m.id)} onPress={() => setPeople((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]))} />
            ))}
          </View>
        </View>

        <View style={{ gap: 9 }}>
          <Text style={type.label}>How long</Text>
          <View style={styles.chips}>
            {LENGTHS.map((d) => (
              <Chip key={d} label={LENGTH_NAME[d]} selected={length === d} disabled={d < min} onPress={() => setDays(d)} />
            ))}
          </View>
          {min > 1 ? <Text style={type.small}>This one needs {min === 7 ? 'the whole week' : 'at least 3 days'}.</Text> : null}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.surfaceRaised },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 16,
  },
});
