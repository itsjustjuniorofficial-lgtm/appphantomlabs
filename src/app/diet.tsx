import { Ionicons } from '@expo/vector-icons';
import { LockedScreen } from '../components/Locked';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackHeader, Card, Screen, SectionLabel, Segmented, type IconName } from '../components/ui';
import { useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';

/** Diet: targets, rules, meal days, shopping list and swaps. */
function DietScreenUnlocked() {
  const { plan } = useStore();
  const [mealDay, setMealDay] = useState('Day A');
  const [got, setGot] = useState<Set<string>>(new Set());

  if (!plan) return null;
  const diet = plan.diet;
  const days = diet.days?.length ? diet.days : [{ name: 'Sample day', meals: diet.sampleDay }];
  const shownDay = days.find((d) => d.name === mealDay) ?? days[0];
  const protein = shownDay.meals.reduce((n, m) => n + (m.protein ?? 0), 0);

  return (
    <Screen>
      <BackHeader eyebrow="My plan" title="Diet" />
      {/* ── Food ── */}
      <Card style={{ gap: space.md }}>
        <Text style={type.title}>{diet.headline}</Text>
        {diet.proteinTarget ? <Target icon="barbell-outline" label="Protein" value={diet.proteinTarget} /> : null}
        {diet.waterTarget ? <Target icon="water-outline" label="Water" value={diet.waterTarget} /> : null}
        <View style={styles.divider} />
        {diet.rules.map((r) => (
          <View key={r} style={styles.ruleRow}>
            <Ionicons name="checkmark" size={16} color={colors.accent} style={{ marginTop: 2 }} />
            <Text style={[type.body, { flex: 1 }]}>{r}</Text>
          </View>
        ))}
      </Card>

      <SectionLabel>What to eat</SectionLabel>
      <Card style={{ gap: space.md }}>
        {days.length > 1 ? (
          <Segmented options={days.map((d) => ({ value: d.name, label: d.name }))} value={shownDay.name} onChange={setMealDay} />
        ) : null}
        {shownDay.meals.map((m) => (
          <View key={m.meal + m.idea} style={styles.mealRow}>
            <Text style={styles.mealName}>{m.meal}</Text>
            <View style={{ flex: 1 }}>
              <Text style={type.body}>{m.idea}</Text>
              {m.protein ? <Text style={[type.small, { color: colors.textFaint }]}>~{m.protein} g protein</Text> : null}
            </View>
          </View>
        ))}
        {protein ? <Text style={[type.small, { color: colors.accent }]}>About {protein} g of protein this day</Text> : null}
        {days.length > 1 ? <Text style={[type.small, { color: colors.textFaint }]}>Rotate the days, or repeat your favorite. Same results.</Text> : null}
      </Card>

      {diet.shoppingList?.length ? (
        <>
          <SectionLabel>Shopping list</SectionLabel>
          <Card style={{ gap: space.lg }}>
            <Text style={[type.small, { color: colors.textMuted }]}>Everything for the 3 meal days. Tap items as you grab them.</Text>
            {diet.shoppingList.map((s) => (
              <View key={s.section} style={{ gap: 6 }}>
                <Text style={type.label}>{s.section}</Text>
                {s.items.map((item) => {
                  const have = got.has(item);
                  return (
                    <Pressable
                      key={item}
                      style={styles.shopRow}
                      onPress={() =>
                        setGot((g) => {
                          const next = new Set(g);
                          if (next.has(item)) next.delete(item);
                          else next.add(item);
                          return next;
                        })
                      }
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: have }}
                    >
                      <Ionicons name={have ? 'checkbox' : 'square-outline'} size={18} color={have ? colors.success : colors.textFaint} />
                      <Text style={[type.body, have && { color: colors.textFaint, textDecorationLine: 'line-through' }]}>{item}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {diet.swaps?.length ? (
        <>
          <SectionLabel>Easy swaps</SectionLabel>
          <Card style={{ gap: space.md }}>
            {diet.swaps.map((s) => (
              <View key={s.instead} style={styles.swapRow}>
                <Text style={[type.body, { flex: 1, color: colors.textMuted }]}>{s.instead}</Text>
                <Ionicons name="arrow-forward" size={14} color={colors.accent} />
                <Text style={[type.body, { flex: 1.4 }]}>{s.try}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}
      {diet.notes?.length ? (
        <View style={{ gap: 6 }}>
          {diet.notes.map((n) => (
            <Text key={n} style={[type.small, { color: colors.textFaint }]}>
              {n}
            </Text>
          ))}
        </View>
      ) : null}

    </Screen>
  );
}

function Target({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.ruleRow}>
      <Ionicons name={icon} size={18} color={colors.accent} style={{ marginTop: 1 }} />
      <Text style={[type.body, { flex: 1 }]}>
        <Text style={{ fontWeight: '700' }}>{label}: </Text>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 2 },
  ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mealRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  mealName: { width: 74, color: colors.textMuted, fontSize: 13, fontWeight: '600', marginTop: 2 },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3 },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});

/** Locked on plans without diet. */
export default function DietScreen() {
  const { can } = useStore();
  return can('diet') ? <DietScreenUnlocked /> : <LockedScreen feature="diet" eyebrow="My Plan" title="Diet" />;
}
