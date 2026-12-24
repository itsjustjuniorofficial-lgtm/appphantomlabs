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

  const body = () => p.locator('body').innerText();
  await shot('50-track');
  log('streak flame:', await p.getByLabel(/^0 day streak/).count() > 0);
  log('no secret, no goals tab:', !(await has(/Today’s secret/)), await p.getByText('Goals', { exact: true }).count() === 0);
  log('xp ring:', await p.getByLabel(/^\d[\d,]* XP, .* to /).count() === 1);
  // Add two habits, finish both → perfect day celebration.
  for (const h of ['Read 10 pages', 'Stretch 5 min']) {
    await p.getByText('Add habit', { exact: true }).first().click(); await p.waitForTimeout(400);
    await p.getByPlaceholder('New habit, e.g. Read 10 pages').fill(h);
    await p.getByText('Add habit', { exact: true }).last().click(); await p.waitForTimeout(1500);
  }
  await p.getByText('Read 10 pages', { exact: true }).click(); await p.waitForTimeout(1800);
  log('no perfect day after 1 of 2:', !(await has(/Perfect day/)));
  log('first habit -> First Step badge:', await has(/Badge unlocked/), await has(/^First Step$/));
  await p.getByText('Let’s go', { exact: true }).click(); await p.waitForTimeout(600);
  await p.getByText('Stretch 5 min', { exact: true }).click(); await p.waitForTimeout(2200);
  log('perfect day celebration:', await has(/Perfect day/), await has(/\+25 XP bonus/));
  await p.waitForTimeout(1500);
  log('perfect-day badge on the same card:', await has(/Badge unlocked: Perfect Day/));
  await shot('51-celebrate');
  await p.getByText('Let’s go', { exact: true }).click(); await p.waitForTimeout(800);
  log('celebration closed, no second card:', !(await has(/Perfect day/)), !(await has(/Badge unlocked/)));
  log('streak now 1 and lit:', await p.getByLabel(/^1 day streak$/).count() > 0);
  await p.evaluate(() => document.querySelectorAll('div').forEach((d) => { if (d.scrollTop) d.scrollTop = 0; }));
  await p.waitForTimeout(400);
  await shot('52-track-after');

  // Rank up: give XP in the database, then any refresh shows the new rank.
  execSync(`su postgres -c "psql -q -d phantom -c \\"select public.award_xp('${SUB}', 300, 'test', 'test:rankup')\\""`);
  await p.getByText('Stretch 5 min', { exact: true }).click(); await p.waitForTimeout(2200);
  log('rank up celebration:', await has(/New rank/), await has(/^Bronze$/));
  const badge = await p.getByLabel('Bronze rank badge').last().boundingBox();
  const hit = badge && await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('svg')?.getAttribute('aria-label'), { x: badge.x + badge.width / 2, y: badge.y + badge.height / 2 });
  log('rank badge on top of gradient:', hit === 'Bronze rank badge');
  await shot('53-rankup');
  await p.getByText('Let’s go', { exact: true }).click(); await p.waitForTimeout(800);

  // AI coach.
  const fab = () => p.getByRole('button', { name: /^Phantom Coach/ }).locator('visible=true');
  await fab().click(); await p.waitForTimeout(1200);
  const ask = async (q) => { await p.getByLabel('Message the coach').fill(q); await p.getByRole('button', { name: 'Send to coach' }).click(); await p.waitForTimeout(1500); };
  log('asked before anything is sent:', await has(/Turn on the AI coach\?/), await has(/Your first name, your age/), aiCalls.length === 0);
  await shot('52-ai-consent');
  await p.getByRole('button', { name: 'Yes, turn it on' }).click(); await p.waitForTimeout(500);
  await ask('how do i fix my posture');
  log('AI reply shown:', await has(/Posture fix, Phantom/));
  log('messages left shown:', await has(/19 AI messages left today/));
  const c = aiCalls[0];
  log('sent turns:', JSON.stringify(c.messages.map((m) => m.role)), '| last:', c.messages.at(-1).text);
  log('context has rank/habits/streak:', /Rank: Bronze/.test(c.context), /Habits done today:/.test(c.context), /streak: 1 day/.test(c.context));
  log('context has no weight:', !/Weight/i.test(c.context));
  log('context sample:\n' + c.context);
  await shot('54-ai');
  await p.getByText('Sleep hacks', { exact: true }).click(); await p.waitForTimeout(1200);
  log('chip answered locally (no AI call):', aiCalls.length === 1, await has(/Morning light sets your body clock/));
  await ask('i want to kill myself');
  log('crisis local, no AI call:', aiCalls.length === 1, await has(/call or text 988/));
  aiMode = 'limit';
  await ask('what should i eat before the gym');
  log('limit note + local answer:', await has(/You’ve used all 20 AI messages/), await has(/AI messages are used up for today/));
  aiMode = 'down';
  await ask('how can i sleep better');
  log('AI down -> local sleep answer:', aiCalls.length === 3, (await body()).split('Your target is asleep by').length > 2 || await has(/Here’s how to actually hit it/));
  log('history sent includes earlier AI reply:', aiCalls[1].messages.some((m) => m.role === 'assistant' && /Posture fix/.test(m.text)));
  log('urgent message not sent to AI:', !aiCalls[2].messages.some((m) => /kill myself|988/.test(m.text)));
  await shot('55-ai-fallbacks');
  await p.getByRole('tab', { name: 'Quest' }).click(); await p.waitForTimeout(800);
  await shot('56-quest');
  await p.getByRole('button', { name: 'Close' }).locator('visible=true').click(); await p.waitForTimeout(1200);
  await p.getByRole('tab', { name: 'My Plan' }).click(); await p.waitForTimeout(1200);
  await shot('57-plan');
  await p.getByRole('tab', { name: 'You' }).click(); await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Settings', exact: true }).click(); await p.waitForTimeout(500);
  log('reminders row:', await p.getByRole('button', { name: 'Reminders' }).count() === 1);
  await full('58-profile');
  await p.getByRole('tab', { name: 'Ranks' }).click(); await p.waitForTimeout(1500);
  await shot('59-ranks');

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
