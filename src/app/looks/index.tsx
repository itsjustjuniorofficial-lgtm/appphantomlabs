import { Ionicons } from '@expo/vector-icons';
import { useCoachLive } from '../../components/AiConsent';
import { LockedScreen } from '../../components/Locked';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LooksProfileCard, SourceList, TipCard, sourceNumbers } from '../../components/LooksBits';
import { BackHeader, Card, Screen, SectionLabel, type IconName } from '../../components/ui';
import { colorSeason } from '../../lib/colors';
import { AVOID, glowUpPlan, looksProfile, PRODUCTS, SECTIONS, skinRoutine } from '../../lib/looks';
import { scentProfileFor } from '../../lib/scents';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

/** Looks: your skin & hair profile, today's routine, sections and top products. */
function LooksScreenUnlocked() {
  const { checkIn } = useStore();
  const live = useCoachLive();
  const profile = looksProfile(checkIn);
  const routine = skinRoutine(profile);
  const avoidRefs = sourceNumbers(AVOID);
  const plan = glowUpPlan(profile);
  const season = colorSeason(profile);
  const scent = scentProfileFor(profile.scent);

  return (
    <Screen>
      <BackHeader eyebrow="My plan" title="Looks" />
      <Text style={[type.body, { color: colors.textMuted }]}>
        Everything here is backed by studies or dermatology and dental guidelines. Tap any section for the details and sources.
      </Text>

      <LooksProfileCard profile={profile} />

      {/* ── Glow-up plan ── */}
      <SectionLabel>Your glow-up plan</SectionLabel>
      <Card style={{ padding: 0 }}>
        {plan.map((step, i) => (
          <Pressable
            key={step.title}
            onPress={() => router.push(step.href as Href)}
            style={[styles.planRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
            accessibilityRole="button"
            accessibilityLabel={step.title}
          >
            <View style={styles.planNum}>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={type.heading}>{step.title}</Text>
              <Text style={[type.small, { fontSize: 12 }]}>{step.why}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
          </Pressable>
        ))}
      </Card>

      {/* ── Face check (hidden until the AI coach is set up on the server) ── */}
      {live ? (
        <Pressable onPress={() => router.push('/looks/face-check')} accessibilityRole="button" accessibilityLabel="Face check">
          <Card style={[styles.row, { gap: space.md, borderColor: colors.accent + '55' }]}>
            <Ionicons name="scan-outline" size={28} color={colors.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={type.heading}>Face check</Text>
              <Text style={[type.small, { fontSize: 12 }]}>Send a selfie, get what’s working and what to work on. No score, ever.</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
          </Card>
        </Pressable>
      ) : null}

      {/* ── Colors and scent ── */}
      <View style={styles.grid}>
        <Pressable
          onPress={() => router.push('/looks/colors')}
          style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel="Your colors"
        >
          <Ionicons name="color-palette-outline" size={22} color={colors.accent} />
          <Text style={type.heading}>Your colors</Text>
          {season ? (
            <View style={styles.swatches}>
              {season.best.slice(0, 5).map((c) => (
                <View key={c.hex} style={[styles.swatch, { backgroundColor: c.hex }]} />
              ))}
            </View>
          ) : null}
          <Text style={[type.small, { fontSize: 12 }]} numberOfLines={2}>
            {season ? season.title : 'Find the colors that make your skin pop'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/looks/scent')}
          style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel="Your scent"
        >
          <Ionicons name="flask-outline" size={22} color={colors.accent} />
          <Text style={type.heading}>Your scent</Text>
          <Text style={[type.small, { fontSize: 12 }]} numberOfLines={3}>
            {scent ? `${scent.title}: cologne, body wash and lotion that match` : 'Cologne, body wash and lotion that match'}
          </Text>
        </Pressable>
      </View>

      {/* ── Routine at a glance ── */}
      <SectionLabel>Your skin routine</SectionLabel>
      <Pressable onPress={() => router.push('/looks/skin')} accessibilityRole="button">
        <Card style={{ gap: space.md }}>
          {[
            { label: 'Morning', icon: 'sunny-outline' as IconName, steps: routine.am },
            { label: 'Night', icon: 'moon-outline' as IconName, steps: routine.pm },
          ].map((part) => (
            <View key={part.label} style={{ gap: 6 }}>
              <View style={styles.row}>
                <Ionicons name={part.icon} size={16} color={colors.accent} />
                <Text style={type.label}>{part.label}</Text>
              </View>
              {part.steps.map((s, i) => (
                <Text key={s.step + i} style={type.body}>
                  <Text style={{ color: colors.accent, fontWeight: '700' }}>{i + 1}. </Text>
                  {s.what}
                </Text>
              ))}
            </View>
          ))}
          <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>Full routine & why →</Text>
        </Card>
      </Pressable>

      {/* ── Sections ── */}
      <SectionLabel>Sections</SectionLabel>
      <View style={styles.grid}>
        {SECTIONS.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => router.push({ pathname: '/looks/[section]', params: { section: s.id } })}
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={s.title}
          >
            <Ionicons name={s.icon as IconName} size={22} color={colors.accent} />
            <Text style={type.heading}>{s.title}</Text>
            <Text style={[type.small, { fontSize: 12 }]} numberOfLines={3}>
              {s.blurb}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* ── Products ── */}
      <SectionLabel>Top picks</SectionLabel>
      <Card style={{ padding: 0 }}>
        {PRODUCTS.map((c, i) => (
          <Pressable
            key={c.id}
            onPress={() => router.push({ pathname: '/products/[category]', params: { category: c.id } })}
            style={[styles.catRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
            accessibilityRole="button"
          >
            <Ionicons name={c.icon as IconName} size={18} color={colors.accent} />
            <Text style={[type.body, { flex: 1 }]}>{c.title}</Text>
            <Text style={type.small}>{c.products.length}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
          </Pressable>
        ))}
      </Card>

      {/* ── Avoid ── */}
      <SectionLabel>Skip these</SectionLabel>
      <Card style={{ gap: space.md, borderColor: colors.danger + '44' }}>
        {AVOID.map((t) => (
          <TipCard key={t.title} tip={t} numbers={avoidRefs} />
        ))}
        <SourceList ids={avoidRefs} />
      </Card>

      <Text style={[type.small, { color: colors.textFaint }]}>
        This is general information, not medical advice. For painful acne, rashes, hair loss or anything that won’t go away, see a doctor or
        dermatologist.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 100,
    gap: 6,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12 },
  planNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent + '22',
  },
  swatches: { flexDirection: 'row', gap: 4 },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: colors.border },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14 },
});

/** Locked on plans without looks. */
export default function LooksScreen() {
  const { can } = useStore();
  return can('looks') ? <LooksScreenUnlocked /> : <LockedScreen feature="looks" eyebrow="My Plan" title="Looks" />;
}
