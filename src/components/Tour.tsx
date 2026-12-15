import { Ionicons } from '@expo/vector-icons';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { markTourSeen, onStartTour, tourSeen, tourStepsFor } from '../lib/tour';
import { Button, type IconName } from './ui';

const TAB_PATHS = ['/', '/plan', '/ranks', '/community', '/profile'];
const TAB_COUNT = 5;
const ARROW = 10;

type Phase = 'checking' | 'ask' | 'tour' | 'done';

/**
 * The first time someone lands in the app: "Want a tour?". The tour is a card
 * above the tab bar that points at each tab (and the coach button) while that
 * tab is open behind it. Mounted once in the root layout; replay with startTour().
 */
export function Tour() {
  const { user, can } = useStore();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const userId = user?.id;

  const [phase, setPhase] = useState<Phase>('checking');
  const [step, setStep] = useState(0);
  const [checkedFor, setCheckedFor] = useState<string | undefined>(undefined);

  // A different account on this device starts fresh (compared during render).
  if (checkedFor !== userId) {
    setCheckedFor(userId);
    setPhase('checking');
  }

  useEffect(() => {
    if (!userId) return;
    let live = true;
    tourSeen(userId).then((seen) => {
      if (live) setPhase((p) => (p === 'checking' ? (seen ? 'done' : 'ask') : p));
    });
    return () => {
      live = false;
    };
  }, [userId]);

  useEffect(
    () =>
      onStartTour(() => {
        setStep(0);
        setPhase('tour');
        router.navigate('/' as Href);
      }),
    []
  );

  const steps = tourStepsFor(can);
  if (!userId || phase === 'checking' || phase === 'done') return null;
  // Wait until they're on a tab (not in the middle of a check-in or a modal).
  if (phase === 'ask' && !TAB_PATHS.includes(pathname)) return null;

  const tabBar = Platform.OS === 'web' ? 62 : 49 + insets.bottom;

  const finish = () => {
    if (userId) markTourSeen(userId);
    setPhase('done');
  };
  const go = (i: number) => {
    const s = steps[i];
    setStep(i);
    if (s?.path && s.path !== pathname) router.navigate(s.path as Href);
  };

  if (phase === 'ask') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.dimAll]}>
        <View style={styles.askCard} accessibilityRole="alert">
          <Text style={{ fontSize: 40, textAlign: 'center' }}>👻</Text>
          <Text style={[type.title, { textAlign: 'center' }]}>Welcome to Phantom Labs</Text>
          <Text style={[type.body, { textAlign: 'center', color: colors.textMuted }]}>
            Want a quick tour of how everything works? It takes about a minute.
          </Text>
          <Button
            label="Show me around"
            icon="compass-outline"
            onPress={() => {
              if (userId) markTourSeen(userId);
              setPhase('tour');
              go(0);
            }}
          />
          <Button label="I’ll explore on my own" variant="ghost" onPress={finish} />
          <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>You can replay it any time from the You tab.</Text>
        </View>
      </View>
    );
  }

  const i = Math.min(step, steps.length - 1);
  const s = steps[i];
  const last = i === steps.length - 1;

  // Where the arrow points, and how high the card sits.
  let arrowX: number | null = null;
  let bottom = tabBar + ARROW + 4;
  let ring: { right: number; bottom: number; size: number } | null = null;
  if (typeof s.target === 'number') {
    arrowX = ((s.target + 0.5) * width) / TAB_COUNT;
  } else if (s.target === 'coach') {
    const fabBottom = tabBar + 16;
    ring = { right: 16 - 6, bottom: fabBottom - 6, size: 58 + 12 };
    arrowX = width - 16 - 29;
    bottom = fabBottom + 58 + ARROW + 10;
  } else {
    bottom = tabBar + 16;
  }
  const cardLeft = space.lg;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 20 }]} pointerEvents="box-none">
      {/* Dim the screen but leave the tab bar bright, so the tab being shown stands out. */}
      <Pressable style={[styles.dim, { bottom: tabBar }]} onPress={() => {}} accessible={false} />
      {ring ? (
        <View
          pointerEvents="none"
          style={[styles.ring, { right: ring.right, bottom: ring.bottom, width: ring.size, height: ring.size, borderRadius: ring.size / 2 }]}
        />
      ) : null}

      <View style={[styles.card, { left: cardLeft, right: space.lg, bottom }]}>
        <View style={styles.cardTop}>
          <Text style={[type.label, { color: colors.accent }]}>{`${i + 1} of ${steps.length}`}</Text>
          {!last ? (
            <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="Skip tour" hitSlop={10}>
              <Text style={[type.small, { color: colors.textMuted, fontWeight: '600' }]}>Skip</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.titleRow}>
          <Ionicons name={s.icon as IconName} size={22} color={colors.accent} />
          <Text style={[type.title, { flex: 1 }]}>{s.title}</Text>
        </View>
        <View style={{ gap: 8 }}>
          {s.lines.map((l) => (
            <View key={l} style={styles.line}>
              <View style={styles.bullet} />
              <Text style={[type.body, { flex: 1 }]}>{l}</Text>
            </View>
          ))}
        </View>
        <View style={styles.buttons}>
          {i > 0 ? (
            <View style={{ flex: 1 }}>
              <Button label="Back" variant="ghost" onPress={() => go(i - 1)} />
            </View>
          ) : null}
          <View style={{ flex: 2 }}>
            <Button
              label={last ? 'Let’s go' : 'Next'}
              icon={last ? 'flash' : undefined}
              onPress={() => {
                if (last) {
                  finish();
                  router.navigate('/' as Href);
                } else go(i + 1);
              }}
            />
          </View>
        </View>
        {arrowX !== null ? (
          <View pointerEvents="none" style={[styles.arrow, { left: Math.max(12, Math.min(arrowX - cardLeft - ARROW, width - 2 * space.lg - 2 * ARROW - 12)) }]} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dimAll: { backgroundColor: 'rgba(3, 6, 18, 0.75)', zIndex: 20, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(3, 6, 18, 0.6)' },
  askCard: {
    width: '100%',
    maxWidth: 420,
    gap: space.md,
    padding: space.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surfaceRaised,
  },
  card: {
    position: 'absolute',
    maxWidth: 520,
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surfaceRaised,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 12,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 8 },
  buttons: { flexDirection: 'row', gap: space.sm },
  arrow: {
    position: 'absolute',
    bottom: -ARROW,
    width: 0,
    height: 0,
    borderLeftWidth: ARROW,
    borderRightWidth: ARROW,
    borderTopWidth: ARROW,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.primary,
  },
  ring: { position: 'absolute', borderWidth: 3, borderColor: colors.gold },
});
