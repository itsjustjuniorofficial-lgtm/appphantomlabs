import { readFileSync } from 'node:fs';
import { ageGroup } from '../../../src/lib/ageCheck';
import { parseRecovery } from '../../../src/lib/recovery';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => { if (!pass) { bad++; console.log('FAIL', name, got ?? ''); } };

// Apple's age groups
ok('nothing shared: no answer', ageGroup({ lowerBound: null, upperBound: null }) === null && ageGroup({}) === null);
ok('under 13', ageGroup({ lowerBound: null, upperBound: 13 }) === 'under-13' && ageGroup({ lowerBound: 0, upperBound: 12 }) === 'under-13');
ok('13 to 17', ageGroup({ lowerBound: 13, upperBound: 17 }) === 'teen' && ageGroup({ lowerBound: 16, upperBound: 18 }) === 'teen');
ok('18 and up', ageGroup({ lowerBound: 18, upperBound: null }) === 'adult' && ageGroup({ lowerBound: 18 }) === 'adult');

// "Forgot password" links
const good = parseRecovery('#access_token=a.b.c&expires_in=3600&refresh_token=r1&token_type=bearer&type=recovery');
ok('reads the reset link', !!good && good !== 'expired' && good.access === 'a.b.c' && good.refresh === 'r1', good);
ok('an old link says so', parseRecovery('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid') === 'expired');
ok('other links are left alone', parseRecovery('') === null && parseRecovery('#top') === null && parseRecovery('#access_token=a&refresh_token=b&type=signup') === null);

// What the AI consent and the privacy policy say must match what's sent (coachContext and the coach function).
const root = process.cwd() + '/../../';
const read = (f: string) => readFileSync(root + f, 'utf8');
const consent = read('src/components/AiConsent.tsx');
const privacy = read('src/app/legal/privacy.tsx');
for (const word of ['first name', 'age', 'goals', 'training', 'injuries', 'diet', 'skin and hair answers', 'sleep', 'habits', 'rank', 'streak', 'Anthropic'])
  ok(`consent and policy both mention: ${word}`, consent.includes(word) && privacy.includes(word));
ok('the coach is never sent before a yes', /const ai = canAi && live && consent === 'yes'/.test(read('src/app/coach.tsx')) && /consent !== 'yes'\) return/.test(read('src/app/looks/face-check.tsx')));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
