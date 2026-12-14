import { StyleSheet, Text, View } from 'react-native';
import { LockedScreen } from '../../components/Locked';
import { LooksProfileCard } from '../../components/LooksBits';
import { BackHeader, Card, Screen, SectionLabel } from '../../components/ui';
import { colorSeason, type Swatch } from '../../lib/colors';
import { looksProfile } from '../../lib/looks';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

/** Color theory: your season, the colors that suit you, and outfits to start with. */
function ColorsScreenUnlocked() {
  const { checkIn } = useStore();
  const profile = looksProfile(checkIn);
  const result = colorSeason(profile);

  return (
    <Screen>
      <BackHeader eyebrow="Looks" title="Your colors" />
      <Text style={[type.body, { color: colors.textMuted }]}>
        Color theory: the colors closest to your face (shirts, hoodies, jackets) can make your skin look clearer and brighter, or tired and washed out.
        It comes down to your undertone and how light or deep your coloring is.
      </Text>

      {!result ? (
        <>
          <Text style={[type.body, { color: colors.gold }]}>Answer the sun, veins, hair and eye color questions below to get your colors.</Text>
          <LooksProfileCard profile={profile} startEditing />
        </>
      ) : (
        <>
          <Card style={{ gap: space.sm }}>
            <Text style={type.small}>You’re</Text>
            <Text style={type.title}>{result.title}</Text>
            <Text style={type.body}>{result.why}</Text>
            <Text style={[type.body, { fontWeight: '700' }]}>Jewelry and watch: {result.metal}</Text>
          </Card>

          <SectionLabel>Your best colors</SectionLabel>
          <Swatches list={result.best} />
          <SectionLabel>Your basics</SectionLabel>
          <Swatches list={result.neutrals} />
          <SectionLabel>Keep away from your face</SectionLabel>
          <Swatches list={result.avoid} faded />

          <SectionLabel>Outfits to start with</SectionLabel>
          <Card style={{ gap: space.sm }}>
            {result.outfits.map((o) => (
              <Text key={o} style={type.body}>
                • {o}
              </Text>
            ))}
          </Card>

          <Card style={{ gap: space.sm }}>
            <Text style={type.label}>Check it yourself</Text>
            <Text style={type.body}>
              Stand by a window with no makeup or filter. Hold two shirts under your chin, one from your best colors and one from the avoid list. The right one
              makes under-eye shadows and redness fade; the wrong one makes them stand out. Trust the mirror over the chart.
            </Text>
            <Text style={[type.small, { color: colors.textFaint }]}>
              Seasonal color analysis is a stylist’s tool, not hard science. Wear what you love; use this when you want to look your sharpest.
            </Text>
          </Card>
        </>
      )}
    </Screen>
  );
}

function Swatches({ list, faded }: { list: Swatch[]; faded?: boolean }) {
  return (
    <View style={styles.grid}>
      {list.map((c) => (
        <View key={c.name} style={[styles.swatch, faded && { opacity: 0.7 }]} accessibilityLabel={c.name}>
          <View style={[styles.chip, { backgroundColor: c.hex }]} />
          <Text style={[type.small, { color: colors.text, textAlign: 'center' }]} numberOfLines={2}>
            {c.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  swatch: { width: '30%', flexGrow: 1, alignItems: 'center', gap: 6 },
  chip: { width: '100%', height: 56, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
});

export default function ColorsScreen() {
  const { can } = useStore();
  return can('looks') ? <ColorsScreenUnlocked /> : <LockedScreen feature="looks" eyebrow="Looks" title="Your colors" />;
}
