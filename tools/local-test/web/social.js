// Drives the real web app with Supabase traffic routed to the local database.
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
  // You: a habit done 5..2 days ago, nothing yesterday → the freeze covers yesterday.
  sql(`insert into auth.users(id,email) values ('${B}','b@x.test'),('${C}','c@x.test');
    insert into public.profiles (id, username, display_name) values ('${B}','bravo','Bravo B'),('${C}','charlie','Charlie C');
    insert into public.private_profiles (id, birthdate) values ('${B}','2000-01-01'),('${C}','2000-01-01');
    insert into public.habits (id, user_id, title, difficulty) values ('90000000-0000-0000-0000-000000000001','${SUB}','Read 10 pages','easy'),('90000000-0000-0000-0000-000000000002','${B}','Run','easy');
    insert into public.habit_completions (habit_id, user_id, day) select '90000000-0000-0000-0000-000000000001','${SUB}', x::date from unnest(array['${d(5)}','${d(4)}','${d(3)}','${d(2)}']) x;
    insert into public.habit_completions (habit_id, user_id, day) select '90000000-0000-0000-0000-000000000002','${B}', x::date from unnest(array['${d(0)}','${d(1)}']) x;
    select public.award_xp('${B}', 120, 'test', 'test:b');`);
  log('charlie asks you:', as(C, `select friend_request('ui.tester')`));
  await p.reload(); await p.waitForTimeout(3500);
  const body = () => p.locator('body').innerText();

  log('streak 4 kept by freeze:', await p.getByLabel(/^4 day streak/).count() > 0);
  log('freeze saved card:', await has(/Your streak freeze saved your/));
  await shot('60-freeze');

  await p.getByRole('tab', { name: 'Ranks' }).click(); await p.waitForTimeout(1200);
  await tap('Friends');
  log('friends board: you + add link:', await has(/ui\.tester \(you\)/), await has(/Add friends to race them/));
  log('request badge 1:', (await body()).includes('\n1\n') || await p.getByText('1', { exact: true }).count() > 0);
  await shot('61-ranks-friends');
  await tap('Add friends to race them every week'); await p.waitForTimeout(800);
  log('incoming from charlie:', await has(/^Requests \(1\)$/i), await has(/^Charlie C$/));
  await p.getByLabel('Friend’s username').fill('@Bravo');
  await p.getByRole('button', { name: 'Send friend request' }).click(); await p.waitForTimeout(1500);
  log('request sent:', await has(/^Request sent/), await has(/Waiting for them/i));
  await p.getByLabel('Friend’s username').fill('nobody_here');
  await p.getByRole('button', { name: 'Send friend request' }).click(); await p.waitForTimeout(1200);
  log('unknown name message:', await has(/No one has that username/));
  await p.getByLabel('Accept charlie').click(); await p.waitForTimeout(2000);
  log('badge celebration Squad Up:', await has(/Badge unlocked/), await has(/^Squad Up$/));
  await shot('62-badge-unlocked');
  await p.getByText('Let’s go', { exact: true }).click(); await p.waitForTimeout(600);
  log('charlie now in list:', await p.getByText('Charlie C', { exact: true }).count() > 0, !(await has(/^Requests \(/i)));

  log('bravo accepts:', as(B, `select friend_request('ui.tester')`));
  await p.goto('http://localhost:8765/friends'); await p.waitForTimeout(3000);
  const txt = await body();
  log('bravo listed with week XP and streak:', /Bravo B/.test(txt), /120 XP/.test(txt), /🔥 2/.test(txt));
  const wk = txt.slice(txt.search(/This week/i)); log('bravo ranked first (most XP):', wk.indexOf('Bravo B') < wk.indexOf('@ui.tester'));
  log('no waiting section left:', !/Waiting for them/i.test(txt));
  await shot('63-friends');

  await p.getByText('Bravo B', { exact: true }).click(); await p.waitForTimeout(2000);
  log('bravo profile: Friends button, streak stat, badges:', await has(/^Friends ✓$/), await has(/^Streak$/), await has(/^Badges · \d+$/i));
  await shot('64-bravo');

  await p.goto('http://localhost:8765/profile'); await p.waitForTimeout(3000);
  const ptxt = await body();
  log('profile badges count:', (ptxt.match(/\d+ of 28 unlocked/) || [''])[0], '| shortcuts:', /Friends/.test(ptxt) && /Progress/.test(ptxt) && /My week/.test(ptxt));
  log('friend count 2:', /Friends\n2/.test(ptxt));
  await p.getByRole('button', { name: 'Badges', exact: true }).click(); await p.waitForTimeout(500);
  await p.getByLabel(/^Phantom badge, locked/).click(); await p.waitForTimeout(400);
  log('locked badge explains:', await has(/To unlock: reach Phantom rank/));
  await full('65-profile');

  // Progress photos.
  await p.getByRole('button', { name: /^Progress, Private/ }).click(); await p.waitForTimeout(2000);
  log('body chip for 18+:', await p.getByText('Body', { exact: true }).count() > 0, '| empty state:', await has(/Day one starts now/));
  const addPhoto = async (file, color) => {
    nextColor = color;
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByText('From library', { exact: true }).click()]);
    await fc.setFiles(fixtures + file); await p.waitForTimeout(2500);
  };
  await addPhoto('red.png', 'red');
  log('1 photo, nudge for second:', await has(/Timeline · 1/), await has(/before\/after slider/));
  await addPhoto('blue.png', 'blue');
  log('2 photos + compare:', await has(/Timeline · 2/), await has(/^Before \/ after$/i));
  log('rows in db:', sql(`select count(*) from public.progress_photos where user_id='${SUB}'`));
  const slider = p.getByLabel(/^Before .* and after/);
  const v0 = await slider.getAttribute('aria-valuenow');
  const bb = await slider.boundingBox();
  await p.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height / 2); await p.mouse.down();
  await p.mouse.move(bb.x + bb.width * 0.7, bb.y + bb.height / 2, { steps: 5 });
  await p.mouse.move(bb.x + bb.width * 0.85, bb.y + bb.height / 2, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
  const v1 = await slider.getAttribute('aria-valuenow');
  log('slider moved:', v0, '->', v1, Number(v1) >= 75);
  const px = (fx) => p.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return getComputedStyle(el).backgroundImage.slice(0, 60); }, { x: bb.x + bb.width * fx, y: bb.y + bb.height * 0.3 });
  await shot('66-compare');
  await p.locator('[aria-label^="Photo from"]').first().click(); await p.waitForTimeout(600);
  await p.getByText('Delete photo', { exact: true }).click(); await p.waitForTimeout(2000);
  log('deleted -> 1 left:', await has(/Timeline · 1/), sql(`select count(*) from public.progress_photos where user_id='${SUB}'`));

  // Weekly recap.
  await p.goto('http://localhost:8765/recap'); await p.waitForTimeout(3000);
  log('recap card:', await p.getByLabel('Your weekly recap card').count() > 0, await has(/^Share my week$/));
  const rtxt = await p.getByLabel('Your weekly recap card').innerHTML();
  log('card has streak/badges/rank:', /4 days/.test(rtxt), /BADGES/.test(rtxt), /IRON|BRONZE/.test(rtxt));
  await shot('67-recap');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.getByText('Share my week', { exact: true }).click()]);
  const file = out + 'recap.png'; await dl.saveAs(file);
  const png = fs.readFileSync(file);
  log('download:', dl.suggestedFilename(), 'size', png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), png.length, 'bytes');

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
