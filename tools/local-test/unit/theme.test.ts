// All black: words stay readable, and nothing brings the old navy and section colors back.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { colors } from '../../../src/lib/theme';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => {
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(got));
};
const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

for (const word of ['text', 'textMuted', 'textFaint', 'accent', 'danger'] as const) {
  const got = [colors.bg, colors.surface].map((b) => Number(contrast(colors[word], b).toFixed(2)));
  ok(`${word} is readable on black and on a card`, got.every((n) => n >= 4.5), got);
}
ok('words on a white button are readable', contrast(colors.onPrimary, colors.primary) >= 7);
ok('the background is true black', colors.bg === '#000000');

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === 'regimen' ? [] : files(p)) : /\.tsx?$/.test(f) ? [p] : []; });
const all = files('../../src');
const old = all.filter((f) => !/PathArt/.test(f) && /#(0A1024|131C38|1B2749|27365F|4F7DFF|0D1530)\b/i.test(readFileSync(f, 'utf8')));
ok('no old navy left', old.length === 0, old);
const whiteOnWhite = all.filter((f) => /backgroundColor: colors\.primary,[^}]{0,80}color: '#fff'/i.test(readFileSync(f, 'utf8')));
ok('no white words on a white button', whiteOnWhite.length === 0, whiteOnWhite);

console.log(bad ? `${bad} failed` : 'All passed');
process.exit(bad ? 1 : 0);
