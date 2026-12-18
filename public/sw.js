// DarshanDhana 3-in-1 Royal Super App Service Worker
// Supports Android-style rich OS notifications across:
// 1 · DarshanDhana | 2 · DarshanSamvad | 3 · VajraSetu

const DEFAULT_ICON = '/assets/aistudio/Screenshot_20261210_132047_f9f792fb.jpg';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle incoming Web Push events (when app is backgrounded or closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'DarshanDhana · Super App',
    body: 'Naya activity update aaya hai! / New activity update arrived!',
    icon: DEFAULT_ICON,
    badge: DEFAULT_ICON,
    image: undefined,
    url: '/?tab=notifications',
    tag: 'darshandhana-push',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || DEFAULT_ICON,
    badge: payload.badge || DEFAULT_ICON,
    image: payload.image,
    tag: payload.tag || 'darshandhana-push',
    timestamp: Date.now(),
    renotify: true,
    requireInteraction: false,
    vibrate: [200, 90, 200],
    actions: [
      { action: 'open', title: 'Open App / खोलें' },
      { action: 'dismiss', title: 'Dismiss / हटाएं' },
    ],
    data: { url: payload.url || '/?tab=notifications' },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Tap on system notification -> navigate existing window to deep-link & focus, or open window
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') {
    return;
  }

  const data = (event.notification && event.notification.data) || {};
  const targetUrl = data.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            if ('navigate' in client && targetUrl && targetUrl !== '/') {
              try {
                await client.navigate(targetUrl);
              } catch {
                // ignore cross-origin or navigation errors
              }
            }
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
