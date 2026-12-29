// What the App Store checks: terms, privacy and help without an account, password reset and change, and nothing about AI or prices.
const { open, log, SITE, JWT } = require('./kit');
const calls = [];
const is = (x) => JSON.stringify(calls.pop()) === JSON.stringify(x);
(async () => {
  const t = await open({
    scale: 2,
    handle: (u, json, req) => {
      if (u.pathname === '/auth/v1/recover') { calls.push(['recover', u.searchParams.get('redirect_to')]); return json({}).then(() => true); }
      if (u.pathname.startsWith('/auth/v1/token') && /wrong-one/.test(req.postData() ?? '')) return json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400).then(() => true);
      if (u.pathname === '/auth/v1/user' && req.method() === 'PUT') calls.push(['new password', JSON.parse(req.postData()).password]);
      return undefined;
    },
  });
  const { p, has, go, press, btn, shot } = t;
  await go('/', 2000);
  log('sign-up says what you agree to:', await has(/By creating an account you agree to the Terms of use/));
  await shot('50-sign-up');
  for (const [name, title, words] of [['Terms of use', 'terms', /no tolerance for objectionable content/], ['Privacy policy', 'privacy', /We don’t send it to any AI company/], ['Help', 'support', /I forgot my password/]]) {
    await p.getByRole('link', { name, exact: true }).last().click(); await p.waitForTimeout(700);
    log(name + ' opens signed out:', p.url().endsWith('/legal/' + title), await has(words));
    await shot('51-' + title, true);
    await press('Back');
  }
  // Forgot password: the email link comes back with a one-time login after the #.
  await p.getByText('Log in', { exact: true }).first().click(); await p.waitForTimeout(300);
  await p.locator('input').nth(0).fill('ui@x.test');
  await p.getByText('Forgot password?', { exact: true }).click(); await p.waitForTimeout(800);
  log('reset email asked for, link goes to the website:', is(['recover', SITE + '/']));
  await p.goto('about:blank'); await go('/#error=access_denied&error_code=otp_expired&error_description=x', 2000);
  log('old link explained:', await has(/That link doesn’t work anymore/));
  await press('Back to Phantom Labs', 1500);
  log('back to sign-in:', await has(/^Create account$/));
  await p.goto('about:blank');
  await t.inGroup('quinn');

  // The reset link itself, now that there's an account
  await p.goto('about:blank');
  await go(`/#access_token=${JWT}&expires_in=3600&refresh_token=local&token_type=bearer&type=recovery`, 2200);
  log('asks for a new password, login gone from the address:', await has(/Pick a new password/), !p.url().includes('access_token'));
  await shot('52-new-password');
  await p.getByLabel('New password').fill('short');
  log('too short: can’t save:', await btn('Save password').isDisabled());
  await p.getByLabel('New password').fill('a-better-one'); await press('Save password', 1200);
  log('saved:', await has(/Password changed/), is(['new password', 'a-better-one']));
  await press('Continue', 2500);
  log('straight into the app, address clean:', await has(/^Night Owls$/), !p.url().includes('access_token'));

  // Settings → Change password
  await go('/settings');
  log('help, password, terms, delete:', await btn('Help & support').count() === 1, await btn('Change password').count() === 1, await btn('Terms of use').count() === 1, await btn('Delete account').count() === 1);
  await press('Change password', 800);
  await p.getByLabel('Current password').fill('wrong-one'); await p.getByLabel('New password').fill('another-good-one');
  await press('Save password', 900);
  log('wrong current password refused:', await has(/That’s not your current password/), calls.length === 0);
  await p.getByLabel('Current password').fill('a-better-one'); await press('Save password', 1000);
  log('changed:', await has(/^Password changed\.$/), is(['new password', 'another-good-one']));

  let words = '';
  for (const page of ['/', '/challenges', '/chat', '/profile', '/group', '/challenge/new', '/settings', '/settings/reminders']) { await go(page, 1200); words += await t.body(); }
  log('no AI, prices, plans or habits anywhere:', !/\bAI\b|coach|\$\d|premium|upgrade|habit|calorie|coming soon/i.test(words));
  // Expected: the wrong password (400).
  await t.end();
})();
