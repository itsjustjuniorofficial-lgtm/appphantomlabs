// The first-time tour: the welcome pop-up, every card, it shows once, and replay from the You tab.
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

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const badgePopups = [];
  await p.addLocatorHandler(p.getByText('Badge unlocked', { exact: true }), async () => {
    badgePopups.push(await p.locator('text=Badge unlocked').locator('xpath=following-sibling::*[1]').innerText().catch(() => '?'));
    await p.getByText('Let’s go', { exact: true }).click();
  });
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
  const tap = async (text) => { await p.getByText(text, { exact: true }).last().click(); await p.waitForTimeout(900); };
  const type = async (text) => { await p.locator('textarea').last().fill(text); await p.getByRole('button', { name: /^(Send answer|Add answer)$/ }).click(); await p.waitForTimeout(900); };
  const hold = async (loc) => { const bb = await loc.boundingBox(); await p.mouse.move(bb.x + 20, bb.y + 10); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(600); };

  // Sign up
  const has = async (re) => (await p.getByText(re).count()) > 0;
  const path = () => new URL(p.url()).pathname;

  await p.goto('http://localhost:8765/'); await p.waitForTimeout(2500);
  const i = p.locator('input');
  await i.nth(0).fill('Phantom'); await i.nth(1).fill('ui.tester'); await i.nth(2).fill('ui@x.test'); await i.nth(3).fill('password123');
  await i.nth(4).fill('01'); await i.nth(5).fill('10'); await i.nth(6).fill('2005');
  await p.getByText('Create account', { exact: true }).last().click(); await p.waitForTimeout(4000);
  log('no pop-up during the check-in:', !(await has('Welcome to Phantom Labs')));

  await tap('Type my own'); await type('Get stronger');
  await tap('12–1am'); await tap('6–7am'); await tap('3–4x a week');
  await type('push-ups');
  await tap('6 months – 2 years'); await tap('At home');
  await tap('Dumbbells'); await tap('Done');
  await tap('Build muscle'); await tap('Rather not say'); await tap('Type my own'); await type('4 days'); await tap('60 min');
  await tap('None'); await tap('Done');
  await tap('Running'); await tap('Done');
  await tap('Pretty balanced'); await tap('Mostly home-cooked');
  await tap('I eat everything'); await tap('Done');
  await tap('None');
  await tap('A mix'); await tap('$40–80'); await tap('1–3 glasses');
  await tap('Sleep'); await tap('Done');
  await tap('I lose motivation');
  await type('Bench 135');
  log('check-in finished:', await has(/Check-in complete/));
  log('no pop-up over the check-in summary:', !(await has('Welcome to Phantom Labs')));
  await p.getByText('See my plan', { exact: true }).click(); await p.waitForTimeout(2500);

  // Welcome pop-up
  log('welcome pop-up:', await has('Welcome to Phantom Labs'), await has('Show me around'), await has('I’ll explore on my own'));
  await shot('t1-welcome');
  await p.getByText('Show me around', { exact: true }).click(); await p.waitForTimeout(1200);

  const expected = [['Track: your daily habits', '/'], ['My Plan: built from your check-in', '/plan'], ['Ranks: climb the ladder', '/ranks'],
    ['Community: chat, wins and crews', '/community'], ['You: your profile and stats', '/profile'], ['The Phantom Coach', '/profile'], ['Every Sunday', '/']];
  const seen = [];
  let allText = '';
  for (let n = 0; n < 10; n++) {
    const [title, at] = expected[n] ?? ['?', '?'];
    seen.push(`${n + 1}: ${await has(title)} ${path() === at} (${title} @${path()})`);
    allText += await p.locator('body').innerText();
    await shot(`t2-step-${n + 1}`);
    if (await has('Let’s go')) { await p.getByText('Let’s go', { exact: true }).click(); await p.waitForTimeout(1200); break; }
    await p.getByRole('button', { name: 'Next', exact: true }).click(); await p.waitForTimeout(1200);
  }
  log('cards:\n  ' + seen.join('\n  '));
  log('7 cards, each tab opened behind its card:', seen.length === 7 && seen.every((l) => / true true /.test(l)));
  log('routine editing not advertised:', !/edit (your )?(workout|routine)/i.test(allText));
  log('tour closed, back on Track:', !(await has(/^\d+ of \d+$/)) && path() === '/');

  // Back button works
  await p.getByRole('tab', { name: 'You' }).click(); await p.waitForTimeout(1200);
  await p.getByRole('button', { name: 'Settings', exact: true }).click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'App tutorial' }).click(); await p.waitForTimeout(1200);
  log('replay from You tab starts at 1:', await has('1 of 7'), path() === '/');
  await p.getByRole('button', { name: 'Next', exact: true }).click(); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Back', exact: true }).click(); await p.waitForTimeout(1000);
  log('back goes to card 1:', await has('1 of 7'));
  await p.getByRole('button', { name: 'Skip tour' }).click(); await p.waitForTimeout(800);
  log('skip closes it:', !(await has(/^\d+ of \d+$/)));

  // Only once per account on this device
  await p.reload(); await p.waitForTimeout(4000);
  log('no pop-up after reload:', !(await has('Welcome to Phantom Labs')));

  log('badge pop-ups closed:', badgePopups.join(', ') || 'none');
  log('ERRORS:\n' + (errs.join('\n') || 'none'));
  await b.close();
})();
