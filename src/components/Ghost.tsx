import Svg, { Ellipse, G, Path } from 'react-native-svg';

/** The Phantom Labs ghost: white, two eyes, that's it. Original art. */
export function Ghost({ size = 84 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 58) / 52} viewBox="24 20 52 58" accessibilityLabel="The Phantom Labs ghost">
      <GhostShape />
    </Svg>
  );
}

/** Without its frame, to draw inside another picture (24 to 76 across, 20 to 78 down). */
export function GhostShape() {
  return (
    <G>
      <Path d="M50 22 C66 22 74 34 74 50 L74 76 L67 70 L60 76 L53 70 L50 74 L47 70 L40 76 L33 70 L26 76 L26 50 C26 34 34 22 50 22 Z" fill="#FFFFFF" />
      <Ellipse cx="43" cy="46.5" rx="3.6" ry="4.3" fill="#000000" />
      <Ellipse cx="57" cy="46.5" rx="3.6" ry="4.3" fill="#000000" />
    </G>
  );
}
