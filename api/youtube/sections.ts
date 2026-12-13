import type { IncomingMessage, ServerResponse } from 'node:http';

type YouTubeSectionId = 'shorts' | 'movie_trailers' | 'all_trailers' | 'shayari';

interface YouTubeSectionItem {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  thumbnail: string;
  posterUrl: string;
  publishedAt: string;
  timeAgo: string;
  durationLabel?: string;
  section: YouTubeSectionId;
  subTag: string;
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

const SECTION_QUERIES: Record<YouTubeSectionId, Record<string, string>> = {
  shorts: {
    all: 'trending hindi youtube shorts reels entertainment #shorts',
    comedy: 'funny hindi comedy youtube shorts reels #shorts',
    dance: 'indian viral dance reels youtube shorts #shorts',
    motivation: 'hindi motivational status youtube shorts #shorts',
    facts: 'amazing facts hindi youtube shorts #shorts',
  },
  movie_trailers: {
    all: 'new bollywood hindi movie official trailer 2025 2026',
    bollywood: 'latest bollywood movie official trailer 2025 2026',
    south: 'new south indian hindi dubbed movie official trailer 2025',
    hollywood: 'new hollywood movie official hindi trailer 2025 2026',
  },
  all_trailers: {
    all: 'new hindi web series song game official trailer 2025',
    webseries: 'new hindi web series official trailer netflix prime hotstar 2025',
    song: 'new bollywood hindi song official teaser trailer 2025',
    game: 'new game official trailer GTA 6 BGMI PS5 PC 2025',
  },
  shayari: {
    all: 'best hindi shayari poem poetry status video',
    love: 'romantic love hindi shayari poetry video',
    sad: 'heart touching sad hindi shayari poetry video',
    motivational: 'motivational hindi shayari kavita poetry video',
    kavita: 'hindi kavita kavi sammelan poet shayari live',
  },
};

const ALLOWED_SECTIONS = new Set<YouTubeSectionId>([
  'shorts',
  'movie_trailers',
  'all_trailers',
  'shayari',
]);

const FALLBACK_FEEDS: Record<YouTubeSectionId, Array<{ channelId: string; name: string }>> = {
  shorts: [
    { channelId: 'UCq-Fj5jknLsUf-MWSy4_brA', name: 'T-Series' },
    { channelId: 'UCFFbwnve3yF62-tVXkTyHqg', name: 'Zee Music Company' },
  ],
  movie_trailers: [
    { channelId: 'UCbTLwN10NoCU4WDzLf1JMOA', name: 'YRF' },
    { channelId: 'UCKQKIY2YlI4L5Qgr7gqF1Ow', name: 'Dharma Productions' },
    { channelId: 'UCq-Fj5jknLsUf-MWSy4_brA', name: 'T-Series' },
  ],
  all_trailers: [
    { channelId: 'UCZSNzBgFub_WWil6TOTYwAg', name: 'Netflix India' },
    { channelId: 'UC4zWG9LccdWGUlF77LZ8toA', name: 'Prime Video India' },
    { channelId: 'UCq-Fj5jknLsUf-MWSy4_brA', name: 'T-Series' },
  ],
  shayari: [
    { channelId: 'UC_A7K2dXFsTMAciGmnNxy-Q', name: 'Saregama Music' },
    { channelId: 'UCFFbwnve3yF62-tVXkTyHqg', name: 'Zee Music Company' },
  ],
};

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

function stripHtmlToPlainText(raw: unknown, maxLen = 165): string {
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
  if (!Number.isFinite(ms)) return 'Featured';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return `${Math.floor(diffDay / 30)}mo ago`;
}

function inferSubTag(section: YouTubeSectionId, sub: string, title: string): string {
  const lower = title.toLowerCase();
  if (section === 'all_trailers') {
    if (sub === 'webseries' || /web series|season|netflix|prime|hotstar|jiocinema/i.test(lower)) {
      return 'Web Series';
    }
    if (sub === 'game' || /game|gameplay|ps5|xbox|gta|bgmi|free fire|pc trailer/i.test(lower)) {
      return 'Game Trailer';
    }
    if (sub === 'song' || /song|music|teaser|lyrical|album/i.test(lower)) {
      return 'Song Trailer';
    }
    return 'Trailer';
  }
  if (section === 'movie_trailers') {
    if (sub === 'south' || /south|telugu|tamil|kannada|malayalam|hindi dubbed/i.test(lower)) {
      return 'South Movie';
    }
    if (sub === 'hollywood' || /hollywood|marvel|dc|avengers/i.test(lower)) {
      return 'Hollywood';
    }
    return 'Movie Trailer';
  }
  if (section === 'shayari') {
    if (sub === 'love' || /love|ishq|mohabbat|pyar|romantic/i.test(lower)) return 'Love Shayari';
    if (sub === 'sad' || /sad|dard|bewafa|broken|judai/i.test(lower)) return 'Dard Shayari';
    if (sub === 'motivational' || /motivat|zindagi|safalta|inspire/i.test(lower)) {
      return 'Motivational';
    }
    if (sub === 'kavita' || /kavita|poem|poet|kavi|mushaira/i.test(lower)) return 'Hindi Kavita';
    return 'Hindi Shayari';
  }
  return sub !== 'all' ? `${sub.charAt(0).toUpperCase()}${sub.slice(1)} Short` : 'Short Reel';
}

async function fetchViaYoutubeApi(
  section: YouTubeSectionId,
  sub: string,
  query: string,
  apiKey: string
): Promise<YouTubeSectionItem[]> {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('regionCode', 'IN');
  url.searchParams.set('maxResults', '16');
  url.searchParams.set('q', query);
  if (section === 'shorts') {
    url.searchParams.set('videoDuration', 'short');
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

    const out: YouTubeSectionItem[] = [];
    for (const raw of data.items) {
      const videoId = String(raw?.id?.videoId || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
      const title = stripHtmlToPlainText(raw?.snippet?.title || '', 165);
      if (!title) continue;
      const channelName =
        stripHtmlToPlainText(raw?.snippet?.channelTitle || 'DarshanDhana TV', 64) ||
        'DarshanDhana TV';
      const publishedAt =
        typeof raw?.snippet?.publishedAt === 'string'
          ? raw.snippet.publishedAt
          : new Date().toISOString();
      const thumbRaw =
        raw?.snippet?.thumbnails?.high?.url ||
        raw?.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      out.push({
        id: `${section}-${videoId}`,
        videoId,
        title,
        channelName,
        thumbnail:
          sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        publishedAt,
        timeAgo: formatRelativeTime(publishedAt),
        durationLabel: section === 'shorts' ? '0:59' : undefined,
        section,
        subTag: inferSubTag(section, sub, title),
        watchUrl:
          section === 'shorts'
            ? `https://www.youtube.com/shorts/${videoId}`
            : `https://www.youtube.com/watch?v=${videoId}`,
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

async function fetchViaPublicYoutube(
  section: YouTubeSectionId,
  sub: string,
  query: string
): Promise<YouTubeSectionItem[]> {
  const url = new URL('https://www.youtube.com/results');
  url.searchParams.set('search_query', query);
  if (section === 'shorts') {
    // Filter for short videos (<4 min)
    url.searchParams.set('sp', 'EgIYAQ==');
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

    const out: YouTubeSectionItem[] = [];
    const seen = new Set<string>();
    for (const vr of renderers) {
      const videoId = String(vr.videoId || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);
      const title = stripHtmlToPlainText(extractText(vr.title), 165);
      if (!title) continue;
      const channelName =
        stripHtmlToPlainText(
          extractText(vr.ownerText) || extractText(vr.longBylineText) || 'YouTube',
          64
        ) || 'YouTube';
      const durationLabel =
        stripHtmlToPlainText(extractText(vr.lengthText), 16) ||
        (section === 'shorts' ? '0:59' : undefined);
      const timeAgo =
        stripHtmlToPlainText(extractText(vr.publishedTimeText), 32) || 'Popular';

      out.push({
        id: `${section}-${videoId}`,
        videoId,
        title,
        channelName,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        publishedAt: new Date().toISOString(),
        timeAgo,
        durationLabel,
        section,
        subTag: inferSubTag(section, sub, title),
        watchUrl:
          section === 'shorts'
            ? `https://www.youtube.com/shorts/${videoId}`
            : `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return out.slice(0, 16);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchViaAtomFeeds(
  section: YouTubeSectionId,
  sub: string
): Promise<YouTubeSectionItem[]> {
  const feeds = FALLBACK_FEEDS[section];
  const batches = await Promise.all(
    feeds.map(async (ch) => {
      const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
        ch.channelId
      )}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(feedUrl, {
          headers: {
            Accept: 'application/atom+xml, application/xml, text/xml',
            'User-Agent': 'DarshanDhanaSections/1.0',
          },
          signal: controller.signal,
        });
        if (!resp.ok) return [] as YouTubeSectionItem[];
        const xml = await resp.text();
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
        const items: YouTubeSectionItem[] = [];
        let match: RegExpExecArray | null = null;
        while ((match = entryRegex.exec(xml)) !== null && items.length < 8) {
          const block = match[1];
          const videoId = ((block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '').trim();
          if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
          const title = stripHtmlToPlainText(
            (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '',
            165
          );
          if (!title) continue;
          const publishedAt =
            stripHtmlToPlainText(
              (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '',
              60
            ) || new Date().toISOString();

          items.push({
            id: `${section}-${videoId}`,
            videoId,
            title,
            channelName: ch.name,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            publishedAt,
            timeAgo: formatRelativeTime(publishedAt),
            section,
            subTag: inferSubTag(section, sub, title),
            watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
        return items;
      } catch {
        return [] as YouTubeSectionItem[];
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const seen = new Set<string>();
  return batches
    .flat()
    .filter((item) => {
      if (seen.has(item.videoId)) return false;
      seen.add(item.videoId);
      return true;
    })
    .slice(0, 16);
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const rawSection = getQueryParam(req, 'section').trim().toLowerCase();
    const section: YouTubeSectionId = ALLOWED_SECTIONS.has(rawSection as YouTubeSectionId)
      ? (rawSection as YouTubeSectionId)
      : 'movie_trailers';
    const rawSub = getQueryParam(req, 'sub').trim().toLowerCase();
    const subMap = SECTION_QUERIES[section];
    const sub = Object.prototype.hasOwnProperty.call(subMap, rawSub) ? rawSub : 'all';
    const userQuery = getQueryParam(req, 'q')
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim()
      .slice(0, 80);

    const effectiveQuery = userQuery
      ? section === 'shorts'
        ? `${userQuery} #shorts`
        : section === 'movie_trailers'
          ? `${userQuery} official movie trailer`
          : section === 'all_trailers'
            ? `${userQuery} official trailer`
            : `${userQuery} hindi shayari poem`
      : subMap[sub];

    const ytApiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    let items: YouTubeSectionItem[] = [];
    let provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' = 'youtube-feed';

    if (ytApiKey) {
      items = await fetchViaYoutubeApi(section, sub, effectiveQuery, ytApiKey);
      if (items.length > 0) provider = 'youtube-api';
    }

    if (items.length === 0) {
      items = await fetchViaPublicYoutube(section, sub, effectiveQuery);
      if (items.length > 0) provider = 'youtube-search';
    }

    if (items.length === 0) {
      items = await fetchViaAtomFeeds(section, sub);
      provider = 'youtube-feed';
    }

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    sendJson(res, 200, {
      items,
      section,
      sub,
      provider,
      keyConfigured: Boolean(ytApiKey),
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to load YouTube section right now' });
  }
}
