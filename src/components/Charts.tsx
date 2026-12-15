import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { niceMax, type LiftPoint, type WeekCount } from '../lib/charts';
import { colors, space, type } from '../lib/theme';

const PLOT_H = 112;

/**
 * Columns, one per week. Tap a column to read it; the newest week is read by
 * default. One series, so no legend: the readout line names it.
 */
export function WeekBars({ data, color, noun }: { data: WeekCount[]; color: string; noun: [string, string] }) {
  const [picked, setPicked] = useState(data.length - 1);
  const i = Math.min(picked, data.length - 1);
  const max = niceMax(Math.max(2, ...data.map((d) => d.count)));
  const word = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`;
  const sel = data[i];
  const thisWeek = i === data.length - 1;

  return (
    <View style={{ gap: space.sm }}>
      <Text style={type.small}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{word(sel.count)}</Text>
        {thisWeek ? ' this week' : ` · week of ${sel.label}`}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        <Axis max={max} whole />
        <View style={{ flex: 1 }}>
          <View style={[styles.plot, { height: PLOT_H }]}>
            <Grid />
            <View style={styles.cols}>
              {data.map((d, n) => (
                <Pressable
                  key={d.start}
                  onPress={() => setPicked(n)}
                  style={styles.col}
                  accessibilityRole="button"
                  accessibilityLabel={`Week of ${d.label}: ${word(d.count)}`}
                >
                  {d.count ? (
                    <View
                      style={[
                        styles.bar,
                        {
                          height: Math.max(3, (d.count / max) * PLOT_H),
                          backgroundColor: color,
                          opacity: n === i ? 1 : 0.55,
                        },
                      ]}
                    />
                  ) : null}
                </Pressable>
              ))}
            </View>
          </View>
          <View style={{ flexDirection: 'row', marginTop: 4 }}>
            {data.map((d, n) => (
              <Text key={d.start} style={[styles.tick, { flex: 1, textAlign: 'center' }, n === i && { color: colors.textMuted }]} numberOfLines={1}>
                {n === 0 || n === data.length - 1 || n === i ? d.label : ''}
              </Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/** A lift's best weight per day as a 2px line. Tap near a point to read it; the latest is read by default. */
export function LiftLine({ points, color }: { points: LiftPoint[]; color: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [w, setW] = useState(0);
  const i = picked !== null && picked < points.length ? picked : points.length - 1;
  const weights = points.map((p) => p.weight);
  const hi = Math.max(...weights);
  const lo = Math.min(...weights);
  // Start the axis near the lowest weight so progress is visible, on a round number.
  const step = niceMax(Math.max(5, (hi - lo) / 2)) / 2;
  const min = Math.max(0, Math.floor((lo - step / 2) / step) * step);
  const max = Math.max(min + step * 2, Math.ceil((hi + step / 4) / step) * step);
  const pad = 8;
  const x = (n: number) => pad + (points.length === 1 ? (w - pad * 2) / 2 : (n / (points.length - 1)) * (w - pad * 2));
  const y = (v: number) => pad + (1 - (v - min) / (max - min)) * (PLOT_H - pad * 2);
  const d = points.map((p, n) => `${n ? 'L' : 'M'}${x(n).toFixed(1)},${y(p.weight).toFixed(1)}`).join(' ');
  const sel = points[i];
  const gained = Math.round((sel.weight - points[0].weight) * 10) / 10;

  return (
    <View style={{ gap: space.sm }}>
      <Text style={type.small}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>
          {sel.weight} lb × {sel.reps}
        </Text>
        {` · ${sel.label}`}
        {i > 0 && gained > 0 ? <Text style={{ color: colors.success }}>{` · +${gained} lb since ${points[0].label}`}</Text> : null}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        <Axis max={max} min={min} />
        <View style={{ flex: 1 }}>
          <View style={{ height: PLOT_H }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
            {w > 0 ? (
            <Svg width={w} height={PLOT_H}>
              {[0, 0.5, 1].map((f) => (
                <Line key={f} x1={0} x2={w} y1={pad + f * (PLOT_H - pad * 2)} y2={pad + f * (PLOT_H - pad * 2)} stroke={colors.border} strokeWidth={1} />
              ))}
              <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              {points.map((p, n) => (
                <Circle key={p.day} cx={x(n)} cy={y(p.weight)} r={n === i ? 5 : 4} fill={color} stroke={colors.surface} strokeWidth={2} />
              ))}
            </Svg>
            ) : null}
            {/* Tap targets wider than the dots. */}
            <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
              {points.map((p, n) => (
                <Pressable
                  key={p.day}
                  onPress={() => setPicked(n)}
                  style={{ flex: 1 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${p.label}: ${p.weight} pounds for ${p.reps}`}
                />
              ))}
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={styles.tick}>{points[0].label}</Text>
            <Text style={styles.tick}>{points[points.length - 1].label}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function Axis({ max, min = 0, whole }: { max: number; min?: number; whole?: boolean }) {
  // Counts only get whole-number ticks.
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : whole ? '' : v.toFixed(1));
  return (
    <View style={{ width: 32, height: PLOT_H, justifyContent: 'space-between', paddingVertical: 0 }}>
      <Text style={[styles.tick, { marginTop: -6 }]}>{fmt(max)}</Text>
      <Text style={styles.tick}>{fmt((max + min) / 2)}</Text>
      <Text style={[styles.tick, { marginBottom: -6 }]}>{fmt(min)}</Text>
    </View>
  );
}

function Grid() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.grid, { top: 0 }]} />
      <View style={[styles.grid, { top: PLOT_H / 2 }]} />
      <View style={[styles.grid, { top: PLOT_H - 1 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { position: 'relative' },
  cols: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  col: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 1 },
  bar: { width: '70%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  grid: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  tick: { color: colors.textFaint, fontSize: 10 },
});
