import { ReactNode, useState } from 'react';
import { Pressable, StyleProp, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { textStyle, useRoom } from '../look';

/** The next step. There's one per screen. */
export function Go({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { look, c } = useRoom();
  const [w, setW] = useState(0);
  const h = 58;
  const cut = 15;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled: !!disabled }} onPress={onPress} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={({ pressed }) => ({ height: h, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.82 : 1, transform: [{ translateY: pressed ? 1 : 0 }] })}>
      {look === 'day' ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.button, padding: 3 }}>
          <View style={{ flex: 1, borderWidth: 1, borderColor: 'rgba(242,238,228,0.45)' }} />
        </View>
      ) : w ? (
        <Svg width={w} height={h} style={{ position: 'absolute' }}>
          <Path d={`M0 0H${w - cut}L${w} ${cut}V${h}H${cut}L0 ${h - cut}Z`} fill={c.button} />
        </Svg>
      ) : null}
      <Text style={[look === 'day' ? { fontFamily: 'RgText', fontSize: 20.5, lineHeight: 28 } : { fontFamily: 'RgBlack', fontSize: 27, lineHeight: 32, letterSpacing: 0.7, textTransform: 'uppercase' }, { color: c.onButton }]}>{label}</Text>
    </Pressable>
  );
}

/** Everything that isn't the next step: plain words you can press. */
export function Quiet({ label, onPress, tone = 'sub', style, hint }: { label: string; onPress: () => void; tone?: 'sub' | 'ink' | 'accent'; style?: StyleProp<ViewStyle>; hint?: string }) {
  const { look, c } = useRoom();
  return (
    <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress} hitSlop={8} style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 }, style]}>
      <Text style={[textStyle(look, 'label'), { color: c[tone], textDecorationLine: look === 'day' ? 'underline' : 'none', textDecorationColor: c.rule }]}>{label}</Text>
    </Pressable>
  );
}

/** One of several. The chosen one is inked (day) or lit (night). */
export function Pick({ label, on, onPress, many, children, style }: { label: string; on: boolean; onPress: () => void; /** More than one can be chosen. */ many?: boolean; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { look, c } = useRoom();
  return (
    <Pressable accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityLabel={label} accessibilityState={many ? { checked: on } : { selected: on }} aria-checked={on} onPress={onPress} style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.7 : 1 }, style]}>
      {children ?? (
        <View style={{ borderWidth: 1, borderColor: on ? c.ink : c.rule, backgroundColor: on ? c.ink : 'transparent', paddingHorizontal: 14, paddingVertical: look === 'day' ? 9 : 8 }}>
          <Text style={[textStyle(look, look === 'day' ? 'small' : 'label'), { color: on ? c.bg : c.ink }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** A mark in the margin: hollow, or filled when it's done. */
export function Mark({ on, size = 22 }: { on: boolean; size?: number }) {
  const { look, c } = useRoom();
  return look === 'day' ? (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Path d="M1 1H21V21H1Z" fill="none" stroke={c.ink} strokeWidth={1} />
      {on ? <Path d="M4 12 C6 13 8 16 9 18 C11 11 15 6 20 1" fill="none" stroke={c.accent} strokeWidth={2.4} strokeLinecap="round" /> : null}
    </Svg>
  ) : (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Path d="M1 1H16L21 6V21H6L1 16Z" fill={on ? c.accent : 'none'} stroke={on ? c.accent : '#59636F'} strokeWidth={1.4} />
      {on ? <Path d="M6 11.5L10 15.5L16.5 7" fill="none" stroke={c.onAccent} strokeWidth={2.4} /> : null}
    </Svg>
  );
}

/** A line to write on. */
export function Field({ label, style, ...rest }: { label: string } & TextInputProps) {
  const { look, c } = useRoom();
  const [on, setOn] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={c.sub}
      selectionColor={c.accent}
      keyboardAppearance={look === 'day' ? 'light' : 'dark'}
      {...rest}
      onFocus={(e) => { setOn(true); rest.onFocus?.(e); }}
      onBlur={(e) => { setOn(false); rest.onBlur?.(e); }}
      style={[textStyle(look, 'item'), { color: c.ink, minHeight: 50, paddingVertical: 11, paddingHorizontal: 0, borderBottomWidth: on ? 2 : 1, marginBottom: on ? 0 : 1, borderBottomColor: on ? c.accent : c.sub }, style]}
    />
  );
}

/** Help when a line sounds like someone is in trouble (lib/safety.ts). No jokes in here. */
export function Help({ text }: { text: string }) {
  const { look, c } = useRoom();
  return (
    <View accessibilityLiveRegion="polite" style={{ borderLeftWidth: 3, borderLeftColor: c.accent, backgroundColor: c.field, padding: 16, marginTop: 18 }}>
      <Text selectable style={[textStyle(look, 'body'), { color: c.ink }]}>{text}</Text>
    </View>
  );
}
