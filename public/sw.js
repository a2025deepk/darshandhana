// DarshanDhana 3-in-1 Royal Super App Service Worker + FCM Deep Link Handler
// Supports FCM Push & OS Notifications across:
// 1 · DarshanDhana | 2 · DarshanSamvad | 3 · VajraSetu

const DEFAULT_ICON = '/assets/aistudio/Screenshot_20261210_132047_f9f792fb.jpg';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle incoming Web Push / FCM events (when app is backgrounded or closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'BVM Fantasy',
    body: 'Naya activity update aaya hai! / New activity update arrived!',
    icon: DEFAULT_ICON,
    badge: DEFAULT_ICON,
    image: undefined,
    url: '/?tab=notifications',
    channelId: '',
    postId: '',
    topic: '',
    tag: 'darshandhana-push',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      const notif = (parsed && parsed.notification) || {};
      const dataObj = (parsed && parsed.data) || {};
      const fcmLink =
        (parsed && parsed.fcmOptions && parsed.fcmOptions.link) ||
        (parsed && parsed.webpush && parsed.webpush.fcm_options && parsed.webpush.fcm_options.link) ||
        '';
      const resolvedChannelId = dataObj.channelId || parsed.channelId || '';
      const resolvedPostId = dataObj.postId || parsed.postId || '';
      const fallbackDeepUrl =
        resolvedChannelId && resolvedPostId
          ? `/?tab=vajrasetu&channelId=${encodeURIComponent(resolvedChannelId)}&postId=${encodeURIComponent(resolvedPostId)}`
          : '/?tab=notifications';

      payload = {
        ...payload,
        ...parsed,
        title: notif.title || dataObj.title || parsed.title || payload.title,
        body: notif.body || dataObj.body || parsed.body || payload.body,
        icon: notif.icon || parsed.icon || DEFAULT_ICON,
        badge: notif.badge || parsed.badge || DEFAULT_ICON,
        image: notif.image || parsed.image,
        url: fcmLink || dataObj.url || parsed.url || fallbackDeepUrl,
        channelId: resolvedChannelId,
        postId: resolvedPostId,
        topic: dataObj.topic || parsed.topic || '',
        tag:
          dataObj.postId
            ? `bvm-fantasy-${dataObj.postId}`
            : parsed.tag || payload.tag,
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
    image: payload.image,
    tag: payload.tag || 'darshandhana-push',
    timestamp: Date.now(),
    renotify: true,
    requireInteraction: false,
    vibrate: [200, 90, 200],
    actions: [
      { action: 'open', title: 'Open Broadcast / खोलें' },
      { action: 'dismiss', title: 'Dismiss / हटाएं' },
    ],
    data: {
      url: payload.url || '/?tab=notifications',
      channelId: payload.channelId || '',
      postId: payload.postId || '',
      topic: payload.topic || '',
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Tap on system notification -> navigate existing window directly to Broadcast deep-link, or open new window
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') {
    return;
  }

  const data = (event.notification && event.notification.data) || {};
  const fallbackUrl =
    data.channelId && data.postId
      ? `/?tab=vajrasetu&channelId=${encodeURIComponent(data.channelId)}&postId=${encodeURIComponent(data.postId)}`
      : '/?tab=notifications';
  const targetUrl = data.url || fallbackUrl;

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
                channelId: data.channelId || '',
                postId: data.postId || '',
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
