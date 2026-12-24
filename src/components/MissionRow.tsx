import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayKey } from '../lib/dates';
import { tapFeel, winFeel } from '../lib/feel';
import { MISSION_XP, missionById, missionFor } from '../lib/missions';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

const swapKey = (day: string) => `phantom.missionSwap.${day}`;

/** Today's small mission, on top of the habits. Hidden until its SQL has been run. */
export function MissionRow({ onResult }: { onResult: (t: { text: string; tone: 'good' | 'bad' }) => void }) {
  const { missions, completeMission } = useStore();
  const [swappedDay, setSwappedDay] = useState('');
  const today = dayKey();

  useEffect(() => {
    AsyncStorage.getItem(swapKey(today))
      .then((v) => v && setSwappedDay(today))
      .catch(() => {});
  }, [today]);

  if (!missions) return null;
  const doneId = missions.find((m) => m.day === today)?.id;
  const done = !!doneId;
  const swapped = swappedDay === today;
  const m = (doneId && missionById(doneId)) || missionFor(today, swapped);

  async function finish() {
    try {
      if (!(await completeMission(m.id))) return;
      winFeel();
      onResult({ text: `+${MISSION_XP} XP · Mission done`, tone: 'good' });
    } catch (e) {
      onResult({ text: errorText(e), tone: 'bad' });
    }
  }

  function swap() {
    tapFeel();
    const back = swapped;
    setSwappedDay(back ? '' : today);
    (back ? AsyncStorage.removeItem(swapKey(today)) : AsyncStorage.setItem(swapKey(today), '1')).catch(() => {});
  }

  return (
    <View style={[styles.row, done && styles.done]}>
      <Pressable
        onPress={finish}
        disabled={done}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.8 }]}
        accessibilityRole="button"
        accessibilityLabel={`Today’s mission: ${m.title}${done ? ', done' : ''}`}
      >
        <View style={[styles.icon, done && { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
          <Ionicons name={done ? 'checkmark' : m.icon} size={18} color={done ? colors.success : colors.gold} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.label, { color: done ? colors.success : colors.gold }]}>{done ? 'Mission done' : 'Today’s mission'}</Text>
          <Text style={[type.heading, done && { color: colors.textMuted, textDecorationLine: 'line-through' }]}>{m.title}</Text>
          <Text style={type.small}>{done ? 'A new one opens tomorrow.' : m.how}</Text>
        </View>
        <Text style={[styles.xp, done && { color: colors.success }]}>+{MISSION_XP}</Text>
      </Pressable>
      {!done ? (
        <Pressable onPress={swap} hitSlop={8} style={styles.swap} accessibilityRole="button" accessibilityLabel={swapped ? 'Back to the first mission' : 'Swap for a different mission'}>
          <Ionicons name="shuffle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.gold, 0.45),
    backgroundColor: soft(colors.gold, 0.08),
  },
  done: { borderColor: soft(colors.success, 0.35), backgroundColor: colors.surface },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 11, paddingHorizontal: space.md },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: soft(colors.gold, 0.5),
    backgroundColor: soft(colors.gold, 0.15),
    alignItems: 'center',
    justifyContent: 'center',
  },
  xp: { color: colors.gold, fontWeight: '700', fontSize: 14 },
  swap: { paddingRight: space.md, paddingVertical: space.md },
});
