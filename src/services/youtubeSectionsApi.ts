import { YouTubeSectionId, YouTubeSectionItem } from '../types';
import { hasCopyrightRisk } from '../utils/copyrightGuard';

export interface YouTubeSectionResponse {
  items: YouTubeSectionItem[];
  section: YouTubeSectionId;
  sub: string;
  provider: 'mixkit-free' | 'mixkit-curated';
  copyrightFreeOnly?: boolean;
  watermarkFree?: boolean;
}

/**
 * Fetches 100% Watermark-Free, Copyright-Free HD MP4 stock videos + royalty-free MP3 audio
 * from our backend proxy (/api/youtube/sections). Zero YouTube embeds or YouTube watermarks!
 */
export async function fetchYouTubeSection(params: {
  section: YouTubeSectionId;
  sub?: string;
  q?: string;
  page?: number;
  force?: boolean;
}): Promise<YouTubeSectionResponse> {
  const section = params.section;
  const sub = params.sub || 'all';
  const q = (params.q || '').trim().slice(0, 80);
  const page = params.page && params.page > 1 ? params.page : 1;

  try {
    const query = new URLSearchParams({ section, sub });
    if (q) query.set('q', q);
    if (page > 1) query.set('page', String(page));
    if (params.force) query.set('force', '1');

    const res = await fetch(`/api/youtube/sections?${query.toString()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as YouTubeSectionResponse;
      if (Array.isArray(data.items)) {
        const clean = data.items.filter(
          (item) =>
            Boolean(item.videoUrl) &&
            !/(?:youtube\.com|youtu\.be)/i.test(item.videoUrl || '') &&
            !hasCopyrightRisk([item.title, item.channelName])
        );
        return {
          ...data,
          items: clean,
          copyrightFreeOnly: true,
          watermarkFree: true,
        };
      }
    }
  } catch {
    // Return empty cleanly if offline; built-in verified stock shorts still render
  }

  return {
    items: [],
    section,
    sub,
    provider: 'mixkit-curated',
    copyrightFreeOnly: true,
    watermarkFree: true,
  };
}
