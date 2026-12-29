import type { Ref } from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { Outfit } from '../lib/gear';
import { LOCK_IN_DAYS } from '../lib/lockIn';
import { BOSS_REWARD, type Boss } from '../lib/path';
import type { Rank } from '../lib/ranks';
import { colors } from '../lib/theme';
import { BossShape, GhostShape } from './PathArt';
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

export type WeekNumbers = { dates: string; xp: number; streak: number; habitsPct: number | null; workouts: number; badges: number; questDone: boolean };

export type CardData =
  | { card: 'week'; week: WeekNumbers }
  | { card: 'rank'; totalXp: number; /** They just reached it. */ fresh: boolean }
  | { card: 'boss'; boss: Boss; beaten: number }
  | { card: 'lockin'; filled: number };

const BACKGROUND: Record<CardData['card'], [string, string, string]> = {
  week: ['#000000', '#0D0D0E', '#232326'],
  rank: ['#000000', '#0D0D0E', '#232326'],
  boss: ['#000000', '#0D0D0E', '#232326'],
  lockin: ['#000000', '#0D0D0E', '#232326'],
};

type Props = { data: CardData; username: string; rank: Rank; outfit?: Outfit | null; width: number; ref?: Ref<Svg> };

export function ShareCard({ data, username, rank, outfit, width, ref }: Props) {
  const [a, b, c] = BACKGROUND[data.card];
  const glow = data.card === 'boss' ? data.boss.color : data.card === 'lockin' ? colors.sleep : rank.color;
  return (
    <Svg ref={ref} width={width} height={(width * CARD_H) / CARD_W} viewBox={`0 0 ${CARD_W} ${CARD_H}`} accessibilityLabel="Your card to share">
      <Defs>
        <LinearGradient id="cardBg" x1="0" y1="0" x2="0.7" y2="1">
          <Stop offset="0" stopColor={a} />
          <Stop offset="0.55" stopColor={b} />
          <Stop offset="1" stopColor={c} />
        </LinearGradient>
        <RadialGradient id="cardGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={glow} stopOpacity={0.5} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={CARD_W} height={CARD_H} fill="url(#cardBg)" />
      <Circle cx={MID} cy="220" r="210" fill="url(#cardGlow)" />
      {/* Hills along the bottom, like the path in the app, with your ghost on them. */}
      <Path d={`M0 580 Q90 545 180 572 T360 556 L360 640 L0 640 Z`} fill="#000000" fillOpacity={0.22} />
      <Path d={`M0 606 Q110 580 210 602 T360 592 L360 640 L0 640 Z`} fill="#000000" fillOpacity={0.25} />

      <Words y={76} size={13} weight="800" opacity={0.85} spacing={4}>
        PHANTOM LABS
      </Words>
      {data.card === 'week' ? <Week week={data.week} rank={rank} /> : null}
      {data.card === 'rank' ? <RankUp rank={rank} totalXp={data.totalXp} fresh={data.fresh} /> : null}
      {data.card === 'boss' ? <BossDown boss={data.boss} beaten={data.beaten} /> : null}
      {data.card === 'lockin' ? <LockedIn filled={data.filled} /> : null}
      <Words y={508} size={16} weight="700" opacity={0.9}>
        {`@${username}`}
      </Words>
      <G transform="translate(148 516) scale(0.64)">
        <GhostShape color={rank.color} outfit={outfit} />
      </G>
    </Svg>
  );
}

/** One centered line of text. */
function Words({ y, size, weight = '700', color = '#FFFFFF', opacity = 1, spacing, children }: { y: number; size: number; weight?: '600' | '700' | '800' | '900'; color?: string; opacity?: number; spacing?: number; children: string }) {
  return (
    <SvgText fontFamily={FONT} x={MID} y={y} fill={color} fillOpacity={opacity} fontSize={size} fontWeight={weight} letterSpacing={spacing} textAnchor="middle">
      {children}
    </SvgText>
  );
}

/** Big words that shrink to fit the card. */
const fit = (text: string, max: number) => Math.min(max, Math.floor(560 / text.length));

function RankUp({ rank, totalXp, fresh }: { rank: Rank; totalXp: number; fresh: boolean }) {
  return (
    <>
      <G transform="translate(80 118) scale(2)">
        <RankArt rank={rank} />
      </G>
      <Words y={366} size={15} weight="800" color={rank.color} spacing={4}>
        {fresh ? 'NEW RANK' : 'MY RANK'}
      </Words>
      <Words y={422} size={fit(rank.name, 54)} weight="900">
        {rank.name}
      </Words>
      <Words y={456} size={17} opacity={0.8}>
        {`${totalXp.toLocaleString()} XP. All earned.`}
      </Words>
    </>
  );
}

function BossDown({ boss, beaten }: { boss: Boss; beaten: number }) {
  return (
    <>
      <G transform="translate(75 112) scale(2.1)">
        <BossShape boss={boss} awake={false} />
      </G>
      <Words y={362} size={15} weight="800" color={colors.gold} spacing={4}>
        BOSS BEATEN
      </Words>
      <Words y={398} size={20} weight="700" opacity={0.85}>
        I beat
      </Words>
      <Words y={438} size={fit(boss.name, 42)} weight="900">
        {boss.name}
      </Words>
      <Words y={470} size={16} opacity={0.8}>
        {beaten > 1 ? `Boss number ${beaten} · +${BOSS_REWARD} XP` : `My first boss · +${BOSS_REWARD} XP`}
      </Words>
    </>
  );
}

function LockedIn({ filled }: { filled: number }) {
  const done = filled >= LOCK_IN_DAYS;
  const cell = 38;
  const left = MID - (6 * cell + 5 * 8) / 2;
  return (
    <>
      <Words y={130} size={filled ? 46 : 38} weight="900">
        {done ? '30 for 30' : filled ? `Day ${filled}` : 'I’m locking in'}
      </Words>
      <Words y={162} size={15} weight="800" color={colors.sleep} spacing={4}>
        {done ? 'LOCKED IN' : filled ? 'OF MY 30-DAY LOCK IN' : '30 DAYS. STARTING NOW.'}
      </Words>
      {Array.from({ length: LOCK_IN_DAYS }, (_, i) => {
        const x = left + (i % 6) * (cell + 8);
        const y = 188 + Math.floor(i / 6) * (cell + 8);
        const on = i < filled;
        return (
          <G key={i}>
            <Rect x={x} y={y} width={cell} height={cell} rx="10" fill={on ? colors.sleep : '#FFFFFF'} fillOpacity={on ? 1 : 0.1} />
            {on ? <Path d={`M${x + 11} ${y + 20} l6 6 l11 -13`} stroke="#000000" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          </G>
        );
      })}
      <Words y={450} size={17} opacity={0.85}>
        {done ? 'Thirty days of showing up.' : 'Miss a day? You keep going.'}
      </Words>
    </>
  );
}

function Week({ week, rank }: { week: WeekNumbers; rank: Rank }) {
  const tiles = [
    { label: 'STREAK', value: `${week.streak} ${week.streak === 1 ? 'day' : 'days'}`, color: colors.flame },
    { label: 'WORKOUTS', value: String(week.workouts), color: colors.gym },
    { label: 'HABITS DONE', value: week.habitsPct === null ? '–' : `${week.habitsPct}%`, color: colors.diet },
    { label: 'BADGES', value: String(week.badges), color: colors.gold },
  ];
  return (
    <>
      <Words y={122} size={36} weight="900">
        My week
      </Words>
      <Words y={146} size={14} opacity={0.75}>
        {week.dates}
      </Words>
      <G transform="translate(48 164) scale(0.92)">
        <RankArt rank={rank} />
      </G>
      <SvgText fontFamily={FONT} x="156" y="218" fill="#FFFFFF" fontSize={fit(`+${week.xp.toLocaleString()}xxxxx`, 48)} fontWeight="900">
        {`+${week.xp.toLocaleString()}`}
      </SvgText>
      <SvgText fontFamily={FONT} x="157" y="242" fill={rank.color} fontSize="14" fontWeight="800" letterSpacing="1.5">
        {`XP · ${rank.name.toUpperCase()}`}
      </SvgText>
      {tiles.map((t, i) => {
        const x = 34 + (i % 2) * 150;
        const y = 276 + Math.floor(i / 2) * 86;
        return (
          <G key={t.label}>
            <Rect x={x} y={y} width="142" height="76" rx="16" fill="#FFFFFF" fillOpacity={0.1} />
            <Rect x={x} y={y + 16} width="4" height="44" rx="2" fill={t.color} />
            <SvgText fontFamily={FONT} x={x + 18} y={y + 28} fill="#FFFFFF" fillOpacity={0.7} fontSize="11" fontWeight="700" letterSpacing="1.2">
              {t.label}
            </SvgText>
            <SvgText fontFamily={FONT} x={x + 18} y={y + 58} fill="#FFFFFF" fontSize="26" fontWeight="800">
              {t.value}
            </SvgText>
          </G>
        );
      })}
      <Words y={474} size={14} weight="800" color={week.questDone ? colors.gold : '#FFFFFF'} opacity={week.questDone ? 1 : 0.8}>
        {week.questDone ? 'WEEKLY QUEST COMPLETE' : 'Next week I go harder.'}
      </Words>
    </>
  );
}
