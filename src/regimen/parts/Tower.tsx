import { memo, useMemo } from 'react';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { useRoom } from '../look';

/**
 * One building, one window per minute. By day each minute inks a window, by
 * night it lights one. They go in no order anyone could guess, like a real one.
 */
export const Tower = memo(function Tower({ minutes, done, height, maxWidth }: { minutes: number; done: number; height: number; maxWidth: number }) {
  const { look, c } = useRoom();
  const plan = useMemo(() => {
    const cols = Math.max(3, Math.round(Math.sqrt(minutes / 2)));
    const rows = Math.ceil(minutes / cols);
    const top = minutes - (rows - 1) * cols; // the odd ones live on the top floor
    const spots: { x: number; y: number }[] = [];
    for (let r = 0; r < rows; r++) {
      const n = r === 0 ? top : cols;
      for (let i = 0; i < n; i++) spots.push({ x: ((cols - n) / 2 + i) * 14 + 9, y: r * 18 + 12 });
    }
    let seed = 97;
    const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const order = spots.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(roll() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const w = cols * 14 + 11;
    const h = rows * 18 + 14;
    const set = top < cols ? ((cols - top) / 2) * 14 : 0;
    const body = set ? `M0 ${h}V20H${set}V2H${w - set}V20H${w}V${h}Z` : `M0 ${h}V2H${w}V${h}Z`;
    let hatch = '';
    for (let y = (set ? 20 : 2) + 1.8; y < h; y += 1.9) hatch += `M${w} ${y}h7`;
    if (set) for (let y = 3.8; y < 20; y += 1.9) hatch += `M${w - set} ${y}h7`;
    return { spots, order, w, h, body, hatch, mast: w / 2 };
  }, [minutes]);
  const full = { w: plan.w + 9, h: plan.h + 26 };
  const k = Math.min(height / full.h, maxWidth / full.w, 2.7);
  const lit = new Set(plan.order.slice(0, done));
  const day = look === 'day';
  return (
    <Svg width={full.w * k} height={full.h * k} viewBox={`-1 -24 ${full.w} ${full.h}`} accessibilityLabel={`${done} of ${minutes} minutes`}>
      <Path d={`M${plan.mast} 2V-22`} stroke={day ? c.ink : '#414B58'} strokeWidth={1.1} />
      {day ? <Path d={plan.hatch} stroke={c.ink} strokeWidth={0.6} /> : null}
      <Path d={plan.body} fill={day ? c.bg : '#0E1115'} stroke={day ? c.ink : '#414B58'} strokeWidth={1} />
      <G>
        {plan.spots.map((p, i) => (
          <Rect key={i} x={p.x} y={p.y} width={7} height={10.5} fill={lit.has(i) ? (day ? c.ink : c.accent) : day ? 'none' : '#171C22'} stroke={day ? c.ink : lit.has(i) ? c.accent : '#2C343E'} strokeWidth={0.7} />
        ))}
      </G>
    </Svg>
  );
});
