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

const VERIFIED_NEWS_PHOTOS: Record<NewsCategory, string[]> = {
  top: [
    'https://cdn.pixabay.com/photo/2015/06/19/21/24/avenue-815297_640.jpg',
    'https://cdn.pixabay.com/photo/2016/05/05/02/37/sunset-1373171_640.jpg',
    'https://cdn.pixabay.com/photo/2013/10/02/23/03/mountains-190055_640.jpg',
    'https://cdn.pixabay.com/photo/2018/01/14/23/12/nature-3082832_640.jpg',
    'https://cdn.pixabay.com/photo/2017/05/09/03/46/alberta-2297204_640.jpg',
    'https://cdn.pixabay.com/photo/2015/12/01/20/28/road-1072823_640.jpg',
  ],
  india: [
    'https://cdn.pixabay.com/photo/2016/05/05/02/37/sunset-1373171_640.jpg',
    'https://cdn.pixabay.com/photo/2015/07/09/22/45/tree-838667_640.jpg',
    'https://cdn.pixabay.com/photo/2016/11/14/04/45/elephant-1822636_640.jpg',
    'https://cdn.pixabay.com/photo/2014/02/27/16/10/flowers-276014_640.jpg',
  ],
  world: [
    'https://cdn.pixabay.com/photo/2017/05/09/03/46/alberta-2297204_640.jpg',
    'https://cdn.pixabay.com/photo/2016/11/29/04/19/ocean-1867285_640.jpg',
    'https://cdn.pixabay.com/photo/2016/10/22/17/46/mountains-1761292_640.jpg',
    'https://cdn.pixabay.com/photo/2017/01/20/00/30/maldives-1993704_640.jpg',
  ],
  sports: [
    'https://cdn.pixabay.com/photo/2015/12/01/20/28/road-1072823_640.jpg',
    'https://cdn.pixabay.com/photo/2018/08/14/13/23/ocean-3605547_640.jpg',
    'https://cdn.pixabay.com/photo/2013/10/02/23/03/mountains-190055_640.jpg',
  ],
  entertainment: [
    'https://cdn.pixabay.com/photo/2017/02/08/17/24/fantasy-2049567_640.jpg',
    'https://cdn.pixabay.com/photo/2017/09/03/17/26/woman-2711279_640.jpg',
    'https://cdn.pixabay.com/photo/2016/05/05/02/37/sunset-1373171_640.jpg',
  ],
  business: [
    'https://cdn.pixabay.com/photo/2015/06/19/21/24/avenue-815297_640.jpg',
    'https://cdn.pixabay.com/photo/2016/11/23/13/48/beach-1852945_640.jpg',
    'https://cdn.pixabay.com/photo/2015/12/01/20/28/road-1072823_640.jpg',
  ],
  technology: [
    'https://cdn.pixabay.com/photo/2016/11/29/05/45/astronomy-1867616_640.jpg',
    'https://cdn.pixabay.com/photo/2017/08/30/01/05/milky-way-2695569_640.jpg',
    'https://cdn.pixabay.com/photo/2017/02/08/17/24/fantasy-2049567_640.jpg',
  ],
  health: [
    'https://cdn.pixabay.com/photo/2014/09/14/18/04/dandelion-445228_640.jpg',
    'https://cdn.pixabay.com/photo/2018/01/14/23/12/nature-3082832_640.jpg',
    'https://cdn.pixabay.com/photo/2014/02/27/16/10/flowers-276014_640.jpg',
  ],
  science: [
    'https://cdn.pixabay.com/photo/2017/08/30/01/05/milky-way-2695569_640.jpg',
    'https://cdn.pixabay.com/photo/2016/11/29/05/45/astronomy-1867616_640.jpg',
    'https://cdn.pixabay.com/photo/2016/11/29/04/19/ocean-1867285_640.jpg',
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
    india: { hi: 'भारत समाचार', en: 'India news' },
    world: { hi: 'विश्व समाचार', en: 'World news' },
    sports: { hi: 'क्रिकेट खेल समाचार', en: 'India cricket sports' },
    entertainment: { hi: 'मनोरंजन कला समाचार', en: 'India culture entertainment' },
    business: { hi: 'बिजनेस बाजार समाचार', en: 'India business market' },
    technology: { hi: 'टेक्नोलॉजी मोबाइल समाचार', en: 'Technology AI mobile' },
    health: { hi: 'स्वास्थ्य समाचार', en: 'Health wellness India' },
    science: { hi: 'विज्ञान इसरो समाचार', en: 'Science ISRO space' },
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

    const photoPool = VERIFIED_NEWS_PHOTOS[category] || VERIFIED_NEWS_PHOTOS.top;

    while ((match = itemRegex.exec(xml)) !== null && articles.length < 24) {
      const block = match[1];
      // Extract ONLY title, link, pubDate, and source — zero raw HTML/XML code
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
      if (!source) source = 'Google News';

      const publishedAt = decodeXmlEntitiesDeep(rawPubDate).slice(0, 60) || new Date().toISOString();
      const timeAgo = formatRelativeTime(publishedAt);

      articles.push({
        id: `rss-${category}-${idx}-${Buffer.from(safeUrl).toString('base64url').slice(0, 12)}`,
        title: cleanTitle,
        description: `${source} · ${timeAgo}`,
        source,
        url: safeUrl,
        imageUrl: photoPool[idx % photoPool.length],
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

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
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
