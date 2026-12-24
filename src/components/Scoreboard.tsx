import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import type * as api from '../lib/api';
import { challengeKind, challengeLead, fraction, timeLeft } from '../lib/games';
import { colors, radius, soft, space, type } from '../lib/theme';

/** A live 1v1: two bars, who's ahead, time left. Compact is one line (Track). */
export function Scoreboard({ c, compact }: { c: api.Challenge; compact?: boolean }) {
  const k = challengeKind(c.kind);
  const mine = c.myScore ?? 0;
  const theirs = c.otherScore ?? 0;
  const top = Math.max(mine, theirs, 1);
  const lead = challengeLead(mine, theirs);
  const leadColor = lead === 'ahead' ? colors.success : lead === 'behind' ? colors.gold : colors.textMuted;
  const leadText =
    lead === 'ahead' ? `You’re ahead by ${k.unit(mine - theirs)}` : lead === 'behind' ? `You’re ${k.unit(theirs - mine)} behind` : mine ? 'Dead even' : 'No one’s scored yet';
  if (compact) {
    return (
      <View style={styles.line}>
        <Ionicons name={k.icon} size={16} color={colors.flame} />
        <View style={{ flex: 1 }}>
          <Text style={[type.body, { fontWeight: '700' }]} numberOfLines={1}>
            {k.title} vs @{c.otherUsername}
          </Text>
          <Text style={[type.small, { fontSize: 12, color: leadColor }]}>{leadText}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.score}>
            {mine.toLocaleString()} – {theirs.toLocaleString()}
          </Text>
          <Text style={[type.small, { fontSize: 12 }]}>{timeLeft(c.endsAt)}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.board}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={k.icon} size={14} color={colors.flame} />
        <Text style={[type.label, { color: colors.flame, flex: 1 }]} numberOfLines={1}>
          {k.title} vs @{c.otherUsername}
        </Text>
        <Text style={[type.small, { fontSize: 12 }]}>{timeLeft(c.endsAt)}</Text>
      </View>
      <Bar label="You" value={mine} top={top} color={colors.primary} unit={k.unit} />
      <Bar label={`@${c.otherUsername}`} value={theirs} top={top} color={colors.flame} unit={k.unit} />
      <Text style={[type.small, { color: leadColor }]}>{leadText}</Text>
    </View>
  );
}

function Bar({ label, value, top, color, unit }: { label: string; value: number; top: number; color: string; unit: (n: number) => string }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[type.small, { color: colors.text, fontWeight: '600' }]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[type.small, { fontVariant: ['tabular-nums'] }]}>{unit(value)}</Text>
      </View>
      <View style={styles.track}>
        <View style={{ width: `${Math.max(value ? 4 : 0, fraction(value, top) * 100)}%`, height: 10, borderRadius: 10, backgroundColor: color }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: soft(colors.flame, 0.4), padding: space.lg, gap: space.sm },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: soft(colors.flame, 0.4),
  },
  score: { color: colors.text, fontWeight: '800', fontVariant: ['tabular-nums'] },
  track: { height: 10, borderRadius: 10, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
});
