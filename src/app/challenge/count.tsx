import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ghost } from '../../components/Ghost';
import { askForMotion, CAN_COUNT_WITH_CAMERA, RepCamera } from '../../components/RepCamera';
import { BackHeader, Button, Card, Screen } from '../../components/ui';
import { mine } from '../../lib/challenges';
import { tapFeel } from '../../lib/feel';
import { cheer, pushupCounter, tapCounter, type Count } from '../../lib/pushups';
import { errorText, useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

type Mode = 'camera' | 'taps';

/** Out loud, because you can't read with your face at the floor. Website only. */
function say(text: string) {
  if (Platform.OS !== 'web' || !globalThis.speechSynthesis) return;
  globalThis.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.15;
  globalThis.speechSynthesis.speak(u);
}

/** Counts your push-ups for a challenge, with the camera or nose taps. */
export default function CountPushups() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { group, user } = useStore();
  const [mode, setMode] = useState<Mode | null>(null);
  const c = group?.live.find((x) => x.id === id);
  // Fixed when you start, so a friend's news can't change it mid push-up.
  const [left, setLeft] = useState(0);
  if (!c || !user) {
    return (
      <Screen>
        <BackHeader title="It’s gone" />
      </Screen>
    );
  }
  const need = Math.max(1, c.target - (mine(c, user.id)?.total ?? 0));

  async function start(m: Mode) {
    // Phones only allow sound and motion after a tap.
    say('Phone on the floor. Get over it.');
    if (m === 'camera') await askForMotion();
    setLeft(need);
    setMode(m);
  }

  if (mode) return <Counting key={mode} id={c.id} mode={mode} left={left} onTaps={() => setMode('taps')} />;
  return (
    <Screen>
      <BackHeader eyebrow={c.title} title="Count my push-ups" />
      <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
        <Ghost size={96} />
      </View>
      <Card>
        <Text style={type.body}>
          Put your phone flat on the floor, under your face.{' '}
          {CAN_COUNT_WITH_CAMERA ? 'It sees you go down and come back up. No full rep, no count.' : 'Touch the screen with your nose on every rep. No touch, no count.'}
        </Text>
      </Card>
      <Button label="Start" icon="barbell" onPress={() => start(CAN_COUNT_WITH_CAMERA ? 'camera' : 'taps')} />
      <Text style={type.small}>
        {CAN_COUNT_WITH_CAMERA ? 'The camera only looks for a face so it can count. Nothing is recorded, saved or sent anywhere. ' : ''}
        On your knees counts too. Stop if something hurts.
      </Text>
    </Screen>
  );
}

function Counting({ id, mode, left, onTaps }: { id: string; mode: Mode; left: number; onTaps: () => void }) {
  const { addLog } = useStore();
  const [count, setCount] = useState<Count>({ phase: 'ready', reps: 0, hint: mode === 'camera' ? 'Starting the camera…' : 'Tap the ghost with your nose on every rep.' });
  const [ready, setReady] = useState(mode === 'taps');
  const [failed, setFailed] = useState<string | null>(null);
  const [loud, setLoud] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const counters = useRef<{ camera: ReturnType<typeof pushupCounter>; tap: ReturnType<typeof tapCounter> } | null>(null);
  const shown = useRef({ reps: 0, hint: '' });

  function got(c: Count) {
    const before = shown.current;
    if (c.reps === before.reps && c.hint === before.hint) return;
    if (c.reps > before.reps) {
      tapFeel();
      if (loud) say(cheer(c.reps, left));
    } else if (loud && /^(Go|Lower|Put|Slower)/.test(c.hint) && c.hint !== before.hint) say(c.hint);
    shown.current = { reps: c.reps, hint: c.hint };
    setCount(c);
  }
  const made = () => (counters.current ??= { camera: pushupCounter(), tap: tapCounter() });
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/challenge/${id}`));

  async function done() {
    if (!count.reps) return back();
    setSaving(true);
    setError('');
    try {
      await addLog(id, count.reps, mode === 'camera');
      back();
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  }

  const size = 260;
  const r = (size - 14) / 2;
  const around = 2 * Math.PI * r;
  const face = (
    <View style={{ width: size, height: size }}>
      <View style={[styles.lens, { borderRadius: size / 2 }]}>
        {mode === 'camera' && !failed ? <RepCamera onReady={() => setReady(true)} onFail={setFailed} onLook={(l) => got(made().camera.feed(l))} /> : <Ghost size={110} />}
      </View>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceRaised} strokeWidth={12} fill="none" />
        {count.reps ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.primary}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={`${around * Math.min(1, count.reps / left)} ${around}`}
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
    </View>
  );

  return (
    <Screen
      dock={
        <View style={{ gap: space.sm }}>
          {error ? <Text style={[type.small, { color: colors.danger, textAlign: 'center' }]}>{error}</Text> : null}
          <Button label={saving ? 'Adding…' : count.reps ? `Done. Add my ${count.reps}` : 'Stop'} disabled={saving} variant={count.reps ? 'primary' : 'ghost'} onPress={done} />
        </View>
      }
    >
      {Platform.OS === 'web' ? (
        <Pressable onPress={() => setLoud(!loud)} hitSlop={12} style={{ alignSelf: 'flex-end' }} accessibilityRole="button" accessibilityLabel={loud ? 'Turn the voice off' : 'Turn the voice on'}>
          <Ionicons name={loud ? 'volume-high' : 'volume-mute'} size={26} color={colors.textMuted} />
        </Pressable>
      ) : null}
      <View style={styles.middle}>
        <Text style={styles.reps} accessibilityLabel={`${count.reps} push-ups`}>
          {count.reps}
        </Text>
        {mode === 'taps' ? (
          // onPress has to be there: without it, the website skips onPressIn on very quick taps.
          <Pressable onPressIn={() => got(made().tap(Date.now()))} onPress={() => {}} accessibilityRole="button" accessibilityLabel="Touch with your nose">
            {face}
          </Pressable>
        ) : (
          face
        )}
        <Text style={[type.title, { textAlign: 'center', minHeight: 56 }]}>{failed ?? count.hint}</Text>
        {!ready && !failed ? <ActivityIndicator color={colors.primary} /> : null}
      </View>
      {mode === 'camera' && !count.reps ? <Button label="Count nose taps instead" variant="ghost" icon="finger-print" onPress={onTaps} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', gap: space.lg },
  reps: { color: colors.text, fontSize: 84, fontWeight: '900', lineHeight: 90 },
  lens: { ...StyleSheet.absoluteFill, margin: 12, overflow: 'hidden', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
