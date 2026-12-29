import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Text, useWindowDimensions, View } from 'react-native';
import type Svg from 'react-native-svg';
import { CARD_H, CARD_SCALE, CARD_W, ShareCard, type CardData } from '../components/ShareCard';
import { BackHeader, Button, Screen } from '../components/ui';
import { mine } from '../lib/challenges';
import { rankFor } from '../lib/ranks';
import { sharePng } from '../lib/shareImage';
import { useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';

/** A picture to post: a challenge you finished (?c=its id), or your rank. */
export default function Share() {
  const { c: id } = useLocalSearchParams<{ c?: string }>();
  const { user, totalXp, group } = useStore();
  const { width, height } = useWindowDimensions();
  const svg = useRef<Svg>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  if (!user) return null;

  const c = group?.live.find((x) => x.id === id) ?? group?.past.find((x) => x.id === id);
  const done = c && mine(c, user.id)?.finishedAt;
  const data: CardData = c && done ? { card: 'challenge', title: c.title, place: c.people.findIndex((p) => p.id === user.id) + 1, people: c.people.length } : { card: 'rank', totalXp };
  const shown = Math.max(160, Math.min(width - 96, 320, ((height - 300) * CARD_W) / CARD_H));

  async function share() {
    const el = svg.current;
    if (!el) return;
    setState('busy');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('timeout')), 8000);
        el.toDataURL(
          (b) => {
            clearTimeout(t);
            resolve(b.replace(/^data:image\/png;base64,/, '').replace(/\s/g, ''));
          },
          { width: CARD_W * CARD_SCALE, height: CARD_H * CARD_SCALE }
        );
      });
      await sharePng(base64, 'phantom-labs.png', data.card === 'challenge' ? `${data.title}. Done.` : `${rankFor(totalXp).name} on Phantom Labs`);
      setState('done');
    } catch (e) {
      setState(e instanceof Error && e.name === 'AbortError' ? 'idle' : 'failed');
    }
  }

  return (
    <Screen>
      <BackHeader title="Share it" />
      <View style={{ alignItems: 'center' }}>
        <View style={{ borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
          <ShareCard ref={svg} data={data} username={user.username} width={shown} />
        </View>
      </View>
      <View style={{ gap: space.md }}>
        <Button label={state === 'busy' ? 'Getting it ready…' : Platform.OS === 'web' ? 'Share or save it' : 'Share it'} icon="share-outline" disabled={state === 'busy'} onPress={share} />
        <Text style={[type.small, { textAlign: 'center' }, state === 'failed' && { color: colors.danger }]}>
          {state === 'failed' ? 'That didn’t work. Take a screenshot instead.' : state === 'done' ? 'Done. Go post it.' : 'It fits TikTok, Reels and Stories. Your friends’ names are never on it.'}
        </Text>
      </View>
    </Screen>
  );
}
