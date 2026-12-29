import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, type StyleProp, type SwitchProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { rankFor } from '../lib/ranks';
import { RankIcon } from './RankIcon';
import { colors, radius, space, type } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

export function Header({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={type.label}>{eyebrow}</Text> : null}
        <Text style={[type.display, { marginTop: eyebrow ? 4 : 0 }]}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

/** Header for pages opened from another page: back arrow, then the title. */
export function BackHeader({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.navigate('/plan'))}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={{ alignSelf: 'flex-start', marginLeft: -6 }}
      >
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      <Header eyebrow={eyebrow} title={title} right={right} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/**
 * A card filled with a diagonal two-color gradient (see `gradients` in theme).
 * Put any <Svg> child inside a <View>, or the website paints it under the gradient.
 */
export function GradientCard({
  children,
  colors: [from, to],
  style,
}: {
  children: ReactNode;
  colors: readonly [string, string];
  style?: StyleProp<ViewStyle>;
}) {
  const id = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[styles.gradientCard, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}

/** The app-wide streak: a flame and the number of days in a row. */
export function StreakFlame({ days, activeToday }: { days: number; activeToday: boolean }) {
  return (
    <View
      style={[styles.flame, activeToday ? { borderColor: colors.flame, backgroundColor: colors.primarySoft } : null]}
      accessibilityLabel={`${days} day streak${activeToday ? '' : ', do something today to keep it'}`}
    >
      <Ionicons name={activeToday ? 'flame' : 'flame-outline'} size={18} color={activeToday ? colors.flame : colors.textMuted} />
      <Text style={[styles.flameText, { color: activeToday ? colors.flame : colors.textMuted }]}>{days}</Text>
    </View>
  );
}

export function SectionLabel({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionLabel}>
      <Text style={type.label}>{children}</Text>
      {right}
    </View>
  );
}

export function ProgressBar({
  value,
  color = colors.primary,
  height = 6,
  trackColor,
}: {
  value: number;
  color?: string;
  height?: number;
  trackColor?: string;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={[styles.track, { height, borderRadius: height }, trackColor ? { backgroundColor: trackColor } : null]}>
      <View style={{ width: `${pct}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            aria-selected={active}
          >
            <Text style={[styles.segmentText, active && { color: colors.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
}) {
  const bg = variant === 'primary' ? colors.primary : 'transparent';
  const fg = variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.accent : colors.onPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        variant !== 'primary' && { borderWidth: 1, borderColor: colors.border },
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, icon && { flexDirection: 'row', alignItems: 'center', gap: 6 }]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
    >
      {icon ? <Ionicons name={icon} size={14} color={colors.accent} /> : null}
      <Text style={[styles.chipText, selected && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

/** An on/off switch: white with a black dot when it's on. */
export function Toggle(props: SwitchProps) {
  const dot = props.value ? colors.onPrimary : colors.textMuted;
  // The website colors the "on" dot itself (teal) unless it's told not to.
  const web = Platform.OS === 'web' ? { activeThumbColor: colors.onPrimary } : null;
  return <Switch trackColor={{ true: colors.primary, false: colors.surfaceRaised }} thumbColor={dot} {...web} {...props} />;
}

/** Profile picture, or the first letter of the name on a tinted circle. */
export function Avatar({ uri, name, size = 40, ringColor }: { uri?: string; name: string; size?: number; ringColor?: string }) {
  const hue = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 4;
  const tints = ['#2C2C2F', '#3A3A3E', '#232326', '#47474C'];
  const style = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: ringColor ? 2 : 1,
    borderColor: ringColor ?? colors.border,
  };
  if (uri)
    return (
      <Image source={{ uri }} style={[style, { backgroundColor: colors.surfaceRaised }]} accessibilityLabel={`${name}'s profile picture`} />
    );
  return (
    <View style={[style, { backgroundColor: tints[hue], alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: colors.text, fontWeight: '800', fontSize: size * 0.4 }}>
        {name.replace(/[^a-z0-9]/gi, '')[0]?.toUpperCase() ?? '?'}
      </Text>
    </View>
  );
}

export function RankBadge({ xp, size = 'md' }: { xp: number; size?: 'sm' | 'md' }) {
  const r = rankFor(xp);
  const small = size === 'sm';
  return (
    <View style={[styles.badge, { borderColor: r.color + '66', paddingVertical: small ? 2 : 4, paddingHorizontal: small ? 8 : 10 }]}>
      <RankIcon rank={r} size={small ? 16 : 20} />
      <Text style={[styles.badgeText, { color: r.color, fontSize: small ? 11 : 12 }]}>{small ? r.name : `${r.tier} · ${r.name}`}</Text>
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gradientCard: { borderRadius: radius.lg, padding: space.lg, overflow: 'hidden', gap: space.md },
  flame: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  flameText: { fontWeight: '800', fontSize: 15 },
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: space.xl, paddingBottom: 120, gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: space.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  sectionLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  track: { backgroundColor: colors.surfaceRaised, overflow: 'hidden', width: '100%' },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
  },
  segment: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.surfaceRaised },
  segmentText: { color: colors.textMuted, fontWeight: '600', fontSize: 14 },
  button: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
  buttonText: { fontWeight: '700', fontSize: 15 },
  chip: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { color: colors.textMuted, fontWeight: '600', fontSize: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.pill },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontWeight: '700', letterSpacing: 0.3 },
  stat: { flex: 1, alignItems: 'flex-start', gap: 2 },
  statValue: { color: colors.text, fontSize: 22, fontWeight: '700' },
  statLabel: { color: colors.textMuted, fontSize: 12 },
});
