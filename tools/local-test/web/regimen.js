// Regimen, the preview at /regimen (docs/REGIMEN.md): joining, the Routine, Lock In, Debrief, cards, Alibis, settings, day and night.
// It keeps everything on the device, so it needs no database. Four people run side by side.
const { chromium } = require('playwright');
const out = require('path').join(__dirname, '..', 'out') + '/';
const SITE = 'http://localhost:8765';
const DAY = '2026-12-29T07:02:00-05:00', NIGHT = '2026-12-29T22:41:00-05:00';
const log = (...a) => console.log(...a);
const errs = [];

(async () => {
  const b = await chromium.launch();
  const person = async (clock, opt = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, timezoneId: 'America/New_York', reducedMotion: 'reduce', ...opt });
    const sent = [];
    await ctx.route((u) => u.host !== 'localhost:8765', (r) => { sent.push(r.request().url()); return r.abort(); });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_FAILED/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
    p.on('dialog', (d) => d.accept());
    await p.clock.install({ time: new Date(clock) });
    const btn = (n, exact = true) => p.getByRole('button', { name: n, exact });
    const has = async (t) => (await p.getByText(t).filter({ visible: true }).count()) > 0;
    const wait = async (ms = 700) => { await p.clock.runFor(ms); await p.waitForTimeout(80); };
    const open = async (path = '') => { await p.goto(SITE + '/regimen' + path); for (let i = 0; i < 60 && (await p.locator('body').innerText()).trim().length < 20; i++) await wait(100); await p.waitForTimeout(300); await wait(); };
    const press = async (n) => { await btn(n).click(); await wait(); };
    const pick = async (n, role = 'radio') => { await p.getByRole(role, { name: n, exact: true }).click(); await wait(200); };
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('regimen.preview.v1')));
    const shot = (n) => p.screenshot({ path: `${out}rg-${n}.png` });
    return { ctx, p, sent, btn, has, wait, open, press, pick, saved, shot };
  };

  const joining = async () => {
    const { p, sent, btn, has, wait, open, press, pick, saved, shot } = await person(DAY);
    const files = [];
    p.on('request', (r) => files.push(r.url()));
    await p.goto(SITE + '/'); await p.waitForTimeout(900); await wait(1500);
    log('the live app still opens on sign-in, with no Regimen art or link:', /sign-in/.test(p.url()), !files.some((f) => /Caslon|Shoulders|card-/.test(f)), !(await has(/regimen/i)));
    await open();
    log('no account needed:', await has('A private club for people who do what'));
    await press('Join');
    log('Next waits for three:', await btn('Next').isDisabled());
    for (const h of ['Make the bed', 'Twenty push-ups', 'Read ten pages', 'Wash your face']) await p.getByRole('checkbox', { name: h }).click({ force: true, timeout: 1500 }).catch(() => {});
    log('three and no more:', (await p.getByRole('checkbox', { checked: true }).count()) === 3);
    await press('Next'); await p.getByLabel('Name on the card').fill('Phantom'); await pick('Musician'); await press('Print it');
    log('the card is presented:', await has('Plain.'), await has('Musician')); await shot('1-presented');
    await press('Take it');
    log('home says one thing, the Routine:', await has('Three items, under a minute.'), (await p.getByRole('button', { name: 'Begin' }).count()) === 1);
    await open(); log('still a member after a reload:', await has('Three items, under a minute.'));
    // Keyboard only: tab to Begin and press Enter, then sign with the arrow key.
    for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); if ((await p.evaluate(() => document.activeElement?.textContent)) === 'Begin') break; }
    await p.keyboard.press('Enter'); await wait(1200);
    log('the keyboard opens the Routine:', /routine$/.test(p.url()), await has('One of three'));
    await p.keyboard.press('ArrowRight'); await wait(1500); log('arrow key finishes one:', await has('Two of three'));
    await press('Not today'); await wait(1500); await press('Done'); await wait(1500);
    log('the verdict counts honestly:', await has('Two of three.'), await has('Twenty push-ups'));
    await press('Good'); log('then Lock In:', await has('Lock In'), await btn('Choose a length').isVisible());
    const s = await saved(); log('60 points shared by three habits:', Object.values(s.days)[0].marks.pushups === 'skipped', Object.values(s.days)[0].marks.bed === 'done');
    await open('/settings'); await p.getByLabel('Add your own habit').fill('Practice scales'); await wait(200); await press('Add it');
    log('own habit added:', (await saved()).habits.some((h) => h.text === 'Practice scales'));
    await p.getByLabel('Add your own habit').fill('i want to kill myself'); await wait(300);
    log('help shows, and it can’t be saved as a habit:', await has(/988/), (await btn('Add it').count()) === 0);
    await press('Start over'); await wait(800);
    log('start over clears it:', await has('A private club for people who do what'), (await saved()) === null);
    log('nothing left this phone:', !sent.some((u) => !/supabase\.co\/auth/.test(u)), sent.length);
  };

  const evening = async () => {
    const { p, sent, btn, has, wait, open, press, pick, saved, shot } = await person(NIGHT);
    await open(); await press('Look around as a sample member'); await wait(500);
    log('night: one thing, the Debrief:', await has('One honest line. Three targets for'));
    await press('Begin'); log('review shows last night’s targets:', await has('Last night you said you would'), await has('Finish the history essay'));
    await pick('Finish the history essay', 'checkbox'); await pick('Make the bed', 'checkbox');
    let d = (await saved()).days['2026-12-29']; log('ticking in review counts:', d.targets[0].hit, d.marks.bed === 'done');
    await press('Next'); log('an empty line isn’t a line:', await btn('Next').isDisabled());
    await p.getByLabel('One honest line about today').fill('i want to die'); await wait(300); await shot('2-help');
    log('988 shows for the person typing:', await has(/988/));
    await p.getByLabel('One honest line about today').fill('Phone won between four and five.'); await wait(300); log('and goes away:', !(await has(/988/)));
    await press('Next'); log('needs one target:', await btn('File it').isDisabled());
    await p.getByLabel('Target 1').fill('Finish chapter two'); await p.getByLabel('Target 3').fill('Bed by eleven'); await wait(200); await press('File it');
    log('filed:', await has('Filed.'), await has(/Discipline Score \d+/)); await press('Good night');
    log('then good night:', await has('Tomorrow starts with: Finish chapter two.'));
    await open('/settings'); await pick('Next morning'); await open(); log('the next morning starts with the Routine:', await has('Five items, under a minute.'));
    await open('/settings'); await pick('14:10'); await open('/lock-in');
    log('tomorrow’s targets are waiting:', await has('Finish chapter two'), await has('Bed by eleven'));
    log('the words stay on this phone:', !sent.some((u) => /Phone|chapter|die/.test(u)), sent.every((u) => /supabase\.co\/auth/.test(u)));
    // A gentle ending when the line sounded like trouble.
    await open('/settings'); await pick('22:41'); await open('/debrief'); await press('Next'); await p.getByLabel('One honest line about today').fill('i want to kill myself'); await wait(200); await press('Next'); await p.getByLabel('Target 1').fill('Rest'); await wait(200); await press('File it');
    log('no jokes when it matters:', await has('Look after yourself tonight.'), await has(/988/), !(await has(/Put the phone down/)));
  };

  const focus = async () => {
    const { p, has, wait, open, press, pick, saved, shot } = await person(DAY);
    await open(); await press('Look around as a sample member'); await open('/lock-in');
    await pick('Custom length'); await press('Less'); await press('Less'); await press('Lock in');
    await wait(4 * 60000); log('15 minutes chosen, 11 left:', await has(/^1[01]:\d\d$/));
    await open('/lock-in'); log('it survives a reload:', await has(/^1[01]:\d\d$/)); await open(); log('home says it’s running:', await has('You are in the middle of something.'));
    await open('/lock-in'); await press('Leave early'); log('it asks first:', await has(/goes on the record: 4 of 15 minutes/)); await press('Stay'); log('staying keeps it going:', !!(await saved()).timer);
    await press('Leave early'); await press('Leave early'); log('leaving is logged:', await has('Logged.'), (await saved()).days['2026-12-29'].focus[0].early === true); await shot('3-left');
    await press('Good'); await open('/lock-in'); await press('Lock in'); await wait(26 * 60000);
    const f = (await saved()).days['2026-12-29'].focus; log('a full one is full:', f[1].done === 25, f[1].early === false, (await saved()).timer === null);
    await open('/card'); log('both are in the ledger:', await has(/29 min, left early/));
    log('a missed day can use an Alibi:', await has(/Use an Alibi \(2 left\)/));
    const before = (await saved()).days; const missed = Object.keys(before).filter((k) => !before[k].rest && !before[k].focus.length && !before[k].line).pop();
    await p.getByRole('button', { name: /Use an Alibi/ }).first().click(); await wait(400);
    log('the Alibi is spent:', Object.values((await saved()).days).filter((x) => x.alibi).length === 1, !!missed, await has('Alibi'));
  };

  const cards = async () => {
    const { p, has, wait, open, pick, shot, saved } = await person(DAY);
    await open(); await p.getByRole('button', { name: 'Look around as a sample member' }).click(); await wait();
    await open('/settings');
    for (const [name, want] of [['Always night', 'rgb(8, 9, 11)'], ['Always day', 'rgb(242, 238, 228)']]) { await pick(name); await open(); log(`${name.toLowerCase()} holds at 7:02:`, (await p.evaluate(() => { const h = [...document.querySelectorAll('[role=heading]')].find((x) => x.offsetParent); return getComputedStyle(h).color; })) === (name === 'Always night' ? 'rgb(232, 234, 237)' : 'rgb(22, 22, 22)'), !!want); await open('/settings'); }
    for (const x of ['Standard', 'Bone', 'Eggshell', 'Embossed', 'Black', 'Obsidian']) await pick(x);
    await open('/card'); log('tried on Obsidian:', await has('There is nothing above this. Keep it.')); await p.getByRole('button', { name: /card\. Phantom/ }).click(); await wait(1500); log('the card turns over:', await has('Longest run')); await shot('4-back');
    await open('/stocks'); log('six papers:', (await p.getByText(/^(Standard|Bone|Eggshell|Embossed|Black|Obsidian)$/).count()) >= 6);
    await open('/compare'); log('compare says they’re made up:', await has('Sample people'), await has('Margot Vale'));
    // Nothing runs off the side, on the smallest phone up to a laptop, day and night.
    let fits = true;
    for (const mode of ['day', 'night']) for (const [w, h] of [[320, 568], [1280, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate((m) => { const s = JSON.parse(localStorage.getItem('regimen.preview.v1')); localStorage.setItem('regimen.preview.v1', JSON.stringify({ ...s, mode: m })); }, mode);
      for (const path of ['', '/routine', '/lock-in', '/debrief', '/card', '/stocks', '/compare', '/settings']) {
        await open(path);
        const over = await p.evaluate(() => { const col = Math.min(innerWidth, 440), l = (innerWidth - col) / 2; return [...document.querySelectorAll('[role=heading],[role=button],[role=radio],input,textarea')].filter((e) => e.offsetParent && !e.closest('[aria-hidden=true]')).filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return q.width && (q.right > l + col + 1 || q.left < l - 1); }).map((e) => e.textContent.slice(0, 40)); });
        if (over.length) { fits = false; log('  too wide', mode, w, path, JSON.stringify(over)); }
      }
    }
    log('everything fits at 320 and 1280 wide:', fits, !!(await saved()));
  };

  const t0 = Date.now();
  await Promise.all(Object.entries({ joining, evening, focus, cards }).map(([k, f]) => f().catch((e) => { errs.push(`${k}: ${e.message.split('\n').slice(0, 3).join(' ')}`); log(`${k} finished: false`); })));
  log(`(${Math.round((Date.now() - t0) / 1000)} seconds)`);
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})();
