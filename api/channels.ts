import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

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

interface ChannelsStore {
  channels: ChannelRecord[];
  posts: unknown[];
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
];

const COPYRIGHT_RE =
  /(?:youtube\.com|youtu\.be|ytimg\.com|instagram\.com|tiktok\.com|facebook\.com|fb\.watch|sharechat|whatsapp|vidmate|snaptube|t-?series|zee\s*music|sony\s*music|saregama|netflix|hotstar|jiocinema|star\s*sports|aaj\s*tak|abp\s*news|ndtv|zee\s*news|bollywood|bhojpuri|full\s*movie|shutterstock|getty\s*images|istock|watermark|©|®|™)/i;

const ILLEGAL_RE =
  /\b(bomb\s*banana|make\s*a\s*bomb|terroris[tm]|rape|child\s*porn|cp\s*video|murder\s*plan|supari\s*dena|gun\s*for\s*sale|cocaine|heroin|carding|cvv\s*sell|bank\s*hack|ransomware|satta\s*matka|satta\s*king|porn|xxx|xvideos|xnxx)\b/i;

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
      return {
        channels: Array.isArray(parsed.channels) && parsed.channels.length > 0 ? parsed.channels : DEFAULT_CHANNELS,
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

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const store = readStore();
    sendJson(res, 200, store);
    return;
  }

  if (req.method === 'POST') {
    const body = await readJsonBody(req);
    const headerUid = String(req.headers['x-app-account-uid'] || '').trim();
    const authHeader = String(req.headers.authorization || '').trim();
    const cookieHeader = String(req.headers.cookie || '');
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)dd_account_uid=([^;]+)/);
    const ownerUid = headerUid || (cookieMatch ? decodeURIComponent(cookieMatch[1]) : '') || (authHeader.startsWith('Bearer ') ? 'verified-member' : '');

    if (!ownerUid) {
      sendJson(res, 401, { error: 'Channel banane ke liye pehle Login karein.' });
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
      ownerUid,
      ownerName: 'Member',
      subscriberUids: [ownerUid],
      baseSubscribers: 1,
      verified: false,
      createdAtMs,
    };

    const welcomePost = {
      id: `vj-welcome-${createdAtMs}-${Math.random().toString(36).slice(2, 6)}`,
      channelId: channel.id,
      authorName: 'Member',
      authorHandle: handle,
      authorUid: ownerUid,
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
