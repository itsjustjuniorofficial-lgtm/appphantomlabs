// Groups: a friend's link and code, joining, starting one, the leader's tools and leaving.
const { open, log, sql, as, friends, SITE, ME, B, C } = require('./kit');
(async () => {
  const t = await open({ scale: 2 });
  const { p, has, go, press, btn, shot, asked } = t;
  friends('quinn', 'riley', 'sky');
  as(B, `select create_crew('Night Owls', '👻', false)`);
  const code = sql('select code from public.crews');
  as(C, `select join_crew('${code}')`);

  // A friend's link, before you have an account.
  await go(`/join/${code}`);
  log('the link, signed out:', await has(/^Your friends are waiting$/), await has(new RegExp(`^${code}$`)));
  await shot('01-link');
  await press('Join them');
  log('sign-up remembers the code:', await has(new RegExp(`Your code is ${code}`)));
  await shot('02-sign-up');
  await t.signUp('/join/' + code);
  log('code is filled in, preview shows:', await has(/^Night Owls$/), await has(/^quinn and riley are in$/));
  log('still not in it until you tap:', sql(`select count(*) from public.crew_members where user_id='${ME}'`) === '0');
  await shot('03-start');

  // Wrong codes, and pasting a whole message.
  const box = p.getByLabel('Group code');
  await box.fill('abc'); await p.waitForTimeout(200);
  log('half a code: can’t join:', await btn('Join the group').isDisabled(), !(await has(/^Night Owls$/)));
  await box.fill('zzzzzz'); await p.waitForTimeout(900);
  log('wrong code:', await has(/^No group has that code/), await btn('Join the group').isDisabled());
  await box.fill(`Join Night Owls on Phantom Labs. Code: ${code}\nhttps://x.test/join/${code}`); await p.waitForTimeout(900);
  log('a pasted message works too:', await has(/^quinn and riley are in$/));
  await press('Join the group', 2500);
  log('in the group:', await has(/^Your group$/i), await has(/^Night Owls$/), await has(/^You$/), await has(/^quinn$/), sql(`select count(*) from public.crew_members where user_id='${ME}'`));
  await shot('04-group-empty');
  await go(`/join/${code}`);
  log('the link again just opens the group:', await has(/^Night Owls$/), new URL(p.url()).pathname === '/');

  // The group page: not the leader.
  await press(/^Night Owls\. People and settings$/, 900);
  log('group page:', await has(/^Room for 5 more\. This group is for 18 and over\.$/), await btn(/^Take /).count() === 0, await btn('Change the name').count() === 0);
  await shot('05-group-page', true);
  await press('Leave the group', 1500);
  log('left, back to the code screen:', await has(/^Got a code\?$/), /You keep your XP/.test(asked.at(-1)));

  // Start one.
  await press('Start a new group');
  await p.getByLabel('Group name').fill('fuck you'); await press('Start the group');
  log('bad name refused:', await has(/chat rules/));
  await p.getByLabel('Group name').fill('  Iron   Wolves '); await press('Start the group', 2500);
  const mine = sql(`select code from public.crews where name='Iron Wolves'`);
  log('started, just you, code is big:', await has(/^It’s just you in here$/), await has(new RegExp(`^${mine}$`)), sql(`select is_open from public.crews where name='Iron Wolves'`) === 'f');
  await shot('06-just-you');
  await go(`/join/${code}`);
  log('another group’s link:', await has(/^You’re already in Iron Wolves$/));
  await go('/');
  as(C, `select leave_crew(); select join_crew('${mine}')`);
  await p.getByText(/^riley$/).first().waitFor({ timeout: 20000 }).catch(() => {});
  log('a friend joins and shows up by themselves:', await has(/^riley$/));
  await go('/group');
  await press('Change the name'); await p.getByLabel('Group name').fill('Steel Wolves'); await press('Save the name', 1200);
  log('renamed:', await has(/^Steel Wolves$/), sql(`select count(*) from public.crews where name='Steel Wolves'`));
  await press('Take riley out of the group', 1500);
  log('taken out:', !(await has(/^riley$/)), as(C, `select peek_group('${mine}')->>'state'`) === 'no');

  await t.end();
})();
