import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/ui';
import { hasPaidPlan, inTrial, LEVEL, levelOf, PLANS, SHOWS_PLANS, trialDaysLeft, type Plan } from '../lib/access';
import { useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

/** The plans: Free, Basic $5, Plus $10. (Pro is hidden: see access.ts.) */
export default function PlansScreen() {
  const { access } = useStore();
  const trial = inTrial(access);
  const paid = hasPaidPlan(access);
  const days = trialDaysLeft(access);
  const current = paid ? access.plan : 'free';

  if (!SHOWS_PLANS) return <Redirect href="/" />;

  let status: string;
  if (!access.enabled) status = 'Everything is unlocked during early access.';
  else if (paid)
    status = `You’re on ${PLANS.find((p) => p.key === access.plan)?.name} until ${new Date(access.planExpiresAt!).toLocaleDateString()}.`;
  else if (trial)
    status = `Your free trial has ${days} ${days === 1 ? 'day' : 'days'} left and everything is unlocked. After that you’re on Free unless you pick a plan.`;
  else status = 'Your free trial is over, so you’re on Free. Pick a plan to unlock the rest.';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={type.label}>Phantom Labs plans</Text>
          <Text style={type.display}>Level up faster</Text>
        </View>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
      </View>
      <Text style={type.body}>{status}</Text>

      {PLANS.filter((p) => !p.hidden || p.key === current).map((p) => (
        <PlanCard
          key={p.key}
          plan={p}
          current={access.enabled && !trial && p.key === current}
          unlocked={levelOf(access) >= LEVEL[p.key]}
        />
      ))}

      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
        <Text style={[type.small, { flex: 1 }]}>
          Paying for a plan opens soon. Plans are monthly and you’ll be able to cancel any time. Under 18? Ask a parent before you
          subscribe.
        </Text>
      </View>
    </Screen>
  );
}

function PlanCard({ plan, current, unlocked }: { plan: Plan; current: boolean; unlocked: boolean }) {
  const popular = plan.key === 'plus';
  const tint = plan.key === 'free' ? colors.textMuted : plan.key === 'basic' ? colors.accent : plan.key === 'plus' ? colors.gold : colors.looks;
  const label = current ? 'Your plan' : plan.key === 'free' ? 'Always free' : unlocked ? 'Unlocked in your trial' : 'Coming soon';
  return (
    <View style={[styles.card, popular && { borderColor: colors.gold, borderWidth: 2 }]} accessibilityLabel={`${plan.name} plan`}>
      {popular ? <Text style={styles.popular}>Most popular</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <Text style={[type.title, { color: tint, flex: 1 }]}>{plan.name}</Text>
        <Text style={styles.price}>${plan.price}</Text>
        <Text style={type.small}>{plan.price ? ' /month' : ''}</Text>
      </View>
      <Text style={type.small}>{plan.blurb}</Text>
      <View style={{ gap: 6, marginTop: 4 }}>
        {plan.perks.map((perk) => (
          <View key={perk} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
            <Ionicons name="checkmark-circle" size={16} color={tint} style={{ marginTop: 2 }} />
            <Text style={[type.body, { flex: 1, fontSize: 14 }]}>{perk}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.btn, current ? styles.btnCurrent : unlocked ? styles.btnGhost : styles.btnSoon]}>
        <Text style={[styles.btnText, { color: current ? colors.success : colors.textMuted }]}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: 6,
  },
  popular: {
    alignSelf: 'flex-start',
    backgroundColor: colors.gold,
    color: '#1A1305',
    fontWeight: '800',
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 2,
  },
  price: { color: colors.text, fontSize: 26, fontWeight: '800' },
  btn: { marginTop: space.sm, borderRadius: radius.pill, paddingVertical: 12, alignItems: 'center', borderWidth: 1 },
  btnCurrent: { borderColor: soft(colors.success, 0.5), backgroundColor: soft(colors.success, 0.12) },
  btnGhost: { borderColor: colors.border },
  btnSoon: { borderColor: colors.border, backgroundColor: colors.surfaceRaised },
  btnText: { fontWeight: '700' },
  note: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', paddingVertical: space.sm },
});
