import type { IncomingMessage, ServerResponse } from 'node:http';

type NewsCategory =
  | 'top'
  | 'jharkhand'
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
  'jharkhand',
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

function sanitizeGoogleNewsRssUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname.toLowerCase() !== 'news.google.com') return null;
    if (!parsed.pathname.startsWith('/rss')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function decodeXmlEntitiesDeep(input: string): string {
  let text = input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  for (let pass = 0; pass < 2; pass += 1) {
    text = text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : '';
      })
      .replace(/&#(\d+);/g, (_m, dec) => {
        const code = Number(dec);
        return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : '';
      });
  }
  return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function formatRelativeTime(isoOrRfc: string): string {
  const ms = Date.parse(isoOrRfc);
  if (!Number.isFinite(ms)) return 'Live';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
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

function formatOriginalFactBrief(
  category: NewsCategory,
  lang: 'hi' | 'en',
  source: string,
  publishedAt: string
): string {
  const catLabels: Record<NewsCategory, { hi: string; en: string }> = {
    top: { hi: 'प्रमुख खबर', en: 'Top Update' },
    jharkhand: { hi: 'झारखंड व क्षेत्रीय', en: 'Jharkhand & Regional' },
    india: { hi: 'भारत समाचार', en: 'India Desk' },
    world: { hi: 'अंतरराष्ट्रीय', en: 'World Desk' },
    sports: { hi: 'खेल समाचार', en: 'Sports Desk' },
    entertainment: { hi: 'कला व संस्कृति', en: 'Culture & Arts' },
    business: { hi: 'व्यापार व अर्थव्यवस्था', en: 'Business & Economy' },
    technology: { hi: 'टेक्नोलॉजी व डिजिटल', en: 'Tech & Digital' },
    health: { hi: 'स्वास्थ्य अपडेट', en: 'Health Update' },
    science: { hi: 'विज्ञान व अंतरिक्ष', en: 'Science & Space' },
  };
  const ms = Date.parse(publishedAt);
  const dateStamp = Number.isFinite(ms)
    ? new Date(ms).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : 'Today';
  const label = catLabels[category]?.[lang] || (lang === 'hi' ? 'ताजा अपडेट' : 'Live Update');
  return lang === 'hi'
    ? `${label} · रिपोर्ट: ${source} (${dateStamp}) · पूरी खबर मूल स्रोत पर पढ़ें।`
    : `${label} · Reported by ${source} (${dateStamp}) · Read full story at original source.`;
}

async function fetchFromLiveRss(
  category: NewsCategory,
  lang: 'hi' | 'en',
  query: string,
  customRssUrl?: string | null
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

  const feedUrl =
    customRssUrl ||
    (query || category !== 'top'
      ? `https://news.google.com/rss/search?q=${encodeURIComponent(
          query || topicMap[category][lang]
        )}&hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`
      : `https://news.google.com/rss?hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(feedUrl, {
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml',
        'User-Agent': 'Mozilla/5.0 (compatible; DarshanDhanaNews/1.0)',
      },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
    const articles: NewsArticle[] = [];
    let match: RegExpExecArray | null = null;
    let idx = 0;

    while ((match = itemRegex.exec(xml)) !== null && articles.length < 24) {
      const block = match[1];
      // Strictly extract ONLY headline, link, pubDate, and source — ZERO article body & ZERO website photos!
      const rawTitle = (block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
      const rawLink = (block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '';
      const rawPubDate = (block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';
      const rawSource = (block.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '';

      const fullTitle = decodeXmlEntitiesDeep(rawTitle).slice(0, 220);
      const safeUrl = sanitizeHttpUrl(decodeXmlEntitiesDeep(rawLink).slice(0, 600));
      if (!fullTitle || !safeUrl) continue;

      let source = decodeXmlEntitiesDeep(rawSource).slice(0, 60);
      let cleanTitle = fullTitle;
      const sepIdx = fullTitle.lastIndexOf(' - ');
      if (sepIdx > 14) {
        const suffix = fullTitle.slice(sepIdx + 3).trim();
        if (!source && suffix) source = suffix.slice(0, 60);
        cleanTitle = fullTitle.slice(0, sepIdx).trim();
      }
      if (!source) source = 'News Desk';

      const publishedAt = decodeXmlEntitiesDeep(rawPubDate).slice(0, 60) || new Date().toISOString();
      const timeAgo = formatRelativeTime(publishedAt);

      articles.push({
        id: `rss-${category}-${idx}-${Buffer.from(safeUrl).toString('base64url').slice(0, 12)}`,
        title: cleanTitle,
        description: formatOriginalFactBrief(category, lang, source, publishedAt),
        source,
        url: safeUrl,
        publishedAt,
        timeAgo,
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

    const rawRssUrl = getQueryParam(req, 'rssUrl').trim();
    let customRssUrl: string | null = null;
    if (rawRssUrl) {
      customRssUrl = sanitizeGoogleNewsRssUrl(rawRssUrl);
      if (!customRssUrl) {
        sendJson(res, 400, { error: 'Only https://news.google.com/rss links are supported.' });
        return;
      }
    }

    const articles = await fetchFromLiveRss(category, lang, query, customRssUrl);

    res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=360');
    sendJson(res, 200, {
      articles,
      provider: 'live-rss',
      updatedAt: formatUpdatedLabel(),
      category,
      lang,
      keyConfigured: false,
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to load live news right now' });
  }
}
