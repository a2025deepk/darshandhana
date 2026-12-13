import type { IncomingMessage, ServerResponse } from 'node:http';

type LiveMatchFilter = 'all' | 'india' | 't20' | 'highlights';

interface LiveCricketMatch {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  thumbnail: string;
  isLive: boolean;
  publishedAt: string;
  timeAgo: string;
  filter: LiveMatchFilter;
  watchUrl: string;
}

type VercelReq = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (body: unknown) => void;
};

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const FILTER_QUERY_MAP: Record<LiveMatchFilter, { liveQ: string; fallbackQ: string }> = {
  all: {
    liveQ: 'live cricket match today stream',
    fallbackQ: 'cricket match today live highlights india',
  },
  india: {
    liveQ: 'india live cricket match today',
    fallbackQ: 'team india cricket match highlights today',
  },
  t20: {
    liveQ: 'IPL T20 live cricket match today',
    fallbackQ: 'IPL T20 cricket match highlights',
  },
  highlights: {
    liveQ: 'cricket match highlights today official',
    fallbackQ: 'india cricket match highlights 2025',
  },
};

const CRICKET_CHANNEL_FEEDS: Array<{ channelId: string; name: string }> = [
  { channelId: 'UCt2JXfkxjWO7b2M5X61l_9Q', name: 'ICC Cricket' },
  { channelId: 'UCkBY0aHJP9BwjZ_EayrSARw', name: 'Cricket Australia' },
  { channelId: 'UCz1D0n02ig3t2i4x5j7Z6qA', name: 'England & Wales Cricket' },
  { channelId: 'UCVXCo0W9pk2dDkEBNLhTt7A', name: 'Sports Tak' },
];

const ALLOWED_FILTERS = new Set<LiveMatchFilter>(['all', 'india', 't20', 'highlights']);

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

function stripHtmlToPlainText(raw: unknown, maxLen = 170): string {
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

async function fetchCricketViaYoutubeApi(
  query: string,
  filter: LiveMatchFilter,
  apiKey: string,
  liveOnly: boolean
): Promise<LiveCricketMatch[]> {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('regionCode', 'IN');
  url.searchParams.set('maxResults', '14');
  url.searchParams.set('q', query);
  if (liveOnly) {
    url.searchParams.set('eventType', 'live');
  } else {
    url.searchParams.set('order', 'date');
  }
  url.searchParams.set('key', apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!Array.isArray(data?.items)) return [];

    const out: LiveCricketMatch[] = [];
    for (const raw of data.items) {
      const videoId = String(raw?.id?.videoId || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
      const title = stripHtmlToPlainText(raw?.snippet?.title || '', 170);
      if (!title) continue;
      const channelName =
        stripHtmlToPlainText(raw?.snippet?.channelTitle || 'Cricket Live', 64) || 'Cricket Live';
      const publishedAt =
        typeof raw?.snippet?.publishedAt === 'string'
          ? raw.snippet.publishedAt
          : new Date().toISOString();
      const thumbRaw =
        raw?.snippet?.thumbnails?.high?.url ||
        raw?.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const isLive =
        liveOnly ||
        raw?.snippet?.liveBroadcastContent === 'live' ||
        /\blive\b/i.test(title);

      out.push({
        id: `cricket-${videoId}`,
        videoId,
        title,
        channelName,
        thumbnail:
          sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        isLive,
        publishedAt,
        timeAgo: isLive ? 'LIVE NOW' : formatRelativeTime(publishedAt),
        filter,
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function collectRenderers(node: unknown, out: Array<Record<string, unknown>>, limit = 20): void {
  if (!node || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= limit) break;
      collectRenderers(item, out, limit);
    }
    return;
  }
  if (typeof node === 'object') {
    const rec = node as Record<string, unknown>;
    if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
      out.push(rec.videoRenderer as Record<string, unknown>);
      if (out.length >= limit) return;
    }
    for (const key of Object.keys(rec)) {
      if (out.length >= limit) break;
      if (key === 'videoRenderer') continue;
      collectRenderers(rec[key], out, limit);
    }
  }
}

function extractText(field: unknown): string {
  if (!field || typeof field !== 'object') return '';
  const rec = field as { simpleText?: string; runs?: Array<{ text?: string }> };
  if (typeof rec.simpleText === 'string') return rec.simpleText;
  if (Array.isArray(rec.runs)) {
    return rec.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

function rendererHasLiveBadge(vr: Record<string, unknown>): boolean {
  const badges = vr.badges;
  if (Array.isArray(badges)) {
    for (const b of badges) {
      const style = (b as { metadataBadgeRenderer?: { style?: string; label?: string } })
        ?.metadataBadgeRenderer;
      if (
        style?.style === 'BADGE_STYLE_TYPE_LIVE_NOW' ||
        String(style?.label || '').toUpperCase() === 'LIVE'
      ) {
        return true;
      }
    }
  }
  const overlays = vr.thumbnailOverlays;
  if (Array.isArray(overlays)) {
    for (const o of overlays) {
      const style = (o as { thumbnailOverlayTimeStatusRenderer?: { style?: string } })
        ?.thumbnailOverlayTimeStatusRenderer?.style;
      if (style === 'LIVE') return true;
    }
  }
  return false;
}

async function fetchCricketViaPublicYoutube(
  query: string,
  filter: LiveMatchFilter,
  liveOnly: boolean
): Promise<LiveCricketMatch[]> {
  const url = new URL('https://www.youtube.com/results');
  url.searchParams.set('search_query', query);
  if (liveOnly) {
    url.searchParams.set('sp', 'EgJAAQ==');
  }
  url.searchParams.set('hl', 'en');
  url.searchParams.set('gl', 'IN');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const resp = await fetch(url.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
      },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const html = await resp.text();
    const marker = 'var ytInitialData = ';
    const startIdx = html.indexOf(marker);
    if (startIdx < 0) return [];
    const jsonStart = startIdx + marker.length;
    const endIdx = html.indexOf(';</script>', jsonStart);
    if (endIdx < 0) return [];

    const parsed = JSON.parse(html.slice(jsonStart, endIdx));
    const renderers: Array<Record<string, unknown>> = [];
    collectRenderers(parsed, renderers, 20);

    const items: LiveCricketMatch[] = [];
    const seen = new Set<string>();
    for (const vr of renderers) {
      const videoId = String(vr.videoId || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);
      const title = stripHtmlToPlainText(extractText(vr.title), 170);
      if (!title) continue;
      const channelName =
        stripHtmlToPlainText(
          extractText(vr.ownerText) || extractText(vr.longBylineText) || 'Cricket Live',
          64
        ) || 'Cricket Live';
      const isLive = liveOnly || rendererHasLiveBadge(vr);
      const timeAgo = isLive
        ? 'LIVE NOW'
        : stripHtmlToPlainText(extractText(vr.publishedTimeText), 32) || 'Match';

      items.push({
        id: `cricket-${videoId}`,
        videoId,
        title,
        channelName,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        isLive,
        publishedAt: new Date().toISOString(),
        timeAgo,
        filter,
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return items.slice(0, 14);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCricketViaAtomFeeds(filter: LiveMatchFilter): Promise<LiveCricketMatch[]> {
  const batches = await Promise.all(
    CRICKET_CHANNEL_FEEDS.map(async (ch) => {
      const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
        ch.channelId
      )}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(feedUrl, {
          headers: {
            Accept: 'application/atom+xml, application/xml, text/xml',
            'User-Agent': 'DarshanDhanaCricket/1.0',
          },
          signal: controller.signal,
        });
        if (!resp.ok) return [] as LiveCricketMatch[];
        const xml = await resp.text();
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
        const out: LiveCricketMatch[] = [];
        let match: RegExpExecArray | null = null;
        while ((match = entryRegex.exec(xml)) !== null && out.length < 6) {
          const block = match[1];
          const videoId = ((block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '').trim();
          if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
          const title = stripHtmlToPlainText(
            (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '',
            170
          );
          if (!title) continue;
          const publishedAt =
            stripHtmlToPlainText(
              (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '',
              60
            ) || new Date().toISOString();
          const isLive = /\blive\b/i.test(title);
          out.push({
            id: `cricket-${videoId}`,
            videoId,
            title,
            channelName: ch.name,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            isLive,
            publishedAt,
            timeAgo: isLive ? 'LIVE NOW' : formatRelativeTime(publishedAt),
            filter,
            watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
        return out;
      } catch {
        return [] as LiveCricketMatch[];
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const seen = new Set<string>();
  return batches
    .flat()
    .filter((m) => {
      if (seen.has(m.videoId)) return false;
      seen.add(m.videoId);
      return true;
    })
    .slice(0, 14);
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const rawFilter = getQueryParam(req, 'filter').trim().toLowerCase();
    const filter: LiveMatchFilter = ALLOWED_FILTERS.has(rawFilter as LiveMatchFilter)
      ? (rawFilter as LiveMatchFilter)
      : 'all';
    const userQuery = getQueryParam(req, 'q')
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim()
      .slice(0, 80);

    const wantLive = filter !== 'highlights';
    const liveQuery = userQuery ? `${userQuery} live cricket match` : FILTER_QUERY_MAP[filter].liveQ;
    const fallbackQuery = userQuery
      ? `${userQuery} cricket match highlights`
      : FILTER_QUERY_MAP[filter].fallbackQ;

    const ytApiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    let matches: LiveCricketMatch[] = [];
    let provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' = 'youtube-feed';

    if (ytApiKey) {
      matches = await fetchCricketViaYoutubeApi(liveQuery, filter, ytApiKey, wantLive);
      if (matches.length < 4) {
        const extra = await fetchCricketViaYoutubeApi(fallbackQuery, filter, ytApiKey, false);
        const seen = new Set(matches.map((m) => m.videoId));
        for (const item of extra) {
          if (!seen.has(item.videoId)) {
            seen.add(item.videoId);
            matches.push(item);
          }
        }
      }
      if (matches.length > 0) provider = 'youtube-api';
    }

    if (matches.length === 0) {
      matches = await fetchCricketViaPublicYoutube(liveQuery, filter, wantLive);
      if (matches.length < 4) {
        const extra = await fetchCricketViaPublicYoutube(fallbackQuery, filter, false);
        const seen = new Set(matches.map((m) => m.videoId));
        for (const item of extra) {
          if (!seen.has(item.videoId)) {
            seen.add(item.videoId);
            matches.push(item);
          }
        }
      }
      if (matches.length > 0) provider = 'youtube-search';
    }

    if (matches.length === 0) {
      matches = await fetchCricketViaAtomFeeds(filter);
      provider = 'youtube-feed';
    }

    // Prioritize true LIVE streams at the front
    matches.sort((a, b) => Number(b.isLive) - Number(a.isLive));

    res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=360');
    sendJson(res, 200, {
      matches: matches.slice(0, 14),
      provider,
      filter,
      keyConfigured: Boolean(ytApiKey),
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to load live cricket matches right now' });
  }
}
