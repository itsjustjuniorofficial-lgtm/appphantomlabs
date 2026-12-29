// Challenges, part two: your own ones, once-a-day ones, half miles, and what an ended one looks like.
const { open, log, sql, as, ME, B, C } = require('./kit');
(async () => {
  const t = await open({ scale: 2 });
  const { p, has, go, press, btn, shot } = t;
  await t.inGroup('quinn', 'riley', 'sky');
  as(B, `select start_challenge('pullups', null, null, null, 3)`);
  const pull = sql(`select id from public.group_challenges where preset='pullups'`);
  as(ME, `select log_challenge('${pull}', 100, (now() at time zone 'utc')::date)`); as(C, `select log_challenge('${pull}', 100, (now() at time zone 'utc')::date)`);

  // Your own one, for one friend.
  await go('/challenge/new');
  await press('Make your own');
  const name = p.getByLabel('Name of the challenge');
  await name.fill('No eating for a day'); await p.getByLabel('How many').last().fill('1'); await press('days'); await press('Send it');
  log('unsafe one refused:', await has(/^Not that one\. Nothing about skipping food/));
  await name.fill('kill myself challenge'); await press('Send it'); log('crisis words get 988:', await has(/call or text 988/));
  await name.fill('Shoot 50 free throws'); await p.getByLabel('How many').last().fill('50'); await press('times'); await press('riley'); await press('1 day'); await press('Send it', 2000);
  log('for riley only, 50 XP:', sql(`select title || ' ' || xp || ' ' || everyone || ' ' || (select count(*) from group_challenge_people x where x.challenge_id = c.id) from public.group_challenges c where preset is null`) === 'Shoot 50 free throws 50 false 2', !(await has(/^quinn$/)));
  await shot('17-own');
  await press('Call it off', 1500); log('called off:', sql(`select count(*) from public.group_challenges where preset is null`));

  // Nights: one tap a day.
  as(B, `select start_challenge('nophone', null, null, null, 7)`);
  const night = sql(`select id from public.group_challenges where preset='nophone'`);
  await go('/challenge/' + night, 1800); await press('I did it last night', 1200);
  log('one night, done for today:', await has(/^4 nights to go$/), await btn('Done for today').isDisabled());
  await shot('18-nights');

  // Miles, with half miles.
  as(B, `select start_challenge('run5', null, null, null, 3)`);
  const run = sql(`select id from public.group_challenges where preset='run5'`);
  await go('/challenge/' + run, 1800); await press('+0.5', 1200); await press('Add mine'); await p.getByLabel('How many you did').fill('2,7'); await press('Add', 1200);
  log('3.2 miles:', await has(/^3\.2$/), await has(/^1\.8 miles to go$/));
  await shot('19-miles');

  // Over: the winner, and running it back.
  sql(`update public.group_challenges set ends_at = now() - interval '1 hour' where id = '${pull}'`);
  await go('/challenge/' + pull, 1800);
  log('over:', await has(/^You won this one\.$/), await btn(/Undo|No way/).count() === 0);
  await shot('20-over', true);
  await press('Run it back', 900); log('same one is picked:', await p.getByRole('button', { name: /^100 pull-ups/ }).getAttribute('aria-selected') === 'true', await btn('3 days').getAttribute('aria-selected') === 'true');
  await go('/challenges', 1800); log('under Over:', await has(/^Over$/i), await has(/^You won this one\.$/));
  await go('/challenge/99999999-9999-9999-9999-999999999999'); log('a challenge that’s gone:', await has(/^It’s gone$/));
  await t.end();
})();
