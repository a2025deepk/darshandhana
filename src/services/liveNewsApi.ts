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
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

function formatFactLine(lang: 'hi' | 'en', source: string, pubDate: string): string {
  const ms = Date.parse(pubDate);
  const stamp = Number.isFinite(ms)
    ? new Date(ms).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : 'Today';
  return lang === 'hi'
    ? `रिपोर्ट: ${source} (${stamp}) · पूरी खबर मूल स्रोत पर पढ़ें।`
    : `Reported by ${source} (${stamp}) · Read full story at original source.`;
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
    jharkhand: { hi: 'झारखंड रांची बिहार उत्तर प्रदेश समाचार', en: 'Jharkhand Ranchi Bihar UP news' },
    india: { hi: 'भारत समाचार ताजा खबर', en: 'India news latest' },
    world: { hi: 'विश्व समाचार अंतरराष्ट्रीय', en: 'World news latest' },
    sports: { hi: 'क्रिकेट खेल समाचार भारत', en: 'India cricket sports news' },
    entertainment: { hi: 'मनोरंजन कला संस्कृति समाचार', en: 'India culture arts news' },
    business: { hi: 'बिजनेस बाजार योजना समाचार', en: 'India business market economy' },
    technology: { hi: 'टेक्नोलॉजी डिजिटल मोबाइल एआई समाचार', en: 'Technology AI mobile digital India' },
    health: { hi: 'स्वास्थ्य मेडिकल समाचार भारत', en: 'Health wellness medical India' },
    science: { hi: 'विज्ञान इसरो अंतरिक्ष समाचार', en: 'Science ISRO space India' },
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
      if (!source) source = 'News Desk';

      const pubDate = typeof item?.pubDate === 'string' ? item.pubDate : new Date().toISOString();
      const timeAgo = formatRelative(pubDate);
      // Strictly headline + factual metadata only — ZERO copied articles or photos!
      out.push({
        id: `fb-rss-${category}-${i}-${cleanTitle.slice(0, 12)}`,
        title: cleanTitle,
        description: formatFactLine(lang, source, pubDate),
        source,
        url: safeUrl,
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
