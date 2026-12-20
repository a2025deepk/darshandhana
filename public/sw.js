// DarshanDhana 2-in-1 Royal Super App Service Worker
// Supports OS Notifications across:
// 1 · DarshanDhana | 2 · DarshanSamvad

const DEFAULT_ICON = '/assets/darshandhana-logo-512.png?v=2';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        if ('caches' in self) {
          const keys = await self.caches.keys();
          await Promise.all(keys.map((key) => self.caches.delete(key)));
        }
      } catch {
        // ignore cache cleanup errors
      }
      await self.clients.claim();
    })()
  );
});

function resolveNotifAssetUrl(raw) {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) {
    try {
      return new URL(trimmed, self.location.origin).toString();
    } catch {
      return trimmed;
    }
  }
  return undefined;
}

// Handle incoming Web Push events (when app is backgrounded or closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'DarshanDhana',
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
      const notif = (parsed && parsed.notification) || {};
      const dataObj = (parsed && parsed.data) || {};

      payload = {
        ...payload,
        ...parsed,
        title: notif.title || dataObj.title || parsed.title || payload.title,
        body: notif.body || dataObj.body || parsed.body || payload.body,
        icon: resolveNotifAssetUrl(notif.icon || parsed.icon) || DEFAULT_ICON,
        badge: resolveNotifAssetUrl(notif.badge || parsed.badge) || DEFAULT_ICON,
        image: resolveNotifAssetUrl(notif.image || dataObj.image || parsed.image),
        url: dataObj.url || parsed.url || '/?tab=notifications',
        tag: parsed.tag || payload.tag,
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || DEFAULT_ICON,
    badge: payload.badge || DEFAULT_ICON,
    ...(payload.image ? { image: payload.image } : {}),
    tag: payload.tag || `darshandhana-push-${Date.now()}`,
    timestamp: Date.now(),
    renotify: true,
    requireInteraction: false,
    vibrate: [200, 90, 200],
    actions: [
      { action: 'open', title: 'Open / खोलें' },
      { action: 'dismiss', title: 'Dismiss / हटाएं' },
    ],
    data: {
      url: payload.url || '/?tab=notifications',
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Tap on system notification -> navigate existing window or open new window
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') {
    return;
  }

  const data = (event.notification && event.notification.data) || {};
  const targetUrl = data.url || '/?tab=notifications';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            try {
              client.postMessage({
                type: 'DD_NOTIFICATION_DEEP_LINK',
                url: targetUrl,
              });
            } catch {
              // fallback to navigate below
            }
            if ('navigate' in client && targetUrl && targetUrl !== '/' && !client.focused) {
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

// Allow app page to schedule a background OS notification inside the Service Worker
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'DD_SCHEDULE_NOTIFICATION') return;
  const delayMs = Math.max(0, Math.min(15000, Number(data.delayMs || 0)));
  const title = data.title || 'DarshanDhana';
  const image = resolveNotifAssetUrl(data.image);
  const options = {
    body: data.body || 'New alert from DarshanDhana!',
    icon: resolveNotifAssetUrl(data.icon) || DEFAULT_ICON,
    badge: resolveNotifAssetUrl(data.badge) || DEFAULT_ICON,
    ...(image ? { image } : {}),
    tag: data.tag || `dd-sw-${Date.now()}`,
    renotify: true,
    requireInteraction: false,
    vibrate: [220, 100, 220],
    timestamp: Date.now() + delayMs,
    actions: [
      { action: 'open', title: 'Open / खोलें' },
      { action: 'dismiss', title: 'Dismiss / हटाएं' },
    ],
    data: { url: data.url || '/?tab=notifications' },
  };
  event.waitUntil(
    new Promise((resolve) => {
      setTimeout(() => {
        self.registration.showNotification(title, options).then(resolve).catch(resolve);
      }, delayMs);
    })
  );
});

