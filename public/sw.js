// Shows phone reminders for the website, and opens the app when one is tapped.
// It doesn't cache anything, so people always get the newest version.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let m = {};
  try {
    m = event.data ? event.data.json() : {};
  } catch {
    // Unreadable: still show something, phones require it.
  }
  event.waitUntil(
    self.registration.showNotification(m.title || 'Phantom Labs', {
      body: m.body || 'Something’s going on in your group.',
      icon: 'icon-192.png',
      tag: m.tag || 'phantom',
      data: { path: typeof m.path === 'string' ? m.path : '' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Only pages inside this app.
  const scope = self.registration.scope;
  let url = new URL(String(event.notification.data?.path || '').replace(/^\/+/, ''), scope).href;
  if (!url.startsWith(scope)) url = scope;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const app = open.find((c) => c.url.startsWith(scope));
      if (app) {
        await app.focus();
        if (app.url !== url) await app.navigate(url).catch(() => {});
        return;
      }
      await self.clients.openWindow(url);
    })()
  );
});
