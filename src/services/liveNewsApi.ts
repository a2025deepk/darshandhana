import { NewsArticle, NewsCategory, NewsVideoItem, VideoNewsChannelId } from '../types';

export interface LiveNewsResponse {
  articles: NewsArticle[];
  provider: 'newsapi' | 'live-rss';
  updatedAt: string;
  category: NewsCategory;
  lang: 'hi' | 'en';
  keyConfigured: boolean;
}

export interface LiveNewsVideosResponse {
  videos: NewsVideoItem[];
  provider: 'youtube-api' | 'youtube-feed';
  updatedAt: string;
  channel: VideoNewsChannelId;
  keyConfigured: boolean;
}

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const CLIENT_NEWS_CHANNELS: Array<{
  key: Exclude<VideoNewsChannelId, 'all'>;
  channelId: string;
  displayName: string;
  lang: 'hi' | 'en';
}> = [
  { key: 'aajtak', channelId: 'UCt4t-jeY85JegMlZ-E5UWtA', displayName: 'Aaj Tak', lang: 'hi' },
  { key: 'abp', channelId: 'UCRWFSbif-RFENbBrSiez1DA', displayName: 'ABP News', lang: 'hi' },
  { key: 'ndtv', channelId: 'UC9CYT9gSNLevX5ey2_6CK0Q', displayName: 'NDTV India', lang: 'hi' },
  { key: 'ndtv', channelId: 'UCZFMm1mMw0F81Z37aaEzTUA', displayName: 'NDTV 24x7', lang: 'en' },
];

function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function stripTags(raw: unknown, maxLen = 220): string {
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

function formatRelative(dateStr: string): string {
  const ms = Date.parse(dateStr);
  if (!Number.isFinite(ms)) return 'Live';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function extractYoutubeIdFromLink(rawLink: string): string | null {
  try {
    const parsed = new URL(rawLink);
    const vParam = parsed.searchParams.get('v');
    if (vParam && YOUTUBE_VIDEO_ID_RE.test(vParam)) return vParam;
    const parts = parsed.pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    if (YOUTUBE_VIDEO_ID_RE.test(last)) return last;
    return null;
  } catch {
    return null;
  }
}

async function fetchRss2JsonFallbackArticles(
  category: NewsCategory,
  lang: 'hi' | 'en',
  q?: string
): Promise<NewsArticle[]> {
  const hl = lang === 'hi' ? 'hi' : 'en-IN';
  const ceid = lang === 'hi' ? 'IN:hi' : 'IN:en';
  const topicMap: Record<NewsCategory, { hi: string; en: string }> = {
    top: { hi: '', en: '' },
    india: { hi: 'भारत समाचार', en: 'India news' },
    world: { hi: 'विश्व समाचार', en: 'World news' },
    sports: { hi: 'क्रिकेट खेल समाचार', en: 'India cricket sports' },
    entertainment: { hi: 'बॉलीवुड मनोरंजन समाचार', en: 'Bollywood entertainment' },
    business: { hi: 'बिजनेस बाजार समाचार', en: 'India business market' },
    technology: { hi: 'टेक्नोलॉजी मोबाइल समाचार', en: 'Technology AI mobile' },
    health: { hi: 'स्वास्थ्य समाचार', en: 'Health wellness India' },
    science: { hi: 'विज्ञान इसरो समाचार', en: 'Science ISRO space' },
  };
  const rssUrl =
    q || category !== 'top'
      ? `https://news.google.com/rss/search?q=${encodeURIComponent(
          q || topicMap[category][lang]
        )}&hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`
      : `https://news.google.com/rss?hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`;

  try {
    const res = await fetch(
      `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (data?.status !== 'ok' || !Array.isArray(data.items)) return [];

    const out: NewsArticle[] = [];
    for (let i = 0; i < data.items.length && out.length < 20; i += 1) {
      const item = data.items[i];
      const fullTitle = stripTags(item?.title, 220);
      const safeUrl = sanitizeHttpUrl(item?.link);
      if (!fullTitle || !safeUrl) continue;

      let source = stripTags(item?.author, 60);
      let cleanTitle = fullTitle;
      const sepIdx = fullTitle.lastIndexOf(' - ');
      if (sepIdx > 18) {
        if (!source) source = fullTitle.slice(sepIdx + 3).trim().slice(0, 60);
        cleanTitle = fullTitle.slice(0, sepIdx).trim();
      }
      if (!source) source = 'DarshanDhana News';

      const pubDate = typeof item?.pubDate === 'string' ? item.pubDate : new Date().toISOString();
      out.push({
        id: `fb-rss-${category}-${i}-${cleanTitle.slice(0, 12)}`,
        title: cleanTitle,
        description: stripTags(item?.description, 240) || `${source} — Latest headline.`,
        source,
        url: safeUrl,
        imageUrl: sanitizeHttpUrl(item?.thumbnail),
        publishedAt: pubDate,
        timeAgo: formatRelative(pubDate),
        category,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchRss2JsonFallbackVideos(
  channel: VideoNewsChannelId,
  lang: 'hi' | 'en',
  q?: string
): Promise<NewsVideoItem[]> {
  const selected = CLIENT_NEWS_CHANNELS.filter((ch) => {
    if (channel !== 'all' && ch.key !== channel) return false;
    if (ch.key === 'ndtv') return lang === 'en' ? ch.lang === 'en' : ch.lang === 'hi';
    return true;
  });

  const batches = await Promise.all(
    selected.map(async (ch) => {
      const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${ch.channelId}`;
      try {
        const res = await fetch(
          `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`
        );
        if (!res.ok) return [] as NewsVideoItem[];
        const data = await res.json();
        if (data?.status !== 'ok' || !Array.isArray(data.items)) return [] as NewsVideoItem[];

        const out: NewsVideoItem[] = [];
        for (const item of data.items.slice(0, 8)) {
          const videoId = extractYoutubeIdFromLink(String(item?.link || ''));
          if (!videoId) continue;
          const title = stripTags(item?.title, 180);
          if (!title) continue;
          const pubDate =
            typeof item?.pubDate === 'string' ? item.pubDate : new Date().toISOString();
          out.push({
            id: `ytv-${ch.key}-${videoId}`,
            videoId,
            title,
            channelKey: ch.key,
            channelName: ch.displayName,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            publishedAt: pubDate,
            timeAgo: formatRelative(pubDate),
            watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
        return out;
      } catch {
        return [] as NewsVideoItem[];
      }
    })
  );

  let combined = batches.flat();
  if (q?.trim()) {
    const qLow = q.trim().toLowerCase();
    const matched = combined.filter(
      (v) => v.title.toLowerCase().includes(qLow) || v.channelName.toLowerCase().includes(qLow)
    );
    if (matched.length > 0) combined = matched;
  }

  const seen = new Set<string>();
  return combined
    .filter((v) => {
      if (seen.has(v.videoId)) return false;
      seen.add(v.videoId);
      return true;
    })
    .sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0))
    .slice(0, 24);
}

export async function fetchLiveNews(params: {
  category: NewsCategory;
  lang: 'hi' | 'en';
  q?: string;
  force?: boolean;
}): Promise<LiveNewsResponse> {
  const qs = new URLSearchParams();
  qs.set('category', params.category);
  qs.set('lang', params.lang);
  if (params.q?.trim()) qs.set('q', params.q.trim().slice(0, 80));
  if (params.force) qs.set('force', '1');

  try {
    const res = await fetch(`/api/news/live?${qs.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as LiveNewsResponse;
      if (Array.isArray(data.articles) && data.articles.length > 0) {
        return {
          articles: data.articles,
          provider: data.provider === 'newsapi' ? 'newsapi' : 'live-rss',
          updatedAt: data.updatedAt || 'Just now',
          category: data.category || params.category,
          lang: data.lang === 'hi' ? 'hi' : 'en',
          keyConfigured: Boolean(data.keyConfigured),
        };
      }
    }
  } catch {
    // Fall through to resilient static-host fallback
  }

  const fallbackArticles = await fetchRss2JsonFallbackArticles(
    params.category,
    params.lang,
    params.q
  );
  return {
    articles: fallbackArticles,
    provider: 'live-rss',
    updatedAt: 'Live',
    category: params.category,
    lang: params.lang,
    keyConfigured: false,
  };
}

export async function fetchLiveNewsVideos(params: {
  channel: VideoNewsChannelId;
  lang: 'hi' | 'en';
  q?: string;
  force?: boolean;
}): Promise<LiveNewsVideosResponse> {
  const qs = new URLSearchParams();
  qs.set('channel', params.channel);
  qs.set('lang', params.lang);
  if (params.q?.trim()) qs.set('q', params.q.trim().slice(0, 80));
  if (params.force) qs.set('force', '1');

  try {
    const res = await fetch(`/api/news/videos?${qs.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as LiveNewsVideosResponse;
      if (Array.isArray(data.videos) && data.videos.length > 0) {
        return {
          videos: data.videos,
          provider: data.provider === 'youtube-api' ? 'youtube-api' : 'youtube-feed',
          updatedAt: data.updatedAt || 'Just now',
          channel: data.channel || params.channel,
          keyConfigured: Boolean(data.keyConfigured),
        };
      }
    }
  } catch {
    // Fall through to resilient static-host fallback
  }

  const fallbackVideos = await fetchRss2JsonFallbackVideos(
    params.channel,
    params.lang,
    params.q
  );
  return {
    videos: fallbackVideos,
    provider: 'youtube-feed',
    updatedAt: 'Live',
    channel: params.channel,
    keyConfigured: false,
  };
}
