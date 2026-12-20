// Unified Mobile-Safe Notifications for BOTH APPS:
// 1 · DarshanDhana  |  2 · DarshanSamvad
// Supports Master ON/OFF + Per-App ON/OFF toggles, In-App Rich Android-Style Banners,
// Persistent Notification History Feed, Gentle Chime & OS System Notifications

const darshanDualAppLogo = '/assets/darshandhana-logo-512.png?v=2';
import { AppSectionKey, NotificationHistoryItem, PerAppNotifPrefs } from '../types';

export type SystemNotifPermission = 'granted' | 'denied' | 'default' | 'unsupported';

const PREF_STORAGE_KEY = 'darshandhana_sys_notif_enabled_v1';
const SAMVAD_NOTIF_MIRROR_KEY = 'darshandhana_samvad_notif_enabled_v1';
const PER_APP_PREFS_STORAGE_KEY = 'darshandhana_per_app_notif_v1';
const NOTIF_HISTORY_STORAGE_KEY = 'darshandhana_notif_history_v1';

export const UNIFIED_NOTIF_CHANGE_EVENT = 'darshandhana_unified_notif_changed';
export const IN_APP_NOTIF_BANNER_EVENT = 'darshandhana_in_app_notif_banner';
export const NOTIF_HISTORY_CHANGE_EVENT = 'darshandhana_notif_history_changed';

let swRegPromise: Promise<ServiceWorkerRegistration | null> | null = null;
const recentTagTimestamps = new Map<string, number>();

export interface InAppBannerAlert {
  id: string;
  title: string;
  body: string;
  source?: AppSectionKey;
  channelLabel?: string;
  mediaPreview?: string;
  mediaKind?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
  url?: string;
  createdAtMs?: number;
  createdAtLabel?: string;
}

const DEFAULT_PER_APP_PREFS: PerAppNotifPrefs = {
  master: true,
  darshandhana: true,
  samvad: true,
};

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

export function getPerAppNotifPrefs(): PerAppNotifPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PER_APP_PREFS };
  try {
    const raw = window.localStorage.getItem(PER_APP_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PerAppNotifPrefs>;
      return {
        master: parsed.master !== false,
        darshandhana: parsed.darshandhana !== false,
        samvad: parsed.samvad !== false,
      };
    }
    const legacyMaster = isSystemNotificationPrefEnabled();
    return {
      master: legacyMaster,
      darshandhana: legacyMaster,
      samvad: legacyMaster,
    };
  } catch {
    return { ...DEFAULT_PER_APP_PREFS };
  }
}

export function setPerAppNotifPref(
  key: keyof PerAppNotifPrefs,
  enabled: boolean
): PerAppNotifPrefs {
  const current = getPerAppNotifPrefs();
  const next: PerAppNotifPrefs =
    key === 'master'
      ? {
          master: enabled,
          darshandhana: enabled ? current.darshandhana || true : current.darshandhana,
          samvad: enabled ? current.samvad || true : current.samvad,
        }
      : {
          ...current,
          [key]: enabled,
          master: enabled ? true : current.master,
        };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PER_APP_PREFS_STORAGE_KEY, JSON.stringify(next));
      window.localStorage.setItem(PREF_STORAGE_KEY, next.master ? '1' : '0');
      window.localStorage.setItem(SAMVAD_NOTIF_MIRROR_KEY, next.samvad ? 'on' : 'off');
      window.dispatchEvent(
        new CustomEvent(UNIFIED_NOTIF_CHANGE_EVENT, {
          detail: { enabled: next.master, prefs: next },
        })
      );
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function isAppNotificationEnabled(app: AppSectionKey): boolean {
  const prefs = getPerAppNotifPrefs();
  if (!prefs.master) return false;
  return prefs[app] !== false;
}

export function isSystemNotificationPrefEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const perAppRaw = window.localStorage.getItem(PER_APP_PREFS_STORAGE_KEY);
    if (perAppRaw) {
      const parsed = JSON.parse(perAppRaw) as Partial<PerAppNotifPrefs>;
      if (typeof parsed.master === 'boolean') return parsed.master;
    }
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
  setPerAppNotifPref('master', enabled);
}

// Persistent Notification Shade History
function isLegacyRemovedNotification(item: NotificationHistoryItem): boolean {
  const sourceStr = String((item as { source?: string }).source || '').toLowerCase();
  const textBlob = `${item.title || ''} ${item.body || ''} ${item.url || ''} ${item.channelLabel || ''}`.toLowerCase();
  return (
    sourceStr === 'vajrasetu' ||
    textBlob.includes('vajrasetu') ||
    textBlob.includes('vajra') ||
    textBlob.includes('bvm fantasy') ||
    textBlob.includes('bvmfantasy')
  );
}

export function getNotificationHistory(): NotificationHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(NOTIF_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as NotificationHistoryItem[];
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter((item) => item && !isLegacyRemovedNotification(item));
    if (cleaned.length !== parsed.length) {
      window.localStorage.setItem(NOTIF_HISTORY_STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

function saveNotificationHistory(items: NotificationHistoryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const capped = items.slice(0, 120);
    window.localStorage.setItem(NOTIF_HISTORY_STORAGE_KEY, JSON.stringify(capped));
    window.dispatchEvent(new CustomEvent(NOTIF_HISTORY_CHANGE_EVENT, { detail: { items: capped } }));
  } catch {
    // Ignore storage quota errors
  }
}

export function getUnreadNotificationCount(): number {
  return getNotificationHistory().filter((n) => !n.read).length;
}

export function appendNotificationToHistory(
  entry: Omit<NotificationHistoryItem, 'id' | 'createdAtMs' | 'createdAtLabel' | 'read'>
): NotificationHistoryItem {
  const now = Date.now();
  const item: NotificationHistoryItem = {
    ...entry,
    id: `nh-${now}-${Math.random().toString(36).slice(2, 6)}`,
    createdAtMs: now,
    createdAtLabel: new Date(now).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }),
    read: false,
  };
  const existing = getNotificationHistory();
  saveNotificationHistory([item, ...existing]);
  return item;
}

export function markNotificationRead(id: string): void {
  const existing = getNotificationHistory();
  const next = existing.map((item) => (item.id === id ? { ...item, read: true } : item));
  saveNotificationHistory(next);
}

export function markAllNotificationsRead(): void {
  const existing = getNotificationHistory();
  const next = existing.map((item) => ({ ...item, read: true }));
  saveNotificationHistory(next);
}

export function clearNotificationHistory(): void {
  saveNotificationHistory([]);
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
  source: AppSectionKey = 'darshandhana',
  extra?: {
    channelLabel?: string;
    mediaPreview?: string;
    mediaKind?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
    url?: string;
  }
): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    window.dispatchEvent(
      new CustomEvent<InAppBannerAlert>(IN_APP_NOTIF_BANNER_EVENT, {
        detail: {
          id: `notif-${now}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          body,
          source,
          channelLabel: extra?.channelLabel,
          mediaPreview: extra?.mediaPreview,
          mediaKind: extra?.mediaKind,
          url: extra?.url,
          createdAtMs: now,
          createdAtLabel: 'Just now',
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
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        void reg.update().catch(() => {});
        return reg;
      })
      .catch(() => null);
  }
  return swRegPromise;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeDeviceToWebPush(): Promise<{ subscribed: boolean; endpoint?: string }> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { subscribed: false };
  }
  if (getSystemNotificationPermission() !== 'granted') {
    return { subscribed: false };
  }
  try {
    const reg = await registerNotificationServiceWorker();
    if (!reg || !reg.pushManager) return { subscribed: false };

    const keyRes = await fetch('/api/push/public-key');
    if (!keyRes.ok) return { subscribed: false };
    const { publicKey } = (await keyRes.json()) as { publicKey?: string };
    if (!publicKey) return { subscribed: false };

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    const subJson = sub.toJSON();
    const saveRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: subJson }),
    });
    return { subscribed: saveRes.ok, endpoint: sub.endpoint };
  } catch {
    return { subscribed: false };
  }
}

export async function scheduleBackgroundTestNotification(delaySec = 5): Promise<boolean> {
  const title = 'DarshanDhana Push Alert';
  const body = 'App ke bahar bhi notification aa raha hai! Tap karke kholein.';
  const url = '/?tab=notifications';

  // Ensure permission + push subscription first
  const perm = await requestSystemNotificationPermission();
  if (perm.permission !== 'granted') return false;

  // 1. Try real VAPID Web Push from backend (delivers even if tab is closed!)
  let sentServerPush = false;
  try {
    const subInfo = await subscribeDeviceToWebPush();
    if (subInfo.subscribed) {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          body,
          url,
          delaySec,
          endpoint: subInfo.endpoint,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean };
        sentServerPush = Boolean(data.ok);
      }
    }
  } catch {
    // Fall back to Service Worker message scheduler below
  }

  // 2. Also schedule inside Service Worker so minimized Android Chrome drops it reliably
  if (!sentServerPush) {
    try {
      const reg = await registerNotificationServiceWorker();
      const target = reg?.active || navigator.serviceWorker.controller;
      if (target) {
        target.postMessage({
          type: 'DD_SCHEDULE_NOTIFICATION',
          title,
          body,
          url,
          delayMs: delaySec * 1000,
          tag: `dd-bg-test-${Date.now()}`,
        });
        return true;
      }
    } catch {
      // Ignore
    }
  }
  return sentServerPush;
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
  if (permission === 'granted') {
    void subscribeDeviceToWebPush();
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
  source?: AppSectionKey;
  actionType?: string;
  channelLabel?: string;
  mediaPreview?: string;
  mediaKind?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
  silentInApp?: boolean;
}

function defaultDeepLinkForApp(app: AppSectionKey): string {
  if (app === 'samvad') return '/?tab=samvad';
  return '/?tab=home';
}

export async function sendSystemNotification(
  payload: SystemNotificationPayload
): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false;
  }
  const targetApp: AppSectionKey = payload.source ?? 'darshandhana';
  if (!payload.force && !isAppNotificationEnabled(targetApp)) {
    return false;
  }

  // Prevent duplicate bursts (e.g., local action + immediate WS/Firestore echo)
  const dedupeKey = payload.tag || `${payload.title}::${payload.body}`;
  const now = Date.now();
  const prevTs = recentTagTimestamps.get(dedupeKey) ?? 0;
  if (!payload.force && now - prevTs < 3500) {
    return false;
  }
  recentTagTimestamps.set(dedupeKey, now);
  if (recentTagTimestamps.size > 40) {
    for (const [k, ts] of recentTagTimestamps.entries()) {
      if (now - ts > 15000) recentTagTimestamps.delete(k);
    }
  }

  const targetUrl = payload.url || defaultDeepLinkForApp(targetApp);
  const preview = payload.mediaPreview || payload.image;
  const safeStoredPreview =
    preview && !preview.startsWith('blob:') && !preview.startsWith('data:video/')
      ? preview.slice(0, 600)
      : undefined;

  // 0. Always store in Android-style Notification History Feed
  if (!payload.silentInApp) {
    appendNotificationToHistory({
      app: targetApp,
      actionType: payload.actionType || 'activity',
      title: payload.title,
      body: payload.body,
      channelLabel: payload.channelLabel,
      mediaPreview: safeStoredPreview,
      mediaKind: payload.mediaKind,
      url: targetUrl,
    });
  }

  // 1. Fire Mobile-Safe In-App Notification Banner + Gentle Chime
  if (!payload.silentInApp) {
    playGentleNotificationChime();
    dispatchInAppNotificationBanner(payload.title, payload.body, targetApp, {
      channelLabel: payload.channelLabel,
      mediaPreview: preview,
      mediaKind: payload.mediaKind,
      url: targetUrl,
    });
  }

  // 2. Also fire Phone / OS System Notification when browser permission is granted
  if (!('Notification' in window) || getSystemNotificationPermission() !== 'granted') {
    return true;
  }

  const iconUrl = darshanDualAppLogo;
  let safeImage: string | undefined;
  if (preview && !preview.startsWith('blob:') && !preview.startsWith('data:')) {
    if (/^https?:\/\//i.test(preview)) {
      safeImage = preview;
    } else if (preview.startsWith('/')) {
      try {
        safeImage = new URL(preview, window.location.origin).toString();
      } catch {
        safeImage = preview;
      }
    }
  }

  const notifOptions: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
    image?: string;
    requireInteraction?: boolean;
    timestamp?: number;
    actions?: Array<{ action: string; title: string }>;
  } = {
    body: payload.body,
    icon: iconUrl,
    badge: iconUrl,
    tag: payload.tag || `darshandhana-${targetApp}-alert`,
    renotify: true,
    requireInteraction: Boolean(payload.requireInteraction),
    vibrate: payload.vibrate ?? [160, 80, 160],
    timestamp: now,
    silent: false,
    actions: [
      { action: 'open', title: 'Open / खोलें' },
      { action: 'dismiss', title: 'Dismiss / हटाएं' },
    ],
    data: { url: targetUrl },
  };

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
      icon: iconUrl,
      tag: payload.tag || `darshandhana-${targetApp}-alert`,
      requireInteraction: Boolean(payload.requireInteraction),
    });
    n.onclick = () => {
      window.focus();
      try {
        window.dispatchEvent(
          new CustomEvent('darshandhana_local_notif_click', { detail: { url: targetUrl } })
        );
      } catch {
        // ignore
      }
      n.close();
    };
    return true;
  } catch {
    return true;
  }
}

export async function broadcastPushNotificationToAll(payload: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  image?: string;
  channelName?: string;
  mediaKind?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
}): Promise<boolean> {
  try {
    const res = await fetch('/api/push/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean; deliveredRealtime?: boolean };
    return Boolean(data.ok || data.deliveredRealtime);
  } catch {
    return false;
  }
}

