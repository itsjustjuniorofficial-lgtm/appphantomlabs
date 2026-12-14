import { Ionicons } from '@expo/vector-icons';
import { LockedScreen } from '../components/Locked';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { RankArt } from '../components/RankIcon';
import { Button, Screen } from '../components/ui';
import { addDays, dayKey } from '../lib/dates';
import { winFeel } from '../lib/feel';
import { rankFor } from '../lib/ranks';
import { useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';
import { weekStats } from '../lib/weekly';

// The card is drawn on a 360 × 450 grid (4:5, the shape Instagram likes) and
// saved at 3× that.
const W = 360;
const H = 450;
const SCALE = 3;
// On the web, SVG text doesn't pick up the app's font by itself.
const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif' : undefined;

function shortDay(d: Date) {
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** A good-looking card of your last 7 days, to save or share. */
function RecapScreenUnlocked() {
  const { user, habits, xpLog, workouts, quest, streak, badges, totalXp } = useStore();
  const { width: screenW } = useWindowDimensions();
  const svg = useRef<Svg>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | string>('idle');

  const today = new Date();
  const from = dayKey(addDays(today, -6));
  const stats = weekStats(habits, xpLog, today);
  const workoutCount = workouts.filter((w) => w.day >= from).length;
  const questDone = !!quest?.completedAt && dayKey(new Date(quest.completedAt)) >= from;
  const rank = rankFor(totalXp);
  const shown = Math.min(screenW - space.xl * 2, 380);

  const tiles: { label: string; value: string; color: string }[] = [
    { label: 'STREAK', value: `${streak.days} ${streak.days === 1 ? 'day' : 'days'}`, color: colors.flame },
    { label: 'HABITS DONE', value: habits.length ? `${Math.round(stats.completionRate * 100)}%` : '–', color: colors.diet },
    { label: 'WORKOUTS', value: String(workoutCount), color: colors.gym },
    { label: 'BADGES', value: String(badges.length), color: colors.gold },
  ];

  function share() {
    if (!svg.current) return;
    setState('busy');
    svg.current.toDataURL(
      async (base64) => {
        try {
          await sharePng(base64, user?.username ?? 'me');
          winFeel();
          setState('done');
        } catch (e) {
          // Closing the share sheet isn't an error.
          setState(e instanceof Error && e.name === 'AbortError' ? 'idle' : 'Couldn’t share the image. Try a screenshot instead.');
        }
      },
      { width: W * SCALE, height: H * SCALE }
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[type.title, { flex: 1 }]}>Your week</Text>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/profile'))} hitSlop={12} accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
      </View>

      <View style={{ alignItems: 'center' }}>
        <View style={styles.cardShadow}>
          <View style={{ borderRadius: 24, overflow: 'hidden' }}>
            <Svg ref={svg} width={shown} height={(shown * H) / W} viewBox={`0 0 ${W} ${H}`} accessibilityLabel="Your weekly recap card">
              <Defs>
                <LinearGradient id="recapBg" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#101B4A" />
                  <Stop offset="0.55" stopColor="#23308A" />
                  <Stop offset="1" stopColor="#4B2A9C" />
                </LinearGradient>
                <RadialGradient id="recapGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={rank.color} stopOpacity={0.45} />
                  <Stop offset="1" stopColor={rank.color} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width={W} height={H} fill="url(#recapBg)" />
              <Circle cx="300" cy="96" r="110" fill="url(#recapGlow)" />

              <SvgText fontFamily={FONT} x="24" y="38" fill="#FFFFFF" fillOpacity={0.75} fontSize="11" fontWeight="700" letterSpacing="2.5">
                PHANTOM LABS
              </SvgText>
              <SvgText fontFamily={FONT} x="24" y="84" fill="#FFFFFF" fontSize="30" fontWeight="800">
                My week
              </SvgText>
              <SvgText fontFamily={FONT} x="24" y="106" fill="#FFFFFF" fillOpacity={0.7} fontSize="13">
                {`@${user?.username ?? ''} · ${shortDay(addDays(today, -6))} – ${shortDay(today)}`}
              </SvgText>

              <G transform="translate(256 46) scale(0.88)">
                <RankArt rank={rank} />
              </G>
              <SvgText fontFamily={FONT} x="300" y="152" fill={rank.color} fontSize="13" fontWeight="800" textAnchor="middle">
                {rank.name.toUpperCase()}
              </SvgText>

              <SvgText fontFamily={FONT} x="24" y="186" fill="#FFFFFF" fontSize="52" fontWeight="800">
                {`+${stats.xp.toLocaleString()}`}
              </SvgText>
              <SvgText fontFamily={FONT} x="24" y="208" fill="#FFFFFF" fillOpacity={0.7} fontSize="13" fontWeight="600" letterSpacing="1.5">
                XP EARNED
              </SvgText>

              {tiles.map((t, i) => {
                const x = 24 + (i % 2) * 162;
                const y = 228 + Math.floor(i / 2) * 82;
                return (
                  <G key={t.label}>
                    <Rect x={x} y={y} width="150" height="70" rx="14" fill="#FFFFFF" fillOpacity={0.09} />
                    <Rect x={x} y={y + 14} width="4" height="42" rx="2" fill={t.color} />
                    <SvgText fontFamily={FONT} x={x + 16} y={y + 26} fill="#FFFFFF" fillOpacity={0.65} fontSize="10" fontWeight="700" letterSpacing="1.2">
                      {t.label}
                    </SvgText>
                    <SvgText fontFamily={FONT} x={x + 16} y={y + 54} fill="#FFFFFF" fontSize="24" fontWeight="800">
                      {t.value}
                    </SvgText>
                  </G>
                );
              })}

              <Rect x="24" y="394" width="312" height="32" rx="16" fill={questDone ? colors.gold : '#FFFFFF'} fillOpacity={questDone ? 0.95 : 0.09} />
              <SvgText fontFamily={FONT} x="180" y="415" fill={questDone ? '#1A1305' : '#FFFFFF'} fillOpacity={questDone ? 1 : 0.75} fontSize="13" fontWeight="800" textAnchor="middle">
                {questDone ? 'WEEKLY QUEST COMPLETE' : 'Next week I go harder.'}
              </SvgText>
            </Svg>
          </View>
        </View>
      </View>

      <Button label={state === 'busy' ? 'Getting it ready…' : 'Share my week'} icon="share-social" disabled={state === 'busy'} onPress={share} />
      {state === 'done' ? (
        <Text style={[type.small, { textAlign: 'center', color: colors.success }]}>Shared. Tag your friends and make them keep up 🔥</Text>
      ) : state !== 'idle' && state !== 'busy' ? (
        <Text style={[type.small, { textAlign: 'center', color: colors.danger }]}>{state}</Text>
      ) : (
        <Text style={[type.small, { textAlign: 'center' }]}>
          Covers your last 7 days. It shows XP, streak, habits, workouts and badges, never your weight or photos.
        </Text>
      )}
    </Screen>
  );
}

/** Save the PNG and open the share sheet (or download it on the web). */
async function sharePng(base64: string, username: string) {
  const name = `phantom-week-${username}.png`;
  if (Platform.OS === 'web') {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'image/png' });
    const file = new globalThis.File([blob], name, { type: 'image/png' });
    const nav = globalThis.navigator as Navigator | undefined;
    if (nav?.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], text: 'My week on Phantom Labs 🔥' });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') throw e;
        // Not allowed here (e.g. desktop browser): download it instead.
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.write(base64, { encoding: 'base64' });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn’t available on this device.');
  await Sharing.shareAsync(f.uri, { mimeType: 'image/png', dialogTitle: 'Share your week', UTI: 'public.png' });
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

/** Locked on plans without recap. */
export default function RecapScreen() {
  const { can } = useStore();
  return can('recap') ? <RecapScreenUnlocked /> : <LockedScreen feature="recap" title="Your week" />;
}
