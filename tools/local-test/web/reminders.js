// Phone reminders on the website, with a pretend push service: the card, turning them on, the choices, a test, signing out.
const { open, log, sql, as, B } = require('./kit');
let live = false;
const calls = [];
(async () => {
  const t = await open({
    scale: 2,
    push: true,
    handle: (u, json, req) => {
      if (u.pathname !== '/functions/v1/rapid-task') return undefined;
      const { action } = JSON.parse(req.postData() || '{}');
      calls.push(action);
      if (!live) return json({ code: 'NOT_FOUND' }, 404).then(() => true);
      return json(action === 'key' ? { key: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM' } : { sent: 1 }).then(() => true);
    },
  });
  const { p, has, go, press, shot } = t;
  await t.inGroup('quinn');
  log('nothing going on: no card:', !(await has(/^Want a reminder\?$/)));
  as(B, `select start_challenge('steps', null, null, null, 3)`);
  await go('/', 2000); log('function not deployed: no card:', !(await has(/^Want a reminder\?$/)));
  live = true;
  await go('/', 2500); log('now the card shows:', await has(/^Want a reminder\?$/));
  await shot('40-card');
  await press('Turn on reminders', 900);
  await p.getByLabel('Reminders', { exact: true }).click(); await p.waitForTimeout(1800);
  log('on:', await has(/^On for this phone$/), sql(`select count(*) || ' ' || max(hour) from public.push_subs join public.push_prefs using (user_id)`));
  await press('8pm'); await p.getByLabel('Friend reminders').click(); await p.waitForTimeout(700);
  log('8pm, friends off:', sql(`select hour || ' ' || daily || ' ' || friends from public.push_prefs`) === '20 true false');
  await press('Send me a test', 900); log('test sent:', await has(/It should pop up/), calls.includes('test'));
  await shot('41-reminders');
  await go('/', 2000); log('card gone once on:', !(await has(/^Want a reminder\?$/)));

  // iPhone in Safari: Home Screen first.
  const ph = await t.b.newContext({ ...require('playwright').devices['iPhone 15'], storageState: await t.ctx.storageState() });
  await ph.route('https://accpgpaaidjbnftfgcrf.supabase.co/**', t.route);
  const q = await ph.newPage(); await q.goto('http://localhost:8765/settings/reminders'); await q.waitForTimeout(2500);
  log('iPhone: add to Home Screen first:', (await q.getByText(/^First, add the app to your Home Screen$/).count()) === 1);
  await ph.close();

  await go('/settings'); await press('Sign out', 3500);
  log('signed out, no device left:', await has(/^Create account$/), sql(`select count(*) from public.push_subs`));
  // Expected: a 404 from before the function was there.
  await t.end();
})();
