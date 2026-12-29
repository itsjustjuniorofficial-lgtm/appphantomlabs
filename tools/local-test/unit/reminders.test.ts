// Phone reminders: the app, the clock in SQL and the function agree, and the words stay friendly.
import { readFileSync, readdirSync } from 'node:fs';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => { if (!pass) { bad++; console.log('FAIL', name, got ?? ''); } };
const root = process.cwd() + '/../../';
const read = (f: string) => readFileSync(root + f, 'utf8');
const fn = read('supabase/functions/push/index.ts');
const sql = readdirSync(root + 'supabase/migrations').sort().map((f) => read('supabase/migrations/' + f)).join('\n');

const name = /PUSH_FUNCTION = '([^']+)'/.exec(read('src/lib/api.ts'))?.[1];
ok('the clock calls the function the app calls', !!name && sql.includes(`/functions/v1/${name}`), name);

const claim = sql.slice(sql.lastIndexOf('create or replace function public.push_claim'));
const kinds = [...claim.slice(0, claim.indexOf('\n$$;')).matchAll(/select '([a-z]+)', /g)].map((m) => m[1]);
ok('four kinds', [...new Set(kinds)].sort().join() === 'daily,done,joined,new', kinds);
ok('every kind has words', kinds.every((k) => fn.includes(`case '${k}'`)));

// The words themselves, taken out of the function.
const src = fn.slice(fn.indexOf('function words('), fn.indexOf('// ──────────────────── Web push'));
const js = src.replace(/\(kind: string, d: Record<string, unknown>\): Message/, '(kind, d)');
const words = new Function(`${js}; return words;`)() as (k: string, d: Record<string, unknown>) => { title: string; body: string; path: string };
const w = [
  words('new', { from: 'quinn', title: '100 pull-ups', id: 'a1' }),
  words('done', { from: 'quinn', title: 'Run 5 miles', id: 'a1' }),
  words('joined', { from: 'quinn', group: 'Night Owls' }),
  words('daily', { title: '100 pull-ups', id: 'a1', unit: 'reps', left: 36, hours: 60 }),
  words('daily', { title: 'Run 5 miles', id: 'a1', unit: 'miles', left: 1.8, hours: 20 }),
  words('daily', { title: 'No phone in bed, 5 nights', id: 'a1', unit: 'nights', left: 1, hours: 30 }),
];
const got = w.map((x) => `${x.title} / ${x.body} / ${x.path}`);
ok('what they say', JSON.stringify(got) === JSON.stringify([
  'quinn challenged you / 100 pull-ups. The first one done gets 25 XP extra. / /challenge/a1',
  'quinn finished it / Run 5 miles. Your turn. / /challenge/a1',
  'quinn is in Night Owls / Send them a challenge. / /',
  '36 to go / 100 pull-ups. 2 days left. / /challenge/a1',
  '1.8 miles to go / Run 5 miles. It ends today. / /challenge/a1',
  '1 night to go / No phone in bed, 5 nights. It ends tomorrow. / /challenge/a1',
]), got);
ok('never guilt, food or looks', !/fail|lazy|lose|losing|behind|weight|food|eat/i.test(got.join() + src));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exitCode = bad ? 1 : 0;
