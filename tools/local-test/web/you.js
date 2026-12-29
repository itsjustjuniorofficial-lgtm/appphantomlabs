// You, Settings, old addresses, and deleting the account.
const { open, log, sql, ME } = require('./kit');
(async () => {
  const t = await open({ scale: 2 });
  const { p, has, go, press, shot } = t;
  await t.inGroup();

  // You and Settings.
  await go('/profile');
  log('you:', await has(/^og\.phantom$/), await has(/^Finished first$/), await has(/^Rank ladder$/));
  await shot('07-you');
  await press(/^Settings$/, 900);
  log('settings:', await has(/^Reminders$/), await has(/^Blocked people$/), await has(/^Terms of use$/), !(await has(/^App numbers$/)));
  await shot('08-settings');
  await press('Back'); await press('Share my rank', 900);
  log('rank card:', await p.getByLabel('Your card to share').count() === 1);

  // Old addresses open the app, not an error.
  for (const old of ['/invite/quinn', '/community', '/gym', '/diet', '/looks', '/habits', '/ranks']) { await go(old, 1300); log(old + ' opens the group:', await has(/^Night Owls$/)); }

  await go('/settings');
  await press('Delete account', 2500);
  log('deleted, group gone with its last person:', await has(/^Create account$/), sql(`select count(*) from public.profiles where id='${ME}'`), sql(`select count(*) from public.crews where name='Night Owls'`));
  await t.end();
})();
