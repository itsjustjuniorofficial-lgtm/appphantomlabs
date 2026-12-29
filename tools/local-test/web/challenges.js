// Challenges: starting one, adding to it, votes, finishing first and the card to share. own.js has the rest.
const { open, log, sql, as, ME, B, C, D } = require('./kit');
(async () => {
  const t = await open({ scale: 2 });
  const { p, has, go, press, btn, shot } = t;
  await t.inGroup('quinn', 'riley', 'sky');
  log('nothing going on:', await has(/^Nothing going on yet$/));

  // Start one for everyone.
  await press('Challenge your friends', 900);
  log('six to pick from, 10 more:', await has(/^100 pull-ups$/), await has(/^10 more$/), !(await has(/^Read 100 pages$/)));
  log('100 pull-ups can’t be 1 day:', await btn('1 day').isDisabled(), await has(/^This one needs at least 3 days\.$/));
  await shot('10-new', true);
  await press('10 more'); log('more:', await has(/^Read 100 pages$/), await has(/^Study 5 hours$/));
  await press(/^100 pull-ups/); await press('3 days'); await press('Send it', 2000);
  const pull = sql(`select id from public.group_challenges where preset='pullups'`);
  log('sent, opens it:', p.url().endsWith(pull), await has(/^100 to go$/), await has(/^[23] days left$/), sql(`select days || ' ' || everyone from public.group_challenges`));

  // Add to it.
  await press('+5', 1200); log('+5:', await has(/^\+5 XP$/), await has(/^95 to go$/));
  await press('Add mine');
  await p.getByLabel('How many you did').fill('2.5'); await press('Add'); log('half a pull-up:', await has(/^Use a whole number\.$/));
  await p.getByLabel('How many you did').fill('9000'); await press('Add'); log('way too many:', await has(/^That’s way past the goal/));
  await p.getByLabel('How many you did').fill('59'); await press('Add', 1200);
  log('59 more:', await has(/^\+59 XP$/), await has(/^36 to go$/), sql(`select total_xp from public.profiles where id='${ME}'`));
  as(B, `select log_challenge('${pull}', 80, (now() at time zone 'utc')::date)`); as(C, `select log_challenge('${pull}', 35, (now() at time zone 'utc')::date)`);
  await go('/challenge/' + pull, 2200);
  log('friends’ numbers, your undo, their vote buttons:', await has(/^80$/), await btn('Undo').count() === 2, await btn('No way').count() === 2, await btn('Legit').count() === 2);
  await shot('11-live', true);

  // Votes: two people don't buy it.
  const log80 = sql(`select id from public.group_logs where amount = 80`);
  await press('No way', 1200); // the oldest is last: quinn's 80
  log('one No way isn’t enough:', await has(/1 no way/), sql(`select log_struck(${log80})`) === 'f');
  as(D, `select vote_log(${log80}, false)`);
  await go('/challenge/' + pull, 2000);
  log('two is:', await has(/^The group didn’t buy it, so it doesn’t count\.$/), sql(`select total_xp from public.profiles where id='${B}'`) === '0');
  await press(/^No way/, 1200);
  log('take it back and it counts again:', !(await has(/didn’t buy it/)), sql(`select total_xp from public.profiles where id='${B}'`) === '80');

  // The Group and Challenges tabs.
  await go('/', 2000);
  log('board:', (await t.body()).match(/THIS WEEK’S XP|This week’s XP/i) !== null, await has(/^17 XP and you’re first\.$/), await has(/^You’re at 64\. quinn is at 80\.$/));
  await shot('12-group');
  await go('/challenges', 2000);
  log('votes waiting:', await has(/^Do you buy it\?$/i), await btn('Legit').count() === 2);
  await shot('13-challenges');
  await press('Legit', 1200); log('voted, one left:', await btn('Legit').count() === 1);

  // Undo, then finish it first.
  await go('/challenge/' + pull, 2000);
  await press('Undo', 1200); log('undid the 5:', await has(/^41 to go$/), sql(`select total_xp from public.profiles where id='${ME}'`));
  await press('Add mine'); await p.getByLabel('How many you did').fill('45'); await press('Add', 1800);
  log('finished first, pop-up:', await has(/^Done, and you were first\. \+25 XP extra\.$/), sql(`select total_xp from public.profiles where id='${ME}'`));
  await shot('14-finished');
  await press('Share it', 1500);
  log('card to post:', await p.getByLabel('Your card to share').count() === 1, await has(/^Done\. First of 4\.$/), !(await p.getByLabel('Your card to share').innerHTML()).includes('quinn'));
  await shot('15-share');
  const [file] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), press('Share or save it')]);
  await file.saveAs(require('./kit').out + '16-card.png');
  log('picture saved:', file.suggestedFilename(), require('fs').statSync(require('./kit').out + '16-card.png').size > 20000);
  await go('/challenge/' + pull, 1800);
  log('done page:', await has(/^Done\. You were first\.$/), await btn('Add mine').count() === 0);

  await t.end();
})();
