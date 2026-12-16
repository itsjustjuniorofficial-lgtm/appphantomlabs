import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { niceMax, type WeekCount } from '../lib/charts';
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
