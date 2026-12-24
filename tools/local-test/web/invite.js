// Invite links: open a friend's link signed out, sign up, add them, share your own link.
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
let aiMode = 'ok';
const aiCalls = [];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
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

  const sql = (q) => execSync(`su postgres -c "psql -q -t -A -d phantom"`, { input: q }).toString().trim();
  const B = '66666666-6666-6666-6666-666666666666', C = '77777777-7777-7777-7777-777777777777';
  sql(`insert into auth.users(id,email) values ('${B}','b@x.test'),('${C}','c@x.test');
    insert into public.profiles (id, username, display_name, created_at) values ('${B}','bravo','Bravo B', now() - interval '30 days'),('${C}','charlie','Charlie C', now() - interval '30 days');
    insert into public.private_profiles (id, birthdate) values ('${B}','2000-01-01'),('${C}','2000-01-01');`);

  // Signed out: open bravo's link.
  await p.goto('http://localhost:8765/invite/bravo'); await p.waitForTimeout(2500);
  log('invite page:', await has(/^@bravo invited you to Phantom Labs$/));
  await shot('90-invite-signed-out');
  await p.getByRole('button', { name: 'Join Phantom Labs' }).click(); await p.waitForTimeout(2500);
  log('sign-in shows invite:', await has(/@bravo invited you\. Sign up/));
  await shot('91-sign-in-invited');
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
  log('check-in finished:', await has(/Check-in complete/));  await p.getByText('See my plan', { exact: true }).click(); await p.waitForTimeout(4000);
  const body = () => p.locator('body').innerText();

  // Track: the invite card.
  log('invite card on Track:', await has(/^@bravo invited you 👻$/));
  await shot('92-invite-card');
  await p.getByRole('button', { name: /Add friend$/ }).click(); await p.waitForTimeout(2000);
  log('joined message:', await has(/You’re friends now, and you both got \+50 XP/));
  log('db: friends, invite rewarded, XP both:', sql(`select count(*) from public.friendships where status='accepted' and '${B}' in (requester, addressee)`),
    sql(`select rewarded from public.invites where inviter='${B}'`), sql(`select count(*) from public.xp_events where ref in ('invited','invite:${SUB}')`));
  await p.reload(); await p.waitForTimeout(3500);
  log('card gone after reload:', !(await has(/invited you 👻/)));
  log('friends today shows bravo:', await p.getByLabel('Friend bravo').count() === 1);

  // Signed in: charlie's link adds right away (no XP: your one invite is used).
  await p.goto('http://localhost:8765/invite/charlie'); await p.waitForTimeout(3000);
  await p.getByRole('button', { name: /Add @charlie as a friend$/ }).click(); await p.waitForTimeout(1500);
  log('charlie added, no XP:', await has(/^You’re friends now\. 👻$/), sql(`select count(*) from public.xp_events where user_id='${C}'`));
  await p.goto('http://localhost:8765/invite/ui.tester'); await p.waitForTimeout(3000);
  log('own link:', await has(/^This is your invite link$/));

  // Share your own link: copied on a computer.
  sql(`insert into public.invites (invitee, inviter) values ('${C}', '${SUB}')`);
  await p.goto('http://localhost:8765/profile'); await p.waitForTimeout(3500);
  log('joined count:', await has(/^1 friend joined with your link$/));
  await p.getByRole('button', { name: /Invite friends$/ }).click(); await p.waitForTimeout(800);
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  log('copied note:', await has(/^Link copied/), '| link:', /http:\/\/localhost:8765\/invite\/ui\.tester$/.test(clip), JSON.stringify(clip));
  await shot('93-profile-invite');

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
