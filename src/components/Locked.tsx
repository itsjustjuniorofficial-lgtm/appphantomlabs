import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FEATURE_NAME, FEATURE_PLAN, hasPaidPlan, inTrial, planInfo, SHOWS_PLANS, trialDaysLeft, type Feature } from '../lib/access';
import { useStore } from '../lib/store';
import { colors, gradients, radius, soft, space, type } from '../lib/theme';
import { BackHeader, GradientCard, Header, Screen } from './ui';

const WHY: Record<Feature, string> = {
  connector: 'Check off habits, plan your week and see your stats by talking to Claude or ChatGPT.',
  ranks: 'See where you place today, this week and this month, and race your friends.',
  community: 'Chat, hype up wins and team up in a crew with people working on themselves.',
  quests: 'A real-world challenge every week for big XP.',
  progress: 'Private before/after photos so you can see the change.',
  recap: 'A good-looking card of your week to share.',
  diet: 'Your daily calories and macros, a food list and meal ideas built around you.',
  looks: 'Your glow-up plan: skin, hair, teeth, tan, colors and scent, with the products that work.',
  coach_ai: 'Ask anything and get answers built around your plan.',
  products: 'The best products for your skin and hair, and what to avoid.',
};

/** "This is part of Basic" with what it does and a button to the plans. */
export function LockedCard({ feature }: { feature: Feature }) {
  const plan = planInfo(FEATURE_PLAN[feature]);
  return (
    <GradientCard colors={gradients.hero} style={{ alignItems: 'center', gap: space.sm, padding: space.xl }}>
      <View style={styles.lock}>
        <Ionicons name="lock-closed" size={26} color="#fff" />
      </View>
      <Text style={[type.title, { color: '#fff', textAlign: 'center' }]}>{FEATURE_NAME[feature]}</Text>
      <Text style={[type.body, { color: 'rgba(255,255,255,0.9)', textAlign: 'center' }]}>{WHY[feature]}</Text>
      <Text style={[type.small, { color: 'rgba(255,255,255,0.85)', textAlign: 'center' }]}>
        {SHOWS_PLANS ? `Part of ${plan.name}, from $${plan.price}/month.` : 'This isn’t part of your plan.'}
      </Text>
      {SHOWS_PLANS ? (
        <View style={{ alignSelf: 'stretch', marginTop: space.sm }}>
          <Pressable onPress={() => router.push('/plans')} style={styles.cta} accessibilityRole="button">
            <Text style={styles.ctaText}>See plans</Text>
          </Pressable>
        </View>
      ) : null}
    </GradientCard>
  );
}

/** A whole screen for a locked page: its header, then the lock card. */
export function LockedScreen({ feature, title, eyebrow, tab }: { feature: Feature; title: string; eyebrow?: string; tab?: boolean }) {
  return (
    <Screen>
      {tab ? <Header eyebrow={eyebrow} title={title} /> : <BackHeader eyebrow={eyebrow} title={title} />}
      <LockedCard feature={feature} />
    </Screen>
  );
}

/** Thin banner on the Track screen: trial days left, or a nudge to upgrade. */
export function PlanBanner() {
  const { access, user } = useStore();
  const trial = inTrial(access);
  const ended = SHOWS_PLANS && access.enabled && !trial && !hasPaidPlan(access) && !!access.trialEndsAt;

  // The day the trial runs out, show the plans once.
  useEffect(() => {
    if (!ended || !user) return;
    const key = `phantom.trialEndedSeen.${user.id}`;
    AsyncStorage.getItem(key).then((seen) => {
      if (seen) return;
      AsyncStorage.setItem(key, '1');
      router.push('/plans');
    });
  }, [ended, user]);

  if (!access.enabled || !SHOWS_PLANS) return null;
  if (!trial && !ended) return null;
  const days = trialDaysLeft(access);
  return (
    <Pressable onPress={() => router.push('/plans')} style={[styles.banner, trial ? null : styles.bannerEnded]} accessibilityRole="button">
      <Ionicons name={trial ? 'sparkles' : 'lock-open-outline'} size={16} color={trial ? colors.gold : colors.accent} />
      <Text style={[type.small, { flex: 1, color: colors.text }]}>
        {trial
          ? `Free trial: ${days} ${days === 1 ? 'day' : 'days'} left. Everything’s unlocked.`
          : 'You’re on Free. Unlock ranks, community and the AI coach.'}
      </Text>
      <Text style={[type.small, { color: colors.accent, fontWeight: '700' }]}>Plans ›</Text>
    </Pressable>
  );
}

/** For buttons: "Plans" if locked, else the normal label. */
export function LockBadge() {
  return (
    <View style={styles.badge}>
      <Ionicons name="lock-closed" size={10} color={colors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  lock: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: { backgroundColor: '#fff', borderRadius: radius.pill, paddingVertical: 14, alignItems: 'center' },
  ctaText: { color: '#2B2F8F', fontWeight: '800', fontSize: 16 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: soft(colors.gold, 0.1),
    borderWidth: 1,
    borderColor: soft(colors.gold, 0.35),
  },
  bannerEnded: { backgroundColor: colors.primarySoft, borderColor: soft(colors.primary, 0.5) },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
