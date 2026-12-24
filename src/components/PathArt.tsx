import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Boss } from '../lib/path';
import { colors } from '../lib/theme';

/** Your character: the Phantom Labs ghost, glowing in your rank's color. */
export function Ghost({ size = 40, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="46" fill={color} opacity={0.18} />
      <Path
        d="M50 12 C71 12 82 28 82 48 L82 86 L71 78 L61 87 L50 78 L39 87 L29 78 L18 86 L18 48 C18 28 29 12 50 12 Z"
        fill="#EEF3FF"
        stroke={color}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      {/* A headband in the rank color, tied at the back. */}
      <Path d="M20 34 C35 27 65 27 80 34 L81 43 C65 36 35 36 19 43 Z" fill={color} />
      <Path d="M20 36 L6 30 L10 40 L4 47 L19 43 Z" fill={color} />
      <Ellipse cx="42" cy="53" rx="5" ry="7" fill={colors.bg} />
      <Ellipse cx="62" cy="53" rx="5" ry="7" fill={colors.bg} />
      <Path d="M46 67 Q52 72 58 67" stroke={colors.bg} strokeWidth={3} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** A boss. Asleep it's dimmed with closed eyes; awake it's angry. */
export function BossArt({ boss, size = 64, awake }: { boss: Boss; size?: number; awake: boolean }) {
  const c = boss.color;
  const dark = colors.bg;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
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
    </Svg>
  );
}
