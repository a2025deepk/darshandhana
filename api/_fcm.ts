import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const FCM_TOPIC_BVM_FANTASY = 'bvm_fantasy_all';
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'darshandhana-aa2cb';

export interface FcmSubscriptionEntry {
  clientId: string;
  uid?: string;
  fcmToken?: string;
  topic: string;
  enabled: boolean;
  activeApp: 'darshandhana' | 'samvad' | 'vajrasetu';
  updatedAtMs: number;
}

export interface BvmFcmPushSummary {
  topic: string;
  title: string;
  body: string;
  url: string;
  channelId: string;
  channelHandle: string;
  postId: string;
  transport: 'http_v1' | 'legacy' | 'local_fallback';
  fcmMessageId?: string;
  hasFirebaseServerKey: boolean;
  missingKeys: string[];
  isTest: boolean;
  mutedClientIds: string[];
  mutedUids: string[];
}

export function getMissingFcmServerKeys(): string[] {
  const missing: string[] = [];
  if (!String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim()) {
    missing.push('FIREBASE_SERVICE_ACCOUNT_JSON');
  }
  if (!String(process.env.FCM_SERVER_KEY || '').trim()) {
    missing.push('FCM_SERVER_KEY');
  }
  return missing;
}

export function isBvmFantasyChannelMatch(ch?: {
  handle?: string;
  nameEn?: string;
  nameHi?: string;
} | null): boolean {
  if (!ch) return false;
  const handle = String(ch.handle || '').trim().toLowerCase();
  const nameEn = String(ch.nameEn || '').trim().toLowerCase();
  const nameHi = String(ch.nameHi || '').trim().toLowerCase();
  return (
    handle === '@bvmfantasy' ||
    handle === 'bvmfantasy' ||
    /bvm\s*fantasy/i.test(nameEn) ||
    /bvm\s*fantasy/i.test(nameHi)
  );
}

export function extractFirstLineText(
  rawText: string | undefined,
  fallback = 'New broadcast published in BVM Fantasy! Tap to view.'
): string {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return fallback;
  const firstNonEmpty = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  return (firstNonEmpty || fallback).slice(0, 180);
}

function resolveFcmStorePath(): string {
  const localData = path.resolve(process.cwd(), 'data', 'fcm-subscriptions.json');
  try {
    fs.mkdirSync(path.dirname(localData), { recursive: true });
    return localData;
  } catch {
    return path.join('/tmp', 'fcm-subscriptions.json');
  }
}

export function readServerlessFcmSubs(): FcmSubscriptionEntry[] {
  const filePath = resolveFcmStorePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as FcmSubscriptionEntry[];
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore
  }
  return [];
}

export function writeServerlessFcmSubs(subs: FcmSubscriptionEntry[]): void {
  const filePath = resolveFcmStorePath();
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(subs.slice(0, 5000), null, 2), 'utf8');
  } catch {
    // ignore
  }
}

async function getOAuthAccessToken(): Promise<{ token: string; projectId: string } | null> {
  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as {
      client_email?: string;
      private_key?: string;
      project_id?: string;
      token_uri?: string;
    };
    const clientEmail = String(parsed.client_email || '').trim();
    const privateKey = String(parsed.private_key || '').replace(/\\n/g, '\n').trim();
    const projectId = String(parsed.project_id || FIREBASE_PROJECT_ID).trim();
    if (!clientEmail || !privateKey) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claim = Buffer.from(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: parsed.token_uri || 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    ).toString('base64url');
    const unsigned = `${header}.${claim}`;
    const signature = crypto
      .createSign('RSA-SHA256')
      .update(unsigned)
      .sign(privateKey, 'base64url');

    const resp = await fetch(parsed.token_uri || 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${unsigned}.${signature}`,
      }).toString(),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { access_token?: string };
    if (!data.access_token) return null;
    return { token: data.access_token, projectId };
  } catch {
    return null;
  }
}

export async function syncServerlessFcmTopic(params: {
  fcmToken: string;
  enabled: boolean;
}): Promise<boolean> {
  const token = params.fcmToken.trim();
  if (!token) return false;
  const endpoint = params.enabled
    ? 'https://iid.googleapis.com/iid/v1:batchAdd'
    : 'https://iid.googleapis.com/iid/v1:batchRemove';
  const topicPath = `/topics/${FCM_TOPIC_BVM_FANTASY}`;

  const oauth = await getOAuthAccessToken();
  if (oauth) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${oauth.token}`,
          access_token_auth: 'true',
        },
        body: JSON.stringify({ to: topicPath, registration_tokens: [token] }),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  const legacyKey = String(process.env.FCM_SERVER_KEY || '').trim();
  if (legacyKey) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `key=${legacyKey}`,
        },
        body: JSON.stringify({ to: topicPath, registration_tokens: [token] }),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }
  return false;
}

export async function sendServerlessBvmFantasyPush(input: {
  channelId: string;
  channelHandle: string;
  postId: string;
  firstLine: string;
  isTest?: boolean;
  customTitle?: string;
  customUrl?: string;
}): Promise<BvmFcmPushSummary> {
  const title = input.customTitle || 'BVM Fantasy';
  const deepLinkUrl =
    input.customUrl ||
    `/?tab=vajrasetu&channelId=${encodeURIComponent(input.channelId)}&postId=${encodeURIComponent(
      input.postId
    )}`;
  const subs = readServerlessFcmSubs();
  const mutedClientIds = subs.filter((s) => !s.enabled).map((s) => s.clientId);
  const mutedUids = subs.filter((s) => !s.enabled && s.uid).map((s) => String(s.uid));

  const missingKeys = getMissingFcmServerKeys();
  const hasServiceAccount = !missingKeys.includes('FIREBASE_SERVICE_ACCOUNT_JSON');
  const hasLegacyKey = !missingKeys.includes('FCM_SERVER_KEY');
  const hasFirebaseServerKey = hasServiceAccount || hasLegacyKey;

  if (!hasFirebaseServerKey) {
    console.error(
      `[FCM Key Missing] Missing Firebase Server Push key(s): ${missingKeys.join(
        ', '
      )}. Falling back to Local Notification.`
    );
  }

  let transport: BvmFcmPushSummary['transport'] = 'local_fallback';
  let fcmMessageId: string | undefined;

  const oauth = await getOAuthAccessToken();
  if (oauth) {
    try {
      const resp = await fetch(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(oauth.projectId)}/messages:send`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${oauth.token}`,
          },
          body: JSON.stringify({
            message: {
              topic: FCM_TOPIC_BVM_FANTASY,
              notification: {
                title,
                body: input.firstLine,
              },
              data: {
                topic: FCM_TOPIC_BVM_FANTASY,
                title,
                body: input.firstLine,
                url: deepLinkUrl,
                channelId: input.channelId,
                channelHandle: input.channelHandle || '@bvmfantasy',
                postId: input.postId,
                isTest: input.isTest ? 'true' : 'false',
              },
              webpush: {
                fcm_options: {
                  link: deepLinkUrl,
                },
              },
            },
          }),
        }
      );
      if (resp.ok) {
        const out = (await resp.json().catch(() => ({}))) as { name?: string };
        transport = 'http_v1';
        fcmMessageId = out.name;
      } else {
        console.error(`[FCM HTTP v1 Error] Google FCM responded HTTP ${resp.status}.`);
      }
    } catch (err) {
      console.error('[FCM HTTP v1 Network Error]', err);
    }
  } else {
    if (hasServiceAccount) {
      console.error(
        '[FCM Key Invalid] FIREBASE_SERVICE_ACCOUNT_JSON could not generate an OAuth access token.'
      );
    }
    if (hasLegacyKey) {
      try {
        const resp = await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `key=${String(process.env.FCM_SERVER_KEY).trim()}`,
          },
          body: JSON.stringify({
            to: `/topics/${FCM_TOPIC_BVM_FANTASY}`,
            notification: {
              title,
              body: input.firstLine,
              click_action: deepLinkUrl,
            },
            data: {
              topic: FCM_TOPIC_BVM_FANTASY,
              title,
              body: input.firstLine,
              url: deepLinkUrl,
              channelId: input.channelId,
              channelHandle: input.channelHandle || '@bvmfantasy',
              postId: input.postId,
              isTest: input.isTest ? 'true' : 'false',
            },
          }),
        });
        if (resp.ok) {
          transport = 'legacy';
        } else {
          console.error(`[FCM Legacy Error] Google FCM legacy endpoint responded HTTP ${resp.status}.`);
        }
      } catch (err) {
        console.error('[FCM Legacy Network Error]', err);
      }
    }
  }

  return {
    topic: FCM_TOPIC_BVM_FANTASY,
    title,
    body: input.firstLine,
    url: deepLinkUrl,
    channelId: input.channelId,
    channelHandle: input.channelHandle || '@bvmfantasy',
    postId: input.postId,
    transport,
    fcmMessageId,
    hasFirebaseServerKey,
    missingKeys,
    isTest: Boolean(input.isTest),
    mutedClientIds,
    mutedUids,
  };
}
