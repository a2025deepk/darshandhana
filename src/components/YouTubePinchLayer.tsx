import { Pause, Play, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clampPanOffset,
  computePinchFillScale,
  PINCH_PULL_THRESHOLD_PX,
} from '../hooks/useAutoLandscapePlayer';
import { useAutoNetworkQuality } from '../hooks/useAutoNetworkQuality';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setPlaybackQuality?: (suggestedQuality: string) => void;
  getAvailableQualityLevels?: () => string[];
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeAPI(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT) {
        resolve(window.YT);
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }

    // Fallback poll in case onYouTubeIframeAPIReady already fired
    const poll = window.setInterval(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        window.clearInterval(poll);
        resolve(window.YT);
      }
    }, 150);
  });

  return ytApiPromise;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function FourCornerIcon({ isFullscreen }: { isFullscreen: boolean }) {
  if (isFullscreen) {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-4 h-4 sm:w-5 sm:h-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
      >
        <path d="M9 4v5H4" />
        <path d="M15 4v5h5" />
        <path d="M9 20v-5H4" />
        <path d="M15 20v-5h5" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 sm:w-5 sm:h-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="square"
    >
      <path d="M4 9V4h5" />
      <path d="M20 9V4h-5" />
      <path d="M4 15v5h5" />
      <path d="M20 15v5h-5" />
    </svg>
  );
}

interface YouTubePinchEmbedProps {
  /** Direct video URL link (e.g. https://www.youtube.com/watch?v=COv52Qyctws) */
  videoLink?: string;
  youtubeId?: string;
  title: string;
  autoplay?: boolean;
  muted?: boolean;
  isFullscreen?: boolean;
  onToggleRotate?: () => void;
  onEnterFullscreen?: () => void;
  onExitFullscreen?: () => void;
  pinchZoom: number;
  pan: { x: number; y: number };
  zoomToast: string | null;
  onPinchZoomChange: (nextScale: number) => void;
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onFlashZoomToast: (label: string) => void;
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
 * Real YouTube-Style Link Player:
 * 1. Touch anywhere on the video -> Video NEVER pauses and NEVER zooms! Only shows/hides the overlay controls (auto-hides in 2.6s).
 * 2. Play / Pause works ONLY when tapping the Play/Pause button (real YouTube IFrame API + postMessage fallback).
 * 3. Pull 2 fingers apart/together (>12px pull threshold) -> Smooth real-time zoom (1x-3x) right from the center, BOTH in Portrait & Rotated Full Screen!
 * 4. Rotate / 4-corner Fullscreen button rotates video to Landscape EVEN WHEN Phone Auto-Rotate is OFF!
 */
export function YouTubePinchEmbed({
  videoLink,
  youtubeId,
  title,
  autoplay = true,
  muted = false,
  isFullscreen = false,
  onToggleRotate,
  onEnterFullscreen,
  onExitFullscreen,
  pinchZoom,
  pan,
  zoomToast,
  onPinchZoomChange,
  onPanChange,
  onFlashZoomToast,
  playKey,
}: YouTubePinchEmbedProps) {
  const resolvedId = extractYouTubeIdFromLink(videoLink || youtubeId);
  const { youtubeQuality, reportBuffering } = useAutoNetworkQuality();

  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [hasStartedPlayback, setHasStartedPlayback] = useState(false);
  const [isMuted, setIsMuted] = useState(muted);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoTransformRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const gestureLayerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const autoplayCheckTimerRef = useRef<number | null>(null);
  const bufferingTimerRef = useRef<number | null>(null);
  const youtubeQualityRef = useRef(youtubeQuality);
  youtubeQualityRef.current = youtubeQuality;

  const pinchStartDistRef = useRef<number | null>(null);
  const pinchActiveDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const wasPinchingRef = useRef<boolean>(false);
  const pinchZoomRef = useRef<number>(pinchZoom);
  const panRef = useRef<{ x: number; y: number }>(pan);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const isFullscreenRef = useRef<boolean>(isFullscreen);
  const onEnterFullscreenRef = useRef(onEnterFullscreen);
  const onExitFullscreenRef = useRef(onExitFullscreen);

  pinchZoomRef.current = pinchZoom;
  panRef.current = pan;
  isPlayingRef.current = isPlaying;
  isFullscreenRef.current = isFullscreen;
  onEnterFullscreenRef.current = onEnterFullscreen;
  onExitFullscreenRef.current = onExitFullscreen;

  const scheduleAutoHide = useCallback((ms = 2600) => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (isPlayingRef.current) {
        setControlsVisible(false);
      }
    }, ms);
  }, []);

  const sendPostMessageCommand = useCallback((func: string, args: unknown[] = []) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {
      // Ignore cross-origin postMessage error
    }
  }, []);

  // Sync external muted prop (e.g., during mid-roll ad)
  useEffect(() => {
    setIsMuted(muted);
    if (ytPlayerRef.current) {
      if (muted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    } else {
      sendPostMessageCommand(muted ? 'mute' : 'unMute');
    }
  }, [muted, sendPostMessageCommand]);

  // Seamlessly apply adaptive Auto Quality (480p on slow network, 1080p Full HD on fast network) without stopping video
  useEffect(() => {
    if (ytPlayerRef.current?.setPlaybackQuality) {
      try {
        ytPlayerRef.current.setPlaybackQuality(youtubeQuality);
      } catch {
        // Ignore player quality error
      }
    }
    sendPostMessageCommand('setPlaybackQuality', [youtubeQuality]);
  }, [youtubeQuality, sendPostMessageCommand]);

  // Attach official YouTube IFrame Player API to the iframe whenever video link changes
  useEffect(() => {
    let cancelled = false;
    setCurrentTime(0);
    setDuration(0);
    setHasStartedPlayback(false);
    setIsPlaying(autoplay);
    setControlsVisible(true);

    const mountPlayer = async () => {
      try {
        const YT = await loadYouTubeIframeAPI();
        if (cancelled || !iframeRef.current) return;

        ytPlayerRef.current = null;

        const player = new YT.Player(iframeRef.current, {
          events: {
            onReady: (event) => {
              if (cancelled) return;
              ytPlayerRef.current = event.target;
              // Set Auto Quality immediately: 480p ('large') on slow network, 1080p ('hd1080') on fast network
              try {
                event.target.setPlaybackQuality?.(youtubeQualityRef.current);
              } catch {
                // Ignore
              }
              const dur = event.target.getDuration?.() ?? 0;
              if (dur > 0) setDuration(dur);
              if (muted) {
                event.target.mute();
              }
              if (autoplay) {
                event.target.playVideo();
                // On live/shared mobile links where browsers block unmuted autoplay, fallback to muted autoplay so video starts immediately!
                if (autoplayCheckTimerRef.current) {
                  window.clearTimeout(autoplayCheckTimerRef.current);
                }
                autoplayCheckTimerRef.current = window.setTimeout(() => {
                  if (cancelled) return;
                  try {
                    const st = event.target.getPlayerState?.();
                    if (st !== 1 && st !== 3) {
                      event.target.mute();
                      setIsMuted(true);
                      event.target.playVideo();
                    }
                  } catch {
                    // Ignore state check error
                  }
                }, 700);
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              if (bufferingTimerRef.current) {
                window.clearTimeout(bufferingTimerRef.current);
                bufferingTimerRef.current = null;
              }
              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED, 3 = BUFFERING
              if (state === 1) {
                setHasStartedPlayback(true);
                setIsPlaying(true);
                const dur = event.target.getDuration?.() ?? 0;
                if (dur > 0) setDuration(dur);
                scheduleAutoHide(2200);
              } else if (state === 3) {
                // If buffering lasts > 2.2s, drop silently to 480p ('large') so video keeps flowing without stopping!
                bufferingTimerRef.current = window.setTimeout(() => {
                  if (cancelled) return;
                  reportBuffering();
                  try {
                    event.target.setPlaybackQuality?.('large');
                  } catch {
                    // Ignore
                  }
                }, 2200);
              } else if (state === 2 || state === 0) {
                setIsPlaying(false);
                setControlsVisible(true);
                if (hideTimerRef.current) {
                  window.clearTimeout(hideTimerRef.current);
                  hideTimerRef.current = null;
                }
              }
            },
          },
        });
        ytPlayerRef.current = player;
      } catch {
        // Fallback: native iframe stays clickable while !hasStartedPlayback
      }
    };

    void mountPlayer();

    return () => {
      cancelled = true;
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (autoplayCheckTimerRef.current) {
        window.clearTimeout(autoplayCheckTimerRef.current);
        autoplayCheckTimerRef.current = null;
      }
      if (bufferingTimerRef.current) {
        window.clearTimeout(bufferingTimerRef.current);
        bufferingTimerRef.current = null;
      }
      // Do not call player.destroy() on React-managed iframe node to avoid DOM removeChild mismatch when switching videos
      ytPlayerRef.current = null;
    };
  }, [resolvedId, playKey, autoplay, muted, scheduleAutoHide, reportBuffering]);

  // Poll live playback progress for the YouTube red seek bar
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = ytPlayerRef.current;
      if (!p) return;
      try {
        const cur = p.getCurrentTime?.();
        const dur = p.getDuration?.();
        if (typeof cur === 'number' && Number.isFinite(cur)) {
          setCurrentTime(cur);
        }
        if (typeof dur === 'number' && dur > 0) {
          setDuration(dur);
        }
      } catch {
        // Ignore while player initializes
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [resolvedId, playKey]);

  // Play / Pause ONLY when user explicitly taps the Play/Pause button!
  const handleTogglePlayPause = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    const nextPlay = !isPlaying;
    setIsPlaying(nextPlay);

    if (nextPlay) {
      if (ytPlayerRef.current) {
        if (!isMuted) ytPlayerRef.current.unMute();
        ytPlayerRef.current.playVideo();
      } else {
        if (!isMuted) sendPostMessageCommand('unMute');
        sendPostMessageCommand('playVideo');
      }
      scheduleAutoHide(2400);
    } else {
      if (ytPlayerRef.current) {
        ytPlayerRef.current.pauseVideo();
      } else {
        sendPostMessageCommand('pauseVideo');
      }
      setControlsVisible(true);
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    }
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (ytPlayerRef.current) {
      if (nextMuted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    } else {
      sendPostMessageCommand(nextMuted ? 'mute' : 'unMute');
    }
    scheduleAutoHide(2600);
  };

  const handleSeek = (nextSec: number) => {
    setCurrentTime(nextSec);
    if (ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(nextSec, true);
    } else {
      sendPostMessageCommand('seekTo', [nextSec, true]);
    }
    scheduleAutoHide(2600);
  };

  // PULL-ONLY 2-Finger Gesture:
  // - In Portrait: pulling 2 fingers apart immediately opens Landscape Full Screen (without pausing video!)
  // - In Full Screen: pulling 2 fingers apart smoothly expands to fill the ENTIRE screen (60fps DOM transform + snap to fill!),
  //   pinching in returns to Original (1.0x), and pinching in again at 1.0x cleanly returns to Portrait!
  // - 1-finger tap NEVER pauses & NEVER zooms; 1-finger vertical scroll in Portrait works smoothly!
  useEffect(() => {
    const layer = gestureLayerRef.current;
    if (!layer) return;

    let tapStart: { x: number; y: number; t: number } | null = null;
    let didDrag = false;
    let triggeredFsChange = false;
    let liveScale = pinchZoomRef.current;
    let livePan = panRef.current;

    const writeLiveDomTransform = (scale: number, p: { x: number; y: number }) => {
      liveScale = scale;
      livePan = p;
      const node = videoTransformRef.current;
      if (!node) return;
      if (scale <= 1.01 && p.x === 0 && p.y === 0) {
        node.style.transform = '';
      } else {
        node.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) scale(${scale})`;
      }
    };

    const commitScaleAndPan = (nextScale: number, nextPan?: { x: number; y: number }) => {
      const clampedScale = Math.max(1, Math.min(3, Number(nextScale.toFixed(2))));
      let resolvedPan = { x: 0, y: 0 };
      if (clampedScale > 1.01) {
        const rect = stageRef.current?.getBoundingClientRect();
        const w = rect?.width ?? window.innerWidth;
        const h = rect?.height ?? window.innerHeight;
        const base = nextPan ?? livePan;
        resolvedPan = clampPanOffset(base.x, base.y, clampedScale, w, h);
      }
      writeLiveDomTransform(clampedScale, resolvedPan);
      onPinchZoomChange(clampedScale);
      onPanChange(resolvedPan);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        e.stopPropagation();
        wasPinchingRef.current = true;
        triggeredFsChange = false;
        tapStart = null;
        dragStartRef.current = null;
        liveScale = pinchZoomRef.current;
        livePan = panRef.current;
        setIsInteracting(true);
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.max(1, Math.hypot(dx, dy));
        pinchActiveDistRef.current = null;
        pinchStartScaleRef.current = pinchZoomRef.current;
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        tapStart = { x: t.clientX, y: t.clientY, t: Date.now() };
        didDrag = false;
        if (pinchZoomRef.current > 1.02) {
          dragStartRef.current = {
            x: t.clientX,
            y: t.clientY,
            panX: panRef.current.x,
            panY: panRef.current.y,
          };
        } else {
          dragStartRef.current = null;
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && pinchStartDistRef.current) {
        e.preventDefault();
        e.stopPropagation();
        wasPinchingRef.current = true;
        tapStart = null;
        dragStartRef.current = null;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const delta = dist - pinchStartDistRef.current;

        // Require actual finger pulling (>12px) — touching alone NEVER zooms!
        if (!pinchActiveDistRef.current) {
          if (Math.abs(delta) < PINCH_PULL_THRESHOLD_PX) {
            return;
          }
          pinchActiveDistRef.current = dist;
          pinchStartScaleRef.current = pinchZoomRef.current;
        }

        // In Portrait: pulling 2 fingers apart (>24px) immediately expands video into Landscape Full Screen!
        if (!isFullscreenRef.current && delta > 24 && onEnterFullscreenRef.current && !triggeredFsChange) {
          triggeredFsChange = true;
          onEnterFullscreenRef.current();
          onFlashZoomToast('Full Screen');
          return;
        }

        // In Full Screen at 1.0x Original: pinching 2 fingers strongly inward (<-44px) exits back to Portrait cleanly
        if (
          isFullscreenRef.current &&
          pinchStartScaleRef.current <= 1.04 &&
          delta < -44 &&
          onExitFullscreenRef.current &&
          !triggeredFsChange
        ) {
          triggeredFsChange = true;
          onExitFullscreenRef.current();
          return;
        }

        // Responsive 60fps direct-DOM zoom so a natural pull effortlessly fills the full screen!
        const rawRatio = dist / pinchActiveDistRef.current;
        const boostedRatio = 1 + (rawRatio - 1) * 1.45;
        const clamped = Math.max(
          1,
          Math.min(3, Number((pinchStartScaleRef.current * boostedRatio).toFixed(2)))
        );

        let nextPan = { x: 0, y: 0 };
        if (clamped > 1.01) {
          const rect = stageRef.current?.getBoundingClientRect();
          const w = rect?.width ?? window.innerWidth;
          const h = rect?.height ?? window.innerHeight;
          nextPan = clampPanOffset(livePan.x, livePan.y, clamped, w, h);
        }
        writeLiveDomTransform(clamped, nextPan);

        const fillScale = computePinchFillScale();
        if (clamped <= 1.05) {
          onFlashZoomToast('Original');
        } else if (clamped >= fillScale - 0.14 && clamped <= fillScale + 0.14) {
          onFlashZoomToast('Zoomed to fill');
        } else {
          onFlashZoomToast(`${clamped.toFixed(1)}x`);
        }
      } else if (e.touches.length === 1 && dragStartRef.current && pinchZoomRef.current > 1.02) {
        const t = e.touches[0];
        const dx = t.clientX - dragStartRef.current.x;
        const dy = t.clientY - dragStartRef.current.y;
        if (Math.hypot(dx, dy) > 8) {
          e.preventDefault();
          e.stopPropagation();
          didDrag = true;
          tapStart = null;
          setIsInteracting(true);
          const rect = stageRef.current?.getBoundingClientRect();
          const w = rect?.width ?? window.innerWidth;
          const h = rect?.height ?? window.innerHeight;
          const clampedPan = clampPanOffset(
            dragStartRef.current.panX + dx,
            dragStartRef.current.panY + dy,
            pinchZoomRef.current,
            w,
            h
          );
          writeLiveDomTransform(pinchZoomRef.current, clampedPan);
        }
      } else if (e.touches.length === 1 && tapStart) {
        const moved = Math.hypot(
          e.touches[0].clientX - tapStart.x,
          e.touches[0].clientY - tapStart.y
        );
        if (moved > 14) {
          tapStart = null;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (wasPinchingRef.current) {
        e.preventDefault();
        e.stopPropagation();
        if (e.touches.length < 2 && pinchStartDistRef.current) {
          const didPull = Boolean(pinchActiveDistRef.current);
          const startScale = pinchStartScaleRef.current;
          pinchStartDistRef.current = null;
          pinchActiveDistRef.current = null;
          setIsInteracting(false);

          if (didPull && !triggeredFsChange) {
            const fillScale = computePinchFillScale();
            if (liveScale < 1.08) {
              commitScaleAndPan(1, { x: 0, y: 0 });
              onFlashZoomToast('Original');
            } else if (startScale <= 1.05 && liveScale >= 1.12 && liveScale < fillScale + 0.15) {
              // Pulling outward from Original smoothly snaps edge-to-edge to Full Screen Fill!
              commitScaleAndPan(fillScale);
              onFlashZoomToast('Zoomed to fill');
            } else {
              commitScaleAndPan(liveScale, livePan);
            }
          }
        }
        if (e.touches.length === 0) {
          wasPinchingRef.current = false;
          triggeredFsChange = false;
          tapStart = null;
          dragStartRef.current = null;
          setIsInteracting(false);
        }
        return;
      }

      if (e.touches.length === 0) {
        if (didDrag && dragStartRef.current) {
          commitScaleAndPan(liveScale, livePan);
        }
        dragStartRef.current = null;
        setIsInteracting(false);

        // Simple tap on video surface -> NEVER pauses & NEVER zooms; ONLY toggles Play/Pause/Rotate overlay!
        if (tapStart && !didDrag && Date.now() - tapStart.t < 300) {
          e.preventDefault();
          e.stopPropagation();
          setControlsVisible((prev) => {
            const next = !prev;
            if (next) {
              scheduleAutoHide(2800);
            } else if (hideTimerRef.current) {
              window.clearTimeout(hideTimerRef.current);
              hideTimerRef.current = null;
            }
            return next;
          });
        }
        tapStart = null;
      }
    };

    layer.addEventListener('touchstart', onTouchStart, { passive: false });
    layer.addEventListener('touchmove', onTouchMove, { passive: false });
    layer.addEventListener('touchend', onTouchEnd, { passive: false });
    layer.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      layer.removeEventListener('touchstart', onTouchStart);
      layer.removeEventListener('touchmove', onTouchMove);
      layer.removeEventListener('touchend', onTouchEnd);
      layer.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [onPinchZoomChange, onPanChange, onFlashZoomToast, scheduleAutoHide]);

  const validOrigin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';
  const embedUrl = `https://www.youtube.com/embed/${resolvedId}?enablejsapi=1&autoplay=${
    autoplay ? 1 : 0
  }${muted ? '&mute=1' : ''}&controls=0&fs=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3${validOrigin}`;

  const transformStyle =
    pinchZoom > 1 || pan.x !== 0 || pan.y !== 0
      ? { transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${pinchZoom})` }
      : undefined;

  const handleDesktopSurfaceClick = () => {
    setControlsVisible((prev) => {
      const next = !prev;
      if (next) {
        scheduleAutoHide(2800);
      } else if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      return next;
    });
  };

  return (
    <div
      ref={stageRef}
      data-interactive="true"
      className="relative w-full h-full bg-black overflow-hidden flex items-center justify-center select-none"
    >
      {/* Centered YouTube Video Frame — zooms smoothly from center ONLY when user pulls 2 fingers */}
      <div
        ref={videoTransformRef}
        className={`w-full h-full flex items-center justify-center origin-center will-change-transform ${
          isInteracting ? '' : 'transition-transform duration-150 ease-out'
        }`}
        style={transformStyle}
      >
        <iframe
          key={`${resolvedId}-${playKey ?? ''}`}
          ref={iframeRef}
          src={embedUrl}
          title={title}
          referrerPolicy="strict-origin-when-cross-origin"
          className={`w-full h-full border-0 block bg-black ${
            hasStartedPlayback ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
          allowFullScreen
        />
      </div>

      {/* Full-surface touch layer:
          - Before playback starts: pointer-events-none so strict mobile/live links can ALWAYS start playback with 1 direct tap on YouTube!
          - Once playing: active overlay — 1-tap shows/hides buttons (NEVER pauses!), 2-finger pull opens Full Screen / Zooms to fill (NEVER pauses!) */}
      <div
        ref={gestureLayerRef}
        data-interactive="true"
        onClick={handleDesktopSurfaceClick}
        className={`absolute inset-0 z-10 ${
          hasStartedPlayback ? 'pointer-events-auto' : 'pointer-events-none'
        } ${isFullscreen ? 'touch-none' : 'touch-pan-y'}`}
      />

      {/* Quick Unmute button when mobile browser forced muted autoplay on a live/shared link */}
      {hasStartedPlayback && isMuted && !muted && (
        <button
          type="button"
          data-interactive="true"
          onClick={handleToggleMute}
          className="absolute top-3 left-3 z-30 px-3 py-1.5 rounded-lg bg-black/75 hover:bg-[#E11D48] text-white text-xs font-bold flex items-center gap-1.5 shadow-lg cursor-pointer"
        >
          <VolumeX className="w-4 h-4" />
          <span>Sound On</span>
        </button>
      )}

      {/* YouTube-style Controls Overlay (shown once playback starts; Play/Pause ONLY via button!) */}
      <div
        aria-hidden={!controlsVisible || !hasStartedPlayback}
        className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between transition-opacity duration-200 ${
          controlsVisible && hasStartedPlayback ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Subtle scrim only when controls are visible */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />

        {/* Top Row: subtle spacing */}
        <div className="relative h-6" />

        {/* Center Play / Pause Button — ONLY this pauses or plays the video! */}
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            data-interactive="true"
            onClick={handleTogglePlayPause}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-black/65 hover:bg-[#E11D48] text-white shadow-2xl backdrop-blur-sm flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-7 h-7 fill-white" />
            ) : (
              <Play className="w-7 h-7 fill-white ml-1" />
            )}
          </button>
        </div>

        {/* Bottom YouTube-Style Control Bar: Red Seek Bar + Play/Pause + Mute + Rotate/Fullscreen */}
        <div
          data-interactive="true"
          onClick={(e) => e.stopPropagation()}
          className={`relative px-3 pb-2.5 pt-2 ${
            controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {duration > 0 && (
            <input
              type="range"
              min={0}
              max={duration}
              step={1}
              value={Math.min(currentTime, duration)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Video seek progress"
              className="w-full h-1.5 accent-[#FF0000] cursor-pointer mb-1.5"
            />
          )}

          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-white" />
                ) : (
                  <Play className="w-4 h-4 fill-white ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {duration > 0 && (
                <span className="font-mono-num text-[11px] font-semibold text-white/95 ml-1">
                  {formatSeconds(currentTime)} / {formatSeconds(duration)}
                </span>
              )}
            </div>

            {/* Bottom-Right Rotate + 4-Corner Full Screen Button (works even when Phone Auto-Rotate is OFF!) */}
            {onToggleRotate && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleRotate();
                  }}
                  aria-label={isFullscreen ? 'Rotate back to Portrait' : 'Rotate to Landscape'}
                  title="Rotate video even if Phone Auto-Rotate is OFF"
                  className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-[#E11D48] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleRotate();
                  }}
                  aria-label={isFullscreen ? 'Exit Full Screen' : 'Full Screen Landscape'}
                  title={isFullscreen ? 'Exit Full Screen' : 'Full Screen Landscape'}
                  className="w-9 h-9 rounded-lg hover:bg-white/15 text-white flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                >
                  <FourCornerIcon isFullscreen={isFullscreen} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pull-to-Zoom feedback toast (shows ONLY while pulling 2 fingers!) */}
      {zoomToast && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-lg bg-black/75 text-white text-xs sm:text-sm font-semibold tracking-tight shadow-lg">
          {zoomToast}
        </div>
      )}
    </div>
  );
}
