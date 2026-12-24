import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { nextRank, rankFor, rankProgress } from '../lib/ranks';
import { colors } from '../lib/theme';

/** Your XP as a circle that fills up on the way to the next rank. */
export function XpRing({ xp, size = 108 }: { xp: number; size?: number }) {
  const next = nextRank(xp);
  const color = rankFor(xp).color;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const around = 2 * Math.PI * r;
  const filled = next ? rankProgress(xp) : 1;
  const left = next ? `${(next.minXp - xp).toLocaleString()} to ${next.name}` : 'Max rank';
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${xp.toLocaleString()} XP, ${left}`}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceRaised} strokeWidth={stroke} fill="none" />
        {filled > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${around * filled} ${around}`}
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.middle]}>
        <Text style={styles.xp} numberOfLines={1} adjustsFontSizeToFit>
          {xp.toLocaleString()}
        </Text>
        <Text style={styles.unit}>XP</Text>
        <Text style={styles.left} numberOfLines={2}>
          {left}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  xp: { color: colors.text, fontSize: 20, fontWeight: '800', lineHeight: 23 },
  unit: { color: colors.textMuted, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  left: { color: colors.textMuted, fontSize: 10, lineHeight: 12, textAlign: 'center', marginTop: 1 },
});
