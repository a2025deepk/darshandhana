import {
  fetchWatermarkFreeSectionVideos,
  StockSectionId,
  StockSectionVideoItem,
} from '../_stockMedia';

interface ServerlessReq {
  method?: string;
  query: Record<string, string | string[] | undefined>;
}

interface ServerlessRes {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): unknown };
}

const ALLOWED_SECTIONS = new Set<StockSectionId>([
  'shorts',
  'movie_trailers',
  'all_trailers',
  'shayari',
]);

const sectionCache = new Map<
  string,
  {
    expiresAt: number;
    items: StockSectionVideoItem[];
    provider: 'pexels-pixabay-live' | 'pexels-pixabay-curated';
  }
>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const rawSection =
      typeof req.query.section === 'string' ? req.query.section.trim().toLowerCase() : 'shorts';
    const section: StockSectionId = ALLOWED_SECTIONS.has(rawSection as StockSectionId)
      ? (rawSection as StockSectionId)
      : 'shorts';

    const sub =
      typeof req.query.sub === 'string'
        ? req.query.sub.replace(/[^a-z0-9_-]/gi, '').trim().toLowerCase().slice(0, 30) || 'all'
        : 'all';

    const userQuery =
      typeof req.query.q === 'string'
        ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
        : '';

    const page =
      typeof req.query.page === 'string' && /^\d+$/.test(req.query.page)
        ? Math.max(1, Math.min(10, Number(req.query.page)))
        : 1;

    const forceRefresh = req.query.force === '1';
    const cacheKey = `px:${section}:${sub}:p${page}:${userQuery.toLowerCase()}`;
    const cached = sectionCache.get(cacheKey);

    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        items: cached.items,
        section,
        sub,
        provider: cached.provider,
        copyrightFreeOnly: true,
        watermarkFree: true,
        sources: ['pexels', 'pixabay'],
      });
    }

    const result = await fetchWatermarkFreeSectionVideos({
      section,
      sub,
      query: userQuery,
      page,
      limit: 16,
    });

    if (result.items.length > 0) {
      if (sectionCache.size >= 80) {
        const oldestKey = sectionCache.keys().next().value;
        if (oldestKey) sectionCache.delete(oldestKey);
      }
      sectionCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        items: result.items,
        provider: result.provider,
      });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      items: result.items,
      section,
      sub,
      provider: result.provider,
      copyrightFreeOnly: true,
      watermarkFree: true,
      sources: ['pexels', 'pixabay'],
    });
  } catch (err) {
    console.error('Pexels/Pixabay section proxy failed:', err);
    return res.status(500).json({
      error: 'Unable to load Pixabay/Pexels videos right now',
      items: [],
    });
  }
}
