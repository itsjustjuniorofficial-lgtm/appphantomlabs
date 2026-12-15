import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, soft, space, type } from '../lib/theme';
import type { IconName } from './ui';

/** A card whose header opens and closes it. Closed, it shows a one-line summary. */
export function Dropdown({
  title,
  summary,
  icon,
  color = colors.accent,
  open,
  onToggle,
  flush,
  children,
}: {
  title: string;
  summary?: string;
  icon: IconName;
  color?: string;
  open: boolean;
  onToggle: () => void;
  /** No padding inside (for lists with their own row padding). */
  flush?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onToggle}
        style={styles.head}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
      >
        <View style={[styles.icon, { backgroundColor: soft(color, 0.14) }]}>
          <Ionicons name={icon} size={18} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>{title}</Text>
          {summary ? (
            <Text style={type.small} numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textFaint} />
      </Pressable>
      {open ? <View style={[styles.body, flush && { padding: 0, paddingTop: 0 }]}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.lg },
});
