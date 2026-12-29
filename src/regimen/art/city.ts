/**
 * One skyline, used three ways: engraved on paper by day, dark behind one lamp
 * at night, and pressed into the Embossed card (tools/regimen/cards.py has a copy).
 * The ground is y = 0, up is negative, and it's 390 wide. `k` makes it taller or shorter.
 */
type Kind = 'flat' | 'set' | 'tank' | 'spire';
const NEAR: [number, number, number, Kind][] = [
  [-8, 46, 150, 'flat'], [40, 34, 206, 'set'], [76, 40, 118, 'tank'], [118, 30, 246, 'spire'], [150, 44, 164, 'set'],
  [196, 30, 112, 'flat'], [228, 40, 226, 'set'], [270, 34, 140, 'tank'], [306, 42, 192, 'flat'], [350, 48, 128, 'set'],
];
const FAR: [number, number, number][] = [[14, 30, 196], [64, 24, 150], [104, 22, 170], [140, 26, 214], [186, 30, 186], [222, 20, 160], [258, 28, 206], [296, 22, 232], [334, 30, 170], [366, 30, 196]];
const f = (n: number) => +n.toFixed(1);

function outline(x: number, w: number, h: number, kind: Kind): string {
  const y = -h;
  if (kind === 'set') {
    const a = w * 0.18;
    const b = w * 0.34;
    return `M${x} 0V${f(y + 34)}H${f(x + a)}V${f(y + 14)}H${f(x + b)}V${f(y)}H${f(x + w - b)}V${f(y + 14)}H${f(x + w - a)}V${f(y + 34)}H${x + w}V0Z`;
  }
  if (kind === 'spire') {
    const c = x + w / 2;
    return `M${x} 0V${f(y + 46)}H${x + 4}V${f(y + 28)}H${x + 9}L${c - 1} ${f(y + 6)}V${f(y - 26)}H${c + 1}V${f(y + 6)}L${x + w - 9} ${f(y + 28)}H${x + w - 4}V${f(y + 46)}H${x + w}V0Z`;
  }
  return `M${x} 0V${f(y)}H${x + w}V0Z`;
}
const legs = (c: number, y: number) => `M${f(c - 7)} ${f(y)}v-10M${f(c + 7)} ${f(y)}v-10M${f(c)} ${f(y)}v-10`;
const barrel = (c: number, y: number) => `M${f(c - 9)} ${f(y - 10)}v-15l9 -8l9 8v15Z`;
/** Left edge of the shaded side at a given height, so hatching never leaves the building. */
function rightEdge(x: number, w: number, h: number, kind: Kind, up: number): number {
  const down = h - up;
  if (kind === 'set') return down < 14 ? x + w - w * 0.34 : down < 34 ? x + w - w * 0.18 : x + w;
  if (kind === 'spire') return down < 28 ? 0 : down < 46 ? x + w - 4 : x + w;
  return x + w;
}

export type Building = { body: string; hatch: string; windows: string; legs?: string; barrel?: string; shade?: string };
const cache = new Map<number, { near: Building[]; far: { body: string; lines: string }[] }>();

export function city(k: number) {
  const key = Math.round(k * 20) / 20;
  const hit = cache.get(key);
  if (hit) return hit;
  const near = NEAR.map(([x, w, h0, kind]) => {
    const h = h0 * key;
    const e = x + w * 0.6;
    let hatch = '';
    for (let up = f(h - 0.9); up > 1; up -= 1.75) {
      const r = rightEdge(x, w, h, kind, up);
      if (r > e) hatch += `M${f(e)} ${f(-up)}H${f(r)}`;
    }
    let windows = '';
    for (let y = -h + (kind === 'spire' ? 56 : kind === 'set' ? 42 : 12); y < -4; y += 9.5) for (let v = x + 4.5; v < e - 4; v += 5.8) windows += `M${f(v)} ${f(y)}v4.6`;
    const b: Building = { body: outline(x, w, h, kind), hatch, windows };
    if (kind === 'tank') {
      const c = x + w * 0.52;
      b.legs = legs(c, -h);
      b.barrel = barrel(c, -h);
      b.shade = [0, 1, 2, 3, 4, 5].map((i) => `M${f(c - 1 + i * 1.7)} ${f(-h - 27)}v17`).join('');
    }
    return b;
  });
  const far = FAR.map(([x, w, h0]) => {
    const h = h0 * key;
    let lines = '';
    for (let l = x + 2.5; l < x + w; l += 2.9) lines += `M${f(l)} ${f(-h)}V0`;
    return { body: `M${x} 0V${f(-h)}H${x + w}V0`, lines };
  });
  const made = { near, far };
  cache.set(key, made);
  return made;
}

/** Lit windows at night, few and dim. The same ones every time. */
export function lateWindows(k: number): { x: number; y: number; o: number }[] {
  let seed = 11;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: { x: number; y: number; o: number }[] = [];
  NEAR.forEach(([x, w, h0, kind]) => {
    const h = h0 * k;
    for (let y = -h + (kind === 'spire' ? 56 : kind === 'set' ? 44 : 14); y < -30; y += 9.5) for (let v = x + 5; v < x + w - 6; v += 6.5) if (roll() > 0.8) out.push({ x: f(v), y: f(y), o: +(0.3 + roll() * 0.5).toFixed(2) });
  });
  return out;
}

/** The engraver's sun: horizontal lines inside a circle, wider apart near the top. */
export const SUN = (() => {
  let d = '';
  for (let y = -54, s = 1.7; y < 56; y += s) {
    const half = Math.sqrt(56 * 56 - y * y);
    d += `M${f(-half)} ${f(y)}H${f(half)}`;
    s = 1.7 + (56 - y) * 0.022;
  }
  return d;
})();

/** Rain that repeats exactly every 240 down and 52 left, so the loop has no seam. */
export const RAIN = { dy: 240, dx: 52 };
export function rainPath(w: number, h: number): string {
  let seed = 77;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let d = '';
  for (let i = 0; i < (w * 34) / 390; i++) {
    const x0 = roll() * (w + 60 + (h / RAIN.dy) * RAIN.dx);
    const y0 = roll() * RAIN.dy;
    const l = 12 + roll() * 20;
    for (let n = -1; n * RAIN.dy < h; n++) d += `M${f(x0 - n * RAIN.dx)} ${f(y0 + n * RAIN.dy)}l${f(-l * 0.216)} ${f(l)}`;
  }
  return d;
}

/** The one on the roof. 0 to 150, feet near y = 146. */
export const CLOAK = 'M54 4 C66 5 74 15 75 29 C76 37 80 42 86 48 C94 60 95 84 94 108 L98 146 L84 141 L74 148 L62 142 L50 149 L38 142 L24 147 L12 139 L-10 144 C4 124 16 100 21 78 C24 64 27 54 33 47 C38 41 37 34 37 27 C38 13 44 4 54 4Z';
