// Every day: the mission, ghost gear, phone reminders (with a pretend push service), the crew boss and the moderator numbers.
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

  // Mission
  await go('/');
  await path.hover(); await p.waitForTimeout(500);
  const first = await mission.getAttribute('aria-label');
  log('mission shown, path 12 steps:', first, '|', /^12 steps/.test(await says()));
  await btn('Swap for a different mission').click(); await p.waitForTimeout(300);
  const second = await mission.getAttribute('aria-label');
  await p.reload(); await p.waitForTimeout(2500);
  log('swap changes it and is remembered:', first !== second, (await mission.getAttribute('aria-label')) === second);
  await shot('140-mission');
  await mission.click(); await p.waitForTimeout(300);
  log('ghost moves right away:', /^11 steps/.test(await says()));
  await p.waitForTimeout(2000);
  log('done, 15 XP, streak 1:', /, done$/.test(await mission.getAttribute('aria-label')), sql(`select total_xp >= 15 from public.profiles where id='${SUB}'`), sql(`select days from public.streak_of('${SUB}')`));
  log('no text-someone, no reminders card on day one:', !/text (a|some)/i.test(await body()), !(await has(/Want a reminder/)));

  // Gear: a perfect day unlocks the beanie, on the same pop-up.
  sql(`insert into public.xp_events (user_id, amount, reason, ref) values ('${SUB}', 15, 'Daily mission', 'mission:2020-01-01'), ('${SUB}', 15, 'Daily mission', 'mission:2020-01-02')`);
  await go('/');
  await p.getByRole('button', { name: /^Your ghost’s gear/ }).click(); await p.waitForTimeout(1200);
  log('gear page: shades open, beanie locked:', await btn('Shades, unlocked').count() === 1, await btn('Beanie, locked: 1 perfect day').count() === 1);
  await btn('Crown, locked: 21 perfect days').click(); await p.waitForTimeout(300);
  log('try on:', await has(/Trying on the/));
  await shot('141-gear-try');
  await p.setViewportSize({ width: 390, height: 1500 }); await p.waitForTimeout(400); await shot('141-gear-all'); await p.setViewportSize({ width: 390, height: 844 });
  await btn('Shades, unlocked').click(); await p.waitForTimeout(1200);
  log('wearing shades, saved:', await btn('Shades, wearing it').count() === 1, sql(`select face from public.ghosts`));
  sql(`delete from public.habits where user_id='${SUB}'; insert into public.habits (user_id, title, difficulty) values ('${SUB}', 'Habit A', 'medium')`);
  await go('/');
  await p.getByText('Habit A', { exact: true }).click(); await p.waitForTimeout(3000);
  log('beanie on the pop-up:', await has(/Gear unlocked: Beanie|^Beanie$/));
  await shot('142-gear-unlocked');
  await btn('Wear the beanie').click(); await p.waitForTimeout(1200);
  while (await btn('Let’s go').count()) { await btn('Let’s go').click(); await p.waitForTimeout(400); }
  log('beanie on:', sql(`select hat || ' ' || face from public.ghosts`));
  log('all done message:', await has(/Everything done today/));
  await shot('143-all-done');

  // Reminders
  sql(`insert into public.habit_completions (habit_id, user_id, day) select id, user_id, current_date - n from public.habits, generate_series(1, 3) n where user_id = '${SUB}'`);
  await go('/');
  log('function not deployed: no card:', !(await has(/Want a reminder/)));
  pushLive = true;
  await go('/');
  log('deployed: card shows:', await has(/Want a reminder/));
  await btn('Turn on reminders').click(); await p.waitForTimeout(1200);
  log('off at first:', await has(/^Off$/));
  await p.getByLabel('Reminders', { exact: true }).click(); await p.waitForTimeout(2500);
  log('on:', await has(/On for this phone/), sql(`select count(*) || ' ' || max(tz) from public.push_subs join public.push_prefs using (user_id)`));
  await btn('8pm').click(); await p.waitForTimeout(700);
  await p.getByLabel('Friend reminders').click(); await p.waitForTimeout(700);
  log('8pm, friends off:', sql(`select hour || ' ' || daily || ' ' || friends from public.push_prefs`));
  await btn('Send me a test').click(); await p.waitForTimeout(700);
  log('test sent:', await has(/It should pop up/), pushCalls.includes('test'));
  await shot('144-reminders');
  await go('/'); log('card gone once on:', !(await has(/Want a reminder/)));
  // The service worker itself: is it installed, and does a push show up as a notification?
  log('service worker:', await p.evaluate(async () => (await navigator.serviceWorker.ready).active.scriptURL));

  // Crew boss, and ghosts next to names
  const people = [[B, 'quinn'], [C, 'riley']];
  for (const [id, n] of people) sql(`insert into auth.users(id,email) values ('${id}','${n}@x.test'); insert into public.profiles(id,username,display_name) values ('${id}','${n}','${n}'); insert into public.private_profiles(id,birthdate) values ('${id}','2005-01-10')`);
  as(SUB, `select public.create_crew('Night Owls', '👻', true)`);
  for (const [id] of people) as(id, `select public.join_crew(null, (select id from public.crews limit 1))`);
  sql(`update public.crew_members set joined_at = date_trunc('week', now()) - interval '1 day'; select public.award_xp('${B}', 240, 'test', 'test:b'); select public.award_xp('${C}', 120, 'test', 'test:c'); insert into public.ghosts (user_id, cape, hat) values ('${B}', 'red_cape', 'crown')`);
  await go('/community?tab=crew'); await p.waitForTimeout(1500);
  log('crew boss:', await has(/This week’s crew boss/), await has(/HP · beat it for \+50 XP each/), 'ghosts:', await p.getByLabel('Their ghost').count());
  await shot('145-crew-boss');
  sql(`select public.award_xp('${B}', 450, 'test', 'test:b2'); select public.award_xp('${C}', 400, 'test', 'test:c2')`);
  await go('/community?tab=crew'); await p.waitForTimeout(1500);
  log('beaten:', await has(/Crew boss beaten/), sql(`select count(*) from public.xp_events where ref like 'crewgoal:%'`));
  await go('/ranks'); await p.waitForTimeout(1000); await shot('146-ranks-ghosts');
  log('ghosts on the leaderboard:', await p.getByLabel('Their ghost').count());
  await go('/profile'); await shot('147-you');

  // Numbers: moderators only
  await go('/stats'); log('not a moderator:', await has(/Only moderators can do that/));
  sql(`insert into public.moderators values ('${SUB}')`);
  await go('/stats'); log('moderator:', await has(/Came back the next day/));
  await shot('148-stats');

  // An iPhone in the browser has to add the app to the Home Screen first.
  const ph = await ctx.newPage();
  await ph.addInitScript(() => { Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }); });
  await ph.goto('http://localhost:8765/reminders'); await ph.waitForTimeout(3000);
  log('iPhone steps:', (await ph.getByText(/add the app to your Home Screen/).count()) === 1);
  await ph.screenshot({ path: out + '149-iphone-steps.png' });
  await ph.close();

  // Signing out stops reminders on this phone.
  await go('/profile');
  await btn('Settings').click(); await p.waitForTimeout(400);
  await p.getByText('Sign out', { exact: true }).click(); await p.waitForTimeout(2500);
  log('signed out, no device left:', sql(`select count(*) from public.push_subs`));

  log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})();
