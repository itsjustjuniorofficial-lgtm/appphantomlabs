const F = 'http://localhost:8000', M = 'http://localhost:4000';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const call = (body, token = 'good-user-token') => fetch(F, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json(), cors: r.headers.get('access-control-allow-origin') }));
const used = async () => { const { execSync } = await import('node:child_process'); return execSync(`su postgres -c "psql -tAq -d phantom -c 'select coalesce(sum(used),0) from coach_usage'"`).toString().trim(); };
const mode = m => fetch(M + '/__mode', { method: 'POST', body: m });
const calls = () => fetch(M + '/__calls').then(r => r.json());
const chat = [{ role: 'assistant', text: 'Yo Sam. Ask me anything.' }, { role: 'user', text: 'how do i sleep better' }];

const pre = await fetch(F, { method: 'OPTIONS' }); ok(pre.status === 200 && pre.headers.get('access-control-allow-headers')?.includes('authorization'), 'CORS preflight');
let r = await call({ messages: chat }, null); ok(r.status === 401, 'no token → 401');
r = await call({ messages: chat }, 'bad'); ok(r.status === 401, 'bad token → 401');
r = await call({ messages: 'x' }); ok(r.status === 400, 'bad body → 400');
r = await call({ messages: [{ role: 'assistant', text: 'hi' }] }); ok(r.status === 400, 'no user turn → 400');

r = await call({ messages: chat, context: 'Bedtime 22:30. Focus: Gym, Looks.' });
ok(r.status === 200 && r.cors === '*', 'reply 200 with CORS');
ok(r.body.text === 'Sleep\nLights out by 10:30.\n• Get morning sun', 'markdown stripped: ' + JSON.stringify(r.body.text));
ok(r.body.remaining === 2 && r.body.limit === 3, 'remaining 2 of 3');
let c = (await calls())[0];
ok((c.headers['x-api-key'] ?? c.headers.authorization?.replace('Bearer ', '')) === 'test-key', 'API key sent server-side');
ok((c.headers['anthropic-beta'] ?? '').includes('server-side-fallback-2026-07-01'), 'fallback beta header');
ok(c.body.model === 'claude-opus-5-5' && c.body.fallbacks === 'default' && c.body.output_config?.effort === 'low' && c.body.max_tokens === 4000, 'model/fallbacks/effort/max_tokens');
ok(c.body.system[0].cache_control?.type === 'ephemeral' && c.body.system[0].text.startsWith('You are the Phantom Coach'), 'rules block cached');
ok(!c.body.system[0].text.includes('Sam'), 'cached block has nothing personal');
ok(/first name Sam/.test(c.body.system[1].text) && /a teen: follow the under-18 rules/.test(c.body.system[1].text) && c.body.system[1].text.includes('Bedtime 22:30'), 'about block: name, teen, context');
ok(c.body.messages.length === 1 && c.body.messages[0].role === 'user', 'leading coach greeting dropped');
ok(!('thinking' in c.body) && !('temperature' in c.body), 'no thinking/temperature params');

r = await call({ messages: [{ role: 'user', text: 'i want to kill myself' }] });
ok(r.status === 200 && r.body.urgent && /988/.test(r.body.text), 'crisis → 988, instant');
r = await call({ messages: [{ role: 'user', text: 'should i stop eating to cut' }] });
ok(r.body.urgent && /988/.test(r.body.text), 'eating disorder → 988');
ok((await calls()).length === 1 && (await used()) === '1', 'safety replies cost nothing and skip the AI');

await mode('fail');
r = await call({ messages: chat }); ok(r.status === 503 && r.body.error === 'unavailable', 'AI error → 503');
ok((await used()) === '1', 'failed call refunded');
await mode('refusal');
r = await call({ messages: chat }); ok(r.status === 200 && /not something I can help/.test(r.body.text), 'refusal → friendly text');
await mode('ok');
r = await call({ messages: chat }); ok(r.body.remaining === 0, 'third message → 0 left');
r = await call({ messages: chat }); ok(r.status === 429 && r.body.error === 'limit', 'fourth → 429 limit');
ok((await used()) === '3', 'usage stays at limit');

const long = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'x'.repeat(900) + i }));
long.push({ role: 'user', text: 'y'.repeat(900) });
// limit hit, so check trimming via a fresh day: reset usage
(await import('node:child_process')).execSync(`su postgres -c "psql -q -d phantom -c 'delete from coach_usage'"`);
r = await call({ messages: long }); c = (await calls()).at(-1);
ok(c.body.messages.length <= 16 && c.body.messages[0].role === 'user' && c.body.messages.at(-1).content.length === 500, 'history trimmed to 16 turns, user text ≤500');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
