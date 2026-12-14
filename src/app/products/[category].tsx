import { useLocalSearchParams } from 'expo-router';
import { LockedScreen } from '../../components/Locked';
import { StyleSheet, Text, View } from 'react-native';
import { BackHeader, Card, Screen } from '../../components/ui';
import { looksProfile, productCategory, SKIN_TYPES, sortedFor } from '../../lib/looks';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

const SKIN: readonly string[] = SKIN_TYPES;

/** Top picks in one product category, with the ones that suit you first. */
function ProductsScreenUnlocked() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const { checkIn } = useStore();
  const c = productCategory(String(category ?? ''));
  if (!c) {
    return (
      <Screen>
        <BackHeader title="Products" />
        <Text style={type.small}>That category doesn’t exist.</Text>
      </Screen>
    );
  }
  const profile = looksProfile(checkIn);
  const rows = sortedFor(c.products, profile);

  return (
    <Screen>
      <BackHeader eyebrow="Top picks" title={c.title} />
      <Text style={[type.body, { color: colors.textMuted }]}>{c.intro}</Text>

      {rows.map(({ product: p, match }, i) => (
        <Card key={p.name} style={[{ gap: 6 }, match.length > 0 && { borderColor: colors.primary }]}>
          <View style={styles.head}>
            <Text style={styles.rank}>{i + 1}</Text>
            <Text style={[type.heading, { flex: 1 }]}>{p.name}</Text>
            <Text style={styles.price}>{p.price}</Text>
          </View>
          <Text style={[type.body, { color: colors.textMuted }]}>{p.why}</Text>
          <View style={styles.tags}>
            {p.pick ? <Text style={[styles.tag, styles.pickTag]}>Phantom pick</Text> : null}
            {match.length > 0 ? <Text style={[styles.tag, styles.matchTag]}>Good for your {match.join(' / ').toLowerCase()} {p.for.some((f) => SKIN.includes(f)) ? 'skin' : 'hair'}</Text> : null}
            {p.for.length > 0 && !match.length ? <Text style={styles.tag}>Best for {p.for.join(', ').toLowerCase()}</Text> : null}
          </View>
          {p.note ? <Text style={[type.small, { color: colors.gold }]}>{p.note}</Text> : null}
        </Card>
      ))}

      <Text style={[type.small, { color: colors.textFaint }]}>
        Not sponsored. “Phantom pick” marks the Phantom Labs team’s own favorites. Other picks are based on ingredients with good evidence and products dermatologists commonly recommend. $ under $15 · $$ $15–30 ·
        $$$ over $30 (prices vary). Patch test anything new for a few days first.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rank: { width: 22, color: colors.accent, fontWeight: '800', fontSize: 15 },
  price: { color: colors.success, fontWeight: '700', fontSize: 13 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  pickTag: { color: colors.gold, borderColor: colors.gold, backgroundColor: colors.goldSoft },
  matchTag: { color: colors.accent, borderColor: colors.primary, backgroundColor: colors.primarySoft },
});

/** Locked on plans without products. */
export default function ProductsScreen() {
  const { can } = useStore();
  return can('products') ? <ProductsScreenUnlocked /> : <LockedScreen feature="products" eyebrow="Looks" title="Product picks" />;
}
