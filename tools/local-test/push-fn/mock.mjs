// Stands in for Supabase: signing in, with /rest/v1 passed on to the real local PostgREST.
import http from 'node:http';
const USER = { id: '55555555-5555-5555-5555-555555555555', email: 'ui@x.test', aud: 'authenticated', role: 'authenticated' };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  if (req.url.startsWith('/auth/v1/user')) {
    const ok = req.headers.authorization === 'Bearer good-user-token';
    res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(ok ? USER : { msg: 'bad jwt' }));
  }
  if (req.url.startsWith('/rest/v1/')) {
    const r = await fetch('http://localhost:3999' + req.url.slice('/rest/v1'.length), {
      method: req.method, headers: { authorization: req.headers.authorization, 'content-type': 'application/json', accept: req.headers.accept ?? 'application/json', prefer: req.headers.prefer ?? '' },
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks).toString(),
    });
    res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'application/json' });
    return res.end(await r.text());
  }
  res.writeHead(404); res.end('?');
}).listen(4000, () => console.log('mock on 4000'));
