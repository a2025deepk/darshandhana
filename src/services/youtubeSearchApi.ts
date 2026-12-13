import { VideoItem } from '../types';
import { hasCopyrightRisk, isAllowedStockOrUserVideo } from '../utils/copyrightGuard';

interface RawStockSearchItem {
  id?: string;
  videoId?: string;
  title?: string;
  channelName?: string;
  thumbnail?: string;
  videoUrl?: string;
  audioUrl?: string;
  timeAgo?: string;
  durationLabel?: string;
}

/**
 * Searches 100% Pixabay & Pexels Watermark-Free HD MP4 stock videos (ZERO T-Series, Bollywood, or YouTube).
 */
export async function searchLiveYouTubeVideos(query: string): Promise<VideoItem[]> {
  const cleaned = query.trim().slice(0, 80);
  if (!cleaned) return [];

  try {
    const params = new URLSearchParams({ q: cleaned });
    const res = await fetch(`/api/youtube/search?${params.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: RawStockSearchItem[] };
    const rawItems = Array.isArray(data.items) ? data.items : [];

    const mapped: VideoItem[] = [];
    for (const item of rawItems) {
      const videoUrl = String(item.videoUrl || '').trim();
      const title = String(item.title || '').trim();
      const channelName = String(item.channelName || 'Pexels Free Video').trim();
      if (!videoUrl || !isAllowedStockOrUserVideo({ id: item.id, videoUrl })) continue;
      if (!title || hasCopyrightRisk([title, channelName, videoUrl])) continue;

      const handleSlug = channelName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 18);
      const initials =
        channelName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('') || 'PX';

      mapped.push({
        id: item.id || `px-search-${item.videoId || mapped.length}`,
        format: 'full',
        title,
        handle: `@${handleSlug || 'pexels_pixabay'}`,
        channelName,
        subscribers: 0,
        caption: `${title} — 100% Pixabay / Pexels Free Stock`,
        hashtags: ['#Pexels', '#Pixabay', '#NoCopyright'],
        category: 'Free Stock',
        durationSec: 18,
        durationLabel: item.durationLabel || 'HD Free',
        views: 0,
        likes: 0,
        comments: [],
        thumbnail: item.thumbnail || '',
        videoUrl,
        audioUrl: item.audioUrl || undefined,
        avatarBg: '#10B981',
        avatarInitials: initials,
        publishedAt: item.timeAgo || 'Pixabay / Pexels Free',
        sceneTone: 'sunset',
        coinReward: 0,
        moderationStatus: 'approved',
      });
    }

    return mapped;
  } catch {
    return [];
  }
}
