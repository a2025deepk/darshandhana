import { SongItem, SongMood } from '../types';

export interface LiveSongsResponse {
  songs: SongItem[];
  provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' | 'rss2json-fallback';
  mood: SongMood;
  query: string;
  keyConfigured: boolean;
}

const SAFE_YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const FALLBACK_MUSIC_CHANNELS: Array<{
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
    channelId: 'UC_A7K2dXFsTMAciGmnNxy-Q',
    name: 'Saregama Music',
    moods: ['old', 'bollywood'],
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

function stripText(raw: unknown, maxLen = 160): string {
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
  if (!Number.isFinite(ms)) return 'Music';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

async function fetchClientFallbackSongs(mood: SongMood, q: string): Promise<LiveSongsResponse> {
  const matched = FALLBACK_MUSIC_CHANNELS.filter((ch) => ch.moods.includes(mood));
  const selected = (matched.length > 0 ? matched : FALLBACK_MUSIC_CHANNELS).slice(0, 2);

  const batches = await Promise.all(
    selected.map(async (ch) => {
      try {
        const ytFeed = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
          ch.channelId
        )}`;
        const resp = await fetch(
          `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(ytFeed)}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!resp.ok) return [] as SongItem[];
        const data = await resp.json();
        if (!Array.isArray(data?.items)) return [] as SongItem[];

        const out: SongItem[] = [];
        for (const item of data.items.slice(0, 10)) {
          const videoId = extractYoutubeId(String(item?.link || item?.guid || ''));
          if (!videoId) continue;
          const title = stripText(item?.title, 160);
          if (!title) continue;
          const publishedAt =
            typeof item?.pubDate === 'string' ? item.pubDate : new Date().toISOString();
          out.push({
            id: `song-${videoId}`,
            videoId,
            title,
            artist: ch.name,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            publishedAt,
            timeAgo: formatRelative(publishedAt),
            mood,
            watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
        return out;
      } catch {
        return [] as SongItem[];
      }
    })
  );

  let songs = batches.flat();
  if (q.trim()) {
    const qLower = q.trim().toLowerCase();
    const filtered = songs.filter(
      (s) => s.title.toLowerCase().includes(qLower) || s.artist.toLowerCase().includes(qLower)
    );
    if (filtered.length > 0) songs = filtered;
  }

  return {
    songs,
    provider: 'rss2json-fallback',
    mood,
    query: q.trim(),
    keyConfigured: false,
  };
}

export async function searchLiveSongs(params: {
  q?: string;
  mood?: SongMood;
  force?: boolean;
}): Promise<LiveSongsResponse> {
  const mood: SongMood = params.mood ?? 'trending';
  const q = (params.q || '').trim().slice(0, 80);

  const search = new URLSearchParams();
  search.set('mood', mood);
  if (q) search.set('q', q);
  if (params.force) search.set('force', '1');

  try {
    const resp = await fetch(`/api/songs/search?${search.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const data = (await resp.json()) as LiveSongsResponse;
      if (Array.isArray(data?.songs) && data.songs.length > 0) {
        return data;
      }
    }
  } catch {
    // Fall through to browser-safe fallback
  }

  return fetchClientFallbackSongs(mood, q);
}
