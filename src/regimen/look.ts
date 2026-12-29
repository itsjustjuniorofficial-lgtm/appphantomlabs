import { useFonts } from 'expo-font';
import { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, TextStyle } from 'react-native';
import { widthOf } from './art/widths';
import type { Look } from './sun';

/** Two looks. Day is stationery, night is a rooftop with one lamp. */
export type Palette = { bg: string; ink: string; sub: string; rule: string; accent: string; onAccent: string; button: string; onButton: string; field: string };
export const LOOKS: Record<Look, Palette> = {
  day: { bg: '#F2EEE4', ink: '#161616', sub: '#57524A', rule: 'rgba(22,22,22,0.30)', accent: '#7A1420', onAccent: '#F2EEE4', button: '#161616', onButton: '#F2EEE4', field: 'rgba(255,255,255,0.45)' },
  night: { bg: '#08090B', ink: '#E8EAED', sub: '#9AA1AC', rule: 'rgba(200,210,225,0.22)', accent: '#F2DC8C', onAccent: '#08090B', button: '#F2DC8C', onButton: '#08090B', field: '#12151A' },
};

/** Drops a color to some opacity. */
export const fade = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export function useRegimenFonts(): boolean {
  const [ok, error] = useFonts({
    RgDisplay: require('../../assets/fonts/LibreCaslonDisplay.ttf'),
    RgText: require('../../assets/fonts/LibreCaslonText.ttf'),
    RgItalic: require('../../assets/fonts/LibreCaslonTextItalic.ttf'),
    RgCaps: require('../../assets/fonts/CormorantSC.ttf'),
    RgBlack: require('../../assets/fonts/BigShouldersBlack.ttf'),
    RgBold: require('../../assets/fonts/BigShouldersBold.ttf'),
    RgSans: require('../../assets/fonts/BarlowMedium.ttf'),
  });
  return ok || !!error; // without them it still works in the phone's own fonts
}

type Kind = 'body' | 'small' | 'lead' | 'item' | 'label' | 'name';
const DAY: Record<Kind, TextStyle> = {
  body: { fontFamily: 'RgText', fontSize: 16, lineHeight: 25 },
  small: { fontFamily: 'RgText', fontSize: 14, lineHeight: 21 },
  lead: { fontFamily: 'RgText', fontSize: 19, lineHeight: 28 },
  item: { fontFamily: 'RgText', fontSize: 18, lineHeight: 25 },
  label: { fontFamily: 'RgText', fontSize: 15, lineHeight: 20 },
  name: { fontFamily: 'RgDisplay', fontSize: 27, lineHeight: 33, letterSpacing: -0.4 },
};
const NIGHT: Record<Kind, TextStyle> = {
  body: { fontFamily: 'RgSans', fontSize: 17.5, lineHeight: 25 },
  small: { fontFamily: 'RgSans', fontSize: 15, lineHeight: 21 },
  lead: { fontFamily: 'RgSans', fontSize: 20, lineHeight: 28 },
  item: { fontFamily: 'RgSans', fontSize: 18.5, lineHeight: 25 },
  label: { fontFamily: 'RgBold', fontSize: 18.5, lineHeight: 21, letterSpacing: 0.5, textTransform: 'uppercase' },
  name: { fontFamily: 'RgBlack', fontSize: 30, lineHeight: 33, letterSpacing: 0, textTransform: 'uppercase' },
};
export const textStyle = (look: Look, kind: Kind) => (look === 'day' ? DAY : NIGHT)[kind];

/** Big headings, sized so the widest line just fits the column. */
export function headingStyle(look: Look, lines: string[], width: number, max = 1): TextStyle {
  const day = look === 'day';
  const spacing = day ? -0.022 : -0.0125;
  const widest = Math.max(...lines.map((l) => widthOf(day ? l : l.toUpperCase(), day ? 'display' : 'black', spacing)));
  // The left edge is pulled out a little so the letters, not their margins, line up with the text below.
  const size = Math.min((day ? 74 : 119) * max, (width - 2) / (widest - 0.03));
  return day
    ? { fontFamily: 'RgDisplay', fontSize: size, lineHeight: size, letterSpacing: size * spacing, marginLeft: -size * 0.04 }
    : { fontFamily: 'RgBlack', fontSize: size, lineHeight: size * 0.86, letterSpacing: size * spacing, marginLeft: -size * 0.034, textTransform: 'uppercase' };
}

export type Room = { look: Look; c: Palette; width: number; height: number; still: boolean };
export const RoomContext = createContext<Room>({ look: 'day', c: LOOKS.day, width: 390, height: 844, still: false });
export const useRoom = () => useContext(RoomContext);

/** True when the phone asks for less motion. */
export function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => on && setStill(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      on = false;
      sub?.remove?.();
    };
  }, []);
  return still;
}
