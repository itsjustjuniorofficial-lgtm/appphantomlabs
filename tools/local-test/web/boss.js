// The Phantom's path: steps, the boss fight, the win, and the tidied Track and You tabs.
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

  const path = p.getByLabel(/Bosses beaten: \d+$/);
  const says = async () => path.getAttribute('aria-label');
  const older = () => sql(`update public.adventures set boss_since = boss_since - interval '1 day', stage_from = stage_from - interval '1 day';
    update public.xp_events set created_at = created_at - interval '1 day', ref = ref || ':old'; update public.habit_completions set created_at = created_at - interval '1 day', day = day - 10;`);

  sql(`insert into public.habits (user_id, title, difficulty) select '${SUB}', 'Habit ' || x, 'medium' from unnest(array['A','B','C','D','E']) x`);
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3500);
  await path.hover(); await p.waitForTimeout(600); // the tour pop-up gets skipped here
  log('start:', await says());
  log('ring, no goals, no secret:', await p.getByLabel(/^\d[\d,]* XP, .* to /).count() === 1, await p.getByText('Goals', { exact: true }).count() === 0, !(await has(/Today’s secret/)));
  await shot('130-track-start');
  await p.getByText('Habit A', { exact: true }).click(); await p.waitForTimeout(250);
  log('moves right away:', /^11 steps to The Snoozer/.test(await says()));
  await p.waitForTimeout(2500);
  if (await btn('Let’s go').count()) await btn('Let’s go').click();
  log('server agrees:', /^11 steps/.test(await says()));

  // Six earlier steps, then the last five by hand... minus the one already done.
  sql(`insert into public.habit_completions (habit_id, user_id, day) select id, user_id, current_date - n from public.habits, generate_series(1, 2) n where user_id = '${SUB}' and title in ('A2','Habit A','Habit B','Habit C') limit 6`);
  await p.reload(); await p.waitForTimeout(3500);
  log('5 to go:', /^5 steps/.test(await says()));
  await shot('131-track-walking');
  sql(`insert into public.habit_completions (habit_id, user_id, day) select id, user_id, current_date - 3 from public.habits where user_id = '${SUB}'`);
  await p.reload(); await p.waitForTimeout(3500);
  log('boss reached, asleep:', /^You reached The Snoozer. It wakes up tomorrow/.test(await says()));
  await shot('132-boss-asleep');

  sql(`delete from public.habit_changes`); older();
  await p.reload(); await p.waitForTimeout(3500);
  log('fight on:', await says());
  await p.getByText('Habit A', { exact: true }).click(); await p.waitForTimeout(1500);
  await shot('133-boss-hit');
  for (let i = 0; i < 20 && !/Earn 80 more/.test(await says()); i++) { await p.waitForTimeout(500); }
  log('20 damage:', /Earn 80 more XP/.test(await says()));
  for (const h of ['B', 'C', 'D', 'E']) {
    await p.getByText('Habit ' + h, { exact: true }).click(); await p.waitForTimeout(1200);
  }
  await p.waitForTimeout(3000);
  // Perfect day and the boss, one after the other.
  const seen = [];
  for (let i = 0; i < 4; i++) {
    const t = await body();
    if (/Perfect day/i.test(t) && /bonus/.test(t)) seen.push('perfect');
    if (/You beat The Snoozer!/.test(t)) { seen.push('boss'); await shot('134-boss-beaten'); }
    if (!(await btn('Let’s go').count())) break;
    await btn('Let’s go').click(); await p.waitForTimeout(900);
  }
  log('celebrations:', seen.join(','));
  log('reward once:', sql(`select string_agg(ref || '=' || amount, ',') from public.xp_events where user_id='${SUB}' and ref like 'boss:%'`));
  log('new path, next boss:', await says());
  await full('135-track-after');
  await p.goto('http://localhost:8765/community?tab=wins'); await p.waitForTimeout(3500);
  log('boss win in the feed:', await has(/beat The Snoozer/));
  await p.goto('http://localhost:8765/profile'); await p.waitForTimeout(3000);
  await full('136-you');
  await btn('Settings').click(); await p.waitForTimeout(500);
  log('settings open:', await has(/^Privacy policy$/), await btn(/Sign out$/).count() === 1);
  await full('137-you-settings');

  log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})();
