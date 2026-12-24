// Making your own workouts: the maker, suggestions, one-tap finish, and the old server that still wants a photo.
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
      const r = await route.fetch({ url: 'http://localhost:4002' + u.pathname.slice('/rest/v1'.length) + u.search, headers });
      return route.fulfill({ response: r });
    }
    if (u.pathname.startsWith('/storage/v1/object/sign/')) return json([]);
    if (u.pathname.startsWith('/storage/v1/object/list/')) return json([]);
    if (u.pathname.startsWith('/storage/v1/object/') && req.method() === 'POST') {
      const [, , , , bucket, ...rest] = u.pathname.split('/');
      const name = rest.join('/');
      execSync(`su postgres -c "psql -q -d phantom_maker -c \\"insert into storage.objects (bucket_id, name, owner) values ('${bucket}', '${name}', '${SUB}')\\""`);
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
  const sql = (q) => execSync(`su postgres -c "psql -q -t -A -d phantom_maker"`, { input: q }).toString().trim();
  const go = async (path) => { await p.goto('http://localhost:8765' + path); await p.waitForTimeout(2800); };
  const press = async (name) => { await p.getByRole('button', { name }).locator('visible=true').first().click(); await p.waitForTimeout(500); };
  const week = () => JSON.parse(sql(`select plan->'workout' from public.check_ins order by created_at desc limit 1`));
  const NOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
  await p.addLocatorHandler(p.getByText('Badge unlocked', { exact: true }), async () => { await p.getByText('Let’s go', { exact: true }).click(); });
  let asked = '';
  p.removeAllListeners('dialog');
  p.on('dialog', (d) => { asked = d.message(); d.accept(); });

  await go('/plan');
  log('My Plan invites you to make one:', await has(/^Make your first workout$/));
  await go('/gym');
  log('empty week:', await has(/What are you training today\?/), await has(/^Nothing planned yet$/));
  await full('95-gym-empty');

  // Monday, from the suggestion, then changed.
  await go('/workout?day=Mon');
  log('maker opens on Monday with a suggestion:', await has(/^Monday$/), await has(/^Suggestion$/));
  await shot('96-maker-empty');
  await press(/Start from this$/);
  const names = async () => (await p.getByLabel(/ sets$/).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').replace(/ sets$/, ''))));
  const first = await names();
  log('suggestion filled in:', first.length >= 4, first.join(', '));
  await p.getByLabel(first[0] + ' sets', { exact: true }).fill('5');
  await p.getByLabel(first[0] + ' reps', { exact: true }).fill('5');
  await press('Remove ' + first[1]);
  await press('Move ' + first[2] + ' up');
  await press(/Add an exercise$/);
  await p.getByLabel('Search exercises').fill('zercher carry'); await p.waitForTimeout(400);
  await press('Add Zercher carry');
  await p.getByLabel('Search exercises').fill('hammer'); await p.waitForTimeout(400);
  await press('Add Hammer curl');
  await press('Cardio');
  await press('Add Jump rope');
  await p.getByLabel('Workout name').fill('Monday madness');
  await full('97-maker-full');
  await press(/Save workout$/); await p.waitForTimeout(2000);
  const mon = week()[0];
  log('saved:', mon.focus === 'Monday madness', !!mon.warmup, mon.exercises.join(' | '));
  log('changes kept in order:', mon.exercises[0].startsWith(first[2] + ' · '), mon.exercises[1].startsWith(first[0] + ' · 5 × 5'), !mon.exercises.some((e) => e.startsWith(first[1] + ' ')), mon.exercises.some((e) => /^Zercher carry · \d/.test(e)), mon.exercises.at(-1) === 'Cardio: Jump rope · 20 min');
  log('other days untouched:', week().slice(1).every((d) => d.focus === 'Rest'), p.url().endsWith('/gym'));

  // Clear it again.
  await go('/workout?day=Mon');
  await press(/Make it a rest day$/); await p.waitForTimeout(1500);
  log('cleared:', /Clear Monday\?/.test(asked), week()[0].focus === 'Rest', !week()[0].warmup);
  await go('/workout?day=Funday');
  log('a day that isn’t real goes to Gym:', p.url().endsWith('/gym'));

  // Today, cardio only, while the server is still on the old rule: it asks for a photo once.
  const fs = require('fs'), dir = '../../supabase/migrations/'; // run.sh starts us in tools/local-test
  sql(fs.readFileSync(dir + '20261216000000_workouts.sql', 'utf8'));
  await press(/Make my own workout$/); await p.waitForTimeout(1000);
  await press('Cardio'); await press(/^Cardio$/);
  await press('Add Running');
  await press(/Save workout$/); await p.waitForTimeout(2000);
  log('today is saved:', week().find((d) => d.day === NOW).exercises[0] === 'Cardio: Running · 20 min', await has(/Finish workout · \+35 XP/));
  await press(/Finish workout/); await p.waitForTimeout(1500);
  log('old server: says it still needs a photo:', await has(/still needs a photo/), sql('select count(*) from public.workout_logs') === '0');
  sql(fs.readFileSync(dir + '20261227000000_workouts_pushups.sql', 'utf8'));
  await go('/gym');
  await full('98-gym-today');
  await press(/Finish workout/); await p.waitForTimeout(3000);
  log('new server: one tap, no photo:', await has(/Workout logged\. \+35 XP/), sql(`select count(*) || ' ' || coalesce(max(proof_path), 'no photo') from public.workout_logs`), sql(`select sum(amount) from public.xp_events where ref like 'workout:%'`));
  await go('/plan');
  log('My Plan says done:', await has(/Today’s workout: done ✓/));

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
