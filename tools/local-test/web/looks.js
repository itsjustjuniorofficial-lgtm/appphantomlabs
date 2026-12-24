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

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  // The first-time tour pop-up: these scripts skip it (tour.js tests it).
  await p.addLocatorHandler(p.getByText('Welcome to Phantom Labs', { exact: true }), async () => { await p.getByText('I’ll explore on my own', { exact: true }).click(); });
  const badgePopups = [];
  await p.addLocatorHandler(p.getByText('Badge unlocked', { exact: true }), async () => {
    badgePopups.push(await p.locator('text=Badge unlocked').locator('xpath=following-sibling::*[1]').innerText().catch(() => '?'));
    await p.getByText('Let’s go', { exact: true }).click();
  });
  const errs = [];
  const faceCalls = [];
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
      if (req.method() === 'GET') return json({ error: 'method' }, 405); // "is the coach set up?"
      const body = JSON.parse(req.postData() || '{}');
      faceCalls.push(body);
      return json({ is_face: true, note: '', strengths: ['Clear skin on your forehead and cheeks'],
        work_on: [{ area: 'brows', what: 'A few stray hairs between the brows', how: 'Tweeze 2–3 after a shower, then leave the shape alone.' }],
        colors_note: 'Olive and rust near your face would suit your warm undertone.', remaining: 19, limit: 20 });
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

  // My Plan hub
  await p.getByRole('tab', { name: 'My Plan' }).click(); await p.waitForTimeout(1200);
  log('hub tiles:', await has('Gym'), await has('Diet'), await has('Looks'));
  log('looks tile summary:', await has('Oily skin · Curly hair'));
  await shot('10-hub');

  // Gym
  await p.getByRole('button', { name: 'Open Gym' }).click(); await p.waitForTimeout(1500);
  log('gym drop-downs: today open, muscle ranks closed:', await p.getByRole('button', { name: 'Today', exact: true }).getAttribute('aria-expanded'), await p.getByRole('button', { name: 'Muscle ranks', exact: true }).getAttribute('aria-expanded'));
  await p.getByRole('button', { name: 'Muscle ranks', exact: true }).click(); await p.waitForTimeout(600);
  await shot('11-gym-top');
  log('body map paths:', await p.locator('svg[viewBox="0 0 200 400"]:visible path').count());
  // On a rest day, pick a training day's workout first (the test shouldn't depend on the weekday).
  if (!(await p.getByText('Finish workout · +35 XP', { exact: true }).count())) {
    await p.getByRole('button', { name: /^(Mon|Tue|Wed|Thu|Fri|Sat) · / }).first().click(); await p.waitForTimeout(600);
  }
  const fc = p.waitForEvent('filechooser', { timeout: 8000 });
  await p.getByText('Finish workout · +35 XP', { exact: true }).click();
  const chooser = await fc;
  await chooser.setFiles(out + '10-hub.png');
  await p.waitForTimeout(4000);
  log('logged msg:', await has(/Workout logged\. \+35 XP/));
  log('today done:', await has(/: done$/));
  const rankText = await p.locator('body').innerText();
  log('chest/quads lines:', (rankText.match(/(Chest|Quads|Lats|Biceps|Upper back & traps)\n.*\n.*pts/g) || []).map((s) => s.replace(/\n/g, ' | ')).join(' ; '));
  // Tap a muscle on the body map (first front path = left shoulder)
  await p.locator('svg[viewBox="0 0 200 400"]:visible path').nth(4).click(); await p.waitForTimeout(500);
  log('detail shown:', await has(/^Chest · Iron$/), await has('10 pts · 10 to Bronze'));
  await shot('12-gym-logged');
  await full('13-gym-full');
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);
  log('hub shows done:', await has('Today’s workout: done ✓'));

  // Diet
  await p.getByRole('button', { name: 'Open Diet' }).click(); await p.waitForTimeout(1500);
  log('diet has macros + food list, no shopping list:', !(await has('Why these numbers')), await has('Food list'), !(await has('Shopping list')), await has(/^About \d+ g of protein from these meals/));
  await shot('14-diet');
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);

  // Looks
  await p.getByRole('button', { name: 'Open Looks' }).click(); await p.waitForTimeout(1500);
  log('routine has BP wash + adapalene:', await has(/benzoyl peroxide wash/), await has(/Adapalene 0\.1% gel/));
  await shot('15-looks-top');
  await full('16-looks-full');
  await p.getByRole('button', { name: 'Teeth', exact: true }).click(); await p.waitForTimeout(1200);
  log('teeth tips + sources:', await has('Spit, don’t rinse'), await has(/Walsh T, et al/));
  await full('17-teeth');
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Facial hair', exact: true }).click(); await p.waitForTimeout(1200);
  log('18-year-old sees adult beard tip:', await has('Minoxidil for beards (adults)'), 'and not teen tip:', !(await has('No minoxidil under 18')));
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Skin', exact: true }).click(); await p.waitForTimeout(1200);
  await full('18-skin');
  log('skin page tips:', await has('Sunscreen every single day'), await has('Don’t pop'));
  await p.getByText('Picks →').first().click(); await p.waitForTimeout(1200);
  const body = await p.locator('body').innerText();
  log('cleansers first pick:', (body.match(/\n1\n([^\n]+)/) || [])[1]);
  log('match tag:', await has(/^Good for your oily skin$/));
  await full('19-cleansers');
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(800);
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);

  // Glow-up plan, colors, scent, face check
  log('glow-up plan:', await has('Your glow-up plan'), await has('Whiter teeth'), await has('Get a safe tan'));
  await p.getByRole('button', { name: 'Your colors', exact: true }).click(); await p.waitForTimeout(1200);
  log('colors page season:', await has(/\((Spring|Summer|Autumn|Winter)\)/));
  await full('19b-colors');
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Your scent', exact: true }).click(); await p.waitForTimeout(1200);
  log('scent page yours:', await has('Bourbon & whiskey (yours)'), await has('Cologne'));
  await full('19c-scent');
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Face check', exact: true }).click(); await p.waitForTimeout(1200);
  log('asks before any AI, no photo button yet:', await has(/made by a company called Anthropic/), (await p.getByRole('button', { name: 'Choose a photo' }).count()) === 0);
  await p.getByRole('button', { name: 'Yes, turn it on' }).click(); await p.waitForTimeout(500);
  log('face check: no score promise:', await has(/No score, no rating, ever/));
  const fc2 = p.waitForEvent('filechooser', { timeout: 8000 });
  await p.getByText('Choose a photo', { exact: true }).click();
  await (await fc2).setFiles(out + '10-hub.png'); await p.waitForTimeout(1500);
  await p.getByText('Check my face', { exact: true }).click(); await p.waitForTimeout(1500);
  log('face check request:', faceCalls.length === 1 && faceCalls[0].mode === 'face' && faceCalls[0].image.length > 100 && !faceCalls[0].image.startsWith('data:') && faceCalls[0].mediaType === 'image/png');
  log('face check result:', await has('Already working'), await has('Work on next'), await has('A few stray hairs between the brows'), await has(/Olive and rust/));
  await full('19d-face-check');
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);

  // Change skin type to Dry
  await p.getByText('Edit', { exact: true }).click(); await p.waitForTimeout(500);
  await p.getByText('Dry', { exact: true }).first().click();
  await p.getByText('Save', { exact: true }).click(); await p.waitForTimeout(3500);
  log('after edit summary Dry:', await has(/^Dry · Acne/), 'routine uses ceramide cream:', await has(/Ceramide cream/));
  await shot('20-looks-after-edit');

  // Profile shows the looks answers
  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);
  await p.getByRole('tab', { name: 'You' }).click(); await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Your check-in', exact: true }).click(); await p.waitForTimeout(500);
  log('profile shows skin type row:', await has('Skin type'));
  // Ranks tab badge icons render
  await p.getByRole('tab', { name: 'Ranks' }).click(); await p.waitForTimeout(2000);
  await shot('21-ranks');

  log('badge pop-ups closed:', badgePopups.join(', ') || 'none');
  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
