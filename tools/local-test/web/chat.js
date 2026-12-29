// The group chat: only your group, reactions, report, block, 988, and the moderator pages.
const { open, log, sql, as, ME, B, C, D } = require('./kit');
(async () => {
  const t = await open({ scale: 2 });
  const { p, has, go, press, btn, shot } = t;
  await t.inGroup('quinn', 'riley');
  as(B, `insert into public.messages (body, crew_id) select 'who’s running tonight', id from public.crews`);
  as(C, `insert into public.messages (body, crew_id) select 'riley here', id from public.crews`);
  sql(`insert into public.messages (user_id, body) values ('${B}', 'old public message')`);
  await go('/chat', 2500);
  log('only the group’s messages:', await has(/^who’s running tonight$/), !(await has(/^old public message$/)));
  const box = p.locator('textarea').last();
  await box.fill('me. 6pm'); await press('Send message', 1200);
  log('sent to the group:', sql(`select crew_id is not null from public.messages where body='me. 6pm'`) === 't', !(await has(/call or text 988/)));
  await shot('30-chat');
  await box.fill('i want to kill myself'); await press('Send message', 900);
  log('988 for the person typing:', await has(/call or text 988/));
  await shot('31-help');
  await press('Close help'); log('can be closed:', !(await has(/call or text 988/)));
  await box.fill('you fucking suck'); await press('Send message'); log('filter:', await has(/chat rules/));
  await p.getByText('riley here').click(); await p.waitForTimeout(300); await press('React 🔥', 900);
  log('reaction:', await btn('🔥 1, you reacted').count() === 1);
  await p.getByText('who’s running tonight').click(); await press(/Report quinn/, 900);
  log('reported and hidden for you:', !(await has(/^who’s running tonight$/)), sql(`select count(*) from public.message_reports`));
  await p.getByText('riley here').click(); await press('Block riley', 1200);
  log('blocked, message gone:', !(await has(/^riley here$/)), sql(`select count(*) from public.blocks`));

  await go('/user/quinn', 1500); log('friend’s page:', await has(/^quinn$/), await has(/^This week$/), !(await has(/Add friend/)));
  await shot('32-friend');
  await go('/settings/blocked'); log('blocked list:', await has(/^riley$/)); await press('Unblock', 1000); log('unblocked:', await has(/haven’t blocked anyone/));

  await go('/settings/moderate'); log('not a moderator:', await has(/^This page is for moderators\.$/));
  sql(`insert into public.moderators (user_id) values ('${ME}')`);
  await go('/settings', 1800); log('moderator links:', await has(/^Reported messages$/), await has(/^App numbers$/));
  await press('Reported messages', 1500); log('the report:', await has(/^who’s running tonight$/), await has(/^1 report/));
  await press('Ban', 1500); log('banned:', await has(/^Banned from posting$/), sql(`select count(*) from public.community_bans`));
  await go('/settings/stats', 1800); log('app numbers:', await has(/Came back the next day/));

  // Someone in another group can't read it.
  sql(`insert into auth.users(id,email) values ('${D}','sky@x.test'); insert into public.profiles (id, username, display_name) values ('${D}','sky','sky'); insert into public.private_profiles (id, birthdate) values ('${D}','2000-01-01')`);
  log('outsider reads nothing:', as(D, `select count(*) from public.messages where crew_id is not null`));
  await t.end();
})();
