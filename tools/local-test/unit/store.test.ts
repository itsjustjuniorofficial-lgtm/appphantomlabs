import { readdirSync, readFileSync } from 'node:fs';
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

// The app has no AI (the owner's call, 2026-12-24): nothing in the app may say it does, or call one.
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const said = walk(process.cwd() + '/../../src').filter((f) => /ChatGPT|Claude|Anthropic|OpenAI|functions\/v1\/(coach|mcp)|invoke\('coach'/.test(readFileSync(f, 'utf8')));
ok('no AI company or function in the app', said.length === 0, said);
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
