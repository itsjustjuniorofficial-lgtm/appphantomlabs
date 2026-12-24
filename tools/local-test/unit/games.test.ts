// Community games: words, time left, and that the app's numbers match the SQL.
import { readFileSync } from 'fs';
import { BADGES } from '../../../src/lib/badges';
import { CHALLENGE_KINDS, CREW_EMOJIS, CREW_MAX, CREW_MIN, CREW_XP_PER_MEMBER, communityText, fraction, tidyCrewCode, tidyCrewName, timeLeft, weekEndsAt, winText } from '../../../src/lib/games';
import { RANKS } from '../../../src/lib/ranks';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };
const root = process.cwd().replace(/\/tools\/local-test.*$/, '');
const sql = readFileSync(`${root}/supabase/migrations/20261225000000_community_games.sql`, 'utf8');
const mcp = readFileSync(`${root}/supabase/functions/mcp/index.ts`, 'utf8');

ok('crew emoji match the SQL', sql.includes(`array[${CREW_EMOJIS.map((e) => `'${e}'`).join(',')}]`));
ok('ranks match the SQL', RANKS.filter((r) => r.minXp > 0).every((r) => sql.includes(`when p_xp >= ${r.minXp} then '${r.name}'`)));
ok('crew numbers match the SQL', sql.includes(`n < ${CREW_MIN} or`) && sql.includes(`${CREW_XP_PER_MEMBER} * n`) && sql.includes(`>= ${CREW_MAX} then`));
ok('every badge is in the SQL', BADGES.every((b) => sql.includes(`'${b.key}'`)), BADGES.filter((b) => !sql.includes(`'${b.key}'`)).map((b) => b.key));
ok('every badge is in the connector', BADGES.every((b) => mcp.includes(`key: '${b.key}', title: '${b.title}'`)));

const now = Date.parse('2026-12-24T12:00:00Z');
ok('week ends next Monday', weekEndsAt(new Date(now)) === '2026-12-28T00:00:00.000Z', weekEndsAt(new Date(now)));
ok('Sunday ends tomorrow', weekEndsAt(new Date('2026-12-27T23:00:00Z')) === '2026-12-28T00:00:00.000Z');
ok('Monday ends in a week', weekEndsAt(new Date('2026-12-28T00:00:00Z')) === '2027-01-04T00:00:00.000Z');
ok('time left', [timeLeft('2026-12-28T00:00:00Z', now), timeLeft('2026-12-25T13:00:00Z', now), timeLeft('2026-12-24T17:00:00Z', now), timeLeft('2026-12-24T11:00:00Z', now)].join('|') === '3 days left|1 day left|5 h left|ending now');

ok('goal win has no goal name', winText('goal', 'secret').text === 'finished a goal');
ok('rank and challenge wins', winText('rank', 'Gold').text === 'reached Gold rank' && winText('challenge', 'xp').text === 'won a 7-day XP challenge');
ok('unknown win is safe', winText('new-kind', '').text === 'had a win');
ok('singular units', CHALLENGE_KINDS[1].unit(1) === '1 workout' && communityText('days').mine(2) === 'You’ve added 2 active days');
ok('tidy name and code', tidyCrewName('  a   b ') === 'a b' && tidyCrewCode(' ab-c 123x') === 'ABC123');
ok('fraction is capped', fraction(5, 2) === 1 && fraction(1, 0) === 0);
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
