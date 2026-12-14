import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LockedScreen } from '../../components/Locked';
import { BackHeader, Card, Chip, Screen, SectionLabel } from '../../components/ui';
import { looksProfile } from '../../lib/looks';
import { SCENT_HOW_TO, SCENT_PROFILES, scentProfileFor, type ScentItem } from '../../lib/scents';
import { useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

/** Scent: a cologne, body wash and lotion that go together, for the vibe you picked. */
function ScentScreenUnlocked() {
  const { checkIn } = useStore();
  const mine = scentProfileFor(looksProfile(checkIn).scent);
  const [shown, setShown] = useState(mine?.id ?? SCENT_PROFILES[0].id);
  const p = SCENT_PROFILES.find((x) => x.id === shown) ?? SCENT_PROFILES[0];

  return (
    <Screen>
      <BackHeader eyebrow="Looks" title="Your scent" />
      <Text style={[type.body, { color: colors.textMuted }]}>
        Pick a vibe and match everything to it: body wash, lotion and cologne. Smelling the same all day is what makes people remember it.
      </Text>
      <View style={styles.chips}>
        {SCENT_PROFILES.map((x) => (
          <Chip key={x.id} label={x.id === mine?.id ? `${x.title} (yours)` : x.title} selected={x.id === p.id} onPress={() => setShown(x.id)} />
        ))}
      </View>

      <Card style={{ gap: space.sm }}>
        <Text style={type.title}>{p.title}</Text>
        <Text style={type.body}>{p.vibe}</Text>
        <Text style={[type.small, { color: colors.accent }]}>When: {p.when}</Text>
      </Card>

      <SectionLabel>Cologne</SectionLabel>
      <Items list={p.colognes} icon="flask-outline" />
      <SectionLabel>Body wash</SectionLabel>
      <Items list={p.bodyWash} icon="water-outline" />
      <SectionLabel>Lotion</SectionLabel>
      <Items list={p.lotion} icon="hand-left-outline" />

      <SectionLabel>How to wear it</SectionLabel>
      <Card style={{ gap: space.md }}>
        {SCENT_HOW_TO.map((t) => (
          <View key={t} style={styles.row}>
            <Ionicons name="checkmark" size={16} color={colors.accent} style={{ marginTop: 2 }} />
            <Text style={[type.body, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </Card>
      <Text style={[type.small, { color: colors.textFaint }]}>
        Not sponsored. $ under $40 · $$ $40–100 · $$$ over $100 (prices vary by size). Pricey colognes come in small travel sizes and samples.
      </Text>
    </Screen>
  );
}

function Items({ list, icon }: { list: ScentItem[]; icon: 'flask-outline' | 'water-outline' | 'hand-left-outline' }) {
  return (
    <Card style={{ gap: space.md }}>
      {list.map((i) => (
        <View key={i.name} style={styles.row}>
          <Ionicons name={icon} size={18} color={colors.looks} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { fontWeight: '700' }]}>{i.name}</Text>
            <Text style={[type.small, { color: colors.textMuted }]}>{i.notes}</Text>
          </View>
          <Text style={styles.price}>{i.price}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  price: { color: colors.success, fontWeight: '700', fontSize: 13 },
});

export default function ScentScreen() {
  const { can } = useStore();
  return can('looks') ? <ScentScreenUnlocked /> : <LockedScreen feature="looks" eyebrow="Looks" title="Your scent" />;
}
