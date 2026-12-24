// Drives the real web app with Supabase traffic routed to the local database.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execSync } = require('child_process');
const out = require('path').join(__dirname, '..', 'out') + '/';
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
let aiMode = 'ok';
const aiCalls = [];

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
    if (u.pathname.startsWith('/storage/v1/object/sign/')) return json([]);
    if (u.pathname.startsWith('/storage/v1/object/list/')) return json([]);
    if (u.pathname.startsWith('/storage/v1/object/') && req.method() === 'POST') {
      const [, , , , bucket, ...rest] = u.pathname.split('/');
      const name = rest.join('/');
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
  await p.waitForTimeout(1000);
  const sql = (q) => execSync(`su postgres -c "psql -q -t -A -d phantom"`, { input: q }).toString().trim();
  const body = () => p.locator('body').innerText();
  const fab = () => p.getByRole('button', { name: /^Phantom Coach/ }).locator('visible=true');
  const go = async (path) => { await p.goto('http://localhost:8765' + path); await p.waitForTimeout(2800); };

  // 1. New account: 7-day trial, everything open.
  log('trial banner:', await has(/Free trial: 7 days left/));
  log('coach button in trial:', await fab().count() > 0);
  await p.getByRole('tab', { name: 'Ranks' }).click(); await p.waitForTimeout(1500);
  log('ranks open in trial:', await has(/Your place/));
  await go('/plans');
  log('plans: 4 cards + trial text:', await p.getByLabel(/ plan$/).count(), await has(/7 days left and everything is unlocked/), await p.getByText('Unlocked in your trial').count());
  await full('70-plans-trial');

  // 2. Trial over → Free.
  sql(`update public.private_profiles set trial_ends_at = now() - interval '1 minute'`);
  await go('/');
  log('plans page opens once when trial ends:', await has(/Your free trial is over/));
  await p.getByRole('button', { name: 'Close' }).locator('visible=true').click(); await p.waitForTimeout(1000);
  log('free banner:', await has(/You’re on Free/));
  log('no coach button on Free:', await fab().count() === 0);
  await go('/');
  log('plans page not shown twice:', !(await has(/Your free trial is over/)));
  // Habits still work on Free.
  await p.getByText('Add habit', { exact: true }).first().click(); await p.waitForTimeout(400);
  await p.getByPlaceholder('New habit, e.g. Read 10 pages').fill('Read 10 pages');
  await p.getByText('Add habit', { exact: true }).last().click(); await p.waitForTimeout(1500);
  await p.getByText('Read 10 pages', { exact: true }).click(); await p.waitForTimeout(2000);
  if (await has(/^Let’s go$/)) { await p.getByText('Let’s go', { exact: true }).click(); await p.waitForTimeout(500); }
  log('habit XP on Free:', sql(`select count(*) from public.habit_completions`) === '1');
  await shot('71-free-track');
  await p.getByRole('tab', { name: 'Ranks' }).click(); await p.waitForTimeout(1200);
  log('ranks locked:', await has(/^Ranks & friends$/), await has(/Part of Basic, from \$5\/month/));
  await shot('72-ranks-locked');
  await p.getByRole('tab', { name: 'Community' }).click(); await p.waitForTimeout(1200);
  log('community locked:', await has(/team up in a crew/));
  await p.getByRole('tab', { name: 'My Plan' }).click(); await p.waitForTimeout(1200);
  log('diet/looks tiles locked, gym open:', await p.getByLabel('Diet, locked').count() > 0, await p.getByLabel('Looks, locked').count() > 0, await p.getByLabel('Open Gym').count() > 0);
  await shot('73-plan-free');
  await p.getByLabel('Diet, locked').click(); await p.waitForTimeout(1200);
  log('diet page locked:', await has(/Your daily calories and macros/));
  await p.getByText('See plans', { exact: true }).locator('visible=true').last().click(); await p.waitForTimeout(1200);
  log('see plans opens plans:', await has(/Level up faster/));
  await go('/gym');
  log('gym open on Free:', !(await has(/Part of Basic/)));
  await go('/coach');
  log('coach locked:', await has(/^The AI coach$/));
  await go('/profile');
  log('profile plan row Free + locked shortcuts:', await has(/^Free$/), await p.getByRole('button', { name: 'Friends, Basic' }).count() > 0);
  await shot('74-profile-free');
  await go('/friends');
  log('friends locked:', await has(/race your friends/));

  // 3. Basic: the app minus the AI.
  sql(`update public.private_profiles set plan = 'basic', plan_expires_at = now() + interval '30 days'`);
  await go('/');
  log('basic: no banner, coach button back:', !(await has(/Free trial|You’re on Free/)), await fab().count() > 0);
  await p.getByRole('tab', { name: 'Ranks' }).click(); await p.waitForTimeout(1500);
  log('basic: ranks open:', await has(/Your place/));
  await fab().click(); await p.waitForTimeout(1200);
  await p.getByLabel('Message the coach').fill('how do i get better at sleeping'); await p.getByRole('button', { name: 'Send to coach' }).click(); await p.waitForTimeout(1500);
  log('basic: no AI call, notes answer + Plus note:', aiCalls.length === 0, await has(/Real AI answers come with Plus/), await has(/Get the AI coach with Plus/));
  await shot('75-coach-basic');
  await go('/products/cleanser');
  log('basic: products locked:', await has(/^Product picks$/));

  // 4. Plus: AI on.
  sql(`update public.private_profiles set plan = 'plus'`);
  await go('/coach');
  await p.getByRole('button', { name: 'Yes, turn it on' }).click(); await p.waitForTimeout(500);
  await p.getByLabel('Message the coach').fill('how do i fix my posture'); await p.getByRole('button', { name: 'Send to coach' }).click(); await p.waitForTimeout(1500);
  log('plus: AI answered:', aiCalls.length === 1, await has(/Posture fix/));
  await go('/plans');
  log('plus: your plan marked:', await p.getByText('Your plan', { exact: true }).count() === 1, await has(/You’re on Plus until/));

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
