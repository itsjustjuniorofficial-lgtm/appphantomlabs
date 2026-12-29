// Regimen: sunset, the Discipline Score, streaks, Alibis and card stock.
import { alibisLeft, bestStreak, canExcuse, Day, Days, emptyDay, heldFor, keyAt, points, scoreNow, scoreOn, shiftKey, STOCKS, stockEarned, streakNow, thingNow } from '../../../src/regimen/rules';
import { lookAt, placeOf, sunTimes } from '../../../src/regimen/sun';
import { compareLine } from '../../../src/regimen/copy';
import { PEOPLE, sampleDays } from '../../../src/regimen/sample';
import { readFileSync } from 'fs';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => {
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(got));
};
const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const near = (m: number, h: number, min: number, by = 15) => Math.abs(m - (h * 60 + min)) <= by;

// Checked against published sunset tables.
const ny = placeOf('America/New_York', -300);
const dec = sunTimes(new Date(2026, 11, 29), ny, -300), jun = sunTimes(new Date(2026, 5, 21), ny, -240);
ok('New York, late December: up 7:20, down 16:37', near(dec.rise, 7, 20) && near(dec.set, 16, 37), [hm(dec.rise), hm(dec.set)]);
ok('New York, June: up 5:25, down 20:31', near(jun.rise, 5, 25) && near(jun.set, 20, 31), [hm(jun.rise), hm(jun.set)]);
const syd = sunTimes(new Date(2026, 11, 21), placeOf('Australia/Sydney', 600), 660);
ok('Sydney, December: down 20:05', near(syd.set, 20, 5), hm(syd.set));
const ldn = sunTimes(new Date(2026, 2, 20), placeOf('Europe/London', 0), 0);
ok('London, March: down 18:14', near(ldn.set, 18, 14), hm(ldn.set));
ok('an unknown zone still gets an evening', [0, 5, 11].every((m) => { const s = sunTimes(new Date(2026, m, 15), placeOf('Etc/Unknown', 120), 120); return s.set > 900 && s.set < 1320; }));
ok('above the Arctic Circle too', [0, 5].every((m) => { const s = sunTimes(new Date(2026, m, 15), [78, 16], 60); return s.set >= 900 && s.set <= 1320; }));
const at = (h: number, m = 0) => new Date(2026, 11, 29, h, m);
ok('day at 7:02 in winter, before sunrise', lookAt(at(7, 2), dec) === 'day' && dec.rise > 7 * 60 + 2);
ok('day at noon, night at 5pm and 3am', lookAt(at(12), dec) === 'day' && lookAt(at(17), dec) === 'night' && lookAt(at(3), dec) === 'night');

const H = ['a', 'b', 'c'];
const full = (): Day => ({ ...emptyDay(H), marks: { a: 'done', b: 'done', c: 'done' }, focus: [{ planned: 25, done: 25, early: false }], line: 'ok' });
const T = '2026-12-29';
const back = (n: number, make: (i: number) => Day): Days => Object.fromEntries(Array.from({ length: n }, (_, i) => [shiftKey(T, -i), make(i)]));

ok('a full day is 100, an empty one 0', points(full()) === 100 && points(emptyDay(H)) === 0 && points(undefined) === 0);
ok('Routine 60, Lock In 20, Debrief 20', points({ ...emptyDay(H), marks: { a: 'done', b: 'done', c: 'done' } }) === 60 && points({ ...emptyDay(H), focus: [{ planned: 50, done: 50, early: false }] }) === 20 && points({ ...emptyDay(H), line: '' }) === 20);
ok('leaving early still counts for the minutes done', points({ ...emptyDay(H), focus: [{ planned: 25, done: 10, early: true }] }) === 8);
ok('a skipped habit isn’t a done one', points({ ...emptyDay(H), marks: { a: 'done', b: 'skipped' } }) === 20);

ok('14 perfect days is 100', scoreNow(back(14, full), T) === 100);
const one = back(20, (i) => (i === 3 ? emptyDay(H) : full()));
ok('one missed day costs 7', scoreNow(one, T) === 93, scoreNow(one, T));
ok('and is gone two weeks later', scoreOn(back(20, (i) => (i === 14 ? emptyDay(H) : full())), T) === 100);
const rested = back(20, (i) => (i % 7 === 2 ? emptyDay(H, [], true) : full()));
ok('rest days cost nothing', scoreNow(rested, T) === 100 && streakNow(rested, T) === 17, [scoreNow(rested, T), streakNow(rested, T)]);
ok('a rest day can’t be used to hide a missed one', scoreNow(back(20, (i) => (i === 3 ? emptyDay(H) : i === 4 ? emptyDay(H, [], true) : full())), T) === 93);
const morning = { ...back(20, full), [T]: emptyDay(H) };
ok('the score doesn’t drop at 7am', scoreNow(morning, T) === 100 && streakNow(morning, T) === 19);
ok('a new member starts at 0 and climbs 7 a day', scoreNow({ [T]: emptyDay(H) }, T) === 0 && scoreNow(back(1, full), T) === 7 && scoreNow(back(7, full), T) === 50);

ok('the streak stops at a missed day', streakNow(one, T) === 3 && bestStreak(one, T) === 16);
ok('a missed day can be excused, a kept one or today can’t', canExcuse(one, shiftKey(T, -3), T) && !canExcuse(one, shiftKey(T, -2), T) && !canExcuse(morning, T, T));
const alibi = { ...one, [shiftKey(T, -3)]: { ...one[shiftKey(T, -3)], alibi: true } };
ok('an Alibi repairs the score and the streak', scoreNow(alibi, T) === 100 && streakNow(alibi, T) === 19, [scoreNow(alibi, T), streakNow(alibi, T)]);
const three = back(20, (i) => (i >= 2 && i <= 4 ? { ...emptyDay(H), ...(i < 4 ? { alibi: true } : {}) } : full()));
ok('two a month, no more', alibisLeft(three, T) === 0 && !canExcuse(three, shiftKey(T, -4), T) && alibisLeft(three, '2026-11-20') === 2);
ok('not after two weeks', !canExcuse(back(20, (i) => (i === 15 ? emptyDay(H) : full())), shiftKey(T, -15), T));

// How long a perfect person takes to reach each card.
const first = STOCKS.map((_, i) => { for (let n = 1; n < 200; n++) if (stockEarned(back(n, full), T) >= i) return n; return -1; });
ok('cards take 1, 12, 21, 39, 71 and 112 perfect days', JSON.stringify(first) === '[1,12,21,39,71,112]', first);
ok('each is harder than the last', STOCKS.every((s, i) => !i || (s.score > STOCKS[i - 1].score && s.days > STOCKS[i - 1].days)));
const slipped = back(60, (i) => (i < 10 ? emptyDay(H) : full()));
ok('a slump never takes a card back', stockEarned(slipped, T) === 3 && heldFor(slipped, T, 70) === 0, [stockEarned(slipped, T), heldFor(slipped, T, 70)]);
ok('held days count up', heldFor(back(30, full), T, 70) === 30 - 9, heldFor(back(30, full), T, 70));

ok('half past midnight is still yesterday evening', keyAt(new Date(2026, 11, 30, 0, 30)) === T && keyAt(new Date(2026, 11, 30, 4, 1)) === '2026-12-30');
const none = { timer: false, newCard: false };
const routine = { ...emptyDay(H), marks: { a: 'done', b: 'skipped', c: 'done' } } as Day;
ok('morning: the Routine', thingNow(emptyDay(H), at(7), none) === 'routine' && thingNow(emptyDay(H), at(15), none) === 'routine');
ok('then Lock In, then nothing', thingNow(routine, at(10), none) === 'lockin' && thingNow({ ...routine, focus: full().focus }, at(15), none) === 'idle');
ok('evening: Debrief, then night', thingNow(emptyDay(H), at(20), none) === 'debrief' && thingNow(emptyDay(H), at(1), none) === 'debrief' && thingNow(full(), at(22), none) === 'night');
ok('a rest day asks for nothing', thingNow(emptyDay(H, [], true), at(7), none) === 'rest' && thingNow(emptyDay(H, [], true), at(21), none) === 'rest' && thingNow({ ...emptyDay(H, [], true), worked: true }, at(7), none) === 'routine');
ok('a running timer or a new card comes first', thingNow(emptyDay(H), at(7), { timer: true, newCard: true }) === 'timer' && thingNow(emptyDay(H), at(7), { timer: false, newCard: true }) === 'card');

// The sample member looks alive whatever day someone opens the preview.
const samples = Array.from({ length: 60 }, (_, i) => shiftKey(T, i)).map((t) => { const d = sampleDays(t); return [stockEarned(d, t), scoreNow(d, t), streakNow(d, t)]; });
ok('the sample member: Embossed, a good score, a streak', samples.every(([a, b2, c]) => a === 3 && b2 >= 70 && b2 <= 92 && c >= 5), samples.filter(([a, b2, c]) => !(a === 3 && b2 >= 70 && b2 <= 92 && c >= 5)).slice(0, 8));
ok('everyone gets a different line', new Set(PEOPLE.map((p) => compareLine(3, p.stock, p.name))).size === PEOPLE.length);

// Readable: 4.5 to 1 for words, from the palette itself.
const css = readFileSync('../../src/regimen/look.ts', 'utf8');
const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b2: string) => { const [x, y] = [lum(a), lum(b2)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const look of ['day', 'night']) {
  const line = css.split('\n').find((l) => l.startsWith(`  ${look}: { bg:`))!;
  const c = (k: string) => line.match(new RegExp(` ${k}: '(#[0-9A-F]{6})'`))![1];
  const got = [contrast(c('ink'), c('bg')), contrast(c('sub'), c('bg')), contrast(c('accent'), c('bg')), contrast(c('onButton'), c('button'))];
  ok(`${look}: every word is readable`, got.every((n) => n >= 4.5), got);
}

console.log(bad ? `${bad} failed` : 'All passed');
process.exit(bad ? 1 : 0);
