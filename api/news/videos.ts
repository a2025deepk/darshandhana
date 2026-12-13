import type { IncomingMessage, ServerResponse } from 'node:http';

type ChannelKey = 'aajtak' | 'abp' | 'ndtv';

interface NewsVideoItem {
  id: string;
  videoId: string;
  title: string;
  channelKey: ChannelKey;
  channelName: string;
  thumbnail: string;
  publishedAt: string;
  timeAgo: string;
  watchUrl: string;
}

type VercelReq = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (body: unknown) => void;
};

const NEWS_VIDEO_CHANNELS: Array<{
  key: ChannelKey;
  channelId: string;
  displayName: string;
  lang: 'hi' | 'en';
}> = [
  { key: 'aajtak', channelId: 'UCt4t-jeY85JegMlZ-E5UWtA', displayName: 'Aaj Tak', lang: 'hi' },
  { key: 'abp', channelId: 'UCRWFSbif-RFENbBrSiez1DA', displayName: 'ABP News', lang: 'hi' },
  { key: 'ndtv', channelId: 'UC9CYT9gSNLevX5ey2_6CK0Q', displayName: 'NDTV India', lang: 'hi' },
  { key: 'ndtv', channelId: 'UCZFMm1mMw0F81Z37aaEzTUA', displayName: 'NDTV 24x7', lang: 'en' },
];

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function sendJson(res: VercelRes, statusCode: number, body: unknown): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(body);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(body));
}

function getQueryParam(req: VercelReq, key: string): string {
  const fromObj = req.query?.[key];
  if (typeof fromObj === 'string') return fromObj;
  if (Array.isArray(fromObj) && typeof fromObj[0] === 'string') return fromObj[0];
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    return parsed.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function stripHtmlToPlainText(raw: unknown, maxLen = 180): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function formatRelativeTime(isoOrRfc: string): string {
  const ms = Date.parse(isoOrRfc);
  if (!Number.isFinite(ms)) return 'Live';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function formatUpdatedLabel(): string {
  try {
    return new Date().toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return 'Live';
  }
}

async function fetchViaYoutubeApi(
  channelCfg: (typeof NEWS_VIDEO_CHANNELS)[number],
  apiKey: string,
  query: string
): Promise<NewsVideoItem[]> {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('channelId', channelCfg.channelId);
  url.searchParams.set('order', 'date');
  url.searchParams.set('type', 'video');
  url.searchParams.set('maxResults', '8');
  if (query) url.searchParams.set('q', query);
  url.searchParams.set('key', apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const resp = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!Array.isArray(data?.items)) return [];

    const items: NewsVideoItem[] = [];
    for (const raw of data.items) {
      const videoId = String(raw?.id?.videoId || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
      const title = stripHtmlToPlainText(raw?.snippet?.title || '', 180);
      if (!title) continue;
      const publishedAt =
        typeof raw?.snippet?.publishedAt === 'string'
          ? raw.snippet.publishedAt
          : new Date().toISOString();
      const thumbRaw =
        raw?.snippet?.thumbnails?.high?.url ||
        raw?.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      items.push({
        id: `ytv-${channelCfg.key}-${videoId}`,
        videoId,
        title,
        channelKey: channelCfg.key,
        channelName: channelCfg.displayName,
        thumbnail: sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        publishedAt,
        timeAgo: formatRelativeTime(publishedAt),
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchViaAtomFeed(
  channelCfg: (typeof NEWS_VIDEO_CHANNELS)[number]
): Promise<NewsVideoItem[]> {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
    channelCfg.channelId
  )}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const resp = await fetch(feedUrl, {
      headers: {
        Accept: 'application/atom+xml, application/xml, text/xml',
        'User-Agent': 'DarshanDhanaNews/1.0',
      },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
    const items: NewsVideoItem[] = [];
    let match: RegExpExecArray | null = null;

    while ((match = entryRegex.exec(xml)) !== null && items.length < 10) {
      const block = match[1];
      const videoId = ((block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
      const title = stripHtmlToPlainText(
        (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '',
        180
      );
      if (!title) continue;
      const publishedAt =
        stripHtmlToPlainText(
          (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '',
          60
        ) || new Date().toISOString();

      items.push({
        id: `ytv-${channelCfg.key}-${videoId}`,
        videoId,
        title,
        channelKey: channelCfg.key,
        channelName: channelCfg.displayName,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        publishedAt,
        timeAgo: formatRelativeTime(publishedAt),
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const rawChannel = getQueryParam(req, 'channel').trim().toLowerCase();
    const channelFilter: 'all' | ChannelKey =
      rawChannel === 'aajtak' || rawChannel === 'abp' || rawChannel === 'ndtv' ? rawChannel : 'all';
    const lang: 'hi' | 'en' = getQueryParam(req, 'lang') === 'en' ? 'en' : 'hi';
    const query = getQueryParam(req, 'q')
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim()
      .slice(0, 80);

    const selectedChannels = NEWS_VIDEO_CHANNELS.filter((ch) => {
      if (channelFilter !== 'all' && ch.key !== channelFilter) return false;
      if (ch.key === 'ndtv') {
        return lang === 'en' ? ch.lang === 'en' : ch.lang === 'hi';
      }
      return true;
    });

    const ytApiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    let provider: 'youtube-api' | 'youtube-feed' = 'youtube-feed';
    let combined: NewsVideoItem[] = [];

    if (ytApiKey) {
      const apiBatches = await Promise.all(
        selectedChannels.map((ch) => fetchViaYoutubeApi(ch, ytApiKey, query))
      );
      combined = apiBatches.flat();
      if (combined.length > 0) provider = 'youtube-api';
    }

    if (combined.length === 0) {
      const feedBatches = await Promise.all(selectedChannels.map((ch) => fetchViaAtomFeed(ch)));
      combined = feedBatches.flat();
      if (query) {
        const qLower = query.toLowerCase();
        const matched = combined.filter(
          (v) =>
            v.title.toLowerCase().includes(qLower) || v.channelName.toLowerCase().includes(qLower)
        );
        if (matched.length > 0) combined = matched;
      }
      provider = 'youtube-feed';
    }

    const seenIds = new Set<string>();
    const deduped = combined
      .filter((v) => {
        if (seenIds.has(v.videoId)) return false;
        seenIds.add(v.videoId);
        return true;
      })
      .sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0))
      .slice(0, 24);

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    sendJson(res, 200, {
      videos: deduped,
      provider,
      updatedAt: formatUpdatedLabel(),
      channel: channelFilter,
      keyConfigured: Boolean(ytApiKey),
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to load video news right now' });
  }
}
