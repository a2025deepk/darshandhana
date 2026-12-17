// DarshanDhana Service Worker — Enables real Android/Desktop system notifications outside the app

const DEFAULT_ICON = '/assets/aistudio/Screenshot_20261210_132047_f9f792fb.jpg';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle incoming Web Push events (if push messages arrive while app is closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'DarshanDhana',
    body: 'Naya update aaya hai! Dekhne ke liye tap karein.',
    icon: DEFAULT_ICON,
    badge: DEFAULT_ICON,
    url: '/',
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

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || DEFAULT_ICON,
      badge: payload.badge || DEFAULT_ICON,
      image: payload.image,
      tag: payload.tag || 'darshandhana-push',
      renotify: true,
      requireInteraction: true,
      vibrate: [240, 100, 240],
      data: { url: payload.url || '/' },
    })
  );
});

// Tap on system notification outside the app -> focus existing DarshanDhana window or open it
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const targetUrl = data.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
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
