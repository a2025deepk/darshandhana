import { searchWatermarkFreeVideos, StockSectionVideoItem } from '../_stockMedia';

interface ServerlessReq {
  method?: string;
  query: Record<string, string | string[] | undefined>;
}

interface ServerlessRes {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): unknown };
}

const searchCache = new Map<
  string,
  {
    expiresAt: number;
    items: StockSectionVideoItem[];
    provider: 'pexels-pixabay-live' | 'pexels-pixabay-curated';
  }
>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const q =
      typeof req.query.q === 'string'
        ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
        : '';

    if (!q) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        items: [],
        query: '',
        provider: 'none',
        copyrightFreeOnly: true,
        watermarkFree: true,
        sources: ['pexels', 'pixabay'],
      });
    }

    const cacheKey = `px:${q.toLowerCase()}`;
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        items: cached.items,
        query: q,
        provider: cached.provider,
        copyrightFreeOnly: true,
        watermarkFree: true,
        sources: ['pexels', 'pixabay'],
      });
    }

    const result = await searchWatermarkFreeVideos(q, 16);

    if (result.items.length > 0) {
      if (searchCache.size >= 80) {
        const oldestKey = searchCache.keys().next().value;
        if (oldestKey) searchCache.delete(oldestKey);
      }
      searchCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        items: result.items,
        provider: result.provider,
      });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      items: result.items,
      query: q,
      provider: result.provider,
      copyrightFreeOnly: true,
      watermarkFree: true,
      sources: ['pexels', 'pixabay'],
    });
  } catch (err) {
    console.error('Pexels/Pixabay search proxy failed:', err);
    return res.status(500).json({
      error: 'Unable to search Pixabay/Pexels videos right now',
      items: [],
    });
  }
}
