import type { IncomingMessage, ServerResponse } from 'node:http';

type NewsCategory =
  | 'top'
  | 'india'
  | 'world'
  | 'sports'
  | 'entertainment'
  | 'business'
  | 'technology'
  | 'health'
  | 'science';

interface NewsArticle {
  id: string;
  title: string;
  description: string;
  source: string;
  url: string;
  imageUrl?: string;
  publishedAt: string;
  timeAgo: string;
  category: NewsCategory;
}

type VercelReq = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (body: unknown) => void;
};

const ALLOWED_CATEGORIES = new Set<NewsCategory>([
  'top',
  'india',
  'world',
  'sports',
  'entertainment',
  'business',
  'technology',
  'health',
  'science',
]);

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

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

function stripHtmlToPlainText(raw: unknown, maxLen = 320): string {
  if (typeof raw !== 'string') return '';
  const decoded = decodeHtmlEntities(raw);
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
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

async function fetchFromNewsApi(
  category: NewsCategory,
  lang: 'hi' | 'en',
  query: string,
  apiKey: string
): Promise<NewsArticle[]> {
  const useSearch = Boolean(query) || lang === 'hi' || category === 'india' || category === 'world';
  const newsApiCat: Record<NewsCategory, string> = {
    top: 'general',
    india: 'general',
    world: 'general',
    sports: 'sports',
    entertainment: 'entertainment',
    business: 'business',
    technology: 'technology',
    health: 'health',
    science: 'science',
  };
  const topicKeywords: Record<NewsCategory, string> = {
    top: 'India breaking news',
    india: 'India OR Bharat OR Jharkhand OR Bihar OR Delhi',
    world: 'World international news',
    sports: 'India cricket OR sports',
    entertainment: 'Bollywood OR Indian cinema OR entertainment',
    business: 'India economy OR business OR market',
    technology: 'Technology OR AI OR mobile India',
    health: 'Health wellness India',
    science: 'Science ISRO space India',
  };

  const callEndpoint = async (endpointUrl: string): Promise<NewsArticle[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(endpointUrl, {
        headers: {
          'X-Api-Key': apiKey,
          Accept: 'application/json',
          'User-Agent': 'DarshanDhanaNews/1.0',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (data?.status !== 'ok' || !Array.isArray(data.articles)) return [];

      const out: NewsArticle[] = [];
      for (let i = 0; i < data.articles.length && out.length < 24; i += 1) {
        const item = data.articles[i];
        const title = stripHtmlToPlainText(item?.title, 200);
        const safeUrl = sanitizeHttpUrl(item?.url);
        if (!title || title === '[Removed]' || !safeUrl) continue;
        const desc = stripHtmlToPlainText(item?.description || item?.content || '', 260);
        const source = stripHtmlToPlainText(item?.source?.name || 'News Desk', 60) || 'News Desk';
        const publishedAt =
          typeof item?.publishedAt === 'string' ? item.publishedAt : new Date().toISOString();
        const imageUrl = sanitizeHttpUrl(item?.urlToImage);

        out.push({
          id: `na-${category}-${i}-${Buffer.from(safeUrl).toString('base64url').slice(0, 12)}`,
          title,
          description: desc || `${source} — Tap to read full news report.`,
          source,
          url: safeUrl,
          imageUrl,
          publishedAt,
          timeAgo: formatRelativeTime(publishedAt),
          category,
        });
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  if (!useSearch) {
    const topUrl = new URL('https://newsapi.org/v2/top-headlines');
    topUrl.searchParams.set('country', 'in');
    topUrl.searchParams.set('category', newsApiCat[category]);
    topUrl.searchParams.set('pageSize', '24');
    const topItems = await callEndpoint(topUrl.toString());
    if (topItems.length > 0) return topItems;
  }

  const evUrl = new URL('https://newsapi.org/v2/everything');
  evUrl.searchParams.set('q', query || topicKeywords[category]);
  evUrl.searchParams.set('sortBy', 'publishedAt');
  evUrl.searchParams.set('pageSize', '24');
  if (lang === 'en') evUrl.searchParams.set('language', 'en');
  return callEndpoint(evUrl.toString());
}

async function fetchFromLiveRss(
  category: NewsCategory,
  lang: 'hi' | 'en',
  query: string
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

  const feedUrl =
    query || category !== 'top'
      ? `https://news.google.com/rss/search?q=${encodeURIComponent(
          query || topicMap[category][lang]
        )}&hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`
      : `https://news.google.com/rss?hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(feedUrl, {
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml',
        'User-Agent': 'DarshanDhanaNews/1.0',
      },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    const articles: NewsArticle[] = [];
    let match: RegExpExecArray | null = null;
    let idx = 0;

    while ((match = itemRegex.exec(xml)) !== null && articles.length < 24) {
      const block = match[1];
      const rawTitle = (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
      const rawLink = (block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '';
      const rawPubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';
      const rawSource = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '';
      const rawDesc = (block.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || '';
      const rawMedia =
        (block.match(/<media:content[^>]+url=["']([^"']+)["']/i) || [])[1] ||
        (block.match(/<enclosure[^>]+url=["']([^"']+)["']/i) || [])[1] ||
        '';

      const fullTitle = stripHtmlToPlainText(rawTitle, 220);
      const safeUrl = sanitizeHttpUrl(stripHtmlToPlainText(rawLink, 500));
      if (!fullTitle || !safeUrl) continue;

      let source = stripHtmlToPlainText(rawSource, 60);
      let cleanTitle = fullTitle;
      const sepIdx = fullTitle.lastIndexOf(' - ');
      if (sepIdx > 18) {
        if (!source) source = fullTitle.slice(sepIdx + 3).trim().slice(0, 60);
        cleanTitle = fullTitle.slice(0, sepIdx).trim();
      }
      if (!source) source = 'DarshanDhana News Wire';

      const cleanDesc = stripHtmlToPlainText(rawDesc, 260);
      const publishedAt = stripHtmlToPlainText(rawPubDate, 60) || new Date().toISOString();
      const imageUrl = sanitizeHttpUrl(rawMedia);

      articles.push({
        id: `rss-${category}-${idx}-${Buffer.from(safeUrl).toString('base64url').slice(0, 12)}`,
        title: cleanTitle,
        description:
          cleanDesc && cleanDesc !== fullTitle
            ? cleanDesc
            : `${source} — Latest verified headline.`,
        source,
        url: safeUrl,
        imageUrl,
        publishedAt,
        timeAgo: formatRelativeTime(publishedAt),
        category,
      });
      idx += 1;
    }

    return articles;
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
    const rawCat = getQueryParam(req, 'category').trim().toLowerCase();
    const category: NewsCategory = ALLOWED_CATEGORIES.has(rawCat as NewsCategory)
      ? (rawCat as NewsCategory)
      : 'top';
    const lang: 'hi' | 'en' = getQueryParam(req, 'lang') === 'en' ? 'en' : 'hi';
    const query = getQueryParam(req, 'q')
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim()
      .slice(0, 80);

    const apiKey = (process.env.NEWS_API_KEY || '').trim();
    let articles: NewsArticle[] = [];
    let provider: 'newsapi' | 'live-rss' = 'live-rss';

    if (apiKey) {
      articles = await fetchFromNewsApi(category, lang, query, apiKey);
      if (articles.length > 0) provider = 'newsapi';
    }

    if (articles.length === 0) {
      articles = await fetchFromLiveRss(category, lang, query);
      provider = 'live-rss';
    }

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    sendJson(res, 200, {
      articles,
      provider,
      updatedAt: formatUpdatedLabel(),
      category,
      lang,
      keyConfigured: Boolean(apiKey),
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to load live news right now' });
  }
}
