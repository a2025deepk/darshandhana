import { useEffect, useRef } from 'react';
import { computeAutoCoverScale } from '../hooks/useAutoLandscapePlayer';

interface YouTubePinchEmbedProps {
  /** Direct video URL link (e.g. https://www.youtube.com/watch?v=COv52Qyctws) */
  videoLink?: string;
  youtubeId?: string;
  title: string;
  autoplay?: boolean;
  muted?: boolean;
  /** True when active in Landscape Full Screen so video automatically scales to cover without black bars */
  isFullscreen?: boolean;
  /** Forces immediate link reload/autoplay when selecting a card */
  playKey?: string | number;
}

/**
 * Extracts a clean YouTube Video ID strictly from a video link URL (or ID fallback).
 */
export function extractYouTubeIdFromLink(linkOrId?: string): string {
  if (!linkOrId) return '';
  const trimmed = linkOrId.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    const vParam = url.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
    const parts = url.pathname.split('/').filter(Boolean);
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
    if (embedIdx !== -1 && parts[embedIdx + 1]) {
      return parts[embedIdx + 1].slice(0, 11);
    }
    if (url.hostname.includes('youtu.be') && parts[0]) {
      return parts[0].slice(0, 11);
    }
  } catch {
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    if (match?.[1]) return match[1];
  }

  return trimmed;
}

/**
 * Pure Link-Based YouTube Embed Player:
 * - Touch Zooming is completely OFF (NO pinch zoom, NO double-tap zoom, NO drag-pan)
 * - 2-finger touch NEVER zooms and NEVER pauses/stops the video
 * - Centered with display: flex, align-items: center, justify-content: center
 * - Automatically sized large (cover fill) in Landscape Full Screen with ZERO black bars
 * - Video source comes strictly from URL Link
 * - Keeps YouTube's OWN native bottom-right 4-corner Fullscreen button 100% untouched!
 */
export function YouTubePinchEmbed({
  videoLink,
  youtubeId,
  title,
  autoplay = true,
  muted = false,
  isFullscreen = false,
  playKey,
}: YouTubePinchEmbedProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Block 2-finger multi-touch so it never zooms or pauses playback
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    let wasTwoFinger = false;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        wasTwoFinger = true;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 || wasTwoFinger) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (wasTwoFinger) {
        e.preventDefault();
        e.stopPropagation();
        if (e.touches.length === 0) {
          wasTwoFinger = false;
        }
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  const resolvedId = extractYouTubeIdFromLink(videoLink || youtubeId);
  const embedUrl = `https://www.youtube.com/embed/${resolvedId}?autoplay=${autoplay ? 1 : 0}${
    muted ? '&mute=1' : ''
  }&controls=1&fs=1&rel=0&modestbranding=1&playsinline=1`;

  // In Landscape Full Screen, automatically fill screen edge-to-edge (no black bars, no pinching needed!)
  const autoCoverScale = isFullscreen ? computeAutoCoverScale() : 1;

  return (
    <div
      ref={stageRef}
      className="relative w-full h-full bg-black overflow-hidden flex items-center justify-center"
    >
      <div
        className="w-full h-full flex items-center justify-center origin-center"
        style={
          autoCoverScale > 1
            ? { transform: `scale(${autoCoverScale})` }
            : undefined
        }
      >
        <iframe
          key={`${resolvedId}-${playKey ?? ''}`}
          src={embedUrl}
          title={title}
          className="w-full h-full border-0 block bg-black"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
          allowFullScreen
        />
      </div>
    </div>
  );
}
