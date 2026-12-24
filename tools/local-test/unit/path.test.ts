import { bossAt, BOSSES, pathPoint, pathText, PATH_STEPS, shownSteps, type Adventure } from '../../../src/lib/path';
import { winText } from '../../../src/lib/games';
import { badgesFor } from '../../../src/lib/badges';

let bad = 0;
const ok = (name: string, pass: boolean, got?: unknown) => {
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(got));
};
const a: Adventure = { state: 'walking', steps: 5, path: 12, hp: 100, damage: 0, beaten: 0, justWon: false };

ok('tap moves one step', shownSteps(a, 1) === 6);
ok('uncheck moves back', shownSteps(a, -1) === 4);
ok('never past the boss or before the start', shownSteps(a, 20) === 12 && shownSteps(a, -9) === 0);
ok('at the boss, always 12', shownSteps({ ...a, state: 'fight', steps: 12 }, -3) === 12);
ok('walking text', pathText(a, 11).title === '1 step to The Snoozer', pathText(a, 11));
ok('last tap reads as reached', /^You reached/.test(pathText(a, 12).title));
ok('fight text', /Earn 30 more XP today/.test(pathText({ ...a, state: 'fight', hp: 90, damage: 60 }, 12).sub));
ok('bosses come back around', bossAt(BOSSES.length) === BOSSES[0] && bossAt(1) !== bossAt(0));
ok('win names the boss that was beaten', winText('boss', '1').text === 'beat The Snoozer' && winText('boss', '2').text === `beat ${BOSSES[1].name}`);
ok('path fits the scene', [0, PATH_STEPS].every((i) => pathPoint(i).x > 20 && pathPoint(i).x < 260));
ok('goal badges only for people who have them', !badgesFor([]).some((b) => b.key === 'goal_1') && badgesFor(['goal_1']).some((b) => b.key === 'goal_1') && !badgesFor(['goal_1']).some((b) => b.key === 'goal_5'));
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
