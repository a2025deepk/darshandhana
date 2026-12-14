// Real Outside-the-App Phone & Browser System Notifications via Service Worker + Notification API

export type SystemNotifPermission = 'granted' | 'denied' | 'default' | 'unsupported';

const APP_LOGO_URL = '/assets/aistudio/Screenshot_20261210_132047_f9f792fb.jpg';
const PREF_STORAGE_KEY = 'darshandhana_sys_notif_enabled_v1';

let swRegPromise: Promise<ServiceWorkerRegistration | null> | null = null;
const recentTagTimestamps = new Map<string, number>();

export function getSystemNotificationPermission(): SystemNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as SystemNotifPermission;
}

export function isSystemNotificationPrefEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(PREF_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setSystemNotificationPrefEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(PREF_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  if (!swRegPromise) {
    swRegPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => reg)
      .catch(() => null);
  }
  return swRegPromise;
}

export async function requestSystemNotificationPermission(): Promise<{
  permission: SystemNotifPermission;
  registered: boolean;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { permission: 'unsupported', registered: false };
  }

  let permission = Notification.permission as SystemNotifPermission;
  if (permission === 'default') {
    try {
      permission = (await Notification.requestPermission()) as SystemNotifPermission;
    } catch {
      permission = Notification.permission as SystemNotifPermission;
    }
  }

  const reg = await registerNotificationServiceWorker();
  if (permission === 'granted') {
    setSystemNotificationPrefEnabled(true);
  }

  return {
    permission,
    registered: Boolean(reg),
  };
}

export interface SystemNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  image?: string;
  url?: string;
  force?: boolean;
  requireInteraction?: boolean;
  vibrate?: number[];
  reminderId?: string;
}

export async function sendSystemNotification(
  payload: SystemNotificationPayload
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  if (!payload.force && !isSystemNotificationPrefEnabled()) {
    return false;
  }

  // Prevent duplicate bursts (e.g., local action + immediate Firestore snapshot echo)
  const dedupeKey = payload.tag || `${payload.title}::${payload.body}`;
  const now = Date.now();
  const prevTs = recentTagTimestamps.get(dedupeKey) ?? 0;
  if (!payload.force && now - prevTs < 5000) {
    return false;
  }
  recentTagTimestamps.set(dedupeKey, now);
  if (recentTagTimestamps.size > 40) {
    for (const [k, ts] of recentTagTimestamps.entries()) {
      if (now - ts > 15000) recentTagTimestamps.delete(k);
    }
  }

  const safeImage =
    payload.image &&
    !payload.image.startsWith('blob:') &&
    !payload.image.startsWith('data:')
      ? payload.image
      : undefined;

  const notifOptions: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
    image?: string;
    requireInteraction?: boolean;
    actions?: Array<{ action: string; title: string }>;
  } = {
    body: payload.body,
    icon: APP_LOGO_URL,
    badge: APP_LOGO_URL,
    tag: payload.tag || 'darshandhana-alert',
    renotify: true,
    requireInteraction: Boolean(payload.requireInteraction),
    vibrate: payload.vibrate ?? [160, 80, 160],
    silent: false,
    data: { url: payload.url || '/', reminderId: payload.reminderId || '' },
  };

  if (payload.reminderId) {
    notifOptions.actions = [
      { action: 'done', title: 'Done ✓' },
      { action: 'snooze', title: 'Snooze 5 min' },
    ];
  }

  if (safeImage) {
    notifOptions.image = safeImage;
  }

  // 1. Prefer Service Worker showNotification — works in Android Chrome notification shade outside the app!
  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await registerNotificationServiceWorker()) ||
        (await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
        ]));

      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, notifOptions);
        return true;
      }
    }
  } catch {
    // Fall through to window Notification fallback
  }

  // 2. Desktop browser fallback
  try {
    const n = new Notification(payload.title, {
      body: payload.body,
      icon: APP_LOGO_URL,
      tag: payload.tag || 'darshandhana-alert',
      requireInteraction: Boolean(payload.requireInteraction),
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function syncRemindersWithServiceWorker(
  reminders: Array<{
    id: string;
    title: string;
    warningMessage: string;
    enabled: boolean;
    notifyOutside: boolean;
    triggerAtMs: number;
  }>
): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await registerNotificationServiceWorker();
    const target = reg?.active || navigator.serviceWorker.controller;
    if (target) {
      target.postMessage({
        type: 'SYNC_REMINDERS',
        reminders,
      });
    }
  } catch {
    // Ignore SW sync errors
  }
}

