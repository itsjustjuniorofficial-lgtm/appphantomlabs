import { Ionicons } from '@expo/vector-icons';
import { LockedScreen } from '../components/Locked';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { BackHeader, Button, Card, Chip, Screen, SectionLabel } from '../components/ui';
import * as api from '../lib/api';
import type { ProgressKind, ProgressPhoto } from '../lib/api';
import { confirmAsk } from '../lib/confirm';
import { ageOn } from '../lib/dates';
import { winFeel } from '../lib/feel';
import { pickProgressPhoto } from '../lib/photos';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';

const KIND_LABEL: Record<ProgressKind, string> = { face: 'Face', physique: 'Body', other: 'Outfit / other' };

/** "Mar 4" or "Mar 4, 2025" when it's not this year. */
function niceDay(day: string) {
  const d = new Date(day + 'T12:00:00');
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

/**
 * Private progress photos: a timeline and a before/after slider. Only you can
 * see them (not friends, not anyone else).
 */
function ProgressScreenUnlocked() {
  const { user, refreshSocial } = useStore();
  const adult = user ? ageOn(user.birthdate) >= 18 : false;
  const kinds: ProgressKind[] = adult ? ['face', 'physique', 'other'] : ['face', 'other'];

  const [photos, setPhotos] = useState<ProgressPhoto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<ProgressKind>('face');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<ProgressPhoto | null>(null);
  const [pick, setPick] = useState<{ before?: string; after?: string }>({});

  const load = useCallback(async () => {
    try {
      setError(null);
      setPhotos(await api.loadProgressPhotos());
    } catch (e) {
      setError(errorText(e));
      setPhotos([]);
    }
  }, []);
  useEffect(() => {
    api.loadProgressPhotos().then(setPhotos, (e) => {
      setError(errorText(e));
      setPhotos([]);
    });
  }, []);

  const list = useMemo(() => (photos ?? []).filter((p) => p.kind === kind), [photos, kind]);
  const before = list.find((p) => p.id === pick.before) ?? list[0];
  const after = list.find((p) => p.id === pick.after) ?? list[list.length - 1];

  /** Use a photo as "before" or "after", keeping before earlier than after. */
  function use(p: ProgressPhoto, as: 'before' | 'after') {
    const other = as === 'before' ? after : before;
    const flip = other && (as === 'before' ? p.day > other.day : p.day < other.day);
    if (as === 'before') setPick(flip ? { before: other.id, after: p.id } : { before: p.id, after: after?.id });
    else setPick(flip ? { before: p.id, after: other.id } : { before: before?.id, after: p.id });
    setOpen(null);
  }

  async function add(from: 'camera' | 'library') {
    if (!user) return;
    const res = await pickProgressPhoto(from);
    if (!res) return;
    if ('error' in res) return setError(res.error);
    setBusy(true);
    setError(null);
    try {
      await api.addProgressPhoto(user.id, res.uri, kind);
      winFeel();
      setPick({});
      await load();
      refreshSocial().catch(() => {});
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function remove(p: ProgressPhoto) {
    confirmAsk('Delete this photo?', 'It’s deleted for good.', 'Delete', async () => {
      setOpen(null);
      try {
        await api.deleteProgressPhoto(p);
        await load();
      } catch (e) {
        setError(errorText(e));
      }
    });
  }

  return (
    <Screen>
      <BackHeader eyebrow="Progress photos" title="Your glow-up" />

      <View style={styles.privacy}>
        <Ionicons name="lock-closed" size={16} color={colors.sleep} />
        <Text style={[type.small, { flex: 1 }]}>
          Only you can see these. Not friends, not anyone.
          {adult ? '' : ' Keep them clothed: face and outfit pics only.'} Same spot, same light, once a week works best.
        </Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {kinds.map((k) => (
          <Chip
            key={k}
            label={KIND_LABEL[k]}
            selected={kind === k}
            onPress={() => {
              setKind(k);
              setPick({});
            }}
          />
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button label="Take photo" icon="camera" disabled={busy} onPress={() => add('camera')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="From library" icon="images-outline" variant="ghost" disabled={busy} onPress={() => add('library')} />
        </View>
      </View>
      {busy ? <ActivityIndicator color={colors.primary} /> : null}
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}

      {photos === null ? <ActivityIndicator color={colors.primary} /> : null}

      {before && after && before.id !== after.id ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Before / after</SectionLabel>
          <Compare before={before} after={after} />
          <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>Drag the line to compare. Tap a photo below to pick others.</Text>
        </View>
      ) : photos && list.length === 1 ? (
        <Card style={{ alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 28 }}>📸</Text>
          <Text style={[type.small, { textAlign: 'center' }]}>Nice start. Add another next week and you’ll get a before/after slider.</Text>
        </Card>
      ) : null}

      {photos && !list.length ? (
        <Card style={{ alignItems: 'center', gap: space.sm }}>
          <Text style={{ fontSize: 36 }}>🪞</Text>
          <Text style={[type.heading, { textAlign: 'center' }]}>Day one starts now</Text>
          <Text style={[type.small, { textAlign: 'center' }]}>
            You see yourself every day, so you don’t notice change. Photos do. Take your first {KIND_LABEL[kind].toLowerCase()} photo.
          </Text>
        </Card>
      ) : null}

      {list.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{`Timeline · ${list.length}`}</SectionLabel>
          <View style={styles.grid}>
            {[...list].reverse().map((p) => (
              <Pressable key={p.id} onPress={() => setOpen(p)} style={styles.thumbWrap} accessibilityLabel={`Photo from ${niceDay(p.day)}`}>
                <Image source={{ uri: p.uri }} style={styles.thumb} />
                <Text style={styles.thumbDay}>{niceDay(p.day)}</Text>
                {p.id === before?.id || p.id === after?.id ? (
                  <Text style={styles.tag}>{p.id === before?.id ? 'Before' : 'After'}</Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {open ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setOpen(null)}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(null)} accessibilityLabel="Close photo">
            <Pressable onPress={() => {}} style={styles.viewer}>
              <Image source={{ uri: open.uri }} style={styles.big} resizeMode="contain" />
              <Text style={[type.heading, { textAlign: 'center' }]}>{niceDay(open.day)}</Text>
              {list.length > 1 ? (
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <View style={{ flex: 1 }}>
                    <Button label="Use as before" variant="ghost" disabled={open.id === before?.id} onPress={() => use(open, 'before')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button label="Use as after" variant="ghost" disabled={open.id === after?.id} onPress={() => use(open, 'after')} />
                  </View>
                </View>
              ) : null}
              <Button label="Delete photo" icon="trash-outline" variant="danger" onPress={() => remove(open)} />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </Screen>
  );
}

/** Two photos on top of each other; drag the line to reveal more of either. */
function Compare({ before, after }: { before: ProgressPhoto; after: ProgressPhoto }) {
  const [pos, setPos] = useState(0.5);
  const [width, setWidth] = useState(0);

  // locationX is measured from the left edge of the photos, which fill the box.
  const responder = useMemo(() => {
    const drag = { start: 0 };
    const clamp = (x: number) => (width > 0 ? Math.min(1, Math.max(0, x / width)) : 0.5);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        drag.start = e.nativeEvent.locationX;
        setPos(clamp(drag.start));
      },
      onPanResponderMove: (_e, g) => setPos(clamp(drag.start + g.dx)),
    });
  }, [width]);

  const cut = width * pos;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.compare}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Before ${niceDay(before.day)} and after ${niceDay(after.day)}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos * 100)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => setPos((p) => Math.min(1, Math.max(0, p + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))))}
      {...responder.panHandlers}
    >
      <Image source={{ uri: after.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={[styles.beforeClip, { width: cut }]}>
        <Image source={{ uri: before.uri }} style={{ width, height: '100%' }} resizeMode="cover" />
      </View>
      <View style={[styles.line, { left: cut - 1 }]} pointerEvents="none">
        <View style={styles.knob}>
          <Ionicons name="code-outline" size={18} color="#0A1024" />
        </View>
      </View>
      <Text style={[styles.corner, { left: 10 }]} pointerEvents="none">
        Before · {niceDay(before.day)}
      </Text>
      <Text style={[styles.corner, { right: 10 }]} pointerEvents="none">
        After · {niceDay(after.day)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  privacy: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: soft(colors.sleep, 0.1),
    borderWidth: 1,
    borderColor: soft(colors.sleep, 0.35),
  },
  compare: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
  },
  beforeClip: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  knob: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    bottom: 10,
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(5,8,20,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumbWrap: { width: '31%', gap: 4 },
  thumb: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  thumbDay: { ...type.small, fontSize: 11, textAlign: 'center' },
  tag: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: colors.primary,
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(5, 8, 20, 0.85)', alignItems: 'center', justifyContent: 'center', padding: space.xl },
  viewer: { width: '100%', maxWidth: 420, gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg },
  big: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.bg },
});

/** Locked on plans without progress. */
export default function ProgressScreen() {
  const { can } = useStore();
  return can('progress') ? <ProgressScreenUnlocked /> : <LockedScreen feature="progress" eyebrow="Progress photos" title="Your glow-up" />;
}
