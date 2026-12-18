import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  FCM_TOPIC_BVM_FANTASY,
  extractFirstLineText,
  getMissingFcmServerKeys,
  readServerlessFcmSubs,
  sendServerlessBvmFantasyPush,
  syncServerlessFcmTopic,
  writeServerlessFcmSubs,
} from './_fcm.ts';

type ServerlessReq = IncomingMessage & {
  body?: Record<string, unknown>;
};

type ServerlessRes = ServerResponse & {
  status?: (code: number) => ServerlessRes;
  json?: (body: unknown) => void;
};

function sanitizeId(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
}

async function readJsonBody(req: ServerlessReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body;
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function sendJson(res: ServerlessRes, statusCode: number, body: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(body);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const body = await readJsonBody(req);
  const action = String(body.action || 'register').trim();
  const missingKeys = getMissingFcmServerKeys();
  const hasFirebaseServerKey = missingKeys.length < 2;

  if (action === 'test') {
    const channelId = sanitizeId(body.channelId) || 'ch-bvm-fantasy';
    const postId = sanitizeId(body.postId) || 'vj-bvm-test';
    const requestedBody = typeof body.body === 'string' ? body.body.trim() : '';
    const firstLine = hasFirebaseServerKey
      ? extractFirstLineText(
          requestedBody,
          'Aaj ka BVM Fantasy Test Broadcast live hai! Tap karke seedha post kholein.'
        )
      : requestedBody
        ? extractFirstLineText(requestedBody)
        : 'BVM Fantasy - Test Successful';
    const push = await sendServerlessBvmFantasyPush({
      channelId,
      channelHandle: '@bvmfantasy',
      postId,
      firstLine,
      isTest: true,
    });
    sendJson(res, 200, {
      ok: true,
      hasFirebaseServerKey: push.hasFirebaseServerKey,
      missingKeys: push.missingKeys,
      push,
    });
    return;
  }

  const clientId = sanitizeId(body.clientId);
  if (!clientId || clientId.length < 3) {
    sendJson(res, 400, { error: 'Valid clientId is required.' });
    return;
  }
  const fcmToken =
    typeof body.fcmToken === 'string' ? body.fcmToken.trim().slice(0, 512) : undefined;
  const enabled = body.enabled !== false;
  const activeApp =
    body.activeApp === 'samvad' || body.activeApp === 'vajrasetu'
      ? body.activeApp
      : 'darshandhana';
  const headerUid = sanitizeId(req.headers['x-app-account-uid']);

  const subs = readServerlessFcmSubs();
  const idx = subs.findIndex((s) => s.clientId === clientId);
  const prev = idx >= 0 ? subs[idx] : undefined;
  const resolvedToken = fcmToken || prev?.fcmToken;
  const entry = {
    clientId,
    uid: headerUid || prev?.uid,
    fcmToken: resolvedToken,
    topic: FCM_TOPIC_BVM_FANTASY,
    enabled,
    activeApp,
    updatedAtMs: Date.now(),
  } as const;
  if (idx >= 0) {
    subs[idx] = entry;
  } else {
    subs.unshift(entry);
  }
  writeServerlessFcmSubs(subs);

  let syncedToFcm = false;
  if (resolvedToken && hasFirebaseServerKey) {
    syncedToFcm = await syncServerlessFcmTopic({ fcmToken: resolvedToken, enabled });
  }

  sendJson(res, 200, {
    ok: true,
    topic: FCM_TOPIC_BVM_FANTASY,
    enabled,
    syncedToFcm,
    hasFirebaseServerKey,
    missingKeys,
    activeSubscriberCount: subs.filter((s) => s.enabled).length,
  });
}
