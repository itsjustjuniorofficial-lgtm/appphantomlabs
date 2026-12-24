import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as api from '../lib/api';
import { askedCoach, checklistFor, checklistHidden, hideChecklist, type ChecklistStep } from '../lib/checklist';
import { useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { Card, ProgressBar } from './ui';

/** Track tab: the first few things to do in the app. Gone once they're all done. */
export function GettingStarted({ onAddHabit }: { onAddHabit: () => void }) {
  const { user, checkIn, habits, workouts, can } = useStore();
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [friends, setFriends] = useState(0);
  const [posted, setPosted] = useState(false);
  const [coached, setCoached] = useState(false);
  const [open, setOpen] = useState(false);
  const me = user?.id;

  useFocusEffect(
    useCallback(() => {
      if (!me) return;
      let alive = true;
      checklistHidden(me).then((h) => alive && setHidden(h));
      askedCoach(me).then((a) => alive && setCoached(a));
      api.hasPosted(me).then((p) => alive && setPosted(p)).catch(() => {});
      api
        .friendsOverview()
        .then((f) => alive && setFriends(f.filter((x) => x.status === 'friend').length))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [me])
  );

  if (!me || hidden !== false) return null;
  const list = checklistFor(can, {
    habits: habits.length,
    checkOffs: habits.reduce((n, h) => n + h.completions.length, 0),
    dietDone: checkIn?.weight !== undefined,
    workouts: workouts.length,
    friends,
    posted,
    askedCoach: coached,
  });
  if (list.finished) return null;

  const next = list.steps.find((s) => !s.done);

  function go(s: ChecklistStep) {
    if (s.id === 'habit') onAddHabit();
    else if (s.path !== '/') router.push(s.path);
  }

  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          onPress={() => setOpen((o) => !o)}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
          accessibilityRole="button"
          accessibilityLabel="Getting started, see all steps"
          aria-expanded={open}
        >
          <View>
            <Text style={type.heading}>Getting started</Text>
            <Text style={type.small}>
              {list.done} of {list.total} done
            </Text>
          </View>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textFaint} />
        </Pressable>
        <Pressable
          onPress={() => {
            setHidden(true);
            hideChecklist(me);
          }}
          accessibilityRole="button"
          accessibilityLabel="Hide getting started"
          hitSlop={8}
        >
          <Text style={[type.small, { color: colors.textFaint }]}>Hide</Text>
        </Pressable>
      </View>
      <ProgressBar value={list.done / list.total} />
      {(open ? list.steps : next ? [next] : []).map((s) => (
        <Pressable
          key={s.id}
          onPress={() => !s.done && go(s)}
          disabled={s.done || (s.id === 'check' && !habits.length)}
          style={styles.step}
          accessibilityRole="button"
          accessibilityLabel={`${s.title}${s.done ? ', done' : ''}`}
        >
          <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={s.done ? colors.success : colors.textFaint} />
          <Text style={[type.body, { flex: 1 }, s.done && styles.doneText]}>{s.title}</Text>
          {!s.done && s.id !== 'check' ? <Ionicons name="chevron-forward" size={16} color={colors.textFaint} /> : null}
        </Pressable>
      ))}
      {!list.steps.find((s) => s.id === 'check')?.done && habits.length ? (
        <Text style={[type.small, { fontSize: 12 }]}>Tap a habit above when you’ve done it.</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6, borderRadius: radius.md },
  doneText: { color: colors.textMuted, textDecorationLine: 'line-through' },
});
