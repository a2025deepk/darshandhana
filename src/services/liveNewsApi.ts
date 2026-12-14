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
  provider: 'copyright-free-disabled';
  updatedAt: string;
  channel: VideoNewsChannelId;
  keyConfigured: boolean;
}

const FALLBACK_PIXABAY_NEWS_PHOTOS: string[] = [
  'https://cdn.pixabay.com/photo/2015/06/19/21/24/avenue-815297_640.jpg',
  'https://cdn.pixabay.com/photo/2016/05/05/02/37/sunset-1373171_640.jpg',
  'https://cdn.pixabay.com/photo/2013/10/02/23/03/mountains-190055_640.jpg',
  'https://cdn.pixabay.com/photo/2018/01/14/23/12/nature-3082832_640.jpg',
  'https://cdn.pixabay.com/photo/2017/05/09/03/46/alberta-2297204_640.jpg',
  'https://cdn.pixabay.com/photo/2015/12/01/20/28/road-1072823_640.jpg',
  'https://cdn.pixabay.com/photo/2016/11/29/05/45/astronomy-1867616_640.jpg',
  'https://cdn.pixabay.com/photo/2016/11/29/04/19/ocean-1867285_640.jpg',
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

export function isValidGoogleNewsRssUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'news.google.com' &&
      parsed.pathname.startsWith('/rss')
    );
  } catch {
    return false;
  }
}

function stripTags(raw: unknown, maxLen = 220): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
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

async function fetchRss2JsonFallbackArticles(
  category: NewsCategory,
  lang: 'hi' | 'en',
  q?: string,
  customRssUrl?: string
): Promise<NewsArticle[]> {
  const hl = lang === 'hi' ? 'hi' : 'en-IN';
  const ceid = lang === 'hi' ? 'IN:hi' : 'IN:en';
  const topicMap: Record<NewsCategory, { hi: string; en: string }> = {
    top: { hi: '', en: '' },
    india: { hi: 'भारत समाचार', en: 'India news' },
    world: { hi: 'विश्व समाचार', en: 'World news' },
    sports: { hi: 'खेल समाचार', en: 'India sports news' },
    entertainment: { hi: 'मनोरंजन कला समाचार', en: 'India culture news' },
    business: { hi: 'बिजनेस बाजार समाचार', en: 'India business market' },
    technology: { hi: 'टेक्नोलॉजी मोबाइल समाचार', en: 'Technology AI mobile' },
    health: { hi: 'स्वास्थ्य समाचार', en: 'Health wellness India' },
    science: { hi: 'विज्ञान इसरो समाचार', en: 'Science ISRO space' },
  };
  const rssUrl =
    customRssUrl && isValidGoogleNewsRssUrl(customRssUrl)
      ? customRssUrl.trim()
      : q || category !== 'top'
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
      if (sepIdx > 14) {
        const suffix = fullTitle.slice(sepIdx + 3).trim();
        if (!source && suffix) source = suffix.slice(0, 60);
        cleanTitle = fullTitle.slice(0, sepIdx).trim();
      }
      if (!source) source = 'Google News';

      const pubDate = typeof item?.pubDate === 'string' ? item.pubDate : new Date().toISOString();
      const timeAgo = formatRelative(pubDate);
      out.push({
        id: `fb-rss-${category}-${i}-${cleanTitle.slice(0, 12)}`,
        title: cleanTitle,
        description: `${source} · ${timeAgo}`,
        source,
        url: safeUrl,
        imageUrl:
          sanitizeHttpUrl(item?.thumbnail) ||
          FALLBACK_PIXABAY_NEWS_PHOTOS[i % FALLBACK_PIXABAY_NEWS_PHOTOS.length],
        publishedAt: pubDate,
        timeAgo,
        category,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function fetchLiveNews(params: {
  category: NewsCategory;
  lang: 'hi' | 'en';
  q?: string;
  rssUrl?: string;
  force?: boolean;
}): Promise<LiveNewsResponse> {
  const qs = new URLSearchParams();
  qs.set('category', params.category);
  qs.set('lang', params.lang);
  if (params.q?.trim()) qs.set('q', params.q.trim().slice(0, 80));
  if (params.rssUrl?.trim() && isValidGoogleNewsRssUrl(params.rssUrl)) {
    qs.set('rssUrl', params.rssUrl.trim());
  }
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
          provider: 'live-rss',
          updatedAt: data.updatedAt || 'Just now',
          category: data.category || params.category,
          lang: data.lang === 'hi' ? 'hi' : 'en',
          keyConfigured: false,
        };
      }
    }
  } catch {
    // Fall through to resilient static-host fallback
  }

  const fallbackArticles = await fetchRss2JsonFallbackArticles(
    params.category,
    params.lang,
    params.q,
    params.rssUrl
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
  return {
    videos: [],
    provider: 'copyright-free-disabled',
    updatedAt: 'Copyright-Free Mode',
    channel: params.channel,
    keyConfigured: false,
  };
}
