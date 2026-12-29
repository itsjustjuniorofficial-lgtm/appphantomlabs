import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { clock, homeText, weekday } from '../copy';
import { LOOKS, RoomContext, textStyle, useRoom } from '../look';
import { MiniCard } from '../parts/Card';
import { Go, Quiet } from '../parts/controls';
import { DayScene, NightScene } from '../parts/Scene';
import { Heading, MARGIN, Shell, T } from '../parts/Shell';
import { debriefed, FOCUS_FULL, keyAt, minutesOf, routineOver, scoreNow, Thing, thingNow } from '../rules';
import { act, Regimen, useNow, useRegimen } from '../state';
import type { Look } from '../sun';
import { Onboarding } from './Onboarding';

const PATHS: Partial<Record<Thing, string>> = { routine: '/regimen/routine', lockin: '/regimen/lock-in', idle: '/regimen/lock-in', timer: '/regimen/lock-in', debrief: '/regimen/debrief', card: '/regimen/card' };
const go = (path: string) => router.push(path as Parameters<typeof router.push>[0]);

/** Routine, Lock In, Debrief: where the day is. Each can be opened at any time. */
function DayLine({ s, today, thing }: { s: Regimen; today: string; thing: Thing }) {
  const { look, c } = useRoom();
  const d = s.days[today];
  const at = thing === 'routine' ? 0 : thing === 'lockin' || thing === 'timer' || thing === 'idle' ? 1 : thing === 'debrief' ? 2 : -1;
  const items = [
    { label: 'Routine', path: '/regimen/routine', done: routineOver(d) },
    { label: 'Lock In', path: '/regimen/lock-in', done: minutesOf(d) >= FOCUS_FULL },
    { label: 'Debrief', path: '/regimen/debrief', done: debriefed(d) },
  ];
  return (
    <View>
      <View style={{ position: 'absolute', left: 4, right: 4, top: 16, height: 1, backgroundColor: c.rule }} />
      <View style={{ flexDirection: 'row' }}>
        {items.map((it, i) => {
          const now = i === at;
          const color = now ? c.accent : look === 'day' ? c.ink : c.sub;
          return (
            <Pressable key={it.label} accessibilityRole="button" accessibilityLabel={`${it.label}. ${it.done ? 'Done' : now ? 'Now' : 'Not yet'}`} onPress={() => go(it.path)} style={({ pressed }) => ({ flex: 1, minHeight: 52, paddingTop: 12, alignItems: i === 0 ? 'flex-start' : i === 1 ? 'center' : 'flex-end', opacity: pressed ? 0.6 : 1 })}>
              <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: color, backgroundColor: it.done || now ? color : c.bg }} />
              <Text style={[textStyle(look, look === 'day' ? 'small' : 'label'), { color, marginTop: 7 }]}>{it.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Words({ s, t, height, onSize }: { s: Regimen; t: Date; height: number; onSize: (bottom: number) => void }) {
  const { look } = useRoom();
  const insets = useSafeAreaInsets();
  const today = keyAt(t);
  const d = s.days[today];
  const thing = thingNow(d, t, { timer: !!s.timer, newCard: s.stockSeen < s.stock });
  const text = homeText(thing, { left: d.plan.filter((id) => !d.marks[id]).length, plan: d.plan.length, hour: t.getHours(), target: d.targets.find((x) => !x.hit)?.text, tomorrow: s.next?.targets ?? [], stock: s.stock });
  const roomy = height > 740;
  return (
    <View style={[StyleSheet.absoluteFill, { paddingTop: insets.top + (roomy ? 48 : 22), paddingBottom: Math.max(insets.bottom, 12) + 14, paddingHorizontal: MARGIN }]}>
      <View onLayout={(e) => onSize(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <T kind="small" tone={look === 'day' ? 'ink' : 'sub'}>{`${weekday(new Date(t.getTime() - 4 * 3600000))}\n${clock(t)}`}</T>
          <MiniCard stock={s.stock} score={scoreNow(s.days, today)} onPress={() => go('/regimen/card')} />
        </View>
        <Heading lines={look === 'night' && text.title.join(' ').length <= 8 ? [text.title.join(' ')] : text.title} max={roomy ? 1 : 0.86} style={{ marginTop: roomy ? 30 : 18 }} />
        <T style={{ marginTop: look === 'day' ? 18 : 12, maxWidth: 300 }} tone="ink">{text.sub}</T>
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ minHeight: 58, justifyContent: 'center' }}>
        {text.button && PATHS[thing] ? <Go label={text.button} onPress={() => go(PATHS[thing]!)} /> : null}
        {thing === 'rest' ? <Quiet label="Work anyway" onPress={act.work} style={{ alignSelf: 'flex-start' }} /> : null}
      </View>
      <View style={{ height: 14 }} />
      <DayLine s={s} today={today} thing={thing} />
    </View>
  );
}

/** Seven seconds of sunset (or a quicker dawn). A tap skips it. */
function useSunset(look: Look, last: Look, still: boolean) {
  const [shown, setShown] = useState<Look>(last);
  const [moving, setMoving] = useState(last !== look);
  const [p] = useState(() => new Animated.Value(last === 'night' ? 1 : 0));
  const [lamp] = useState(() => new Animated.Value(last === 'night' ? 1 : 0));
  const [words] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const to = look === 'night' ? 1 : 0;
    let alive = true;
    const arrive = () => {
      if (!alive) return;
      p.setValue(to);
      words.setValue(1);
      setShown(look);
      setMoving(false);
      act.looked(look);
    };
    if (still) {
      lamp.setValue(to);
      const id = setTimeout(arrive, 0);
      return () => clearTimeout(id);
    }
    const start = setTimeout(() => alive && setMoving(true), 0);
    const ms = look === 'night' ? 7000 : 4500;
    // The words leave first, the light changes, the new words arrive in it.
    const swap = setTimeout(() => alive && setShown(look), ms * 0.4);
    const flicker = [0.7, 0.08, 0.08, 0.85, 0.3, 1];
    const a = Animated.parallel([
      Animated.timing(p, { toValue: to, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(words, { toValue: 0, duration: ms * 0.2, useNativeDriver: true }),
        Animated.delay(ms * 0.32),
        Animated.timing(words, { toValue: 1, duration: ms * 0.25, useNativeDriver: true }),
      ]),
      look === 'night'
        ? Animated.sequence([Animated.delay(ms * 0.86), ...flicker.map((v, i) => Animated.timing(lamp, { toValue: v, duration: i === 2 ? 240 : 70 + i * 40, useNativeDriver: true }))])
        : Animated.timing(lamp, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]);
    a.start(({ finished }) => finished && arrive());
    return () => {
      alive = false;
      clearTimeout(start);
      clearTimeout(swap);
      a.stop();
    };
    // Only when the light itself changes.
  }, [look, still, p, lamp, words]);
  return { shown, moving, p, lamp, words };
}

const BAND = 0.36;

function Rooftop({ s }: { s: Regimen }) {
  const room = useRoom();
  const { look, width, height, still } = room;
  const insets = useSafeAreaInsets();
  const t = useNow(10000);
  const [bottom, setBottom] = useState(0);
  const { shown, moving, p, lamp, words } = useSunset(look, s.lastLook, still);
  const ground = height - Math.max(insets.bottom, 12) - 14 - 52 - 14 - 58 - 32;
  const free = Math.max(120, ground - (bottom ? bottom + insets.top + (height > 740 ? 48 : 22) : 330) - 14);
  const place = { width, height, ground, room: free };
  const edge = (a: number, b: number) => p.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const H = height;
  // The edge of the dark comes down past the top and bottom, so both ends of the change are clean.
  const at = (v: number) => (v + BAND) / (1 + 2 * BAND);
  const drop = { inputRange: [0, at(0), at(1), 1], outputRange: [-H, -H, 0, 0] };
  const showDay = moving || shown === 'day';
  const showNight = moving || shown === 'night';
  return (
    <View style={{ flex: 1 }}>
      {showDay ? <DayScene {...place} sunk={p} /> : null}
      {showDay ? <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#1A1206', opacity: edge(0, 0.62), pointerEvents: 'none' }]} /> : null}
      {showNight ? (
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden', transform: [{ translateY: p.interpolate(drop) }] }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: p.interpolate({ ...drop, outputRange: [H, H, 0, 0] }) }] }]}>
            <NightScene {...place} lamp={lamp} still={still} />
          </Animated.View>
        </Animated.View>
      ) : null}
      {moving && !still ? (
        <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H * BAND * 2, pointerEvents: 'none', transform: [{ translateY: edge(-2 * BAND * H, H) }] }}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#08090B" stopOpacity={0} />
                <Stop offset="0.42" stopColor="#08090B" stopOpacity={1} />
                <Stop offset="0.52" stopColor="#08090B" stopOpacity={1} />
                <Stop offset="1" stopColor="#08090B" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#dusk)" />
          </Svg>
        </Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: words }]}>
        <RoomContext.Provider value={shown === look ? room : { ...room, look: shown, c: LOOKS[shown] }}>
          <Words s={s} t={t} height={height} onSize={setBottom} />
        </RoomContext.Provider>
      </Animated.View>
    </View>
  );
}

function Inner() {
  const { s } = useRegimen();
  const t = useNow(30000);
  const today = keyAt(t);
  // A new day needs a new page before anything can be drawn on it.
  useEffect(() => {
    if (s && !s.days[today]) act.settle();
  }, [s, today]);
  if (!s) return <Onboarding />;
  if (!s.days[today]) return null;
  return <Rooftop s={s} />;
}

export default function HomeScreen() {
  return (
    <Shell open scene>
      <Inner />
    </Shell>
  );
}
