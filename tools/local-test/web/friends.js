// Friends today, nudges, reactions, block, moderation, privacy, the checklist and the Gym drop-downs.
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
  const d = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
  const body = () => p.locator('body').innerText();

  // Track: the checklist before anything else.
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3000);
  log('checklist shown:', await has(/^Getting started$/), (await body()).match(/\d of \d done/)?.[0]);
  log('checklist has 6 steps:', await p.getByRole('button', { name: /^(Add a habit|Check off a habit|Finish a workout|Add a friend|Say hi in Community|Ask the coach a question)/ }).count());
  await full('80-checklist');

  // Bravo was active today and the 2 days before; you were active the 2 days before. Charlie did nothing.
  sql(`insert into auth.users(id,email) values ('${B}','b@x.test'),('${C}','c@x.test');
    insert into public.profiles (id, username, display_name) values ('${B}','bravo','Bravo B'),('${C}','charlie','Charlie C');
    insert into public.private_profiles (id, birthdate) values ('${B}','2000-01-01'),('${C}','2000-01-01');
    insert into public.habits (id, user_id, title, difficulty) values ('90000000-0000-0000-0000-000000000001','${SUB}','Read 10 pages','easy'),('90000000-0000-0000-0000-000000000002','${B}','Run','easy');
    insert into public.habit_completions (habit_id, user_id, day) select '90000000-0000-0000-0000-000000000001','${SUB}', x::date from unnest(array['${d(2)}','${d(1)}']) x;
    insert into public.habit_completions (habit_id, user_id, day) select '90000000-0000-0000-0000-000000000002','${B}', x::date from unnest(array['${d(2)}','${d(1)}','${d(0)}']) x;`);
  as(B, `select friend_request('ui.tester')`); as(C, `select friend_request('ui.tester')`);
  as(SUB, `select friend_request('bravo'); select friend_request('charlie');`);
  log('charlie nudges you:', as(C, `select nudge_friend('${SUB}', '${d(0)}')`));
  await p.reload(); await p.waitForTimeout(3500);

  log('nudge banner:', await has(/nudged you/), await has(/@charlie/));
  log('friends today:', await has(/^Friends today$/), await p.getByLabel('Friend bravo').count(), await p.getByLabel('Friend charlie').count());
  const bravo = await p.getByLabel('Friend bravo').innerText();
  log('bravo: 1 habit, together 2:', /1 habit/.test(bravo), /🤝 2 together/.test(bravo), JSON.stringify(bravo));
  log('no nudge for active bravo:', await p.getByLabel('Nudge bravo').count() === 0);
  log('checklist: friend done:', await p.getByRole('button', { name: 'Add a friend, done' }).count() === 1);
  await p.getByText('Friends today', { exact: true }).scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await shot('81-friends-today');
  await p.getByRole('button', { name: 'Nudge charlie' }).click(); await p.waitForTimeout(1200);
  log('nudged charlie:', await p.getByRole('button', { name: 'Nudged charlie' }).count() === 1, sql(`select count(*) from public.nudges where from_user='${SUB}' and to_user='${C}'`));
  await p.getByRole('button', { name: 'Got it' }).click(); await p.waitForTimeout(1000);
  log('banner gone, seen in db:', !(await has(/nudged you/)), sql(`select count(*) from public.nudges where to_user='${SUB}' and seen_at is not null`));

  // Community: react, then block.
  as(B, `insert into public.messages (body) values ('hello from bravo')`);
  as(C, `insert into public.messages (body) values ('charlie here')`);
  await p.goto('http://localhost:8765/community'); await p.waitForTimeout(3500);
  await p.getByText('hello from bravo', { exact: true }).click(); await p.waitForTimeout(500);
  log('action row:', await p.getByRole('button', { name: 'React 🔥' }).count() === 1, await p.getByRole('button', { name: /^Block (bravo|Bravo B)$/ }).count() === 1);
  await shot('82-community-actions');
  await p.getByRole('button', { name: 'React 🔥' }).click(); await p.waitForTimeout(1200);
  log('chip 🔥 1 mine:', await p.getByRole('button', { name: '🔥 1, you reacted' }).count() === 1, sql(`select count(*) from public.message_reactions where user_id='${SUB}'`));
  as(C, `insert into public.message_reactions (message_id, emoji) select id, '🔥' from public.messages where body = 'hello from bravo'`);
  await p.reload(); await p.waitForTimeout(3500);
  log('after reload 🔥 2:', await p.getByRole('button', { name: '🔥 2, you reacted' }).count() === 1);
  await p.getByRole('button', { name: '🔥 2, you reacted' }).click(); await p.waitForTimeout(1200);
  log('un-react → 🔥 1:', await p.getByRole('button', { name: /^🔥 1$/ }).count() === 1, sql(`select count(*) from public.message_reactions where user_id='${SUB}'`));
  await p.getByText('hello from bravo', { exact: true }).click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: /^Block (bravo|Bravo B)$/ }).click(); await p.waitForTimeout(1500);
  log('bravo hidden after block:', !(await has(/^hello from bravo$/)), await has(/^charlie here$/), sql(`select count(*) from public.blocks where blocker='${SUB}'`));
  log('no longer friends:', sql(`select count(*) from public.friendships where '${B}' in (requester, addressee)`));
  await p.reload(); await p.waitForTimeout(3500);
  log('still hidden after reload:', !(await has(/^hello from bravo$/)));

  await p.goto('http://localhost:8765/blocked'); await p.waitForTimeout(2500);
  log('blocked list:', await has(/^@bravo$/));
  await shot('83-blocked');
  await p.getByRole('button', { name: 'Unblock' }).click(); await p.waitForTimeout(1500);
  log('unblocked:', await has(/haven’t blocked anyone/), sql(`select count(*) from public.blocks`));

  // Moderator.
  as(B, `insert into public.message_reports (message_id) select id from public.messages where body = 'charlie here'`);
  await p.goto('http://localhost:8765/profile'); await p.waitForTimeout(3000);
  log('not a mod → no reports button:', await p.getByRole('button', { name: 'Community reports' }).count() === 0, '| privacy + blocked links:', await has(/^Privacy policy$/), await has(/^Blocked people$/));
  sql(`insert into public.moderators (user_id) values ('${SUB}')`);
  await p.reload(); await p.waitForTimeout(3500);
  await p.getByRole('button', { name: 'Community reports' }).click(); await p.waitForTimeout(2500);
  log('queue shows charlie:', await has(/^charlie here$/), await has(/^1 report/));
  await shot('84-moderate');
  await p.getByRole('button', { name: 'Ban' }).click(); await p.waitForTimeout(2000);
  log('banned + removed:', await has(/No reports right now/), await has(/^Banned from posting$/), sql(`select count(*) from public.community_bans`), sql(`select hidden_at is not null from public.messages where body='charlie here'`));
  try { as(C, `insert into public.messages (body) values ('again')`); } catch {}
  log('charlie cannot post (0):', sql(`select count(*) from public.messages where body = 'again'`));
  await p.getByRole('button', { name: 'Unban' }).click(); await p.waitForTimeout(1500);
  log('unbanned:', sql(`select count(*) from public.community_bans`));

  await p.goto('http://localhost:8765/legal/privacy'); await p.waitForTimeout(2000);
  log('privacy page:', await has(/^Privacy policy$/), await has(/^Deleting your data$/), await has(/Anthropic/));
  await full('85-privacy');

  // Gym: drop-downs and charts.
  await p.goto('http://localhost:8765/gym'); await p.waitForTimeout(3000);
  const exp = async (name) => (await p.getByRole('button', { name, exact: true }).getAttribute('aria-expanded'));
  log('today open, others closed:', await exp('Today'), await exp('Your progress'), await exp('Lift tracker'), await exp('Muscle ranks'), await exp('The science'));
  await full('86-gym-closed');
  await p.getByRole('button', { name: 'Lift tracker', exact: true }).click(); await p.waitForTimeout(500);
  const firstLift = (await p.getByRole('button', { name: /: add your starting weight$/ }).first().getAttribute('aria-label')).replace(/: add your starting weight$/, '');
  as(SUB, `insert into public.lift_records (lift, weight, reps, day) values ('${firstLift}', 95, 8, '${d(14)}'), ('${firstLift}', 105, 6, '${d(7)}'), ('${firstLift}', 115, 5, '${d(0)}')`);
  sql(`insert into public.workout_logs (user_id, day, focus, primary_muscles, secondary_muscles) select '${SUB}', x::date, 'Push', '{chest}', '{}' from unnest(array['${d(8)}','${d(9)}','${d(1)}']) x on conflict do nothing`);
  await p.reload(); await p.waitForTimeout(3500);
  await p.getByRole('button', { name: 'Your progress', exact: true }).click(); await p.waitForTimeout(800);
  log('progress open:', await has(/^Workouts per week$/), await has(/^Lift progress$/), await has(/^Habits checked off per week$/));
  await p.getByText('Workouts per week', { exact: true }).scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await shot('87-gym-progress');
  log('lift line latest 115:', await has(/^115 lb × 5$/), await has(/\+20 lb since/));
  log('week bars labelled:', await p.getByRole('button', { name: /^Week of .*: \d+ workouts?$/ }).count());
  await p.getByRole('button', { name: /pounds for 8$/ }).click(); await p.waitForTimeout(300);
  log('tap first point → 95:', await has(/^95 lb × 8$/));
  log('remembered after leaving:', await (async () => { await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Open Gym' }).click(); await p.waitForTimeout(2000); return exp('Your progress'); })());

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
