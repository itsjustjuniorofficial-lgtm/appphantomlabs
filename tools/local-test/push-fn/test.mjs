// Plays the phone: gets what the push function sent, unlocks it and checks the signature.
import http from 'node:http';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const FN = 'http://localhost:8000';
let bad = 0;
const ok = (name, pass, extra = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${pass ? '' : ' ' + extra}`); };
const sql = (q) => execSync('su postgres -c "psql -At -d phantom"', { input: q }).toString().trim();
const un = (s) => Buffer.from(s, 'base64url');
const hk = (salt, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, n));

function unlock(msg, ecdh, auth) {
  const salt = msg.subarray(0, 16), len = msg[20], theirs = msg.subarray(21, 21 + len), box = msg.subarray(21 + len);
  const ikm = hk(auth, ecdh.computeSecret(theirs), Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), theirs]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', hk(salt, ikm, 'Content-Encoding: aes128gcm\0', 16), hk(salt, ikm, 'Content-Encoding: nonce\0', 12));
  d.setAuthTag(box.subarray(-16));
  const out = Buffer.concat([d.update(box.subarray(0, -16)), d.final()]);
  return out.subarray(0, out.lastIndexOf(2)).toString();
}

// The example in RFC 8291, Appendix A: proves the test's own unlocking is right.
const rfc = crypto.createECDH('prime256v1'); rfc.setPrivateKey(un('q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94'));
ok('RFC 8291 example', unlock(un('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'), rfc, un('BTBZMqHH6r4Tts7J_aSIgg')) === 'When I grow up, I want to be a watermelon');

let got = []; let status = 201;
const server = http.createServer(async (req, res) => {
  const c = []; for await (const x of req) c.push(x);
  got.push({ url: req.headers['x-real-url'], h: req.headers, body: Buffer.concat(c) });
  res.writeHead(status); res.end();
}).listen(4001);

const call = async (action, headers = {}) => {
  const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ action }) });
  return { status: r.status, body: await r.json() };
};

const [k1, k2] = await Promise.all([call('key'), call('key')]);
ok('makes keys once', un(k1.body.key ?? '').length === 65 && k1.body.key === k2.body.key, JSON.stringify([k1, k2]));
ok('unknown action', (await call('dump')).status === 400);
ok('tick without the secret', (await call('tick')).status === 401);
ok('tick with a wrong secret', (await call('tick', { 'x-cron-secret': 'nope' })).status === 401);
ok('test signed out', (await call('test')).status === 401);

const phone = crypto.createECDH('prime256v1'); phone.generateKeys(); const auth = crypto.randomBytes(16);
const ME = '55555555-5555-5555-5555-555555555555';
sql(`insert into public.push_subs (user_id, endpoint, p256dh, auth) values ('${ME}', 'https://web.push.apple.com/device-1', '${phone.getPublicKey('base64url')}', '${auth.toString('base64url')}')`);
const good = { authorization: 'Bearer good-user-token' };
ok('test sent', (await call('test', good)).body.sent === 1);
const m = got[0];
const text = JSON.parse(unlock(m.body, phone, auth));
ok('phone can read it', text.title === 'It works' && text.path === '/', JSON.stringify(text));
ok('goes to Apple', m.url === 'https://web.push.apple.com/device-1');
const [, t, k] = m.h.authorization.match(/^vapid t=(.+), k=(.+)$/);
const [h, p, s] = t.split('.');
const raw = un(k1.body.key);
const pub = crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } });
const claims = JSON.parse(un(p));
ok('signature checks out', k === k1.body.key && crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: pub, dsaEncoding: 'ieee-p1363' }, un(s)));
ok('claims', claims.aud === 'https://web.push.apple.com' && claims.sub.startsWith('https://') && claims.exp - Date.now() / 1000 < 86400, JSON.stringify(claims));
ok('headers', m.h['content-encoding'] === 'aes128gcm' && m.h.ttl === '14400');
ok('test again right away', (await call('test', good)).status === 429);

const secret = sql('select cron_secret from public.push_keys');
const tick = () => call('tick', { 'x-cron-secret': secret });
sql(`insert into public.push_prefs (user_id, tz) select '${ME}', 'Etc/GMT' || case when o > 0 then '-' || o when o < 0 then '+' || -o else '' end from generate_series(-12, 14) o where mod((extract(hour from now() at time zone 'utc')::integer + o + 24), 24) = 18 limit 1;
insert into public.crews (id, name, code, is_open, teen, leader) values ('70000000-0000-0000-0000-000000000001', 'Night Owls', 'K7XR2P', false, false, '${ME}');
insert into public.crew_members (crew_id, user_id) values ('70000000-0000-0000-0000-000000000001', '${ME}');
insert into public.group_challenges (crew_id, created_by, preset, title, unit, target, xp, days, ends_at) values ('70000000-0000-0000-0000-000000000001', '${ME}', 'pullups', '100 pull-ups', 'reps', 100, 100, 3, now() + interval '50 hours');`);
got = [];
let r = await tick();
ok('evening reminder', r.body.due === 1 && r.body.sent === 1, JSON.stringify(r));
const said = got[0] ? JSON.parse(unlock(got[0].body, phone, auth)) : {};
ok('its words', said.title === '100 to go' && /^100 pull-ups\. .*left\.$|^100 pull-ups\. 2 days left\.$/.test(said.body) && said.path.startsWith('/challenge/'), JSON.stringify(said));
r = await tick(); ok('only once', r.body.due === 0);
status = 410; sql('delete from public.push_log');
r = await tick();
ok('a phone that’s gone is removed', r.body.sent === 0 && sql('select count(*) from public.push_subs') === '0', JSON.stringify(r));
// Even if a bad address got past the database, the function refuses it.
status = 201; got = []; sql('delete from public.push_log; alter table public.push_subs drop constraint push_subs_endpoint_check');
sql(`insert into public.push_subs (user_id, endpoint, p256dh, auth) values ('${ME}', 'https://evil.example/x', '${phone.getPublicKey('base64url')}', '${auth.toString('base64url')}')`);
ok('refuses other servers', (await tick()).body.sent === 0 && got.length === 0);
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
server.close();
process.exit(bad ? 1 : 0);
