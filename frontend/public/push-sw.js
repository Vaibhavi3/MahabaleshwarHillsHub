// Web Push service worker - handles a push message arriving while this
// site isn't even open in a tab, and the click on the resulting OS
// notification. Intentionally separate from CRA's own service-worker
// story (this app doesn't register one for offline/caching) so it can't
// interfere with anything else: this file only ever listens for 'push'
// and 'notificationclick'.

self.addEventListener('push', (event) => {
  let data = { title: 'Mahabaleshwar Hills Hub', body: '', url: '/' };
  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch (err) {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.url,
      data: { url: data.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        const clientPath = new URL(client.url).pathname;
        if (clientPath === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
