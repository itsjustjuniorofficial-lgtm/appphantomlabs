// Phone reminders: a Supabase Edge Function (Deno) that sends web push
// notifications. Deploy it with "Verify JWT" turned OFF.
//
// There are no secrets to set up. The first time it runs it makes its own
// signing keys and keeps them in a table only it can read (push_keys).
//
// POST { action }:
//   key    the public key the app needs to turn reminders on
//   test   sends one to your own devices (signed in, once a minute)
//   tick   sends what's due; called by the database's clock (cron) with its secret
//
// Who gets what, and when, is decided in SQL: push_claim() in the daily file.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@^2.120.0';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Push services want to know which website is sending.
const SITE = 'https://itsjustjuniorofficial-lgtm.github.io/appphantomlabs/';

// Same list as the check on push_subs. Checked again here, so this function can
// never be pointed at another server.
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;

type Sub = { id: number; user_id: string; endpoint: string; p256dh: string; auth: string };
type Message = { title: string; body: string; path: string; tag: string };
type Keys = { public_key: string; private_jwk: JsonWebKey; cron_secret: string };

// ─────────────────────────────── The words ────────────────────────────────

// Must match BOSSES in src/lib/path.ts.
const BOSSES = ['The Snoozer', 'Doomscroll', 'The Excuse Ogre', 'Captain Later', 'The Quitter', 'Old You'];

/** Friendly, never guilt: this goes to people 13 and up. */
function words(kind: string, d: Record<string, unknown>): Message {
  const from = `@${d.from ?? 'someone'}`;
  switch (kind) {
    case 'nudge':
      return { tag: kind, path: '/', title: `👊 ${from} nudged you`, body: 'They want to see you win today. Start with your easiest habit.' };
    case 'challenge':
      return { tag: kind, path: '/challenges', title: `⚔️ ${from} challenged you`, body: '7 days, head to head. Tap to answer.' };
    case 'friend':
      return { tag: kind, path: '/friends', title: `👋 ${from} wants to be friends`, body: 'Add them back and keep each other going.' };
    case 'boss': {
      const beaten = Math.max(0, Number(d.beaten) || 0);
      return { tag: kind, path: '/', title: `💀 ${BOSSES[beaten % BOSSES.length]} is awake`, body: 'Boss fight today! Every bit of XP is a hit. Beat it for +100 XP.' };
    }
    case 'test':
      return { tag: kind, path: '/', title: '👻 It works!', body: 'This is how your reminders will look.' };
  }
  const left = Number(d.left) || 0;
  const streak = Number(d.streak) || 0;
  if (Number(d.total) === 0) return { tag: 'daily', path: '/', title: '👻 Today’s mission is ready', body: 'It only takes a few minutes. +15 XP.' };
  if (left === 1) return { tag: 'daily', path: '/', title: 'One habit left 👀', body: 'Finish it for a perfect day and +25 bonus XP.' };
  return {
    tag: 'daily',
    path: '/',
    title: left === Number(d.total) ? 'Your ghost is ready to move 👻' : `${left} habits to go 💪`,
    body: streak > 1 ? `You’re on a ${streak}-day streak. One habit is one step on the path.` : 'One habit is one step on the path. Pick the easiest one.',
  };
}

// ──────────────────── Web push (RFC 8291, 8188 and 8292) ───────────────────

const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')), (c) => c.charCodeAt(0));
function join(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
async function hkdf(salt: Uint8Array, secret: Uint8Array, info: Uint8Array, bytes: number) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/** Locks the message so only that phone can read it, not Apple or Google. */
async function encrypt(message: Uint8Array, p256dh: string, authSecret: string) {
  const theirs = unb64(p256dh);
  const theirKey = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, pair.privateKey, 256));
  const ikm = await hkdf(unb64(authSecret), shared, join(enc.encode('WebPush: info\0'), theirs, ours), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  // 2 marks the last (only) record.
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(message, new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, box);
}

/** Proves to the push service that it's us. */
async function sign(origin: string, keys: Keys) {
  const part = (o: unknown) => b64(enc.encode(JSON.stringify(o)));
  const body = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })}`;
  const key = await crypto.subtle.importKey('jwk', keys.private_jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body)));
  return `vapid t=${body}.${b64(sig)}, k=${keys.public_key}`;
}

/** Sends to one device. Devices that are gone are removed. */
async function send(sub: Sub, message: Message, keys: Keys): Promise<boolean> {
  try {
    const url = new URL(sub.endpoint);
    if (url.protocol !== 'https:' || url.port || !PUSH_HOST.test(url.hostname)) return false;
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        Authorization: await sign(url.origin, keys),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        // Old news isn't worth a buzz: drop it if the phone is off for 4 hours.
        TTL: '14400',
        Urgency: 'normal',
      },
      body: await encrypt(enc.encode(JSON.stringify(message)), sub.p256dh, sub.auth),
      signal: AbortSignal.timeout(10_000),
    });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410) await db.from('push_subs').delete().eq('id', sub.id);
    else if (!res.ok) console.error('push refused', url.hostname, res.status);
    return res.ok;
  } catch (e) {
    console.error('push failed', (e as Error).message);
    return false;
  }
}

/** Sends to every device of these people, 20 at a time. */
async function sendAll(messages: Map<string, Message>, keys: Keys): Promise<number> {
  const people = [...messages.keys()];
  let sent = 0;
  for (let p = 0; p < people.length; p += 100) {
    const { data, error } = await db.from('push_subs').select('id, user_id, endpoint, p256dh, auth').in('user_id', people.slice(p, p + 100));
    if (error) throw error;
    const subs = (data ?? []) as Sub[];
    for (let i = 0; i < subs.length; i += 20) {
      const done = await Promise.all(subs.slice(i, i + 20).map((s) => send(s, messages.get(s.user_id)!, keys)));
      sent += done.filter(Boolean).length;
    }
  }
  return sent;
}

/** The signing keys, made on first use. */
async function loadKeys(): Promise<Keys> {
  const read = async () => {
    const { data, error } = await db.from('push_keys').select('public_key, private_jwk, cron_secret').single();
    if (error) throw error;
    return data as Keys;
  };
  const have = await read();
  if (have.public_key) return have;
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const { error } = await db
    .from('push_keys')
    .update({ public_key: b64(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), private_jwk: { kty, crv, x, y, d } })
    .eq('id', true)
    .is('public_key', null); // if two calls race, the first one's keys stay
  if (error) throw error;
  return read();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const { action } = (await req.json().catch(() => ({}))) as { action?: string };
    const keys = await loadKeys();

    if (action === 'key') return json({ key: keys.public_key });

    if (action === 'tick') {
      if (req.headers.get('x-cron-secret') !== keys.cron_secret) return json({ error: 'not-allowed' }, 401);
      const { data, error } = await db.rpc('push_claim');
      if (error) throw error;
      const due = (data ?? []) as { user_id: string; kind: string; data: Record<string, unknown> }[];
      return json({ due: due.length, sent: await sendAll(new Map(due.map((x) => [x.user_id, words(x.kind, x.data)])), keys) });
    }

    if (action === 'test') {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
      const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
      if (!auth?.user) return json({ error: 'signed-out' }, 401);
      const { error } = await db.from('push_log').insert({ user_id: auth.user.id, kind: 'test', ref: String(Math.floor(Date.now() / 60_000)) });
      if (error) return json({ error: 'wait' }, 429);
      return json({ sent: await sendAll(new Map([[auth.user.id, words('test', {})]]), keys) });
    }

    return json({ error: 'action' }, 400);
  } catch (e) {
    console.error('push', (e as Error).message);
    return json({ error: 'failed' }, 500);
  }
});
