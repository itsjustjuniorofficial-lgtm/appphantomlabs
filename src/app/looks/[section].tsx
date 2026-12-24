import { Ionicons } from '@expo/vector-icons';
import { LockedScreen } from '../../components/Locked';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SourceList, TipCard, sourceNumbers } from '../../components/LooksBits';
import { BackHeader, Button, Card, Screen, SectionLabel, type IconName } from '../../components/ui';
import { partIsNew } from '../../lib/checkIn';
import { ageOn } from '../../lib/dates';
import { looksProfile, productCategory, SECTIONS, skinRoutine, tipsFor, type RoutineStep } from '../../lib/looks';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

/** One Looks section: tailored tips with numbered sources and product links. */
function LooksSectionScreenUnlocked() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const { checkIn, plan, user } = useStore();
  const s = SECTIONS.find((x) => x.id === section);
  if (!s) {
    return (
      <Screen>
        <BackHeader title="Looks" />
        <Text style={type.small}>That section doesn’t exist.</Text>
      </Screen>
    );
  }
  const adult = user ? (ageOn(user.birthdate) ?? 0) >= 18 : false;
  const profile = looksProfile(checkIn);
  const routine = s.id === 'skin' ? skinRoutine(profile) : null;
  const tips = [...(routine?.tips ?? []), ...tipsFor(s.id, profile, adult)];
  const numbers = sourceNumbers(tips);

  return (
    <Screen>
      <BackHeader eyebrow="Looks" title={s.title} />

      {routine ? (
        <>
          {!profile.skinType ? (
            <Text style={[type.small, { color: colors.gold }]}>Set your skin type on the Looks page to tailor this routine.</Text>
          ) : null}
          <Routine label="Morning" icon="sunny-outline" steps={routine.am} />
          <Routine label="Night" icon="moon-outline" steps={routine.pm} />
        </>
      ) : null}

      {s.id === 'sleep' && plan?.sleep && !partIsNew(checkIn, 'sleep') ? (
        <Card style={{ flexDirection: 'row', gap: space.xl }}>
          <View>
            <Text style={type.small}>Asleep by</Text>
            <Text style={type.title}>{plan.sleep.bedtime}</Text>
          </View>
          {plan.sleep.wake ? (
            <View>
              <Text style={type.small}>Wake up</Text>
              <Text style={type.title}>{plan.sleep.wake}</Text>
            </View>
          ) : null}
        </Card>
      ) : null}

      {s.id === 'sleep' && partIsNew(checkIn, 'sleep') ? (
        <Card style={{ gap: space.sm }}>
          <Text style={type.body}>Tell me when you sleep and wake up, and I’ll set a bedtime that fits.</Text>
          <Button label="Set my sleep times" icon="moon-outline" onPress={() => router.push({ pathname: '/check-in', params: { part: 'sleep' } })} />
        </Card>
      ) : null}

      <SectionLabel>{routine ? 'Why it works' : 'What to do'}</SectionLabel>
      <Card style={{ gap: space.lg }}>
        {tips.map((t) => (
          <TipCard key={t.title} tip={t} numbers={numbers} />
        ))}
      </Card>

      {s.id === 'sleep' && plan?.sleep?.tips.length ? (
        <>
          <SectionLabel>{partIsNew(checkIn, 'sleep') ? 'Good habits' : 'From your sleep times'}</SectionLabel>
          <Card style={{ gap: space.sm }}>
            {plan.sleep.tips.map((t) => (
              <Text key={t} style={[type.body, { color: colors.textMuted }]}>
                • {t}
              </Text>
            ))}
          </Card>
        </>
      ) : null}

      {s.products?.length ? (
        <>
          <SectionLabel>Top picks</SectionLabel>
          <View style={{ gap: space.sm }}>
            {s.products.map((id) => {
              const c = productCategory(id);
              if (!c) return null;
              return (
                <Pressable
                  key={id}
                  onPress={() => router.push({ pathname: '/products/[category]', params: { category: id } })}
                  style={styles.catRow}
                  accessibilityRole="button"
                >
                  <Ionicons name={c.icon as IconName} size={18} color={colors.accent} />
                  <Text style={[type.body, { flex: 1 }]}>{c.title}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <SourceList ids={numbers} />
    </Screen>
  );
}

function Routine({ label, icon, steps }: { label: string; icon: IconName; steps: RoutineStep[] }) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={16} color={colors.accent} />
        <Text style={type.label}>{label}</Text>
      </View>
      {steps.map((st, i) => (
        <Pressable
          key={st.step + i}
          disabled={!st.category}
          onPress={() => st.category && router.push({ pathname: '/products/[category]', params: { category: st.category } })}
          style={styles.step}
          accessibilityRole={st.category ? 'button' : undefined}
        >
          <Text style={styles.stepNum}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>{st.step}</Text>
            <Text style={[type.small, { color: colors.textMuted }]}>{st.what}</Text>
          </View>
          {st.category ? <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }}>Picks →</Text> : null}
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    textAlign: 'center',
    lineHeight: 24,
    color: colors.accent,
    backgroundColor: colors.primarySoft,
    fontWeight: '800',
    fontSize: 12,
    overflow: 'hidden',
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});

/** Locked on plans without looks. */
export default function LooksSectionScreen() {
  const { can } = useStore();
  return can('looks') ? <LooksSectionScreenUnlocked /> : <LockedScreen feature="looks" eyebrow="My Plan" title="Looks" />;
}
