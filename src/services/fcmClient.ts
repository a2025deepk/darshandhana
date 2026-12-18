// Firebase Cloud Messaging (FCM) Client Helper for DarshanDhana, Samvad & VajraSetu
// Single unified topic: "bvm_fantasy_all"

import { getMessaging, getToken, isSupported, Messaging, onMessage } from 'firebase/messaging';
import { app, auth, FIREBASE_VAPID_KEY } from '../firebase';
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

export function getMissingClientFirebaseKeys(): string[] {
  const missing: string[] = [];
  if (!String(import.meta.env.VITE_FIREBASE_VAPID_KEY || FIREBASE_VAPID_KEY || '').trim()) {
    missing.push('VITE_FIREBASE_VAPID_KEY');
  }
  return missing;
}

let loggedMissingVapidOnce = false;
function logMissingClientVapidKeyIfAbsent(): string[] {
  const missing = getMissingClientFirebaseKeys();
  if (missing.length > 0 && !loggedMissingVapidOnce) {
    loggedMissingVapidOnce = true;
    console.error(
      `[FCM Key Missing] Missing client Firebase Web Push key: ${missing.join(
        ', '
      )}. External FCM push token cannot be generated; using Local Notification fallback.`
    );
  }
  return missing;
}

export async function syncFcmSubscription(params: {
  enabled: boolean;
  activeApp: AppSectionKey;
}): Promise<{
  ok: boolean;
  topic: string;
  syncedToFcm?: boolean;
  hasFirebaseServerKey?: boolean;
  missingKeys?: string[];
}> {
  const clientId = getOrCreateFcmClientId();
  let fcmToken: string | undefined;
  const missingClientKeys = logMissingClientVapidKeyIfAbsent();

  if (
    params.enabled &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    const vapidKey = String(import.meta.env.VITE_FIREBASE_VAPID_KEY || FIREBASE_VAPID_KEY || '').trim();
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
      } catch (err) {
        console.error('[FCM Token Error] Firebase getToken failed:', err);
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
    if (!res.ok) {
      return {
        ok: false,
        topic: FCM_TOPIC_BVM_FANTASY,
        hasFirebaseServerKey: false,
        missingKeys: missingClientKeys,
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      topic?: string;
      syncedToFcm?: boolean;
      hasFirebaseServerKey?: boolean;
      missingKeys?: string[];
    };
    const combinedMissing = Array.from(
      new Set([...missingClientKeys, ...(Array.isArray(data.missingKeys) ? data.missingKeys : [])])
    );
    return {
      ok: Boolean(data.ok),
      topic: data.topic || FCM_TOPIC_BVM_FANTASY,
      syncedToFcm: data.syncedToFcm,
      hasFirebaseServerKey: data.hasFirebaseServerKey,
      missingKeys: combinedMissing,
    };
  } catch {
    return {
      ok: false,
      topic: FCM_TOPIC_BVM_FANTASY,
      hasFirebaseServerKey: false,
      missingKeys: missingClientKeys,
    };
  }
}

export async function triggerBvmFantasyTestPush(params?: {
  channelId?: string;
  body?: string;
}): Promise<{
  ok: true;
  hasRealFcmPush: boolean;
  missingKeys: string[];
  push: {
    topic: string;
    title: string;
    body: string;
    url: string;
    channelId: string;
    postId: string;
    transport?: string;
  };
}> {
  const clientMissing = getMissingClientFirebaseKeys();
  const targetChannelId = params?.channelId || 'ch-bvm-fantasy';
  const fallbackPush = {
    topic: FCM_TOPIC_BVM_FANTASY,
    title: 'BVM Fantasy',
    body: 'BVM Fantasy - Test Successful',
    url: `/?tab=vajrasetu&channelId=${encodeURIComponent(targetChannelId)}`,
    channelId: targetChannelId,
    postId: `vj-bvm-local-test-${Date.now()}`,
    transport: 'local_fallback',
  };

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
      const allMissing = Array.from(
        new Set([...clientMissing, 'FIREBASE_SERVICE_ACCOUNT_JSON', 'FCM_SERVER_KEY'])
      );
      console.error(
        `[FCM Test Fallback] Backend /api/fcm/test returned HTTP ${res.status}. Missing Firebase key(s): ${allMissing.join(
          ', '
        )}. Showing Local Notification: "BVM Fantasy - Test Successful".`
      );
      return {
        ok: true,
        hasRealFcmPush: false,
        missingKeys: allMissing,
        push: fallbackPush,
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      hasFirebaseServerKey?: boolean;
      missingKeys?: string[];
      push?: {
        topic: string;
        title: string;
        body: string;
        url: string;
        channelId: string;
        postId: string;
        transport?: string;
        hasFirebaseServerKey?: boolean;
        missingKeys?: string[];
      };
    };

    const serverMissing = Array.isArray(data.missingKeys)
      ? data.missingKeys
      : Array.isArray(data.push?.missingKeys)
        ? data.push.missingKeys
        : ['FIREBASE_SERVICE_ACCOUNT_JSON', 'FCM_SERVER_KEY'];
    const allMissing = Array.from(new Set([...clientMissing, ...serverMissing]));
    const hasServerKey = Boolean(
      data.hasFirebaseServerKey ?? data.push?.hasFirebaseServerKey ?? false
    );
    const hasRealFcmPush = hasServerKey && clientMissing.length === 0;

    if (!hasRealFcmPush) {
      console.error(
        `[FCM Key Missing] Real FCM Push skipped because Firebase key(s) are missing: ${allMissing.join(
          ', '
        )}. Showing Local Notification: "BVM Fantasy - Test Successful".`
      );
    }

    return {
      ok: true,
      hasRealFcmPush,
      missingKeys: allMissing,
      push:
        hasRealFcmPush && data.push
          ? data.push
          : {
              ...(data.push || fallbackPush),
              title: 'BVM Fantasy',
              body: 'BVM Fantasy - Test Successful',
              transport: 'local_fallback',
            },
    };
  } catch (err) {
    const allMissing = Array.from(
      new Set([...clientMissing, 'FIREBASE_SERVICE_ACCOUNT_JSON', 'FCM_SERVER_KEY'])
    );
    console.error(
      `[FCM Test Local Fallback] Could not reach FCM server or missing Firebase key(s): ${allMissing.join(
        ', '
      )}. Showing Local Notification: "BVM Fantasy - Test Successful".`,
      err
    );
    return {
      ok: true,
      hasRealFcmPush: false,
      missingKeys: allMissing,
      push: fallbackPush,
    };
  }
}
