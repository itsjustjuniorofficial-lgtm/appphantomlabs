// Shared by the web scripts: a phone-sized page on the real web build, signed in to the local database.
// run.sh sets PHANTOM_DB and PHANTOM_API, so scripts can run side by side.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const path = require('path');
const DB = process.env.PHANTOM_DB || 'phantom';
const API = process.env.PHANTOM_API || 'http://localhost:3999';
const SITE = 'http://localhost:8765';
const out = path.join(__dirname, '..', 'out') + '/';
const SECRET = 'local-test-secret-that-is-at-least-32-chars-long';
const ME = '55555555-5555-5555-5555-555555555555';
const B = '66666666-6666-6666-6666-666666666666', C = '77777777-7777-7777-7777-777777777777', D = '88888888-8888-8888-8888-888888888888';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600;
const signed = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, role: 'authenticated', aud: 'authenticated', exp })}`;
const JWT = `${signed}.${crypto.createHmac('sha256', SECRET).update(signed).digest('base64url')}`;
const log = (...a) => console.log(...a);

const sql = (q) => execFileSync('su', ['postgres', '-c', `psql -q -t -A -v ON_ERROR_STOP=1 -d ${DB}`], { input: q, stdio: ['pipe', 'pipe', 'pipe'] }).toString().trim();
const as = (who, q) => sql(`set role authenticated; set request.jwt.claim.sub = '${who}'; ${q}`);

/** Made-up friends, all adults like the test user. */
function friends(...names) {
  [B, C, D].slice(0, names.length).forEach((id, i) =>
    sql(`insert into auth.users(id,email) values ('${id}','${names[i]}@x.test'); insert into public.profiles (id, username, display_name) values ('${id}','${names[i]}','${names[i]}'); insert into public.private_profiles (id, birthdate) values ('${id}','2000-01-01');`)
  );
}

/** `handle(u, json, req)` can answer a Supabase call itself: return undefined to leave it to the usual answers. */
async function open({ width = 390, height = 844, scale = 1, args = [], handle, push = false, username = 'og.phantom', birthdate = '2005-01-10' } = {}) {
  const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'ui@x.test', email_confirmed_at: new Date().toISOString(), user_metadata: { display_name: 'Phantom', username, birthdate }, app_metadata: {}, created_at: new Date().toISOString() };
  const session = { access_token: JWT, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'local', user };
  const b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
  if (push) {
    // Headless Chrome has no push service, so this stands in for it. The rest is real.
    await ctx.grantPermissions(['notifications'], { origin: SITE });
    await ctx.addInitScript(() => {
      let sub = null;
      const k = (n) => btoa('k'.repeat(n)).replace(/=+$/, '');
      const make = () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/test-phone', toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/test-phone', keys: { p256dh: k(65), auth: k(16) } }), unsubscribe: async () => { sub = null; localStorage.removeItem('t.sub'); return true; } });
      PushManager.prototype.subscribe = async () => { sub = make(); localStorage.setItem('t.sub', '1'); return sub; };
      PushManager.prototype.getSubscription = async () => (sub ??= localStorage.getItem('t.sub') ? make() : null);
      Notification.requestPermission = async () => 'granted';
      Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
    });
  }
  const route = async (r) => {
    const req = r.request();
    const u = new URL(req.url());
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    const mine = await handle?.(u, json, req);
    if (mine !== undefined) return;
    if (u.pathname.startsWith('/auth/v1/signup') || u.pathname.startsWith('/auth/v1/token')) return json(session);
    if (u.pathname === '/auth/v1/user') return json(user);
    if (u.pathname.startsWith('/auth/v1/logout')) return r.fulfill({ status: 204 });
    if (u.pathname.startsWith('/rest/v1/')) {
      const headers = { ...req.headers(), authorization: `Bearer ${JWT}` };
      delete headers.apikey;
      delete headers.host;
      return r.fulfill({ response: await r.fetch({ url: API + u.pathname.slice('/rest/v1'.length) + u.search, headers }) });
    }
    if (u.pathname.startsWith('/storage/v1/object/list/')) return json([]);
    if (u.pathname.startsWith('/functions/v1/')) return json({ code: 'NOT_FOUND' }, 404);
    return json({});
  };
  await ctx.route('https://accpgpaaidjbnftfgcrf.supabase.co/**', route);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/^INFO: /.test(m.text()) && !/websocket|realtime/i.test(m.text())) errs.push('console: ' + m.text()); });
  // Every "are you sure?" is answered yes, and remembered.
  const asked = [];
  p.on('dialog', (d) => { asked.push(d.message()); d.accept(); });

  const has = async (re) => (await p.getByText(re).locator('visible=true').count()) > 0;
  const go = async (to, ms = 1500) => { await p.goto(SITE + to); await p.waitForTimeout(ms); };
  const btn = (name) => p.getByRole('button', { name }).locator('visible=true');
  const press = async (name, ms = 600) => { await btn(name).last().click({ timeout: 8000 }); await p.waitForTimeout(ms); };
  const body = () => p.locator('body').innerText();
  const shot = (n, fullPage = false) => p.screenshot({ path: `${out}${n}.png`, fullPage });
  const signUp = async (first = '/') => {
    await go(first);
    if (first !== '/') await press(/^Join them$/);
    const i = p.locator('input');
    for (const [k, v] of ['Phantom', username, 'ui@x.test', 'password123', birthdate.slice(5, 7), birthdate.slice(8), birthdate.slice(0, 4)].entries()) await i.nth(k).fill(v);
    await press('Create account', 2500);
  };
  /** The test user in a group with these friends, straight from the database, then signed in. */
  const inGroup = async (...names) => {
    await signUp();
    friends(...names);
    as(ME, `select create_crew('Night Owls', '👻', false)`);
    const code = sql('select code from public.crews');
    names.forEach((_, i) => as([B, C, D][i], `select join_crew('${code}')`));
    await go('/', 2500);
    return code;
  };
  const end = async () => { log('ERRORS:', errs.length ? errs : 'none'); await b.close(); };
  return { b, ctx, p, errs, asked, has, go, btn, press, body, shot, signUp, inGroup, end, route };
}

module.exports = { open, log, sql, as, friends, out, SITE, JWT, ME, B, C, D };
