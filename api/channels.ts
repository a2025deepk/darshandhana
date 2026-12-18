import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import {
  extractFirstLineText,
  isBvmFantasyChannelMatch,
  sendServerlessBvmFantasyPush,
} from './_fcm.ts';

type ServerlessReq = IncomingMessage & {
  body?: Record<string, unknown>;
};

type ServerlessRes = ServerResponse & {
  status?: (code: number) => ServerlessRes;
  json?: (body: unknown) => void;
};

interface ChannelRecord {
  id: string;
  handle: string;
  nameHi: string;
  nameEn: string;
  descHi: string;
  descEn: string;
  category: string;
  accentColor: string;
  ownerUid: string;
  ownerName: string;
  subscriberUids: string[];
  baseSubscribers: number;
  verified: boolean;
  createdAtMs: number;
}

interface ChannelPostCommentRecord {
  id: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  text: string;
  createdAtLabel: string;
  createdAtMs: number;
}

interface ChannelPostRecord {
  id: string;
  channelId: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  textHi: string;
  textEn: string;
  mediaType: 'text' | 'photo' | 'video' | 'poll';
  mediaUrl?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
  pollQuestion?: string;
  pollOptions?: Array<{ id: string; label: string; votes: number }>;
  views: number;
  reactions: { heart: number; like: number; fire: number; bolt: number };
  comments?: ChannelPostCommentRecord[];
  status?: 'pending' | 'approved' | 'rejected';
  moderationReason?: string;
  pinned?: boolean;
  createdAtLabel: string;
  createdAtMs: number;
  isDefault?: boolean;
}

interface ChannelsStore {
  channels: ChannelRecord[];
  posts: ChannelPostRecord[];
}

const DEFAULT_CHANNELS: ChannelRecord[] = [
  {
    id: 'ch-vajrasetu-official',
    handle: '@VajraSetuOfficial',
    nameHi: 'वज्रसेतु ऑफिशियल न्यूज़',
    nameEn: 'VajraSetu Official',
    descHi: 'बिना किसी शोर-शराबे के तेज़ ब्रॉडकास्ट, नए अपडेट्स और कम्युनिटी घोषणाएं।',
    descEn: 'Lightning-fast broadcasts, app releases, safety rules & community dispatches.',
    category: 'Official',
    accentColor: '#9F1239',
    ownerUid: 'official_host',
    ownerName: 'VajraSetu Team',
    subscriberUids: [],
    baseSubscribers: 2480,
    verified: true,
    createdAtMs: Date.now() - 86400000 * 5,
  },
  {
    id: 'ch-bvm-fantasy',
    handle: '@bvmfantasy',
    nameHi: 'BVM Fantasy · स्पोर्ट्स ब्रॉडकास्ट',
    nameEn: 'BVM Fantasy',
    descHi: 'क्रिकेट फैंटेसी अपडेट्स, पिच विश्लेषण और लाइव मैच ब्रॉडकास्ट सीधे तीनों ऐप्स पर।',
    descEn: 'Fantasy cricket updates, pitch reports & live match broadcasts across all 3 apps.',
    category: 'Sports',
    accentColor: '#0284C7',
    ownerUid: 'official_host',
    ownerName: 'BVM Fantasy Desk',
    subscriberUids: [],
    baseSubscribers: 540,
    verified: true,
    createdAtMs: Date.now() - 86400000,
  },
];

const COPYRIGHT_RE =
  /(?:youtube\.com|youtu\.be|ytimg\.com|instagram\.com|tiktok\.com|facebook\.com|fb\.watch|sharechat|whatsapp|vidmate|snaptube|t-?series|zee\s*music|sony\s*music|saregama|netflix|hotstar|jiocinema|star\s*sports|aaj\s*tak|abp\s*news|ndtv|zee\s*news|bollywood|bhojpuri|full\s*movie|shutterstock|getty\s*images|istock|watermark|©|®|™)/i;

const ILLEGAL_RE =
  /\b(bomb\s*banana|make\s*a\s*bomb|terroris[tm]|rape|child\s*porn|cp\s*video|murder\s*plan|supari\s*dena|gun\s*for\s*sale|cocaine|heroin|carding|cvv\s*sell|bank\s*hack|ransomware|satta\s*matka|satta\s*king|porn|xxx|xvideos|xnxx)\b/i;

function sanitizeId(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
}

function resolveStorePath(): string {
  const localData = path.resolve(process.cwd(), 'data', 'vajra-channels.json');
  try {
    fs.mkdirSync(path.dirname(localData), { recursive: true });
    return localData;
  } catch {
    return path.join('/tmp', 'vajra-channels.json');
  }
}

function readStore(): ChannelsStore {
  const filePath = resolveStorePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<ChannelsStore>;
      const channels =
        Array.isArray(parsed.channels) && parsed.channels.length > 0
          ? [...parsed.channels]
          : [...DEFAULT_CHANNELS];
      if (!channels.some((c) => isBvmFantasyChannelMatch(c))) {
        const bvmDefault = DEFAULT_CHANNELS.find((c) => c.id === 'ch-bvm-fantasy');
        if (bvmDefault) channels.push(bvmDefault);
      }
      return {
        channels,
        posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      };
    }
  } catch {
    // ignore read errors
  }
  return { channels: [...DEFAULT_CHANNELS], posts: [] };
}

function writeStore(store: ChannelsStore): void {
  const filePath = resolveStorePath();
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    // ignore non-writable fs
  }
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

function getCallerUid(req: ServerlessReq): string {
  const headerUid = String(req.headers['x-app-account-uid'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const cookieHeader = String(req.headers.cookie || '');
  const cookieMatch = cookieHeader.match(/(?:^|;\s*)dd_account_uid=([^;]+)/);
  return (
    sanitizeId(headerUid) ||
    sanitizeId(cookieMatch ? decodeURIComponent(cookieMatch[1]) : '') ||
    (authHeader.startsWith('Bearer ') ? 'verified-member' : '')
  );
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const store = readStore();
    sendJson(res, 200, {
      channels: store.channels,
      posts: [...store.posts].sort((a, b) => b.createdAtMs - a.createdAtMs),
    });
    return;
  }

  if (req.method === 'POST') {
    const body = await readJsonBody(req);
    const action = String(body.action || 'create_channel').trim();
    const callerUid = getCallerUid(req);

    if (action === 'subscribe') {
      const channelId = sanitizeId(body.channelId);
      const subscriberKey = callerUid || sanitizeId(body.deviceId || 'guest') || 'guest';
      const store = readStore();
      const idx = store.channels.findIndex((c) => c.id === channelId);
      if (idx === -1) {
        sendJson(res, 200, { ok: true, subscribed: true });
        return;
      }
      const ch = store.channels[idx];
      const list = Array.isArray(ch.subscriberUids) ? ch.subscriberUids : [];
      const exists = list.includes(subscriberKey);
      const nextList = exists ? list.filter((u) => u !== subscriberKey) : [...list, subscriberKey];
      store.channels[idx] = { ...ch, subscriberUids: nextList };
      writeStore(store);
      sendJson(res, 200, { ok: true, channel: store.channels[idx], subscribed: !exists });
      return;
    }

    if (action === 'react') {
      const postId = sanitizeId(body.postId);
      const key = String(body.reaction || '');
      if (key !== 'heart' && key !== 'like' && key !== 'fire' && key !== 'bolt') {
        sendJson(res, 400, { error: 'Invalid reaction' });
        return;
      }
      const store = readStore();
      const idx = store.posts.findIndex((p) => p.id === postId);
      if (idx === -1) {
        sendJson(res, 200, { ok: true });
        return;
      }
      const post = store.posts[idx];
      post.reactions = {
        ...post.reactions,
        [key]: (post.reactions?.[key] || 0) + 1,
      };
      writeStore(store);
      sendJson(res, 200, { ok: true, post });
      return;
    }

    if (!callerUid) {
      sendJson(res, 401, { error: 'Broadcast/Channel ke liye pehle Login karein.' });
      return;
    }

    if (action === 'comment') {
      const postId = sanitizeId(body.postId);
      const commentText = String(body.text || '').trim().slice(0, 320);
      const authorName = String(body.authorName || 'Member').trim().slice(0, 60) || 'Member';
      if (commentText.length < 1) {
        sendJson(res, 400, { error: 'Comment text required' });
        return;
      }
      if (ILLEGAL_RE.test(commentText) || COPYRIGHT_RE.test(commentText)) {
        sendJson(res, 400, { error: 'Unsafe or copyrighted comment is blocked.' });
        return;
      }
      const store = readStore();
      const idx = store.posts.findIndex((p) => p.id === postId);
      if (idx === -1) {
        sendJson(res, 404, { error: 'Broadcast post not found' });
        return;
      }
      const now = Date.now();
      const comment: ChannelPostCommentRecord = {
        id: `vj-cmt-${now}-${Math.random().toString(36).slice(2, 6)}`,
        authorName,
        authorHandle: `@${callerUid.slice(0, 14)}`,
        authorUid: callerUid,
        text: commentText,
        createdAtLabel: new Date(now).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        createdAtMs: now,
      };
      const existingComments = Array.isArray(store.posts[idx].comments) ? store.posts[idx].comments! : [];
      store.posts[idx].comments = [...existingComments, comment].slice(-100);
      writeStore(store);
      sendJson(res, 201, { ok: true, comment, post: store.posts[idx] });
      return;
    }

    if (action === 'delete_post') {
      const postId = sanitizeId(body.postId);
      const store = readStore();
      const target = store.posts.find((p) => p.id === postId);
      if (!target) {
        sendJson(res, 200, { ok: true });
        return;
      }
      if (target.authorUid !== callerUid) {
        sendJson(res, 403, { error: 'Sirf post author hi delete kar sakta hai.' });
        return;
      }
      store.posts = store.posts.filter((p) => p.id !== postId);
      writeStore(store);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (action === 'publish_post') {
      const channelId = sanitizeId(body.channelId);
      const store = readStore();
      let channel = store.channels.find((c) => c.id === channelId);
      const meta = (body.channelMeta || {}) as Partial<ChannelRecord>;
      if (!channel && channelId && meta.nameEn) {
        const cleanHandle = String(meta.handle || meta.nameEn)
          .trim()
          .replace(/^@+/, '')
          .replace(/[^a-zA-Z0-9_]/g, '')
          .slice(0, 28);
        if (cleanHandle.length >= 3) {
          channel = {
            id: channelId,
            handle: `@${cleanHandle}`,
            nameHi: String(meta.nameHi || meta.nameEn).trim().slice(0, 60),
            nameEn: String(meta.nameEn).trim().slice(0, 60),
            descHi: String(meta.descHi || 'VajraSetu Broadcast Channel · 100% Original').slice(0, 240),
            descEn: String(meta.descEn || 'VajraSetu Broadcast Channel · 100% Original').slice(0, 240),
            category: String(meta.category || 'Community').slice(0, 48),
            accentColor: /^#[0-9A-Fa-f]{6}$/.test(String(meta.accentColor || ''))
              ? String(meta.accentColor)
              : '#9F1239',
            ownerUid: callerUid,
            ownerName: String(meta.ownerName || 'Member').slice(0, 60),
            subscriberUids: [callerUid],
            baseSubscribers: 1,
            verified: false,
            createdAtMs: Date.now(),
          };
          store.channels = [channel, ...store.channels].slice(0, 300);
        }
      }

      if (!channel) {
        sendJson(res, 404, { error: 'Channel not found' });
        return;
      }

      const text = String(body.text || '').trim().slice(0, 1500);
      const originalFileName = String(body.originalFileName || '').trim().slice(0, 160);
      const rawMediaUrl = String(body.mediaUrl || '').trim();
      const pollQuestion = String(body.pollQuestion || '').trim().slice(0, 200);
      const pollOptionsRaw = Array.isArray(body.pollOptions) ? body.pollOptions : [];
      const pollOptions = pollOptionsRaw
        .map((o: unknown, idx: number) => ({
          id: `opt-${idx + 1}`,
          label: String((o as { label?: string })?.label || '').trim().slice(0, 80),
          votes: 0,
        }))
        .filter((o) => o.label.length > 0)
        .slice(0, 4);

      const mediaType: ChannelPostRecord['mediaType'] =
        body.mediaType === 'video' || body.mediaType === 'photo' || body.mediaType === 'poll'
          ? body.mediaType
          : 'text';

      if (!text && !rawMediaUrl && !(mediaType === 'poll' && pollQuestion && pollOptions.length >= 2)) {
        sendJson(res, 400, { error: 'Text, photo, video ya poll daalein.' });
        return;
      }

      const combinedPost = `${text} ${pollQuestion} ${originalFileName} ${rawMediaUrl.startsWith('data:') ? '' : rawMediaUrl}`;
      if (ILLEGAL_RE.test(combinedPost)) {
        sendJson(res, 400, { error: 'Illegal or unsafe content blocked.' });
        return;
      }
      if (COPYRIGHT_RE.test(combinedPost)) {
        sendJson(res, 400, {
          error: 'Copyright Content - Upload Not Allowed',
          reason: 'Sirf apna original content post karein.',
        });
        return;
      }

      const now = Date.now();
      const safeId = sanitizeId(body.id) || `vj-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const authorName = String(body.authorName || channel.ownerName || 'Member').trim().slice(0, 60) || 'Member';
      const post: ChannelPostRecord = {
        id: safeId,
        channelId: channel.id,
        authorName,
        authorHandle: channel.handle,
        authorUid: callerUid,
        textHi: mediaType === 'poll' ? pollQuestion : text,
        textEn: mediaType === 'poll' ? pollQuestion : text,
        mediaType,
        mediaUrl: rawMediaUrl || undefined,
        originalFileName: originalFileName || undefined,
        fileSizeBytes: typeof body.fileSizeBytes === 'number' ? body.fileSizeBytes : undefined,
        pollQuestion: mediaType === 'poll' ? pollQuestion : undefined,
        pollOptions: mediaType === 'poll' ? pollOptions : undefined,
        views: 1,
        reactions: { heart: 0, like: 0, fire: 0, bolt: 0 },
        comments: [],
        status: 'approved',
        pinned: Boolean(body.pinned),
        createdAtLabel: `Today · ${new Date(now).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
        createdAtMs: now,
      };

      store.posts = [post, ...store.posts].slice(0, 1200);
      writeStore(store);
      const firstLine = extractFirstLineText(
        post.textEn || post.textHi || post.pollQuestion,
        post.mediaType === 'video'
          ? 'Naya video broadcast aaya hai — dekhne ke liye tap karein.'
          : post.mediaType === 'photo'
            ? 'Naya photo broadcast aaya hai — dekhne ke liye tap karein.'
            : isBvmFantasyChannelMatch(channel)
              ? 'New broadcast published in BVM Fantasy!'
              : `New broadcast in ${channel.nameEn}`
      );
      const isBvm = isBvmFantasyChannelMatch(channel);
      const fcmPush = await sendServerlessBvmFantasyPush({
        channelId: channel.id,
        channelHandle: channel.handle,
        postId: post.id,
        firstLine,
        customTitle: isBvm ? 'BVM Fantasy' : `3 · VajraSetu · ${channel.nameEn}`,
        customUrl: `/?tab=vajrasetu&channelId=${encodeURIComponent(channel.id)}&postId=${encodeURIComponent(
          post.id
        )}`,
      });
      sendJson(res, 201, { ok: true, post, channel, fcmPush });
      return;
    }

    const name = String(body.name || '').trim().slice(0, 60);
    const rawHandle = String(body.handle || name)
      .trim()
      .replace(/^@+/, '')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .slice(0, 28);
    const desc = String(body.description || '').trim().slice(0, 240);
    const category = String(body.category || 'Community').trim().slice(0, 48);
    const accentColor = /^#[0-9A-Fa-f]{6}$/.test(String(body.accentColor || ''))
      ? String(body.accentColor)
      : '#9F1239';

    if (name.length < 3 || rawHandle.length < 3) {
      sendJson(res, 400, { error: 'Kam se kam 3 akshar ka Channel Name aur Handle daalein.' });
      return;
    }

    const combined = `${name} ${rawHandle} ${desc}`;
    if (ILLEGAL_RE.test(combined)) {
      sendJson(res, 400, { error: 'Unsafe or prohibited content is not allowed.' });
      return;
    }
    if (COPYRIGHT_RE.test(combined)) {
      sendJson(res, 400, {
        error: 'Copyright Content - Not Allowed',
        reason: 'Sirf apna original channel name aur description rakhein.',
      });
      return;
    }

    const store = readStore();
    const handle = `@${rawHandle}`;
    if (store.channels.some((c) => c.handle.toLowerCase() === handle.toLowerCase())) {
      sendJson(res, 409, { error: `Handle ${handle} pehle se maujood hai. Dusra handle chunein.` });
      return;
    }

    const createdAtMs = Date.now();
    const channel: ChannelRecord = {
      id: `ch-${createdAtMs}-${Math.random().toString(36).slice(2, 6)}`,
      handle,
      nameHi: name,
      nameEn: name,
      descHi: desc || 'VajraSetu Broadcast Channel · 100% Original',
      descEn: desc || 'VajraSetu Broadcast Channel · 100% Original',
      category,
      accentColor,
      ownerUid: callerUid,
      ownerName: 'Member',
      subscriberUids: [callerUid],
      baseSubscribers: 1,
      verified: false,
      createdAtMs,
    };

    const welcomePost: ChannelPostRecord = {
      id: `vj-welcome-${createdAtMs}-${Math.random().toString(36).slice(2, 6)}`,
      channelId: channel.id,
      authorName: 'Member',
      authorHandle: handle,
      authorUid: callerUid,
      textHi: `🎉 "${name}" (${handle}) में आपका स्वागत है! कैटेगरी: ${category} · ${channel.descHi}`,
      textEn: `🎉 Welcome to "${name}" (${handle})! Category: ${category} · ${channel.descEn}`,
      mediaType: 'text',
      views: 1,
      reactions: { heart: 1, like: 1, fire: 0, bolt: 0 },
      comments: [],
      status: 'approved',
      pinned: true,
      createdAtLabel: 'Just now · Welcome',
      createdAtMs,
    };

    store.channels = [channel, ...store.channels].slice(0, 300);
    store.posts = [welcomePost, ...store.posts].slice(0, 500);
    writeStore(store);
    sendJson(res, 201, { ok: true, channel, welcomePost });
    return;
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}
