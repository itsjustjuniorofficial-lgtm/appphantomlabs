import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { BackHeader, Button, Card, Chip, Screen, type IconName, Toggle } from '../../components/ui';
import * as api from '../../lib/api';
import { winFeel } from '../../lib/feel';
import { cancelDailyNudge, dailyNudgeHour, scheduleDailyNudge } from '../../lib/notifications';
import { pushState, turnOffPush, turnOnPush, type PushState } from '../../lib/push';
import { errorText, useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

const HOURS = [8, 12, 15, 18, 20];
const hourLabel = (h: number) => (h === 12 ? '12pm' : h < 12 ? `${h}am` : `${h - 12}pm`);

export default function Reminders() {
  return Platform.OS === 'web' ? <WebReminders /> : <PhoneReminders />;
}

/** The phone app: one a day, scheduled on the phone. */
function PhoneReminders() {
  // undefined until it's known
  const [hour, setHour] = useState<number | null | undefined>(undefined);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let alive = true;
    dailyNudgeHour().then((h) => alive && setHour(h));
    return () => {
      alive = false;
    };
  }, []);

  async function pick(h: number | null) {
    setBad(false);
    if (h === null) {
      await cancelDailyNudge();
      setHour(null);
    } else if (await scheduleDailyNudge(h)) setHour(h);
    else setBad(true);
  }

  return (
    <Screen>
      <BackHeader eyebrow="Settings" title="Reminders" />
      <Card style={{ gap: space.md }}>
        <Row title="Daily reminder" sub={hour ? `Every day at ${hourLabel(hour)}` : 'Off'}>
          <Toggle value={!!hour} onValueChange={(on) => pick(on ? 18 : null)} disabled={hour === undefined} accessibilityLabel="Daily reminder" />
        </Row>
        {hour ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {HOURS.map((h) => (
              <Chip key={h} label={hourLabel(h)} selected={hour === h} onPress={() => pick(h)} />
            ))}
          </View>
        ) : null}
      </Card>
      {bad ? <Text style={[type.small, { color: colors.danger }]}>Notifications are off for Phantom Labs. Turn them on in your phone’s settings first.</Text> : null}
    </Screen>
  );
}

/** Website: turn phone reminders on or off, and pick what you get. */
function WebReminders() {
  const { user } = useStore();
  const me = user?.id ?? '';
  const [state, setState] = useState<PushState | null>(null);
  const [prefs, setPrefs] = useState<api.PushPrefs | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    pushState(me)
      .catch(() => 'unsupported' as const)
      .then((s) => alive && setState(s));
    api
      .pushPrefs()
      .then((p) => alive && setPrefs(p))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [me]);

  async function flip(on: boolean) {
    setBusy(true);
    setNote(null);
    try {
      if (on) {
        const s = await turnOnPush(me);
        setState(s);
        if (s === 'on') {
          winFeel();
          setNote({ text: 'Reminders are on.' });
          setPrefs(await api.pushPrefs());
        }
      } else {
        await turnOffPush(me);
        setState('off');
      }
    } catch (e) {
      setNote({ text: e instanceof api.ApiError ? e.message : 'Your phone didn’t allow it. Try again, or check its notification settings.', bad: true });
    } finally {
      setBusy(false);
    }
  }

  function change(p: Partial<api.PushPrefs>) {
    if (!prefs) return;
    const next = { ...prefs, ...p };
    setPrefs(next);
    setNote(null);
    api.setPushPrefs(next).catch((e) => {
      setPrefs(prefs);
      setNote({ text: errorText(e), bad: true });
    });
  }

  async function test() {
    setBusy(true);
    const r = await api.pushTest().catch(() => 'failed' as const);
    setBusy(false);
    setNote(
      r === 'sent'
        ? { text: 'Sent. It should pop up in a few seconds.' }
        : { text: r === 'wait' ? 'You just sent one. Wait a minute and try again.' : 'That didn’t go through. Turn reminders off and on again.', bad: true }
    );
  }

  return (
    <Screen>
      <BackHeader eyebrow="Settings" title="Reminders" />
      <Text style={type.body}>
        You hear about it when a friend challenges you or finishes one you’re on, and once a day if you have a challenge going. Never more than 2 a day, and never at
        night.
      </Text>

      {state === null ? <ActivityIndicator color={colors.primary} /> : null}

      {state === 'home-screen' ? (
        <Card style={{ gap: space.md }}>
          <Text style={type.heading}>First, add the app to your Home Screen</Text>
          <Text style={type.small}>iPhones only allow reminders for apps on the Home Screen. It takes 20 seconds, and it opens full screen like a real app.</Text>
          <Step n={1} icon="compass-outline" text="Open this website in Safari (not inside Instagram or Snapchat)." />
          <Step n={2} icon="share-outline" text="Tap the Share button (the square with an arrow). If you don’t see it, tap ••• first." />
          <Step n={3} icon="add-circle-outline" text="Scroll down and tap Add to Home Screen, then Add." />
          <Step n={4} icon="log-in-outline" text="Open Phantom Labs from your Home Screen and log in." />
          <Step n={5} icon="notifications-outline" text="Go to You → Settings → Reminders and turn them on." />
          <Text style={[type.small, { fontSize: 12 }]}>Needs iOS 16.4 or newer.</Text>
        </Card>
      ) : null}

      {state === 'unsupported' ? <Text style={type.small}>This browser can’t show reminders. Try Chrome on Android, or Safari on iPhone.</Text> : null}

      {state === 'blocked' ? (
        <Card style={{ gap: space.sm }}>
          <Text style={type.heading}>Notifications are blocked</Text>
          <Text style={type.small}>
            On iPhone: Settings → Notifications → Phantom Labs → Allow. On Android or a computer: tap the icon next to the web address → Notifications → Allow. Then come back
            here.
          </Text>
        </Card>
      ) : null}

      {state === 'off' || state === 'on' ? (
        <Card style={{ gap: space.md }}>
          <Row title="Reminders" sub={state === 'on' ? 'On for this phone' : 'Off'}>
            <Toggle value={state === 'on'} onValueChange={flip} disabled={busy} accessibilityLabel="Reminders" />
          </Row>
          {state === 'on' && prefs ? (
            <>
              <Row title="Daily reminder" sub={prefs.daily ? `Around ${hourLabel(prefs.hour)}, if you have one going` : 'Off'}>
                <Toggle value={prefs.daily} onValueChange={(daily) => change({ daily })} accessibilityLabel="Daily reminder" />
              </Row>
              {prefs.daily ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {HOURS.map((h) => (
                    <Chip key={h} label={hourLabel(h)} selected={prefs.hour === h} onPress={() => change({ hour: h })} />
                  ))}
                </View>
              ) : null}
              <Row title="Friends" sub="New challenges, and when someone finishes or joins">
                <Toggle value={prefs.friends} onValueChange={(friends) => change({ friends })} accessibilityLabel="Friend reminders" />
              </Row>
              <Button label="Send me a test" variant="ghost" icon="paper-plane-outline" disabled={busy} onPress={test} />
            </>
          ) : null}
        </Card>
      ) : null}
      {note ? <Text style={[type.small, { color: note.bad ? colors.danger : colors.text }]}>{note.text}</Text> : null}
    </Screen>
  );
}

function Row({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { fontWeight: '700' }]}>{title}</Text>
        <Text style={[type.small, { fontSize: 12 }]}>{sub}</Text>
      </View>
      {children}
    </View>
  );
}

function Step({ n, icon, text }: { n: number; icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={styles.stepIcon}>
        <Ionicons name={icon} size={18} color={colors.accent} />
      </View>
      <Text style={[type.body, { flex: 1 }]}>
        {n}. {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stepIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
