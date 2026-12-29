// App Store screenshots with made-up people, at the size Apple asks for (1206 x 2622): out/store-*.png. Not a test. See docs/APPSTORE.md.
const { open, sql, as, ME, B, C, D } = require('./kit');
(async () => {
  const t = await open({ width: 402, height: 874, scale: 3, username: 'phantom' });
  const { p, go, press, shot } = t;
  await t.inGroup('quinn', 'riley', 'sky');
  const day = `(now() at time zone 'utc')::date`;
  as(B, `select start_challenge('pullups', null, null, null, 7)`);
  as(C, `select start_challenge('run5', null, null, null, 3)`);
  const [pull, run] = ['pullups', 'run5'].map((k) => sql(`select id from public.group_challenges where preset='${k}'`));
  for (const [who, id, n] of [[D, run, 5], [ME, run, 3.2], [B, run, 2], [ME, pull, 34], [ME, pull, 30], [B, pull, 35], [C, pull, 50], [C, pull, 30]]) as(who, `select log_challenge('${id}', ${n}, ${day})`);
  // What they had from challenges earlier in the week.
  for (const [who, n] of [[B, 280], [ME, 250], [C, 120]]) sql(`insert into public.xp_events (user_id, amount, reason, ref) values ('${who}', ${n}, 'challenge', 'gc:earlier')`);
  for (const [who, text] of [[B, 'who’s running tonight'], [C, 'already did my pull-ups 😤'], [D, 'ran all 5 before school'], [ME, 'ok I’m not losing to sky again. 6pm?'], [B, 'in']]) as(who, `insert into public.messages (body, crew_id) select '${text}', crew_id from public.crew_members where user_id='${who}'`);
  for (const id of sql(`select id from public.group_logs where user_id = '${ME}'`).split('\n')) as(D, `select vote_log(${id}, true)`);
  const code = sql('select code from public.crews');

  await go('/', 2500); await shot('store-1-group');
  await go('/challenge/' + pull, 2200); await shot('store-2-challenge');
  await go('/challenge/new', 1500); await shot('store-3-new');
  await go('/challenges', 2000); await shot('store-4-challenges');
  await go('/chat', 2500); await shot('store-5-chat');
  await go('/profile', 1800); await shot('store-6-you');
  await go('/challenge/' + pull, 1500); await press('Add mine'); await p.getByLabel('How many you did').fill('36'); await press('Add', 1500); await p.waitForTimeout(1200); await shot('store-7-done');
  await press('Share it', 1200); await shot('store-8-share');
  // The join screen, as someone new sees it.
  await go('/group'); await press('Leave the group', 1500); await p.getByLabel('Group code').fill(code); await p.waitForTimeout(1200); await shot('store-0-join');
  await t.end();
})();
