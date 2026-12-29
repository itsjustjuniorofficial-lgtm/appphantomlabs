import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { helpFor } from '../../lib/safety';
import { Habit, HABITS, TITLES } from '../copy';
import { useRoom } from '../look';
import { Card } from '../parts/Card';
import { Field, Go, Help, Mark, Pick, Quiet } from '../parts/controls';
import { DayScene, NightAir, NightScene, Paper } from '../parts/Scene';
import { Heading, MARGIN, Page, Rule, T } from '../parts/Shell';
import { join, joinSample } from '../state';

function Cover({ onBegin }: { onBegin: () => void }) {
  const { look, width, height, still } = useRoom();
  const insets = useSafeAreaInsets();
  const [flat] = useState(() => new Animated.Value(0));
  const [lit] = useState(() => new Animated.Value(1));
  const ground = height - Math.max(insets.bottom, 12) - 14 - 52 - 14 - 58 - 32;
  const place = { width, height, ground, room: Math.max(120, ground - insets.top - 270) };
  return (
    <View style={{ flex: 1 }}>
      {look === 'day' ? <DayScene {...place} sunk={flat} /> : <NightScene {...place} lamp={lit} still={still} />}
      <View style={[StyleSheet.absoluteFill, { paddingHorizontal: MARGIN, paddingTop: insets.top + (height > 740 ? 76 : 40), paddingBottom: Math.max(insets.bottom, 12) + 14 }]}>
        <Heading lines={['Regimen']} max={1.02} />
        <T style={{ marginTop: 16, maxWidth: 300 }}>A private club for people who do what they said they would. There is no waiting list. There is a routine.</T>
        <View style={{ flex: 1 }} />
        <Go label="Join" onPress={onBegin} />
        <View style={{ height: 12 }} />
        <Quiet label="Look around as a sample member" onPress={joinSample} style={{ alignItems: 'center' }} />
      </View>
    </View>
  );
}

const OWN = 'own';

function PickThree({ picked, setPicked, own, setOwn, onNext }: { picked: string[]; setPicked: (p: string[]) => void; own: string; setOwn: (t: string) => void; onNext: () => void }) {
  const left = 3 - picked.length;
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : left > 0 ? [...picked, id] : picked);
  const help = helpFor(own);
  const ready = left === 0 && (!picked.includes(OWN) || !!own.trim()) && !help;
  return (
    <Page
      onLeave={null}
      top={<T kind="small" tone="sub">1 of 2</T>}
      footer={
        <>
          <T kind="small" tone="sub" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">{left > 0 ? `${left === 3 ? 'Three' : left === 2 ? 'Two' : 'One'} to choose` : 'Three. That is plenty.'}</T>
          <Go label="Next" disabled={!ready} onPress={onNext} />
        </>
      }
    >
      <Heading lines={['Pick three']} max={0.8} />
      <T style={{ marginTop: 12, marginBottom: 18 }}>These are your Routine, every morning. Choose things you will do on a bad day.</T>
      {HABITS.map((h) => {
        const on = picked.includes(h.id);
        return (
          <View key={h.id}>
            <Rule />
            <Pick label={h.text} many on={on} onPress={() => toggle(h.id)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, opacity: !on && left === 0 ? 0.45 : 1 }}>
                <Mark on={on} />
                <T kind="item" style={{ flex: 1 }}>{h.text}</T>
              </View>
            </Pick>
          </View>
        );
      })}
      <Rule />
      <Pick label="Something of your own" many on={picked.includes(OWN)} onPress={() => toggle(OWN)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, opacity: !picked.includes(OWN) && left === 0 ? 0.45 : 1 }}>
          <Mark on={picked.includes(OWN)} />
          <T kind="item" style={{ flex: 1 }}>Something of your own</T>
        </View>
      </Pick>
      {picked.includes(OWN) ? <Field label="Your own habit" placeholder="Practice guitar for ten minutes" value={own} onChangeText={setOwn} maxLength={48} autoFocus /> : null}
      {help ? <Help text={help} /> : null}
    </Page>
  );
}

function PrintCard({ name, setName, title, setTitle, onNext, onBack }: { name: string; setName: (n: string) => void; title: string; setTitle: (t: string) => void; onNext: () => void; onBack: () => void }) {
  const { width, still } = useRoom();
  return (
    <Page onLeave={onBack} leaveLabel="Back" top={<T kind="small" tone="sub">2 of 2</T>} footer={<Go label="Print it" disabled={!name.trim()} onPress={onNext} />}>
      <Heading lines={['Your card']} max={0.8} />
      <T style={{ marginTop: 12, marginBottom: 22 }}>Everyone starts on Standard. The paper improves when you do.</T>
      <Card face={{ stock: 0, name: name.trim() || 'Your name', title, no: 1, score: 0, streak: 0 }} width={width - MARGIN * 2} still={still} />
      <Field label="Name on the card" placeholder="Your name" value={name} onChangeText={setName} maxLength={24} autoCapitalize="words" autoCorrect={false} style={{ marginTop: 26 }} />
      <T kind="small" tone="sub" style={{ marginTop: 22, marginBottom: 6 }}>Under your name</T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TITLES.map((x) => <Pick key={x} label={x} on={x === title} onPress={() => setTitle(x)} />)}
      </View>
    </Page>
  );
}

function Presented({ name, title, onDone }: { name: string; title: string; onDone: () => void }) {
  const { look, width, height, still } = useRoom();
  const [v] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) return;
    const a = Animated.timing(v, { toValue: 1, duration: 1700, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, still]);
  return (
    <View style={{ flex: 1 }}>
      {look === 'day' ? <Paper /> : <NightAir width={width} height={height} still={still} />}
      <Pressable accessible={false} style={{ flex: 1, paddingHorizontal: MARGIN, justifyContent: 'center' }}>
        <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [height * 0.7, 0] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['7deg', '-1.5deg'] }) }] }}>
          <Card face={{ stock: 0, name, title, no: 1, score: 0, streak: 0 }} width={width - MARGIN * 2} still={still} />
        </Animated.View>
        <Animated.View style={{ marginTop: 48, opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 0, 1] }) }}>
          <Heading lines={['Plain.', 'For now.']} max={0.76} />
          <T style={{ marginTop: 12 }}>Hold a score of 40 for a week and it will be reprinted on Bone. Sunday is your rest day unless you change it.</T>
        </Animated.View>
      </Pressable>
      <View style={{ paddingHorizontal: MARGIN, paddingBottom: 28 }}>
        <Go label="Take it" onPress={onDone} />
      </View>
    </View>
  );
}

/** Three habits and a name, then the card. */
export function Onboarding() {
  const { look, width, height, still } = useRoom();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [own, setOwn] = useState('');
  const [name, setName] = useState('');
  const [title, setTitle] = useState(TITLES[0]);
  const habits: Habit[] = picked.map((id) => (id === OWN ? { id: OWN, text: own.trim() } : { id, text: HABITS.find((h) => h.id === id)!.text }));
  if (step === 0) return <Cover onBegin={() => setStep(1)} />;
  if (step === 3) return <Presented name={name.trim()} title={title} onDone={() => join(name.trim(), title, habits)} />;
  return (
    <View style={{ flex: 1 }}>
      {look === 'day' ? <Paper /> : <NightAir width={width} height={height} still={still} />}
      {step === 1 ? (
        <PickThree picked={picked} setPicked={setPicked} own={own} setOwn={setOwn} onNext={() => setStep(2)} />
      ) : (
        <PrintCard name={name} setName={setName} title={title} setTitle={setTitle} onNext={() => setStep(3)} onBack={() => setStep(1)} />
      )}
    </View>
  );
}
