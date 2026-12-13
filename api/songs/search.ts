import {
  fetchWatermarkFreeSongs,
  normalizeSongMood,
  StockSongItem,
} from '../_stockMedia';

interface ServerlessReq {
  method?: string;
  query: Record<string, string | string[] | undefined>;
}

interface ServerlessRes {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): unknown };
}

const songsCache = new Map<
  string,
  { expiresAt: number; songs: StockSongItem[]; provider: 'pexels-pixabay-curated' }
>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const rawMood =
      typeof req.query.mood === 'string' ? req.query.mood.trim().toLowerCase() : 'trending';
    const mood = normalizeSongMood(rawMood);
    const userQuery =
      typeof req.query.q === 'string'
        ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
        : '';
    const forceRefresh = req.query.force === '1';

    const cacheKey = `px:${mood}:${userQuery.toLowerCase()}`;
    const cached = songsCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        songs: cached.songs,
        provider: cached.provider,
        mood,
        query: userQuery,
        copyrightFreeOnly: true,
        watermarkFree: true,
        sources: ['pexels', 'pixabay'],
      });
    }

    const result = await fetchWatermarkFreeSongs({
      mood,
      query: userQuery,
      limit: 18,
    });

    if (result.songs.length > 0) {
      if (songsCache.size >= 50) {
        const oldestKey = songsCache.keys().next().value;
        if (oldestKey) songsCache.delete(oldestKey);
      }
      songsCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        songs: result.songs,
        provider: result.provider,
      });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      songs: result.songs,
      provider: result.provider,
      mood,
      query: userQuery,
      copyrightFreeOnly: true,
      watermarkFree: true,
      sources: ['pexels', 'pixabay'],
    });
  } catch (err) {
    console.error('Free songs proxy failed:', err);
    return res.status(500).json({
      error: 'Unable to load royalty-free songs right now',
      songs: [],
    });
  }
}
