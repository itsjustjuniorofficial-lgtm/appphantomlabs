import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Header, Screen, type IconName } from '../../components/ui';
import { dayKey } from '../../lib/dates';
import { looksProfile } from '../../lib/looks';
import { todayName } from '../../lib/muscles';
import { useStore } from '../../lib/store';
import { colors, radius, soft, space, type } from '../../lib/theme';

/** My Plan: a hub that opens Gym, Diet and Looks. */
export default function PlanScreen() {
  const { plan, workouts, checkIn, can } = useStore();
  const today = dayKey();

  if (!plan) return null;
  const todayPlan = plan.workout.find((d) => d.day === todayName());
  const doneToday = workouts.some((w) => w.day === today);
  const looks = looksProfile(checkIn);

  const tiles: { href: '/gym' | '/diet' | '/looks'; title: string; icon: IconName; color: string; line: string; sub: string; locked?: boolean }[] = [
    {
      href: '/gym',
      title: 'Gym',
      icon: 'barbell',
      color: colors.gym,
      line: doneToday ? 'Today’s workout: done ✓' : todayPlan?.warmup ? `Today: ${todayPlan.focus}` : `Today: ${todayPlan?.focus ?? 'Rest'}`,
      sub: `Muscle ranks · ${workouts.length} workout${workouts.length === 1 ? '' : 's'} logged`,
    },
    {
      href: '/diet',
      title: 'Diet',
      icon: 'nutrition',
      color: colors.diet,
      line: plan.diet.macros
        ? `${plan.diet.macros.calories.toLocaleString('en-US')} cal · ${plan.diet.macros.protein} g protein`
        : plan.diet.proteinTarget
          ? `Protein: ${plan.diet.proteinTarget.split(/[,:]/)[0]}`
          : plan.diet.headline,
      sub: 'Macros · food list · meal ideas',
      locked: !can('diet'),
    },
    {
      href: '/looks',
      title: 'Looks',
      icon: 'sparkles',
      color: colors.looks,
      line: looks.skinType ? `${looks.skinType} skin${looks.hairType ? ` · ${looks.hairType} hair` : ''}` : 'Set up your skin & hair',
      sub: 'Glow-up plan · colors · scent · face check',
      locked: !can('looks'),
    },
  ];

  return (
    <Screen>
      <Header eyebrow="Your system" title="My Plan" />

      {plan.basedOn?.length ? (
        <View style={styles.tags}>
          {(plan.routine
            ? // The workout chips describe their old week; a ready-made routine replaces those.
              [plan.routine.name.replace(/^The /, ''), ...plan.basedOn.filter((t) => !/days a week|min sessions|^safe for|cardio/i.test(t))]
            : plan.basedOn
          ).map((t) => (
            <Text key={t} style={styles.tag}>
              {t}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={{ gap: space.md }}>
        {tiles.map((t) => (
          <Pressable
            key={t.href}
            onPress={() => router.push(t.href)}
            style={({ pressed }) => [styles.tile, { borderColor: soft(t.color, 0.45), backgroundColor: soft(t.color, 0.08) }, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel={t.locked ? `${t.title}, locked` : `Open ${t.title}`}
          >
            <View style={[styles.tileIcon, { backgroundColor: soft(t.color, 0.2) }]}>
              <Ionicons name={t.icon} size={26} color={t.color} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={type.title}>{t.title}</Text>
              <Text style={type.body} numberOfLines={1}>
                {t.locked ? 'Unlock with Basic' : t.line}
              </Text>
              <Text style={[type.small, { color: colors.textFaint }]}>{t.sub}</Text>
            </View>
            <Ionicons name={t.locked ? 'lock-closed' : 'chevron-forward'} size={20} color={t.color} />
          </Pressable>
        ))}
      </View>

      <Button label="Redo check-in & rebuild plan" variant="ghost" icon="refresh" onPress={() => router.push('/check-in')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tileIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
});
