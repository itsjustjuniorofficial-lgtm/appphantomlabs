import { router, usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { onCelebrate, type Win } from '../lib/celebrate';
import { FIRST_XP } from '../lib/challenges';
import { bigWinFeel } from '../lib/feel';
import { rankFor } from '../lib/ranks';
import { useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { Ghost } from './Ghost';
import { RankIcon } from './RankIcon';
import { Button } from './ui';

/**
 * Big moments: you finished a challenge, or reached a new rank. Confetti and a
 * buzz, from anywhere in the app. Mounted once in the root layout.
 */
export function Celebrations() {
  const { totalXp, user } = useStore();
  const [queue, setQueue] = useState<Win[]>([]);
  const win = queue[0] ?? null;
  const close = () => setQueue((q) => q.slice(1));
  // Sharing one win? The next pop-up waits until they're back.
  const sharing = usePathname() === '/share';
  const rank = rankFor(totalXp);

  // What we saw last render, compared during render (not in an effect) so a new
  // rank is noticed exactly once, and never just from opening the app.
  const [seen, setSeen] = useState({ user: user?.id, tier: rank.tier });
  if (seen.user !== user?.id || seen.tier !== rank.tier) {
    setSeen({ user: user?.id, tier: rank.tier });
    if (seen.user && seen.user === user?.id && rank.tier > seen.tier) setQueue((q) => [...q, { kind: 'rank', rank }]);
  }
  useEffect(() => onCelebrate((w) => setQueue((q) => [...q, w])), []);
  useEffect(() => {
    if (win && !sharing) bigWinFeel();
  }, [win, sharing]);

  if (!win || sharing) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close celebration">
        <Confetti key={queue.length} />
        <Pressable onPress={() => {}} style={styles.card}>
          {win.kind === 'rank' ? (
            <>
              <RankIcon rank={win.rank} size={96} />
              <Text style={styles.big}>{win.rank.name}</Text>
              <Text style={styles.body}>New rank. You earned it.</Text>
            </>
          ) : (
            <>
              <Ghost size={84} />
              <Text style={styles.big}>{win.title}</Text>
              <Text style={styles.body}>{win.people < 2 ? 'Done.' : win.first ? `Done, and you were first. +${FIRST_XP} XP extra.` : 'Done. Your friends can see it.'}</Text>
            </>
          )}
          <View style={{ alignSelf: 'stretch', marginTop: space.md, gap: space.sm }}>
            <Button
              label="Share it"
              icon="share-outline"
              onPress={() => {
                close();
                router.push(win.kind === 'rank' ? '/share' : { pathname: '/share', params: { c: win.id } });
              }}
            />
            <Button label="Keep going" variant="ghost" onPress={close} />
          </View>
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

const CONFETTI = [colors.text, colors.accent, colors.textMuted];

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
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.8)', alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: space.sm,
    padding: space.xl,
    paddingTop: space.xxl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  big: { ...type.display, textAlign: 'center', marginTop: space.md },
  body: { ...type.body, color: colors.textMuted, textAlign: 'center' },
});
