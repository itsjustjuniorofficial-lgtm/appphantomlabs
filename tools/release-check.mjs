// What's still missing before the App Store? Run: node tools/release-check.mjs
// Steps are in docs/APPSTORE.md.
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = JSON.parse(read('app.json')).expo;
const guide = read('docs/APPSTORE.md');
const png = readFileSync(new URL('../' + app.icon.replace('./', ''), import.meta.url));
const between = (a, b) => guide.split(a)[1]?.split(b)[0].trim() ?? '';
const keywords = between('**Keywords** (100 max):\n\n```\n', '\n```');
const description = between('**Description**:\n\n```\n', '\n```');
const promo = between('**Promotional text** (170 max):\n\n> ', '\n');
const subtitle = between('**Subtitle** (30 max): `', '`');

const checks = [
  ['Support email is in the app (step 1)', /SUPPORT_EMAIL = '[^'@\s]+@[^'@\s]+'/.test(read('src/lib/contact.ts'))],
  ['Expo project is linked (made by the first `npx testflight`)', !!app.extra?.eas?.projectId],
  ['Apple’s age check is on (step 4)', app.ios.entitlements?.['com.apple.developer.declared-age-range'] === true],
  ['Version is 1.0.0 or later', Number(app.version.split('.')[0]) >= 1],
  ['iPhone only, so no iPad screenshots are needed', app.ios.supportsTablet === false],
  ['Encryption question is answered', app.ios.config?.usesNonExemptEncryption === false],
  // PNG header: width and height at byte 16 and 20, color type at 25 (4 and 6 have transparency).
  ['Icon is 1024 × 1024 without transparency', png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === 1024 && ![4, 6].includes(png[25])],
  ['Phone apps show no prices', /SHOWS_PLANS = Platform\.OS !== 'ios' && Platform\.OS !== 'android'/.test(read('src/lib/access.ts'))],
  ['Listing text fits', subtitle.length > 0 && subtitle.length <= 30 && promo.length > 0 && promo.length <= 170 && keywords.length > 0 && keywords.length <= 100 && description.length > 0 && description.length <= 4000],
];
for (const [name, ok] of checks) console.log(`${ok ? '✅' : '⬜️'} ${name}`);
const left = checks.filter(([, ok]) => !ok).length;
console.log(left ? `\n${left} left. See docs/APPSTORE.md.` : '\nReady to submit.');
process.exitCode = left ? 1 : 0;
