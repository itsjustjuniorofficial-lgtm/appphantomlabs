import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { confirmAsk } from '../../lib/confirm';
import { helpFor } from '../../lib/safety';
import { clock, HABITS, TITLES } from '../copy';
import { useRoom } from '../look';
import { Field, Help, Mark, Pick, Quiet } from '../parts/controls';
import { Heading, Page, Rule, Shell, T } from '../parts/Shell';
import { STOCKS } from '../rules';
import { act, joinSample, Regimen, startOver, useNow, useRegimen } from '../state';
import { sunHere } from '../sun';

const MOST = 8;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const at = (mins: number) => clock(new Date(2000, 0, 1, Math.floor(mins / 60), mins % 60));

function Part({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 40 }}>
      <Heading lines={[title]} max={0.44} />
      {note ? <T kind="small" tone="sub" style={{ marginTop: 6 }}>{note}</T> : null}
      <View style={{ marginTop: 14 }}>{children}</View>
    </View>
  );
}
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

function Habits({ s }: { s: Regimen }) {
  const [own, setOwn] = useState('');
  const has = (id: string) => s.habits.some((h) => h.id === id);
  const all = [...HABITS.map(({ id, text }) => ({ id, text })), ...s.habits.filter((h) => !HABITS.some((x) => x.id === h.id))];
  const full = s.habits.length >= MOST;
  const toggle = (h: { id: string; text: string }) => {
    if (has(h.id)) {
      if (s.habits.length > 1) act.set({ habits: s.habits.filter((x) => x.id !== h.id) });
    } else if (!full) act.set({ habits: [...s.habits, h] });
  };
  const help = helpFor(own);
  const add = () => {
    act.set({ habits: [...s.habits, { id: `own-${Date.now()}`, text: own.trim() }] });
    setOwn('');
  };
  return (
    <Part title="The Routine" note={`One to eight. Three you do beat eight you don’t. You have ${s.habits.length}.`}>
      {all.map((h) => (
        <View key={h.id}>
          <Rule />
          <Pick label={h.text} many on={has(h.id)} onPress={() => toggle(h)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10, opacity: !has(h.id) && full ? 0.45 : 1 }}>
              <Mark on={has(h.id)} />
              <T kind="item" style={{ flex: 1 }}>{h.text}</T>
            </View>
          </Pick>
        </View>
      ))}
      <Rule />
      {full ? null : <Field label="Add your own habit" placeholder="Add your own" value={own} onChangeText={setOwn} maxLength={48} onSubmitEditing={() => own.trim() && !help && add()} returnKeyType="done" />}
      {own.trim() && !help && !full ? <Quiet label="Add it" tone="ink" onPress={add} /> : null}
      {help ? <Help text={help} /> : null}
    </Part>
  );
}

function Inner({ s }: { s: Regimen }) {
  const { look } = useRoom();
  const t = useNow(30000);
  const sun = sunHere(t);
  const rest = (i: number) => act.set({ restDays: s.restDays.includes(i) ? s.restDays.filter((x) => x !== i) : [...s.restDays, i].slice(-2) });
  return (
    <Page>
      <Heading lines={['Settings']} max={0.8} />
      <Part title="Light" note={`Here, the sun sets at about ${at(sun.set)}. Worked out from your time zone, not your location.`}>
        <Row>
          <Pick label="Follow the sun" on={s.mode === 'auto'} onPress={() => act.set({ mode: 'auto' })} />
          <Pick label="Always day" on={s.mode === 'day'} onPress={() => act.set({ mode: 'day' })} />
          <Pick label="Always night" on={s.mode === 'night'} onPress={() => act.set({ mode: 'night' })} />
        </Row>
      </Part>
      <Habits s={s} />
      <Part title="Rest days" note="Up to two a week. They never cost points. Today is already set, so changes start tomorrow.">
        <Row>{DAYS.map((d, i) => <Pick key={d} label={d} many on={s.restDays.includes(i)} onPress={() => rest(i)} />)}</Row>
      </Part>
      <Part title="Your card">
        <Field label="Name on the card" value={s.name} onChangeText={(name) => act.set({ name })} maxLength={24} autoCorrect={false} />
        <View style={{ height: 16 }} />
        <Row>{TITLES.map((x) => <Pick key={x} label={x} on={s.title === x} onPress={() => act.set({ title: x })} />)}</Row>
      </Part>
      <Part title="Preview tools" note={`For testing. The app thinks it is ${clock(t)}. Everything here is kept on this device and touches nothing in Phantom Labs.`}>
        <T kind="small" tone="sub" style={{ marginBottom: 8 }}>Pretend it is</T>
        <Row>
          <Pick label="Now" on={s.shift === 0} onPress={() => act.pretend(null)} />
          <Pick label="7:02" on={false} onPress={() => act.pretend(7, 2)} />
          <Pick label="14:10" on={false} onPress={() => act.pretend(14, 10)} />
          <Pick label="22:41" on={false} onPress={() => act.pretend(22, 41)} />
          <Pick label="Next morning" on={false} onPress={act.nextMorning} />
        </Row>
        <T kind="small" tone="sub" style={{ marginTop: 20, marginBottom: 8 }}>Try a card</T>
        <Row>{STOCKS.map((x, i) => <Pick key={x.id} label={x.name} on={s.stock === i} onPress={() => act.tryCard(i)} />)}</Row>
        <View style={{ marginTop: 16, alignItems: 'flex-start' }}>
          <Quiet label="Load the sample member" tone="ink" onPress={() => confirmAsk('Load the sample member?', 'This replaces what you have here in the preview.', 'Load', () => { joinSample(); router.dismissTo('/regimen'); })} />
          <Quiet label="Start over" tone="ink" onPress={() => confirmAsk('Start over?', 'This clears the preview on this device. Your Phantom Labs account isn’t affected.', 'Start over', () => { startOver(); router.dismissTo('/regimen'); })} />
        </View>
      </Part>
      <View style={{ height: look === 'day' ? 24 : 20 }} />
    </Page>
  );
}

function Settings() {
  const { s } = useRegimen();
  return s ? <Inner s={s} /> : null;
}
export default function SettingsScreen() {
  return (
    <Shell>
      <Settings />
    </Shell>
  );
}
