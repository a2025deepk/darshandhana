/**
 * Strict Copyright & Watermark Protection Guard for DarshanDhana.
 * Blocks ALL T-Series, Bollywood, Bhojpuri, YouTube-watermarked videos, Pexels,
 * commercial record labels, movie studios, TV news channels, and cricket broadcasters.
 * Allows ONLY Pixabay videos/images and original user uploads.
 */

const COPYRIGHT_RISK_RE =
  /\b(t-?series|t\s+series|tseries|bhushan\s*kumar|gulshan\s*kumar|zee\s*music|sony\s*music|saregama|tips\s*official|tips\s*music|wave\s*music|yrf|yash\s*raj|dharma\s*productions|red\s*chillies|pen\s*movies|goldmines|aditya\s*music|speed\s*records|white\s*hill|netflix|prime\s*video|amazon\s*prime|hotstar|jio\s*cinema|jiocinema|star\s*sports|sony\s*liv|aaj\s*tak|abp\s*news|ndtv|zee\s*news|republic\s*bharat|india\s*tv|news18|icc|bcci|ipl\s*20\d\d|cricket\s*australia|england\s*cricket|sports\s*tak|bollywood|tollywood|kollywood|bhojpuri|filmi|movie\s*song|film\s*song|soundtrack|item\s*song|hindi\s*movie|hindi\s*song|playback\s*singer|lyrical\s*video|full\s*song|official\s*video|arijit\s*singh|pawan\s*singh|khesari\s*lal|kishore\s*kumar|shreya\s*ghoshal|lata\s*mangeshkar|udit\s*narayan|neha\s*kakkar|badshah|honey\s*singh|diljit|pushpa\s*2|jawan|kgf\s*2|stree\s*2|salaar|kalki|pathaan|devara|official\s*trailer|official\s*music\s*video|full\s*video\s*song|shutterstock|getty\s*images|istock|adobe\s*stock|storyblocks|watermark|vlogger\s*varun)\b/i;

export function hasCopyrightRisk(parts: Array<string | undefined | null>): boolean {
  const combined = parts.filter(Boolean).join(' ');
  if (!combined) return false;
  return COPYRIGHT_RISK_RE.test(combined);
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
