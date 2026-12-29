import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { city, CLOAK, lateWindows, RAIN, rainPath, SUN } from '../art/city';

const PAPER = '#F2EEE4';
const INK = '#161616';
const BLACK = '#08090B';
const LAMP = '#F2DC8C';
const fill = StyleSheet.absoluteFill;

/** Grain over everything by day, like good stock. */
export const Paper = memo(function Paper() {
  return <Image source={require('../../../assets/regimen/paper.png')} style={[fill, { width: '100%', height: '100%' }]} resizeMode="repeat" accessible={false} />;
});

/** How tall the buildings can be in the space there is: 1 is drawn size. */
const tall = (room: number) => Math.max(0.45, Math.min(1.25, room / 280));

type SceneProps = { width: number; height: number; /** Where the ground is. */ ground: number; /** Space above the ground that's free of words. */ room: number };

export const DayScene = memo(function DayScene({ width, height, ground, room, sunk }: SceneProps & { sunk: Animated.Value }) {
  const s = width / 390;
  const k = tall(room / s);
  const { near, far } = city(k);
  const top = 300 * s;
  return (
    <View style={[fill, { backgroundColor: PAPER, overflow: 'hidden' }]}>
      <Animated.View style={{ position: 'absolute', left: 226 * s, top: ground - (208 * k + 60) * s, transform: [{ translateY: sunk.interpolate({ inputRange: [0, 1], outputRange: [0, 175 * k * s] }) }] }}>
        <Svg width={120 * s} height={120 * s} viewBox="-60 -60 120 120">
          <Path d={SUN} stroke={INK} strokeWidth={0.75} />
          <Circle r={56} fill="none" stroke={INK} strokeWidth={0.9} />
        </Svg>
      </Animated.View>
      <Svg width={width} height={top + 2 * s} viewBox="0 -300 390 302" style={{ position: 'absolute', left: 0, top: ground - top }}>
        <Defs>
          <LinearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={PAPER} stopOpacity={0} />
            <Stop offset="1" stopColor={PAPER} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        {far.map((b, i) => (
          <G key={i}>
            <Path d={b.body} fill={PAPER} stroke={INK} strokeWidth={0.45} />
            <Path d={b.lines} stroke={INK} strokeWidth={0.28} />
          </G>
        ))}
        {near.map((b, i) => (
          <G key={i}>
            {b.barrel ? (
              <>
                <Path d={b.legs} stroke={INK} strokeWidth={0.9} />
                <Path d={b.barrel} fill={PAPER} stroke={INK} strokeWidth={0.9} />
                <Path d={b.shade} stroke={INK} strokeWidth={0.5} />
              </>
            ) : null}
            <Path d={b.body} fill={PAPER} />
            <Path d={b.hatch} stroke={INK} strokeWidth={0.62} />
            <Path d={b.windows} stroke={INK} strokeWidth={1.5} />
            <Path d={b.body} fill="none" stroke={INK} strokeWidth={0.95} />
          </G>
        ))}
        <Rect x={-2} y={-52} width={394} height={56} fill="url(#mist)" />
      </Svg>
      <View style={{ position: 'absolute', left: 30, right: 30, top: ground + 2, height: 1, backgroundColor: INK }} />
      <View style={{ position: 'absolute', left: 30, right: 30, top: ground + 5.5, height: StyleSheet.hairlineWidth, backgroundColor: INK, opacity: 0.7 }} />
      <Paper />
    </View>
  );
});

/** Runs forever. The website uses the browser's own animation, which costs almost nothing. */
export function Loop({ x, y, ms, still, there, children, style }: { x: number; y: number; ms: number; still: boolean; there?: boolean; children: React.ReactNode; style?: ViewStyle }) {
  const [v] = useState(() => new Animated.Value(0));
  const web = Platform.OS === 'web';
  useEffect(() => {
    if (web || still) return;
    const go = (to: number) => Animated.timing(v, { toValue: to, duration: ms, easing: there ? Easing.inOut(Easing.sin) : Easing.linear, useNativeDriver: true });
    const a = Animated.loop(there ? Animated.sequence([go(1), go(0)]) : go(1));
    a.start();
    return () => a.stop();
  }, [v, web, still, ms, there]);
  if (still) return <View style={[fill, style]}>{children}</View>;
  if (web) {
    const css = {
      animationKeyframes: { from: { transform: 'translate(0px, 0px)' }, to: { transform: `translate(${x}px, ${y}px)` } },
      animationDuration: `${ms}ms`,
      animationIterationCount: 'infinite',
      animationTimingFunction: there ? 'ease-in-out' : 'linear',
      animationDirection: there ? 'alternate' : 'normal',
    } as unknown as ViewStyle;
    return <View style={[fill, style, css]}>{children}</View>;
  }
  return <Animated.View style={[fill, style, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) }] }]}>{children}</Animated.View>;
}

export const Rain = memo(function Rain({ width, height, still, strength = 0.3 }: { width: number; height: number; still: boolean; strength?: number }) {
  const d = useMemo(() => rainPath(width, height + RAIN.dy), [width, height]);
  return (
    <View style={[fill, { overflow: 'hidden', pointerEvents: 'none' }]}>
      <Loop x={-RAIN.dx} y={RAIN.dy} ms={1500} still={still} style={{ top: -RAIN.dy }}>
        <Svg width={width} height={height + RAIN.dy} style={{ opacity: strength }}>
          <Path d={d} stroke="#B8C2CF" strokeWidth={0.7} />
        </Svg>
      </Loop>
    </View>
  );
});

const HOOD = 'M56 14 C65 15 69 23 68 32 C67 41 62 46 56 48 C49 46 43 41 43 32 C42 22 47 14 56 14Z';

/** Three in the morning, one lamp. `lamp` brings the light up; `someone` puts the figure on the roof. */
export const NightScene = memo(function NightScene({ width, height, ground, room, lamp, still, someone = true }: SceneProps & { lamp: Animated.Value; still: boolean; someone?: boolean }) {
  const s = width / 390;
  const k = tall(room / s);
  const { near, far } = city(k);
  const windows = lateWindows(k);
  const top = 300 * s;
  const deck = 14; // how much roof shows below the edge
  const box = { width, height: top + deck * s, viewBox: `0 -300 390 ${300 + deck}`, style: { position: 'absolute' as const, left: 0, top: ground - top } };
  const ly = -174 * k; // the lamp
  const fig = 0.9 * Math.min(1, k + 0.12);
  return (
    <View style={[fill, { backgroundColor: BLACK, overflow: 'hidden' }]}>
      <Svg width={width} height={ground} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={BLACK} />
            <Stop offset="0.55" stopColor="#0D1014" />
            <Stop offset="0.93" stopColor="#262C35" />
            <Stop offset="1" stopColor="#1B1F26" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={ground} fill="url(#sky)" />
      </Svg>
      <Svg {...box}>
        <Defs>
          <RadialGradient id="fog" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#5A6572" stopOpacity={0.5} />
            <Stop offset="1" stopColor="#5A6572" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {far.map((b, i) => <Path key={i} d={b.body + 'Z'} fill="#1B2027" />)}
        <Ellipse cx={120} cy={-52} rx={230} ry={56} fill="url(#fog)" opacity={0.75} />
        {near.map((b, i) => (
          <G key={i}>
            {b.barrel ? <Path d={b.legs} stroke="#0C0E11" strokeWidth={1.5} /> : null}
            {b.barrel ? <Path d={b.barrel} fill="#0C0E11" /> : null}
            <Path d={b.body} fill="#0C0E11" stroke="#20262E" strokeWidth={0.6} />
          </G>
        ))}
        {windows.map((w, i) => <Rect key={i} x={w.x} y={w.y} width={2.6} height={4.6} fill="#59636F" opacity={w.o} />)}
      </Svg>
      <Loop x={-40} y={0} ms={26000} there still={still}>
        <Svg {...box} width={width + 60 * s} viewBox={`0 -300 450 ${300 + deck}`}>
          <Defs>
            <RadialGradient id="fog2" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor="#616D7B" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#616D7B" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={90} cy={-20} rx={240} ry={44} fill="url(#fog2)" />
          <Ellipse cx={390} cy={-36} rx={190} ry={38} fill="url(#fog2)" />
        </Svg>
      </Loop>
      <Svg {...box}>
        <Path d={`M0 0H390V${deck}H0Z`} fill={BLACK} />
        <Path d="M0 0H390" stroke="#2C333D" strokeWidth={1} />
        <Path d={`M338 ${deck}V${ly + 8}H390V${deck}Z`} fill="#050607" />
        <Path d={`M332 ${ly + 8}H390V${ly + 2}H332Z`} fill="#101318" />
        <Path d={`M352 0V${-120 * k}H378V0`} fill="none" stroke="#14181D" strokeWidth={1.5} />
      </Svg>
      <Animated.View style={[fill, { opacity: lamp }]}>
        <Svg {...box}>
          <Defs>
            <LinearGradient id="cone" gradientUnits="userSpaceOnUse" x1={330} y1={ly} x2={150} y2={10}>
              <Stop offset="0" stopColor={LAMP} stopOpacity={0.72} />
              <Stop offset="0.5" stopColor={LAMP} stopOpacity={0.26} />
              <Stop offset="1" stopColor={LAMP} stopOpacity={0.1} />
            </LinearGradient>
            <RadialGradient id="bulb" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={LAMP} stopOpacity={0.9} />
              <Stop offset="0.25" stopColor={LAMP} stopOpacity={0.28} />
              <Stop offset="1" stopColor={LAMP} stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id="pool" x1="1" y1="0" x2="0" y2="0">
              <Stop offset="0" stopColor={LAMP} stopOpacity={0.5} />
              <Stop offset="1" stopColor={LAMP} stopOpacity={0.12} />
            </LinearGradient>
          </Defs>
          <Path d={`M330 ${ly}L54 0H308Z`} fill="url(#cone)" />
          <Path d="M54 0H308V12L36 12Z" fill="url(#pool)" />
          <Circle cx={330} cy={ly + 1} r={46} fill="url(#bulb)" />
          {someone ? <Path d="M158 1L120 1L-10 13L60 13Z" fill="#040506" /> : null}
        </Svg>
      </Animated.View>
      <Svg {...box}>
        <Path d={`M332 ${ly + 8}l-7 -6v-3h13v9Z`} fill="#1B1F26" />
        {someone ? (
          <G transform={`translate(106 ${4 - 149 * fig}) scale(${fig})`}>
            <Path d={CLOAK} fill="#090A0D" />
            <Path d={HOOD} fill="#000000" />
            <Path d="M44 52 C40 80 36 112 26 144 M60 54 C62 84 62 114 60 140 M74 56 C80 84 82 112 82 138" stroke="#1D2229" strokeWidth={1.5} fill="none" />
            <Path d="M37 27 C38 13 44 4 54 4" stroke="#3A424D" strokeWidth={1.2} fill="none" />
          </G>
        ) : null}
      </Svg>
      <Animated.View style={[fill, { opacity: lamp }]}>
        <Svg {...box}>
          <Path d={`M323 ${ly + 4}h10l-2 4h-6Z`} fill="#FFF6D6" />
          {someone ? (
            <G transform={`translate(106 ${4 - 149 * fig}) scale(${fig})`}>
              <Path d="M54 4 C66 5 74 15 75 29 C76 37 80 42 86 48 C94 60 95 84 94 108 L98 146" stroke={LAMP} strokeWidth={2.6} fill="none" strokeLinecap="round" />
              <Path d="M75 30 C72 40 66 47 58 51 M87 60 C89 84 88 112 90 140" stroke={LAMP} strokeWidth={1.1} fill="none" opacity={0.55} />
              <Path d="M46 31.5 L54 34.8 L53 37 L47 35.5Z M66 31.5 L58 34.8 L59 37 L65 35.5Z" fill="#FFF6D6" />
            </G>
          ) : null}
        </Svg>
      </Animated.View>
      <Rain width={width} height={ground} still={still} />
    </View>
  );
});

/** Behind the working screens at night: rain and the edge of the same lamp, nothing else. */
export const NightAir = memo(function NightAir({ width, height, still }: { width: number; height: number; still: boolean }) {
  return (
    <View style={[fill, { overflow: 'hidden', pointerEvents: 'none' }]}>
      <Svg width={width} height={height} style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="spill" gradientUnits="userSpaceOnUse" cx={width} cy={0} r={Math.max(width, height * 0.7)}>
            <Stop offset="0" stopColor={LAMP} stopOpacity={0.13} />
            <Stop offset="0.5" stopColor={LAMP} stopOpacity={0.035} />
            <Stop offset="1" stopColor={LAMP} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1B1F26" stopOpacity={0} />
            <Stop offset="1" stopColor="#1B1F26" stopOpacity={0.75} />
          </LinearGradient>
        </Defs>
        <Rect y={height * 0.55} width={width} height={height * 0.45} fill="url(#floor)" />
        <Rect width={width} height={height} fill="url(#spill)" />
      </Svg>
      <Rain width={width} height={height} still={still} strength={0.13} />
    </View>
  );
});
