// App Store screenshots with made-up people, at the size Apple asks for (1206 x 2622): out/store-*.png. Not a test. See docs/APPSTORE.md.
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
const aiMode = 'missing'; const aiCalls = [];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3 });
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
    if (u.pathname.startsWith('/auth/v1/signup') || u.pathname.startsWith('/auth/v1/token')) return json(session);
    if (u.pathname === '/auth/v1/user') return json(user);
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

  // A few good weeks, made up.
  const habits = [['Drink 8 glasses of water', 'easy'], ['Morning skin routine', 'easy'], ['Gym or a walk', 'medium'], ['Read 10 pages', 'medium'], ['Phone away by 10:30', 'hard']];
  sql(`delete from public.habits where user_id='${SUB}'; update public.private_profiles set plan = 'pro', plan_expires_at = now() + interval '1 year' where id = '${SUB}'`);
  for (const [t, d] of habits) sql(`insert into public.habits (user_id, title, difficulty, created_at) values ('${SUB}', '${t}', '${d}', now() - interval '20 days')`);
  sql(`insert into public.habit_completions (habit_id, user_id, day, created_at) select h.id, h.user_id, current_date - n, now() - n * interval '1 day' from public.habits h, generate_series(1, 12) n where h.user_id = '${SUB}'`);
  sql(`select public.award_xp('${SUB}', 400, 'Earlier weeks', 'old:' || n) from generate_series(1, 5) n; update public.xp_events set created_at = now() - interval '9 days' where ref like 'old:%';
    update public.profiles set username = 'og.phantom' where id = '${SUB}';
    insert into public.xp_events (user_id, amount, reason, ref, created_at) select '${SUB}', 1, 'Perfect day', 'perfect:x' || n, now() - n * interval '1 day' from generate_series(1, 8) n;
    insert into public.xp_events (user_id, amount, reason, ref, created_at) select '${SUB}', 1, 'Daily mission', 'mission:x' || n, now() - n * interval '1 day' from generate_series(1, 9) n;
    insert into public.xp_events (user_id, amount, reason, ref, created_at) select '${SUB}', 1, 'Boss', 'boss:x' || n, now() - n * interval '3 days' from generate_series(1, 3) n;
    insert into public.ghosts (user_id, hat, face, cape) values ('${SUB}', 'cap', 'shades', 'red_cape') on conflict (user_id) do update set hat = 'cap', face = 'shades', cape = 'red_cape'`);
  const crew = [['quinn', 340, 'crown', 'gold_cape'], ['riley', 260, 'headphones', null], ['sky', 210, 'beanie', 'night_cape'], ['jules', 150, null, null], ['remy', 95, 'horns', null], ['ari', 80, null, null], ['noor', 60, 'beanie', null]];
  crew.forEach(([n, , hat, cape], k) => {
    const id = `66666666-6666-6666-6666-66666666660${k}`;
    sql(`insert into auth.users(id,email) values ('${id}','${n}@x.test'); insert into public.profiles(id,username,display_name) values ('${id}','${n}','${n}'); insert into public.private_profiles(id,birthdate) values ('${id}','2005-01-10')`);
    if (hat || cape) sql(`insert into public.ghosts (user_id, hat, cape) values ('${id}', ${hat ? `'${hat}'` : 'null'}, ${cape ? `'${cape}'` : 'null'})`);
  });
  as(SUB, `select public.create_crew('Night Owls', '👻', true)`);
  crew.slice(0, 4).forEach((_, k) => as(`66666666-6666-6666-6666-66666666660${k}`, `select public.join_crew(null, (select id from public.crews limit 1))`));
  sql(`update public.crew_members set joined_at = date_trunc('week', now()) - interval '1 day'`);
  crew.forEach(([, xp], k) => sql(`select public.award_xp('66666666-6666-6666-6666-66666666660${k}', ${xp}, 'test', 'test:${k}')`));
  const chat = [[0, 'day 12 in a row, no snooze'], [2, 'that boss had 10 hp left and I did push-ups in my kitchen to finish it 😂'], [1, 'proud of you, 12 days is huge'], [3, 'who’s in for a run tomorrow morning?'], [4, 'me. 7am, no excuses']];
  chat.forEach(([k, t], n) => sql(`insert into public.messages (user_id, body, created_at) values ('66666666-6666-6666-6666-66666666660${k}', '${t}', now() - interval '${40 - n * 7} minutes')`));

  // Closes the badge and rank pop-ups the made-up history sets off.
  const calm = async () => { for (let i = 0; i < 15; i++) { await p.waitForTimeout(700); if (!(await btn('Let’s go').count())) return; await btn('Let’s go').first().click(); } };
  const store = async (n, name) => { await calm(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}store-${n}-${name}.png` }); log(n, name); };
  await go('/'); await calm();
  for (const [t] of habits.slice(0, 2)) { await p.getByText(t, { exact: true }).click(); await p.waitForTimeout(1200); }
  await p.waitForTimeout(4000); // the "+10 XP" note goes away
  await store(1, 'track');
  await go('/ghost'); await store(2, 'gear');
  await go('/community?tab=crew'); await store(3, 'crew-boss');
  await go('/gym'); await store(4, 'gym');
  await go('/ranks'); await store(5, 'ranks');
  await go('/community'); await store(6, 'community');
  await b.close();
})();
