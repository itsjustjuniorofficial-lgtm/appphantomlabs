import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type Svg from 'react-native-svg';
import { LockedScreen } from '../components/Locked';
import { CARD_H, CARD_SCALE, CARD_W, ShareCard, type CardData } from '../components/ShareCard';
import { Button, Chip, Screen } from '../components/ui';
import { addDays, dayKey } from '../lib/dates';
import { winFeel } from '../lib/feel';
import { lockInView } from '../lib/lockIn';
import { bossAt } from '../lib/path';
import { rankFor } from '../lib/ranks';
import { sharePng } from '../lib/shareImage';
import { useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';
import { weekStats } from '../lib/weekly';

const shortDay = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

const TITLES: Record<CardData['card'], string> = { week: 'Your week', rank: 'Your rank', boss: 'Boss beaten', lockin: 'Your Lock In' };
const CAPTIONS: Record<CardData['card'], string> = {
  week: 'My week on Phantom Labs 🔥',
  rank: 'Ranked up on Phantom Labs 🏅',
  boss: 'Boss beaten on Phantom Labs 💀',
  lockin: 'Locked in with Phantom Labs 🔒',
};

/**
 * A tall card for TikTok, Reels and Stories. /recap is your week;
 * /recap?card=rank, ?card=lockin and ?card=boss&n=3 (your 3rd boss) are the wins.
 */
export default function ShareScreen() {
  const params = useLocalSearchParams<{ card?: string; n?: string }>();
  const { user, habits, xpLog, workouts, quest, streak, badges, totalXp, ghost, lockIn, can } = useStore();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const svg = useRef<Svg>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | string>('idle');

  const today = new Date();
  const lock = lockInView(lockIn, habits, dayKey(today));
  const boss = Math.max(1, Number(params.n) || 0);
  const asked = params.card === 'rank' || params.card === 'boss' || (params.card === 'lockin' && lock.state !== 'none') ? params.card : 'week';
  // Which one is up. You can switch between the ones that are yours right now.
  const [picked, setPicked] = useState<CardData['card']>(asked);

  if (picked === 'week' && !can('recap')) return <LockedScreen feature="recap" title="Your week" />;

  const from = dayKey(addDays(today, -6));
  const stats = weekStats(habits, xpLog, today);
  const data: CardData =
    picked === 'rank'
      ? { card: 'rank', totalXp, fresh: params.card === 'rank' }
      : picked === 'boss'
        ? { card: 'boss', boss: bossAt(boss - 1), beaten: boss }
        : picked === 'lockin'
          ? { card: 'lockin', filled: lock.filled }
          : {
              card: 'week',
              week: {
                dates: `${shortDay(addDays(today, -6))} – ${shortDay(today)}`,
                xp: stats.xp,
                streak: streak.days,
                habitsPct: habits.length ? Math.round(stats.completionRate * 100) : null,
                workouts: workouts.filter((w) => w.day >= from).length,
                badges: badges.length,
                questDone: !!quest?.completedAt && dayKey(new Date(quest.completedAt)) >= from,
              },
            };
  const choices: { card: CardData['card']; label: string }[] = [
    ...(params.card === 'boss' ? [{ card: 'boss' as const, label: 'Boss' }] : []),
    ...(can('recap') ? [{ card: 'week' as const, label: 'My week' }] : []),
    { card: 'rank', label: 'My rank' },
    ...(lock.state !== 'none' ? [{ card: 'lockin' as const, label: 'Lock In' }] : []),
  ];

  // The whole card and the button fit on the screen together.
  const shown = Math.min(screenW - space.xl * 2, 380, ((screenH - 330) * CARD_W) / CARD_H);

  function share() {
    if (!svg.current) return;
    setState('busy');
    svg.current.toDataURL(
      async (base64) => {
        try {
          await sharePng(base64, `phantom-${picked}-${user?.username ?? 'me'}.png`, CAPTIONS[picked]);
          winFeel();
          setState('done');
        } catch (e) {
          // Closing the share sheet isn't an error.
          setState(e instanceof Error && e.name === 'AbortError' ? 'idle' : 'Couldn’t share the image. Try a screenshot instead.');
        }
      },
      { width: CARD_W * CARD_SCALE, height: CARD_H * CARD_SCALE }
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[type.title, { flex: 1 }]}>{TITLES[picked]}</Text>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/profile'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
      </View>

      {choices.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {choices.map((c) => (
            <Chip
              key={c.card}
              label={c.label}
              selected={picked === c.card}
              onPress={() => {
                setPicked(c.card);
                setState('idle');
              }}
            />
          ))}
        </View>
      ) : null}

      <View style={{ alignItems: 'center' }}>
        <View style={styles.cardShadow}>
          <View style={{ borderRadius: 24, overflow: 'hidden' }}>
            <ShareCard key={picked} ref={svg} data={data} username={user?.username ?? ''} rank={rankFor(totalXp)} outfit={ghost?.outfit} width={shown} />
          </View>
        </View>
      </View>

      <Button label={state === 'busy' ? 'Getting it ready…' : 'Share it'} icon="share-social" disabled={state === 'busy'} onPress={share} />
      {state === 'done' ? (
        <Text style={[type.small, { textAlign: 'center', color: colors.success }]}>Shared. Tag your friends and make them keep up 🔥</Text>
      ) : state !== 'idle' && state !== 'busy' ? (
        <Text style={[type.small, { textAlign: 'center', color: colors.danger }]}>{state}</Text>
      ) : (
        <Text style={[type.small, { textAlign: 'center' }]}>Made for TikTok, Reels and Stories. It never shows your weight, your photos or your habits’ names.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardShadow: {
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
});
