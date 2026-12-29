import { memo, ReactNode, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Platform, Pressable, Text, TextStyle, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { STOCKS } from '../rules';

/** What's printed on it. */
export type CardFace = { stock: number; name: string; title: string; no: number; score: number; streak: number };
export type CardBack = { since: string; hours: number; best: number; alibis: number };

const PAPERS = [
  require('../../../assets/regimen/card-standard.webp'),
  require('../../../assets/regimen/card-bone.webp'),
  require('../../../assets/regimen/card-eggshell.webp'),
  require('../../../assets/regimen/card-embossed.webp'),
  require('../../../assets/regimen/card-black.webp'),
  require('../../../assets/regimen/card-obsidian.webp'),
];

type Print = {
  ink: string;
  /** Light caught on the lower edge of pressed ink, or the shadow under raised foil. */
  edge: string;
  drop: number;
  name: TextStyle;
  text: TextStyle;
  /** Thickness, in points on a full-size card, and the color you see at its edge. */
  thick: number;
  side: string;
  /** How strongly the lamp slides over it. */
  shine: number;
};
const caps = (size: number, space: number): TextStyle => ({ fontFamily: 'RgCaps', fontSize: size, letterSpacing: space });
const PRINTS: Print[] = [
  { ink: '#2B2D31', edge: 'transparent', drop: 0, name: { fontFamily: 'RgSans', fontSize: 22, letterSpacing: 0 }, text: { fontFamily: 'RgSans', fontSize: 12, letterSpacing: 0.1 }, thick: 0.6, side: '#C9C9C4', shine: 0 },
  { ink: '#29231A', edge: 'rgba(255,255,255,0.85)', drop: 0.8, name: { fontFamily: 'RgText', fontSize: 23, letterSpacing: 0.2 }, text: { fontFamily: 'RgText', fontSize: 11.5, letterSpacing: 0.1 }, thick: 1.6, side: '#C2B492', shine: 0.12 },
  { ink: '#2C2218', edge: 'rgba(255,255,255,0.9)', drop: -0.7, name: caps(29, 1.2), text: caps(14.5, 0.3), thick: 2.2, side: '#CFC3A6', shine: 0.2 },
  { ink: '#1D1A15', edge: 'rgba(255,255,255,0.95)', drop: 0.9, name: caps(30, 1.6), text: caps(14.5, 0.35), thick: 3.6, side: '#C4B898', shine: 0.24 },
  { ink: '#DCC58A', edge: 'rgba(0,0,0,0.9)', drop: 1, name: caps(30, 1.8), text: caps(14.5, 0.4), thick: 3.6, side: '#A98F4E', shine: 0.17 },
  { ink: '#EDE5CC', edge: 'rgba(0,0,0,0.95)', drop: -1, name: caps(31, 2.2), text: caps(14.5, 0.45), thick: 5.5, side: '#23252B', shine: 0.34 },
];

export const CARD_RATIO = 600 / 1050;

/** Ink pressed into paper: the letters, and a thin edge of light beside them. */
function Printed({ p, s, big, children, style }: { p: Print; s: number; big?: boolean; children: string; style?: TextStyle }) {
  const base = big ? p.name : p.text;
  const at: TextStyle = { ...base, fontSize: (base.fontSize ?? 14) * s, letterSpacing: (base.letterSpacing ?? 0) * s, lineHeight: (base.fontSize ?? 14) * s * 1.3, ...style };
  return (
    <View>
      {p.drop ? (
        <Text aria-hidden accessibilityElementsHidden importantForAccessibility="no" numberOfLines={1} style={[at, { position: 'absolute', left: 0, right: 0, color: p.edge, transform: [{ translateX: p.drop * s * 0.5 }, { translateY: p.drop * s }] }]}>
          {children}
        </Text>
      ) : null}
      <Text numberOfLines={1} style={[at, { color: p.ink }]}>{children}</Text>
    </View>
  );
}

function Stock({ stock, width, flipped, children, shine }: { stock: number; width: number; flipped?: boolean; children: ReactNode; shine?: Animated.AnimatedInterpolation<number> }) {
  const p = PRINTS[stock];
  const s = width / 350;
  const height = width * CARD_RATIO;
  const t = p.thick * s;
  const shadow = { boxShadow: `0px ${3 + t * 2}px ${10 + t * 4}px rgba(0,0,0,${stock > 3 ? 0.55 : 0.3}), 0px ${1 + t}px ${2 + t}px rgba(0,0,0,0.28)` } as ViewStyle;
  return (
    <View style={{ width, height }}>
      <View style={[{ position: 'absolute', left: t * 0.4, top: t, width: width - t * 0.4, height, backgroundColor: p.side }, shadow]} />
      <View style={{ width, height, overflow: 'hidden' }}>
        <Image source={PAPERS[stock]} accessible={false} style={{ position: 'absolute', width, height, transform: flipped ? [{ scaleX: -1 }] : [] }} />
        {children}
        {shine && p.shine ? (
          <Animated.View style={{ position: 'absolute', top: -height * 0.4, left: 0, width: width * 0.62, height: height * 1.8, pointerEvents: 'none', transform: [{ translateX: shine }, { rotate: '18deg' }] }}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id={`shine${stock}`} x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFF8E4" stopOpacity={0} />
                  <Stop offset="0.45" stopColor="#FFF8E4" stopOpacity={p.shine} />
                  <Stop offset="0.55" stopColor="#FFF8E4" stopOpacity={p.shine} />
                  <Stop offset="1" stopColor="#FFF8E4" stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#shine${stock})`} />
            </Svg>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const pad = (s: number) => ({ position: 'absolute' as const, left: 25 * s, right: 25 * s, top: 21 * s, bottom: 20 * s, justifyContent: 'space-between' as const });
const row: ViewStyle = { flexDirection: 'row', justifyContent: 'space-between' };

export const Front = memo(function Front({ face, width, shine }: { face: CardFace; width: number; shine?: Animated.AnimatedInterpolation<number> }) {
  const p = PRINTS[face.stock];
  const s = width / 350;
  const long = face.name.length > 16 ? 16 / face.name.length : 1;
  return (
    <Stock stock={face.stock} width={width} shine={shine}>
      <View style={pad(s)}>
        <View style={row}>
          <Printed p={p} s={s}>Regimen</Printed>
          <Printed p={p} s={s}>{`No. ${String(face.no).padStart(4, '0')}`}</Printed>
        </View>
        <View style={{ alignItems: 'center', marginTop: face.stock === 3 ? -26 * s : -4 * s }}>
          <Printed p={p} s={s * long} big style={{ textAlign: 'center' }}>{face.name}</Printed>
          <Printed p={p} s={s} style={{ textAlign: 'center' }}>{face.title}</Printed>
        </View>
        <View style={row}>
          <Printed p={p} s={s}>{`Discipline ${face.score}`}</Printed>
          <Printed p={p} s={s}>{face.streak === 1 ? '1 day' : `${face.streak} days`}</Printed>
        </View>
      </View>
    </Stock>
  );
});

function Back({ face, back, width, shine }: { face: CardFace; back: CardBack; width: number; shine?: Animated.AnimatedInterpolation<number> }) {
  const p = PRINTS[face.stock];
  const s = width / 350;
  const lines: [string, string][] = [['Member since', back.since], ['Locked in', back.hours === 1 ? '1 hour' : `${back.hours} hours`], ['Longest run', back.best === 1 ? '1 day' : `${back.best} days`], ['Alibis left', String(back.alibis)]];
  return (
    <Stock stock={face.stock} width={width} flipped shine={shine}>
      <View style={[pad(s), { justifyContent: 'center', gap: 5 * s, left: 48 * s, right: 48 * s }]}>
        {lines.map(([a, b]) => (
          <View key={a} style={row}>
            <Printed p={p} s={s}>{a}</Printed>
            <Printed p={p} s={s}>{b}</Printed>
          </View>
        ))}
      </View>
    </Stock>
  );
}

export const faceLabel = (f: CardFace) => `${STOCKS[f.stock].name} card. ${f.name}, ${f.title}. Discipline ${f.score}. ${f.streak} days running.`;

/** The card in your hand: it leans toward your finger, the light slides over it, and a tap turns it over. */
export function Card({ face, back, width, still }: { face: CardFace; back?: CardBack; width: number; still: boolean }) {
  const [lean] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [turn] = useState(() => new Animated.Value(0));
  const [over, setOver] = useState(false);
  const height = width * CARD_RATIO;

  // It arrives with the light passing over it once.
  useEffect(() => {
    if (still) return;
    lean.setValue({ x: -1.6, y: 0 });
    const a = Animated.timing(lean, { toValue: { x: 0, y: 0 }, duration: 2200, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [lean, still, face.stock]);

  const { rest, pan, hover } = useMemo(() => {
    const settle = () => Animated.spring(lean, { toValue: { x: 0, y: 0 }, friction: 7, tension: 26, useNativeDriver: false }).start();
    const to = (x: number, y: number) => lean.setValue({ x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) });
    const responder = PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => to((g.dx / width) * 2.4, (g.dy / height) * 1.6),
      onPanResponderRelease: settle,
      onPanResponderTerminate: settle,
    });
    // A mouse just has to pass over it.
    const over = Platform.OS === 'web' && !still ? {
      onPointerMove: (e: { nativeEvent: { pointerType?: string; offsetX: number; clientX: number; clientY: number }; currentTarget: unknown }) => {
        if (e.nativeEvent.pointerType !== 'mouse') return;
        const r = (e.currentTarget as unknown as HTMLElement).getBoundingClientRect();
        to(((e.nativeEvent.clientX - r.left) / r.width) * 2 - 1, ((e.nativeEvent.clientY - r.top) / r.height) * 2 - 1);
      },
      onPointerLeave: settle,
    } : {};
    return { rest: settle, pan: still ? {} : responder.panHandlers, hover: over };
  }, [lean, width, height, still]);

  const flip = () => {
    if (!back) return;
    rest();
    setOver(!over);
    Animated.timing(turn, { toValue: over ? 0 : 1, duration: still ? 0 : 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start();
  };
  const shine = lean.x.interpolate({ inputRange: [-1.6, 1.6], outputRange: [-width * 0.75, width * 1.15] });
  const rx = lean.y.interpolate({ inputRange: [-1, 1], outputRange: ['9deg', '-9deg'] });
  const ry = lean.x.interpolate({ inputRange: [-1.6, 1.6], outputRange: ['-16deg', '16deg'] });
  const side = (from: string, to: string): Animated.WithAnimatedValue<ViewStyle> => ({ backfaceVisibility: 'hidden', transform: [{ perspective: 900 }, { rotateX: rx }, { rotateY: ry }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }] });
  const says = over && back ? `Back of your card. Member since ${back.since}. ${back.hours} hours locked in. Longest run ${back.best} days. ${back.alibis} Alibis left.` : faceLabel(face);
  return (
    <View {...pan} {...hover} style={{ width, height, touchAction: 'pan-y' } as ViewStyle}>
      <Pressable accessibilityRole={back ? 'button' : 'image'} accessibilityLabel={says} accessibilityHint={back ? 'Turns the card over' : undefined} onPress={flip} style={{ width, height }}>
        <Animated.View aria-hidden style={side('0deg', '180deg')}>
          <Front face={face} width={width} shine={shine} />
        </Animated.View>
        {back ? (
          <Animated.View aria-hidden style={[{ position: 'absolute' }, side('-180deg', '0deg')]}>
            <Back face={face} back={back} width={width} shine={shine} />
          </Animated.View>
        ) : null}
      </Pressable>
    </View>
  );
}

/** The corner of the home screen: your paper, with only the number on it. */
export function MiniCard({ stock, score, onPress }: { stock: number; score: number; onPress: () => void }) {
  const p = PRINTS[stock];
  const w = 72;
  const h = 42;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Your card. Discipline Score ${score}`} onPress={onPress} hitSlop={10} style={({ pressed }) => ({ transform: [{ translateY: pressed ? 1 : 0 }] })}>
      <View style={[{ width: w, height: h, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderBottomWidth: Math.min(2, p.thick / 2), borderBottomColor: p.side }, { boxShadow: '0px 6px 14px rgba(0,0,0,0.32), 0px 0px 0px 0.6px rgba(60,50,30,0.25)' } as ViewStyle]}>
        <Image source={PAPERS[stock]} accessible={false} style={{ position: 'absolute', width: w * 2.6, height: h * 2.6, left: -w * 0.8, top: stock === 5 ? -h * 0.2 : -h * 0.8 }} />
        <Printed p={{ ...p, name: { ...p.name, letterSpacing: 0 } }} s={0.84} big>{String(score)}</Printed>
      </View>
    </Pressable>
  );
}
