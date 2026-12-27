// The 30-day Lock In: start it from Track, fill squares, crew view, finish it, share cards, today's workout on Track.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execSync } = require('child_process');
const fs = require('fs');
const photoColor = new Map();
let nextColor = 'red';
const out = require('path').join(__dirname, '..', 'out') + '/';
const fixtures = require('path').join(__dirname, 'fixtures') + '/';
const SECRET = 'local-test-secret-that-is-at-least-32-chars-long';
const SUB = '55555555-5555-5555-5555-555555555555';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600;
const head = b64({ alg: 'HS256', typ: 'JWT' }), body = b64({ sub: SUB, role: 'authenticated', aud: 'authenticated', exp });
const JWT = `${head}.${body}.${crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url')}`;
const user = { id: SUB, aud: 'authenticated', role: 'authenticated', email: 'ui@x.test', email_confirmed_at: new Date().toISOString(),
  user_metadata: { display_name: 'Phantom', username: 'ui.tester', birthdate: '2005-01-10' }, app_metadata: {}, created_at: new Date().toISOString() };
const session = { access_token: JWT, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'local', user };
const log = (...a) => console.log(...a);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  // The first-time tour pop-up: these scripts skip it (tour.js tests it).
  await p.addLocatorHandler(p.getByText('Welcome to Phantom Labs', { exact: true }), async () => { await p.getByText('I’ll explore on my own', { exact: true }).click(); });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|realtime|websocket/i.test(m.text())) errs.push('console: ' + m.text()); });
  p.on('dialog', (d) => d.accept());
  await ctx.route('https://accpgpaaidjbnftfgcrf.supabase.co/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname.startsWith('/auth/v1/signup') || u.pathname.startsWith('/auth/v1/token')) return json(session);
    if (u.pathname === '/auth/v1/user') return json(user);
    if (u.pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204 });
    if (u.pathname.startsWith('/rest/v1/')) {
      const headers = { ...req.headers(), authorization: `Bearer ${JWT}` };
      delete headers.apikey; delete headers.host;
      const r = await route.fetch({ url: 'http://localhost:3999' + u.pathname.slice('/rest/v1'.length) + u.search, headers });
      return route.fulfill({ response: r });
    }
    if (u.pathname.startsWith('/storage/v1/object/sign/') && req.method() === 'GET') {
      const blue = u.pathname.includes('blue') || photoColor.get(u.pathname.split('/').pop()) === 'blue';
      return route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(fixtures + (blue ? 'blue.png' : 'red.png')) });
    }
    if (u.pathname.startsWith('/storage/v1/object/sign/')) {
      const { paths = [] } = JSON.parse(req.postData() || '{}');
      return json(paths.map((path) => ({ path, signedURL: `/object/sign/proofs/${path}?token=t`, error: null })));
    }
    if (u.pathname.startsWith('/storage/v1/object/list/')) return json([]);
    if (u.pathname.startsWith('/storage/v1/object/') && req.method() === 'POST') {
      const [, , , , bucket, ...rest] = u.pathname.split('/');
      const name = rest.join('/');
      if (name.includes('/progress/')) photoColor.set(name.split('/').pop(), nextColor);
      execSync(`su postgres -c "psql -q -d phantom -c \\"insert into storage.objects (bucket_id, name, owner) values ('${bucket}', '${name}', '${SUB}')\\""`);
      return json({ Key: `${bucket}/${name}`, Id: crypto.randomUUID() });
    }
    return json({});
  });

  const shot = (n) => p.screenshot({ path: out + n + '.png' });
  const full = (n) => p.screenshot({ path: out + n + '.png', fullPage: true });
  const tap = async (text) => { await p.getByText(text, { exact: true }).last().click(); await p.waitForTimeout(800); };
  const type = async (text) => { await p.locator('textarea').last().fill(text); await p.getByRole('button', { name: /^(Send answer|Add answer)$/ }).click(); await p.waitForTimeout(800); };
  const has = async (re) => (await p.getByText(re).count()) > 0;

  await p.goto('http://localhost:8765/'); await p.waitForTimeout(2500);
  const i = p.locator('input');
  await i.nth(0).fill('Phantom'); await i.nth(1).fill('ui.tester'); await i.nth(2).fill('ui@x.test'); await i.nth(3).fill('password123');
  await i.nth(4).fill('01'); await i.nth(5).fill('10'); await i.nth(6).fill('2005');
  await p.getByText('Create account', { exact: true }).last().click(); await p.waitForTimeout(4000);

  await tap('Build muscle'); await tap('6 months – 2 years'); await tap('Gym'); await tap('4');
  await tap('None'); await tap('Done');
  await tap('I eat everything'); await tap('Done');
  log('check-in finished after 6 taps:', await has(/Check-in complete/));
  await p.getByText('See my plan', { exact: true }).click(); await p.waitForTimeout(4000);

  const sql = (q) => execSync(`su postgres -c "psql -q -t -A -d phantom"`, { input: q }).toString().trim();
  const as = (who, q) => sql(`set role authenticated; set request.jwt.claim.sub = '${who}'; ${q}`);
  const B = '66666666-6666-6666-6666-666666666666', C = '77777777-7777-7777-7777-777777777777';
  const body = () => p.locator('body').innerText();
  const btn = (name) => p.getByRole('button', { name });

  const go = async (to) => { await p.goto('http://localhost:8765' + to); await p.waitForTimeout(2500); };
  const card = p.getByRole('button', { name: /^30-day Lock In, \d+ of 30$/ });
  const cardSays = () => card.getAttribute('aria-label');
  // Pages you came from stay in the page, hidden: tap the one you can see.
  const tapHabit = (t) => p.getByText(t, { exact: true }).filter({ visible: true }).first().click();
  // Close any pop-up (a first badge, a perfect day).
  const calm = async () => { await p.waitForTimeout(1500); while (await p.getByText('Let’s go', { exact: true }).filter({ visible: true }).count()) { await p.getByText('Let’s go', { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(400); } };
  const tall = async (n) => { await p.setViewportSize({ width: 390, height: 1900 }); await p.waitForTimeout(400); await shot(n); await p.setViewportSize({ width: 390, height: 844 }); };
  const badWords = (t) => (t.match(/looksmax\w*|peptide|calorie deficit/gi) || []).join(',');

  // Track, first time: the invitation, the workout row and phone-free ideas.
  await go('/');
  log('invitation on Track:', await btn('Start a 30-day Lock In').count() === 1);
  log('gym row asks for a week:', await btn('Today’s workout: Make your workout week').count() === 1);
  log('phone-free idea:', await has(/^No phone for the first hour$/));
  log('no words to avoid:', badWords(await body()) === '');
  await tall('150-track-new');

  // Start: one habit of their own, two ideas.
  sql(`insert into public.habits (user_id, title, difficulty) values ('${SUB}', 'Water', 'easy')`);
  await go('/');
  await btn('Start a 30-day Lock In').click(); await p.waitForTimeout(1200);
  log('picker: start is off until something is picked:', await btn('Lock in').isDisabled());
  await p.getByRole('checkbox', { name: 'Water' }).click();
  for (const t of ['No phone for the first hour', 'Lift weights or do push-ups', 'Read 10 pages', '30-minute walk']) await btn(t).click();
  log('five is the most:', await has(/^5 is the most/));
  await btn('In bed by 11pm').click();
  log('a sixth does nothing:', (await btn('In bed by 11pm').getAttribute('aria-selected')) !== 'true');
  await btn('Read 10 pages').click(); await btn('30-minute walk').click(); await p.waitForTimeout(200);
  await tall('151-lockin-pick');
  await btn('Lock in').click(); await p.waitForTimeout(3500);
  log('started, 0 of 30:', await has(/^0 of 30$/), await has(/^Do your 3 habits to fill today/));
  log('ideas became habits:', sql(`select count(*) from public.habits where user_id='${SUB}' and archived_at is null`) === '3', sql(`select cardinality(habit_ids) from public.lock_ins`) === '3');
  await tall('152-lockin-start');

  await btn('Share my squares').click(); await p.waitForTimeout(800);
  log('a card for day one too:', /I’m locking in/.test(await p.getByLabel('Your card to share').innerHTML())); await shot('152-share-start');
  await btn('Close').click(); await p.waitForTimeout(800);

  // Fill today's square from Track.
  await btn('Check them off').click(); await p.waitForTimeout(1500);
  log('track card:', (await cardSays()) === '30-day Lock In, 0 of 30');
  await tapHabit('Water'); await calm();
  await tapHabit('No phone for the first hour'); await p.waitForTimeout(300);
  log('two of three: still 0, says 1 more:', (await cardSays()) === '30-day Lock In, 0 of 30', await has(/^1 more habit to fill/));
  await tapHabit('Lift weights or do push-ups'); await p.waitForTimeout(400);
  log('square 1 right away:', (await cardSays()) === '30-day Lock In, 1 of 30');
  await p.waitForTimeout(3000);
  log('and in the database:', sql(`select count(*) from public.lock_in_days`) === '1');
  await calm(); await tall('153-track-lockin');
  const plan = sql(`select plan->'workout' from public.check_ins where user_id='${SUB}' order by created_at desc limit 1`);
  const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({ day, focus: 'Push day', warmup: 'Warm up', exercises: ['Bench press · 3 × 8', 'Push-ups · 3 × 12'] }));
  sql(`update public.check_ins set plan = jsonb_set(plan, '{workout}', '${JSON.stringify(week)}'::jsonb) where user_id='${SUB}'`);
  await go('/'); await tall('153-track-workout'); log('today’s workout on Track:', await btn('Today’s workout: Push day').count() === 1, await has(/^2 exercises$/));
  sql(`update public.check_ins set plan = jsonb_set(plan, '{workout}', '${plan}'::jsonb) where user_id='${SUB}'`);

  // The crew: numbers only.
  sql(`insert into auth.users(id,email) values ('${B}','b@x.test');
    insert into public.profiles (id, username, display_name) values ('${B}','bravo','Bravo B');
    insert into public.private_profiles (id, birthdate) values ('${B}','2000-01-01');
    insert into public.habits (id, user_id, title, difficulty) values ('90000000-0000-0000-0000-00000000000b', '${B}', 'Secret habit', 'easy');`);
  await go('/');
  log('no crew yet: the big card:', await btn('Join a crew').count() === 1, await has(/^Don’t train alone$/));
  as(SUB, `select create_crew('Night Shift', '👻', true)`);
  as(B, `select join_crew(p_crew => (select id from public.crews limit 1)); select set_lock_in(array['90000000-0000-0000-0000-00000000000b']::uuid[], current_date); select toggle_habit('90000000-0000-0000-0000-00000000000b', current_date); select log_workout(current_date, 'Push', array['chest'], array[]::text[], null)`);
  await go('/community?tab=crew');
  const crewText = await body();
  log('crew page: 1 workout, 2 of 2 locked in:', await btn(/^Crew workouts this week: 1\./).count() === 1, await btn(/^2 of 2 locked in/).count() === 1);
  log('bravo’s row, no habit names:', /💪 1 · 🔒 1\/30/.test(crewText), !/Secret habit/.test(crewText));
  await tall('154-crew');
  await go('/lock-in');
  log('crew on the Lock In page:', await has(/^@bravo$/), await has(/^You$/), !/Secret habit/.test(await body()));

  // Change habits, squares stay.
  await btn('Change habits').click(); await p.waitForTimeout(500);
  await p.getByRole('checkbox', { name: 'Lift weights or do push-ups' }).click();
  await btn('Save').click(); await p.waitForTimeout(3000);
  log('changed to 2 habits, square kept:', await has(/^1 of 30$/), sql(`select cardinality(habit_ids) from public.lock_ins where user_id='${SUB}'`) === '2');

  // Finish it: 29 squares before today, then today's.
  sql(`update public.lock_ins set started_on = current_date - 40 where user_id='${SUB}';
    delete from public.lock_in_days where lock_in_id in (select id from public.lock_ins where user_id='${SUB}');
    delete from public.habit_completions where user_id='${SUB}'; delete from public.habit_changes;
    insert into public.lock_in_days (lock_in_id, day) select id, current_date - i from public.lock_ins, generate_series(1, 29) i where user_id='${SUB}'`);
  await go('/');
  log('29 of 30:', (await cardSays()) === '30-day Lock In, 29 of 30');
  await tapHabit('Water'); await calm();
  await tapHabit('No phone for the first hour'); await p.waitForTimeout(3500);
  log('pop-up with a badge and a share button:', await has(/^30 for 30!$/), await has(/Badge unlocked: Locked In/), await btn('Share it').count() === 1);
  log('+300 XP once:', sql(`select sum(amount) from public.xp_events where user_id='${SUB}' and ref like 'lockin:%'`) === '300');
  await shot('155-lockin-done');
  await btn('Share it').first().click(); await p.waitForTimeout(1500);
  log('the rank pop-up waits:', await has(/^New rank$/) === false);
  log('opens the Lock In card:', await has(/^Your Lock In$/), /30 for 30/.test(await p.getByLabel('Your card to share').innerHTML()));
  const save = async (name) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), btn('Share it').click()]);
    await dl.saveAs(out + name); const png = fs.readFileSync(out + name);
    return `${dl.suggestedFilename()} ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
  };
  await shot('156-share-screen');
  log('tall picture:', (await save('card-lockin.png')) === 'phantom-lockin-ui.tester.png 1080x1920');
  await btn('My week').click(); await p.waitForTimeout(400);
  log('my week:', (await save('card-week.png')).endsWith('1080x1920'), /WORKOUTS/.test(await p.getByLabel('Your card to share').innerHTML()));
  await btn('Close').click(); await p.waitForTimeout(800);
  log('and shows after:', await has(/^New rank$/), await has(/^Bronze$/)); await calm();
  await go('/recap?card=rank'); log('rank card:', /NEW RANK/.test(await p.getByLabel('Your card to share').innerHTML()), (await save('card-rank.png')).endsWith('1080x1920'));
  await go('/recap?card=boss&n=3'); log('boss card:', /The Excuse Ogre/.test(await p.getByLabel('Your card to share').innerHTML()), (await save('card-boss.png')).endsWith('1080x1920'));
  await go('/community?tab=wins'); log('win in the feed:', await has(/finished a 30-day Lock In/));

  // Again, then stop.
  await go('/lock-in'); await tall('157-lockin-finished');
  await btn('Go again').click(); await p.waitForTimeout(500);
  await p.getByRole('checkbox', { name: 'Water' }).click(); await btn('Lock in').click(); await p.waitForTimeout(3000);
  log('second one: today already counts:', await has(/^1 of 30$/));
  await btn('Stop this Lock In').click(); await p.waitForTimeout(3000);
  log('stopped, back to the finished one:', await has(/^30 for 30/), sql(`select count(*) from public.lock_ins where ended_at is not null`) === '1');

  // Cards can be closed for good.
  sql(`update public.lock_ins set finished_at = now() - interval '9 days' where finished_at is not null; delete from public.workout_logs where user_id='${SUB}'`);
  await go('/');
  await btn('Hide the Lock In card').click(); await btn('Hide the gym card').click(); await p.waitForTimeout(400);
  log('closing one stays on Track:', new URL(p.url()).pathname === '/');
  await go('/');
  log('closed cards stay closed:', await btn('Start a 30-day Lock In').count() === 0, await btn(/Make your workout week/).count() === 0);

  // Before the SQL is run: nothing shows, nothing breaks.
  sql(`drop function public.my_lock_in(date); drop function public.crew_activity(); notify pgrst, 'reload schema'`); await p.waitForTimeout(1500);
  await go('/');
  log('SQL not run: no card, app fine:', await btn(/Lock In/).count() === 0, await has(/^This week$/));
  await go('/community?tab=crew'); log('SQL not run: crew page fine:', await has(/^Night Shift$/), !(await has(/crew workout/)));
  const real = errs.filter((e) => !/404|Not Found/i.test(e));
  log('ERRORS:', real.length ? real.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
