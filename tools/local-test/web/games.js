// Crews, crew chat, the wins feed, friend challenges and the community challenge.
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
    if (u.pathname === '/functions/v1/coach') {
      if (req.method() === 'GET') return json({ error: 'method' }, aiMode === 'missing' ? 404 : 405); // "is the coach set up?"
      aiCalls.push(JSON.parse(req.postData() || '{}'));
      if (aiMode === 'limit') return json({ error: 'limit', remaining: 0, limit: 20 }, 429);
      if (aiMode === 'down') return json({ error: 'not found' }, 404);
      return json({ text: 'Posture fix, Phantom:\n• Wall angels, 2 sets of 10 daily\n• Raise your screen to eye level\nWant a 5-minute routine?', remaining: 19, limit: 20 });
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

  await tap('Type my own'); await type('Look better and get stronger');
  await tap('12–1am'); await tap('6–7am'); await tap('3–4x a week');
  await type('bench and curls');
  await tap('6 months – 2 years'); await tap('Gym');
  await tap('Build muscle'); await type('165'); await type("5'10"); await tap('Not sure'); await tap('Type my own'); await type('4 days'); await tap('60 min');
  await tap('None'); await tap('Done');
  await tap('Pool'); await tap('Sauna'); await tap('Done');
  await tap('StairMaster'); await tap('Running'); await tap('Done');
  await tap('Lots of fast food'); await type('cereal, school lunch, pasta');
  await tap('I eat everything'); await tap('Done');
  await tap('None');
  await tap('A mix'); await tap('$40–80'); await tap('1–3 glasses');
  await tap('Looks'); await tap('Sleep'); await tap('Done');
  log('skin type asked:', await has(/What’s your skin like by midday/));
  await tap('Oily');
  await tap('Acne / breakouts'); await tap('Dark marks'); await tap('Done');
  await tap('Curly');
  await tap('Dandruff'); await tap('Done');
  await tap('Patchy');
  await tap('Pretty serious'); await tap('Whiten my teeth'); await tap('Get a tan'); await tap('Done');
  await tap('Pale, want a tan'); await tap('Burns a little, then tans'); await tap('Green or olive');
  await tap('Dark brown'); await tap('Light brown / hazel'); await tap('Bourbon & whiskey');
  await tap('I lose motivation');
  await type('Clear skin and a 225 bench');
  log('check-in finished:', await has(/Check-in complete/));
  await p.getByText('See my plan', { exact: true }).click(); await p.waitForTimeout(4000);

  const sql = (q) => execSync(`su postgres -c "psql -q -t -A -d phantom"`, { input: q }).toString().trim();
  const as = (who, q) => sql(`set role authenticated; set request.jwt.claim.sub = '${who}'; ${q}`);
  const B = '66666666-6666-6666-6666-666666666666', C = '77777777-7777-7777-7777-777777777777';
  const body = () => p.locator('body').innerText();
  const btn = (name) => p.getByRole('button', { name });

  // Two adult friends.
  sql(`insert into auth.users(id,email) values ('${B}','b@x.test'),('${C}','c@x.test');
    insert into public.profiles (id, username, display_name) values ('${B}','bravo','Bravo B'),('${C}','charlie','Charlie C');
    insert into public.private_profiles (id, birthdate) values ('${B}','2000-01-01'),('${C}','2000-01-01');`);
  as(B, `select friend_request('ui.tester')`); as(C, `select friend_request('ui.tester')`);
  as(SUB, `select friend_request('bravo'); select friend_request('charlie');`);

  // Track: the This week card with ways in.
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3500);
  log('this week card:', await has(/^This week$/), await btn('Join a crew').count() === 1, await btn('Challenge a friend').count() === 1);
  log('community goal on track:', await has(/^Community challenge$/), await has(/together$/));
  await p.getByText('This week', { exact: true }).scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await shot('90-track-this-week');

  // Crew: start one.
  await btn('Join a crew').click(); await p.waitForTimeout(2500);
  log('crew tab opened:', await has(/^Find your crew$/), await p.getByRole('tab', { name: 'Crew' }).getAttribute('aria-selected'));
  await shot('91-find-crew');
  await btn(/Start a crew$/).click(); await p.waitForTimeout(500);
  await p.getByLabel('Crew name').fill('Iron   Wolves ');
  await btn('Crew emoji 🐺').click();
  await btn(/Invite only$/).click();
  await full('92-crew-form');
  await btn('Create crew').click(); await p.waitForTimeout(2500);
  const code = sql(`select code from public.crews`);
  log('crew made:', sql(`select name || ' ' || emoji || ' open=' || is_open from public.crews`), '| shown:', await has(/^Iron Wolves$/), await has(new RegExp(`^${code}$`)));
  as(B, `select join_crew('${code.toLowerCase()}')`);
  sql(`select award_xp('${B}', 120, 'test', 'test:b1')`);
  await p.reload(); await p.waitForTimeout(3500);
  log('2 members, bravo 120 XP:', await has(/2\/8 members/), await has(/^@bravo 👑?$|^@bravo/), await has(/^120 XP$/));
  log('goal 600:', await has(/\/ 600 HP/));
  log('leaderboard has us:', await has(/^Crew leaderboard$/), await has(/^Iron Wolves \(you\)$/));
  await full('93-my-crew');

  // Crew chat is private to the crew.
  as(B, `insert into public.messages (body, crew_id) select 'crew only: leg day', id from public.crews`);
  await btn(/Crew chat$/).click(); await p.waitForTimeout(3000);
  log('crew chat header + bravo msg:', await has(/🐺 Iron Wolves/), await has(/^crew only: leg day$/));
  await p.locator('textarea').last().fill('locked in tonight');
  await btn('Send message').click(); await p.waitForTimeout(1500);
  log('sent to crew:', sql(`select count(*) from public.messages where body='locked in tonight' and crew_id is not null`));
  await shot('94-crew-chat');
  as(C, `insert into public.messages (body) values ('public hello')`);
  await p.goto('http://localhost:8765/community'); await p.waitForTimeout(3500);
  log('public chat: no crew messages:', await has(/^public hello$/), !(await has(/^crew only: leg day$/)), !(await has(/^locked in tonight$/)));

  // Wins feed.
  sql(`select award_xp('${C}', 260, 'test', 'test:c1')`);
  await p.getByRole('tab', { name: 'Wins' }).click(); await p.waitForTimeout(2500);
  log('win shown:', await has(/reached Bronze rank/), await has(/^charlie$/));
  log('community challenge card:', await has(/^Community challenge$/), await has(/people helping$|person helping$/));
  await p.getByText(/reached Bronze rank/).first().click(); await p.waitForTimeout(400);
  await btn('React 🔥').click(); await p.waitForTimeout(1200);
  log('win reaction saved:', await btn('🔥 1, you reacted').count() === 1, sql(`select count(*) from public.win_reactions where user_id='${SUB}'`));
  await full('95-wins');

  // Challenges: from a friend's ⚡.
  await p.goto('http://localhost:8765/friends'); await p.waitForTimeout(3000);
  await btn('Challenge charlie').click(); await p.waitForTimeout(2500);
  log('charlie preselected:', await btn(/Send challenge$/).isEnabled());
  await btn('Most workouts').click();
  await btn(/Send challenge$/).click(); await p.waitForTimeout(2000);
  log('sent:', await has(/Challenge sent to @charlie/), sql(`select kind || ' ' || status from public.challenges`));
  log('waiting row:', await has(/^Waiting for them$/));
  as(C, `select challenge_respond((select id from public.challenges limit 1), true)`);
  sql(`insert into public.workout_logs (user_id, day, focus, primary_muscles) values ('${SUB}', (now() at time zone 'utc')::date, 'Push', '{chest}')`);
  as(B, `select challenge_friend('${SUB}', 'xp')`);
  await p.reload(); await p.waitForTimeout(3500);
  log('incoming + live:', await has(/wants a 7-day XP battle/), await has(/^Live$/), await has(/Most workouts vs @charlie/), await has(/You’re ahead by 1 workout/));
  await full('96-challenges');
  await btn(/Accept$/).click(); await p.waitForTimeout(2000);
  log('accepted bravo:', sql(`select count(*) from public.challenges where status='active'`));

  // Track shows the scoreboards.
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3500);
  log('track scoreboards:', await btn('Challenge with charlie').count() === 1, await btn('Challenge with bravo').count() === 1, await btn('Crew Iron Wolves').count() === 1);
  await p.getByText('This week', { exact: true }).scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await shot('97-track-live');

  // A week later: you beat charlie.
  sql(`update public.challenges set starts_at = now() - interval '8 days', ends_at = now() - interval '1 hour' where opponent = '${C}';
       update public.workout_logs set created_at = now() - interval '3 days' where user_id = '${SUB}'`);
  await p.goto('http://localhost:8765/challenges'); await p.waitForTimeout(3500);
  log('won + rematch:', await has(/^You won 🏆$/), await btn('Rematch charlie').count() === 1, sql(`select amount from public.xp_events where ref like 'challenge:%' and user_id='${SUB}'`));
  log('challenge win posted:', sql(`select kind || ':' || key from public.wins where user_id='${SUB}' and kind='challenge'`));
  await btn('Rematch charlie').click(); await p.waitForTimeout(2000);
  log('rematch sent:', sql(`select count(*) from public.challenges where status='pending' and opponent='${C}'`));
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3500);
  log('track: you beat charlie:', await has(/You beat/));

  // You tab: turn off sharing.
  await p.goto('http://localhost:8765/profile'); await p.waitForTimeout(3500);
  await p.getByRole('button', { name: 'Settings', exact: true }).click(); await p.waitForTimeout(500);
  const sw = p.getByLabel('Share my wins in Community');
  log('share toggle shown:', await sw.count() === 1);
  await sw.click(); await p.waitForTimeout(1500);
  log('share_wins off:', sql(`select share_wins from public.private_profiles where id='${SUB}'`));
  log('badges count 28:', /of 28 unlocked/.test(await body()));

  // Leave the crew.
  await p.goto('http://localhost:8765/community?tab=crew'); await p.waitForTimeout(3500);
  await btn(/Leave crew$/).click(); await p.waitForTimeout(2500);
  log('left, bravo leads:', await has(/^Find your crew$/), sql(`select p.username from public.crews c join public.profiles p on p.id = c.leader`));
  log('open crews hidden (invite only):', !(await has(/^Open crews$/)));

  log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})();
