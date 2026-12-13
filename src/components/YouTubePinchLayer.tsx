import {
  ArrowLeft,
  FastForward,
  Gauge,
  Pause,
  Play,
  Rewind,
  RotateCw,
  Settings,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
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
  setVolume?: (volume: number) => void;
  getVolume?: () => number;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setPlaybackRate?: (suggestedRate: number) => void;
  getPlaybackRate?: () => number;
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

const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const QUALITY_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'large', label: '480p' },
  { id: 'hd720', label: '720p' },
  { id: 'hd1080', label: '1080p' },
] as const;

type QualityPreference = (typeof QUALITY_OPTIONS)[number]['id'];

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

    const poll = window.setInterval(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        window.clearInterval(poll);
        resolve(window.YT);
      }
    }, 150);
  });

  return ytApiPromise;
}

/** Signals explicit user audio authorization to mobile browsers during Play/Unmute taps */
function unlockMobileAudioContext() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 150);
  } catch {
    // Ignore audio context errors
  }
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
  onClosePlayer?: () => void;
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
 * 1. Reliable mobile & live-link playback + audio sync (auto-recovers from browser autoplay pause/mute,
 *    never pauses when toggling sound, always restores sound at 100% volume on Play/Unmute!).
 * 2. Settings (gear) button right on the player with Video Zoom Ratio (Original / Fit / Fill / 1.0x-3.0x),
 *    Playback Speed (0.5x - 2x), and Auto Quality (480p slow / 1080p fast).
 * 3. Touch anywhere -> NEVER pauses & NEVER zooms; only toggles controls overlay.
 * 4. Pull 2 fingers apart/together (>12px) -> Opens Full Screen / Smooth 60fps Zoom to Fill.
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
  onClosePlayer,
  pinchZoom,
  pan,
  zoomToast,
  onPinchZoomChange,
  onPanChange,
  onFlashZoomToast,
  playKey,
}: YouTubePinchEmbedProps) {
  const resolvedId = extractYouTubeIdFromLink(videoLink || youtubeId);
  const { autoQuality, youtubeQuality, reportBuffering } = useAutoNetworkQuality();

  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [hasStartedPlayback, setHasStartedPlayback] = useState(false);
  const [isMuted, setIsMuted] = useState(muted);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [qualityPref, setQualityPref] = useState<QualityPreference>('auto');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoTransformRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const gestureLayerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const bufferingTimerRef = useRef<number | null>(null);
  const userPausedRef = useRef<boolean>(false);
  const userExplicitlyMutedRef = useRef<boolean>(muted);

  const effectiveYouTubeQuality = qualityPref === 'auto' ? youtubeQuality : qualityPref;
  const effectiveYouTubeQualityRef = useRef(effectiveYouTubeQuality);
  effectiveYouTubeQualityRef.current = effectiveYouTubeQuality;

  const qualityPrefRef = useRef<QualityPreference>(qualityPref);
  qualityPrefRef.current = qualityPref;

  const playbackSpeedRef = useRef(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;

  const pinchStartDistRef = useRef<number | null>(null);
  const pinchActiveDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const wasPinchingRef = useRef<boolean>(false);
  const pinchZoomRef = useRef<number>(pinchZoom);
  const panRef = useRef<{ x: number; y: number }>(pan);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const isFullscreenRef = useRef<boolean>(isFullscreen);
  const settingsOpenRef = useRef<boolean>(settingsOpen);
  const onEnterFullscreenRef = useRef(onEnterFullscreen);
  const onExitFullscreenRef = useRef(onExitFullscreen);

  pinchZoomRef.current = pinchZoom;
  panRef.current = pan;
  isPlayingRef.current = isPlaying;
  isFullscreenRef.current = isFullscreen;
  settingsOpenRef.current = settingsOpen;
  onEnterFullscreenRef.current = onEnterFullscreen;
  onExitFullscreenRef.current = onExitFullscreen;

  const scheduleAutoHide = useCallback((ms = 2600) => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (settingsOpenRef.current) return;
    hideTimerRef.current = window.setTimeout(() => {
      if (isPlayingRef.current && !settingsOpenRef.current) {
        setControlsVisible(false);
      }
    }, ms);
  }, []);

  // Briefly reveal Back + controls for 2.8s right after entering fullscreen, then auto-hide cleanly
  useEffect(() => {
    if (isFullscreen) {
      setControlsVisible(true);
      scheduleAutoHide(2800);
    } else if (isPlayingRef.current) {
      setControlsVisible(false);
    }
  }, [isFullscreen, scheduleAutoHide]);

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

  // Force unmute + 100% volume + keep playing (fixes Chrome Mobile silent audio on live/shared links!)
  const forceUnmuteAndPlay = useCallback(
    (ensurePlaying = true) => {
      unlockMobileAudioContext();
      userExplicitlyMutedRef.current = false;
      setIsMuted(false);

      const p = ytPlayerRef.current;
      try {
        p?.unMute?.();
        p?.setVolume?.(100);
      } catch {
        // Ignore
      }
      sendPostMessageCommand('unMute');
      sendPostMessageCommand('setVolume', [100]);

      if (ensurePlaying) {
        userPausedRef.current = false;
        setIsPlaying(true);
        try {
          p?.playVideo?.();
        } catch {
          // Ignore
        }
        sendPostMessageCommand('playVideo');

        // Re-verify 220ms later so mobile Chrome never silently pauses when unmuting!
        window.setTimeout(() => {
          const cur = ytPlayerRef.current;
          if (!cur || userPausedRef.current) return;
          try {
            if (cur.isMuted?.()) {
              cur.unMute();
              cur.setVolume?.(100);
            }
            const st = cur.getPlayerState?.();
            if (st !== 1 && st !== 3) {
              cur.playVideo();
            }
          } catch {
            // Ignore
          }
        }, 220);
      }
    },
    [sendPostMessageCommand]
  );

  // Sync external muted prop (e.g., during mid-roll ad)
  useEffect(() => {
    setIsMuted(muted);
    if (muted) {
      ytPlayerRef.current?.mute?.();
      sendPostMessageCommand('mute');
    } else if (!userExplicitlyMutedRef.current) {
      ytPlayerRef.current?.unMute?.();
      ytPlayerRef.current?.setVolume?.(100);
      sendPostMessageCommand('unMute');
      sendPostMessageCommand('setVolume', [100]);
    }
  }, [muted, sendPostMessageCommand]);

  // Seamlessly apply adaptive Auto Quality (or user-selected quality) without stopping playback
  useEffect(() => {
    if (ytPlayerRef.current?.setPlaybackQuality) {
      try {
        ytPlayerRef.current.setPlaybackQuality(effectiveYouTubeQuality);
      } catch {
        // Ignore player quality error
      }
    }
    sendPostMessageCommand('setPlaybackQuality', [effectiveYouTubeQuality]);
  }, [effectiveYouTubeQuality, sendPostMessageCommand]);

  // Apply playback speed smoothly without pausing
  useEffect(() => {
    if (ytPlayerRef.current?.setPlaybackRate) {
      try {
        ytPlayerRef.current.setPlaybackRate(playbackSpeed);
      } catch {
        // Ignore
      }
    }
    sendPostMessageCommand('setPlaybackRate', [playbackSpeed]);
  }, [playbackSpeed, sendPostMessageCommand]);

  // Attach official YouTube IFrame Player API to the iframe whenever video link changes
  useEffect(() => {
    let cancelled = false;
    userPausedRef.current = false;
    userExplicitlyMutedRef.current = muted;

    setCurrentTime(0);
    setDuration(0);
    setHasStartedPlayback(false);
    setIsPlaying(false);
    setIsMuted(muted);
    setControlsVisible(true);
    setSettingsOpen(false);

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
              try {
                event.target.setPlaybackQuality?.(effectiveYouTubeQualityRef.current);
                event.target.setPlaybackRate?.(playbackSpeedRef.current);
                event.target.setVolume?.(100);
              } catch {
                // Ignore
              }
              const dur = event.target.getDuration?.() ?? 0;
              if (dur > 0) setDuration(dur);

              if (muted) {
                event.target.mute();
                setIsMuted(true);
              } else {
                // Keep sound ON at 100% — NEVER auto-mute!
                event.target.unMute();
                event.target.setVolume?.(100);
                setIsMuted(false);
                window.setTimeout(() => {
                  if (cancelled || userExplicitlyMutedRef.current) return;
                  try {
                    event.target.unMute();
                    event.target.setVolume?.(100);
                    setIsMuted(false);
                  } catch {
                    // Ignore
                  }
                }, 450);
              }

              if (autoplay) {
                event.target.playVideo();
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
                // Guarantee 100% sound the moment playback starts (unless user or mid-roll ad muted it)
                try {
                  if (!muted && !userExplicitlyMutedRef.current) {
                    event.target.unMute();
                    event.target.setVolume?.(100);
                    setIsMuted(false);
                    sendPostMessageCommand('unMute');
                    sendPostMessageCommand('setVolume', [100]);
                  } else {
                    const realMuted = event.target.isMuted?.();
                    if (typeof realMuted === 'boolean') {
                      setIsMuted(realMuted);
                    }
                  }
                } catch {
                  // Ignore
                }
                const dur = event.target.getDuration?.() ?? 0;
                if (dur > 0) setDuration(dur);
                scheduleAutoHide(2200);
              } else if (state === 3) {
                bufferingTimerRef.current = window.setTimeout(() => {
                  if (cancelled) return;
                  reportBuffering();
                  if (qualityPrefRef.current === 'auto') {
                    try {
                      event.target.setPlaybackQuality?.('large');
                    } catch {
                      // Ignore
                    }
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
        // Fallback: native iframe stays directly tappable while !hasStartedPlayback
      }
    };

    void mountPlayer();

    return () => {
      cancelled = true;
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (bufferingTimerRef.current) {
        window.clearTimeout(bufferingTimerRef.current);
        bufferingTimerRef.current = null;
      }
      ytPlayerRef.current = null;
    };
  }, [resolvedId, playKey, autoplay, muted, scheduleAutoHide, reportBuffering]);

  // Continuously sync live playback progress, real Play/Pause state, AND real Mute state from YouTube!
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = ytPlayerRef.current;
      if (!p) return;
      try {
        const cur = p.getCurrentTime?.();
        const dur = p.getDuration?.();
        const realState = p.getPlayerState?.();
        const realMuted = p.isMuted?.();

        if (typeof cur === 'number' && Number.isFinite(cur)) {
          setCurrentTime(cur);
        }
        if (typeof dur === 'number' && dur > 0) {
          setDuration(dur);
        }
        if (realState === 1) {
          setHasStartedPlayback(true);
          setIsPlaying(true);
          if (realMuted === true && !muted && !userExplicitlyMutedRef.current) {
            p.unMute?.();
            p.setVolume?.(100);
            sendPostMessageCommand('unMute');
            sendPostMessageCommand('setVolume', [100]);
            setIsMuted(false);
          }
        } else if (realState === 2 || realState === 0) {
          setIsPlaying(false);
        }
        if (typeof realMuted === 'boolean') {
          if (realMuted && !muted && !userExplicitlyMutedRef.current && realState === 1) {
            setIsMuted(false);
          } else {
            setIsMuted(realMuted);
          }
        }
      } catch {
        // Ignore while player initializes
      }
    }, 400);
    return () => window.clearInterval(id);
  }, [resolvedId, playKey, muted, sendPostMessageCommand]);

  // Play / Pause ONLY when user explicitly taps the Play/Pause button!
  // On Play tap (real user gesture!): ALWAYS restores sound at 100% unless user explicitly muted!
  const handleTogglePlayPause = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    const p = ytPlayerRef.current;
    let actuallyPlaying = isPlaying;
    try {
      const st = p?.getPlayerState?.();
      if (typeof st === 'number' && st !== -1) {
        actuallyPlaying = st === 1 || st === 3;
      }
    } catch {
      // Fallback to React state
    }

    const nextPlay = !actuallyPlaying;

    if (nextPlay) {
      userPausedRef.current = false;
      setIsPlaying(true);
      if (!muted && !userExplicitlyMutedRef.current) {
        forceUnmuteAndPlay(true);
      } else {
        try {
          p?.playVideo?.();
        } catch {
          // Ignore
        }
        sendPostMessageCommand('playVideo');
      }
      scheduleAutoHide(2400);
    } else {
      userPausedRef.current = true;
      setIsPlaying(false);
      try {
        p?.pauseVideo?.();
      } catch {
        // Ignore
      }
      sendPostMessageCommand('pauseVideo');
      setControlsVisible(true);
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    }
  };

  // Sound toggle: reads REAL YouTube mute state; turning Sound ON NEVER pauses video & sets 100% volume!
  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const p = ytPlayerRef.current;
    let currentlyMuted = isMuted;
    try {
      const realMuted = p?.isMuted?.();
      if (typeof realMuted === 'boolean') {
        currentlyMuted = realMuted;
      }
    } catch {
      // Fallback to React state
    }

    if (currentlyMuted) {
      forceUnmuteAndPlay(true);
    } else {
      userExplicitlyMutedRef.current = true;
      setIsMuted(true);
      try {
        p?.mute?.();
      } catch {
        // Ignore
      }
      sendPostMessageCommand('mute');
    }
    scheduleAutoHide(2600);
  };

  const handleSeek = (nextSec: number) => {
    const clamped = Math.max(0, duration > 0 ? Math.min(duration, nextSec) : nextSec);
    setCurrentTime(clamped);
    if (ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    } else {
      sendPostMessageCommand('seekTo', [clamped, true]);
    }
    scheduleAutoHide(2600);
  };

  const handleSeekBy = (deltaSec: number) => {
    let baseTime = currentTime;
    try {
      const live = ytPlayerRef.current?.getCurrentTime?.();
      if (typeof live === 'number' && Number.isFinite(live)) {
        baseTime = live;
      }
    } catch {
      // Fallback to state currentTime
    }
    handleSeek(baseTime + deltaSec);
    onFlashZoomToast(deltaSec < 0 ? '⏪ -10s' : '+10s ⏩');
  };

  const handleSelectZoomRatio = (targetScale: number, label: string) => {
    const clamped = Math.max(1, Math.min(3, Number(targetScale.toFixed(2))));
    const nextPan = clamped <= 1.01 ? { x: 0, y: 0 } : panRef.current;
    if (videoTransformRef.current) {
      videoTransformRef.current.style.transform =
        clamped <= 1.01
          ? ''
          : `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${clamped})`;
    }
    onPinchZoomChange(clamped);
    onPanChange(nextPan);
    onFlashZoomToast(label);
  };

  const handleSelectSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    try {
      ytPlayerRef.current?.setPlaybackRate?.(speed);
    } catch {
      // Ignore
    }
    sendPostMessageCommand('setPlaybackRate', [speed]);
    onFlashZoomToast(`Speed ${speed}x`);
  };

  const handleSelectQuality = (q: QualityPreference) => {
    setQualityPref(q);
    const targetYtQ = q === 'auto' ? youtubeQuality : q;
    try {
      ytPlayerRef.current?.setPlaybackQuality?.(targetYtQ);
    } catch {
      // Ignore
    }
    sendPostMessageCommand('setPlaybackQuality', [targetYtQ]);
    onFlashZoomToast(q === 'auto' ? `Auto · ${autoQuality}` : q === 'large' ? '480p' : q === 'hd720' ? '720p' : '1080p');
  };

  // PULL-ONLY 2-Finger Gesture (never pauses video; 1-finger tap toggles controls)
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
        const w = stageRef.current?.offsetWidth || window.innerWidth;
        const h = stageRef.current?.offsetHeight || window.innerHeight;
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

        if (!pinchActiveDistRef.current) {
          if (Math.abs(delta) < PINCH_PULL_THRESHOLD_PX) {
            return;
          }
          pinchActiveDistRef.current = dist;
          pinchStartScaleRef.current = pinchZoomRef.current;
        }

        if (!isFullscreenRef.current && delta > 24 && onEnterFullscreenRef.current && !triggeredFsChange) {
          triggeredFsChange = true;
          onEnterFullscreenRef.current();
          onFlashZoomToast('Full Screen');
          return;
        }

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

        const rawRatio = dist / pinchActiveDistRef.current;
        const boostedRatio = 1 + (rawRatio - 1) * 1.45;
        const clamped = Math.max(
          1,
          Math.min(3, Number((pinchStartScaleRef.current * boostedRatio).toFixed(2)))
        );

        let nextPan = { x: 0, y: 0 };
        if (clamped > 1.01) {
          const w = stageRef.current?.offsetWidth || window.innerWidth;
          const h = stageRef.current?.offsetHeight || window.innerHeight;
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
          const w = stageRef.current?.offsetWidth || window.innerWidth;
          const h = stageRef.current?.offsetHeight || window.innerHeight;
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

        if (tapStart && !didDrag && Date.now() - tapStart.t < 300) {
          e.preventDefault();
          e.stopPropagation();
          if (settingsOpenRef.current) {
            setSettingsOpen(false);
            scheduleAutoHide(2400);
          } else {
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
  }${muted ? '&mute=1' : '&mute=0'}&controls=0&fs=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3${validOrigin}`;

  const transformStyle =
    pinchZoom > 1 || pan.x !== 0 || pan.y !== 0
      ? { transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${pinchZoom})` }
      : undefined;

  const handleDesktopSurfaceClick = () => {
    if (settingsOpen) {
      setSettingsOpen(false);
      scheduleAutoHide(2400);
      return;
    }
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

  const fillScaleValue = computePinchFillScale();

  return (
    <div
      ref={stageRef}
      data-interactive="true"
      className="relative w-full h-full bg-black overflow-hidden flex items-center justify-center select-none"
    >
      {/* Centered YouTube Video Frame — zooms smoothly from center via 2-finger pull OR Settings Zoom Ratio */}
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

      {/* Full-surface touch layer (never pauses video!) */}
      <div
        ref={gestureLayerRef}
        data-interactive="true"
        onClick={handleDesktopSurfaceClick}
        className={`absolute inset-0 z-10 ${
          hasStartedPlayback ? 'pointer-events-auto' : 'pointer-events-none'
        } ${isFullscreen ? 'touch-none' : 'touch-pan-y'}`}
      />

      {/* BACK BUTTON WHEN ROTATED / FULLSCREEN — Auto-hides cleanly while watching; appears instantly on tap! */}
      {isFullscreen && (onExitFullscreen || onToggleRotate) && (
        <button
          type="button"
          data-interactive="true"
          onClick={(e) => {
            e.stopPropagation();
            if (onExitFullscreen) {
              onExitFullscreen();
            } else {
              onToggleRotate?.();
            }
          }}
          aria-label="Back from rotated fullscreen"
          className={`absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/80 hover:bg-[#E11D48] text-white text-xs sm:text-sm font-extrabold border border-white/30 shadow-lg backdrop-blur-md cursor-pointer active:scale-95 transition-all ${
            controlsVisible || settingsOpen
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back</span>
        </button>
      )}

      {/* YouTube-style Controls Overlay (100% hidden while playing until user taps!) */}
      <div
        aria-hidden={!controlsVisible && !settingsOpen}
        className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between transition-opacity duration-200 ${
          (controlsVisible || settingsOpen) && hasStartedPlayback ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Subtle scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/30 pointer-events-none" />

        {/* Top Bar: Close (optional, portrait) on left + Settings Gear Button on right */}
        <div className="relative flex items-center justify-between px-2.5 pt-2.5">
          <div>
            {!isFullscreen && onClosePlayer && (
              <button
                type="button"
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onClosePlayer();
                }}
                aria-label="Close playing video"
                className={`px-2.5 py-1.5 rounded-xl bg-black/75 hover:bg-[#E11D48] text-white text-xs font-extrabold flex items-center gap-1 shadow-md cursor-pointer transition-colors ${
                  controlsVisible || settingsOpen ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            )}
          </div>

          <button
            type="button"
            data-interactive="true"
            onClick={(e) => {
              e.stopPropagation();
              setSettingsOpen((open) => {
                const next = !open;
                if (next && hideTimerRef.current) {
                  window.clearTimeout(hideTimerRef.current);
                  hideTimerRef.current = null;
                } else if (!next) {
                  scheduleAutoHide(2400);
                }
                return next;
              });
            }}
            aria-label="Video Settings: Zoom Ratio & Speed"
            title="Video Settings (Zoom Ratio, Speed, Quality)"
            className={`px-2.5 py-1.5 rounded-lg text-white text-[11px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm cursor-pointer transition-colors ${
              controlsVisible || settingsOpen ? 'pointer-events-auto' : 'pointer-events-none'
            } ${
              settingsOpen || playbackSpeed !== 1 || pinchZoom > 1.02
                ? 'bg-[#E11D48] hover:bg-[#BE123C]'
                : 'bg-black/65 hover:bg-black/85'
            }`}
          >
            <Settings className={`w-4 h-4 transition-transform duration-200 ${settingsOpen ? 'rotate-45' : ''}`} />
            <span>
              {playbackSpeed !== 1
                ? `${playbackSpeed}x`
                : pinchZoom > 1.02
                  ? `${pinchZoom.toFixed(1)}x`
                  : 'Settings'}
            </span>
          </button>
        </div>

        {/* Center Play / Pause Button (clean center; -10s & +10s are cleanly in the bottom down-screen bar) */}
        <div className="relative flex items-center justify-center">
          {!settingsOpen && (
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
          )}
        </div>

        {/* Bottom YouTube-Style Control Bar: Red Seek Bar + Play/Pause/Sound + Down-Screen ⏪ -10s / +10s ⏩ */}
        <div
          data-interactive="true"
          onClick={(e) => e.stopPropagation()}
          className={`relative px-3 pb-2.5 pt-1 ${
            controlsVisible && !settingsOpen ? 'pointer-events-auto' : 'pointer-events-none'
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

          {/* Row 1: Play/Pause, Mute, Timecode & Fullscreen Rotate */}
          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleTogglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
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
                className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {duration > 0 && (
                <span className="font-mono-num text-[11px] font-semibold text-white/95 ml-0.5 whitespace-nowrap">
                  {formatSeconds(currentTime)} / {formatSeconds(duration)}
                </span>
              )}
            </div>

            {onToggleRotate && isFullscreen && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleRotate();
                  }}
                  aria-label="Rotate back to Portrait"
                  title="Rotate back to Portrait"
                  className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-[#E11D48] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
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
                  aria-label="Exit Full Screen"
                  title="Exit Full Screen"
                  className="w-8 h-8 rounded-lg hover:bg-white/15 text-white flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                >
                  <FourCornerIcon isFullscreen={true} />
                </button>
              </div>
            )}
          </div>

          {/* Row 2 (Down Screen): Clear Back (-10s ⏪) & Forward (+10s ⏩) Pill Buttons + Auto-Hiding Full Screen */}
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSeekBy(-10);
                }}
                aria-label="Back 10 seconds"
                title="10 second peeche"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 hover:bg-white/25 border border-white/25 text-white text-xs font-extrabold shadow-md backdrop-blur-sm active:scale-95 transition-transform cursor-pointer"
              >
                <Rewind className="w-3.5 h-3.5 fill-white" />
                <span className="font-mono-num">-10s</span>
              </button>

              <button
                type="button"
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSeekBy(10);
                }}
                aria-label="Forward 10 seconds"
                title="10 second aage"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 hover:bg-white/25 border border-white/25 text-white text-xs font-extrabold shadow-md backdrop-blur-sm active:scale-95 transition-transform cursor-pointer"
              >
                <span className="font-mono-num">+10s</span>
                <FastForward className="w-3.5 h-3.5 fill-white" />
              </button>
            </div>

            {onToggleRotate && !isFullscreen && (
              <button
                type="button"
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleRotate();
                }}
                className="bg-[#ff5722] hover:bg-[#e64a19] text-white border-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold shadow-lg cursor-pointer active:scale-95 transition-transform"
              >
                Full Screen
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Video Settings Panel: Zooming Ratio + Playback Speed + Auto Quality */}
      {settingsOpen && (
        <div
          data-interactive="true"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-11 right-2.5 z-40 w-[268px] max-w-[calc(100%-20px)] max-h-[calc(100%-54px)] overflow-y-auto rounded-2xl bg-[#1C070E]/95 backdrop-blur-md border border-rose-300/35 p-3 text-white space-y-2.5 shadow-2xl"
        >
          <div className="flex items-center justify-between pb-1.5 border-b border-white/15">
            <span className="text-xs font-extrabold tracking-tight text-rose-100">
              Video Settings
            </span>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                scheduleAutoHide(2400);
              }}
              aria-label="Close video settings"
              className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 1. Video Zooming Ratio */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-rose-200">
              <span className="flex items-center gap-1">
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Zoom Ratio</span>
              </span>
              <span className="font-mono-num text-white">{pinchZoom.toFixed(2)}x</span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'Original', val: 1 },
                { label: '1.25x', val: 1.25 },
                { label: 'Full Fill', val: fillScaleValue },
                { label: '2.0x', val: 2 },
              ].map((preset) => {
                const active = Math.abs(pinchZoom - preset.val) < 0.06;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectZoomRatio(preset.val, preset.label)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-white/10 hover:bg-white/20 text-rose-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={pinchZoom}
              onChange={(e) => {
                const val = Number(e.target.value);
                handleSelectZoomRatio(val, val <= 1.02 ? 'Original' : `${val.toFixed(1)}x`);
              }}
              aria-label="Adjust video zoom ratio"
              className="w-full h-1.5 accent-[#E11D48] cursor-pointer"
            />
          </div>

          {/* 2. Playback Speed */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-rose-200">
              <span className="flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5" />
                <span>Playback Speed</span>
              </span>
              <span className="font-mono-num text-white">{playbackSpeed}x</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {PLAYBACK_SPEEDS.map((spd) => {
                const active = playbackSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleSelectSpeed(spd)}
                    className={`py-1.5 rounded-lg font-mono-num text-[10px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-white/10 hover:bg-white/20 text-rose-100'
                    }`}
                  >
                    {spd}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Auto Quality */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-rose-200">
              <span>Quality</span>
              <span className="font-mono-num text-white">
                {qualityPref === 'auto' ? `Auto · ${autoQuality}` : QUALITY_OPTIONS.find((q) => q.id === qualityPref)?.label}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {QUALITY_OPTIONS.map((q) => {
                const active = qualityPref === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleSelectQuality(q.id)}
                    className={`py-1.5 rounded-lg font-mono-num text-[10px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-white/10 hover:bg-white/20 text-rose-100'
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pull-to-Zoom / Settings feedback toast */}
      {zoomToast && (
        <div className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-lg bg-black/75 text-white text-xs sm:text-sm font-semibold tracking-tight shadow-lg">
          {zoomToast}
        </div>
      )}
    </div>
  );
}
