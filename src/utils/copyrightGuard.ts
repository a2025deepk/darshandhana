/**
 * Strict Copyright & Watermark Protection Guard for DarshanDhana.
 * Blocks YouTube-watermarked videos, commercial record labels, movie studios,
 * cricket broadcasters, TV news channels, and stock watermark terms.
 */

const COPYRIGHT_RISK_RE =
  /\b(t-?series|zee\s*music|sony\s*music|saregama|tips\s*official|tips\s*music|wave\s*music|yrf|yash\s*raj|dharma\s*productions|red\s*chillies|pen\s*movies|goldmines|aditya\s*music|speed\s*records|white\s*hill|netflix|prime\s*video|amazon\s*prime|hotstar|jio\s*cinema|jiocinema|star\s*sports|sony\s*liv|aaj\s*tak|abp\s*news|ndtv|zee\s*news|republic\s*bharat|india\s*tv|news18|icc|bcci|ipl\s*20\d\d|cricket\s*australia|england\s*cricket|sports\s*tak|bollywood|bhojpuri|arijit\s*singh|pawan\s*singh|khesari\s*lal|kishore\s*kumar|shreya\s*ghoshal|lata\s*mangeshkar|udit\s*narayan|neha\s*kakkar|badshah|honey\s*singh|diljit|pushpa\s*2|jawan|kgf\s*2|stree\s*2|salaar|kalki|pathaan|devara|official\s*trailer|official\s*music\s*video|full\s*video\s*song|shutterstock|getty\s*images|istock|adobe\s*stock|storyblocks|watermark|vlogger\s*varun)\b/i;

export function hasCopyrightRisk(parts: Array<string | undefined | null>): boolean {
  const combined = parts.filter(Boolean).join(' ');
  if (!combined) return false;
  return COPYRIGHT_RISK_RE.test(combined);
}

/**
 * Detects legacy copyrighted or YouTube-watermarked IDs so old cached/Firestore items
 * are automatically removed from Home, Shorts, and Songs.
 */
export function isLegacyCopyrightedVideoId(id: string): boolean {
  if (!id) return false;
  return /^(movie-|news-yt-|cricket-yt-|ytv-aajtak-|ytv-abp-|ytv-ndtv-|yt-search-|sec-shorts-|sec-movie_trailers-|sec-all_trailers-|sec-shayari-|song-yt-)/i.test(
    id
  );
}

/**
 * Returns true if a video comes from YouTube (which displays YouTube watermark/branding
 * and may carry third-party copyright claims) or contains a YouTube URL.
 */
export function hasYouTubeWatermark(video: {
  id?: string;
  youtubeId?: string;
  videoUrl?: string;
}): boolean {
  if (video.youtubeId && video.youtubeId.trim().length > 0) return true;
  if (video.videoUrl && /(?:youtube\.com|youtu\.be)/i.test(video.videoUrl)) return true;
  if (video.id && /^(yt-|ytv-|sec-|song-yt-|news-yt-|cricket-yt-)/i.test(video.id)) return true;
  return false;
}
