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
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(2500);
  const i = p.locator('input');
  await i.nth(0).fill('Phantom'); await i.nth(1).fill('ui.tester'); await i.nth(2).fill('ui@x.test'); await i.nth(3).fill('password123');
  await i.nth(4).fill('01'); await i.nth(5).fill('10'); await i.nth(6).fill('2005');
  await p.getByText('Create account', { exact: true }).last().click(); await p.waitForTimeout(4000);
  log('coach opened:', await p.getByText(/I’m your Phantom Coach/).count() > 0);

  // Coach, mixing taps, typed answers, follow-ups and Back
  await tap('Type my own'); await shot('01-type-my-own');
  await type('Get recruited for basketball');
  await tap('12–1am'); await tap('6–7am'); await tap('3–4x a week');
  log('follow-up "what are your workouts" asked:', await p.getByText(/What are your workouts right now/).count() > 0);
  await type('bench, curls and some treadmill');
  await tap('6 months – 2 years'); await tap('At home');
  log('equipment follow-up asked:', await p.getByText(/What equipment do you have there/).count() > 0);
  await tap('Dumbbells'); await tap('Pull-up bar'); await tap('Add my own'); await type('Bench');
  await shot('02-multi-with-own'); await tap('Done');
  await tap('Build muscle');
  await type('a lot');
  log('bad weight is caught:', await p.getByText(/Type your weight as a number/).count() > 0);
  await type('165'); await type("5'10"); await tap('Not sure'); await tap('Type my own'); await type('4 days'); await tap('60 min');
  await tap('Lower back'); await tap('Done');
  await p.getByRole('button', { name: 'Change last answer' }).click(); await p.waitForTimeout(500);
  log('back re-asks injuries:', await p.getByText(/Any injuries or pain/).count() > 0);
  await tap('Shoulders'); await tap('Done');
  log('no gym question at home:', await p.getByText(/Does your gym have/).count() === 0);
  await tap('Swimming'); await tap('Done');
  await tap('Lots of fast food');
  await type('skip breakfast, takis and soda after school, pizza for dinner');
  await tap('No pork'); await tap('Done');
  await tap('Eggs');
  await tap('A mix');
  log('budget follow-up asked:', await p.getByText(/spend on food a week/).count() > 0);
  await tap('$40–80'); await tap('1–3 glasses');
  await tap('Sleep'); await tap('Screen time'); await tap('Done');
  await tap('I lose motivation');
  await type('Put 20 lbs on my bench and sleep by 11');
  const q = await p.getByText(/Check-in complete/).count();
  log('check-in finished:', q > 0);
  await shot('03-coach-done');
  await p.getByText('See my plan', { exact: true }).click(); await p.waitForTimeout(4000);

  // Track: nothing added for them
  log('no habits auto-added (empty state shown):', await p.getByText('Build your own routine').count() > 0);
  await shot('04-track-empty');
  await tap('Go to the gym');
  await p.getByText('Add habit', { exact: true }).last().click(); await p.waitForTimeout(2000);
  await p.getByText('Add habit', { exact: true }).last().click(); await p.waitForTimeout(500);
  await p.getByPlaceholder('New habit, e.g. Read 10 pages').fill('Read 10 pages');
  await p.getByText('easy · 10 XP', { exact: true }).click();
  await p.getByText('Add habit', { exact: true }).last().click(); await p.waitForTimeout(2000);
  log('habits added:', await p.getByText('Go to the gym', { exact: true }).count(), await p.getByText('Read 10 pages', { exact: true }).count());
  log('gym habit needs photo:', await p.getByText(/hard · 📸 photo|medium · 📸 photo/).count() > 0);

  // Hold to edit
  await hold(p.getByText('Read 10 pages', { exact: true }));
  log('habit editor opened:', await p.getByText('Edit habit', { exact: true }).count() > 0);
  await p.getByLabel('Habit name').fill('Read 15 pages');
  await p.getByText('hard · 35 XP', { exact: true }).last().click();
  await shot('05-edit-habit');
  await p.getByText('Save changes', { exact: true }).click(); await p.waitForTimeout(2000);
  log('habit renamed + now hard (+35):', await p.getByText('Read 15 pages', { exact: true }).count() > 0, await p.getByText('+35').count() >= 1);

  // Goals
  await p.getByText('Goals', { exact: true }).first().click(); await p.waitForTimeout(600);
  log('goals empty state:', await p.getByText('Set your own goals').count() > 0);
  await tap('Bench 135 lb');
  await p.locator('textarea').last().fill('Bench 95\nBench 115\nBench 135');
  await p.getByText('Add goal', { exact: true }).click(); await p.waitForTimeout(2000);
  await hold(p.getByText('Bench 135 lb', { exact: true }));
  log('goal editor opened:', await p.getByText('Edit goal', { exact: true }).count() > 0);
  await p.getByRole('textbox', { name: 'Milestone 2', exact: true }).fill('Bench 115 for 3 reps');
  await p.getByRole('button', { name: 'Remove milestone 1', exact: true }).click();
  await p.getByText('Add milestone', { exact: true }).click();
  await p.getByRole('textbox', { name: 'Milestone 3', exact: true }).fill('Bench 145');
  await shot('06-edit-goal');
  await p.getByText('Save changes', { exact: true }).click(); await p.waitForTimeout(2500);
  log('milestones now:', JSON.stringify(await p.locator('text=/^Bench (95|115 for 3 reps|135|145)$/').allTextContents()));
  await shot('07-goal-after-edit');

  // Delete a habit from the editor
  await p.getByText('Habits', { exact: true }).first().click(); await p.waitForTimeout(500);
  await hold(p.getByText('Read 15 pages', { exact: true }));
  await p.getByText('Delete habit', { exact: true }).click(); await p.waitForTimeout(2000);
  log('habit deleted:', (await p.getByText('Read 15 pages', { exact: true }).count()) === 0);

  // Plan
  await p.getByRole('tab', { name: 'My Plan' }).click(); await p.waitForTimeout(1200);
  await shot('08-plan-top');
  log('plan tags:', (await p.locator('body').innerText()).match(/Build muscle[^\n]*/)?.[0]);
  await p.getByRole('button', { name: 'Open Diet' }).click(); await p.waitForTimeout(1500);
  const planText = await p.locator('body').innerText();
  log('no eggs in meals:', !/scrambled eggs|hard-boiled eggs|Egg fried rice|omelette|breakfast burrito/i.test(planText));
  log('macro tiles:', /Calories/.test(planText) && /Protein/.test(planText) && /Carbs/.test(planText) && /Fat/.test(planText), 'no shopping list:', !/Shopping list/.test(planText));
  log('protein for 165 lb, muscle:', /\b165\s*g\s*Protein/i.test(planText), planText.match(/\d+\s*g\s*Protein/i)?.[0]);
  log('food list has beef + steak:', /90\/10 ground beef/.test(planText) && /Sirloin steak/.test(planText));
  await p.getByRole('tab', { name: 'Fruit' }).click(); await p.waitForTimeout(400);
  log('fruit tab: kiwi sleep trick:', (await p.getByText(/2 kiwis an hour before bed/).count()) > 0);
  for (const label of ['Food list', 'Meal ideas']) {
    await p.getByText(label, { exact: true }).locator('visible=true').first().scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await shot('09-plan-' + label.replace(/ /g, '-').toLowerCase());
  }
  log('removed diet sections gone:', !/Why these numbers|How to eat|Getting lean and vascular|Easy swaps/.test(planText), /talk to a doctor first/.test(planText));

  await p.getByRole('button', { name: 'Back', exact: true }).locator('visible=true').click(); await p.waitForTimeout(1000);
  // Profile shows answers
  await p.getByRole('tab', { name: 'You' }).click(); await p.waitForTimeout(1000);
  const prof = await p.locator('body').innerText();
  log('profile shows answers:', /Current workouts/.test(prof) && /bench, curls and some treadmill/.test(prof));

  log('badge pop-ups closed:', badgePopups.join(', ') || 'none');
  log('ERRORS:\n' + (errs.join('\n') || 'none'));
  await b.close();
})();
