import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BADGES, badgesFor, type Badge } from '../lib/badges';
import { colors, radius, soft, space, type } from '../lib/theme';

/**
 * A grid of badges. With `showLocked`, badges not earned yet are shown greyed
 * out; tap any badge to see how to get it.
 */
export function BadgeGrid({ earned, showLocked = false }: { earned: string[]; showLocked?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = showLocked ? badgesFor(earned) : BADGES.filter((b) => earned.includes(b.key));
  // Earned first, in catalog order.
  list.sort((a, b) => Number(earned.includes(b.key)) - Number(earned.includes(a.key)));
  const picked = list.find((b) => b.key === open);

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.grid}>
        {list.map((b) => (
          <BadgeTile key={b.key} badge={b} got={earned.includes(b.key)} selected={open === b.key} onPress={() => setOpen(open === b.key ? null : b.key)} />
        ))}
      </View>
      {picked ? (
        <View style={[styles.detail, { borderColor: soft(picked.color, 0.5) }]}>
          <Text style={[type.heading, { color: picked.color }]}>{picked.title}</Text>
          <Text style={type.small}>
            {earned.includes(picked.key) ? 'Unlocked: ' : 'To unlock: '}
            {picked.how.charAt(0).toLowerCase() + picked.how.slice(1)}.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function BadgeTile({ badge, got, selected, onPress }: { badge: Badge; got: boolean; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tile, selected && { borderColor: badge.color }]}
      accessibilityRole="button"
      accessibilityLabel={`${badge.title} badge, ${got ? 'unlocked' : 'locked'}. ${badge.how}`}
    >
      <View style={[styles.circle, got ? { backgroundColor: badge.color } : styles.locked]}>
        <Ionicons name={got ? badge.icon : 'lock-closed'} size={22} color={got ? '#0A1024' : colors.textFaint} />
      </View>
      <Text style={[styles.name, !got && { color: colors.textFaint }]} numberOfLines={2}>
        {badge.title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    width: 76,
    alignItems: 'center',
    gap: 6,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  circle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  locked: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  name: { color: colors.text, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  detail: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 4, backgroundColor: colors.surface },
});
