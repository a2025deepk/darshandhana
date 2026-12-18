// Firebase Cloud Messaging (FCM) Client Helper for DarshanDhana, Samvad & VajraSetu
// Single unified topic: "bvm_fantasy_all"

import { getMessaging, getToken, isSupported, Messaging, onMessage } from 'firebase/messaging';
import { app, auth } from '../firebase';
import { AppSectionKey } from '../types';
import {
  isAppNotificationEnabled,
  isSystemNotificationPrefEnabled,
  registerNotificationServiceWorker,
  sendSystemNotification,
} from './pushNotifications';

export const FCM_TOPIC_BVM_FANTASY = 'bvm_fantasy_all';
const FCM_CLIENT_ID_KEY = 'darshandhana_fcm_client_id_v1';

let messagingInstance: Messaging | null = null;
let foregroundListenerAttached = false;

export function getOrCreateFcmClientId(): string {
  if (typeof window === 'undefined') return 'server-client';
  try {
    const existing = window.localStorage.getItem(FCM_CLIENT_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `ddcli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(FCM_CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `ddcli_${Math.random().toString(36).slice(2, 10)}`;
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  try {
    const token = await auth?.currentUser?.getIdToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // optional
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem('darshandhana_completed_auth_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { uid?: string };
        if (parsed?.uid) headers['X-App-Account-Uid'] = parsed.uid;
      }
    } catch {
      // ignore
    }
  }
  return headers;
}

async function ensureMessaging(): Promise<Messaging | null> {
  if (typeof window === 'undefined') return null;
  if (messagingInstance) return messagingInstance;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    messagingInstance = getMessaging(app);
    return messagingInstance;
  } catch {
    return null;
  }
}

export function attachFcmForegroundListener(): void {
  if (foregroundListenerAttached || typeof window === 'undefined') return;
  foregroundListenerAttached = true;

  void ensureMessaging().then((messaging) => {
    if (!messaging) return;
    onMessage(messaging, (payload) => {
      // Rule 4: If user turned notifications OFF, do not show
      if (!isSystemNotificationPrefEnabled() || !isAppNotificationEnabled('vajrasetu')) {
        return;
      }
      const title =
        payload.notification?.title || payload.data?.title || 'BVM Fantasy';
      const body =
        payload.notification?.body ||
        payload.data?.body ||
        'New broadcast published in BVM Fantasy!';
      const channelId = payload.data?.channelId || '';
      const postId = payload.data?.postId || '';
      const targetUrl =
        payload.fcmOptions?.link ||
        payload.data?.url ||
        (channelId && postId
          ? `/?tab=vajrasetu&channelId=${encodeURIComponent(channelId)}&postId=${encodeURIComponent(postId)}`
          : '/?tab=vajrasetu');

      void sendSystemNotification({
        title,
        body,
        tag: postId ? `fcm-bvm-${postId}` : `fcm-bvm-${Date.now()}`,
        source: 'vajrasetu',
        actionType: 'broadcast',
        channelLabel: payload.data?.channelHandle || '@bvmfantasy',
        url: targetUrl,
      });
    });
  });
}

export async function syncFcmSubscription(params: {
  enabled: boolean;
  activeApp: AppSectionKey;
}): Promise<{ ok: boolean; topic: string; syncedToFcm?: boolean }> {
  const clientId = getOrCreateFcmClientId();
  let fcmToken: string | undefined;

  if (
    params.enabled &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    const vapidKey = String(import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim();
    if (vapidKey) {
      try {
        const messaging = await ensureMessaging();
        const swReg = await registerNotificationServiceWorker();
        if (messaging && swReg) {
          fcmToken = await getToken(messaging, {
            vapidKey,
            serviceWorkerRegistration: swReg,
          });
        }
      } catch {
        // Fallback smoothly to realtime WebSocket topic sync
      }
    }
  }

  attachFcmForegroundListener();

  try {
    const headers = await getAuthHeaders();
    const payload = JSON.stringify({
      clientId,
      fcmToken,
      topic: FCM_TOPIC_BVM_FANTASY,
      enabled: params.enabled,
      activeApp: params.activeApp,
    });
    let res = await fetch('/api/fcm/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: payload,
    });
    if (res.status === 404) {
      res = await fetch('/api/fcm', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          action: 'register',
          clientId,
          fcmToken,
          topic: FCM_TOPIC_BVM_FANTASY,
          enabled: params.enabled,
          activeApp: params.activeApp,
        }),
      });
    }
    if (!res.ok) return { ok: false, topic: FCM_TOPIC_BVM_FANTASY };
    const data = (await res.json()) as {
      ok?: boolean;
      topic?: string;
      syncedToFcm?: boolean;
    };
    return {
      ok: Boolean(data.ok),
      topic: data.topic || FCM_TOPIC_BVM_FANTASY,
      syncedToFcm: data.syncedToFcm,
    };
  } catch {
    return { ok: false, topic: FCM_TOPIC_BVM_FANTASY };
  }
}

export async function triggerBvmFantasyTestPush(params?: {
  channelId?: string;
  body?: string;
}): Promise<{
  ok: boolean;
  push?: {
    topic: string;
    title: string;
    body: string;
    url: string;
    channelId: string;
    postId: string;
    transport?: string;
  };
  error?: string;
}> {
  try {
    const headers = await getAuthHeaders();
    const bodyPayload = JSON.stringify({
      clientId: getOrCreateFcmClientId(),
      channelId: params?.channelId,
      body: params?.body,
    });
    let res = await fetch('/api/fcm/test', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: bodyPayload,
    });
    if (res.status === 404) {
      res = await fetch('/api/fcm', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          action: 'test',
          clientId: getOrCreateFcmClientId(),
          channelId: params?.channelId,
          body: params?.body,
        }),
      });
    }
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    return (await res.json()) as {
      ok: boolean;
      push?: {
        topic: string;
        title: string;
        body: string;
        url: string;
        channelId: string;
        postId: string;
        transport?: string;
      };
    };
  } catch {
    return { ok: false, error: 'Network error' };
  }
}
