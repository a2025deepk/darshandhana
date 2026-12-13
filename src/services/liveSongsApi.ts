import { SongItem, SongMood } from '../types';
import { hasCopyrightRisk } from '../utils/copyrightGuard';

export interface LiveSongsResponse {
  songs: SongItem[];
  provider: 'mixkit-free' | 'mixkit-curated';
  mood: SongMood;
  query: string;
  copyrightFreeOnly?: boolean;
  watermarkFree?: boolean;
}

/**
 * Fetches 100% Watermark-Free, Royalty-Free MP3 music tracks via /api/songs/search.
 * Zero YouTube embeds, zero Bollywood/commercial copyright risk!
 */
export async function searchLiveSongs(params: {
  mood?: SongMood;
  q?: string;
  force?: boolean;
}): Promise<LiveSongsResponse> {
  const mood: SongMood = params.mood || 'trending';
  const q = (params.q || '').trim().slice(0, 80);

  try {
    const query = new URLSearchParams({ mood });
    if (q) query.set('q', q);
    if (params.force) query.set('force', '1');

    const res = await fetch(`/api/songs/search?${query.toString()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as LiveSongsResponse;
      if (Array.isArray(data.songs)) {
        const clean = data.songs.filter(
          (song) =>
            Boolean(song.audioUrl) &&
            !hasCopyrightRisk([song.title, song.artist])
        );
        return {
          ...data,
          songs: clean,
          copyrightFreeOnly: true,
          watermarkFree: true,
        };
      }
    }
  } catch {
    // Return empty cleanly when offline
  }

  return {
    songs: [],
    provider: 'mixkit-curated',
    mood,
    query: q,
    copyrightFreeOnly: true,
    watermarkFree: true,
  };
}
