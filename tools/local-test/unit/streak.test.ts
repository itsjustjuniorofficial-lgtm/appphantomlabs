import { streakOf } from '../../../src/lib/dates';
const cases: [string, string[], string, number, boolean][] = [
  ['S1', ['2026-12-16', '2026-12-15', '2026-12-14'], '2026-12-16', 3, true],
  ['S2', ['2026-12-15', '2026-12-14'], '2026-12-16', 2, true],
  ['S3', ['2026-12-16', '2026-12-14', '2026-12-13', '2026-12-12'], '2026-12-16', 4, false],
  ['S4', ['2026-12-16', '2026-12-14', '2026-12-12'], '2026-12-16', 3, false],
  ['S5', ['2026-12-19', '2026-12-17', '2026-12-15'], '2026-12-19', 2, false],
  ['S6', ['2026-12-16', '2026-12-13'], '2026-12-16', 1, true],
  ['S7', ['2026-12-14', '2026-12-13'], '2026-12-16', 2, false],
  ['S8', [], '2026-12-16', 0, true],
];
let bad = 0;
for (const [n, d, t, days, ready] of cases) {
  const s = streakOf(d, t);
  const ok = s.days === days && s.freezeReady === ready;
  if (!ok) bad++;
  console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(s));
}
console.log(bad ? 'FAILED' : 'ALL PASSED');
