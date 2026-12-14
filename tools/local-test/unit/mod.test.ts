import { checkMessage, checkBio } from '../../../src/lib/moderation';
const cases: [string, boolean, 'msg'|'bio'][] = [
  ['Day 3 done, lets go!', true, 'msg'],
  ['follow me on ig @jay.lifts', true, 'msg'],
  ['add my snap: jayjay22', true, 'msg'],
  ['check out https://mysite.com', false, 'msg'],
  ['go to mysite.com now', false, 'msg'],
  ['text me 555 123 4567', false, 'msg'],
  ['email jay@gmail.com', false, 'msg'],
  ['this is shitty', false, 'msg'],
  ['f u c k this', false, 'msg'],
  ['you are a b1tch', false, 'msg'],
  ['push it to the limit', true, 'msg'],
  ['I ran 5.2 miles, 10,000 steps today', true, 'msg'],
  ['Grinding since 2024. yt: jaytrains · linktr.ee/jay', true, 'bio'],
  ['call 5551234567', false, 'bio'],
  ['hmu jay@gmail.com', false, 'bio'],
  ['kill yourself', false, 'msg'],
  ['I benched 225 for 5 reps at 6:30am', true, 'msg'],
];
let bad = 0;
for (const [t, ok, kind] of cases) {
  const r = kind === 'msg' ? checkMessage(t) : checkBio(t);
  const pass = r.ok === ok;
  if (!pass) bad++;
  console.log(pass ? 'PASS' : 'FAIL', kind, JSON.stringify(t), r.ok ? 'allowed' : 'blocked: ' + (r as any).reason);
}
console.log(bad ? `${bad} failed` : 'all passed');
