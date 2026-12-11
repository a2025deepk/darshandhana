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
    express.raw({ type: '*/*', limit: '150mb' }),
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
        String(incoming.thumbnail || existing?.thumbnail || '/src/assets/images/video_village_dance_1796835722918.jpg')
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
