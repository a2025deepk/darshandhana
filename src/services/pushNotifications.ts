// Unified Mobile-Safe Notifications for BOTH DarshanDhana & DarshanSamvad
// Combines instant In-App Mobile Banner + Gentle Audio Chime with optional OS-level Service Worker Notifications

import darshanDualAppLogo from '../assets/images/darshan_dual_app_logo_1797351566415.jpg';

export type SystemNotifPermission = 'granted' | 'denied' | 'default' | 'unsupported';

const PREF_STORAGE_KEY = 'darshandhana_sys_notif_enabled_v1';
const SAMVAD_NOTIF_MIRROR_KEY = 'darshandhana_samvad_notif_enabled_v1';
export const UNIFIED_NOTIF_CHANGE_EVENT = 'darshandhana_unified_notif_changed';
export const IN_APP_NOTIF_BANNER_EVENT = 'darshandhana_in_app_notif_banner';

let swRegPromise: Promise<ServiceWorkerRegistration | null> | null = null;
const recentTagTimestamps = new Map<string, number>();

export interface InAppBannerAlert {
  id: string;
  title: string;
  body: string;
  source?: 'darshandhana' | 'samvad';
}

export function getSystemNotificationPermission(): SystemNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return Notification.permission as SystemNotifPermission;
  } catch {
    return 'unsupported';
  }
}

export function isSystemNotificationPrefEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(PREF_STORAGE_KEY);
    if (raw === '0' || raw === 'off') return false;
    if (raw === '1' || raw === 'on') return true;
    const mirror = window.localStorage.getItem(SAMVAD_NOTIF_MIRROR_KEY);
    if (mirror === 'off' || mirror === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function setSystemNotificationPrefEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREF_STORAGE_KEY, enabled ? '1' : '0');
    window.localStorage.setItem(SAMVAD_NOTIF_MIRROR_KEY, enabled ? 'on' : 'off');
    window.dispatchEvent(
      new CustomEvent(UNIFIED_NOTIF_CHANGE_EVENT, { detail: { enabled } })
    );
  } catch {
    // Ignore storage errors
  }
}

export function playGentleNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Ignore blocked audio context
  }
}

export function dispatchInAppNotificationBanner(
  title: string,
  body: string,
  source: 'darshandhana' | 'samvad' = 'darshandhana'
): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent<InAppBannerAlert>(IN_APP_NOTIF_BANNER_EVENT, {
        detail: {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          body,
          source,
        },
      })
    );
  } catch {
    // Ignore event dispatch errors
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

  let permission = getSystemNotificationPermission();
  if (permission === 'default') {
    try {
      permission = (await Notification.requestPermission()) as SystemNotifPermission;
    } catch {
      permission = getSystemNotificationPermission();
    }
  }

  const reg = await registerNotificationServiceWorker();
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
  source?: 'darshandhana' | 'samvad';
  silentInApp?: boolean;
}

export async function sendSystemNotification(
  payload: SystemNotificationPayload
): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false;
  }
  if (!payload.force && !isSystemNotificationPrefEnabled()) {
    return false;
  }

  // Prevent duplicate bursts (e.g., local action + immediate Firestore snapshot echo)
  const dedupeKey = payload.tag || `${payload.title}::${payload.body}`;
  const now = Date.now();
  const prevTs = recentTagTimestamps.get(dedupeKey) ?? 0;
  if (!payload.force && now - prevTs < 4000) {
    return false;
  }
  recentTagTimestamps.set(dedupeKey, now);
  if (recentTagTimestamps.size > 40) {
    for (const [k, ts] of recentTagTimestamps.entries()) {
      if (now - ts > 15000) recentTagTimestamps.delete(k);
    }
  }

  // 1. Always fire reliable Mobile-Safe In-App Notification Banner + Gentle Chime!
  if (!payload.silentInApp) {
    playGentleNotificationChime();
    dispatchInAppNotificationBanner(
      payload.title,
      payload.body,
      payload.source ?? 'darshandhana'
    );
  }

  // 2. Also fire Phone / OS System Notification when browser permission is granted
  if (!('Notification' in window) || getSystemNotificationPermission() !== 'granted') {
    return true;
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
    icon: darshanDualAppLogo,
    badge: darshanDualAppLogo,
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

  try {
    const n = new Notification(payload.title, {
      body: payload.body,
      icon: darshanDualAppLogo,
      tag: payload.tag || 'darshandhana-alert',
      requireInteraction: Boolean(payload.requireInteraction),
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return true;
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
