// What the App Store needs: terms at sign-up, help, a working password reset, changing the password, and asking before any AI.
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

let pushLive = false; const pushCalls = [];
let aiMode = 'missing'; const aiCalls = []; const authCalls = [];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  // Headless Chrome has no push service, so this stands in for it. The rest is real.
  await ctx.grantPermissions(['notifications'], { origin: 'http://localhost:8765' });
  await ctx.addInitScript(() => {
    let sub = null;
    const b = (n) => btoa('k'.repeat(n)).replace(/=+$/, '');
    PushManager.prototype.subscribe = async () => (sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-phone', toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/test-phone', keys: { p256dh: b(65), auth: b(16) } }), unsubscribe: async () => { sub = null; localStorage.removeItem('t.sub'); return true; } }, localStorage.setItem('t.sub', '1'), sub);
    const sw = PushManager.prototype.subscribe;
    PushManager.prototype.getSubscription = async function () { return sub ?? (localStorage.getItem('t.sub') ? sw.call(this) : null); };
    Notification.requestPermission = async () => 'granted';
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
  });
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
    if (u.pathname === '/auth/v1/recover') { authCalls.push(['recover', u.searchParams.get('redirect_to')]); return json({}); }
    if (u.pathname.startsWith('/auth/v1/token') && /wrong-one/.test(req.postData() ?? '')) return json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
    if (u.pathname.startsWith('/auth/v1/signup') || u.pathname.startsWith('/auth/v1/token')) return json(session);
    if (u.pathname === '/auth/v1/user') { if (req.method() === 'PUT') authCalls.push(['new password', JSON.parse(req.postData()).password]); return json(user); }
    if (u.pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204 });
    if (u.pathname.startsWith('/rest/v1/')) {
      const headers = { ...req.headers(), authorization: `Bearer ${JWT}` };
      delete headers.apikey; delete headers.host;
      const r = await route.fetch({ url: 'http://localhost:3999' + u.pathname.slice('/rest/v1'.length) + u.search, headers });
      return route.fulfill({ response: r });
    }
    if (u.pathname === '/functions/v1/rapid-task') {
      const { action } = JSON.parse(req.postData() || '{}');
      pushCalls.push(action);
      if (!pushLive) return json({ code: 'NOT_FOUND' }, 404);
      return json(action === 'key' ? { key: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM' } : { sent: 1 });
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
  const tap = async (text) => { await p.getByText(text, { exact: true }).last().click(); await p.waitForTimeout(700); };
  const type = async (text) => { await p.locator('textarea').last().fill(text); await p.getByRole('button', { name: /^(Send answer|Add answer)$/ }).click(); await p.waitForTimeout(700); };
  const has = async (re) => (await p.getByText(re).count()) > 0;

  await p.goto('http://localhost:8765/'); await p.waitForTimeout(2500);
  log('sign-up says what you agree to:', await has(/By creating an account you agree to the Terms of use/));
  await shot('150-sign-up');
  for (const [name, title, words] of [['Terms of use', 'terms', /no tolerance for objectionable content/], ['Privacy policy', 'privacy', /The AI coach is off until you turn it on/], ['Help', 'support', /I forgot my password/]]) {
    await p.getByRole('link', { name, exact: true }).last().click(); await p.waitForTimeout(700);
    log(name + ' opens signed out:', p.url().endsWith('/legal/' + title), await has(words));
    await shot('151-' + title);
    await p.getByRole('button', { name: 'Back' }).last().click(); await p.waitForTimeout(700);
  }
  // Forgot password: the email link comes back with a one-time login after the #.
  await p.getByText('Log in', { exact: true }).first().click(); await p.waitForTimeout(300);
  await p.locator('input').nth(0).fill('ui@x.test');
  await p.getByText('Forgot password?', { exact: true }).click(); await p.waitForTimeout(800);
  log('reset email asked for, link goes to the website:', JSON.stringify(authCalls.pop()) === JSON.stringify(['recover', 'http://localhost:8765/']));
  await p.goto('http://localhost:8765/#error=access_denied&error_code=otp_expired&error_description=x'); await p.reload(); await p.waitForTimeout(2000);
  log('old link explained:', await has(/That link doesn’t work anymore/));
  await p.getByRole('button', { name: 'Back to Phantom Labs' }).click(); await p.waitForTimeout(2500);
  log('back to sign-in:', await has(/^Create account$/));
  await p.goto('about:blank'); await p.goto('http://localhost:8765/');  await p.waitForTimeout(2000);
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
  const go = async (to) => { await p.goto('http://localhost:8765' + to); await p.waitForTimeout(2500); };
  const mission = p.getByRole('button', { name: /^Today’s mission: / });

  // The reset link itself, now that there's an account
  await p.goto('about:blank');
  await p.goto(`http://localhost:8765/#access_token=${JWT}&expires_in=3600&refresh_token=local&token_type=bearer&type=recovery`); await p.waitForTimeout(2500);
  log('asks for a new password, login gone from the address:', await has(/Pick a new password/), !p.url().includes('access_token'));
  await shot('152-new-password');
  await p.getByLabel('New password').fill('short');
  log('too short: can’t save:', await btn('Save password').isDisabled());
  await p.getByLabel('New password').fill('a-better-one'); await btn('Save password').click(); await p.waitForTimeout(1500);
  log('saved:', await has(/Password changed/), JSON.stringify(authCalls.pop()) === JSON.stringify(['new password', 'a-better-one']));
  await btn('Continue').click(); await p.waitForTimeout(3000);
  log('straight into the app, address clean:', await has(/XP today/), !p.url().includes('access_token'));

  // Settings → Change password
  await go('/profile');
  await p.getByRole('button', { name: 'Settings', exact: true }).click(); await p.waitForTimeout(600);
  log('settings: help, password, terms, delete:', await btn('Help & support').count() === 1, await btn('Change password').count() === 1, await p.getByRole('link', { name: 'Terms' }).count() === 1, await has(/^Delete account$/));
  log('no AI switch before being asked:', !(await has(/^AI coach$/)));
  await full('153-settings');
  await btn('Change password').click(); await p.waitForTimeout(1000);
  await p.getByLabel('Current password').fill('wrong-one'); await p.getByLabel('New password').fill('another-good-one');
  await btn('Save password').click(); await p.waitForTimeout(1000);
  log('wrong current password refused:', await has(/That’s not your current password/), authCalls.length === 0);
  await p.getByLabel('Current password').fill('a-better-one'); await btn('Save password').click(); await p.waitForTimeout(1200);
  log('changed:', await has(/^Password changed\.$/), JSON.stringify(authCalls.pop()) === JSON.stringify(['new password', 'another-good-one']));

  // AI: not set up on the server → no question, no face check. Set up → asks first.
  const ask = async (q) => { await p.getByLabel('Message the coach').fill(q); await btn('Send to coach').click(); await p.waitForTimeout(1500); };
  await go('/looks');
  log('coach not set up: no face check:', !(await has(/^Face check$/)), await has(/^Your colors$/));
  await go('/coach'); await ask('how do i fix my posture');
  log('coach not set up: answers from notes, no question:', aiCalls.length === 0, !(await has(/Turn on the AI coach/)));
  aiMode = 'ok';
  await go('/looks'); log('set up: face check shows:', await has(/^Face check$/));
  await go('/coach'); await ask('how do i fix my posture');
  log('not answered yet: nothing sent:', aiCalls.length === 0, await has(/Turn on the AI coach/));
  await btn('No, use the coach’s notes').click(); await p.waitForTimeout(400); await ask('how do i fix my posture');
  log('said no: nothing sent, not asked again:', aiCalls.length === 0, !(await has(/Turn on the AI coach/)));
  await go('/profile'); await p.getByRole('button', { name: 'Settings', exact: true }).click(); await p.waitForTimeout(600);
  await p.getByLabel('AI coach').click(); await p.waitForTimeout(400);
  log('switched on in Settings:', await has(/^On\. Your coach messages go to Anthropic/));
  await go('/coach'); await ask('how do i fix my posture');
  log('now the AI answers:', aiCalls.length === 1, await has(/Posture fix/));

  // Expected: the wrong password (400), the coach not set up (404) and the "is it set up?" check (405).
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})();
