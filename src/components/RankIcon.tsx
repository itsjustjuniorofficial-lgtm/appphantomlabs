import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Rank } from '../lib/ranks';

/** Lighten (amount > 0) or darken (amount < 0) a #RRGGBB color. */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// Shapes are drawn on a 100 × 100 grid.
const SHIELD = 'M50 6 L86 18 L86 50 C86 72 70 86 50 95 C30 86 14 72 14 50 L14 18 Z';
const HEX = 'M50 5 L89 27 L89 73 L50 95 L11 73 L11 27 Z';
const CHEVRON = 'M30 0 L50 12 L70 0 L70 9 L50 21 L30 9 Z';
const STAR = 'M50 26 L57 42 L74 43 L61 54 L65 71 L50 62 L35 71 L39 54 L26 43 L43 42 Z';
const GEM = 'M36 34 L64 34 L74 46 L50 74 L26 46 Z M36 34 L44 46 L50 34 L56 46 L64 34 M26 46 L74 46 M44 46 L50 74 L56 46';
const DIAMOND = 'M50 22 L72 50 L50 78 L28 50 Z M50 22 L58 50 L50 78 L42 50 Z';
const CROWN = 'M28 66 L24 36 L38 48 L50 30 L62 48 L76 36 L72 66 Z';
const PHANTOM =
  'M50 22 C66 22 74 34 74 50 L74 76 L67 70 L60 76 L53 70 L50 74 L47 70 L40 76 L33 70 L26 76 L26 50 C26 34 34 22 50 22 Z';

/**
 * Badge for a rank: chevrons for the metal tiers, then a star, gem, diamond,
 * crown, and a glowing phantom at the top.
 */
export function RankIcon({ rank, size = 40, locked = false }: { rank: Rank; size?: number; locked?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`${rank.name} rank badge`}>
      <RankArt rank={rank} locked={locked} />
    </Svg>
  );
}

/** The badge's shapes on a 100 × 100 grid, to draw inside another <Svg>. */
export function RankArt({ rank, locked = false }: { rank: Rank; locked?: boolean }) {
  const base = locked ? '#46527A' : rank.color;
  const id = `r${rank.tier}${locked ? 'l' : ''}`;
  const light = shade(base, 0.45);
  const dark = shade(base, -0.45);
  const emblem = locked ? '#6A7699' : shade(base, -0.62);
  const shell = rank.tier >= 5 ? HEX : SHIELD;

  return (
    <G>
      <Defs>
        <LinearGradient id={`${id}fill`} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.55" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <RadialGradient id={`${id}glow`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={base} stopOpacity={0.55} />
          <Stop offset="1" stopColor={base} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {rank.tier === 10 && !locked ? <Circle cx="50" cy="50" r="50" fill={`url(#${id}glow)`} /> : null}
      <Path d={shell} fill={`url(#${id}fill)`} stroke={dark} strokeWidth={3} strokeLinejoin="round" />
      <Path d={shell} fill="none" stroke={light} strokeOpacity={0.5} strokeWidth={1.5} transform="translate(50 50) scale(0.86) translate(-50 -50)" />
      {rank.tier <= 4 ? (
        <G>
          {Array.from({ length: rank.tier === 4 ? 3 : rank.tier }, (_, i) => (
            <Path key={i} d={CHEVRON} fill={emblem} transform={`translate(0 ${34 + i * 14 - (Math.min(rank.tier, 3) - 1) * 7})`} />
          ))}
          {rank.tier === 4 ? <Path d={STAR} fill={emblem} transform="translate(50 26) scale(0.35) translate(-50 -48)" /> : null}
        </G>
      ) : rank.tier === 5 ? (
        <Path d={STAR} fill={emblem} />
      ) : rank.tier === 6 ? (
        <Path d={GEM} fill={shade(base, -0.25)} stroke={emblem} strokeWidth={3} strokeLinejoin="round" />
      ) : rank.tier === 7 ? (
        <Path d={DIAMOND} fill={shade(base, 0.55)} stroke={emblem} strokeWidth={3} strokeLinejoin="round" />
      ) : rank.tier === 8 ? (
        <Path d={CROWN} fill={emblem} />
      ) : rank.tier === 9 ? (
        <G>
          <Path d={CROWN} fill={emblem} />
          <Circle cx="50" cy="76" r="5" fill={emblem} />
        </G>
      ) : (
        <G>
          <Path d={PHANTOM} fill="#EAF0FF" stroke={emblem} strokeWidth={2.5} />
          <Circle cx="42" cy="46" r="4.5" fill={emblem} />
          <Circle cx="58" cy="46" r="4.5" fill={emblem} />
        </G>
      )}
    </G>
  );
}
