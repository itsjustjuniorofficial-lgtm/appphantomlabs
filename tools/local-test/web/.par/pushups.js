// Wake-up push-ups: the camera counter with a real face finder and a pretend camera, nose taps, XP and the morning lock.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execSync } = require('child_process');
const out = require('path').join(__dirname, '..', '..', 'out') + '/';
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
  // A pretend camera, made by web/face-video.py: 5 push-ups, on repeat.
  if (!require('fs').existsSync(out + 'face.y4m')) execSync(`python3 ${__dirname.replace(/\/\.par$/, '')}/face-video.py`);
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${out}face.y4m`] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  // The first-time tour pop-up: these scripts skip it (tour.js tests it).
  await p.addLocatorHandler(p.getByText('Welcome to Phantom Labs', { exact: true }), async () => { await p.getByText('I’ll explore on my own', { exact: true }).click(); });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/^INFO: /.test(m.text()) && !/WebSocket|realtime|websocket/i.test(m.text())) errs.push('console: ' + m.text()); });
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
      const r = await route.fetch({ url: 'http://localhost:4001' + u.pathname.slice('/rest/v1'.length) + u.search, headers });
      return route.fulfill({ response: r });
    }
    if (u.pathname.startsWith('/storage/v1/object/sign/')) return json([]);
    if (u.pathname.startsWith('/storage/v1/object/list/')) return json([]);
    if (u.pathname.startsWith('/storage/v1/object/') && req.method() === 'POST') {
      const [, , , , bucket, ...rest] = u.pathname.split('/');
      const name = rest.join('/');
      execSync(`su postgres -c "psql -q -d phantom_pushups -c \\"insert into storage.objects (bucket_id, name, owner) values ('${bucket}', '${name}', '${SUB}')\\""`);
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
  await tap('Knees'); await tap('Done');
  await tap('I eat everything'); await tap('Done');
  log('check-in finished after 6 taps:', await has(/Check-in complete/));
  await p.getByText('See my plan', { exact: true }).click(); await p.waitForTimeout(4000);
  const sql = (q) => execSync(`su postgres -c "psql -q -t -A -d phantom_pushups"`, { input: q }).toString().trim();
  const go = async (path) => { await p.goto('http://localhost:8765' + path); await p.waitForTimeout(2800); };
  const press = async (name) => { await p.getByRole('button', { name }).locator('visible=true').first().click(); await p.waitForTimeout(500); };
  const week = () => JSON.parse(sql(`select plan->'workout' from public.check_ins order by created_at desc limit 1`));
  const NOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
  await p.addLocatorHandler(p.getByText('Badge unlocked', { exact: true }), async () => { await p.getByText('Let’s go', { exact: true }).click(); });
  let asked = '';
  p.removeAllListeners('dialog');
  p.on('dialog', (d) => { asked = d.message(); d.accept(); });

  const xp = () => sql(`select coalesce(string_agg(amount || ' ' || reason, ','), '') from public.xp_events where ref like 'pushups:%'`);
  const sent = [];

  p.on('request', (r) => { const u = new URL(r.url()); if (!/^(localhost|accpgpaaidjbnftfgcrf)/.test(u.hostname) && !/^(data|blob):/.test(u.protocol)) sent.push(u.hostname); });

  await go('/profile');
  await p.getByRole('button', { name: /Wake-up push-ups$/ }).click(); await p.waitForTimeout(1500);
  log('page opens from You:', await has(/^How many push-ups\?$/), await has(/Nothing is recorded, saved or sent anywhere/));
  await full('100-pushups');
  await press('Open it with your alarm');
  log('alarm steps:', await has(/pick Alarm, then Is Stopped/));

  // The camera.
  await press(/Start · \+15 XP$/);
  await p.waitForTimeout(5000);
  log('camera is on:', await p.locator('video').evaluate((v) => v.videoWidth) === 640, await has(/^0$|^1$|^2$|\/10/));
  const seen = async () => (await p.getByLabel(/^\d+ of 10$/).getAttribute('aria-label').catch(() => null));
  for (let k = 0; k < 40 && !(await has(/You’re up\./)); k++) { if (k === 4) { await shot('101-counting'); log('counting:', await seen()); } await p.waitForTimeout(1000); }
  await p.getByText(/^\+15 XP$/).waitFor({ timeout: 10000 }).catch(() => {});
  log('10 real reps → done:', await has(/^10 push-ups\. You’re up\.$/), await has(/^\+15 XP$/), xp());
  await shot('102-done');
  log('camera is off again:', await p.locator('video').count() === 0);
  log('nothing went to another company:', sent.length === 0, [...new Set(sent)].join(', '));

  // Nose taps, and no XP twice.
  await go('/push-ups');
  await p.getByRole('button', { name: /Start · \+15 XP$/ }).click(); await p.waitForTimeout(500);
  await press(/Count nose taps instead$/);
  const nose = p.getByRole('button', { name: 'Touch with your nose' });
  for (let k = 0; k < 3; k++) await nose.click();
  await shot('102b-taps');
  log('fast taps count once:', await seen() === '1 of 10', await has(/Slower\. Full reps\./));
  for (let k = 0; k < 9; k++) { await p.waitForTimeout(950); await nose.click(); }
  await p.waitForTimeout(2500);
  log('taps done, no XP twice:', await has(/You’re up\./), await has(/already got today’s XP/), xp());

  // The morning lock, with the clock at 7am tomorrow.
  await go('/push-ups');
  await p.getByRole('button', { name: '15', exact: true }).click();
  await p.getByLabel('Morning lock').click(); await p.waitForTimeout(500);
  await go('/');
  log('done today: not locked:', !(await has(/to unlock$/)));
  const at = (h) => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, 0, 0, 0); return d; };
  // The path refuses a clock that's a day off, so expect a 400 from it on each page from here.
  await p.clock.setFixedTime(at(7));
  await go('/');
  log('7am: locked on every page:', await has(/^15 push-ups to unlock$/));
  await go('/community');
  log('also on Community:', await has(/^15 push-ups to unlock$/));
  await shot('103-locked');
  await press(/Let’s go$/); await p.waitForTimeout(800);
  log('the push-ups page itself is open:', await has(/^How many push-ups\?$/), !(await has(/to unlock$/)));
  await go('/');
  await press(/I can’t today$/);
  log('“I can’t today” opens the app:', !(await has(/to unlock$/)));
  await go('/');
  log('…for the rest of the morning:', !(await has(/to unlock$/)));
  await p.evaluate(() => Object.keys(localStorage).filter((k) => /wakeUpDay/.test(k)).forEach((k) => localStorage.removeItem(k)));
  await p.clock.setFixedTime(at(13));
  await go('/');
  log('afternoon: open:', !(await has(/to unlock$/)));

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
