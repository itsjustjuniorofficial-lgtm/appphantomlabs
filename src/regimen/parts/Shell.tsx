import { Redirect, router } from 'expo-router';
import { ReactNode, useEffect, useMemo } from 'react';
import { Platform, ScrollView, StyleProp, Text, TextStyle, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { headingStyle, LOOKS, Room, RoomContext, textStyle, useRegimenFonts, useRoom, useStill } from '../look';
import { load, lookFor, useNow, useRegimen } from '../state';
import type { Look } from '../sun';
import { NightAir, Paper } from './Scene';
import { Quiet } from './controls';

export const MARGIN = 30;
/** A phone's width, even on a computer. */
const COLUMN = 440;

const RINGS = `[data-rg] [role="button"]:focus-visible,[data-rg] [role="radio"]:focus-visible,[data-rg] [role="checkbox"]:focus-visible,[data-rg] [role="link"]:focus-visible{outline:2px solid var(--rg-ring);outline-offset:4px}
[data-rg] input,[data-rg] textarea{outline:none;caret-color:var(--rg-ring)}[data-rg] ::placeholder{color:var(--rg-hint);opacity:1}`;

/** On the website, the browser around the page matches the light, and goes back when you leave. */
function usePageColor(look: Look) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const { bg, accent, sub } = LOOKS[look];
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const was = { bg: document.body.style.backgroundColor, html: root.style.backgroundColor, theme: meta?.getAttribute('content') ?? '' };
    document.body.style.backgroundColor = bg;
    root.style.backgroundColor = bg;
    root.style.setProperty('--rg-ring', accent);
    root.style.setProperty('--rg-hint', sub);
    meta?.setAttribute('content', bg);
    if (!document.getElementById('rg-rings')) {
      const el = document.createElement('style');
      el.id = 'rg-rings';
      el.textContent = RINGS;
      document.head.appendChild(el);
    }
    return () => {
      document.body.style.backgroundColor = was.bg;
      root.style.backgroundColor = was.html;
      if (was.theme) meta?.setAttribute('content', was.theme);
    };
  }, [look]);
}

/** Every Regimen screen sits in one of these: fonts, light, size and saved state are ready inside. */
export function Shell({ children, open = false, scene = false }: { children: ReactNode; /** Works before you've joined. */ open?: boolean; /** Draws its own background. */ scene?: boolean }) {
  const { s, ready } = useRegimen();
  const fonts = useRegimenFonts();
  const t = useNow(10000); // the same beat as the home screen, so words and light change together
  const still = useStill();
  const { width: W, height } = useWindowDimensions();
  const look = lookFor(s, t);
  const width = Math.min(W, COLUMN);
  useEffect(() => {
    load();
  }, []);
  usePageColor(look);
  const room = useMemo<Room>(() => ({ look, c: LOOKS[look], width, height, still }), [look, width, height, still]);

  if (!ready || !fonts) return <View style={{ flex: 1, backgroundColor: room.c.bg }} />;
  if (!s && !open) return <Redirect href="/regimen" />;
  return (
    <RoomContext.Provider value={room}>
      <View {...{ dataSet: { rg: look } }} style={{ flex: 1, backgroundColor: W > COLUMN ? (look === 'day' ? '#DFD9CB' : '#030304') : room.c.bg, alignItems: 'center' }}>
        <View style={{ width, flex: 1, backgroundColor: room.c.bg, overflow: 'hidden' }}>
          {scene ? null : look === 'day' ? <Paper /> : <NightAir width={width} height={height} still={still} />}
          {children}
        </View>
      </View>
    </RoomContext.Provider>
  );
}

/** Back to the screen that opened this one, or home when someone came in by link. */
export const leave = () => (router.canGoBack() ? router.back() : router.replace('/regimen'));

export function T({ kind = 'body', tone = 'ink', style, children, ...rest }: { kind?: Parameters<typeof textStyle>[1]; tone?: 'ink' | 'sub' | 'accent'; style?: StyleProp<TextStyle>; children: ReactNode } & Pick<React.ComponentProps<typeof Text>, 'numberOfLines' | 'accessibilityRole' | 'accessibilityLiveRegion'>) {
  const { look, c } = useRoom();
  return (
    <Text {...rest} style={[textStyle(look, kind), { color: c[tone] }, style]}>
      {children}
    </Text>
  );
}

/** A big heading, one array entry per line. */
export function Heading({ lines, max, style, live }: { lines: string[]; max?: number; style?: StyleProp<TextStyle>; /** Read out when it appears. */ live?: boolean }) {
  const { look, c, width } = useRoom();
  // Capitals shout. Smaller headings are held back a little at night.
  const base = headingStyle(look, lines, width - MARGIN * 2, look === 'night' && max && max < 0.6 ? max * 0.78 : max);
  return (
    <Text accessibilityRole="header" accessibilityLiveRegion={live ? 'polite' : undefined} style={[base, { color: c.ink, width: width - MARGIN + 6 }, look === 'day' ? { textShadowColor: '#FFFFFF', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0 } : null, style]}>
      {lines.join('\n')}
    </Text>
  );
}

/** A working screen: a way out at the top, room to scroll, and the next step always in reach at the bottom. */
export function Page({ children, footer, top, onLeave = leave, leaveLabel = 'Close', style, scrollKey }: { children: ReactNode; footer?: ReactNode; top?: ReactNode; onLeave?: (() => void) | null; leaveLabel?: string; style?: StyleProp<ViewStyle>; scrollKey?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: insets.top + 16 }}>
      <View style={{ minHeight: 44, paddingHorizontal: MARGIN, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexShrink: 1 }}>{top}</View>
        {onLeave ? <Quiet label={leaveLabel} onPress={onLeave} /> : null}
      </View>
      <ScrollView key={scrollKey} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={[{ paddingHorizontal: MARGIN, paddingTop: 20, paddingBottom: 32, flexGrow: 1 }, style]}>
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: MARGIN, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12) + 14, gap: 6 }}>{footer}</View> : <View style={{ height: insets.bottom }} />}
    </View>
  );
}

export function Rule({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useRoom();
  return <View style={[{ height: 1, backgroundColor: c.rule }, style]} />;
}
