import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AiConsentCard } from '../../components/AiConsent';
import { LockedScreen } from '../../components/Locked';
import { BackHeader, Button, Card, Screen, SectionLabel, type IconName } from '../../components/ui';
import { useAiConsent } from '../../lib/aiConsent';
import { faceCheck, type FaceCheck } from '../../lib/api';
import { pickFacePhoto } from '../../lib/photos';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

/** Where each kind of tip is explained in more detail. */
const AREA: Record<string, { icon: IconName; label: string; href: Href }> = {
  skin: { icon: 'sparkles-outline', label: 'Skin', href: '/looks/skin' },
  hair: { icon: 'water-outline', label: 'Hair', href: '/looks/hair' },
  brows: { icon: 'eye-outline', label: 'Brows', href: '/looks/facialHair' },
  'facial hair': { icon: 'cut-outline', label: 'Facial hair', href: '/looks/facialHair' },
  lips: { icon: 'happy-outline', label: 'Lips', href: '/looks/mouth' },
  teeth: { icon: 'medical-outline', label: 'Teeth', href: '/looks/teeth' },
  eyes: { icon: 'eye-outline', label: 'Eyes', href: '/looks/eyes' },
  colors: { icon: 'color-palette-outline', label: 'Colors', href: '/looks/colors' },
  photos: { icon: 'camera-outline', label: 'Photos', href: '/looks/colors' },
};

type Photo = { uri: string; base64: string; mediaType: string };

/**
 * Face check: one photo of your face → what's already working and what to work
 * on. Never a score or a rating. The photo is sent to the coach once and not saved.
 */
function FaceCheckUnlocked() {
  const { user } = useStore();
  const [consent, setConsent] = useAiConsent(user?.id);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [result, setResult] = useState<FaceCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (from: 'camera' | 'library') => {
    setError('');
    const p = await pickFacePhoto(from);
    if (!p) return;
    if ('error' in p) {
      setError(p.error);
      return;
    }
    setPhoto(p);
    setResult(null);
  };

  const check = async () => {
    if (!photo || busy || consent !== 'yes') return;
    setBusy(true);
    setError('');
    const r = await faceCheck(photo.base64, photo.mediaType);
    setBusy(false);
    setResult(r);
  };

  const reset = () => {
    setPhoto(null);
    setResult(null);
    setError('');
  };

  const tips = result?.kind === 'tips' ? result : null;

  return (
    <Screen>
      <BackHeader eyebrow="Looks" title="Face check" />
      <Text style={[type.body, { color: colors.textMuted }]}>
        Send a clear photo of just your face. The coach tells you what’s already working and what to work on next. No score, no rating, ever.
      </Text>

      {consent === undefined ? null : consent !== 'yes' ? (
        <AiConsentCard
          noLabel="Not now"
          onAnswer={(a) => {
            setConsent(a);
            if (a === 'no') router.back();
          }}
        />
      ) : !photo ? (
        <Card style={{ gap: space.md }}>
          {[
            'Face the camera in good light (a window is perfect).',
            'Just you, no filters, no hat or sunglasses.',
            'Neutral face or a natural smile.',
          ].map((t) => (
            <View key={t} style={styles.row}>
              <Ionicons name="checkmark" size={16} color={colors.accent} style={{ marginTop: 2 }} />
              <Text style={[type.body, { flex: 1 }]}>{t}</Text>
            </View>
          ))}
          <Button label="Take a selfie" icon="camera-outline" onPress={() => pick('camera')} />
          <Button label="Choose a photo" icon="image-outline" variant="ghost" onPress={() => pick('library')} />
        </Card>
      ) : (
        <Card style={{ gap: space.md, alignItems: 'center' }}>
          <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel="Your photo" />
          {!result ? (
            <View style={{ alignSelf: 'stretch', gap: space.sm }}>
              <Button label={busy ? 'Looking…' : 'Check my face'} icon="sparkles-outline" disabled={busy} onPress={check} />
              <Button label="Use a different photo" variant="ghost" disabled={busy} onPress={reset} />
            </View>
          ) : (
            <View style={{ alignSelf: 'stretch' }}>
              <Button label="Try another photo" variant="ghost" onPress={reset} />
            </View>
          )}
          {busy ? <ActivityIndicator color={colors.accent} /> : null}
        </Card>
      )}

      {error ? <Text style={[type.body, { color: colors.danger }]}>{error}</Text> : null}

      {result?.kind === 'limit' ? (
        <Card>
          <Text style={type.body}>
            You’ve used today’s coach messages{result.limit ? ` (${result.limit})` : ''}. A face check uses one. Try again tomorrow.
          </Text>
        </Card>
      ) : null}
      {result?.kind === 'too-big' ? (
        <Card>
          <Text style={type.body}>That photo is too big. Crop it closer to your face or pick a smaller one.</Text>
        </Card>
      ) : null}
      {result?.kind === 'off' ? (
        <Card>
          <Text style={type.body}>The face check isn’t available right now. Your Looks sections have all the tips in the meantime.</Text>
        </Card>
      ) : null}
      {result?.kind === 'offline' ? (
        <Card>
          <Text style={type.body}>The face check isn’t available right now. Try again in a bit. Your Looks sections have all the tips in the meantime.</Text>
        </Card>
      ) : null}

      {tips && !tips.isFace ? (
        <Card>
          <Text style={type.body}>{tips.note || 'I couldn’t see a face clearly. Try a well-lit photo of just your face.'}</Text>
        </Card>
      ) : null}

      {tips && tips.isFace ? (
        <>
          {tips.strengths.length ? (
            <>
              <SectionLabel>Already working</SectionLabel>
              <Card style={{ gap: space.md }}>
                {tips.strengths.map((s) => (
                  <View key={s} style={styles.row}>
                    <Ionicons name="flash" size={16} color={colors.gold} style={{ marginTop: 2 }} />
                    <Text style={[type.body, { flex: 1 }]}>{s}</Text>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          {tips.workOn.length ? (
            <>
              <SectionLabel>Work on next</SectionLabel>
              {tips.workOn.map((t, i) => {
                const a = AREA[t.area] ?? AREA.skin;
                return (
                  <Pressable key={t.what + i} onPress={() => router.push(a.href)} accessibilityRole="button" accessibilityLabel={`${a.label}: ${t.what}`}>
                    <Card style={{ gap: 6 }}>
                      <View style={styles.row}>
                        <Ionicons name={a.icon} size={16} color={colors.accent} />
                        <Text style={[type.label, { color: colors.accent }]}>{a.label}</Text>
                      </View>
                      <Text style={type.heading}>{t.what}</Text>
                      <Text style={type.body}>{t.how}</Text>
                      <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>More on {a.label.toLowerCase()} →</Text>
                    </Card>
                  </Pressable>
                );
              })}
            </>
          ) : null}

          {tips.colorsNote ? (
            <Pressable onPress={() => router.push('/looks/colors')} accessibilityRole="button">
              <Card style={{ gap: 6 }}>
                <View style={styles.row}>
                  <Ionicons name="color-palette-outline" size={16} color={colors.accent} />
                  <Text style={[type.label, { color: colors.accent }]}>Your colors</Text>
                </View>
                <Text style={type.body}>{tips.colorsNote}</Text>
              </Card>
            </Pressable>
          ) : null}

          <Text style={[type.small, { color: colors.textMuted }]}>
            Everyone has a glow-up in them. Pick one thing above and do it for two weeks, then check again.
          </Text>
        </>
      ) : null}

      <Text style={[type.small, { color: colors.textFaint }]}>
        Your photo is sent to the AI coach (Claude, made by Anthropic) once to write these tips. Phantom Labs doesn’t save it. Uses 1 of today’s coach messages. The coach only
        talks about things you can change (skin, hair, grooming, colors) and never rates your face.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  photo: { width: 200, height: 200, borderRadius: radius.lg, backgroundColor: colors.surface },
});

/** Uses the AI coach, so it's on the same plan as the coach. */
export default function FaceCheckScreen() {
  const { can } = useStore();
  return can('coach_ai') ? <FaceCheckUnlocked /> : <LockedScreen feature="coach_ai" eyebrow="Looks" title="Face check" />;
}
