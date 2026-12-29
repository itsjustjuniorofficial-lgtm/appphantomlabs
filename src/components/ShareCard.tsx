import type { Ref } from 'react';
import { Platform } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { place } from '../lib/challenges';
import { rankFor } from '../lib/ranks';
import { colors } from '../lib/theme';
import { GhostShape } from './Ghost';
import { RankArt } from './RankIcon';

/**
 * A picture to post: 9:16, the shape of TikTok, Reels and Stories (saved at
 * 1080 × 1920). Those apps cover the top, the bottom and a strip on the right
 * with their own buttons, so everything that matters sits between y = 60 and
 * y = 520.
 */
export const CARD_W = 360;
export const CARD_H = 640;
export const CARD_SCALE = 3;

// On the web, SVG text doesn't pick up the app's font by itself.
const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif' : undefined;
const MID = CARD_W / 2;

export type CardData = { card: 'challenge'; title: string; place: number; people: number } | { card: 'rank'; totalXp: number };

export function ShareCard({ data, username, width, ref }: { data: CardData; username: string; width: number; ref?: Ref<Svg> }) {
  const words = data.card === 'challenge' ? lines(data.title) : [];
  const size = Math.min(54, Math.floor(540 / Math.max(6, ...words.map((w) => w.length))));
  const rank = data.card === 'rank' ? rankFor(data.totalXp) : null;
  return (
    <Svg ref={ref} width={width} height={(width * CARD_H) / CARD_W} viewBox={`0 0 ${CARD_W} ${CARD_H}`} accessibilityLabel="Your card to share">
      <Rect x="0" y="0" width={CARD_W} height={CARD_H} fill={colors.bg} />
      <Words y={78} size={13} weight="800" color={colors.textMuted} spacing={4}>
        PHANTOM LABS
      </Words>
      {data.card === 'challenge' ? (
        <>
          <G transform="translate(80 104) scale(2)">
            <GhostShape />
          </G>
          {words.map((w, i) => (
            <Words key={i} y={336 + i * (size + 6)} size={size} weight="900">
              {w}
            </Words>
          ))}
          <Words y={336 + words.length * (size + 6) - 6} size={20} color={colors.textMuted}>
            {data.people < 2 ? 'Done.' : data.place === 1 ? `Done. First of ${data.people}.` : `Done. ${place(data.place)} of ${data.people}.`}
          </Words>
        </>
      ) : null}
      {rank && data.card === 'rank' ? (
        <>
          <G transform="translate(80 118) scale(2)">
            <RankArt rank={rank} />
          </G>
          <Words y={392} size={Math.min(54, Math.floor(560 / rank.name.length))} weight="900">
            {rank.name}
          </Words>
          <Words y={430} size={18} color={colors.textMuted}>
            {`${data.totalXp.toLocaleString('en-US')} XP`}
          </Words>
        </>
      ) : null}
      <Words y={508} size={16}>{`@${username}`}</Words>
    </Svg>
  );
}

/** A title on one, two or three lines, so it can be big. */
function lines(title: string): string[] {
  const max = Math.max(11, Math.ceil(title.length / 3) + 2);
  return title.split(' ').reduce<string[]>((out, w) => {
    const last = out[out.length - 1];
    if (last && `${last} ${w}`.length <= max) return [...out.slice(0, -1), `${last} ${w}`];
    return [...out, w];
  }, []);
}

/** One centered line of text. */
function Words({ y, size, weight = '700', color = colors.text, spacing, children }: { y: number; size: number; weight?: '700' | '800' | '900'; color?: string; spacing?: number; children: string }) {
  return (
    <SvgText fontFamily={FONT} x={MID} y={y} fill={color} fontSize={size} fontWeight={weight} letterSpacing={spacing} textAnchor="middle">
      {children}
    </SvgText>
  );
}
