import { Text, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { muscleTier, type Muscle } from '../lib/muscles';
import { RANKS } from '../lib/ranks';
import { colors, type } from '../lib/theme';

/**
 * A stylized front and back body made of rounded muscle shapes, each colored
 * by that muscle's rank. Drawn on a 200 × 400 grid; shapes are written for the
 * left half and mirrored for the right.
 */
type Shape = { muscle: Muscle; d: string };

const FRONT: Shape[] = [
  { muscle: 'shoulders', d: 'M82 70 C68 66 55 74 53 90 C53 99 57 105 62 108 C66 97 73 87 84 80 Z' },
  { muscle: 'chest', d: 'M98 78 L86 76 C77 80 70 88 68 101 C71 113 83 119 98 117 Z' },
  { muscle: 'biceps', d: 'M61 112 C54 116 50 129 50 143 C52 151 58 153 63 149 C67 137 69 123 67 112 Z' },
  { muscle: 'forearms', d: 'M50 156 C44 166 40 182 40 199 C42 207 48 207 51 203 C56 188 60 171 60 157 Z' },
  { muscle: 'abs', d: 'M87 123 L97 123 L97 138 L87 138 Z' },
  { muscle: 'abs', d: 'M87 141 L97 141 L97 156 L87 156 Z' },
  { muscle: 'abs', d: 'M87 159 L97 159 L97 174 L87 174 Z' },
  { muscle: 'abs', d: 'M88 177 L97 177 L97 196 L90 193 Z' },
  { muscle: 'obliques', d: 'M83 122 C77 134 75 162 79 192 L85 196 L84 122 Z' },
  { muscle: 'quads', d: 'M80 206 C71 224 69 254 73 284 C77 296 88 298 94 290 C98 264 98 234 97 212 Z' },
  { muscle: 'calves', d: 'M76 314 C71 332 71 354 76 372 C80 381 88 381 90 373 C92 354 92 332 88 314 Z' },
];

const BACK: Shape[] = [
  { muscle: 'lats', d: 'M78 88 C71 102 71 124 77 150 C83 161 91 166 98 168 L98 136 C92 114 86 98 78 88 Z' },
  { muscle: 'upperBack', d: 'M98 58 L90 62 C82 67 76 72 73 79 C84 84 92 102 98 132 Z' },
  { muscle: 'shoulders', d: 'M80 72 C67 68 55 75 53 91 C53 100 57 106 62 108 C66 97 72 88 82 82 Z' },
  { muscle: 'triceps', d: 'M61 112 C54 116 50 129 50 143 C52 151 58 153 63 149 C67 137 69 123 67 112 Z' },
  { muscle: 'forearms', d: 'M50 156 C44 166 40 182 40 199 C42 207 48 207 51 203 C56 188 60 171 60 157 Z' },
  { muscle: 'lowerBack', d: 'M88 171 L97 173 L97 198 L85 196 C85 186 86 178 88 171 Z' },
  { muscle: 'glutes', d: 'M98 202 C86 198 76 204 76 221 C76 235 88 241 98 237 Z' },
  { muscle: 'hamstrings', d: 'M78 243 C74 259 74 276 78 291 C84 297 92 295 94 289 C96 273 96 258 96 244 Z' },
  { muscle: 'calves', d: 'M76 310 C69 323 69 341 75 357 C81 367 90 363 92 353 C94 337 92 321 88 310 Z' },
];

/** Hands, knees, feet: drawn in the base color, not tappable. */
const JOINTS_FRONT = 'M88 54 L112 54 L114 68 L86 68 Z M82 198 L118 198 L110 214 L100 220 L90 214 Z';
const JOINTS_BACK = 'M88 54 L112 54 L114 68 L86 68 Z';

/** Mirror a path across the middle (x = 100). Paths only use absolute commands. */
function mirror(d: string): string {
  return d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${200 - Number(x)} ${y}`);
}

const UNTRAINED = '#1A2338';
const BASE = '#121A2B';

function fillFor(points: number): { fill: string; opacity: number } {
  const tier = muscleTier(points);
  if (tier < 0) return { fill: UNTRAINED, opacity: 1 };
  return { fill: RANKS[tier].color, opacity: 0.55 + tier * 0.05 };
}

function Figure({
  shapes,
  joints,
  points,
  selected,
  today,
  onSelect,
  width,
}: {
  shapes: Shape[];
  joints: string;
  points: Record<Muscle, number>;
  selected: Muscle | null;
  today: Set<Muscle>;
  onSelect: (m: Muscle) => void;
  width: number;
}) {
  const sides = (d: string) => [d, mirror(d)];
  return (
    <Svg width={width} height={width * 2} viewBox="0 0 200 400">
      <Ellipse cx={100} cy={32} rx={17} ry={21} fill={BASE} />
      <Path d={joints + ' ' + mirror(joints)} fill={BASE} />
      {/* Hands, knees and feet */}
      {[38, 162].map((x) => (
        <Ellipse key={`h${x}`} cx={x + (x < 100 ? 6 : -6)} cy={216} rx={6} ry={9} fill={BASE} />
      ))}
      {[84, 116].map((x) => (
        <Ellipse key={`k${x}`} cx={x} cy={302} rx={9} ry={7} fill={BASE} />
      ))}
      {[82, 118].map((x) => (
        <Ellipse key={`f${x}`} cx={x} cy={390} rx={10} ry={5} fill={BASE} />
      ))}
      {shapes.flatMap((s, i) =>
        sides(s.d).map((d, side) => {
          const { fill, opacity } = fillFor(points[s.muscle]);
          const isSel = selected === s.muscle;
          return (
            <Path
              key={`${i}-${side}`}
              d={d}
              fill={fill}
              fillOpacity={opacity}
              stroke={isSel ? '#FFFFFF' : today.has(s.muscle) ? colors.accent : '#26314D'}
              strokeWidth={isSel ? 2.5 : today.has(s.muscle) ? 1.6 : 1}
              strokeDasharray={!isSel && today.has(s.muscle) ? '4 3' : undefined}
              strokeLinejoin="round"
              onPress={() => onSelect(s.muscle)}
            />
          );
        })
      )}
    </Svg>
  );
}

export function BodyMap({
  points,
  selected,
  today,
  onSelect,
  width = 150,
}: {
  points: Record<Muscle, number>;
  selected: Muscle | null;
  today: Muscle[];
  onSelect: (m: Muscle) => void;
  width?: number;
}) {
  const todaySet = new Set(today);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
      {[
        { label: 'Front', shapes: FRONT, joints: JOINTS_FRONT },
        { label: 'Back', shapes: BACK, joints: JOINTS_BACK },
      ].map((f) => (
        <View key={f.label} style={{ alignItems: 'center', gap: 4 }}>
          <Figure
            shapes={f.shapes}
            joints={f.joints}
            points={points}
            selected={selected}
            today={todaySet}
            onSelect={onSelect}
            width={width}
          />
          <Text style={type.label}>{f.label}</Text>
        </View>
      ))}
    </View>
  );
}
