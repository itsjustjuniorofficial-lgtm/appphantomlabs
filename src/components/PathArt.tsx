import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { wearsAnything, type Outfit } from '../lib/gear';
import { useGhost } from '../lib/ghosts';
import type { Boss } from '../lib/path';
import { rankFor } from '../lib/ranks';
import { colors } from '../lib/theme';

/**
 * Your character: the Phantom Labs ghost, glowing in your rank's color and
 * wearing the gear you've earned (see lib/gear.ts). All drawn here, original art.
 */
export function Ghost({ size = 40, color, outfit }: { size?: number; color: string; outfit?: Outfit | null }) {
  return (
    // Room around the ghost for hats, auras and trails.
    <Svg width={size} height={size} viewBox="-10 -18 120 120">
      <GhostShape color={color} outfit={outfit} />
    </Svg>
  );
}

/** The ghost without its frame, to draw inside another picture (0 to 100). */
export function GhostShape({ color, outfit }: { color: string; outfit?: Outfit | null }) {
  const { hat, face, cape, aura, trail } = outfit ?? {};
  return (
    <G>
      <Aura id={aura} color={color} />
      <Trail id={trail} />
      <Cape id={cape} />
      <Path
        d="M50 12 C71 12 82 28 82 48 L82 86 L71 78 L61 87 L50 78 L39 87 L29 78 L18 86 L18 48 C18 28 29 12 50 12 Z"
        fill="#EEF3FF"
        stroke={color}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      {cape ? <Path d="M22 63 Q50 74 78 63 L78 70 Q50 81 22 70 Z" fill={CAPES[cape]?.[1] ?? color} /> : null}
      {/* A headband in the rank color, tied at the back. Hats and masks go over it. */}
      {!hat || hat === 'halo' ? (
        <>
          <Path d="M20 34 C35 27 65 27 80 34 L81 43 C65 36 35 36 19 43 Z" fill={color} />
          <Path d="M20 36 L6 30 L10 40 L4 47 L19 43 Z" fill={color} />
        </>
      ) : null}
      <Face id={face} />
      <Hat id={hat} color={color} />
    </G>
  );
}

const DARK = '#0A1024';

function Face({ id }: { id?: string | null }) {
  const eyes = (fill: string) => (
    <>
      <Ellipse cx="42" cy="53" rx="5" ry="7" fill={fill} />
      <Ellipse cx="62" cy="53" rx="5" ry="7" fill={fill} />
    </>
  );
  const smile = <Path d="M46 67 Q52 72 58 67" stroke={DARK} strokeWidth={3} fill="none" strokeLinecap="round" />;
  if (id === 'shades')
    return (
      <>
        <Path d="M19 47 L82 47 L82 51 L19 51 Z" fill={DARK} />
        <Path d="M29 47 L50 47 L48 58 Q46 62 41 62 L37 62 Q32 62 31 58 Z M55 47 L76 47 L74 58 Q73 62 68 62 L64 62 Q59 62 57 58 Z" fill={DARK} />
        <Path d="M34 50 L39 50 L35 57 Z M60 50 L65 50 L61 57 Z" fill="#8DB8FF" opacity={0.9} />
        {smile}
      </>
    );
  if (id === 'mask')
    return (
      <>
        <Path d="M18 60 Q50 54 82 60 L82 76 Q66 82 50 78 Q34 82 18 76 Z" fill="#2B3350" />
        <Path d="M20 66 Q50 60 80 66" stroke="#49557F" strokeWidth={2} fill="none" />
        {eyes(DARK)}
        <Path d="M34 42 L48 47 M70 42 L56 47" stroke={DARK} strokeWidth={4} strokeLinecap="round" />
      </>
    );
  if (id === 'visor')
    return (
      <>
        <Path d="M18 45 Q50 38 82 45 L82 58 Q50 65 18 58 Z" fill="#16204A" stroke="#43D2F5" strokeWidth={2} />
        <Path d="M27 52 Q50 47 73 52" stroke="#FF4D6D" strokeWidth={5} strokeLinecap="round" fill="none" />
        <Path d="M30 51 Q42 48 52 49" stroke="#FFD0D8" strokeWidth={2} strokeLinecap="round" fill="none" />
        {smile}
      </>
    );
  return (
    <>
      {eyes(DARK)}
      {smile}
    </>
  );
}

function Hat({ id, color }: { id?: string | null; color: string }) {
  switch (id) {
    case 'beanie':
      return (
        <>
          <Path d="M19 35 C19 12 34 4 50 4 C66 4 81 12 81 35 Z" fill={color} />
          <Path d="M36 8 L33 34 M50 5 L50 34 M64 8 L67 34" stroke={DARK} strokeWidth={1.5} opacity={0.3} />
          <Rect x="15" y="30" width="70" height="12" rx="6" fill="#F3F6FF" stroke={DARK} strokeWidth={1} />
          <Circle cx="50" cy="1" r="7" fill="#F3F6FF" />
        </>
      );
    case 'cap':
      return (
        <>
          <Path d="M20 34 L-4 40 Q-7 33 2 29 L22 26 Z" fill="#24356F" />
          <Path d="M18 37 C18 14 33 6 50 6 C67 6 82 14 82 37 Q50 28 18 37 Z" fill="#3F67F2" />
          <Path d="M38 33 Q50 20 62 33" stroke="#24356F" strokeWidth={4} fill="none" />
          <Circle cx="50" cy="6" r="3.5" fill="#24356F" />
        </>
      );
    case 'headphones':
      return (
        <>
          <Path d="M17 48 C13 -4 87 -4 83 48" stroke="#2B3350" strokeWidth={8} fill="none" strokeLinecap="round" />
          <Path d="M24 20 C36 3 64 3 76 20" stroke="#43D2F5" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <Rect x="7" y="40" width="15" height="26" rx="7" fill="#43D2F5" stroke="#2B3350" strokeWidth={3} />
          <Rect x="78" y="40" width="15" height="26" rx="7" fill="#43D2F5" stroke="#2B3350" strokeWidth={3} />
        </>
      );
    case 'horns':
      return (
        <>
          <Path d="M30 22 C16 18 11 4 15 -11 C22 1 32 6 42 14 Z M70 22 C84 18 89 4 85 -11 C78 1 68 6 58 14 Z" fill="#E5405E" stroke={DARK} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M17 0 C19 7 24 12 30 15 M83 0 C81 7 76 12 70 15" stroke="#FFB3BF" strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </>
      );
    case 'crown':
      return (
        <>
          <Path d="M22 28 L17 -4 L34 11 L50 -11 L66 11 L83 -4 L78 28 Q50 20 22 28 Z" fill="#FFCB57" stroke="#B57A14" strokeWidth={2.5} strokeLinejoin="round" />
          <Circle cx="50" cy="13" r="4.5" fill="#E5405E" />
          <Circle cx="33" cy="18" r="3" fill="#4F7DFF" />
          <Circle cx="67" cy="18" r="3" fill="#4F7DFF" />
        </>
      );
    case 'halo':
      return (
        <>
          <Ellipse cx="50" cy="-4" rx="27" ry="8" stroke="#FFCB57" strokeWidth={9} opacity={0.3} fill="none" />
          <Ellipse cx="50" cy="-4" rx="27" ry="8" stroke="#FFE7A8" strokeWidth={4.5} fill="none" />
        </>
      );
    default:
      return null;
  }
}

/** Cloth, collar. */
const CAPES: Record<string, [string, string]> = { red_cape: ['#D8304F', '#FF6B86'], night_cape: ['#4B2E9E', '#8F6BFF'], gold_cape: ['#D9962A', '#FFDD8A'] };

function Cape({ id }: { id?: string | null }) {
  const c = id ? CAPES[id] : undefined;
  if (!c) return null;
  return (
    <>
      <Path d="M24 58 C10 64 0 80 -5 98 Q10 91 20 97 Q34 90 50 96 Q66 90 80 97 Q90 91 105 98 C100 80 90 64 76 58 Z" fill={c[0]} stroke={DARK} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M12 74 Q8 84 7 93 M88 74 Q92 84 93 93" stroke={c[1]} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {id === 'night_cape' ? <Path d="M2 88 l1.5 -3 l1.5 3 l3 1.5 l-3 1.5 l-1.5 3 l-1.5 -3 l-3 -1.5 Z M97 84 l1.2 -2.5 l1.2 2.5 l2.5 1.2 l-2.5 1.2 l-1.2 2.5 l-1.2 -2.5 l-2.5 -1.2 Z" fill="#FFE7A8" /> : null}
    </>
  );
}

function Aura({ id, color }: { id?: string | null; color: string }) {
  const flame = 'M50 -17 C58 -3 71 -5 73 -13 C84 2 96 6 97 22 C108 38 104 58 105 72 C102 92 78 101 50 101 C22 101 -2 92 -5 72 C-4 58 -8 38 3 22 C4 6 16 2 27 -13 C29 -5 42 -3 50 -17 Z';
  if (id === 'blue_aura' || id === 'fire_aura') {
    const [outer, inner] = id === 'blue_aura' ? ['#2F7BFF', '#7FD4FF'] : ['#FF5A2E', '#FFC04D'];
    return (
      <>
        <Path d={flame} fill={outer} opacity={0.5} />
        <G transform="translate(9 11) scale(0.82)">
          <Path d={flame} fill={inner} opacity={0.5} />
        </G>
      </>
    );
  }
  if (id === 'storm_aura')
    return (
      <>
        <Circle cx="50" cy="46" r="56" fill="#7B4DEB" opacity={0.38} />
        <Circle cx="50" cy="46" r="47" fill="#B58CFF" opacity={0.25} />
        <Path d="M2 8 L-3 28 L6 26 L-1 48 M97 4 L104 22 L95 22 L103 44 M8 74 L0 84 L8 86 L3 97 M93 72 L101 80 L94 84 L99 96" stroke="#FFE7A8" strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </>
    );
  return <Circle cx="50" cy="50" r="46" fill={color} opacity={0.18} />;
}

const STAR = 'M0 -6 L1.8 -1.9 L6 -1.6 L2.8 1.2 L3.8 5.4 L0 3.1 L-3.8 5.4 L-2.8 1.2 L-6 -1.6 L-1.8 -1.9 Z';

function Trail({ id }: { id?: string | null }) {
  if (id === 'spark_trail')
    return (
      <G fill="#43D2F5">
        <Path d="M4 60 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 Z M-3 78 l1.5 -4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 Z M9 88 l1.5 -4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 Z" />
      </G>
    );
  if (id === 'star_trail')
    return (
      <G>
        <G transform="translate(7 64) scale(1.2)">
          <Path d={STAR} fill="#FFCB57" />
        </G>
        <G transform="translate(-1 82)">
          <Path d={STAR} fill="#FF9BD2" />
        </G>
        <G transform="translate(13 93) scale(0.8)">
          <Path d={STAR} fill="#8DB8FF" />
        </G>
      </G>
    );
  if (id === 'comet_trail')
    return (
      <G strokeLinecap="round" fill="none">
        <Path d="M20 58 Q4 58 -8 50" stroke="#FF6B86" strokeWidth={7} opacity={0.85} />
        <Path d="M20 70 Q4 72 -8 67" stroke="#FFCB57" strokeWidth={7} opacity={0.85} />
        <Path d="M20 82 Q4 86 -8 84" stroke="#43D2F5" strokeWidth={7} opacity={0.85} />
      </G>
    );
  return null;
}

/** Someone's ghost next to their name. Only shows once they've put gear on: it's something to show off. */
export function MiniGhost({ userId, xp, size = 26 }: { userId: string; xp: number; size?: number }) {
  const outfit = useGhost(userId);
  if (!wearsAnything(outfit)) return null;
  return (
    <View accessibilityLabel="Their ghost">
      <Ghost size={size} color={rankFor(xp).color} outfit={outfit} />
    </View>
  );
}

/** A boss. Asleep it's dimmed with closed eyes; awake it's angry. */
export function BossArt({ boss, size = 64, awake }: { boss: Boss; size?: number; awake: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <BossShape boss={boss} awake={awake} />
    </Svg>
  );
}

/** A boss without its frame, to draw inside another picture (0 to 100). */
export function BossShape({ boss, awake }: { boss: Boss; awake: boolean }) {
  const c = boss.color;
  const dark = colors.bg;
  return (
    <G>
      <Ellipse cx="50" cy="92" rx="32" ry="5" fill="#000" opacity={0.3} />
      <G opacity={awake ? 1 : 0.55}>
        {boss.shape === 'horns' ? (
          <Path d="M24 36 L12 8 L40 26 Z M76 36 L88 8 L60 26 Z" fill="#F3F6FF" stroke={dark} strokeWidth={2} strokeLinejoin="round" />
        ) : null}
        <Path
          d={
            boss.shape === 'spike'
              ? 'M50 6 L60 22 L78 16 L78 34 L94 42 L84 56 L92 72 L76 76 L72 90 L28 90 L24 76 L8 72 L16 56 L6 42 L22 34 L22 16 L40 22 Z'
              : 'M50 16 C76 16 88 36 88 58 C88 78 80 90 72 90 L28 90 C20 90 12 78 12 58 C12 36 24 16 50 16 Z'
          }
          fill={c}
          stroke={dark}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Ellipse cx="50" cy="74" rx="22" ry="12" fill="#fff" opacity={0.14} />
        {awake ? (
          <G>
            <Circle cx="36" cy="50" r="9" fill="#fff" />
            <Circle cx="64" cy="50" r="9" fill="#fff" />
            <Circle cx="34" cy="52" r="4" fill="#C81E3A" />
            <Circle cx="62" cy="52" r="4" fill="#C81E3A" />
            <Path d="M23 36 L46 45 M77 36 L54 45" stroke={dark} strokeWidth={5} strokeLinecap="round" />
            <Rect x="33" y="66" width="34" height="13" rx="5" fill={dark} />
            <Path d="M36 66 L40 73 L44 66 Z M46 66 L50 73 L54 66 Z M56 66 L60 73 L64 66 Z" fill="#fff" />
          </G>
        ) : (
          <G stroke={dark} strokeWidth={4} fill="none" strokeLinecap="round">
            <Path d="M28 52 Q36 58 44 52" />
            <Path d="M56 52 Q64 58 72 52" />
            <Path d="M44 72 Q50 69 56 72" />
          </G>
        )}
      </G>
    </G>
  );
}
