import type { IncomingMessage, ServerResponse } from 'node:http';

type SongMood =
  | 'trending'
  | 'bollywood'
  | 'bhojpuri'
  | 'bhakti'
  | 'punjabi'
  | 'romantic'
  | 'old'
  | 'lofi'
  | 'party';

interface SongItem {
  id: string;
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  publishedAt: string;
  timeAgo: string;
  durationLabel?: string;
  mood: SongMood;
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

const MOOD_QUERY_MAP: Record<SongMood, string> = {
  trending: 'latest trending hindi songs 2025 official video',
  bollywood: 'latest bollywood hit songs official video',
  bhojpuri: 'latest bhojpuri hit songs official video',
  bhakti: 'hindi bhakti bhajan devotional songs',
  punjabi: 'latest punjabi hit songs official video',
  romantic: 'best romantic hindi songs arijit singh',
  old: 'evergreen old hindi songs kishore kumar lata mangeshkar',
  lofi: 'hindi lofi chill slow reverb songs',
  party: 'bollywood party dj dance hit songs',
};

const MUSIC_CHANNEL_FEEDS: Array<{
  channelId: string;
  name: string;
  moods: SongMood[];
}> = [
  {
    channelId: 'UCq-Fj5jknLsUf-MWSy4_brA',
    name: 'T-Series',
    moods: ['trending', 'bollywood', 'romantic', 'party', 'punjabi'],
  },
  {
    channelId: 'UCFFbwnve3yF62-tVXkTyHqg',
    name: 'Zee Music Company',
    moods: ['trending', 'bollywood', 'romantic', 'lofi'],
  },
  {
    channelId: 'UC56gTxNs4f9xZ7Pa2i5xNzg',
    name: 'Sony Music India',
    moods: ['trending', 'bollywood', 'romantic', 'party'],
  },
  {
    channelId: 'UC_A7K2dXFsTMAciGmnNxy-Q',
    name: 'Saregama Music',
    moods: ['old', 'bollywood', 'romantic'],
  },
  {
    channelId: 'UCJrDMFOdv1I2k8n9oK_V21w',
    name: 'Tips Official',
    moods: ['old', 'bollywood', 'party'],
  },
  {
    channelId: 'UC22nIfOTM7KLIQuFGMKzQbg',
    name: 'Wave Music',
    moods: ['bhojpuri', 'party'],
  },
  {
    channelId: 'UCaayLD9i5x4MmIoVZxXSv_g',
    name: 'T-Series Bhakti Sagar',
    moods: ['bhakti'],
  },
];

const ALLOWED_MOODS = new Set<SongMood>(Object.keys(MOOD_QUERY_MAP) as SongMood[]);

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

function stripHtmlToPlainText(raw: unknown, maxLen = 160): string {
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
  if (!Number.isFinite(ms)) return 'Music';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return `${Math.floor(diffDay / 30)}mo ago`;
}

async function fetchSongsViaYoutubeApi(
  searchQuery: string,
  mood: SongMood,
  apiKey: string
): Promise<SongItem[]> {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoCategoryId', '10');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('regionCode', 'IN');
  url.searchParams.set('maxResults', '18');
  url.searchParams.set('q', searchQuery);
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

    const items: SongItem[] = [];
    for (const raw of data.items) {
      const videoId = String(raw?.id?.videoId || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
      const title = stripHtmlToPlainText(raw?.snippet?.title || '', 160);
      if (!title) continue;
      const artist =
        stripHtmlToPlainText(raw?.snippet?.channelTitle || 'Music Channel', 70) ||
        'Music Channel';
      const publishedAt =
        typeof raw?.snippet?.publishedAt === 'string'
          ? raw.snippet.publishedAt
          : new Date().toISOString();
      const thumbRaw =
        raw?.snippet?.thumbnails?.high?.url ||
        raw?.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      items.push({
        id: `song-${videoId}`,
        videoId,
        title,
        artist,
        thumbnail:
          sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        publishedAt,
        timeAgo: formatRelativeTime(publishedAt),
        mood,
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

function collectVideoRenderers(node: unknown, out: Array<Record<string, unknown>>, limit = 20): void {
  if (!node || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= limit) break;
      collectVideoRenderers(item, out, limit);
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
      collectVideoRenderers(rec[key], out, limit);
    }
  }
}

function extractYtText(field: unknown): string {
  if (!field || typeof field !== 'object') return '';
  const rec = field as { simpleText?: string; runs?: Array<{ text?: string }> };
  if (typeof rec.simpleText === 'string') return rec.simpleText;
  if (Array.isArray(rec.runs)) {
    return rec.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

async function fetchSongsViaPublicYoutubeSearch(
  searchQuery: string,
  mood: SongMood
): Promise<SongItem[]> {
  const url = new URL('https://www.youtube.com/results');
  url.searchParams.set('search_query', searchQuery);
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
    collectVideoRenderers(parsed, renderers, 22);

    const items: SongItem[] = [];
    const seen = new Set<string>();
    for (const vr of renderers) {
      const videoId = String(vr.videoId || '').trim();
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);
      const title = stripHtmlToPlainText(extractYtText(vr.title), 160);
      if (!title) continue;
      const artist =
        stripHtmlToPlainText(
          extractYtText(vr.ownerText) || extractYtText(vr.longBylineText) || 'YouTube Music',
          70
        ) || 'YouTube Music';
      const durationLabel = stripHtmlToPlainText(extractYtText(vr.lengthText), 16) || undefined;
      const timeAgo =
        stripHtmlToPlainText(extractYtText(vr.publishedTimeText), 32) || 'Popular';

      items.push({
        id: `song-${videoId}`,
        videoId,
        title,
        artist,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        publishedAt: new Date().toISOString(),
        timeAgo,
        durationLabel,
        mood,
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return items.slice(0, 18);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSongsViaChannelAtomFeeds(
  mood: SongMood,
  userQuery: string
): Promise<SongItem[]> {
  const matchingChannels = MUSIC_CHANNEL_FEEDS.filter((ch) => ch.moods.includes(mood));
  const selected = (matchingChannels.length > 0 ? matchingChannels : MUSIC_CHANNEL_FEEDS).slice(
    0,
    3
  );

  const batches = await Promise.all(
    selected.map(async (ch) => {
      const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
        ch.channelId
      )}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(feedUrl, {
          headers: {
            Accept: 'application/atom+xml, application/xml, text/xml',
            'User-Agent': 'DarshanDhanaSongs/1.0',
          },
          signal: controller.signal,
        });
        if (!resp.ok) return [] as SongItem[];
        const xml = await resp.text();
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
        const out: SongItem[] = [];
        let match: RegExpExecArray | null = null;
        while ((match = entryRegex.exec(xml)) !== null && out.length < 8) {
          const block = match[1];
          const videoId = ((block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '').trim();
          if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
          const title = stripHtmlToPlainText(
            (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '',
            160
          );
          if (!title) continue;
          const publishedAt =
            stripHtmlToPlainText(
              (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '',
              60
            ) || new Date().toISOString();

          out.push({
            id: `song-${videoId}`,
            videoId,
            title,
            artist: ch.name,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            publishedAt,
            timeAgo: formatRelativeTime(publishedAt),
            mood,
            watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
        return out;
      } catch {
        return [] as SongItem[];
      } finally {
        clearTimeout(timer);
      }
    })
  );

  let combined = batches.flat();
  if (userQuery) {
    const qLower = userQuery.toLowerCase();
    const filtered = combined.filter(
      (s) => s.title.toLowerCase().includes(qLower) || s.artist.toLowerCase().includes(qLower)
    );
    if (filtered.length > 0) combined = filtered;
  }

  const seen = new Set<string>();
  return combined
    .filter((s) => {
      if (seen.has(s.videoId)) return false;
      seen.add(s.videoId);
      return true;
    })
    .slice(0, 18);
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const rawMood = getQueryParam(req, 'mood').trim().toLowerCase();
    const mood: SongMood = ALLOWED_MOODS.has(rawMood as SongMood)
      ? (rawMood as SongMood)
      : 'trending';
    const userQuery = getQueryParam(req, 'q')
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim()
      .slice(0, 80);

    const effectiveQuery = userQuery
      ? /song|gaana|gana|music|bhajan|audio|dj|lofi|remix|status|video/i.test(userQuery)
        ? userQuery
        : `${userQuery} song`
      : MOOD_QUERY_MAP[mood];

    const ytApiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    let songs: SongItem[] = [];
    let provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' = 'youtube-feed';

    if (ytApiKey) {
      songs = await fetchSongsViaYoutubeApi(effectiveQuery, mood, ytApiKey);
      if (songs.length > 0) provider = 'youtube-api';
    }

    if (songs.length === 0) {
      songs = await fetchSongsViaPublicYoutubeSearch(effectiveQuery, mood);
      if (songs.length > 0) provider = 'youtube-search';
    }

    if (songs.length === 0) {
      songs = await fetchSongsViaChannelAtomFeeds(mood, userQuery);
      provider = 'youtube-feed';
    }

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    sendJson(res, 200, {
      songs,
      provider,
      mood,
      query: userQuery,
      keyConfigured: Boolean(ytApiKey),
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to load songs right now' });
  }
}
