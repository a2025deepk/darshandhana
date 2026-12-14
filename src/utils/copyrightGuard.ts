/**
 * Strict Auto Copyright & Watermark Protection Guard for DarshanDhana.
 * Protects the App & Owner by automatically rejecting copied Videos, Songs,
 * Movies, Photos, WhatsApp forwards, YouTube/Reels/TikTok downloads,
 * commercial record labels, cartoons, TV news channels, and watermarked stock.
 */

export const COPYRIGHT_REJECT_BANNER = 'Copyright Content - Upload Not Allowed';

export const ORIGINAL_UPLOAD_WARNING =
  'Sirf apna Original content upload kare, copy kiya to Reject ho jayega';

// 1. Commercial labels, movies, OTT, TV news, cricket broadcasters, famous singers & stock watermarks
const COPYRIGHT_BRAND_MEDIA_RE =
  /\b(t-?series|t\s+series|tseries|bhushan\s*kumar|gulshan\s*kumar|zee\s*music|sony\s*music|saregama|tips\s*official|tips\s*music|wave\s*music|yrf|yash\s*raj|dharma\s*productions|red\s*chillies|pen\s*movies|goldmines|aditya\s*music|speed\s*records|white\s*hill|netflix|prime\s*video|amazon\s*prime|hotstar|disney\s*\+?|jio\s*cinema|jiocinema|star\s*sports|sony\s*liv|aaj\s*tak|abp\s*news|ndtv|zee\s*news|republic\s*bharat|india\s*tv|news18|dainik\s*jagran|dainik\s*bhaskar|icc|bcci|ipl\s*20\d\d|cricket\s*australia|england\s*cricket|sports\s*tak|bollywood|tollywood|kollywood|bhojpuri|filmi|movie\s*song|film\s*song|soundtrack|item\s*song|hindi\s*movie|hindi\s*song|full\s*movie|hindi\s*dubbed|dual\s*audio|hdrip|webrip|camrip|bluray|dvdrip|480p|720p|1080p|playback\s*singer|lyrical\s*video|full\s*song|official\s*video|dj\s*remix|lofi\s*remix|mashup|ringtone|arijit\s*singh|pawan\s*singh|khesari\s*lal|kishore\s*kumar|shreya\s*ghoshal|lata\s*mangeshkar|udit\s*narayan|neha\s*kakkar|badshah|honey\s*singh|diljit|pushpa\s*2|jawan|kgf\s*2|stree\s*2|salaar|kalki|pathaan|devara|official\s*trailer|official\s*music\s*video|full\s*video\s*song|shutterstock|getty\s*images|istock|adobe\s*stock|alamy|dreamstime|storyblocks|pexels|pinterest|watermark|vlogger\s*varun)\b/i;

// 2. Famous copyrighted cartoons & characters
const COPYRIGHT_CARTOON_RE =
  /\b(chhota\s*bheem|chota\s*bheem|motu\s*patlu|doraemon|shinchan|shin\s*chan|oggy|tom\s*and\s*jerry|mickey\s*mouse|peppa\s*pig|pokemon|naruto|ben\s*10|spider-?man|avengers|marvel|barbie|cocomelon|masha\s*and\s*the\s*bear|vir\s*the\s*robot\s*boy|little\s*singham|shiva\s*cartoon|roll\s*no\s*21)\b/i;

// 3. WhatsApp forwards, YouTube/Instagram/TikTok/Facebook/Moj downloads & screen recordings
const COPIED_PLATFORM_RE =
  /(?:youtube\.com|youtu\.be|ytimg\.com|instagram\.com|instagr\.am|tiktok\.com|facebook\.com|fb\.watch|sharechat|mojapp|snapchat|whatsapp|vidmate|snaptube|y2mate|savefrom|ssyoutube|xrecorder|azrecorder|screen[\s_-]?record|whatsapp[\s_-]?(?:video|image|audio|status)|(?:vid|img|aud|ptt)[-_]\d{6,8}[-_]wa\d{3,}|wa00\d+|status[\s_-]?video|forwarded[\s_-]?message|copied[\s_-]?from|©|®|™)/i;

// 4. Embedded binary metadata markers commonly written by WhatsApp, YouTube, TikTok, Stock agencies
const EMBEDDED_METADATA_RE =
  /(?:whatsapp|youtube|tiktok|bytedance|instagram|shutterstock|getty\s*images|istockphoto|adobe\s*stock|vidmate|snaptube|copyright\s*\(c\)|all\s*rights\s*reserved)/i;

export interface CopyrightAuditResult {
  allowed: boolean;
  banner: string;
  reason: string;
  matchedRule?: string;
}

export interface BlockedCopyrightLogEntry {
  id: string;
  timestamp: string;
  source: 'channel_update' | 'video_upload' | 'shop_ad';
  channelHandle: string;
  fileName?: string;
  snippet: string;
  reason: string;
}

const BLOCKED_LOG_KEY = 'darshandhana_copyright_blocked_log_v1';

export function hasCopyrightRisk(parts: Array<string | undefined | null>): boolean {
  const combined = parts.filter(Boolean).join(' ');
  if (!combined) return false;
  return (
    COPYRIGHT_BRAND_MEDIA_RE.test(combined) ||
    COPYRIGHT_CARTOON_RE.test(combined) ||
    COPIED_PLATFORM_RE.test(combined)
  );
}

/**
 * Full Auto-Reject Copyright Audit for Channel Updates, Videos, Photos, Audio & Text.
 * Returns { allowed: false, banner: 'Copyright Content - Upload Not Allowed', reason } on ANY match.
 */
export function auditUploadForCopyright(params: {
  textParts?: Array<string | undefined | null>;
  fileName?: string | null;
  mediaUrl?: string | null;
}): CopyrightAuditResult {
  const allText = [
    ...(params.textParts || []),
    params.fileName || '',
    params.mediaUrl || '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!allText.trim()) {
    return { allowed: true, banner: '', reason: '' };
  }

  const platformMatch = allText.match(COPIED_PLATFORM_RE);
  if (platformMatch) {
    return {
      allowed: false,
      banner: COPYRIGHT_REJECT_BANNER,
      reason: `WhatsApp / YouTube / Social Media ya forwarded/copied file ("${platformMatch[0]}") detect hua. ${ORIGINAL_UPLOAD_WARNING}`,
      matchedRule: platformMatch[0],
    };
  }

  const brandMatch = allText.match(COPYRIGHT_BRAND_MEDIA_RE);
  if (brandMatch) {
    return {
      allowed: false,
      banner: COPYRIGHT_REJECT_BANNER,
      reason: `Copyrighted Song, Movie, TV News ya Watermarked Stock ("${brandMatch[0]}") detect hua. ${ORIGINAL_UPLOAD_WARNING}`,
      matchedRule: brandMatch[0],
    };
  }

  const cartoonMatch = allText.match(COPYRIGHT_CARTOON_RE);
  if (cartoonMatch) {
    return {
      allowed: false,
      banner: COPYRIGHT_REJECT_BANNER,
      reason: `Copyrighted Cartoon ("${cartoonMatch[0]}") allowed nahi hai. ${ORIGINAL_UPLOAD_WARNING}`,
      matchedRule: cartoonMatch[0],
    };
  }

  return { allowed: true, banner: '', reason: '' };
}

/**
 * Lightweight client-side header/metadata byte inspection (first 64 KB + last 16 KB)
 * to catch WhatsApp, YouTube, TikTok, Getty, Shutterstock, or Copyright tags embedded inside uploaded files.
 */
export async function inspectFileForCopyright(file: File): Promise<CopyrightAuditResult> {
  const nameAudit = auditUploadForCopyright({ fileName: file.name });
  if (!nameAudit.allowed) {
    return nameAudit;
  }

  try {
    const headSlice = file.slice(0, Math.min(file.size, 65536));
    const tailSlice = file.size > 65536 ? file.slice(Math.max(0, file.size - 16384), file.size) : null;
    const decoder = new TextDecoder('latin1');
    const headText = decoder.decode(await headSlice.arrayBuffer());
    const tailText = tailSlice ? decoder.decode(await tailSlice.arrayBuffer()) : '';
    const combinedMeta = `${headText} ${tailText}`;

    const metaMatch = combinedMeta.match(EMBEDDED_METADATA_RE);
    if (metaMatch) {
      return {
        allowed: false,
        banner: COPYRIGHT_REJECT_BANNER,
        reason: `File ke metadata me copied/copyrighted source ("${metaMatch[0]}") mila. Sirf apna khud ka banaya original photo/video upload karein.`,
        matchedRule: metaMatch[0],
      };
    }
  } catch {
    // Fallback gracefully if browser restricts reading bytes
  }

  return { allowed: true, banner: '', reason: '' };
}

export function recordBlockedCopyrightAttempt(entry: Omit<BlockedCopyrightLogEntry, 'id' | 'timestamp'>): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = loadBlockedCopyrightLog();
    const next: BlockedCopyrightLogEntry[] = [
      {
        ...entry,
        id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
      ...prev,
    ].slice(0, 50);
    window.localStorage.setItem(BLOCKED_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBlockedCopyrightLog(): BlockedCopyrightLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BLOCKED_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BlockedCopyrightLogEntry[]) : [];
  } catch {
    return [];
  }
}

/**
 * Detects legacy copyrighted, YouTube-watermarked, News, Mixkit, or Pexels IDs
 * so old cached/Firestore items are automatically purged from Home, Shorts, and Songs.
 */
export function isLegacyCopyrightedVideoId(id: string): boolean {
  if (!id) return false;
  return /^(movie-|news-yt-|cricket-yt-|ytv-|yt-|sec-|song-yt-|mk-|px-)/i.test(id);
}

/**
 * Returns true if a video comes from YouTube or contains a YouTube URL/ID.
 */
export function hasYouTubeWatermark(video: {
  id?: string;
  youtubeId?: string;
  videoUrl?: string;
}): boolean {
  if (video.youtubeId && video.youtubeId.trim().length > 0) return true;
  if (video.videoUrl && /(?:youtube\.com|youtu\.be|img\.youtube\.com)/i.test(video.videoUrl)) {
    return true;
  }
  if (video.id && /^(yt-|ytv-|sec-|song-yt-|news-yt-|cricket-yt-)/i.test(video.id)) return true;
  return false;
}

/**
 * Verifies that an external stock video URL belongs strictly to Pixabay
 * (or is a local/user-uploaded video asset). Blocks Pexels & YouTube completely.
 */
export function isAllowedStockOrUserVideo(video: {
  id?: string;
  videoUrl?: string;
  youtubeId?: string;
}): boolean {
  if (hasYouTubeWatermark(video)) return false;
  const url = (video.videoUrl || '').trim();
  if (!url) {
    return Boolean(video.id && video.id.startsWith('upload-'));
  }
  if (
    url.startsWith('blob:') ||
    url.startsWith('/uploads/') ||
    url.startsWith('/api/published-media/') ||
    url.startsWith('data:video/')
  ) {
    return true;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'cdn.pixabay.com' ||
      host.endsWith('.pixabay.com') ||
      host === 'images-assets.nasa.gov'
    );
  } catch {
    return false;
  }
}
