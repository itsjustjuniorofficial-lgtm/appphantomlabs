// The 30-day Lock In: what the squares and words say, and that the app matches the SQL.
import { readFileSync } from 'node:fs';
import { BADGES } from '../../../src/lib/badges';
import { HABIT_IDEAS, STRETCH_HABITS } from '../../../src/lib/checkIn';
import { winText } from '../../../src/lib/games';
import { LOCK_IN_DAYS, LOCK_IN_IDEAS, LOCK_IN_MAX_HABITS, LOCK_IN_XP, lockInText, lockInView, type LockInInfo } from '../../../src/lib/lockIn';
import type { Habit } from '../../../src/lib/types';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => {
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(got));
};
const root = process.cwd() + '/../../';
const sql = readFileSync(root + 'supabase/migrations/20261228000000_lock_in.sql', 'utf8');
const T = '2027-01-10';
const habit = (id: string, done: string[]): Habit => ({ id, title: id, icon: 'x', difficulty: 'easy', createdAt: '', completions: done, proofs: {} }) as unknown as Habit;
const info = (days: number, ids = ['a', 'b'], more: Partial<NonNullable<LockInInfo['now']>> = {}): LockInInfo => ({
  finished: 0,
  now: { startedOn: '2027-01-01', finishedAt: null, habitIds: ids, days: Array.from({ length: days }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`), ...more },
});

ok('nothing on', lockInView(null, [], T).state === 'none' && lockInView({ now: null, finished: 0 }, [], T).state === 'none');
const half = lockInView(info(5), [habit('a', [T]), habit('b', [])], T);
ok('one of two done: no square yet', half.filled === 5 && !half.todayFilled && half.doneToday === 1, half);
ok('says one more', lockInText(half) === '1 more habit to fill today’s square.', lockInText(half));
const full = lockInView(info(5), [habit('a', [T]), habit('b', [T]), habit('c', [])], T);
ok('both done: square 6 at once', full.filled === 6 && full.todayFilled, full);
ok('the server caught up: still 6', lockInView(info(5, ['a', 'b'], { days: ['x', 'y', 'z', 'w', 'v', T] }), [habit('a', [T]), habit('b', [T])], T).filled === 6);
ok('unchecked after the server knew: back to 5', lockInView(info(5, ['a', 'b'], { days: ['x', 'y', 'z', 'w', 'v', T] }), [habit('a', [T]), habit('b', [])], T).filled === 5);
ok('a deleted habit doesn’t count against you', lockInView(info(5), [habit('a', [T])], T).todayFilled);
const gone = lockInView(info(5), [], T);
ok('all deleted: keeps squares, asks for new ones', gone.filled === 5 && !gone.todayFilled && /Pick new ones/.test(lockInText(gone)), gone);
ok('square 30 shows before the server says so', lockInView(info(29), [habit('a', [T]), habit('b', [T])], T).filled === 30);
ok('finished stays 30', lockInView(info(30, ['a'], { finishedAt: '2027-01-30T10:00:00Z' }), [habit('a', [])], T).filled === 30);
ok('last one', /One more day/.test(lockInText(lockInView(info(28), [habit('a', [T]), habit('b', [T])], T))));

// The app and the database must agree.
ok('30 squares in the SQL', sql.includes(`>= ${LOCK_IN_DAYS} then`));
ok('the same XP', sql.includes(`award_xp(p_user, ${LOCK_IN_XP},`));
ok('the same number of habits', sql.includes(`not between 1 and ${LOCK_IN_MAX_HABITS} then`));
const keys = [...sql.matchAll(/array_append\(b, '(\w+)'\)/g)].map((m) => m[1]);
ok('every badge in the SQL is in the app', keys.length > 25 && keys.every((k) => BADGES.some((b) => b.key === k)), keys.filter((k) => !BADGES.some((b) => b.key === k)));
ok('every badge in the app is in the SQL', BADGES.every((b) => keys.includes(b.key)), BADGES.filter((b) => !keys.includes(b.key)).map((b) => b.key));
ok('the win has words', winText('lockin', '30').text === 'finished a 30-day Lock In');

// Ideas: phone-free ones are there, and nothing about food limits, weight or looks.
const ideas = [...HABIT_IDEAS, ...STRETCH_HABITS.map((h) => h.title), ...LOCK_IN_IDEAS.flatMap((g) => g.items.map((i) => i.title))];
ok('phone-free ideas', ideas.filter((t) => /phone|scroll/i.test(t)).length >= 6, ideas);
ok('nothing to avoid', !ideas.some((t) => /sugar|calorie|fast(ing)?\b|weight\b|jaw|face|diet|skip/i.test(t)), ideas);
ok('titles fit the database', ideas.every((t) => t.length <= 60));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
