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
