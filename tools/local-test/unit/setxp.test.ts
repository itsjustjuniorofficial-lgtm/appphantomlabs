// Every habit pays a set amount: the app and the SQL agree, and nobody can pick.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { STRETCH_HABITS } from '../../../src/lib/checkIn';
import { LOCK_IN_IDEAS } from '../../../src/lib/lockIn';
import { TOUR_STEPS } from '../../../src/lib/tour';
import { PAID_HABITS_PER_DAY, XP_HABIT } from '../../../src/lib/types';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => {
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(got));
};
const root = process.cwd() + '/../../';
const sql = readFileSync(root + 'supabase/migrations/20261229000000_set_xp.sql', 'utf8');

ok('the same XP in the SQL', sql.includes(`habit_xp constant integer := ${XP_HABIT};`));
ok('the same daily limit', sql.includes(`paid_a_day constant integer := ${PAID_HABITS_PER_DAY};`));
ok('the SQL never looks at easy, medium or hard', !/h\.difficulty|xp_for\(h/.test(sql));
ok('ideas don’t carry an amount', [...STRETCH_HABITS, ...LOCK_IN_IDEAS.flatMap((g) => g.items)].every((h) => !('difficulty' in h)));
ok('the tour says the set amount', TOUR_STEPS[0].lines[0].includes(`${XP_HABIT} XP`) && !/how hard/.test(TOUR_STEPS[0].lines[0]), TOUR_STEPS[0].lines[0]);
const picks = execSync(`grep -rnE "setDifficulty|XP_BY_DIFFICULTY" ${root}src || true`).toString();
ok('nowhere to pick it', !picks, picks);

console.log(bad ? `${bad} failed` : 'All passed');
process.exit(bad ? 1 : 0);
