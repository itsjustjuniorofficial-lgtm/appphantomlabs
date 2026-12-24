import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import * as api from '../lib/api';
import { dayKey } from '../lib/dates';
import { needText, nextGear, type GearCounts, type Outfit } from '../lib/gear';
import { bossAt, bossBeaten, pathPoint, pathText, PATH_STEPS, shownSteps, type Adventure } from '../lib/path';
import { rankFor } from '../lib/ranks';
import { useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';
import { BossArt, Ghost } from './PathArt';
import { ProgressBar } from './ui';

const W = 320;
const H = 132;
const GHOST = 52;
const BOSS = 72;
const native = Platform.OS !== 'web';
const POINTS = Array.from({ length: PATH_STEPS + 1 }, (_, i) => pathPoint(i));

/** A smooth line through the first `n` steps of the path. */
function trail(n: number): string {
  let d = '';
  for (let t = 0; t <= n + 0.001; t += 0.25) {
    const p = pathPoint(t);
    d += `${t === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)} `;
  }
  return d;
}
const FULL_TRAIL = trail(PATH_STEPS);

// A few fixed stars: x, y, size.
const STARS = [[18, 20, 1.2], [52, 38, 0.9], [88, 14, 1.4], [121, 34, 1], [156, 18, 1.1], [188, 42, 0.8], [214, 12, 1.3], [246, 30, 1], [302, 16, 1.2]];

/**
 * Track: your ghost walks a path. Every habit, workout or mission is one
 * step, and at the end there's a boss to beat with a big XP day. Hidden until its SQL has
 * been run.
 */
export function PhantomPath() {
  const { user, habits, workouts, missions, ghost, totalXp, refresh } = useStore();
  const [adv, setAdv] = useState<Adventure | null>(null);
  const me = user?.id;

  // Asks the server again when your XP or workouts change, and when you come
  // back to this tab.
  useFocusEffect(
    useCallback(() => {
      if (!me) return;
      let alive = true;
      api
        .myAdventure()
        .then((a) => {
          // A win is only reported once, so never drop it.
          if (a.justWon) {
            bossBeaten(a.beaten);
            refresh().catch(() => {});
          }
          if (alive) setAdv(a);
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
      // totalXp and workouts are what make a new answer worth asking for.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [me, totalXp, workouts.length])
  );

  // Move right away on a tap: count what was done since the server answered.
  const today = dayKey();
  const doneToday = habits.filter((h) => h.completions.includes(today)).length + (missions?.some((m) => m.day === today) ? 1 : 0);
  const [base, setBase] = useState<{ adv: Adventure | null; done: number }>({ adv: null, done: 0 });
  if (base.adv !== adv) setBase({ adv, done: doneToday });

  if (!adv) return null;
  const steps = shownSteps(adv, base.adv === adv ? doneToday - base.done : 0);
  const boss = bossAt(adv.beaten);
  const text = pathText(adv, steps);
  const fighting = adv.state === 'fight';

  return (
    <View
      style={[styles.card, fighting && { borderColor: boss.color }]}
      accessibilityLabel={`${text.title.replace(/[.!]$/, '')}. ${text.sub} Bosses beaten: ${adv.beaten}`}
    >
      <Scene steps={steps} adv={adv} color={rankFor(totalXp).color} outfit={ghost?.outfit} />
      {ghost ? <GearPill counts={ghost.counts} /> : null}
      <View style={styles.foot}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Text style={[type.heading, { flex: 1 }]}>{text.title}</Text>
          {adv.beaten > 0 ? <Text style={styles.beaten}>💀 {adv.beaten} beaten</Text> : null}
        </View>
        {fighting ? (
          <>
            <ProgressBar value={(adv.hp - adv.damage) / adv.hp} color={colors.danger} height={10} />
            <Text style={[type.small, { fontSize: 12, color: boss.color, fontStyle: 'italic' }]}>“{boss.line}”</Text>
          </>
        ) : null}
        <Text style={type.small}>{text.sub}</Text>
      </View>
    </View>
  );
}

/** The next thing you'll unlock, and the way to your ghost's gear. */
function GearPill({ counts }: { counts: GearCounts }) {
  const next = nextGear(counts);
  return (
    <Pressable
      onPress={() => router.push('/ghost')}
      style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={next ? `Your ghost’s gear. Next: ${next.name}, ${needText(next)}, ${next.have} so far` : 'Your ghost’s gear'}
    >
      <Ionicons name="shirt" size={12} color={colors.gold} />
      <Text style={styles.pillText}>{next ? `Next: ${next.name} ${next.have}/${next.amount}` : 'Your gear'}</Text>
      <Ionicons name="chevron-forward" size={12} color={colors.textMuted} />
    </Pressable>
  );
}

function Scene({ steps, adv, color, outfit }: { steps: number; adv: Adventure; color: string; outfit?: Outfit }) {
  const [width, setWidth] = useState(0);
  const [walk] = useState(() => new Animated.Value(steps));
  const [hop] = useState(() => new Animated.Value(0));
  const [bob] = useState(() => new Animated.Value(0));
  const [hit] = useState(() => new Animated.Value(0));
  const [blow, setBlow] = useState<{ damage: number; amount: number }>({ damage: adv.damage, amount: 0 });
  const [still, setStill] = useState(false);
  const lastSteps = useRef(steps);
  const boss = bossAt(adv.beaten);
  const fighting = adv.state === 'fight';
  const k = width / W;

  if (blow.damage !== adv.damage) setBlow({ damage: adv.damage, amount: Math.max(0, adv.damage - blow.damage) });

  // Respect "Reduce motion" on the phone.
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  // Floating up and down, all the time.
  useEffect(() => {
    if (still) return;
    const half = (toValue: number) => Animated.timing(bob, { toValue, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: native });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => loop.stop();
  }, [bob, still]);

  // A hop to the next step (or straight to the start of a new path).
  useEffect(() => {
    const from = lastSteps.current;
    lastSteps.current = steps;
    if (from === steps) return;
    if (still || steps < from - 1) return walk.setValue(steps);
    hop.setValue(0);
    Animated.parallel([
      Animated.timing(walk, { toValue: steps, duration: 550, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 275, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.timing(hop, { toValue: 0, duration: 275, easing: Easing.in(Easing.quad), useNativeDriver: native }),
      ]),
    ]).start();
  }, [steps, walk, hop, still]);

  // Every bit of XP during a fight lands a hit.
  useEffect(() => {
    if (!blow.amount) return;
    hit.setValue(0);
    Animated.timing(hit, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
  }, [blow, hit]);

  const range = POINTS.map((_, i) => i);
  const x = walk.interpolate({ inputRange: range, outputRange: POINTS.map((p) => p.x * k - GHOST / 2) });
  const y = walk.interpolate({ inputRange: range, outputRange: POINTS.map((p) => p.y * k - GHOST + 9) });

  return (
    <View style={{ height: k ? H * k : H }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {k ? (
        <>
          <View style={StyleSheet.absoluteFill}>
            <Svg width={width} height={H * k} viewBox={`0 0 ${W} ${H}`}>
              {STARS.map(([cx, cy, r]) => (
                <Circle key={cx} cx={cx} cy={cy} r={r} fill={colors.accent} opacity={0.5} />
              ))}
              <Path d={`M0 104 Q80 78 160 100 T320 92 L320 ${H} L0 ${H} Z`} fill={colors.surfaceRaised} opacity={0.6} />
              <Path d={FULL_TRAIL} stroke={colors.border} strokeWidth={6} strokeLinecap="round" fill="none" />
              {steps > 0 ? <Path d={trail(steps)} stroke={color} strokeWidth={6} strokeLinecap="round" fill="none" /> : null}
              {POINTS.slice(1).map((p, i) => (
                <Circle key={i} cx={p.x} cy={p.y} r={3.6} fill={i < steps ? '#fff' : colors.surface} stroke={i < steps ? color : colors.border} strokeWidth={1.6} />
              ))}
            </Svg>
          </View>

          <Animated.View
            style={{
              position: 'absolute',
              left: 284 * k - BOSS / 2,
              top: 58 * k - BOSS / 2,
              transform: [
                { translateX: hit.interpolate({ inputRange: [0, 0.1, 0.2, 0.3, 0.4, 1], outputRange: [0, 7, -6, 4, 0, 0] }) },
                { translateY: fighting ? bob.interpolate({ inputRange: [0, 1], outputRange: [2, -3] }) : 0 },
              ],
            }}
          >
            <BossArt boss={boss} size={BOSS} awake={fighting} />
          </Animated.View>
          {!fighting ? (
            <Animated.Text style={[styles.zzz, { left: 296 * k, top: 6 * k, opacity: bob.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] }) }]}>z Z</Animated.Text>
          ) : null}
          {blow.amount ? (
            <Animated.Text
              style={[
                styles.blow,
                {
                  left: 262 * k,
                  top: 26 * k,
                  opacity: hit.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [{ translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [6, -20] }) }],
                },
              ]}
            >
              -{blow.amount}
            </Animated.Text>
          ) : null}

          <Animated.View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: [
                { translateX: x },
                { translateY: y },
                { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
                { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -22] }) },
              ],
            }}
          >
            <Ghost size={GHOST} color={color} outfit={outfit} />
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  foot: { padding: space.lg, paddingTop: space.md, gap: 6, borderTopWidth: 1, borderTopColor: soft(colors.border, 0.6) },
  pill: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: soft(colors.gold, 0.4),
    backgroundColor: soft(colors.bg, 0.75),
  },
  pillText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  beaten: { color: colors.gold, fontSize: 12, fontWeight: '700' },
  zzz: { position: 'absolute', color: colors.accent, fontWeight: '800', fontSize: 13 },
  blow: { position: 'absolute', color: colors.danger, fontWeight: '900', fontSize: 20 },
});
