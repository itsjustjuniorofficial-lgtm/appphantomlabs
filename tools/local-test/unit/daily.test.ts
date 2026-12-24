import { readFileSync } from 'node:fs';
import { GEAR, gearById, isUnlocked, nextGear, SLOTS, unlockedGear, wearsAnything } from '../../../src/lib/gear';
import { CREW_BOSSES, crewBoss } from '../../../src/lib/games';
import { MISSIONS, missionById, missionFor } from '../../../src/lib/missions';
import { BOSSES } from '../../../src/lib/path';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => {
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(got));
};
const root = process.cwd() + '/../../';
const sql = readFileSync(root + 'supabase/migrations/20261226000000_daily.sql', 'utf8');
const none = { perfect: 0, bosses: 0, crew: 0, missions: 0 };

// Missions
const days = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2026, 11, 24 + i)).toISOString().slice(0, 10));
ok('a different mission every day', days.every((d, i) => !i || missionFor(d) !== missionFor(days[i - 1])));
ok('all of them come up', new Set(days.map((d) => missionFor(d).id)).size === MISSIONS.length);
ok('swapping gives the other kind', days.every((d) => missionFor(d, true).kind !== missionFor(d).kind));
ok('ids fit the database and are unique', MISSIONS.every((m) => /^[a-z0-9_]{2,24}$/.test(m.id)) && new Set(MISSIONS.map((m) => m.id)).size === MISSIONS.length);
ok('nothing about texting, dieting, weight or looks', !MISSIONS.some((m) => /text |message|call |diet|calorie|weight|weigh|skip a|fast(ing)?\b|mirror|jaw/i.test(`${m.title} ${m.how}`)));
ok('water and push-ups are in', !!missionById('water') && !!missionById('pushups'));

// Gear: the app and the database must agree.
const rows = [...sql.slice(sql.indexOf('insert into public.gear_items')).matchAll(/\('(\w+)', '(\w+)', '(\w+)', (\d+)\)/g)].map((m) => m.slice(1).join(' '));
ok('gear matches the SQL', JSON.stringify(rows.sort()) === JSON.stringify(GEAR.map((g) => `${g.id} ${g.slot} ${g.need} ${g.amount}`).sort()), rows);
ok('new: nothing unlocked, one perfect day away from the beanie', unlockedGear(none).length === 0 && nextGear(none)?.id === 'beanie', nextGear(none));
ok('after a perfect day: something close is next', nextGear({ ...none, perfect: 1 })?.amount === 3, nextGear({ ...none, perfect: 1 }));
ok('all unlocked: nothing next', nextGear({ perfect: 999, bosses: 999, crew: 999, missions: 999 }) === null);
ok('unlock at exactly the amount', isUnlocked(gearById('shades')!, { ...none, missions: 3 }) && !isUnlocked(gearById('shades')!, { ...none, missions: 2 }));
ok('every slot has something', SLOTS.every((s) => GEAR.some((g) => g.slot === s.slot)));
ok('wears anything', !wearsAnything(null) && !wearsAnything({ hat: null }) && wearsAnything({ hat: 'crown' }));

// Bosses
const fn = readFileSync(root + 'supabase/functions/push/index.ts', 'utf8');
ok('reminders name the same bosses', BOSSES.every((b) => fn.includes(`'${b.name}'`)) && fn.includes(BOSSES.map((b) => `'${b.name}'`).join(', ')));
const mondays = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(2026, 11, 28 + 7 * i)).toISOString());
const pushName = readFileSync(root + 'src/lib/api.ts', 'utf8').match(/PUSH_FUNCTION = '([^']+)'/)?.[1];
ok('the app and the clock call the same reminder function', !!pushName && sql.includes(`/functions/v1/${pushName}'`));
ok('a new crew boss every week, then around again', new Set(mondays.slice(0, 5).map((d) => crewBoss(d).name)).size === CREW_BOSSES.length && crewBoss(mondays[5]) === crewBoss(mondays[0]));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
