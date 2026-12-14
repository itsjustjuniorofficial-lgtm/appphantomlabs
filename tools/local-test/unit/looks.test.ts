// Looks round: color season, scent profiles, the glow-up plan, tanning tips, Phantom picks.
// All answers here are made up.
import { colorSeason } from '../../../src/lib/colors';
import { glowUpPlan, looksProfile, PRODUCTS, sortedFor, tanTips, tipsFor } from '../../../src/lib/looks';
import { SCENT_PROFILES, scentProfileFor } from '../../../src/lib/scents';
import { activeQuestions } from '../../../src/lib/coach';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };
const P = (a: Record<string, unknown>) => looksProfile(a as never);

// ── Color season ──
ok('no veins → no season', colorSeason(P({ hairColor: 'Black' })) === null);
ok('veins only → no season', colorSeason(P({ veins: 'Blue or purple' })) === null);
const s1 = colorSeason(P({ veins: 'Green or olive', sunReact: 'Burns a little, then tans', hairColor: 'Dark brown', eyeColor: 'Light brown / hazel' }));
ok('warm + medium → Autumn', s1?.season === 'Autumn' && s1.undertone === 'warm', s1?.season);
const s2 = colorSeason(P({ veins: 'Green or olive', sunReact: 'Burns easily, barely tans', hairColor: 'Blonde', eyeColor: 'Blue / gray' }));
ok('warm + light → Spring', s2?.season === 'Spring', s2?.season);
const s3 = colorSeason(P({ veins: 'Blue or purple', sunReact: 'Burns easily, barely tans', hairColor: 'Black', eyeColor: 'Blue / gray' }));
ok('cool + dark hair on light skin → Winter', s3?.season === 'Winter', s3?.season);
const s4 = colorSeason(P({ veins: 'Blue or purple', sunReact: 'Burns a little, then tans', hairColor: 'Light brown', eyeColor: 'Green' }));
ok('cool + light → Summer', s4?.season === 'Summer', s4?.season);
const s5 = colorSeason(P({ veins: 'Blue or purple', sunReact: 'Deep skin, almost never burns', hairColor: 'Black', eyeColor: 'Dark brown' }));
ok('cool + deep → Winter', s5?.season === 'Winter', s5?.season);
const s6 = colorSeason(P({ veins: 'A mix / can’t tell', sunReact: 'Tans easily, rarely burns', hairColor: 'Light brown' }));
ok('mixed veins → Neutral', s6?.season === 'Neutral' && s6.undertone === 'neutral', s6?.season);
for (const s of [s1, s2, s3, s4, s5, s6]) {
  ok(`${s?.season}: swatches are hex colors`, !!s && [...s.best, ...s.neutrals, ...s.avoid].every((c) => /^#[0-9A-F]{6}$/i.test(c.hex)) && s.best.length >= 5);
}

// ── Scent ──
ok('4 scent profiles, no fruity', SCENT_PROFILES.length === 4 && !SCENT_PROFILES.some((p) => /fruit/i.test(p.title)));
ok('scent answers map', scentProfileFor('Vanilla & sweet')?.id === 'vanilla' && scentProfileFor('Bourbon & whiskey')?.id === 'bourbon'
  && scentProfileFor('Tobacco & smoky')?.id === 'tobacco' && scentProfileFor('Fresh & clean')?.id === 'fresh' && scentProfileFor(undefined) === undefined);
ok('every profile has cologne, wash and lotion', SCENT_PROFILES.every((p) => p.colognes.length >= 2 && p.bodyWash.length >= 1 && p.lotion.length >= 1));

// ── Glow-up plan ──
const basics = glowUpPlan(P({ looksEffort: 'Just the basics' }));
ok('basics → 3 steps, skin first', basics.length === 3 && basics[0].href === '/looks/skin', basics.map((s) => s.title));
const allIn = glowUpPlan(P({ looksEffort: 'All in: full glow-up', looksWilling: ['Get a tan', 'Whiten my teeth', 'Smell good every day'] }));
ok('all in → 8 steps', allIn.length === 8, allIn.length);
ok('willing picks come right after skin', allIn[1].href === '/looks/tan' && allIn[2].href === '/looks/teeth' && allIn[3].href === '/looks/scent', allIn.map((s) => s.href));
ok('no duplicate steps', new Set(allIn.map((s) => s.href)).size === allIn.length);
const serious = glowUpPlan(P({ looksEffort: 'Pretty serious', looksWilling: ['Daily skincare'] }));
ok('serious → 5 steps', serious.length === 5, serious.length);
ok('empty profile still gives a plan', glowUpPlan(P({})).length === 3);

// ── Tanning ──
const burner = tanTips(P({ sunReact: 'Burns easily, barely tans', sunTan: 'Pale, want a tan' }));
ok('burns easily → self-tanner only', burner.some((t) => /self-tanner only/.test(t.body)));
ok('wants a tan → gradual lotion title', burner.some((t) => t.title === 'Start with a gradual tanning lotion'));
ok('happy pale → pale is a look', tanTips(P({ sunTan: 'Pale, happy with it' }))[0].title === 'Pale is a look');
ok('no tanning beds suggested', !burner.some((t) => /tanning bed/i.test(t.body) && !/never|skip|no /i.test(t.body)));
ok('tan section has tips', tipsFor('tan', P({}), false).length >= 5);

// ── Products ──
const cleansers = PRODUCTS.find((c) => c.id === 'cleansers')!;
const sorted = sortedFor(cleansers.products, P({ skinType: 'Oily' }));
ok('Phantom picks listed first', sorted[0].product.pick === true, sorted[0].product.name);
ok('new categories exist', ['whitening', 'tanning', 'eyedrops'].every((id) => PRODUCTS.some((c) => c.id === id)));
ok('Manscaped in shaving', PRODUCTS.find((c) => c.id === 'shaving')!.products.some((p) => /Manscaped/.test(p.name) && p.pick));
ok('no lightening products', !PRODUCTS.some((c) => c.products.some((p) => /lighten|bleach/i.test(p.name))));

// ── Check-in questions ──
const looksAnswers = { focusAreas: ['Looks'] } as never;
const keys = activeQuestions(looksAnswers).map((q) => q.key);
ok('looks questions asked', ['looksEffort', 'looksWilling', 'sunTan', 'sunReact', 'veins', 'hairColor', 'eyeColor', 'scent'].every((k) => keys.includes(k)), keys);
const noLooks = activeQuestions({ focusAreas: ['Gym'] } as never).map((q) => q.key);
ok('not asked without Looks', !noLooks.includes('veins') && !noLooks.includes('scent'));

console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
