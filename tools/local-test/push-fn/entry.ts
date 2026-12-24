// Runs the real push function, but anything it sends to a push service goes to
// the local test instead (with the real address in a header).
const real = globalThis.fetch;
globalThis.fetch = (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === 'localhost') return real(input, init);
  const headers = new Headers(init?.headers);
  headers.set('x-real-url', url.href);
  return real('http://localhost:4001/push', { ...init, headers });
};
await import('../../../supabase/functions/push/index.ts');
