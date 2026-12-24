import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ghost } from '../components/PathArt';
import { BackHeader, ProgressBar, Screen, SectionLabel } from '../components/ui';
import { tapFeel, winFeel } from '../lib/feel';
import { GEAR, gearById, isUnlocked, needText, SLOTS, unlockedGear, type GearItem } from '../lib/gear';
import { rankFor } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

/** Dress your ghost with the gear you've unlocked. Tap something locked to try it on. */
export default function GhostPage() {
  const { ghost, totalXp, wear } = useStore();
  const [trying, setTrying] = useState<string | null>(null);
  const [error, setError] = useState('');
  const color = rankFor(totalXp).color;

  if (!ghost) {
    return (
      <Screen>
        <BackHeader eyebrow="Your ghost" title="Gear" />
        <Text style={type.body}>Ghost gear is coming soon.</Text>
      </Screen>
    );
  }

  const { counts, outfit } = ghost;
  const tried = gearById(trying);
  const shown = tried ? { ...outfit, [tried.slot]: tried.id } : outfit;
  const unlocked = unlockedGear(counts).length;

  function tap(g: GearItem) {
    setError('');
    if (!isUnlocked(g, counts)) {
      tapFeel();
      return setTrying(trying === g.id ? null : g.id);
    }
    setTrying(null);
    const on = outfit[g.slot] === g.id;
    if (on) tapFeel();
    else winFeel();
    wear(g.slot, on ? null : g.id).catch((e) => setError(errorText(e)));
  }

  return (
    <Screen>
      <BackHeader eyebrow="Your ghost" title="Gear" right={<Text style={[type.small, { fontWeight: '700' }]}>{unlocked} of {GEAR.length} unlocked</Text>} />

      <View style={[styles.stage, { borderColor: soft(color, 0.5) }]}>
        <View accessibilityLabel="Your ghost">
          <Ghost size={190} color={color} outfit={shown} />
        </View>
        {tried ? (
          <Text style={[type.body, { textAlign: 'center' }]}>
            Trying on the <Text style={{ fontWeight: '800' }}>{tried.name}</Text>. {needText(tried)} to keep it.
          </Text>
        ) : (
          <Text style={[type.small, { textAlign: 'center' }]}>Your ghost shows next to your name in chat, crews and leaderboards.</Text>
        )}
      </View>
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}

      {SLOTS.map(({ slot, title }) => (
        <View key={slot} style={{ gap: space.sm }}>
          <SectionLabel>{title}</SectionLabel>
          <View style={styles.grid}>
            {GEAR.filter((g) => g.slot === slot).map((g) => {
              const open = isUnlocked(g, counts);
              const on = outfit[slot] === g.id;
              return (
                <Pressable
                  key={g.id}
                  onPress={() => tap(g)}
                  style={({ pressed }) => [styles.item, on && { borderColor: colors.success, backgroundColor: colors.successSoft }, trying === g.id && { borderColor: colors.gold }, pressed && { opacity: 0.8 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${g.name}, ${on ? 'wearing it' : open ? 'unlocked' : `locked: ${needText(g)}`}`}
                >
                  <View style={{ opacity: open ? 1 : 0.45 }}>
                    <Ghost size={64} color={color} outfit={{ [slot]: g.id }} />
                  </View>
                  <Text style={styles.name} numberOfLines={1}>
                    {g.name}
                  </Text>
                  {open ? (
                    <Text style={[styles.sub, { color: on ? colors.success : colors.accent }]}>{on ? 'Wearing' : 'Tap to wear'}</Text>
                  ) : (
                    <>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Ionicons name="lock-closed" size={10} color={colors.textMuted} />
                        <Text style={[styles.sub, { flexShrink: 1 }]} numberOfLines={1}>
                          {needText(g)}
                        </Text>
                      </View>
                      <View style={{ alignSelf: 'stretch' }}>
                        <ProgressBar value={counts[g.need] / g.amount} color={colors.gold} height={4} />
                      </View>
                    </>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      <Text style={[type.small, { textAlign: 'center' }]}>A perfect day is every habit done. Gear is only ever earned, never sold.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, backgroundColor: colors.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  item: {
    // Three across on a phone.
    flexBasis: '31%',
    flexGrow: 1,
    maxWidth: 160,
    alignItems: 'center',
    gap: 4,
    padding: space.sm,
    paddingBottom: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  name: { color: colors.text, fontSize: 13, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 11 },
});
