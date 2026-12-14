// DarshanDhana Service Worker — Enables real Android/Desktop system notifications & Smart Reminder alerts outside the app

const DEFAULT_ICON = '/assets/aistudio/Screenshot_20261210_132047_f9f792fb.jpg';
const scheduledTimers = new Map();

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function showSmartReminderNotif(reminder) {
  const title = reminder.title || '⚠️ Smart Reminder Warning!';
  const body = reminder.body || 'Time ho gaya! Apna zaroori kaam poora karein.';
  return self.registration.showNotification(title, {
    body,
    icon: DEFAULT_ICON,
    badge: DEFAULT_ICON,
    tag: reminder.tag || `dd-reminder-${reminder.id || Date.now()}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 120, 300, 120, 420],
    silent: false,
    actions: [
      { action: 'done', title: 'Done ✓' },
      { action: 'snooze', title: 'Snooze 5 min' },
    ],
    data: {
      url: reminder.url || '/',
      reminderId: reminder.id || '',
    },
  });
}

// Listen for messages from the app to fire or schedule Smart Reminder notifications even if user leaves the app
self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'SHOW_REMINDER_NOTIFICATION' && msg.reminder) {
    event.waitUntil(showSmartReminderNotif(msg.reminder));
    return;
  }

  if (msg.type === 'SYNC_REMINDERS' && Array.isArray(msg.reminders)) {
    // Clear previous timers
    for (const timerId of scheduledTimers.values()) {
      clearTimeout(timerId);
    }
    scheduledTimers.clear();

    const now = Date.now();
    for (const r of msg.reminders) {
      if (!r || !r.enabled || !r.notifyOutside || typeof r.triggerAtMs !== 'number') continue;
      const delay = r.triggerAtMs - now;
      // Schedule timers within the next 6 hours while SW is alive
      if (delay > 0 && delay <= 6 * 60 * 60 * 1000) {
        const timerId = setTimeout(() => {
          scheduledTimers.delete(r.id);
          void showSmartReminderNotif({
            id: r.id,
            title: `⚠️ WARNING: ${r.title}`,
            body: r.warningMessage || `Time ho gaya! ${r.title}`,
            tag: `dd-reminder-${r.id}`,
            url: '/?tab=reminders',
          });
        }, delay);
        scheduledTimers.set(r.id, timerId);
      }
    }
  }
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
  const action = event.action || 'open';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (data.reminderId) {
            client.postMessage({
              type: 'REMINDER_NOTIFICATION_ACTION',
              action,
              reminderId: data.reminderId,
            });
          }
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
