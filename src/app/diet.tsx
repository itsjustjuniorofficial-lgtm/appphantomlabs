import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LockedScreen } from '../components/Locked';
import { BackHeader, Button, Card, Screen, SectionLabel, Segmented, type IconName } from '../components/ui';
import { foodsFor } from '../lib/plan/diet';
import { useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';
import type { FoodItem, Macros } from '../lib/types';

const MACRO_ROWS: { key: keyof Macros['why']; label: string; unit: string; color: string }[] = [
  { key: 'calories', label: 'Calories', unit: '', color: colors.gold },
  { key: 'protein', label: 'Protein', unit: 'g', color: colors.diet },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: colors.sleep },
  { key: 'fat', label: 'Fat', unit: 'g', color: colors.looks },
];

const SHORT: Record<string, string> = { Protein: 'Protein', Carbs: 'Carbs', 'Healthy fats': 'Fats', Fruit: 'Fruit', Veggies: 'Veg' };

const toNumbers = () => router.push({ pathname: '/check-in', params: { part: 'diet' } });

function NumbersLink({ label }: { label: string }) {
  return (
    <Text onPress={toNumbers} style={[type.small, { color: colors.accent, fontWeight: '600' }]} accessibilityRole="button">
      {label} ›
    </Text>
  );
}

/** Diet: daily calories and macros, a food list and meal ideas. */
function DietScreenUnlocked() {
  const { plan, checkIn } = useStore();
  const [group, setGroup] = useState('Protein');

  if (!plan) return null;
  const diet = plan.diet;
  const macros = diet.macros;
  // One day of meal ideas. Older plans had three days; only the first is shown.
  const shownDay: { meals: typeof diet.sampleDay; topUp?: string[] } = diet.days?.[0] ?? { meals: diet.sampleDay };
  const protein = shownDay.meals.reduce((n, m) => n + (m.protein ?? 0), 0);
  // Plans made before the food list existed get one from their answers.
  const foods = diet.foods?.length ? diet.foods : foodsFor(checkIn ?? {});
  const shownGroup = foods.find((g) => g.group === group) ?? foods[0];
  // The lean/vascular tips aren't shown any more, but the no-dehydration warning stays.
  const waterWarning = diet.leanNotes?.find((n) => /water pills/i.test(n));
  const footNotes = [...(waterWarning ? [waterWarning] : []), ...(diet.notes ?? [])];

  return (
    <Screen>
      <BackHeader eyebrow="My plan" title="Diet" />

      {/* ── Daily numbers ── */}
      <Card style={{ gap: space.md }}>
        <Text style={type.title}>{diet.headline}</Text>
        {macros ? (
          <>
            <View style={styles.tiles}>
              {MACRO_ROWS.map((r) => (
                <View key={r.key} style={[styles.tile, { backgroundColor: soft(r.color, 0.12), borderColor: soft(r.color, 0.35) }]}>
                  <Text style={[styles.tileValue, { color: r.color }]}>
                    {macros[r.key].toLocaleString('en-US')}
                    {r.unit ? <Text style={styles.tileUnit}> {r.unit}</Text> : null}
                  </Text>
                  <Text style={styles.tileLabel}>{r.label}</Text>
                </View>
              ))}
            </View>
            <Text style={[type.small, { color: colors.textMuted }]}>Every day. Training days and rest days are the same, so it’s easy to follow.</Text>
            <NumbersLink label="Weight changed? Update your numbers" />
          </>
        ) : checkIn?.weight !== undefined ? (
          <NumbersLink label="Want exact calories and macros? Add your weight" />
        ) : (
          <View style={styles.getNumbers}>
            <Text style={type.heading}>Get your exact numbers</Text>
            <Text style={[type.body, { color: colors.textMuted }]}>
              A minute of questions, and you get your daily calories, protein, carbs and fat, worked out for your goal.
            </Text>
            <Button label="Get my numbers" icon="calculator-outline" onPress={toNumbers} />
          </View>
        )}
        {!macros && diet.proteinTarget ? <Target icon="barbell-outline" label="Protein" value={diet.proteinTarget} /> : null}
        {diet.waterTarget ? <Target icon="water-outline" label="Water" value={diet.waterTarget} /> : null}
      </Card>

      {/* ── Food list ── */}
      {shownGroup ? (
        <>
          <SectionLabel>Food list</SectionLabel>
          <Card style={{ gap: space.md }}>
            <Segmented options={foods.map((g) => ({ value: g.group, label: SHORT[g.group] ?? g.group }))} value={shownGroup.group} onChange={setGroup} />
            <Text style={[type.small, { color: colors.textMuted }]}>{shownGroup.why}</Text>
            {shownGroup.items.map((item) => (
              <FoodRow key={item.name} item={item} lead={shownGroup.group} />
            ))}
            <Text style={[type.small, { color: colors.textFaint }]}>Numbers are per serving and rounded. The label on the pack wins.</Text>
          </Card>
        </>
      ) : null}

      {/* ── Meal days ── */}
      <SectionLabel>Meal ideas</SectionLabel>
      <Card style={{ gap: space.md }}>
        {shownDay.meals.map((m) => (
          <View key={m.meal + m.idea} style={styles.mealRow}>
            <Text style={styles.mealName}>{m.meal}</Text>
            <View style={{ flex: 1 }}>
              <Text style={type.body}>{m.idea}</Text>
              {m.protein ? <Text style={[type.small, { color: colors.textFaint }]}>~{m.protein} g protein</Text> : null}
            </View>
          </View>
        ))}
        {protein ? (
          <Text style={[type.small, { color: colors.accent }]}>
            About {protein} g of protein from these meals{macros ? ` (your target is ${macros.protein} g)` : ''}
          </Text>
        ) : null}
        {shownDay.topUp?.length ? (
          <View style={styles.topUp}>
            <Text style={type.label}>To hit {macros?.protein} g today, add:</Text>
            {shownDay.topUp.map((t) => (
              <View key={t} style={styles.ruleRow}>
                <Ionicons name="add-circle-outline" size={16} color={colors.diet} style={{ marginTop: 2 }} />
                <Text style={[type.body, { flex: 1 }]}>{t}</Text>
              </View>
            ))}
            <Text style={[type.small, { color: colors.textFaint }]}>Then fill the rest of your carbs and fat from the food list.</Text>
          </View>
        ) : null}
        <Text style={[type.small, { color: colors.textFaint }]}>Swap in anything from the food list. Hitting your numbers matters more than the exact meals.</Text>
      </Card>

      {footNotes.length ? (
        <View style={{ gap: 6 }}>
          {footNotes.map((n) => (
            <Text key={n} style={[type.small, { color: colors.textFaint }]}>
              {n}
            </Text>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

/** One food: name and serving, the macro that matters for its group up front, the rest underneath. */
function FoodRow({ item, lead }: { item: FoodItem; lead: string }) {
  const main =
    lead === 'Protein'
      ? { n: item.protein, l: 'protein' }
      : lead === 'Healthy fats'
        ? { n: item.fat, l: 'fat' }
        : lead === 'Carbs' || lead === 'Fruit'
          ? { n: item.carbs, l: 'carbs' }
          : null;
  const rest = [
    main?.l !== 'protein' && `${item.protein} g protein`,
    main?.l !== 'carbs' && `${item.carbs} g carbs`,
    main?.l !== 'fat' && `${item.fat} g fat`,
    `${item.calories} cal`,
  ].filter(Boolean);
  return (
    <View style={styles.foodRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.body, { fontWeight: '700' }]}>
          {item.name} <Text style={{ color: colors.textFaint, fontWeight: '400' }}>· {item.serving}</Text>
        </Text>
        <Text style={[type.small, { color: colors.textMuted }]}>{rest.join(' · ')}</Text>
        {item.note ? <Text style={[type.small, { color: colors.textFaint }]}>{item.note}</Text> : null}
      </View>
      {main ? (
        <View style={styles.foodMain}>
          <Text style={styles.foodMainValue}>{main.n} g</Text>
          <Text style={styles.foodMainLabel}>{main.l}</Text>
        </View>
      ) : null}
    </View>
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
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.md, gap: 2 },
  tileValue: { fontSize: 26, fontWeight: '800' },
  tileUnit: { fontSize: 15, fontWeight: '600' },
  tileLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  getNumbers: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mealRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  mealName: { width: 74, color: colors.textMuted, fontSize: 13, fontWeight: '600', marginTop: 2 },
  topUp: { gap: 8, padding: space.md, borderRadius: radius.md, backgroundColor: colors.successSoft },
  foodRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border },
  foodMain: { alignItems: 'flex-end', minWidth: 58 },
  foodMainValue: { color: colors.diet, fontSize: 17, fontWeight: '800' },
  foodMainLabel: { color: colors.textFaint, fontSize: 11 },
});

/** Locked on plans without diet. */
export default function DietScreen() {
  const { can } = useStore();
  return can('diet') ? <DietScreenUnlocked /> : <LockedScreen feature="diet" eyebrow="My Plan" title="Diet" />;
}
