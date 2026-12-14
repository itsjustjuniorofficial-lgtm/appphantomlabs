// Stand-ins: Supabase auth + Anthropic API; /rest/v1 is proxied to the real local PostgREST.
import http from 'node:http';
export const state = { mode: 'ok', calls: [] };
const USER = { id: '55555555-5555-5555-5555-555555555555', email: 'ui@x.test', aud: 'authenticated', role: 'authenticated' };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks).toString();
  if (req.url === '/__mode') { state.mode = body; res.end('ok'); return; }
  if (req.url === '/__calls') { res.setHeader('content-type','application/json'); res.end(JSON.stringify(state.calls)); return; }
  if (req.url.startsWith('/auth/v1/user')) {
    const ok = req.headers.authorization === 'Bearer good-user-token';
    res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' });
    res.end(JSON.stringify(ok ? USER : { msg: 'bad jwt' })); return;
  }
  if (req.url.startsWith('/rest/v1/')) {
    const r = await fetch('http://localhost:3999' + req.url.slice('/rest/v1'.length), {
      method: req.method, headers: { authorization: req.headers.authorization, 'content-type': 'application/json', accept: req.headers.accept ?? 'application/json', prefer: req.headers.prefer ?? '' },
      body: ['GET','HEAD'].includes(req.method) ? undefined : body,
    });
    res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'application/json' });
    res.end(await r.text()); return;
  }
  if (req.url.startsWith('/v1/messages')) {
    state.calls.push({ headers: req.headers, body: JSON.parse(body) });
    if (state.mode === 'fail') { res.writeHead(400, {'content-type':'application/json'}); res.end(JSON.stringify({type:'error',error:{type:'invalid_request_error',message:'nope'}})); return; }
    if (state.mode === 'face' || state.mode === 'face-bad' || state.mode === 'face-junk') {
      const face = state.mode === 'face-junk' ? 'not json' : JSON.stringify({ is_face: true, note: '',
        strengths: ['Clear skin on your forehead', state.mode === 'face-bad' ? 'Solid 7/10 face' : 'Good smile'],
        work_on: [{ area: 'brows', what: 'A few stray hairs between the brows', how: 'Tweeze 2–3 after a shower' },
          ...(state.mode === 'face-bad' ? [{ area: 'hair', what: 'High potential if you fix the jaw', how: 'mewing' }] : [])],
        colors_note: 'Navy and olive would suit you.' });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'msg_2', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
        content: [{ type: 'text', text: face }], stop_reason: 'end_turn', stop_details: null, usage: { input_tokens: 10, output_tokens: 10 } }));
      return;
    }
    const refusal = state.mode === 'refusal';
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
      content: refusal ? [] : [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: '## Sleep\n**Lights out by 10:30.**\n• Get morning sun' }],
      stop_reason: refusal ? 'refusal' : 'end_turn', stop_details: null, usage: { input_tokens: 10, output_tokens: 10 } }));
    return;
  }
  res.writeHead(404); res.end('?');
}).listen(4000, () => console.log('mock on 4000'));
