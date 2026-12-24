// Crisis help: who gets it, and the coach being gone for good.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { helpFor } from '../../../src/lib/safety';
import { QUESTIONS, PART_TEXT } from '../../../src/lib/checkIn';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

for (const t of ['i want to kill myself', 'sometimes I want to die', 'i don’t want to be here anymore', 'been thinking about suicide', 'i cut myself', 'gonna kms', 'I stopped eating to get lean', 'starving myself this week', 'i throw up after meals'])
  ok('988: ' + t, /988/.test(helpFor(t) ?? ''), helpFor(t));
for (const t of ['day 3 done, lets go', 'that leg day killed me', 'cutting for summer', 'ran 5 kms today', 'anyone down for a mile run?', 'im starving after practice', 'cut my hair today'])
  ok('no pop-up: ' + t, helpFor(t) === null, helpFor(t));

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const src = process.cwd() + '/../../src';
const named = walk(src).filter((f) => /phantom coach|ask the coach|coachTalk|['"/]coach['"]/i.test(readFileSync(f, 'utf8')) && !/push-ups\.tsx$/.test(f));
ok('the coach only counts push-ups', named.length === 0, named);
const words = [...QUESTIONS.map((q) => q.prompt('Phantom', {} as never)), ...Object.values(PART_TEXT).flatMap((t) => [t.hello, t.done])];
ok('the check-in doesn’t talk like a person', !words.some((w) => /\bI\b|I’(m|ll|ve)|\bme\b/.test(w)), words.filter((w) => /\bI\b|I’(m|ll|ve)|\bme\b/.test(w)));

console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
if (bad) process.exit(1);
