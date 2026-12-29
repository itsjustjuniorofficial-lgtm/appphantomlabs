// Counting push-ups for a challenge: the camera with a real face finder and a pretend camera, then nose taps.
const { open, log, sql, as, out, B } = require('./kit');
const { execFileSync } = require('child_process');
(async () => {
  // A pretend camera, made by web/face-video.py: 5 push-ups, on repeat.
  if (!require('fs').existsSync(out + 'face.y4m')) execFileSync('python3', [`${__dirname}/face-video.py`]);
  const t = await open({ scale: 2, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${out}face.y4m`] });
  const { p, has, go, press, btn, shot } = t;
  const sent = [];
  p.on('request', (r) => { const u = new URL(r.url()); if (!/^(localhost|accpgpaaidjbnftfgcrf)/.test(u.hostname) && !/^(data|blob):/.test(u.protocol)) sent.push(u.hostname); });
  await t.inGroup('quinn');
  as(B, `select start_challenge('pushups100', null, null, null, 1); select start_challenge('squats', null, null, null, 3);`);
  const id = sql(`select id from public.group_challenges where preset='pushups100'`), other = sql(`select id from public.group_challenges where preset='squats'`);
  await go('/challenge/' + other, 1800); log('squats: no counter:', await btn('Count them for me').count() === 0);
  await go('/challenge/' + id, 1800); await press('Count them for me', 900);
  log('says what the camera does:', await has(/Nothing is recorded, saved or sent anywhere/));
  await shot('60-count');
  await press('Start');
  await p.waitForTimeout(4500);
  log('camera is on:', await p.locator('video').evaluate((v) => v.videoWidth) === 640);
  const seen = async () => Number((await p.getByLabel(/^\d+ push-ups$/).getAttribute('aria-label').catch(() => '0')).split(' ')[0]);
  let k = 0;
  while ((await seen()) < 6 && k++ < 40) await p.waitForTimeout(700);
  await shot('61-counting');
  await btn(/^Done\. Add my \d+$/).click(); await p.waitForTimeout(2000);
  const saved = sql(`select amount::int || ' ' || camera from public.group_logs`);
  log('6 or more real reps, saved as counted by the camera:', Number(saved.split(' ')[0]) >= 6, saved);
  log('back on the challenge, camera off:', p.url().endsWith(id), await p.locator('video').count() === 0, await has(/counted by camera/));
  log('nothing went to another company:', sent.length === 0, [...new Set(sent)].join(', '));

  await press('Count them for me', 900); await press('Start', 800); await press(/Count nose taps instead$/);
  const nose = p.getByRole('button', { name: 'Touch with your nose' });
  for (let i = 0; i < 3; i++) await nose.click();
  log('fast taps count once:', (await seen()) === 1, await has(/Slower\. Full reps\./));
  for (let i = 0; i < 2; i++) { await p.waitForTimeout(950); await nose.click(); }
  await shot('62-taps');
  await press('Done. Add my 3', 1500); log('taps saved, not marked as camera:', sql(`select camera from public.group_logs where amount = 3`) === 'f');
  await t.end();
})();
