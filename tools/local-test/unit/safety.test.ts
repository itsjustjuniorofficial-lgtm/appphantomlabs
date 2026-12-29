// Crisis help: who gets it, and nothing in the app that talks back.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { helpFor } from '../../../src/lib/safety';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

for (const t of ['i want to kill myself', 'sometimes I want to die', 'i don’t want to be here anymore', 'been thinking about suicide', 'i cut myself', 'gonna kms', 'I stopped eating to get lean', 'starving myself this week', 'i throw up after meals'])
  ok('988: ' + t, /988/.test(helpFor(t) ?? ''), helpFor(t));
for (const t of ['day 3 done, lets go', 'that leg day killed me', 'cutting for summer', 'ran 5 kms today', 'anyone down for a mile run?', 'im starving after practice', 'cut my hair today'])
  ok('no pop-up: ' + t, helpFor(t) === null, helpFor(t));

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const src = process.cwd() + '/../../src';
const read = (f: string) => readFileSync(f, 'utf8');
const named = walk(src).filter((f) => /phantom coach|coachTalk|['"/]coach['"]/i.test(read(f)));
ok('no coach left', named.length === 0, named);
// Every place where someone types words of their own has to check them (names of groups and challenges, chat).
const typed = ['app/start.tsx', 'app/group.tsx', 'app/challenge/new.tsx', 'components/ChatRoom.tsx'].filter((f) => !/helpFor\(/.test(read(join(src, f))));
ok('typed words get the 988 check', typed.length === 0, typed);

console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
if (bad) process.exit(1);
