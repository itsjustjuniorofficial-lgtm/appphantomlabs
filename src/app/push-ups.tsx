import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Dropdown } from '../components/Dropdown';
import { Ghost } from '../components/PathArt';
import { askForMotion, CAN_COUNT_WITH_CAMERA, RepCamera } from '../components/RepCamera';
import { BackHeader, Button, Card, Chip, Screen } from '../components/ui';
import { bigWinFeel, tapFeel } from '../lib/feel';
import { siteBase } from '../lib/invite';
import { cheer, PUSHUP_XP, pushupCounter, REP_CHOICES, tapCounter, type Count } from '../lib/pushups';
import { rankFor } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';

type Mode = 'camera' | 'taps';

/** Out loud, because you can't read with your face at the floor. Website only. */
function say(text: string) {
  if (Platform.OS !== 'web' || !globalThis.speechSynthesis) return;
  globalThis.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.15;
  globalThis.speechSynthesis.speak(u);
}

/** Wake-up push-ups: pick how many, then the Phantom Coach counts them. */
export default function PushUps() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [loud, setLoud] = useState(true);
  if (mode) return <Counting key={mode} mode={mode} loud={loud} setLoud={setLoud} onStop={() => setMode(null)} onTaps={() => setMode('taps')} />;
  return <Setup onStart={setMode} loud={loud} />;
}

function Setup({ onStart, loud }: { onStart: (m: Mode) => void; loud: boolean }) {
  const { wake, setWakeUp, totalXp, ghost } = useStore();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = `${siteBase('/push-ups')}/push-ups`;

  async function start(m: Mode) {
    // Phones only allow sound and motion after a tap.
    if (loud) say('Phone on the floor. Get over it.');
    if (m === 'camera') await askForMotion();
    onStart(m);
  }

  return (
    <Screen>
      <BackHeader eyebrow="Phantom Coach" title="Wake-up push-ups" />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <Ghost size={64} color={rankFor(totalXp).color} outfit={ghost?.outfit} />
        <Text style={[type.body, { flex: 1 }]}>
          Put your phone flat on the floor, under your face. {CAN_COUNT_WITH_CAMERA ? 'I watch you go down and come back up. No full rep, no count.' : 'Touch the screen with your nose on every rep. No touch, no count.'}
        </Text>
      </Card>

      <View style={{ gap: space.sm }}>
        <Text style={type.label}>How many push-ups?</Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {REP_CHOICES.map((n) => (
            <Chip key={n} label={`${n}`} selected={wake.set.reps === n} onPress={() => setWakeUp({ ...wake.set, reps: n })} />
          ))}
        </View>
        <Text style={type.small}>On your knees counts too. Stop if something hurts.</Text>
      </View>

      <Button label={`Start · +${PUSHUP_XP} XP`} icon="barbell" onPress={() => start(CAN_COUNT_WITH_CAMERA ? 'camera' : 'taps')} />
      {CAN_COUNT_WITH_CAMERA ? <Text style={type.small}>The camera only looks for a face so it can count. Nothing is recorded, saved or sent anywhere.</Text> : null}

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>Morning lock</Text>
          <Text style={type.small}>From 4am to noon, Phantom Labs stays locked until your push-ups are done.</Text>
        </View>
        <Switch
          value={wake.set.on}
          onValueChange={(on) => setWakeUp({ ...wake.set, on })}
          trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
          accessibilityLabel="Morning lock"
        />
      </Card>

      {Platform.OS === 'web' ? (
        <Dropdown title="Open it with your alarm" icon="alarm" color={colors.gold} summary="iPhone, with Shortcuts" open={open} onToggle={() => setOpen(!open)}>
          {[
            'Open the Shortcuts app and tap Automation.',
            'Tap + and pick Alarm, then Is Stopped.',
            'Choose Run Immediately, then Next.',
            'Add the action Open URLs and paste the link below.',
            'Tap Done. Tomorrow, stop your alarm and unlock your phone: this page opens.',
          ].map((t, i) => (
            <View key={t} style={{ flexDirection: 'row', gap: space.md }}>
              <Text style={{ color: colors.gold, fontWeight: '800', width: 16 }}>{i + 1}</Text>
              <Text style={[type.body, { flex: 1 }]}>{t}</Text>
            </View>
          ))}
          <Button
            label={copied ? 'Copied ✓' : 'Copy the link'}
            variant="ghost"
            icon="copy-outline"
            onPress={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => {})}
          />
          <Text style={type.small}>It opens in your browser, so log in there once. Apple’s menus can look a little different on your phone.</Text>
        </Dropdown>
      ) : null}
    </Screen>
  );
}

type Paid = { state: 'saving' | 'xp' | 'already' | 'off' } | { state: 'error'; text: string };

function Counting({ mode, loud, setLoud, onStop, onTaps }: { mode: Mode; loud: boolean; setLoud: (v: boolean) => void; onStop: () => void; onTaps: () => void }) {
  const { wake, finishPushups, totalXp, ghost } = useStore();
  const goal = wake.set.reps;
  const [count, setCount] = useState<Count>({ phase: 'ready', reps: 0, hint: mode === 'camera' ? 'Starting the camera…' : 'Tap the ghost with your nose on every rep.' });
  const [ready, setReady] = useState(mode === 'taps');
  const [failed, setFailed] = useState<string | null>(null);
  const [paid, setPaid] = useState<Paid | null>(null);
  const counters = useRef<{ camera: ReturnType<typeof pushupCounter>; tap: ReturnType<typeof tapCounter> } | null>(null);
  const shown = useRef({ reps: 0, hint: '' });

  function got(c: Count) {
    const before = shown.current;
    if (before.reps >= goal) return;
    if (c.reps === before.reps && c.hint === before.hint) return;
    if (c.reps > before.reps) {
      tapFeel();
      if (loud) say(cheer(c.reps, goal));
    } else if (loud && /^(Go|Lower|Put|Slower)/.test(c.hint) && c.hint !== before.hint) say(c.hint);
    shown.current = { reps: c.reps, hint: c.hint };
    setCount(c);
    if (c.reps >= goal) finish(c.reps);
  }

  async function finish(reps: number) {
    bigWinFeel();
    setPaid({ state: 'saving' });
    try {
      const r = await finishPushups(reps);
      setPaid({ state: r ? 'xp' : r === null ? 'off' : 'already' });
    } catch (e) {
      setPaid({ state: 'error', text: errorText(e) });
    }
  }

  const made = () => (counters.current ??= { camera: pushupCounter(), tap: tapCounter() });

  if (paid) {
    return (
      <Screen>
        <View style={styles.done}>
          <Ghost size={130} color={rankFor(totalXp).color} outfit={ghost?.outfit} />
          <Text style={[type.display, { textAlign: 'center' }]}>{goal} push-ups. You’re up.</Text>
          {paid.state === 'saving' ? <ActivityIndicator color={colors.primary} /> : null}
          {paid.state === 'xp' ? <Text style={[type.title, { color: colors.success }]}>+{PUSHUP_XP} XP</Text> : null}
          {paid.state === 'already' ? <Text style={type.body}>You already got today’s XP for these. Extra strong.</Text> : null}
          {paid.state === 'error' ? <Text style={[type.small, { color: colors.danger, textAlign: 'center' }]}>{paid.text}</Text> : null}
        </View>
        <Button label="Start my day" icon="sunny" onPress={() => router.navigate('/')} />
      </Screen>
    );
  }

  const size = 260;
  const r = (size - 14) / 2;
  const around = 2 * Math.PI * r;
  const face = (
    <View style={{ width: size, height: size }}>
      <View style={[styles.lens, { borderRadius: size / 2 }]}>
        {mode === 'camera' && !failed ? (
          <RepCamera onReady={() => setReady(true)} onFail={setFailed} onLook={(l) => got(made().camera.feed(l))} />
        ) : (
          <Ghost size={150} color={rankFor(totalXp).color} outfit={ghost?.outfit} />
        )}
      </View>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceRaised} strokeWidth={12} fill="none" />
        {count.reps ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.success}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={`${(around * count.reps) / goal} ${around}`}
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
    </View>
  );

  return (
    <Screen>
      <View style={styles.bar}>
        <Pressable onPress={onStop} hitSlop={12} accessibilityRole="button" accessibilityLabel="Stop">
          <Ionicons name="close" size={28} color={colors.text} />
        </Pressable>
        {Platform.OS === 'web' ? (
          <Pressable onPress={() => setLoud(!loud)} hitSlop={12} accessibilityRole="button" accessibilityLabel={loud ? 'Turn the coach’s voice off' : 'Turn the coach’s voice on'}>
            <Ionicons name={loud ? 'volume-high' : 'volume-mute'} size={26} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.done}>
        <Text style={styles.reps} accessibilityLabel={`${count.reps} of ${goal}`}>
          {count.reps}
          <Text style={styles.goal}>/{goal}</Text>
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
      {mode === 'camera' ? (
        <Button label="Count nose taps instead" variant="ghost" icon="finger-print" onPress={onTaps} />
      ) : (
        <Text style={[type.small, { textAlign: 'center' }]}>Phone flat under your face. Go all the way down until your nose touches the ghost.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  done: { alignItems: 'center', gap: space.lg, paddingVertical: space.lg },
  reps: { color: colors.text, fontSize: 84, fontWeight: '900', lineHeight: 90 },
  goal: { color: colors.textFaint, fontSize: 34, fontWeight: '800' },
  lens: { ...StyleSheet.absoluteFill, margin: 12, overflow: 'hidden', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
