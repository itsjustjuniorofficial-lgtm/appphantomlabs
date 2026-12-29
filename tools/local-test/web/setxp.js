// Every habit pays 20 XP, the first 6 a day: what Track shows when someone has 8.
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

  // calm: rank and badge pop-ups cover the list.
  const calm = async () => { for (let k = 0; k < 6; k++) { const x = p.getByText(/^(Let’s go|Nice|Got it)$/).filter({ visible: true }); if (!(await x.count())) return; await x.last().click(); await p.waitForTimeout(700); } };
  const habit = async (n) => { await calm(); await p.getByText(`Habit ${n}`, { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(400); };
  const plus20 = () => p.getByText('+20', { exact: true }).filter({ visible: true }).count();
  const paid = () => sql(`select count(*) || ' ' || coalesce(sum(amount), 0) from public.xp_events where user_id = '${SUB}' and ref like 'habit:%'`);

  sql(`insert into public.habits (user_id, title, difficulty, created_at) select '${SUB}', 'Habit ' || i, (array['easy','medium','hard'])[1 + i % 3], now() - interval '1 day' + i * interval '1 minute' from generate_series(1, 8) i`);
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3500);
  await p.getByText('Habit 1', { exact: true }).hover(); await p.waitForTimeout(600); // the tour pop-up gets skipped here
  log('all 8 show +20:', (await plus20()) === 8);
  log('no easy, medium or hard:', !/\b(easy|medium|hard)\b/.test(await body()));
  log('says how it works with more than 6:', /Your first 6 habits each day pay 20 XP/.test(await body()));

  await habit(1); log('toast +20:', await has(/^\+20 XP · Habit 1$/));
  for (const n of [2, 3, 4, 5, 6]) await habit(n);
  await p.waitForTimeout(2500); await calm();
  log('6 paid, 120 XP:', paid() === '6 120', paid());
  log('the other 2 show no XP:', (await plus20()) === 6, await plus20());
  await habit(7); log('the 7th says it still counts:', await has(/^Done · Habit 7\. XP is for your first 6 a day, but this still counts\.$/));
  await p.screenshot({ path: out + '160-setxp-seventh.png' });
  await p.waitForTimeout(2500); await calm();
  log('still 120 XP, 7 done:', paid() === '6 120', sql(`select count(*) from public.habit_completions where user_id = '${SUB}'`) === '7');
  log('the ghost moved 7 steps:', /5 steps to/.test(await body()));
  await habit(1); await p.waitForTimeout(2500);
  log('undo one: the 7th gets its XP:', paid() === '6 120', (await plus20()) === 6);
  await habit(1); await habit(8); await p.waitForTimeout(3000); await calm();
  log('all 8 done, perfect day +25:', sql(`select sum(amount) from public.xp_events where user_id = '${SUB}' and ref like 'perfect:%'`) === '25', paid() === '6 120');
  await p.screenshot({ path: out + '161-setxp-all.png', fullPage: true });

  // Adding one: no amount to pick.
  await p.getByText('Add habit', { exact: true }).last().click(); await p.waitForTimeout(500);
  log('adding: no amounts to pick:', !/· (10|20|35) XP/.test(await body()), await p.getByText('Needs a photo to earn XP').count() > 0);
  await p.screenshot({ path: out + '162-setxp-add.png' });
  await p.getByPlaceholder('New habit, e.g. Read 10 pages').fill('Read 10 pages');
  await p.getByText('Add habit', { exact: true }).last().click(); await p.waitForTimeout(2500);
  log('added:', sql(`select count(*) from public.habits where user_id = '${SUB}' and title = 'Read 10 pages'`) === '1');

  // Before the SQL is run, a habit marked hard still pays 35: show what was really paid.
  sql(`update public.xp_events set amount = 35 where id = (select min(id) from public.xp_events where user_id = '${SUB}' and ref like 'habit:%')`);
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3500);
  log('shows the amount that was paid:', await p.getByText('+35', { exact: true }).filter({ visible: true }).count() === 1);

  log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
