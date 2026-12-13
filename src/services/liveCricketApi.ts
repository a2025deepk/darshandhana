import { LiveCricketMatch, LiveMatchFilter } from '../types';

export interface LiveCricketResponse {
  matches: LiveCricketMatch[];
  provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' | 'rss2json-fallback';
  filter: LiveMatchFilter;
  keyConfigured: boolean;
}

const SAFE_YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const FALLBACK_CRICKET_CHANNELS: Array<{ channelId: string; name: string }> = [
  { channelId: 'UCkBY0aHJP9BwjZ_EayrSARw', name: 'Cricket Australia' },
  { channelId: 'UCVXCo0W9pk2dDkEBNLhTt7A', name: 'Sports Tak' },
];

function stripText(raw: unknown, maxLen = 170): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function extractYoutubeId(raw: string): string | null {
  const m = raw.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] && SAFE_YT_ID_RE.test(m[1]) ? m[1] : null;
}

function formatRelative(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Match';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

async function fetchClientCricketFallback(filter: LiveMatchFilter): Promise<LiveCricketResponse> {
  const batches = await Promise.all(
    FALLBACK_CRICKET_CHANNELS.map(async (ch) => {
      try {
        const ytFeed = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
          ch.channelId
        )}`;
        const resp = await fetch(
          `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(ytFeed)}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!resp.ok) return [] as LiveCricketMatch[];
        const data = await resp.json();
        if (!Array.isArray(data?.items)) return [] as LiveCricketMatch[];

        const out: LiveCricketMatch[] = [];
        for (const item of data.items.slice(0, 8)) {
          const videoId = extractYoutubeId(String(item?.link || item?.guid || ''));
          if (!videoId) continue;
          const title = stripText(item?.title, 170);
          if (!title) continue;
          const publishedAt =
            typeof item?.pubDate === 'string' ? item.pubDate : new Date().toISOString();
          const isLive = /\blive\b/i.test(title);
          out.push({
            id: `cricket-${videoId}`,
            videoId,
            title,
            channelName: ch.name,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            isLive,
            publishedAt,
            timeAgo: isLive ? 'LIVE NOW' : formatRelative(publishedAt),
            filter,
            watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
        return out;
      } catch {
        return [] as LiveCricketMatch[];
      }
    })
  );

  return {
    matches: batches.flat().slice(0, 12),
    provider: 'rss2json-fallback',
    filter,
    keyConfigured: false,
  };
}

export async function fetchLiveCricketMatches(params?: {
  filter?: LiveMatchFilter;
  q?: string;
  force?: boolean;
}): Promise<LiveCricketResponse> {
  const filter: LiveMatchFilter = params?.filter ?? 'all';
  const q = (params?.q || '').trim().slice(0, 80);

  const search = new URLSearchParams();
  search.set('filter', filter);
  if (q) search.set('q', q);
  if (params?.force) search.set('force', '1');

  try {
    const resp = await fetch(`/api/cricket/live?${search.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const data = (await resp.json()) as LiveCricketResponse;
      if (Array.isArray(data?.matches) && data.matches.length > 0) {
        return data;
      }
    }
  } catch {
    // Fall through to client fallback
  }

  return fetchClientCricketFallback(filter);
}
