import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const VIDEOS_JSON_PATH = path.resolve(DATA_DIR, 'published-videos.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface StoredVideoRecord {
  id: string;
  format: 'full' | 'short';
  title: string;
  handle: string;
  channelName: string;
  subscribers: number;
  caption: string;
  hashtags: string[];
  category: string;
  durationSec: number;
  durationLabel: string;
  views: number;
  likes: number;
  thumbnail: string;
  avatarBg: string;
  avatarInitials: string;
  videoUrl?: string;
  youtubeId?: string;
  publishedAt: string;
  sceneTone: 'sunset' | 'monsoon' | 'hearth' | 'river' | 'courtyard';
  coinReward: number;
  moderationStatus?: 'approved' | 'warning' | 'rejected';
  moderationReason?: string;
  pinnedTop?: boolean;
  creatorAge?: number;
  city?: string;
  state?: string;
  country?: string;
  ownerUid?: string;
  comments: Array<{
    id: string;
    author: string;
    handle: string;
    text: string;
    timeAgo: string;
    likes: number;
  }>;
  savedAtMs?: number;
}

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 96);
  return cleaned || `upload-${Date.now()}`;
}

function readStoredVideos(): StoredVideoRecord[] {
  try {
    if (!fs.existsSync(VIDEOS_JSON_PATH)) return [];
    const raw = fs.readFileSync(VIDEOS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as StoredVideoRecord[];
  } catch {
    return [];
  }
}

function writeStoredVideos(videos: StoredVideoRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${VIDEOS_JSON_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(videos, null, 2), 'utf8');
  fs.renameSync(tmpPath, VIDEOS_JSON_PATH);
}

function guessExtension(contentType: string, rawFileName: string): string {
  const lowerCt = (contentType || '').toLowerCase();
  if (lowerCt.includes('mp4')) return '.mp4';
  if (lowerCt.includes('webm')) return '.webm';
  if (lowerCt.includes('quicktime') || lowerCt.includes('mov')) return '.mov';
  if (lowerCt.includes('3gpp')) return '.3gp';
  if (lowerCt.includes('mpeg') || lowerCt.includes('mp3')) return '.mp3';
  if (lowerCt.includes('wav')) return '.wav';
  if (lowerCt.includes('ogg')) return '.ogg';
  if (lowerCt.includes('m4a') || lowerCt.includes('aac')) return '.m4a';

  const extMatch = (rawFileName || '').toLowerCase().match(/\.(mp4|webm|mov|m4v|3gp|mkv|mp3|wav|m4a|ogg|aac)$/);
  if (extMatch) return `.${extMatch[1]}`;
  return '.mp4';
}

function getMimeTypeForFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.3gp': 'video/3gpp',
    '.mkv': 'video/x-matroska',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg',
    '.aac': 'audio/aac',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };
  return map[ext] || 'application/octet-stream';
}

function persistBase64ThumbnailIfNeeded(safeId: string, thumbnail: string): string {
  if (!thumbnail || !thumbnail.startsWith('data:image/')) {
    return thumbnail;
  }
  const match = thumbnail.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) return thumbnail;
  try {
    const ext = match[1].toLowerCase() === 'png' ? '.png' : match[1].toLowerCase() === 'webp' ? '.webp' : '.jpg';
    const fileName = `${safeId}-thumb${ext}`;
    const fullPath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(fullPath, Buffer.from(match[2], 'base64'));
    return `/uploads/${fileName}`;
  } catch {
    return thumbnail;
  }
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '15mb' }));

  // Stream uploaded video/audio/thumbnail files with full HTTP Range (206) support for mobile playback
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const rawName = path.basename(String(req.params.filename || ''));
    if (!rawName || !/^[a-zA-Z0-9._-]+$/.test(rawName)) {
      res.status(400).send('Invalid filename');
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, rawName);
    if (!filePath.startsWith(UPLOADS_DIR) || !fs.existsSync(filePath)) {
      res.status(404).send('File not found');
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const contentType = getMimeTypeForFilename(rawName);
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      const start = match && match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match && match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': total,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath).pipe(res);
  });

  // 1. List all permanently published videos (newest first)
  app.get('/api/published-videos', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const videos = readStoredVideos().sort((a, b) => (b.savedAtMs ?? 0) - (a.savedAtMs ?? 0));
    res.json({ videos });
  });

  // 2. Upload raw video/audio binary file permanently for a published video ID
  app.post(
    '/api/published-videos/:id/media',
    express.raw({ type: '*/*', limit: '500mb' }),
    (req: Request, res: Response) => {
      try {
        const safeId = sanitizeId(String(req.params.id || ''));
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Empty media body' });
          return;
        }
        const contentType = String(req.headers['content-type'] || 'video/mp4');
        const rawFileName = String(req.headers['x-file-name'] || '');
        const ext = guessExtension(contentType, rawFileName);
        const fileName = `${safeId}${ext}`;
        const filePath = path.resolve(UPLOADS_DIR, fileName);
        if (!filePath.startsWith(UPLOADS_DIR)) {
          res.status(400).json({ error: 'Invalid upload path' });
          return;
        }
        fs.writeFileSync(filePath, body);
        const videoUrl = `/uploads/${fileName}`;

        // Also update existing metadata entry if metadata arrived first
        const list = readStoredVideos();
        const idx = list.findIndex((v) => v.id === safeId);
        if (idx >= 0) {
          list[idx] = { ...list[idx], videoUrl };
          writeStoredVideos(list);
        }

        res.json({ ok: true, videoUrl });
      } catch (err) {
        console.error('Media upload failed:', err);
        res.status(500).json({ error: 'Failed to save video file' });
      }
    }
  );

  // 3. Save/upsert published video metadata permanently
  app.post('/api/published-videos', (req: Request, res: Response) => {
    try {
      const incoming = req.body as Partial<StoredVideoRecord> | null;
      if (!incoming || typeof incoming !== 'object' || !incoming.id || !incoming.title) {
        res.status(400).json({ error: 'Missing required video fields' });
        return;
      }

      const safeId = sanitizeId(incoming.id);
      const list = readStoredVideos();
      const existing = list.find((v) => v.id === safeId);

      const safeThumb = persistBase64ThumbnailIfNeeded(
        safeId,
        String(incoming.thumbnail || existing?.thumbnail || '')
      );

      // Never persist ephemeral browser blob: URLs on server
      const incomingUrl =
        typeof incoming.videoUrl === 'string' && !incoming.videoUrl.startsWith('blob:')
          ? incoming.videoUrl
          : undefined;

      const record: StoredVideoRecord = {
        id: safeId,
        format: incoming.format === 'short' ? 'short' : 'full',
        title: String(incoming.title).trim().slice(0, 140),
        handle: String(incoming.handle || '@darshandhana_you').trim().slice(0, 48),
        channelName: String(incoming.channelName || 'DarshanDhana Studio').trim().slice(0, 80),
        subscribers: Number(incoming.subscribers) || 0,
        caption: String(incoming.caption || incoming.title).trim().slice(0, 500),
        hashtags: Array.isArray(incoming.hashtags) ? incoming.hashtags.map(String).slice(0, 12) : ['#DarshanDhana'],
        category: String(incoming.category || 'Village Life').trim().slice(0, 48),
        durationSec: Math.max(1, Math.round(Number(incoming.durationSec) || 30)),
        durationLabel: String(incoming.durationLabel || '0:30').slice(0, 16),
        views: Math.max(1, Number(incoming.views) || 1),
        likes: Math.max(0, Number(incoming.likes) || 1),
        thumbnail: safeThumb,
        avatarBg: String(incoming.avatarBg || '#E11D48').slice(0, 20),
        avatarInitials: String(incoming.avatarInitials || 'DD').slice(0, 4),
        videoUrl: incomingUrl ?? existing?.videoUrl,
        youtubeId: incoming.youtubeId ? String(incoming.youtubeId).slice(0, 24) : existing?.youtubeId,
        publishedAt: String(incoming.publishedAt || 'Published').slice(0, 40),
        sceneTone: incoming.sceneTone || 'sunset',
        coinReward: Number(incoming.coinReward) || 15,
        moderationStatus: incoming.moderationStatus || 'approved',
        pinnedTop: Boolean(incoming.pinnedTop),
        creatorAge: incoming.creatorAge ? Number(incoming.creatorAge) : 21,
        city: incoming.city ? String(incoming.city).slice(0, 60) : 'Kaua Kol',
        state: incoming.state ? String(incoming.state).slice(0, 60) : 'Bihar',
        country: incoming.country ? String(incoming.country).slice(0, 60) : 'India',
        ownerUid: incoming.ownerUid ? String(incoming.ownerUid).slice(0, 128) : existing?.ownerUid,
        comments: Array.isArray(incoming.comments) ? incoming.comments : existing?.comments ?? [],
        savedAtMs: existing?.savedAtMs ?? Date.now(),
      };

      const nextList = [record, ...list.filter((v) => v.id !== safeId)].slice(0, 100);
      writeStoredVideos(nextList);

      res.json({ ok: true, video: record });
    } catch (err) {
      console.error('Save video metadata failed:', err);
      res.status(500).json({ error: 'Failed to save video metadata' });
    }
  });

  // 4. Delete a published video permanently
  app.delete('/api/published-videos/:id', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const list = readStoredVideos();
      const nextList = list.filter((v) => v.id !== safeId);
      writeStoredVideos(nextList);

      // Remove matching media/thumbnail files in uploads dir
      try {
        const files = fs.readdirSync(UPLOADS_DIR);
        for (const f of files) {
          if (f.startsWith(`${safeId}.`) || f.startsWith(`${safeId}-thumb.`)) {
            fs.unlinkSync(path.join(UPLOADS_DIR, f));
          }
        }
      } catch {
        // Ignore cleanup errors
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete video' });
    }
  });

  // 5. Live Weather API Proxy (Google Maps Platform Weather API + Geocoding API v4)
  // Docs: https://developers.google.com/maps/documentation/weather?utm_campaign=gmp_mcp_codeassist_v1_aistudio
  type ServerWeatherCondition =
    | 'Rain'
    | 'Sunny'
    | 'Cloudy'
    | 'Storm'
    | 'Mist'
    | 'Windy'
    | 'Clear Night';

  interface ServerForecastDay {
    dayLabel: string;
    maxC: number;
    minC: number;
    condition: ServerWeatherCondition;
    description: string;
    rainChance: number;
    iconUrl?: string;
  }

  interface ServerWeatherPayload {
    city: string;
    tempC: number;
    condition: ServerWeatherCondition;
    humidity: number;
    windKmh: number;
    updatedAt: string;
    feelsLikeC: number;
    description: string;
    rainChance: number;
    uvIndex: number;
    isDaytime: boolean;
    iconUrl?: string;
    lat: number;
    lng: number;
    isLive: boolean;
    lastFetchedMs: number;
    provider: 'google' | 'open-meteo';
    forecast?: ServerForecastDay[];
  }

  const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
  const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10-min ephemeral RAM cache
  const weatherCache = new Map<string, { expiresAt: number; payload: ServerWeatherPayload }>();
  const geocodeCache = new Map<
    string,
    { expiresAt: number; value: { lat: number; lng: number; cityName: string } }
  >();

  class GmpQuotaExceededError extends Error {
    constructor(message = 'Google Maps Platform quota reached') {
      super(message);
      this.name = 'GmpQuotaExceededError';
    }
  }

  function getGoogleMapsApiKey(): string {
    const direct =
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    if (direct.trim()) return direct.trim();
    for (const envFile of ['.env.local', '.env']) {
      try {
        const envPath = path.resolve(__dirname, envFile);
        if (!fs.existsSync(envPath)) continue;
        const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
        for (const line of lines) {
          const m = line.match(/^\s*(?:VITE_GOOGLE_MAPS_API_KEY|GOOGLE_MAPS_API_KEY)\s*=\s*(.+)\s*$/);
          if (m && m[1]) {
            const unquoted = m[1].trim().replace(/^['"]|['"]$/g, '');
            if (unquoted) return unquoted;
          }
        }
      } catch {
        // Ignore env read errors
      }
    }
    return '';
  }

  function isQuotaPayload(status: number, body: unknown): boolean {
    if (status === 429) return true;
    if (!body || typeof body !== 'object') return false;
    const rec = body as {
      status?: string;
      error?: { status?: string; code?: number; message?: string };
    };
    if (rec.status === 'OVER_QUERY_LIMIT') return true;
    if (rec.error?.status === 'RESOURCE_EXHAUSTED' || rec.error?.code === 429) return true;
    return false;
  }

  function mapGoogleConditionToApp(
    typeStr: string | undefined,
    isDaytime: boolean
  ): ServerWeatherCondition {
    const t = String(typeStr || '').toUpperCase();
    if (t.includes('THUNDER') || t.includes('STORM') || t.includes('HAIL')) return 'Storm';
    if (t.includes('RAIN') || t.includes('SHOWER') || t.includes('DRIZZLE') || t.includes('SNOW')) {
      return 'Rain';
    }
    if (t.includes('WIND')) return 'Windy';
    if (t.includes('FOG') || t.includes('MIST') || t.includes('HAZE') || t.includes('SMOKE')) {
      return 'Mist';
    }
    if (t.includes('CLOUD') || t.includes('OVERCAST')) return 'Cloudy';
    return isDaytime ? 'Sunny' : 'Clear Night';
  }

  function mapWmoToAppCondition(code: number, isDaytime: boolean): {
    condition: ServerWeatherCondition;
    description: string;
  } {
    if (code === 0) {
      return {
        condition: isDaytime ? 'Sunny' : 'Clear Night',
        description: isDaytime ? 'Clear sky' : 'Clear night',
      };
    }
    if (code >= 1 && code <= 3) {
      return {
        condition: 'Cloudy',
        description: code === 1 ? 'Mostly clear' : code === 2 ? 'Partly cloudy' : 'Overcast',
      };
    }
    if (code === 45 || code === 48) return { condition: 'Mist', description: 'Foggy / Misty' };
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
      return { condition: 'Rain', description: code <= 57 ? 'Light drizzle' : 'Rain showers' };
    }
    if (code >= 95) return { condition: 'Storm', description: 'Thunderstorm' };
    return { condition: 'Windy', description: 'Breezy' };
  }

  function formatUpdatedTimeLabel(date = new Date()): string {
    try {
      const time = date.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      });
      return `Live · ${time}`;
    } catch {
      return 'Live now';
    }
  }

  function formatDayLabel(year: number, month: number, day: number, index: number): string {
    if (index === 0) return 'Today';
    try {
      const dt = new Date(Date.UTC(year, month - 1, day));
      return dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
    } catch {
      return `Day ${index + 1}`;
    }
  }

  function extractCityFromGoogleComponents(
    components: Array<{ longText?: string; long_name?: string; types?: string[] }> | undefined,
    fallback: string
  ): string {
    if (!Array.isArray(components)) return fallback;
    const priority = [
      'locality',
      'sublocality_level_1',
      'administrative_area_level_3',
      'administrative_area_level_2',
      'administrative_area_level_1',
    ];
    for (const targetType of priority) {
      const match = components.find((c) => Array.isArray(c.types) && c.types.includes(targetType));
      const label = match?.longText || match?.long_name;
      if (label && label.trim()) return label.trim();
    }
    return fallback;
  }

  async function geocodeCityName(
    cityQuery: string,
    apiKey: string
  ): Promise<{ lat: number; lng: number; cityName: string } | null> {
    const cacheKey = cityQuery.toLowerCase();
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    if (apiKey) {
      try {
        const encoded = encodeURIComponent(cityQuery);
        const v4Url = `https://geocode.googleapis.com/v4/geocode/address/${encoded}?regionCode=in&languageCode=en`;
        const v4Res = await fetch(v4Url, {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'results.location,results.formattedAddress,results.addressComponents',
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
        });
        const v4Data = await v4Res.json().catch(() => null);
        if (isQuotaPayload(v4Res.status, v4Data)) {
          throw new GmpQuotaExceededError();
        }
        const first = v4Data?.results?.[0];
        if (v4Res.ok && first?.location) {
          const lat = Number(first.location.latitude);
          const lng = Number(first.location.longitude);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const cityName = extractCityFromGoogleComponents(
              first.addressComponents,
              cityQuery
            );
            const value = { lat, lng, cityName };
            geocodeCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, value });
            return value;
          }
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }

      // Secondary Geocoding REST endpoint if v4 is unavailable on project
      try {
        const legacyUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cityQuery)}&region=in&language=en&key=${encodeURIComponent(apiKey)}`;
        const gRes = await fetch(legacyUrl, {
          headers: { 'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID },
        });
        const gData = await gRes.json().catch(() => null);
        if (isQuotaPayload(gRes.status, gData)) {
          throw new GmpQuotaExceededError();
        }
        const first = gData?.results?.[0];
        if (gRes.ok && first?.geometry?.location) {
          const lat = Number(first.geometry.location.lat);
          const lng = Number(first.geometry.location.lng);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const cityName = extractCityFromGoogleComponents(
              first.address_components,
              cityQuery
            );
            const value = { lat, lng, cityName };
            geocodeCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, value });
            return value;
          }
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }
    }

    // Fallback geocoding for rural/small town names if Google Geocoding returned no match
    try {
      const omRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}&count=1&language=en&format=json`
      );
      if (omRes.ok) {
        const omData = await omRes.json();
        const match = omData?.results?.[0];
        if (match && Number.isFinite(match.latitude) && Number.isFinite(match.longitude)) {
          const value = {
            lat: Number(match.latitude),
            lng: Number(match.longitude),
            cityName: String(match.name || cityQuery),
          };
          geocodeCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, value });
          return value;
        }
      }
    } catch {
      // Ignore fallback error
    }

    return null;
  }

  async function reverseGeocodeCoords(
    lat: number,
    lng: number,
    apiKey: string
  ): Promise<string> {
    const cacheKey = `rev:${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value.cityName;
    }

    if (apiKey) {
      try {
        const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
        url.searchParams.set('location.latitude', String(lat));
        url.searchParams.set('location.longitude', String(lng));
        url.searchParams.set('languageCode', 'en');
        const res = await fetch(url.toString(), {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'results.formattedAddress,results.addressComponents',
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
        });
        const data = await res.json().catch(() => null);
        if (isQuotaPayload(res.status, data)) {
          throw new GmpQuotaExceededError();
        }
        const first = data?.results?.[0];
        if (res.ok && first) {
          const cityName = extractCityFromGoogleComponents(
            first.addressComponents,
            'Your Location'
          );
          geocodeCache.set(cacheKey, {
            expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
            value: { lat, lng, cityName },
          });
          return cityName;
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }
    }

    try {
      const bdcRes = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
      );
      if (bdcRes.ok) {
        const bdc = await bdcRes.json();
        const name = bdc?.city || bdc?.locality || bdc?.principalSubdivision;
        if (typeof name === 'string' && name.trim()) {
          geocodeCache.set(cacheKey, {
            expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
            value: { lat, lng, cityName: name.trim() },
          });
          return name.trim();
        }
      }
    } catch {
      // Ignore reverse fallback error
    }

    return 'Your Location';
  }

  async function fetchGoogleWeather(
    lat: number,
    lng: number,
    cityName: string,
    includeForecast: boolean,
    apiKey: string
  ): Promise<ServerWeatherPayload | null> {
    if (!apiKey) return null;

    const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    currentUrl.searchParams.set('key', apiKey);
    currentUrl.searchParams.set('location.latitude', String(lat));
    currentUrl.searchParams.set('location.longitude', String(lng));
    currentUrl.searchParams.set('unitsSystem', 'METRIC');

    const currentRes = await fetch(currentUrl.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
    });
    const currentData = await currentRes.json().catch(() => null);
    if (isQuotaPayload(currentRes.status, currentData)) {
      throw new GmpQuotaExceededError();
    }
    if (!currentRes.ok || !currentData || typeof currentData.temperature?.degrees !== 'number') {
      return null;
    }

    const isDaytime = currentData.isDaytime !== false;
    const condition = mapGoogleConditionToApp(currentData.weatherCondition?.type, isDaytime);
    const iconBase = currentData.weatherCondition?.iconBaseUri;
    const description =
      currentData.weatherCondition?.description?.text || condition;

    let forecast: ServerForecastDay[] | undefined;
    if (includeForecast) {
      try {
        const forecastUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
        forecastUrl.searchParams.set('key', apiKey);
        forecastUrl.searchParams.set('location.latitude', String(lat));
        forecastUrl.searchParams.set('location.longitude', String(lng));
        forecastUrl.searchParams.set('days', '4');
        forecastUrl.searchParams.set('pageSize', '4');

        const fRes = await fetch(forecastUrl.toString(), {
          method: 'GET',
          headers: {
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
        });
        const fData = await fRes.json().catch(() => null);
        if (isQuotaPayload(fRes.status, fData)) {
          throw new GmpQuotaExceededError();
        }
        if (fRes.ok && Array.isArray(fData?.forecastDays)) {
          forecast = fData.forecastDays.slice(0, 4).map((day: Record<string, unknown>, idx: number) => {
            const disp = (day.displayDate || {}) as { year?: number; month?: number; day?: number };
            const daytime = (day.daytimeForecast || {}) as {
              weatherCondition?: {
                type?: string;
                iconBaseUri?: string;
                description?: { text?: string };
              };
              precipitation?: { probability?: { percent?: number } };
            };
            const maxT = (day.maxTemperature || {}) as { degrees?: number };
            const minT = (day.minTemperature || {}) as { degrees?: number };
            const fCond = mapGoogleConditionToApp(daytime.weatherCondition?.type, true);
            return {
              dayLabel: formatDayLabel(
                Number(disp.year) || new Date().getUTCFullYear(),
                Number(disp.month) || 1,
                Number(disp.day) || 1,
                idx
              ),
              maxC: Math.round(Number(maxT.degrees ?? currentData.temperature.degrees)),
              minC: Math.round(Number(minT.degrees ?? currentData.temperature.degrees - 5)),
              condition: fCond,
              description: daytime.weatherCondition?.description?.text || fCond,
              rainChance: Math.round(Number(daytime.precipitation?.probability?.percent ?? 0)),
              iconUrl: daytime.weatherCondition?.iconBaseUri
                ? `${daytime.weatherCondition.iconBaseUri}.svg`
                : undefined,
            };
          });
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }
    }

    return {
      city: cityName,
      tempC: Math.round(Number(currentData.temperature.degrees)),
      feelsLikeC: Math.round(
        Number(currentData.feelsLikeTemperature?.degrees ?? currentData.temperature.degrees)
      ),
      condition,
      description,
      humidity: Math.round(Number(currentData.relativeHumidity ?? 60)),
      windKmh: Math.round(Number(currentData.wind?.speed?.value ?? 10)),
      rainChance: Math.round(Number(currentData.precipitation?.probability?.percent ?? 0)),
      uvIndex: Math.round(Number(currentData.uvIndex ?? 0)),
      isDaytime,
      iconUrl: typeof iconBase === 'string' && iconBase ? `${iconBase}.svg` : undefined,
      lat,
      lng,
      isLive: true,
      updatedAt: formatUpdatedTimeLabel(),
      lastFetchedMs: Date.now(),
      provider: 'google',
      forecast,
    };
  }

  async function fetchOpenMeteoFallback(
    lat: number,
    lng: number,
    cityName: string,
    includeForecast: boolean
  ): Promise<ServerWeatherPayload | null> {
    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(lat));
      url.searchParams.set('longitude', String(lng));
      url.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m'
      );
      if (includeForecast) {
        url.searchParams.set(
          'daily',
          'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
        );
        url.searchParams.set('forecast_days', '4');
      }
      url.searchParams.set('timezone', 'auto');

      const res = await fetch(url.toString());
      if (!res.ok) return null;
      const data = await res.json();
      const cur = data?.current;
      if (!cur || typeof cur.temperature_2m !== 'number') return null;

      const isDaytime = cur.is_day !== 0;
      const mapped = mapWmoToAppCondition(Number(cur.weather_code ?? 0), isDaytime);

      let forecast: ServerForecastDay[] | undefined;
      if (includeForecast && Array.isArray(data?.daily?.time)) {
        const times: string[] = data.daily.time;
        const maxArr: number[] = data.daily.temperature_2m_max || [];
        const minArr: number[] = data.daily.temperature_2m_min || [];
        const codeArr: number[] = data.daily.weather_code || [];
        const rainArr: number[] = data.daily.precipitation_probability_max || [];
        forecast = times.slice(0, 4).map((isoDate, idx) => {
          const [y, m, d] = isoDate.split('-').map(Number);
          const dayMapped = mapWmoToAppCondition(Number(codeArr[idx] ?? 0), true);
          return {
            dayLabel: formatDayLabel(y, m, d, idx),
            maxC: Math.round(Number(maxArr[idx] ?? cur.temperature_2m)),
            minC: Math.round(Number(minArr[idx] ?? cur.temperature_2m - 5)),
            condition: dayMapped.condition,
            description: dayMapped.description,
            rainChance: Math.round(Number(rainArr[idx] ?? 0)),
          };
        });
      }

      return {
        city: cityName,
        tempC: Math.round(Number(cur.temperature_2m)),
        feelsLikeC: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m)),
        condition: mapped.condition,
        description: mapped.description,
        humidity: Math.round(Number(cur.relative_humidity_2m ?? 60)),
        windKmh: Math.round(Number(cur.wind_speed_10m ?? 10)),
        rainChance: Math.round(Number(data?.daily?.precipitation_probability_max?.[0] ?? 0)),
        uvIndex: 0,
        isDaytime,
        lat,
        lng,
        isLive: true,
        updatedAt: formatUpdatedTimeLabel(),
        lastFetchedMs: Date.now(),
        provider: 'open-meteo',
        forecast,
      };
    } catch {
      return null;
    }
  }

  app.get('/api/weather/live', async (req: Request, res: Response) => {
    try {
      const apiKey = getGoogleMapsApiKey();
      const rawCity = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 120) : '';
      const rawLat = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
      const rawLng = typeof req.query.lng === 'string' ? Number(req.query.lng) : NaN;
      const includeForecast = req.query.includeForecast === '1' || req.query.includeForecast === 'true';
      const forceRefresh = req.query.force === '1';

      let lat: number;
      let lng: number;
      let cityName = rawCity;

      if (
        Number.isFinite(rawLat) &&
        Number.isFinite(rawLng) &&
        rawLat >= -90 &&
        rawLat <= 90 &&
        rawLng >= -180 &&
        rawLng <= 180
      ) {
        lat = rawLat;
        lng = rawLng;
        if (!cityName) {
          cityName = await reverseGeocodeCoords(lat, lng, apiKey);
        }
      } else {
        const lookupCity = rawCity || 'Kaua Kol';
        const geo = await geocodeCityName(lookupCity, apiKey);
        if (!geo) {
          res.status(404).json({ error: 'City not found' });
          return;
        }
        lat = geo.lat;
        lng = geo.lng;
        cityName = geo.cityName;
      }

      const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}:${includeForecast ? 'f' : 'c'}`;
      const cached = weatherCache.get(cacheKey);
      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          weather: {
            ...cached.payload,
            city: cityName || cached.payload.city,
          },
        });
        return;
      }

      let payload: ServerWeatherPayload | null = null;
      if (apiKey) {
        payload = await fetchGoogleWeather(lat, lng, cityName, includeForecast, apiKey);
      }
      if (!payload) {
        payload = await fetchOpenMeteoFallback(lat, lng, cityName, includeForecast);
      }
      if (!payload) {
        res.status(503).json({ error: 'Unable to load live weather right now' });
        return;
      }

      weatherCache.set(cacheKey, {
        expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
        payload,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({ weather: payload });
    } catch (err) {
      if (err instanceof GmpQuotaExceededError) {
        res.status(429).json({
          quotaExceeded: true,
          error: {
            status: 'RESOURCE_EXHAUSTED',
            message: 'Google Maps Platform quota reached',
          },
        });
        return;
      }
      console.error('Live weather proxy failed:', err);
      res.status(500).json({ error: 'Failed to load live weather' });
    }
  });

  // ============================================================================
  // LIVE NEWS CHANNEL PROXY (/api/news/live) — Server-Side process.env.NEWS_API_KEY
  // with Automatic Live Indian Hindi/English News RSS Fallback & 10-Min Cache
  // ============================================================================
  type ServerNewsCategory =
    | 'top'
    | 'india'
    | 'world'
    | 'sports'
    | 'entertainment'
    | 'business'
    | 'technology'
    | 'health'
    | 'science';

  interface ServerNewsArticle {
    id: string;
    title: string;
    description: string;
    source: string;
    url: string;
    imageUrl?: string;
    publishedAt: string;
    timeAgo: string;
    category: ServerNewsCategory;
  }

  interface CachedNewsEntry {
    expiresAt: number;
    articles: ServerNewsArticle[];
    provider: 'newsapi' | 'live-rss';
    updatedAt: string;
  }

  const ALLOWED_NEWS_CATEGORIES = new Set<ServerNewsCategory>([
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
  const NEWS_CACHE_TTL_MS = 10 * 60 * 1000;
  const newsCache = new Map<string, CachedNewsEntry>();

  function getNewsApiKey(): string {
    return (process.env.NEWS_API_KEY || '').trim();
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
    const noTags = decoded
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return noTags.slice(0, maxLen);
  }

  function formatRelativeNewsTime(isoOrRfc: string): string {
    const ms = Date.parse(isoOrRfc);
    if (!Number.isFinite(ms)) return 'Live';
    const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (diffMin < 2) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  }

  async function fetchNewsFromNewsApi(
    category: ServerNewsCategory,
    lang: 'hi' | 'en',
    query: string,
    apiKey: string
  ): Promise<ServerNewsArticle[]> {
    const useSearch = Boolean(query) || lang === 'hi' || category === 'india' || category === 'world';
    const newsApiCategoryMap: Record<ServerNewsCategory, string> = {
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

    const topicKeywords: Record<ServerNewsCategory, string> = {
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

    const callNewsApi = async (endpointUrl: string): Promise<ServerNewsArticle[]> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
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

        const out: ServerNewsArticle[] = [];
        for (let i = 0; i < data.articles.length && out.length < 24; i += 1) {
          const item = data.articles[i];
          const title = stripHtmlToPlainText(item?.title, 200);
          const safeUrl = sanitizeHttpUrl(item?.url);
          if (!title || title === '[Removed]' || !safeUrl) continue;
          const desc = stripHtmlToPlainText(item?.description || item?.content || '', 260);
          const source = stripHtmlToPlainText(item?.source?.name || 'News Desk', 60) || 'News Desk';
          const publishedAt = typeof item?.publishedAt === 'string' ? item.publishedAt : new Date().toISOString();
          const imageUrl = sanitizeHttpUrl(item?.urlToImage);

          out.push({
            id: `na-${category}-${i}-${Buffer.from(safeUrl).toString('base64url').slice(0, 12)}`,
            title,
            description: desc || `${source} — Tap to read full news report.`,
            source,
            url: safeUrl,
            imageUrl,
            publishedAt,
            timeAgo: formatRelativeNewsTime(publishedAt),
            category,
          });
        }
        return out;
      } catch {
        return [];
      } finally {
        clearTimeout(timeout);
      }
    };

    if (!useSearch) {
      const topUrl = new URL('https://newsapi.org/v2/top-headlines');
      topUrl.searchParams.set('country', 'in');
      topUrl.searchParams.set('category', newsApiCategoryMap[category]);
      topUrl.searchParams.set('pageSize', '24');
      const topArticles = await callNewsApi(topUrl.toString());
      if (topArticles.length > 0) return topArticles;
    }

    const evUrl = new URL('https://newsapi.org/v2/everything');
    evUrl.searchParams.set('q', query || topicKeywords[category]);
    evUrl.searchParams.set('sortBy', 'publishedAt');
    evUrl.searchParams.set('pageSize', '24');
    if (lang === 'en') {
      evUrl.searchParams.set('language', 'en');
    }
    return callNewsApi(evUrl.toString());
  }

  async function fetchNewsFromLiveRss(
    category: ServerNewsCategory,
    lang: 'hi' | 'en',
    query: string
  ): Promise<ServerNewsArticle[]> {
    const hl = lang === 'hi' ? 'hi' : 'en-IN';
    const ceid = lang === 'hi' ? 'IN:hi' : 'IN:en';

    const topicQueryMap: Record<ServerNewsCategory, { hi: string; en: string }> = {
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
            query || topicQueryMap[category][lang]
          )}&hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`
        : `https://news.google.com/rss?hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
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
      const articles: ServerNewsArticle[] = [];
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
          timeAgo: formatRelativeNewsTime(publishedAt),
          category,
        });
        idx += 1;
      }

      return articles;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  app.get('/api/news/live', async (req: Request, res: Response) => {
    try {
      const rawCategory =
        typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : 'top';
      const category: ServerNewsCategory = ALLOWED_NEWS_CATEGORIES.has(
        rawCategory as ServerNewsCategory
      )
        ? (rawCategory as ServerNewsCategory)
        : 'top';
      const lang: 'hi' | 'en' = req.query.lang === 'en' ? 'en' : 'hi';
      const query =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const forceRefresh = req.query.force === '1';

      const cacheKey = `${category}:${lang}:${query.toLowerCase()}`;
      const cached = newsCache.get(cacheKey);
      const apiKey = getNewsApiKey();

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          articles: cached.articles,
          provider: cached.provider,
          updatedAt: cached.updatedAt,
          category,
          lang,
          keyConfigured: Boolean(apiKey),
        });
        return;
      }

      let articles: ServerNewsArticle[] = [];
      let provider: 'newsapi' | 'live-rss' = 'live-rss';

      if (apiKey) {
        articles = await fetchNewsFromNewsApi(category, lang, query, apiKey);
        if (articles.length > 0) {
          provider = 'newsapi';
        }
      }

      if (articles.length === 0) {
        articles = await fetchNewsFromLiveRss(category, lang, query);
        provider = 'live-rss';
      }

      const updatedAt = formatUpdatedTimeLabel();
      if (articles.length > 0) {
        if (newsCache.size >= 60) {
          const oldestKey = newsCache.keys().next().value;
          if (oldestKey) newsCache.delete(oldestKey);
        }
        newsCache.set(cacheKey, {
          expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
          articles,
          provider,
          updatedAt,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        articles,
        provider,
        updatedAt,
        category,
        lang,
        keyConfigured: Boolean(apiKey),
      });
    } catch (err) {
      console.error('Live news proxy failed:', err);
      res.status(500).json({ error: 'Unable to load live news right now' });
    }
  });

  // ============================================================================
  // LIVE VIDEO NEWS PROXY (/api/news/videos) — Aaj Tak, ABP News, NDTV
  // Uses YouTube Data API v3 (process.env.YOUTUBE_API_KEY) + Official YouTube
  // Channel Atom Feeds fallback, strict 11-char videoId validation & 10-min cache
  // ============================================================================
  type ServerVideoChannelKey = 'aajtak' | 'abp' | 'ndtv';

  interface ServerNewsVideoItem {
    id: string;
    videoId: string;
    title: string;
    channelKey: ServerVideoChannelKey;
    channelName: string;
    thumbnail: string;
    publishedAt: string;
    timeAgo: string;
    watchUrl: string;
  }

  interface CachedNewsVideosEntry {
    expiresAt: number;
    videos: ServerNewsVideoItem[];
    provider: 'youtube-api' | 'youtube-feed';
    updatedAt: string;
  }

  const NEWS_VIDEO_CHANNELS: Array<{
    key: ServerVideoChannelKey;
    channelId: string;
    displayName: string;
    lang: 'hi' | 'en';
  }> = [
    { key: 'aajtak', channelId: 'UCt4t-jeY85JegMlZ-E5UWtA', displayName: 'Aaj Tak', lang: 'hi' },
    { key: 'abp', channelId: 'UCRWFSbif-RFENbBrSiez1DA', displayName: 'ABP News', lang: 'hi' },
    { key: 'ndtv', channelId: 'UC9CYT9gSNLevX5ey2_6CK0Q', displayName: 'NDTV India', lang: 'hi' },
    { key: 'ndtv', channelId: 'UCZFMm1mMw0F81Z37aaEzTUA', displayName: 'NDTV 24x7', lang: 'en' },
  ];

  const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
  const newsVideoCache = new Map<string, CachedNewsVideosEntry>();

  function getYoutubeApiKey(): string {
    return (process.env.YOUTUBE_API_KEY || '').trim();
  }

  async function fetchChannelVideosViaYoutubeApi(
    channelCfg: (typeof NEWS_VIDEO_CHANNELS)[number],
    apiKey: string,
    query: string
  ): Promise<ServerNewsVideoItem[]> {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('channelId', channelCfg.channelId);
    url.searchParams.set('order', 'date');
    url.searchParams.set('type', 'video');
    url.searchParams.set('maxResults', '8');
    if (query) {
      url.searchParams.set('q', query);
    }
    url.searchParams.set('key', apiKey);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!Array.isArray(data?.items)) return [];

      const items: ServerNewsVideoItem[] = [];
      for (const raw of data.items) {
        const videoId = String(raw?.id?.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
        const title = stripHtmlToPlainText(raw?.snippet?.title || '', 180);
        if (!title) continue;
        const publishedAt =
          typeof raw?.snippet?.publishedAt === 'string'
            ? raw.snippet.publishedAt
            : new Date().toISOString();
        const thumbRaw =
          raw?.snippet?.thumbnails?.high?.url ||
          raw?.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        const thumbnail =
          sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        items.push({
          id: `ytv-${channelCfg.key}-${videoId}`,
          videoId,
          title,
          channelKey: channelCfg.key,
          channelName: channelCfg.displayName,
          thumbnail,
          publishedAt,
          timeAgo: formatRelativeNewsTime(publishedAt),
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return items;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchChannelVideosViaAtomFeed(
    channelCfg: (typeof NEWS_VIDEO_CHANNELS)[number]
  ): Promise<ServerNewsVideoItem[]> {
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
      channelCfg.channelId
    )}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(feedUrl, {
        headers: {
          Accept: 'application/atom+xml, application/xml, text/xml',
          'User-Agent': 'DarshanDhanaNews/1.0',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const xml = await resp.text();
      const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
      const items: ServerNewsVideoItem[] = [];
      let match: RegExpExecArray | null = null;

      while ((match = entryRegex.exec(xml)) !== null && items.length < 10) {
        const block = match[1];
        const rawVid = (block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '';
        const videoId = rawVid.trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;

        const rawTitle = (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
        const rawPublished = (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '';
        const title = stripHtmlToPlainText(rawTitle, 180);
        if (!title) continue;
        const publishedAt = stripHtmlToPlainText(rawPublished, 60) || new Date().toISOString();

        items.push({
          id: `ytv-${channelCfg.key}-${videoId}`,
          videoId,
          title,
          channelKey: channelCfg.key,
          channelName: channelCfg.displayName,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt,
          timeAgo: formatRelativeNewsTime(publishedAt),
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return items;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  app.get('/api/news/videos', async (req: Request, res: Response) => {
    try {
      const rawChannel =
        typeof req.query.channel === 'string' ? req.query.channel.trim().toLowerCase() : 'all';
      const channelFilter: 'all' | ServerVideoChannelKey =
        rawChannel === 'aajtak' || rawChannel === 'abp' || rawChannel === 'ndtv'
          ? rawChannel
          : 'all';
      const lang: 'hi' | 'en' = req.query.lang === 'en' ? 'en' : 'hi';
      const query =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const forceRefresh = req.query.force === '1';

      const cacheKey = `${channelFilter}:${lang}:${query.toLowerCase()}`;
      const cached = newsVideoCache.get(cacheKey);
      const ytApiKey = getYoutubeApiKey();

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          videos: cached.videos,
          provider: cached.provider,
          updatedAt: cached.updatedAt,
          channel: channelFilter,
          keyConfigured: Boolean(ytApiKey),
        });
        return;
      }

      const selectedChannels = NEWS_VIDEO_CHANNELS.filter((ch) => {
        if (channelFilter !== 'all' && ch.key !== channelFilter) return false;
        if (ch.key === 'ndtv') {
          return lang === 'en' ? ch.lang === 'en' : ch.lang === 'hi';
        }
        return true;
      });

      let provider: 'youtube-api' | 'youtube-feed' = 'youtube-feed';
      let combined: ServerNewsVideoItem[] = [];

      if (ytApiKey) {
        const apiBatches = await Promise.all(
          selectedChannels.map((ch) => fetchChannelVideosViaYoutubeApi(ch, ytApiKey, query))
        );
        combined = apiBatches.flat();
        if (combined.length > 0) {
          provider = 'youtube-api';
        }
      }

      if (combined.length === 0) {
        const feedBatches = await Promise.all(
          selectedChannels.map((ch) => fetchChannelVideosViaAtomFeed(ch))
        );
        combined = feedBatches.flat();
        if (query) {
          const qLower = query.toLowerCase();
          const matched = combined.filter(
            (v) =>
              v.title.toLowerCase().includes(qLower) ||
              v.channelName.toLowerCase().includes(qLower)
          );
          if (matched.length > 0) {
            combined = matched;
          }
        }
        provider = 'youtube-feed';
      }

      // Deduplicate by videoId & sort newest first
      const seenIds = new Set<string>();
      const deduped = combined
        .filter((v) => {
          if (seenIds.has(v.videoId)) return false;
          seenIds.add(v.videoId);
          return true;
        })
        .sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0))
        .slice(0, 24);

      const updatedAt = formatUpdatedTimeLabel();
      if (deduped.length > 0) {
        if (newsVideoCache.size >= 40) {
          const oldestKey = newsVideoCache.keys().next().value;
          if (oldestKey) newsVideoCache.delete(oldestKey);
        }
        newsVideoCache.set(cacheKey, {
          expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
          videos: deduped,
          provider,
          updatedAt,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        videos: deduped,
        provider,
        updatedAt,
        channel: channelFilter,
        keyConfigured: Boolean(ytApiKey),
      });
    } catch (err) {
      console.error('Live video news proxy failed:', err);
      res.status(500).json({ error: 'Unable to load video news right now' });
    }
  });

  // ============================================================================
  // LIVE SONG SEARCH PROXY (/api/songs/search) — Reuses process.env.YOUTUBE_API_KEY
  // with Public YouTube Music Search & Official Label Feeds Fallback + 10-Min Cache
  // ============================================================================
  type ServerSongMood =
    | 'trending'
    | 'bollywood'
    | 'bhojpuri'
    | 'bhakti'
    | 'punjabi'
    | 'romantic'
    | 'old'
    | 'lofi'
    | 'party';

  interface ServerSongItem {
    id: string;
    videoId: string;
    title: string;
    artist: string;
    thumbnail: string;
    publishedAt: string;
    timeAgo: string;
    durationLabel?: string;
    mood: ServerSongMood;
    watchUrl: string;
  }

  interface CachedSongsEntry {
    expiresAt: number;
    songs: ServerSongItem[];
    provider: 'youtube-api' | 'youtube-search' | 'youtube-feed';
  }

  const SONG_MOOD_QUERY_MAP: Record<ServerSongMood, string> = {
    trending: 'latest trending hindi songs 2025 official video',
    bollywood: 'latest bollywood hit songs official video',
    bhojpuri: 'latest bhojpuri hit songs official video',
    bhakti: 'hindi bhakti bhajan devotional songs',
    punjabi: 'latest punjabi hit songs official video',
    romantic: 'best romantic hindi songs arijit singh',
    old: 'evergreen old hindi songs kishore kumar lata mangeshkar',
    lofi: 'hindi lofi chill slow reverb songs',
    party: 'bollywood party dj dance hit songs',
  };

  const ALLOWED_SONG_MOODS = new Set<ServerSongMood>(
    Object.keys(SONG_MOOD_QUERY_MAP) as ServerSongMood[]
  );

  const MUSIC_CHANNEL_FEEDS: Array<{
    channelId: string;
    name: string;
    moods: ServerSongMood[];
  }> = [
    {
      channelId: 'UCq-Fj5jknLsUf-MWSy4_brA',
      name: 'T-Series',
      moods: ['trending', 'bollywood', 'romantic', 'party', 'punjabi'],
    },
    {
      channelId: 'UCFFbwnve3yF62-tVXkTyHqg',
      name: 'Zee Music Company',
      moods: ['trending', 'bollywood', 'romantic', 'lofi'],
    },
    {
      channelId: 'UC56gTxNs4f9xZ7Pa2i5xNzg',
      name: 'Sony Music India',
      moods: ['trending', 'bollywood', 'romantic', 'party'],
    },
    {
      channelId: 'UC_A7K2dXFsTMAciGmnNxy-Q',
      name: 'Saregama Music',
      moods: ['old', 'bollywood', 'romantic'],
    },
    {
      channelId: 'UCJrDMFOdv1I2k8n9oK_V21w',
      name: 'Tips Official',
      moods: ['old', 'bollywood', 'party'],
    },
    {
      channelId: 'UC22nIfOTM7KLIQuFGMKzQbg',
      name: 'Wave Music',
      moods: ['bhojpuri', 'party'],
    },
    {
      channelId: 'UCaayLD9i5x4MmIoVZxXSv_g',
      name: 'T-Series Bhakti Sagar',
      moods: ['bhakti'],
    },
  ];

  const songsCache = new Map<string, CachedSongsEntry>();

  function collectYtVideoRenderers(
    node: unknown,
    out: Array<Record<string, unknown>>,
    limit = 22
  ): void {
    if (!node || out.length >= limit) return;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (out.length >= limit) break;
        collectYtVideoRenderers(item, out, limit);
      }
      return;
    }
    if (typeof node === 'object') {
      const rec = node as Record<string, unknown>;
      if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
        out.push(rec.videoRenderer as Record<string, unknown>);
        if (out.length >= limit) return;
      }
      for (const key of Object.keys(rec)) {
        if (out.length >= limit) break;
        if (key === 'videoRenderer') continue;
        collectYtVideoRenderers(rec[key], out, limit);
      }
    }
  }

  function extractYtRendererText(field: unknown): string {
    if (!field || typeof field !== 'object') return '';
    const rec = field as { simpleText?: string; runs?: Array<{ text?: string }> };
    if (typeof rec.simpleText === 'string') return rec.simpleText;
    if (Array.isArray(rec.runs)) {
      return rec.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('');
    }
    return '';
  }

  async function fetchSongsViaYoutubeApiServer(
    searchQuery: string,
    mood: ServerSongMood,
    apiKey: string
  ): Promise<ServerSongItem[]> {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoCategoryId', '10');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('regionCode', 'IN');
    url.searchParams.set('maxResults', '18');
    url.searchParams.set('q', searchQuery);
    url.searchParams.set('key', apiKey);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!Array.isArray(data?.items)) return [];

      const items: ServerSongItem[] = [];
      for (const raw of data.items) {
        const videoId = String(raw?.id?.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
        const title = stripHtmlToPlainText(raw?.snippet?.title || '', 160);
        if (!title) continue;
        const artist =
          stripHtmlToPlainText(raw?.snippet?.channelTitle || 'Music Channel', 70) ||
          'Music Channel';
        const publishedAt =
          typeof raw?.snippet?.publishedAt === 'string'
            ? raw.snippet.publishedAt
            : new Date().toISOString();
        const thumbRaw =
          raw?.snippet?.thumbnails?.high?.url ||
          raw?.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        items.push({
          id: `song-${videoId}`,
          videoId,
          title,
          artist,
          thumbnail:
            sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt,
          timeAgo: formatRelativeNewsTime(publishedAt),
          mood,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return items;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchSongsViaPublicYoutubeSearchServer(
    searchQuery: string,
    mood: ServerSongMood
  ): Promise<ServerSongItem[]> {
    const url = new URL('https://www.youtube.com/results');
    url.searchParams.set('search_query', searchQuery);
    url.searchParams.set('hl', 'en');
    url.searchParams.set('gl', 'IN');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(url.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const html = await resp.text();
      const marker = 'var ytInitialData = ';
      const startIdx = html.indexOf(marker);
      if (startIdx < 0) return [];
      const jsonStart = startIdx + marker.length;
      const endIdx = html.indexOf(';</script>', jsonStart);
      if (endIdx < 0) return [];

      const parsed = JSON.parse(html.slice(jsonStart, endIdx));
      const renderers: Array<Record<string, unknown>> = [];
      collectYtVideoRenderers(parsed, renderers, 22);

      const items: ServerSongItem[] = [];
      const seen = new Set<string>();
      for (const vr of renderers) {
        const videoId = String(vr.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        const title = stripHtmlToPlainText(extractYtRendererText(vr.title), 160);
        if (!title) continue;
        const artist =
          stripHtmlToPlainText(
            extractYtRendererText(vr.ownerText) ||
              extractYtRendererText(vr.longBylineText) ||
              'YouTube Music',
            70
          ) || 'YouTube Music';
        const durationLabel =
          stripHtmlToPlainText(extractYtRendererText(vr.lengthText), 16) || undefined;
        const timeAgo =
          stripHtmlToPlainText(extractYtRendererText(vr.publishedTimeText), 32) || 'Popular';

        items.push({
          id: `song-${videoId}`,
          videoId,
          title,
          artist,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt: new Date().toISOString(),
          timeAgo,
          durationLabel,
          mood,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return items.slice(0, 18);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchSongsViaMusicAtomFeedsServer(
    mood: ServerSongMood,
    userQuery: string
  ): Promise<ServerSongItem[]> {
    const matched = MUSIC_CHANNEL_FEEDS.filter((ch) => ch.moods.includes(mood));
    const selected = (matched.length > 0 ? matched : MUSIC_CHANNEL_FEEDS).slice(0, 3);

    const batches = await Promise.all(
      selected.map(async (ch) => {
        const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
          ch.channelId
        )}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        try {
          const resp = await fetch(feedUrl, {
            headers: {
              Accept: 'application/atom+xml, application/xml, text/xml',
              'User-Agent': 'DarshanDhanaSongs/1.0',
            },
            signal: controller.signal,
          });
          if (!resp.ok) return [] as ServerSongItem[];
          const xml = await resp.text();
          const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
          const out: ServerSongItem[] = [];
          let match: RegExpExecArray | null = null;
          while ((match = entryRegex.exec(xml)) !== null && out.length < 8) {
            const block = match[1];
            const videoId = ((block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '').trim();
            if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
            const title = stripHtmlToPlainText(
              (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '',
              160
            );
            if (!title) continue;
            const publishedAt =
              stripHtmlToPlainText(
                (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '',
                60
              ) || new Date().toISOString();

            out.push({
              id: `song-${videoId}`,
              videoId,
              title,
              artist: ch.name,
              thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
              publishedAt,
              timeAgo: formatRelativeNewsTime(publishedAt),
              mood,
              watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
            });
          }
          return out;
        } catch {
          return [] as ServerSongItem[];
        } finally {
          clearTimeout(timeout);
        }
      })
    );

    let combined = batches.flat();
    if (userQuery) {
      const qLower = userQuery.toLowerCase();
      const filtered = combined.filter(
        (s) => s.title.toLowerCase().includes(qLower) || s.artist.toLowerCase().includes(qLower)
      );
      if (filtered.length > 0) combined = filtered;
    }

    const seen = new Set<string>();
    return combined
      .filter((s) => {
        if (seen.has(s.videoId)) return false;
        seen.add(s.videoId);
        return true;
      })
      .slice(0, 18);
  }

  app.get('/api/songs/search', async (req: Request, res: Response) => {
    try {
      const rawMood =
        typeof req.query.mood === 'string' ? req.query.mood.trim().toLowerCase() : 'trending';
      const mood: ServerSongMood = ALLOWED_SONG_MOODS.has(rawMood as ServerSongMood)
        ? (rawMood as ServerSongMood)
        : 'trending';
      const userQuery =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const forceRefresh = req.query.force === '1';

      const cacheKey = `${mood}:${userQuery.toLowerCase()}`;
      const cached = songsCache.get(cacheKey);
      const ytApiKey = getYoutubeApiKey();

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          songs: cached.songs,
          provider: cached.provider,
          mood,
          query: userQuery,
          keyConfigured: Boolean(ytApiKey),
        });
        return;
      }

      const effectiveQuery = userQuery
        ? /song|gaana|gana|music|bhajan|audio|dj|lofi|remix|status|video/i.test(userQuery)
          ? userQuery
          : `${userQuery} song`
        : SONG_MOOD_QUERY_MAP[mood];

      let songs: ServerSongItem[] = [];
      let provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' = 'youtube-feed';

      if (ytApiKey) {
        songs = await fetchSongsViaYoutubeApiServer(effectiveQuery, mood, ytApiKey);
        if (songs.length > 0) provider = 'youtube-api';
      }

      if (songs.length === 0) {
        songs = await fetchSongsViaPublicYoutubeSearchServer(effectiveQuery, mood);
        if (songs.length > 0) provider = 'youtube-search';
      }

      if (songs.length === 0) {
        songs = await fetchSongsViaMusicAtomFeedsServer(mood, userQuery);
        provider = 'youtube-feed';
      }

      if (songs.length > 0) {
        if (songsCache.size >= 50) {
          const oldestKey = songsCache.keys().next().value;
          if (oldestKey) songsCache.delete(oldestKey);
        }
        songsCache.set(cacheKey, {
          expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
          songs,
          provider,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        songs,
        provider,
        mood,
        query: userQuery,
        keyConfigured: Boolean(ytApiKey),
      });
    } catch (err) {
      console.error('Live songs search proxy failed:', err);
      res.status(500).json({ error: 'Unable to load songs right now' });
    }
  });

  // ============================================================================
  // LIVE CRICKET MATCHES PROXY (/api/cricket/live) — Reuses YOUTUBE_API_KEY
  // with YouTube Live Cricket Search & Official Cricket Feeds Fallback + Cache
  // ============================================================================
  type ServerCricketFilter = 'all' | 'india' | 't20' | 'highlights';

  interface ServerCricketMatch {
    id: string;
    videoId: string;
    title: string;
    channelName: string;
    thumbnail: string;
    isLive: boolean;
    publishedAt: string;
    timeAgo: string;
    filter: ServerCricketFilter;
    watchUrl: string;
  }

  const CRICKET_FILTER_QUERIES: Record<
    ServerCricketFilter,
    { liveQ: string; fallbackQ: string }
  > = {
    all: {
      liveQ: 'live cricket match today stream',
      fallbackQ: 'cricket match today live highlights india',
    },
    india: {
      liveQ: 'india live cricket match today',
      fallbackQ: 'team india cricket match highlights today',
    },
    t20: {
      liveQ: 'IPL T20 live cricket match today',
      fallbackQ: 'IPL T20 cricket match highlights',
    },
    highlights: {
      liveQ: 'cricket match highlights today official',
      fallbackQ: 'india cricket match highlights 2025',
    },
  };

  const ALLOWED_CRICKET_FILTERS = new Set<ServerCricketFilter>([
    'all',
    'india',
    't20',
    'highlights',
  ]);

  const CRICKET_ATOM_CHANNELS = [
    { channelId: 'UCt2JXfkxjWO7b2M5X61l_9Q', name: 'ICC Cricket' },
    { channelId: 'UCkBY0aHJP9BwjZ_EayrSARw', name: 'Cricket Australia' },
    { channelId: 'UCVXCo0W9pk2dDkEBNLhTt7A', name: 'Sports Tak' },
  ];

  const cricketCache = new Map<
    string,
    {
      expiresAt: number;
      matches: ServerCricketMatch[];
      provider: 'youtube-api' | 'youtube-search' | 'youtube-feed';
    }
  >();

  function hasLiveCricketBadge(vr: Record<string, unknown>): boolean {
    const badges = vr.badges;
    if (Array.isArray(badges)) {
      for (const b of badges) {
        const meta = (b as { metadataBadgeRenderer?: { style?: string; label?: string } })
          ?.metadataBadgeRenderer;
        if (
          meta?.style === 'BADGE_STYLE_TYPE_LIVE_NOW' ||
          String(meta?.label || '').toUpperCase() === 'LIVE'
        ) {
          return true;
        }
      }
    }
    const overlays = vr.thumbnailOverlays;
    if (Array.isArray(overlays)) {
      for (const o of overlays) {
        const style = (o as { thumbnailOverlayTimeStatusRenderer?: { style?: string } })
          ?.thumbnailOverlayTimeStatusRenderer?.style;
        if (style === 'LIVE') return true;
      }
    }
    return false;
  }

  async function fetchCricketViaYoutubeApiServer(
    query: string,
    filter: ServerCricketFilter,
    apiKey: string,
    liveOnly: boolean
  ): Promise<ServerCricketMatch[]> {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('regionCode', 'IN');
    url.searchParams.set('maxResults', '14');
    url.searchParams.set('q', query);
    if (liveOnly) {
      url.searchParams.set('eventType', 'live');
    } else {
      url.searchParams.set('order', 'date');
    }
    url.searchParams.set('key', apiKey);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!Array.isArray(data?.items)) return [];

      const out: ServerCricketMatch[] = [];
      for (const raw of data.items) {
        const videoId = String(raw?.id?.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
        const title = stripHtmlToPlainText(raw?.snippet?.title || '', 170);
        if (!title) continue;
        const channelName =
          stripHtmlToPlainText(raw?.snippet?.channelTitle || 'Cricket Live', 64) ||
          'Cricket Live';
        const publishedAt =
          typeof raw?.snippet?.publishedAt === 'string'
            ? raw.snippet.publishedAt
            : new Date().toISOString();
        const thumbRaw =
          raw?.snippet?.thumbnails?.high?.url ||
          raw?.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        const isLive =
          liveOnly ||
          raw?.snippet?.liveBroadcastContent === 'live' ||
          /\blive\b/i.test(title);

        out.push({
          id: `cricket-${videoId}`,
          videoId,
          title,
          channelName,
          thumbnail:
            sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          isLive,
          publishedAt,
          timeAgo: isLive ? 'LIVE NOW' : formatRelativeNewsTime(publishedAt),
          filter,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchCricketViaPublicYoutubeServer(
    query: string,
    filter: ServerCricketFilter,
    liveOnly: boolean
  ): Promise<ServerCricketMatch[]> {
    const url = new URL('https://www.youtube.com/results');
    url.searchParams.set('search_query', query);
    if (liveOnly) {
      url.searchParams.set('sp', 'EgJAAQ==');
    }
    url.searchParams.set('hl', 'en');
    url.searchParams.set('gl', 'IN');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(url.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const html = await resp.text();
      const marker = 'var ytInitialData = ';
      const startIdx = html.indexOf(marker);
      if (startIdx < 0) return [];
      const jsonStart = startIdx + marker.length;
      const endIdx = html.indexOf(';</script>', jsonStart);
      if (endIdx < 0) return [];

      const parsed = JSON.parse(html.slice(jsonStart, endIdx));
      const renderers: Array<Record<string, unknown>> = [];
      collectYtVideoRenderers(parsed, renderers, 20);

      const items: ServerCricketMatch[] = [];
      const seen = new Set<string>();
      for (const vr of renderers) {
        const videoId = String(vr.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        const title = stripHtmlToPlainText(extractYtRendererText(vr.title), 170);
        if (!title) continue;
        const channelName =
          stripHtmlToPlainText(
            extractYtRendererText(vr.ownerText) ||
              extractYtRendererText(vr.longBylineText) ||
              'Cricket Live',
            64
          ) || 'Cricket Live';
        const isLive = liveOnly || hasLiveCricketBadge(vr);
        const timeAgo = isLive
          ? 'LIVE NOW'
          : stripHtmlToPlainText(extractYtRendererText(vr.publishedTimeText), 32) || 'Match';

        items.push({
          id: `cricket-${videoId}`,
          videoId,
          title,
          channelName,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          isLive,
          publishedAt: new Date().toISOString(),
          timeAgo,
          filter,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return items.slice(0, 14);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchCricketViaAtomFeedsServer(
    filter: ServerCricketFilter
  ): Promise<ServerCricketMatch[]> {
    const batches = await Promise.all(
      CRICKET_ATOM_CHANNELS.map(async (ch) => {
        const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
          ch.channelId
        )}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        try {
          const resp = await fetch(feedUrl, {
            headers: {
              Accept: 'application/atom+xml, application/xml, text/xml',
              'User-Agent': 'DarshanDhanaCricket/1.0',
            },
            signal: controller.signal,
          });
          if (!resp.ok) return [] as ServerCricketMatch[];
          const xml = await resp.text();
          const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
          const out: ServerCricketMatch[] = [];
          let match: RegExpExecArray | null = null;
          while ((match = entryRegex.exec(xml)) !== null && out.length < 6) {
            const block = match[1];
            const videoId = ((block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '').trim();
            if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
            const title = stripHtmlToPlainText(
              (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '',
              170
            );
            if (!title) continue;
            const publishedAt =
              stripHtmlToPlainText(
                (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '',
                60
              ) || new Date().toISOString();
            const isLive = /\blive\b/i.test(title);
            out.push({
              id: `cricket-${videoId}`,
              videoId,
              title,
              channelName: ch.name,
              thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
              isLive,
              publishedAt,
              timeAgo: isLive ? 'LIVE NOW' : formatRelativeNewsTime(publishedAt),
              filter,
              watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
            });
          }
          return out;
        } catch {
          return [] as ServerCricketMatch[];
        } finally {
          clearTimeout(timeout);
        }
      })
    );

    const seen = new Set<string>();
    return batches
      .flat()
      .filter((m) => {
        if (seen.has(m.videoId)) return false;
        seen.add(m.videoId);
        return true;
      })
      .slice(0, 14);
  }

  app.get('/api/cricket/live', async (req: Request, res: Response) => {
    try {
      const rawFilter =
        typeof req.query.filter === 'string' ? req.query.filter.trim().toLowerCase() : 'all';
      const filter: ServerCricketFilter = ALLOWED_CRICKET_FILTERS.has(
        rawFilter as ServerCricketFilter
      )
        ? (rawFilter as ServerCricketFilter)
        : 'all';
      const userQuery =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const forceRefresh = req.query.force === '1';

      const cacheKey = `${filter}:${userQuery.toLowerCase()}`;
      const cached = cricketCache.get(cacheKey);
      const ytApiKey = getYoutubeApiKey();

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          matches: cached.matches,
          provider: cached.provider,
          filter,
          keyConfigured: Boolean(ytApiKey),
        });
        return;
      }

      const wantLive = filter !== 'highlights';
      const liveQuery = userQuery
        ? `${userQuery} live cricket match`
        : CRICKET_FILTER_QUERIES[filter].liveQ;
      const fallbackQuery = userQuery
        ? `${userQuery} cricket match highlights`
        : CRICKET_FILTER_QUERIES[filter].fallbackQ;

      let matches: ServerCricketMatch[] = [];
      let provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' = 'youtube-feed';

      if (ytApiKey) {
        matches = await fetchCricketViaYoutubeApiServer(liveQuery, filter, ytApiKey, wantLive);
        if (matches.length < 4) {
          const extra = await fetchCricketViaYoutubeApiServer(
            fallbackQuery,
            filter,
            ytApiKey,
            false
          );
          const seen = new Set(matches.map((m) => m.videoId));
          for (const item of extra) {
            if (!seen.has(item.videoId)) {
              seen.add(item.videoId);
              matches.push(item);
            }
          }
        }
        if (matches.length > 0) provider = 'youtube-api';
      }

      if (matches.length === 0) {
        matches = await fetchCricketViaPublicYoutubeServer(liveQuery, filter, wantLive);
        if (matches.length < 4) {
          const extra = await fetchCricketViaPublicYoutubeServer(fallbackQuery, filter, false);
          const seen = new Set(matches.map((m) => m.videoId));
          for (const item of extra) {
            if (!seen.has(item.videoId)) {
              seen.add(item.videoId);
              matches.push(item);
            }
          }
        }
        if (matches.length > 0) provider = 'youtube-search';
      }

      if (matches.length === 0) {
        matches = await fetchCricketViaAtomFeedsServer(filter);
        provider = 'youtube-feed';
      }

      matches.sort((a, b) => Number(b.isLive) - Number(a.isLive));
      const trimmed = matches.slice(0, 14);

      if (trimmed.length > 0) {
        if (cricketCache.size >= 30) {
          const oldestKey = cricketCache.keys().next().value;
          if (oldestKey) cricketCache.delete(oldestKey);
        }
        cricketCache.set(cacheKey, {
          expiresAt: Date.now() + 5 * 60 * 1000,
          matches: trimmed,
          provider,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        matches: trimmed,
        provider,
        filter,
        keyConfigured: Boolean(ytApiKey),
      });
    } catch (err) {
      console.error('Live cricket proxy failed:', err);
      res.status(500).json({ error: 'Unable to load live cricket matches right now' });
    }
  });

  // ============================================================================
  // YOUTUBE HOME SECTIONS PROXY (/api/youtube/sections)
  // Serves Short Videos, Movie Trailers, All Trailers (Web Series/Song/Game),
  // and Poet/Shayari using process.env.YOUTUBE_API_KEY + automatic fallbacks
  // ============================================================================
  type ServerYtSectionId = 'shorts' | 'movie_trailers' | 'all_trailers' | 'shayari';

  interface ServerYtSectionItem {
    id: string;
    videoId: string;
    title: string;
    channelName: string;
    thumbnail: string;
    posterUrl: string;
    publishedAt: string;
    timeAgo: string;
    durationLabel?: string;
    section: ServerYtSectionId;
    subTag: string;
    watchUrl: string;
  }

  const YT_SECTION_QUERIES: Record<ServerYtSectionId, Record<string, string>> = {
    shorts: {
      all: 'trending hindi youtube shorts reels entertainment #shorts',
      comedy: 'funny hindi comedy youtube shorts reels #shorts',
      dance: 'indian viral dance reels youtube shorts #shorts',
      motivation: 'hindi motivational status youtube shorts #shorts',
      facts: 'amazing facts hindi youtube shorts #shorts',
    },
    movie_trailers: {
      all: 'new bollywood hindi movie official trailer 2025 2026',
      bollywood: 'latest bollywood movie official trailer 2025 2026',
      south: 'new south indian hindi dubbed movie official trailer 2025',
      hollywood: 'new hollywood movie official hindi trailer 2025 2026',
    },
    all_trailers: {
      all: 'new hindi web series song game official trailer 2025',
      webseries: 'new hindi web series official trailer netflix prime hotstar 2025',
      song: 'new bollywood hindi song official teaser trailer 2025',
      game: 'new game official trailer GTA 6 BGMI PS5 PC 2025',
    },
    shayari: {
      all: 'best hindi shayari poem poetry status video',
      love: 'romantic love hindi shayari poetry video',
      sad: 'heart touching sad hindi shayari poetry video',
      motivational: 'motivational hindi shayari kavita poetry video',
      kavita: 'hindi kavita kavi sammelan poet shayari live',
    },
  };

  const ALLOWED_YT_SECTIONS = new Set<ServerYtSectionId>([
    'shorts',
    'movie_trailers',
    'all_trailers',
    'shayari',
  ]);

  const YT_SECTION_FALLBACK_FEEDS: Record<
    ServerYtSectionId,
    Array<{ channelId: string; name: string }>
  > = {
    shorts: [
      { channelId: 'UCq-Fj5jknLsUf-MWSy4_brA', name: 'T-Series' },
      { channelId: 'UCFFbwnve3yF62-tVXkTyHqg', name: 'Zee Music Company' },
    ],
    movie_trailers: [
      { channelId: 'UCbTLwN10NoCU4WDzLf1JMOA', name: 'YRF' },
      { channelId: 'UCKQKIY2YlI4L5Qgr7gqF1Ow', name: 'Dharma Productions' },
    ],
    all_trailers: [
      { channelId: 'UCZSNzBgFub_WWil6TOTYwAg', name: 'Netflix India' },
      { channelId: 'UC4zWG9LccdWGUlF77LZ8toA', name: 'Prime Video India' },
    ],
    shayari: [
      { channelId: 'UC_A7K2dXFsTMAciGmnNxy-Q', name: 'Saregama Music' },
      { channelId: 'UCFFbwnve3yF62-tVXkTyHqg', name: 'Zee Music Company' },
    ],
  };

  const ytSectionCache = new Map<
    string,
    {
      expiresAt: number;
      items: ServerYtSectionItem[];
      provider: 'youtube-api' | 'youtube-search' | 'youtube-feed';
    }
  >();

  function inferSectionSubTag(section: ServerYtSectionId, sub: string, title: string): string {
    const lower = title.toLowerCase();
    if (section === 'all_trailers') {
      if (sub === 'webseries' || /web series|season|netflix|prime|hotstar|jiocinema/i.test(lower)) {
        return 'Web Series';
      }
      if (sub === 'game' || /game|gameplay|ps5|xbox|gta|bgmi|free fire|pc trailer/i.test(lower)) {
        return 'Game Trailer';
      }
      if (sub === 'song' || /song|music|teaser|lyrical|album/i.test(lower)) {
        return 'Song Trailer';
      }
      return 'Trailer';
    }
    if (section === 'movie_trailers') {
      if (sub === 'south' || /south|telugu|tamil|kannada|malayalam|hindi dubbed/i.test(lower)) {
        return 'South Movie';
      }
      if (sub === 'hollywood' || /hollywood|marvel|dc|avengers/i.test(lower)) {
        return 'Hollywood';
      }
      return 'Movie Trailer';
    }
    if (section === 'shayari') {
      if (sub === 'love' || /love|ishq|mohabbat|pyar|romantic/i.test(lower)) return 'Love Shayari';
      if (sub === 'sad' || /sad|dard|bewafa|broken|judai/i.test(lower)) return 'Dard Shayari';
      if (sub === 'motivational' || /motivat|zindagi|safalta|inspire/i.test(lower)) {
        return 'Motivational';
      }
      if (sub === 'kavita' || /kavita|poem|poet|kavi|mushaira/i.test(lower)) return 'Hindi Kavita';
      return 'Hindi Shayari';
    }
    return sub !== 'all' ? `${sub.charAt(0).toUpperCase()}${sub.slice(1)} Short` : 'Short Reel';
  }

  async function fetchYtSectionViaApiServer(
    section: ServerYtSectionId,
    sub: string,
    query: string,
    apiKey: string
  ): Promise<ServerYtSectionItem[]> {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('regionCode', 'IN');
    url.searchParams.set('maxResults', '16');
    url.searchParams.set('q', query);
    if (section === 'shorts') {
      url.searchParams.set('videoDuration', 'short');
    }
    url.searchParams.set('key', apiKey);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!Array.isArray(data?.items)) return [];

      const out: ServerYtSectionItem[] = [];
      for (const raw of data.items) {
        const videoId = String(raw?.id?.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
        const title = stripHtmlToPlainText(raw?.snippet?.title || '', 165);
        if (!title) continue;
        const channelName =
          stripHtmlToPlainText(raw?.snippet?.channelTitle || 'DarshanDhana TV', 64) ||
          'DarshanDhana TV';
        const publishedAt =
          typeof raw?.snippet?.publishedAt === 'string'
            ? raw.snippet.publishedAt
            : new Date().toISOString();
        const thumbRaw =
          raw?.snippet?.thumbnails?.high?.url ||
          raw?.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        out.push({
          id: `${section}-${videoId}`,
          videoId,
          title,
          channelName,
          thumbnail:
            sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt,
          timeAgo: formatRelativeNewsTime(publishedAt),
          durationLabel: section === 'shorts' ? '0:59' : undefined,
          section,
          subTag: inferSectionSubTag(section, sub, title),
          watchUrl:
            section === 'shorts'
              ? `https://www.youtube.com/shorts/${videoId}`
              : `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchYtSectionViaPublicSearchServer(
    section: ServerYtSectionId,
    sub: string,
    query: string
  ): Promise<ServerYtSectionItem[]> {
    const url = new URL('https://www.youtube.com/results');
    url.searchParams.set('search_query', query);
    if (section === 'shorts') {
      url.searchParams.set('sp', 'EgIYAQ==');
    }
    url.searchParams.set('hl', 'en');
    url.searchParams.set('gl', 'IN');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(url.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const html = await resp.text();
      const marker = 'var ytInitialData = ';
      const startIdx = html.indexOf(marker);
      if (startIdx < 0) return [];
      const jsonStart = startIdx + marker.length;
      const endIdx = html.indexOf(';</script>', jsonStart);
      if (endIdx < 0) return [];

      const parsed = JSON.parse(html.slice(jsonStart, endIdx));
      const renderers: Array<Record<string, unknown>> = [];
      collectYtVideoRenderers(parsed, renderers, 20);

      const out: ServerYtSectionItem[] = [];
      const seen = new Set<string>();
      for (const vr of renderers) {
        const videoId = String(vr.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        const title = stripHtmlToPlainText(extractYtRendererText(vr.title), 165);
        if (!title) continue;
        const channelName =
          stripHtmlToPlainText(
            extractYtRendererText(vr.ownerText) ||
              extractYtRendererText(vr.longBylineText) ||
              'YouTube',
            64
          ) || 'YouTube';
        const durationLabel =
          stripHtmlToPlainText(extractYtRendererText(vr.lengthText), 16) ||
          (section === 'shorts' ? '0:59' : undefined);
        const timeAgo =
          stripHtmlToPlainText(extractYtRendererText(vr.publishedTimeText), 32) || 'Popular';

        out.push({
          id: `${section}-${videoId}`,
          videoId,
          title,
          channelName,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt: new Date().toISOString(),
          timeAgo,
          durationLabel,
          section,
          subTag: inferSectionSubTag(section, sub, title),
          watchUrl:
            section === 'shorts'
              ? `https://www.youtube.com/shorts/${videoId}`
              : `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
      return out.slice(0, 16);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchYtSectionViaAtomFeedsServer(
    section: ServerYtSectionId,
    sub: string
  ): Promise<ServerYtSectionItem[]> {
    const feeds = YT_SECTION_FALLBACK_FEEDS[section];
    const batches = await Promise.all(
      feeds.map(async (ch) => {
        const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
          ch.channelId
        )}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        try {
          const resp = await fetch(feedUrl, {
            headers: {
              Accept: 'application/atom+xml, application/xml, text/xml',
              'User-Agent': 'DarshanDhanaSections/1.0',
            },
            signal: controller.signal,
          });
          if (!resp.ok) return [] as ServerYtSectionItem[];
          const xml = await resp.text();
          const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
          const items: ServerYtSectionItem[] = [];
          let match: RegExpExecArray | null = null;
          while ((match = entryRegex.exec(xml)) !== null && items.length < 8) {
            const block = match[1];
            const videoId = ((block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1] || '').trim();
            if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
            const title = stripHtmlToPlainText(
              (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '',
              165
            );
            if (!title) continue;
            const publishedAt =
              stripHtmlToPlainText(
                (block.match(/<published>([^<]+)<\/published>/i) || [])[1] || '',
                60
              ) || new Date().toISOString();

            items.push({
              id: `${section}-${videoId}`,
              videoId,
              title,
              channelName: ch.name,
              thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
              posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
              publishedAt,
              timeAgo: formatRelativeNewsTime(publishedAt),
              section,
              subTag: inferSectionSubTag(section, sub, title),
              watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
            });
          }
          return items;
        } catch {
          return [] as ServerYtSectionItem[];
        } finally {
          clearTimeout(timeout);
        }
      })
    );

    const seen = new Set<string>();
    return batches
      .flat()
      .filter((item) => {
        if (seen.has(item.videoId)) return false;
        seen.add(item.videoId);
        return true;
      })
      .slice(0, 16);
  }

  app.get('/api/youtube/sections', async (req: Request, res: Response) => {
    try {
      const rawSection =
        typeof req.query.section === 'string'
          ? req.query.section.trim().toLowerCase()
          : 'movie_trailers';
      const section: ServerYtSectionId = ALLOWED_YT_SECTIONS.has(rawSection as ServerYtSectionId)
        ? (rawSection as ServerYtSectionId)
        : 'movie_trailers';
      const rawSub = typeof req.query.sub === 'string' ? req.query.sub.trim().toLowerCase() : 'all';
      const subMap = YT_SECTION_QUERIES[section];
      const sub = Object.prototype.hasOwnProperty.call(subMap, rawSub) ? rawSub : 'all';
      const userQuery =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const forceRefresh = req.query.force === '1';

      const cacheKey = `${section}:${sub}:${userQuery.toLowerCase()}`;
      const cached = ytSectionCache.get(cacheKey);
      const ytApiKey = getYoutubeApiKey();

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          items: cached.items,
          section,
          sub,
          provider: cached.provider,
          keyConfigured: Boolean(ytApiKey),
        });
        return;
      }

      const effectiveQuery = userQuery
        ? section === 'shorts'
          ? `${userQuery} #shorts`
          : section === 'movie_trailers'
            ? `${userQuery} official movie trailer`
            : section === 'all_trailers'
              ? `${userQuery} official trailer`
              : `${userQuery} hindi shayari poem`
        : subMap[sub];

      let items: ServerYtSectionItem[] = [];
      let provider: 'youtube-api' | 'youtube-search' | 'youtube-feed' = 'youtube-feed';

      if (ytApiKey) {
        items = await fetchYtSectionViaApiServer(section, sub, effectiveQuery, ytApiKey);
        if (items.length > 0) provider = 'youtube-api';
      }

      if (items.length === 0) {
        items = await fetchYtSectionViaPublicSearchServer(section, sub, effectiveQuery);
        if (items.length > 0) provider = 'youtube-search';
      }

      if (items.length === 0) {
        items = await fetchYtSectionViaAtomFeedsServer(section, sub);
        provider = 'youtube-feed';
      }

      if (items.length > 0) {
        if (ytSectionCache.size >= 60) {
          const oldestKey = ytSectionCache.keys().next().value;
          if (oldestKey) ytSectionCache.delete(oldestKey);
        }
        ytSectionCache.set(cacheKey, {
          expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
          items,
          provider,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        items,
        section,
        sub,
        provider,
        keyConfigured: Boolean(ytApiKey),
      });
    } catch (err) {
      console.error('YouTube sections proxy failed:', err);
      res.status(500).json({ error: 'Unable to load YouTube section right now' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DarshanDhana server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
