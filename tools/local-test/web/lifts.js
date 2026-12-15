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
      return json({ text: 'Posture fix:\n• Wall angels, 2 sets of 10 daily\n• Raise your screen to eye level\nWant a 5-minute routine?', remaining: 19, limit: 20 });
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
  const sql = (q) => execSync(`su postgres -c "psql -q -t -A -d phantom"`, { input: q }).toString().trim();
  const go = async (path) => {
    await p.goto('http://localhost:8765' + path); await p.waitForTimeout(2800);
    // The Gym page's sections are drop-downs: open the lift tracker.
    if (path === '/gym') { await p.getByRole('button', { name: 'Lift tracker', exact: true }).click(); await p.waitForTimeout(500); }
  };
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const btn = (name) => p.getByRole('button', { name: new RegExp('(^|\\s)' + esc(name) + '$') }).locator('visible=true').last();
  const click = async (name) => { await btn(name).click(); await p.waitForTimeout(900); };
  const say = async (text) => { await p.getByLabel('Message the coach').locator('visible=true').fill(text); await p.getByRole('button', { name: 'Send', exact: true }).click(); await p.waitForTimeout(1200); };
  const mon = () => JSON.parse(sql(`select plan->'workout'->0 from public.check_ins order by created_at desc limit 1`));
  const dayJson = (i) => JSON.parse(sql(`select plan->'workout'->${i} from public.check_ins order by created_at desc limit 1`));
  await p.addLocatorHandler(p.getByText('Badge unlocked', { exact: true }), async () => { await p.getByText('Let’s go', { exact: true }).click(); });

  // ── Lift tracker ──
  await go('/gym');
  const trackerLabels = await p.getByRole('button', { name: /: add your starting weight$/ }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  log('tracker lifts:', trackerLabels.map((l) => l.replace(': add your starting weight', '')).join(' | '));
  log('edit button:', await p.getByRole('button', { name: 'Edit your workout routine' }).count() === 1);
  log('tracker has bench + squat, no push-ups/planks:', trackerLabels.some((l) => /^Barbell bench press/.test(l)), trackerLabels.some((l) => /squat/i.test(l)), !trackerLabels.some((l) => /push-up|plank|crunch/i.test(l)));
  const week = sql(`select plan->'workout' from public.check_ins order by created_at desc limit 1`);
  log('plan has StairMaster, running (their 2 picks), swim offered as a swap + 3 saunas:', /Cardio: StairMaster/.test(week), /Cardio: easy run/.test(week), !/Cardio: swim/.test(week), /swap any cardio day for easy laps/.test(sql(`select plan::text from public.check_ins order by created_at desc limit 1`)), (week.match(/Sauna:/g) ?? []).length === 3);
  log('no cardio in the tracker:', !trackerLabels.some((l) => /cardio|sauna|stair/i.test(l)));
  const dietJson = sql(`select plan->'diet'->'macros' from public.check_ins order by created_at desc limit 1`);
  log('macros saved, weight not in plan:', /"protein": ?165/.test(dietJson), !/\b165 ?lb/.test(sql(`select plan::text from public.check_ins order by created_at desc limit 1`)));
  await full('80-gym');
  await p.getByRole('button', { name: 'Barbell bench press: add your starting weight' }).click(); await p.waitForTimeout(1500);
  log('lift page:', await has(/What are you starting at\?/));
  await p.getByLabel('Weight in pounds').fill('95'); await p.getByLabel('Reps').fill('8');
  await click('Save starting weight'); await p.waitForTimeout(800);
  log('start saved:', await has(/Starting weight saved/), sql(`select count(*) from public.lift_records`) === '1');
  await p.getByLabel('Weight in pounds').fill('105'); await p.getByLabel('Reps').fill('5'); await click('Save');
  log('new PR:', await has(/New PR! 105 lb × 5/));
  await p.getByLabel('Weight in pounds').fill('100'); await p.getByLabel('Reps').fill('10'); await click('Save');
  log('not a PR:', await has(/Keep stacking/), await has(/\+10 lb since you started/));
  await p.getByLabel('Weight in pounds').fill('abc'); await p.getByLabel('Reps').fill('5'); await click('Save');
  log('bad weight rejected:', await has(/Enter the weight in pounds/), sql(`select count(*) from public.lift_records`) === '3');
  await full('81-lift');
  await p.getByRole('button', { name: /^Delete 100 lb × 10/ }).click(); await p.waitForTimeout(1500);
  log('deleted entry:', sql(`select count(*) from public.lift_records`) === '2');
  await go('/gym');
  log('gym row shows PR + start:', await p.getByRole('button', { name: 'Barbell bench press: started at 95 lb × 8, PR 105 lb × 5' }).count() === 1, await has(/^PR 105 lb × 5$/));
  await go('/lifts?lift=Plank');
  log('lift not in routine:', await has(/Not in your routine/));

  // ── Edit routine from the Gym page ──
  await go('/gym');
  const before = mon();
  log('Mon before:', before.focus, '|', before.exercises.map((e) => e.split(' · ')[0]).join(', '));
  await p.getByRole('button', { name: 'Edit your workout routine' }).click(); await p.waitForTimeout(1500);
  log('edit chat opened:', await has(/Which day do you want to change\?/), await has(/Editing your workouts/));
  await say('sunday');
  log('rest day answer:', await has(/Sunday is a rest day/));
  await click('Mon · Upper body');
  log('day listed:', await has(/Here’s Monday, Upper body/));
  await shot('82-edit-day');
  await click('Barbell bench press');
  log('asks why:', await has(/What don’t you like about Barbell bench press\?/));
  await click('I don’t have the equipment');
  const opts = await p.getByRole('button').locator('visible=true').allInnerTexts();
  log('swap options:', opts.filter((t) => !/^(Remove it|Keep it|Send|Close)$/.test(t) && t.trim()).join(' | '));
  log('no barbell options:', !opts.some((t) => /barbell/i.test(t)));
  await shot('83-edit-swap');
  await click('Dumbbell floor press');
  log('swapped msg:', await has(/Barbell bench press → Dumbbell floor press on Monday/));
  log('db Mon first:', mon().exercises[0]);
  await say('add');
  log('asks muscle:', await has(/Pick a muscle/));
  await say('arms');
  log('arm options:', await has(/For arms, these fit your equipment/));
  await say('Hammer curls');
  log('custom added:', await has(/Added Hammer curls to Monday/), mon().exercises.some((e) => e.startsWith('Hammer curls · ')));
  await click('Undo last change');
  log('undo:', await has(/Undone/), !mon().exercises.some((e) => e.startsWith('Hammer curls')));
  await say('another day');
  await say('thursday');
  const thu = dayJson(3);
  const victim = thu.exercises[1].split(' · ')[0];
  await say(victim.split(' ').slice(-1)[0]);
  log('typed exercise matched:', await has(new RegExp(`What don’t you like about ${victim.replace(/[()]/g, '.')}`)));
  await click('Remove it');
  log('removed:', await has(/Took .* off Thursday/), dayJson(3).exercises.length === thu.exercises.length - 1);
  await say('i dunno lol');
  log('unknown → hint:', await has(/Tap an option below/));
  await click('I’m done');
  log('done msg:', await has(/Saved\. Your Gym page has the new routine/), await has(/redoing your check-in builds a fresh plan/));
  await shot('84-edit-done');
  await click('Back to my plan');
  await go('/gym');
  log('gym tracker follows routine:', await p.getByRole('button', { name: /^Dumbbell floor press: add your starting weight$/ }).count() === 1);
  log('xp untouched by edits:', sql(`select count(*) from public.xp_events where reason ilike '%check%'`));

  // ── From the coach chat ──
  await go('/coach');
  await p.getByLabel('Message the coach').fill('I want to change my work routine'); await p.getByRole('button', { name: 'Send to coach' }).click(); await p.waitForTimeout(2500);
  log('coach → edit routine:', p.url().endsWith('/edit-routine'), await has(/Which day do you want to change\?/), aiCalls.length === 0);
  await p.getByRole('button', { name: 'Close' }).locator('visible=true').click(); await p.waitForTimeout(1200);
  log('close → back in coach chat:', p.url().endsWith('/coach'), await has(/Opening your workouts/));

  // ── Free plan: still works ──
  sql(`update public.private_profiles set trial_ends_at = now() - interval '1 minute'`);
  await go('/gym');
  if (await has(/Your free trial is over/)) { await p.getByRole('button', { name: 'Close' }).locator('visible=true').click(); await p.waitForTimeout(800); }
  await go('/gym');
  log('free: tracker + edit:', await has(/^Lift tracker$/), await p.getByRole('button', { name: 'Edit your workout routine' }).count() === 1);
  await p.getByRole('button', { name: 'Edit your workout routine' }).click(); await p.waitForTimeout(1500);
  await click('Mon · Upper body'); await click('Dumbbell floor press'); await click('Keep it');
  log('free: edit chat works:', await has(/Keeping it/));

  log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
