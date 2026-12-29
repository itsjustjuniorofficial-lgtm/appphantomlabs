// Challenges and groups: the list matches the SQL, the words, the amounts, codes, and what nobody should be dared to do.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import * as c from '../../../src/lib/challenges';
import { peekText, tidyCode, tidyName, weekEndsAt, type Challenge, type Group } from '../../../src/lib/group';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => { if (!pass) { bad++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const is = (name: string, got: unknown, want: unknown) => ok(name, JSON.stringify(got) === JSON.stringify(want), got);

const root = process.cwd() + '/../../';
const sql = readFileSync(root + 'supabase/migrations/20261230000000_friend_challenges.sql', 'utf8');

// The ready-made ones must say the same as the database: that's where the XP comes from.
const rows = [...sql.matchAll(/^\s*\('([a-z0-9]+)', '((?:[^']|'')+)', '([a-z]+)', (\d+), (\d+), ([137])\)/gm)].map((m) => ({ key: m[1], title: m[2].replace(/''/g, "'"), unit: m[3], target: +m[4], xp: +m[5], minDays: +m[6] }));
is('16 in the SQL', rows.length, 16);
for (const r of rows) {
  const p = c.PRESETS.find((x) => x.key === r.key);
  is(`${r.key} matches`, p && { key: p.key, title: p.title, unit: p.unit, target: p.target, xp: p.xp, minDays: p.minDays }, r);
}
is('none only in the app', c.PRESETS.length, rows.length);
ok('own ones pay the same in both', new RegExp(`\\b${c.OWN_XP}\\b`).test(sql) && c.OWN_XP === 50 && c.FIRST_XP === 25);
ok('nothing about food, weight or looks', !c.PRESETS.some((p) => /food|eat|sugar|calor|weigh|abs\b|lean|jaw/i.test(p.title)));

// What nobody should be dared to do, in the app and in the database alike.
const no = ['No eating for a day', 'Skip dinner', 'skip your lunch', 'Lose 5 pounds', 'Stay up all night', 'All nighter', 'No sleep', 'Hold your breath 3 min', 'Drink 5 beers', 'Get drunk', 'Punch someone', 'Cut yourself', 'Kill yourself', 'Don’t eat today', 'Water fasting', 'Steal a sign', 'Burn 500 calories', 'Self harm'];
const yes = ['Shoot 50 free throws', '100 pull-ups', 'Drink 8 glasses of water', 'Read 100 pages', 'No phone at dinner', 'Kill 100 squats', 'Cut the grass', 'Eat breakfast 5 days', 'Bike to school', 'Hit the gym 3 times', 'Walk the dog', 'Practice guitar', 'Fast 5k', 'Breakfast run'];
is('unsafe ones are refused', no.filter((t) => !c.isUnsafe(t)), []);
is('normal ones are fine', yes.filter((t) => c.isUnsafe(t)), []);
try {
  const db = execFileSync('su', ['postgres', '-c', 'psql -q -t -A -d phantom'], { input: `select coalesce(string_agg(t, '|'), '') from unnest(array[${[...no, ...yes].map((t) => `'${t.replace(/'/g, "''")}'`).join(',')}]) t where public.challenge_unsafe(t)`, stdio: ['pipe', 'pipe', 'pipe'] }).toString().trim();
  is('the database says the same', db.split('|'), no);
} catch {
  console.log('→ no local database, so the SQL copy of the unsafe list was not checked (./run.sh db first)');
}

// Numbers
is('numbers', [c.num(50000), c.num(3.2), c.num(0.1 + 0.2), c.num(64)], ['50,000', '3.2', '0.3', '64']);
is('amounts', [c.amount(30, 'reps'), c.amount(1, 'miles'), c.amount(2.5, 'miles'), c.amount(1, 'nights'), c.amount(5, 'km'), c.amount(50000, 'steps')], ['30', '1 mile', '2.5 miles', '1 night', '5 km', '50,000 steps']);
for (const p of c.PRESETS) { const [a, b] = c.quickAdds(p.unit, p.target); ok(`quick buttons fit ${p.key}`, a < b && b <= p.target, [a, b]); }
is('typed amounts', [c.parseAmount('30', 'reps', 100), c.parseAmount('3,2', 'miles', 5), c.parseAmount('3.25', 'km', 5), c.parseAmount('12,000', 'steps', 50000)], [30, 3.2, 3.25, 12000]);
ok('bad amounts say why', ['', '0', 'abc', '-3'].every((t) => typeof c.parseAmount(t, 'reps', 100) === 'string') && /whole/.test(String(c.parseAmount('2.5', 'reps', 100))) && /way past/.test(String(c.parseAmount('301', 'reps', 100))));

// Time
const now = Date.parse('2026-12-29T12:00:00Z');
const inH = (h: number) => c.timeLeft(new Date(now + h * 3600000).toISOString(), now);
is('time left', [inH(168), inH(71.9), inH(50), inH(30), inH(23.9), inH(1.2), inH(0.5), inH(-1)], ['7 days left', '3 days left', '2 days left', '1 day left', '24 h left', '1 h left', '30 min left', 'time’s up']);
is('the board ends next Monday', [weekEndsAt(new Date('2026-12-29T12:00:00Z')), weekEndsAt(new Date('2026-12-27T23:59:00Z')), weekEndsAt(new Date('2026-12-28T00:00:00Z'))], ['2027-01-04T00:00:00.000Z', '2026-12-28T00:00:00.000Z', '2027-01-04T00:00:00.000Z']);
is('places', [1, 2, 3, 4, 8, 11, 21].map(c.place), ['1st', '2nd', '3rd', '4th', '8th', '11th', '21st']);

// The line under a challenge
const ch = (people: [string, number, boolean?][]): Challenge => ({ id: 'x', preset: 'pullups', title: '100 pull-ups', unit: 'reps', target: 100, xp: 100, days: 3, everyone: true, by: 'me', createdAt: '', endsAt: new Date(now + 9e7).toISOString(), logs: [], people: people.map(([id, total, done]) => ({ id, total, finishedAt: done ? 'x' : null })) });
const line = (...p: [string, number, boolean?][]) => c.challengeLine(ch(p), 'me', (i) => i);
is('lines', [line(['q', 80], ['me', 64]), line(['q', 100, true], ['me', 64]), line(['me', 64], ['q', 0]), line(['me', 0], ['q', 0]), line(['me', 100, true], ['q', 3]), line(['q', 100, true], ['me', 100, true]), line(['q', 100, true], ['r', 100, true], ['me', 0]), line(['me', 5]), line(['q', 3], ['r', 0])],
  ['You’re at 64. q is at 80.', 'You’re at 64. q already finished.', 'You’re at 64. Nobody else has started.', 'Nobody has started. Be the first.', 'You finished first.', 'You finished 2nd.', 'You haven’t started. 2 people already finished.', 'You’re at 5.', 'q and r are on it.']);
const m = (id: string, weekXp: number) => ({ id, username: id, totalXp: 0, weekXp });
is('board line', [c.boardLine([m('q', 420), m('me', 380)], 'me'), c.boardLine([m('me', 420), m('q', 380)], 'me'), c.boardLine([m('me', 50), m('q', 50)], 'me'), c.boardLine([m('me', 0), m('q', 0)], 'me'), c.boardLine([m('me', 0)], 'me')],
  ['41 XP and you’re first.', 'You’re first, 40 XP ahead.', 'You’re tied for first. One more and it’s yours.', 'Nobody has any XP yet this week. Go first.', '']);

// Votes waiting: not yours, not voted, not struck, from the last two days
const g = (logs: Partial<Challenge['logs'][number]>[]) => ({ live: [{ ...ch([['me', 1], ['q', 1]]), logs: logs.map((l, i) => ({ id: String(i), user: 'q', amount: 1, day: '', camera: false, at: new Date(now - 1000 * i).toISOString(), struck: false, legit: 0, no: 0, mine: null, ...l })) }] }) as unknown as Group;
is('to vote on', c.toJudge(g([{}, { user: 'me' }, { mine: true }, { struck: true }, { at: new Date(now - 49 * 3600000).toISOString() }]), 'me', now).map((x) => x.log.id), ['0']);
ok('push-ups can use the camera', c.isPushups({ title: '300 push-ups', unit: 'reps' }) && c.isPushups({ title: 'Diamond pushups', unit: 'reps' }) && !c.isPushups({ title: '100 pull-ups', unit: 'reps' }) && !c.isPushups({ title: 'Push-ups', unit: 'minutes' }));

// Codes
is('codes', ['k7xr2p', ' K7X-R2P ', 'Join Night Owls on Phantom Labs and I’ll challenge you. Code: K7XR2P\nhttps://x.test/app/join/K7XR2P', 'https://x.test/join/k7xr2p', 'K7XR2P99', 'ab'].map(tidyCode), ['K7XR2P', 'K7XR2P', 'K7XR2P', 'K7XR2P', 'K7XR2P', 'AB']);
is('names', tidyName('  Night   Owls '), 'Night Owls');
ok('every answer to a code has words', (['none', 'full', 'age', 'no'] as const).every((state) => peekText({ state, teen: true, name: '', people: [] }).length > 10));

console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exitCode = bad ? 1 : 0;
