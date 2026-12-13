import { fetchWatermarkFreeSongs, StockSongItem, StockSongMood } from '../_mixkit';

interface ServerlessReq {
  method?: string;
  query: Record<string, string | string[] | undefined>;
}

interface ServerlessRes {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): unknown };
}

const ALLOWED_MOODS = new Set<StockSongMood>([
  'trending',
  'bollywood',
  'bhojpuri',
  'bhakti',
  'punjabi',
  'romantic',
  'old',
  'lofi',
  'party',
]);

const songsCache = new Map<
  string,
  { expiresAt: number; songs: StockSongItem[]; provider: 'mixkit-free' | 'mixkit-curated' }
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
    const mood: StockSongMood = ALLOWED_MOODS.has(rawMood as StockSongMood)
      ? (rawMood as StockSongMood)
      : 'trending';
    const userQuery =
      typeof req.query.q === 'string'
        ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
        : '';
    const forceRefresh = req.query.force === '1';

    const cacheKey = `mk:${mood}:${userQuery.toLowerCase()}`;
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
    });
  } catch (err) {
    console.error('Watermark-free songs proxy failed:', err);
    return res.status(500).json({
      error: 'Unable to load royalty-free songs right now',
      songs: [],
    });
  }
}
