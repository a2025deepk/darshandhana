import { YouTubeSectionId, YouTubeSectionItem } from '../types';

export interface YouTubeSectionResponse {
  items: YouTubeSectionItem[];
  section: YouTubeSectionId;
  sub: string;
  provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' | 'rss2json-fallback';
  keyConfigured: boolean;
}

const SAFE_YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const CLIENT_FALLBACK_CHANNELS: Record<
  YouTubeSectionId,
  Array<{ channelId: string; name: string; tag: string }>
> = {
  shorts: [
    { channelId: 'UCq-Fj5jknLsUf-MWSy4_brA', name: 'T-Series', tag: 'Short Reel' },
    { channelId: 'UCFFbwnve3yF62-tVXkTyHqg', name: 'Zee Music Company', tag: 'Short Reel' },
  ],
  movie_trailers: [
    { channelId: 'UCbTLwN10NoCU4WDzLf1JMOA', name: 'YRF', tag: 'Movie Trailer' },
    { channelId: 'UCKQKIY2YlI4L5Qgr7gqF1Ow', name: 'Dharma Productions', tag: 'Movie Trailer' },
  ],
  all_trailers: [
    { channelId: 'UCZSNzBgFub_WWil6TOTYwAg', name: 'Netflix India', tag: 'Web Series' },
    { channelId: 'UC4zWG9LccdWGUlF77LZ8toA', name: 'Prime Video India', tag: 'Trailer' },
  ],
  shayari: [
    { channelId: 'UC_A7K2dXFsTMAciGmnNxy-Q', name: 'Saregama Music', tag: 'Hindi Shayari' },
    { channelId: 'UCFFbwnve3yF62-tVXkTyHqg', name: 'Zee Music Company', tag: 'Hindi Kavita' },
  ],
};

function stripText(raw: unknown, maxLen = 165): string {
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
  if (!Number.isFinite(ms)) return 'Featured';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

async function fetchClientSectionFallback(
  section: YouTubeSectionId,
  sub: string
): Promise<YouTubeSectionResponse> {
  const channels = CLIENT_FALLBACK_CHANNELS[section];
  const batches = await Promise.all(
    channels.map(async (ch) => {
      try {
        const ytFeed = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
          ch.channelId
        )}`;
        const resp = await fetch(
          `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(ytFeed)}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!resp.ok) return [] as YouTubeSectionItem[];
        const data = await resp.json();
        if (!Array.isArray(data?.items)) return [] as YouTubeSectionItem[];

        const out: YouTubeSectionItem[] = [];
        for (const item of data.items.slice(0, 8)) {
          const videoId = extractYoutubeId(String(item?.link || item?.guid || ''));
          if (!videoId) continue;
          const title = stripText(item?.title, 165);
          if (!title) continue;
          const publishedAt =
            typeof item?.pubDate === 'string' ? item.pubDate : new Date().toISOString();
          out.push({
            id: `${section}-${videoId}`,
            videoId,
            title,
            channelName: ch.name,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            publishedAt,
            timeAgo: formatRelative(publishedAt),
            section,
            subTag: ch.tag,
            watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
        return out;
      } catch {
        return [] as YouTubeSectionItem[];
      }
    })
  );

  return {
    items: batches.flat().slice(0, 14),
    section,
    sub,
    provider: 'rss2json-fallback',
    keyConfigured: false,
  };
}

export async function fetchYouTubeSection(params: {
  section: YouTubeSectionId;
  sub?: string;
  q?: string;
  force?: boolean;
}): Promise<YouTubeSectionResponse> {
  const sub = (params.sub || 'all').trim().toLowerCase();
  const q = (params.q || '').trim().slice(0, 80);

  const search = new URLSearchParams();
  search.set('section', params.section);
  search.set('sub', sub);
  if (q) search.set('q', q);
  if (params.force) search.set('force', '1');

  try {
    const resp = await fetch(`/api/youtube/sections?${search.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const data = (await resp.json()) as YouTubeSectionResponse;
      if (Array.isArray(data?.items) && data.items.length > 0) {
        return data;
      }
    }
  } catch {
    // Fall through to client fallback
  }

  return fetchClientSectionFallback(params.section, sub);
}
