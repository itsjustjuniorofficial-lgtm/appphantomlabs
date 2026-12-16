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
      aiCalls.push(JSON.parse(req.postData() || '{}'));
      if (aiMode === 'limit') return json({ error: 'limit', remaining: 0, limit: 20 }, 429);
      if (aiMode === 'down') return json({ error: 'not found' }, 404);
      return json({ text: 'Posture fix:\n• Wall angels, 2 sets of 10 daily\n• Raise your screen to eye level\nWant a 5-minute routine?', remaining: 19, limit: 20 });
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
  await tap('Knees'); await tap('Done');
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
  const go = async (path) => {
    await p.goto('http://localhost:8765' + path); await p.waitForTimeout(2800);
    // The Gym page's sections are drop-downs.
    
  };
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const btn = (name) => p.getByRole('button', { name: new RegExp('(^|\\s)' + esc(name) + '$') }).locator('visible=true').last();
  const click = async (name) => { await btn(name).click(); await p.waitForTimeout(900); };
  const say = async (text) => { await p.getByLabel('Message the coach').locator('visible=true').fill(text); await p.getByRole('button', { name: 'Send', exact: true }).click(); await p.waitForTimeout(1200); };
  const mon = () => JSON.parse(sql(`select plan->'workout'->0 from public.check_ins order by created_at desc limit 1`));
  const dayJson = (i) => JSON.parse(sql(`select plan->'workout'->${i} from public.check_ins order by created_at desc limit 1`));
  await p.addLocatorHandler(p.getByText('Badge unlocked', { exact: true }), async () => { await p.getByText('Let’s go', { exact: true }).click(); });
  const section = async (name) => { await p.getByRole('button', { name, exact: true }).click(); await p.waitForTimeout(500); };
  const planText = () => sql(`select plan::text from public.check_ins order by created_at desc limit 1`);

  // ── The Phantom split on the Gym page ──
  await go('/gym');
  const before = sql(`select plan->'workout' from public.check_ins order by created_at desc limit 1`);
  log('split drop-down (closed):', await p.getByRole('button', { name: 'The Phantom split', exact: true }).count() === 1, await has(/^4 lifting days, 2 cardio, Sunday off$/));
  await section('The Phantom split');
  log('split shows tagline, needs, knees heads-up:', await has(/The week the Phantom Labs founder runs/), await has(/Made for a gym/), await has(/You told us about your knees/));
  await p.getByRole('button', { name: /^Tue\s*Legs & abs/ }).click(); await p.waitForTimeout(500);
  log('preview a day:', await has(/^Hex bar squat$/), await has(/^4 × 6–8 · rest 2–3 min$/), await has(/^Hamstring curl$/));
  await full('90-split-preview');
  log('nothing saved yet:', sql(`select plan->'workout' from public.check_ins order by created_at desc limit 1`) === before);
  let asked = '';
  p.removeAllListeners('dialog');
  p.on('dialog', (d) => { asked = d.message(); d.accept(); });
  await p.getByRole('button', { name: /Switch to the Phantom split$/ }).click(); await p.waitForTimeout(2500);
  log('confirm asked (with knees note):', /Switch to the Phantom split\?/.test(asked), /knees/.test(asked));
  log('switched msg:', await has(/You’re on the Phantom split/));
  const week = JSON.parse(sql(`select plan->'workout' from public.check_ins order by created_at desc limit 1`));
  log('db week = split:', week.map((d) => d.focus).join(' | '));
  log('db: Mon starts with pull-ups, Sat has sprints, Sun rest:', week[0].exercises[0].startsWith('Pull-ups · 4 × 6–8'), week[5].exercises.some((e) => /^Sprints: 20 min/.test(e)), week[6].focus === 'Rest');
  log('db: old week kept, routine set:', sql(`select plan->'routine'->>'id' from public.check_ins order by created_at desc limit 1`) === 'phantom', JSON.stringify(JSON.parse(sql(`select plan->'routine'->'previous'->'workout' from public.check_ins order by created_at desc limit 1`))) === JSON.stringify(JSON.parse(before)));
  log('week summary + on it:', await has(/^Phantom split · 4 training days$/), await has(/^You’re on it ✓$/));
  await full('91-split-on');

  // Lift tracker and muscle ranks follow the new week.
  await go('/gym');
  await section('Lift tracker');
  const tracker = await p.getByRole('button', { name: /: add your starting weight$/ }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').replace(': add your starting weight', '')));
  log('tracker:', tracker.join(' | '));
  log('tracker has split lifts:', ['Hex bar squat', 'Barbell overhead press', 'Lat pulldown'].every((l) => tracker.includes(l)));
  log('how to run it = split notes:', /Upper body twice a week/.test(planText()));

  // My Plan chips.
  await p.goto('http://localhost:8765/plan'); await p.waitForTimeout(2500);
  log('plan chips: Phantom split, no old workout chips:', await has(/^Phantom split$/), !(await has(/days a week$/)), !(await has(/^Safe for/)));

  // Switch back.
  await go('/gym');
  await section('The Phantom split');
  await p.getByRole('button', { name: /Switch back to my old routine$/ }).click(); await p.waitForTimeout(2500);
  log('switch back:', /Switch back to your old routine\?/.test(asked), await has(/Back on your old routine/));
  log('db: old week back, no routine:', JSON.stringify(JSON.parse(sql(`select plan->'workout' from public.check_ins order by created_at desc limit 1`))) === JSON.stringify(JSON.parse(before)), sql(`select plan ? 'routine' from public.check_ins order by created_at desc limit 1`) === 'f');

  // Free plan: the routine is part of the free gym features.
  sql(`update public.private_profiles set trial_ends_at = now() - interval '1 minute'`);
  await go('/gym');
  if (await has(/Your free trial is over/)) { await p.getByRole('button', { name: 'Close' }).locator('visible=true').click(); await p.waitForTimeout(800); await go('/gym'); }
  await section('The Phantom split');
  await p.getByRole('button', { name: /Switch to the Phantom split$/ }).click(); await p.waitForTimeout(2500);
  log('free: can switch:', await has(/You’re on the Phantom split/), sql(`select plan->'routine'->>'id' from public.check_ins order by created_at desc limit 1`) === 'phantom');

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
