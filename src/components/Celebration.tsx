import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { badgeFor, type Badge } from '../lib/badges';
import { dayKey } from '../lib/dates';
import { bigWinFeel } from '../lib/feel';
import { needText, unlockedGear, type GearItem } from '../lib/gear';
import { LOCK_IN_XP } from '../lib/lockIn';
import { rankFor, type Rank } from '../lib/ranks';
import { useStore } from '../lib/store';
import { colors, gradients, radius, space, type } from '../lib/theme';
import { XP_PERFECT_DAY } from '../lib/types';
import { BOSS_REWARD, bossAt, onBossBeaten } from '../lib/path';
import { BossArt, Ghost } from './PathArt';
import { RankIcon } from './RankIcon';
import { Ionicons } from '@expo/vector-icons';
import { Button, GradientCard } from './ui';

type Win = ({ kind: 'perfect'; streak: number } | { kind: 'rank'; rank: Rank } | { kind: 'badge'; badge: Badge } | { kind: 'boss'; beaten: number } | { kind: 'gear'; gear: GearItem } | { kind: 'lockin' }) & {
  /** Badges and gear unlocked at the same moment, shown on the same card. */
  also?: Badge[];
  gearToo?: GearItem[];
};

/** The big ones come with a card to post. */
function cardFor(win: Win): Href | null {
  if (win.kind === 'rank') return '/recap?card=rank';
  if (win.kind === 'boss') return `/recap?card=boss&n=${win.beaten}`;
  if (win.kind === 'lockin') return '/recap?card=lockin';
  return null;
}

/**
 * Watches for big moments anywhere in the app (every habit done today, a new
 * rank, a new badge) and celebrates them with confetti and a buzz. Mounted once in the root
 * layout. It only reacts to changes while the app is open, so reopening the
 * app never replays an old celebration.
 */
export function Celebrations() {
  const { habits, totalXp, streak, badges, user, ghost, wear, lockIn } = useStore();
  const [queue, setQueue] = useState<Win[]>([]);
  const win = queue[0] ?? null;
  const close = () => setQueue((q) => q.slice(1));
  // Sharing one win? The next pop-up waits until they're back.
  const sharing = usePathname() === '/recap';
  const today = dayKey();
  const doneToday = habits.filter((h) => h.completions.includes(today)).length;
  const allDone = habits.length > 0 && doneToday === habits.length;
  const rank = rankFor(totalXp);
  const badgeKey = badges.join(',');
  // Null until gear has loaded, so loading it is never mistaken for unlocking it.
  const gearKey = ghost ? unlockedGear(ghost.counts).map((g) => g.id).join(',') : null;
  const lockIns = lockIn?.finished ?? null;

  // What we saw last render. Compared during render (not in an effect) so a
  // change is noticed exactly once.
  type Seen = { user?: string; allDone: boolean; rankTier: number; badges: string; gear: string | null; lockIns: number | null };
  const [seen, setSeen] = useState<Seen | null>(null);
  const now: Seen = { user: user?.id, allDone, rankTier: rank.tier, badges: badgeKey, gear: gearKey, lockIns };
  if (!seen || seen.user !== now.user || seen.allDone !== allDone || seen.rankTier !== rank.tier || seen.badges !== badgeKey || seen.gear !== gearKey || seen.lockIns !== lockIns) {
    setSeen(now);
    // First load or new account: just remember.
    if (seen && seen.user === now.user) {
      const wins: Win[] = [];
      if (lockIns !== null && seen.lockIns !== null && lockIns > seen.lockIns) wins.push({ kind: 'lockin' });
      if (rank.tier > seen.rankTier) wins.push({ kind: 'rank', rank });
      else if (allDone && !seen.allDone) wins.push({ kind: 'perfect', streak: streak.days });
      const had = seen.badges.split(',');
      const fresh = badges.filter((k) => !had.includes(k)).flatMap((k) => badgeFor(k) ?? []);
      if (fresh.length) {
        // One card per moment: new badges join a celebration that's already up
        // (badges arrive a moment after the win that earned them).
        if (wins.length) wins[0].also = fresh;
        else if (queue.length) setQueue((q) => q.map((w, i) => (i === q.length - 1 ? { ...w, also: [...(w.also ?? []), ...fresh] } : w)));
        else wins.push({ kind: 'badge', badge: fresh[0], also: fresh.slice(1) });
      }
      const hadGear = seen.gear?.split(',');
      const freshGear = ghost && hadGear ? unlockedGear(ghost.counts).filter((g) => !hadGear.includes(g.id)) : [];
      if (freshGear.length) {
        if (wins.length) wins[0].gearToo = freshGear;
        else if (queue.length) setQueue((q) => q.map((w, i) => (i === q.length - 1 ? { ...w, gearToo: [...(w.gearToo ?? []), ...freshGear] } : w)));
        else wins.push({ kind: 'gear', gear: freshGear[0], gearToo: freshGear.slice(1) });
      }
      if (wins.length) setQueue((q) => [...q, ...wins]);
    }
  }

  // The path on Track says when a boss goes down.
  useEffect(() => onBossBeaten((beaten) => setQueue((q) => [...q, { kind: 'boss', beaten }])), []);

  useEffect(() => {
    if (win && !sharing) bigWinFeel();
  }, [win, sharing]);

  if (!win || sharing) return null;
  const newGear = win.kind === 'gear' ? win.gear : win.gearToo?.[0];
  const card = cardFor(win);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close celebration">
        <Confetti key={queue.length} />
        <Pressable onPress={() => {}} style={{ width: '100%', maxWidth: 380 }}>
          <GradientCard colors={win.kind === 'perfect' ? gradients.quest : gradients.hero} style={styles.card}>
            {win.kind === 'rank' ? (
              <>
                {/* Wrapped: on the web a bare <svg> would paint under the gradient. */}
                <View>
                  <RankIcon rank={win.rank} size={88} />
                </View>
                <Text style={styles.kicker}>New rank</Text>
                <Text style={styles.big}>{win.rank.name}</Text>
                <Text style={styles.body}>You earned this one. Keep stacking days.</Text>
              </>
            ) : win.kind === 'boss' ? (
              <>
                <View>
                  <BossArt boss={bossAt(win.beaten - 1)} size={104} awake={false} />
                </View>
                <Text style={styles.kicker}>Boss beaten · +{BOSS_REWARD} XP</Text>
                <Text style={styles.big}>You beat {bossAt(win.beaten - 1).name}!</Text>
                <Text style={styles.body}>A new path is open. Next up: {bossAt(win.beaten).name}.</Text>
              </>
            ) : win.kind === 'lockin' ? (
              <>
                <Text style={{ fontSize: 64 }}>🔒</Text>
                <Text style={styles.kicker}>Lock In finished · +{LOCK_IN_XP} XP</Text>
                <Text style={styles.big}>30 for 30!</Text>
                <Text style={styles.body}>Thirty days of doing what you said you’d do. That’s who you are now.</Text>
              </>
            ) : win.kind === 'gear' ? (
              <>
                <View>
                  <Ghost size={130} color={rank.color} outfit={{ ...ghost?.outfit, [win.gear.slot]: win.gear.id }} />
                </View>
                <Text style={styles.kicker}>Gear unlocked</Text>
                <Text style={styles.big}>{win.gear.name}</Text>
                <Text style={styles.body}>{needText(win.gear)}: done. Your ghost earned it.</Text>
              </>
            ) : win.kind === 'badge' ? (
              <>
                <View style={[styles.badgeCircle, { backgroundColor: win.badge.color }]}>
                  <Ionicons name={win.badge.icon} size={44} color="#0A1024" />
                </View>
                <Text style={styles.kicker}>Badge unlocked</Text>
                <Text style={styles.big}>{win.badge.title}</Text>
                <Text style={styles.body}>{win.badge.how}. It’s on your profile now.</Text>
              </>
            ) : (
              <>
                <Text style={{ fontSize: 64 }}>🏆</Text>
                <Text style={styles.kicker}>Perfect day</Text>
                <Text style={styles.big}>+{XP_PERFECT_DAY} XP bonus</Text>
                <Text style={styles.body}>
                  Every habit done today.{win.streak > 1 ? ` That’s a ${win.streak}-day streak 🔥` : ' Do it again tomorrow to start a streak 🔥'}
                </Text>
              </>
            )}
            {win.also?.length ? (
              <View style={styles.also}>
                {win.also.map((b) => (
                  <View key={b.key} style={styles.alsoRow}>
                    <View style={[styles.alsoIcon, { backgroundColor: b.color }]}>
                      <Ionicons name={b.icon} size={14} color="#0A1024" />
                    </View>
                    <Text style={styles.alsoText}>Badge unlocked: {b.title}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {win.gearToo?.length ? (
              <View style={styles.also}>
                {win.gearToo.map((g) => (
                  <View key={g.id} style={styles.alsoRow}>
                    <View>
                      <Ghost size={34} color={rank.color} outfit={{ [g.slot]: g.id }} />
                    </View>
                    <Text style={styles.alsoText}>Gear unlocked: {g.name}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={{ alignSelf: 'stretch', marginTop: space.sm, gap: space.sm }}>
              {newGear ? (
                <Button
                  label={`Wear the ${newGear.name.toLowerCase()}`}
                  icon="shirt"
                  onPress={() => {
                    wear(newGear.slot, newGear.id).catch(() => {});
                    close();
                  }}
                />
              ) : null}
              {card ? (
                <Button
                  label="Share it"
                  icon="share-social"
                  onPress={() => {
                    close();
                    router.push(card);
                  }}
                />
              ) : null}
              {newGear || card ? (
                <Pressable onPress={close} style={styles.later} accessibilityRole="button" accessibilityLabel="Let’s go">
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Let’s go</Text>
                </Pressable>
              ) : (
                <Button label="Let’s go" onPress={close} />
              )}
            </View>
          </GradientCard>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** A fixed "random" number in 0..1 for piece i, so the burst is the same every render. */
function rnd(i: number, k: number): number {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const CONFETTI = [colors.gold, colors.primary, colors.looks, colors.diet, colors.gym, colors.sleep, '#FFFFFF'];

/** A one-shot burst of falling confetti. */
function Confetti() {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        x: rnd(i, 1) * width,
        drift: (rnd(i, 2) - 0.5) * 120,
        delay: rnd(i, 3) * 400,
        spin: (rnd(i, 4) > 0.5 ? 1 : -1) * (360 + rnd(i, 5) * 360),
        size: 6 + rnd(i, 6) * 6,
        duration: 1800 + rnd(i, 7) * 900,
        color: CONFETTI[i % CONFETTI.length],
        fall: new Animated.Value(0),
      })),
    [width]
  );
  useEffect(() => {
    Animated.parallel(
      pieces.map((p) =>
        Animated.timing(p.fall, {
          toValue: 1,
          duration: p.duration,
          delay: p.delay,
          easing: Easing.out(Easing.quad),
          useNativeDriver: Platform.OS !== 'web',
        })
      )
    ).start();
  }, [pieces]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.x,
            top: -20,
            width: p.size,
            height: p.size * 1.6,
            borderRadius: 2,
            backgroundColor: p.color,
            opacity: p.fall.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: p.fall.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.9] }) },
              { translateX: p.fall.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: p.fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5, 8, 20, 0.75)', alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: { alignItems: 'center', padding: space.xl, gap: space.sm, borderRadius: radius.lg },
  kicker: { ...type.label, color: 'rgba(255,255,255,0.85)', marginTop: space.sm },
  big: { ...type.display, color: '#fff', textAlign: 'center' },
  body: { ...type.body, color: 'rgba(255,255,255,0.92)', textAlign: 'center' },
  later: { alignItems: 'center', paddingVertical: 10 },
  also: { alignSelf: 'stretch', gap: 6, backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: radius.md, padding: space.sm },
  alsoRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  alsoIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  alsoText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  badgeCircle: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: 'rgba(255,255,255,0.8)' },
});
