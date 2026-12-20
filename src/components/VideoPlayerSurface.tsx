import {
  ArrowLeft,
  FastForward,
  GripHorizontal,
  Mic,
  MoveHorizontal,
  Pause,
  PictureInPicture2,
  Play,
  Rewind,
  RotateCw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatTimecode, LOCAL_ADS } from '../data/initialData';
import { useAutoLandscapePlayer } from '../hooks/useAutoLandscapePlayer';
import { useAutoNetworkQuality } from '../hooks/useAutoNetworkQuality';
import { AudioEqPreset, DualAudioLang, LocalAd, VideoItem, VideoQuality } from '../types';
import {
  attachMediaVolumeBoost,
  AUDIO_EQ_PRESETS,
  buildSpokenWishForItem,
  ensureMobileAudioSession,
  getNextVolumeBoost,
  getSavedAudioEqPreset,
  getSavedVolumeBoost,
  saveAudioEqPreset,
  saveVolumeBoost,
  speakVoiceText,
  stopVoiceSpeech,
} from '../utils/voiceSound';

/** Exact YouTube-style 4-corner Fullscreen icon (enter / exit) */
function FourCornerFullscreenIcon({ isFullscreen }: { isFullscreen: boolean }) {
  if (isFullscreen) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
        <path d="M9 4v5H4" />
        <path d="M15 4v5h5" />
        <path d="M9 20v-5H4" />
        <path d="M15 20v-5h5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
      <path d="M4 9V4h5" />
      <path d="M20 9V4h-5" />
      <path d="M4 15v5h5" />
      <path d="M20 15v5h-5" />
    </svg>
  );
}

interface VideoPlayerSurfaceProps {
  video: VideoItem;
  uiVisible: boolean;
  autoPlay?: boolean;
  compactControls?: boolean;
  aspectClass?: string;
  allowDragResize?: boolean;
  enableMidRollAd?: boolean;
  midRollAdCity?: string;
  triggerAdNonce?: number;
  onCoinEarned?: (videoId: string, amount: number) => void;
  onClosePlayer?: () => void;
}

const QUALITIES: VideoQuality[] = [
  'Auto',
  '144p',
  '240p',
  '360p',
  '480p',
  '720p HD',
  '1080p Full HD',
  '1440p 2K',
  '2160p 4K',
];
const MID_ROLL_INTERVAL_SEC = 300; // Every 5 minutes (300 seconds)
const MID_ROLL_DURATION_SEC = 8; // 8-second unstoppable short video ad

export function VideoPlayerSurface({
  video,
  uiVisible,
  autoPlay = true,
  compactControls = false,
  aspectClass = 'aspect-video',
  allowDragResize = true,
  enableMidRollAd = false,
  midRollAdCity = 'Kaua Kol',
  triggerAdNonce = 0,
  onCoinEarned,
  onClosePlayer,
}: VideoPlayerSurfaceProps) {
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState<number>(video.durationSec);
  const [quality, setQuality] = useState<VideoQuality>('Auto');
  const { autoQuality, reportBuffering } = useAutoNetworkQuality();
  const displayAutoQuality: VideoQuality = autoQuality === '1080p' ? '1080p Full HD' : '480p';
  const effectiveQuality: VideoQuality = quality === 'Auto' ? displayAutoQuality : quality;
  const [eqPreset, setEqPreset] = useState<AudioEqPreset>(() => getSavedAudioEqPreset());
  const [dualAudioLang, setDualAudioLang] = useState<DualAudioLang>('original');
  const [zoom, setZoom] = useState(1);
  const [wideStretch, setWideStretch] = useState(1);
  const [extraHeightPx, setExtraHeightPx] = useState(0);
  const [showToolsTray, setShowToolsTray] = useState(false);
  const [rewarded, setRewarded] = useState(false);
  const [playerControlsVisible, setPlayerControlsVisible] = useState(!autoPlay);
  const [isPiPActive, setIsPiPActive] = useState(false);
  const [volumeBoost, setVolumeBoost] = useState<number>(() => getSavedVolumeBoost());
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [isVoiceSpeaking, setIsVoiceSpeaking] = useState(false);
  const [autoplayBlockedMuted, setAutoplayBlockedMuted] = useState(false);
  const [bgAudioFailed, setBgAudioFailed] = useState(false);
  const [seekToast, setSeekToast] = useState<string | null>(null);
  const seekToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onBoostChange = (ev: Event) => {
      const next = (ev as CustomEvent<{ level?: number }>).detail?.level;
      if (typeof next === 'number' && Number.isFinite(next)) {
        setVolumeBoost(next);
      }
    };
    const onEqChange = (ev: Event) => {
      const next = (ev as CustomEvent<{ preset?: AudioEqPreset }>).detail?.preset;
      if (next) setEqPreset(next);
    };
    window.addEventListener('darshandhana_volume_boost_changed', onBoostChange);
    window.addEventListener('darshandhana_audio_eq_changed', onEqChange);
    return () => {
      window.removeEventListener('darshandhana_volume_boost_changed', onBoostChange);
      window.removeEventListener('darshandhana_audio_eq_changed', onEqChange);
    };
  }, []);

  // 5-Minute Unstoppable Mid-Roll Short Video Ad state
  const [activeMidRollAd, setActiveMidRollAd] = useState<LocalAd | null>(null);
  const [adRemainingSec, setAdRemainingSec] = useState(0);
  const lastTriggeredBucketRef = useRef<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioIntervalRef = useRef<number | null>(null);
  const adAudioCtxRef = useRef<AudioContext | null>(null);
  const adAudioIntervalRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartHeightRef = useRef<number>(0);
  const controlsHideTimerRef = useRef<number | null>(null);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const showToolsTrayRef = useRef<boolean>(showToolsTray);
  isPlayingRef.current = isPlaying;
  showToolsTrayRef.current = showToolsTray;

  const isLongVideo = video.format === 'full';
  const adPlaying = activeMidRollAd !== null && adRemainingSec > 0;
  const externalVideoLink =
    video.videoUrl &&
    /^(https?:|blob:|data:video|\/uploads\/)/i.test(video.videoUrl.trim()) &&
    !/(?:youtube\.com|youtu\.be)/i.test(video.videoUrl)
      ? video.videoUrl.trim()
      : undefined;
  const externalAudioLink =
    video.audioUrl && /^(https?:|blob:|data:audio|\/uploads\/)/i.test(video.audioUrl.trim())
      ? video.audioUrl.trim()
      : undefined;

  // Single-step Rotate + Pull-only 2-finger pinch zoom
  const {
    isLandscapeFullscreen: landscapeFullscreen,
    iframeOwnsFullscreen,
    isCssRotated90,
    fullscreenStageStyle,
    rotatedInnerStyle,
    pinchZoom,
    pan,
    zoomToast,
    setPinchZoom,
    setPan,
    flashZoomToast,
    resetPinchZoom,
    enterLandscapeFullscreen,
    exitLandscapeFullscreen,
    toggleLandscapeFullscreen,
  } = useAutoLandscapePlayer({
    enabled: true,
    containerRef,
    isYouTubeEmbed: false,
  });

  const clearControlsHideTimer = useCallback(() => {
    if (controlsHideTimerRef.current) {
      window.clearTimeout(controlsHideTimerRef.current);
      controlsHideTimerRef.current = null;
    }
  }, []);

  const scheduleControlsAutoHide = useCallback(
    (delayMs = 2600) => {
      clearControlsHideTimer();
      if (!isPlayingRef.current || showToolsTrayRef.current) return;
      controlsHideTimerRef.current = window.setTimeout(() => {
        if (isPlayingRef.current && !showToolsTrayRef.current) {
          setPlayerControlsVisible(false);
        }
      }, delayMs);
    },
    [clearControlsHideTimer]
  );

  // Auto-hide controls cleanly whenever video is playing (both portrait & fullscreen);
  // keep controls visible when paused or tools tray is open!
  useEffect(() => {
    if (!isPlaying || showToolsTray) {
      clearControlsHideTimer();
      setPlayerControlsVisible(true);
      return;
    }
    if (playerControlsVisible) {
      scheduleControlsAutoHide(2500);
    }
    return clearControlsHideTimer;
  }, [isPlaying, showToolsTray, playerControlsVisible, clearControlsHideTimer, scheduleControlsAutoHide]);

  // Briefly reveal controls (including Back button) for 2.8s when entering rotated fullscreen, then auto-hide!
  useEffect(() => {
    setShowToolsTray(false);
    if (landscapeFullscreen) {
      setPlayerControlsVisible(true);
      scheduleControlsAutoHide(2800);
    } else if (isPlayingRef.current) {
      setPlayerControlsVisible(false);
    }
  }, [landscapeFullscreen, scheduleControlsAutoHide]);

  // Clean YouTube-style auto-hide: buttons ONLY appear when tapped or paused!
  const controlsVisible = !isPlaying || showToolsTray || playerControlsVisible;

  const handleVideoSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const clickedInteractive = Boolean(target?.closest('button, input'));

    if (clickedInteractive) {
      if (isPlayingRef.current && !showToolsTrayRef.current) {
        scheduleControlsAutoHide(2800);
      }
      return;
    }

    // Single tap on video toggles controls cleanly ON/OFF without pausing playback
    e.stopPropagation();
    if (showToolsTray) {
      setShowToolsTray(false);
      scheduleControlsAutoHide(2400);
      return;
    }
    setPlayerControlsVisible((prev) => {
      const next = !prev;
      if (next && isPlayingRef.current) {
        scheduleControlsAutoHide(2800);
      } else if (!next) {
        clearControlsHideTimer();
      }
      return next;
    });
  };

  // Main video sound MUST pause/mute while the short video ad plays, while main video keeps playing!
  const effectiveMainMuted = isMuted || adPlaying;
  const dualLangActive = dualAudioLang !== 'original';
  const shouldUseBgAudio =
    Boolean(externalAudioLink) && !bgAudioFailed && !video.spokenAudioText && !dualLangActive;
  const videoElementMuted =
    effectiveMainMuted ||
    autoplayBlockedMuted ||
    Boolean(video.spokenAudioText) ||
    shouldUseBgAudio ||
    dualLangActive;
  const bgAudioElementMuted =
    effectiveMainMuted || autoplayBlockedMuted || Boolean(video.spokenAudioText) || dualLangActive;

  useEffect(() => {
    setCurrentTime(0);
    setMediaDuration(video.durationSec);
    setIsPlaying(autoPlay);
    setPlayerControlsVisible(!autoPlay);
    setRewarded(false);
    setZoom(1);
    setWideStretch(1);
    setExtraHeightPx(0);
    setActiveMidRollAd(null);
    setAdRemainingSec(0);
    setAutoplayBlockedMuted(false);
    setBgAudioFailed(false);
    setDualAudioLang('original');
    lastTriggeredBucketRef.current = 0;
    resetPinchZoom();
  }, [video.id, autoPlay, resetPinchZoom]);

  const launchMidRollAd = (_bucketIndex: number) => {
    setActiveMidRollAd(null);
    setAdRemainingSec(0);
  };

  // Manual preview trigger for testing the 5-minute mid-roll short video ad immediately
  useEffect(() => {
    if (triggerAdNonce > 0 && enableMidRollAd) {
      launchMidRollAd(triggerAdNonce);
    }
  }, [triggerAdNonce, enableMidRollAd]);

  // Automatic 5-minute (300s) mid-roll short video ad trigger during long videos
  useEffect(() => {
    if (!enableMidRollAd || !isLongVideo || adPlaying) return;
    const bucket = Math.floor(currentTime / MID_ROLL_INTERVAL_SEC);
    if (bucket >= 1 && bucket !== lastTriggeredBucketRef.current) {
      lastTriggeredBucketRef.current = bucket;
      launchMidRollAd(bucket);
    }
  }, [currentTime, enableMidRollAd, isLongVideo, adPlaying]);

  // Unstoppable countdown timer for the 8-second short video ad (never pauses or skips!)
  useEffect(() => {
    if (!adPlaying) return;
    const timer = window.setInterval(() => {
      setAdRemainingSec((prev) => {
        if (prev <= 1) {
          setActiveMidRollAd(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [adPlaying]);

  // Subtle ad jingle audio while the mid-roll short video ad plays (main video sound is paused!)
  useEffect(() => {
    const stopAdAudio = () => {
      if (adAudioIntervalRef.current) {
        window.clearInterval(adAudioIntervalRef.current);
        adAudioIntervalRef.current = null;
      }
      if (adAudioCtxRef.current) {
        adAudioCtxRef.current.close().catch(() => {});
        adAudioCtxRef.current = null;
      }
    };

    if (!adPlaying) {
      stopAdAudio();
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      adAudioCtxRef.current = ctx;
      const jingle = [523.25, 659.25, 783.99, 659.25];
      let idx = 0;

      const beep = () => {
        if (!adAudioCtxRef.current || adAudioCtxRef.current.state === 'closed') return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = jingle[idx % jingle.length];
        idx += 1;
        const now = ctx.currentTime;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.04, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
      };
      beep();
      adAudioIntervalRef.current = window.setInterval(beep, 550);
    } catch {
      // Ignore if audio context not unlocked
    }

    return stopAdAudio;
  }, [adPlaying]);

  // Lightweight volume & EQ sync (does NOT interrupt or restart play()!)
  useEffect(() => {
    const el = videoElRef.current;
    const bgAudio = bgAudioRef.current;
    const safeVol = volumeBoost <= 0.001 ? 0 : Math.min(1, volumeBoost);
    if (el) {
      el.playbackRate = 1;
      el.volume = safeVol;
      el.muted = videoElementMuted;
      attachMediaVolumeBoost(el, volumeBoost, { preserveMuted: true, eqPreset });
    }
    if (bgAudio) {
      bgAudio.playbackRate = 1;
      bgAudio.volume = safeVol;
      bgAudio.muted = bgAudioElementMuted;
      attachMediaVolumeBoost(bgAudio, volumeBoost, { preserveMuted: true, eqPreset });
    }
  }, [volumeBoost, eqPreset, videoElementMuted, bgAudioElementMuted, externalVideoLink, externalAudioLink]);

  // Real HTML5 video + optional royalty-free background music synchronization (Sound ON by default!)
  useEffect(() => {
    const el = videoElRef.current;
    const bgAudio = bgAudioRef.current;
    if (!el || !externalVideoLink) return;
    let cancelled = false;
    let cleanupUnlock: (() => void) | null = null;

    el.muted = videoElementMuted;
    el.volume = volumeBoost <= 0.001 ? 0 : Math.min(1, volumeBoost);
    el.playbackRate = 1;

    if (bgAudio && externalAudioLink) {
      bgAudio.muted = bgAudioElementMuted;
      bgAudio.volume = volumeBoost <= 0.001 ? 0 : Math.min(1, volumeBoost);
      bgAudio.playbackRate = 1;
    }

    const attachAudioUnlock = () => {
      if (cleanupUnlock) return;
      const unlockAudio = () => {
        ensureMobileAudioSession();
        setAutoplayBlockedMuted(false);
        if (videoElRef.current && !effectiveMainMuted && !video.spokenAudioText && !shouldUseBgAudio) {
          videoElRef.current.muted = false;
          videoElRef.current.volume = Math.min(1, Math.max(0.1, volumeBoost || 1));
          videoElRef.current.play().catch(() => {});
        }
        if (bgAudioRef.current && shouldUseBgAudio && !effectiveMainMuted) {
          bgAudioRef.current.muted = false;
          bgAudioRef.current.volume = Math.min(1, Math.max(0.1, volumeBoost || 1));
          bgAudioRef.current.play().catch(() => {});
        }
        cleanupUnlock?.();
        cleanupUnlock = null;
      };
      window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
      window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
      window.addEventListener('click', unlockAudio, { once: true, passive: true });
      cleanupUnlock = () => {
        window.removeEventListener('pointerdown', unlockAudio);
        window.removeEventListener('touchstart', unlockAudio);
        window.removeEventListener('click', unlockAudio);
      };
    };

    if (isPlaying) {
      const videoPlayPromise = el.play();
      if (videoPlayPromise && typeof videoPlayPromise.catch === 'function') {
        videoPlayPromise.catch(() => {
          if (cancelled) return;
          if (!effectiveMainMuted && !shouldUseBgAudio && !video.spokenAudioText) {
            setAutoplayBlockedMuted(true);
            el.muted = true;
            el.play().catch(() => {});
            attachAudioUnlock();
          }
        });
      }
      if (bgAudio && shouldUseBgAudio && !effectiveMainMuted && !autoplayBlockedMuted) {
        const audioPlayPromise = bgAudio.play();
        if (audioPlayPromise && typeof audioPlayPromise.catch === 'function') {
          audioPlayPromise.catch(() => {
            if (cancelled) return;
            setAutoplayBlockedMuted(true);
            attachAudioUnlock();
          });
        }
      } else if (bgAudio && (!shouldUseBgAudio || effectiveMainMuted)) {
        bgAudio.pause();
      }
    } else {
      el.pause();
      if (bgAudio) bgAudio.pause();
    }

    return () => {
      cancelled = true;
      cleanupUnlock?.();
      if (bgAudio) bgAudio.pause();
    };
  }, [
    video.id,
    isPlaying,
    effectiveMainMuted,
    autoplayBlockedMuted,
    shouldUseBgAudio,
    videoElementMuted,
    bgAudioElementMuted,
    externalVideoLink,
    externalAudioLink,
    video.spokenAudioText,
  ]);

  // Enable Auto Picture-in-Picture + MediaSession when user presses mobile Home/Menu button
  useEffect(() => {
    const el = videoElRef.current as (HTMLVideoElement & { autoPictureInPicture?: boolean }) | null;
    if (el && externalVideoLink) {
      try {
        el.autoPictureInPicture = true;
      } catch {
        // Ignore on unsupported browsers
      }
    }
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: video.title,
        artist: video.channelName || video.handle,
        album: 'DarshanDhana',
        artwork: video.thumbnail
          ? [{ src: video.thumbnail, sizes: '480x360', type: 'image/jpeg' }]
          : [],
      });
      (
        navigator.mediaSession as MediaSession & {
          setActionHandler: (action: string, handler: (() => void) | null) => void;
        }
      ).setActionHandler('enterpictureinpicture', () => {
        if (
          videoElRef.current &&
          document.pictureInPictureEnabled &&
          typeof videoElRef.current.requestPictureInPicture === 'function'
        ) {
          void videoElRef.current.requestPictureInPicture().catch(() => {});
        }
      });
    } catch {
      // Ignore if MediaSession action unsupported
    }
  }, [video.title, video.channelName, video.handle, video.thumbnail, externalVideoLink]);

  // Continuous playback clock for curated scenes
  useEffect(() => {
    if (externalVideoLink || video.youtubeId || !isPlaying) return;
    const tickMs = 250;
    const id = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + tickMs / 1000;
        if (next >= video.durationSec) {
          lastTriggeredBucketRef.current = 0;
          return 0;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(id);
  }, [isPlaying, video.durationSec, externalVideoLink, video.youtubeId]);

  useEffect(() => {
    if (!rewarded && currentTime >= 5 && onCoinEarned) {
      setRewarded(true);
      onCoinEarned(video.id, video.coinReward);
    }
  }, [currentTime, rewarded, onCoinEarned, video.id, video.coinReward]);

  // Spoken Voice ("bolne wala sound") instead of instrumental dhun for Moments, Cards, Curated Scenes & attached Voice Wishes!
  useEffect(() => {
    // Also clean up any legacy audio timer/context
    if (audioIntervalRef.current) {
      window.clearInterval(audioIntervalRef.current);
      audioIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }

    const shouldAutoSpeak =
      Boolean(video.spokenAudioText) ||
      video.mediaKind === 'moment' ||
      video.mediaKind === 'card' ||
      (!externalVideoLink && !externalAudioLink && !video.youtubeId);

    if (!shouldAutoSpeak || !isPlaying || effectiveMainMuted) {
      stopVoiceSpeech();
      setIsVoiceSpeaking(false);
      return;
    }

    const speechLang = video.spokenLang || (video.language?.toLowerCase().includes('eng') ? 'en' : 'hi');
    const text = buildSpokenWishForItem(video, speechLang);
    speakVoiceText(text, {
      lang: speechLang,
      loop: Boolean(video.spokenAudioText),
      onStart: () => setIsVoiceSpeaking(true),
      onEnd: () => setIsVoiceSpeaking(false),
    });

    return () => {
      stopVoiceSpeech();
      setIsVoiceSpeaking(false);
    };
  }, [
    isPlaying,
    effectiveMainMuted,
    externalVideoLink,
    externalAudioLink,
    video.id,
    video.youtubeId,
    video.mediaKind,
    video.spokenAudioText,
    video.spokenLang,
    video.language,
    video.title,
    video.caption,
  ]);

  // Drag-to-expand video height handle
  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    dragStartYRef.current = e.clientY;
    dragStartHeightRef.current = extraHeightPx;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    e.stopPropagation();
    const deltaY = e.clientY - dragStartYRef.current;
    const clamped = Math.max(0, Math.min(260, dragStartHeightRef.current + deltaY));
    setExtraHeightPx(Math.round(clamped));
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    e.stopPropagation();
    dragStartYRef.current = null;
  };

  const handleFullscreen = () => {
    void toggleLandscapeFullscreen();
  };

  const effectiveDuration = mediaDuration > 0 ? mediaDuration : video.durationSec;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  const qualityFilterClass = '';

  const combinedZoom = Number((zoom * pinchZoom).toFixed(3));
  const mediaTransform =
    combinedZoom === 1 && wideStretch === 1 && pan.x === 0 && pan.y === 0
      ? undefined
      : `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${(combinedZoom * wideStretch).toFixed(3)}, ${combinedZoom.toFixed(3)})`;

  const handleSeek = (nextSec: number, toastLabel?: string) => {
    const clamped = Math.max(0, Math.min(effectiveDuration, nextSec));
    setCurrentTime(clamped);
    if (videoElRef.current && externalVideoLink) {
      videoElRef.current.currentTime = clamped;
    }
    if (bgAudioRef.current && externalAudioLink && Number.isFinite(bgAudioRef.current.duration) && bgAudioRef.current.duration > 0) {
      bgAudioRef.current.currentTime = clamped % bgAudioRef.current.duration;
    }
    if (toastLabel) {
      setSeekToast(toastLabel);
      if (seekToastTimerRef.current) {
        window.clearTimeout(seekToastTimerRef.current);
      }
      seekToastTimerRef.current = window.setTimeout(() => {
        setSeekToast(null);
      }, 850);
    }
  };

  const handleSeekBy = (deltaSec: number) => {
    handleSeek(currentTime + deltaSec, deltaSec < 0 ? '⏪ -10s' : '+10s ⏩');
  };

  const flashPlayerToast = useCallback((msg: string) => {
    setSeekToast(msg);
    if (seekToastTimerRef.current !== null) {
      window.clearTimeout(seekToastTimerRef.current);
    }
    seekToastTimerRef.current = window.setTimeout(() => {
      setSeekToast(null);
    }, 1500);
  }, []);

  const supportsPiP =
    Boolean(externalVideoLink) &&
    typeof document !== 'undefined' &&
    Boolean(
      document.pictureInPictureEnabled ||
        (typeof HTMLVideoElement !== 'undefined' &&
          'webkitSetPresentationMode' in HTMLVideoElement.prototype)
    );

  const handleTogglePiP = useCallback(async () => {
    const el = videoElRef.current as
      | (HTMLVideoElement & {
          webkitPresentationMode?: string;
          webkitSetPresentationMode?: (mode: 'inline' | 'picture-in-picture') => void;
        })
      | null;
    if (!el) return;

    try {
      // Standard Picture-in-Picture (Android Chrome, Desktop Chrome/Edge)
      if (document.pictureInPictureElement === el) {
        await document.exitPictureInPicture();
        setIsPiPActive(false);
        flashPlayerToast('App me wapas aa gaya');
        return;
      }

      if (typeof el.requestPictureInPicture === 'function' && document.pictureInPictureEnabled) {
        // Ensure video is playing so Android Chrome opens floating mini window immediately
        if (el.paused) {
          setIsPlaying(true);
          await el.play().catch(() => {});
        }
        await el.requestPictureInPicture();
        setIsPiPActive(true);
        flashPlayerToast('Mini Window ON — ab Home press karein');
        return;
      }

      // Safari / iOS fallback
      if (typeof el.webkitSetPresentationMode === 'function') {
        const nextMode =
          el.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture';
        if (nextMode === 'picture-in-picture' && el.paused) {
          setIsPlaying(true);
          await el.play().catch(() => {});
        }
        el.webkitSetPresentationMode(nextMode);
        setIsPiPActive(nextMode === 'picture-in-picture');
        flashPlayerToast(
          nextMode === 'picture-in-picture' ? 'Mini Window ON' : 'App me wapas aa gaya'
        );
        return;
      }

      flashPlayerToast('Chrome browser me Mini Window chalega');
    } catch {
      flashPlayerToast('Pehle video play karein, fir Mini tap karein');
    }
  }, [flashPlayerToast]);

  // Keep PiP state synced with native browser floating window events + Auto-PiP on app switch
  useEffect(() => {
    const el = videoElRef.current as
      | (HTMLVideoElement & {
          webkitPresentationMode?: string;
        })
      | null;
    if (!el || !externalVideoLink) return;

    const onEnterPiP = () => setIsPiPActive(true);
    const onLeavePiP = () => setIsPiPActive(false);
    const onWebkitMode = () => {
      setIsPiPActive(el.webkitPresentationMode === 'picture-in-picture');
    };

    el.addEventListener('enterpictureinpicture', onEnterPiP);
    el.addEventListener('leavepictureinpicture', onLeavePiP);
    el.addEventListener('webkitpresentationmodechanged', onWebkitMode);

    // Try automatic PiP when user presses Home / switches tab while video is playing
    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'hidden' &&
        isPlayingRef.current &&
        !el.paused &&
        document.pictureInPictureEnabled &&
        !document.pictureInPictureElement &&
        typeof el.requestPictureInPicture === 'function'
      ) {
        void el.requestPictureInPicture().catch(() => {
          // Some browsers require manual tap on the Mini button first
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      el.removeEventListener('enterpictureinpicture', onEnterPiP);
      el.removeEventListener('leavepictureinpicture', onLeavePiP);
      el.removeEventListener('webkitpresentationmodechanged', onWebkitMode);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [externalVideoLink]);

  // Register Android/Desktop Media Session (enables lock-screen controls + Automatic Picture-in-Picture!)
  useEffect(() => {
    if (!externalVideoLink || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }
    const ms = navigator.mediaSession;
    try {
      const artworkSrc =
        video.thumbnail &&
        !video.thumbnail.includes('video_village_dance') &&
        !video.thumbnail.startsWith('blob:')
          ? video.thumbnail
          : '/assets/darshandhana-logo-512.png?v=2';

      ms.metadata = new MediaMetadata({
        title: video.title,
        artist: video.channelName,
        album: 'DarshanDhana',
        artwork: [
          {
            src: artworkSrc,
            sizes: '512x512',
            type: artworkSrc.endsWith('.png') ? 'image/png' : 'image/jpeg',
          },
        ],
      });
      ms.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore unsupported MediaMetadata
    }

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Browser does not support this MediaSessionAction
      }
    };

    safeSetHandler('play', () => setIsPlaying(true));
    safeSetHandler('pause', () => setIsPlaying(false));
    safeSetHandler('seekbackward', () => {
      const el = videoElRef.current;
      if (el) el.currentTime = Math.max(0, el.currentTime - 10);
    });
    safeSetHandler('seekforward', () => {
      const el = videoElRef.current;
      if (el) el.currentTime = Math.min(el.duration || effectiveDuration, el.currentTime + 10);
    });
    // Chrome / Android Automatic Picture-in-Picture when user minimizes the app!
    safeSetHandler('enterpictureinpicture' as MediaSessionAction, () => {
      const el = videoElRef.current;
      if (
        el &&
        document.pictureInPictureEnabled &&
        !document.pictureInPictureElement &&
        typeof el.requestPictureInPicture === 'function'
      ) {
        void el.requestPictureInPicture().catch(() => {});
      }
    });

    return () => {
      safeSetHandler('enterpictureinpicture' as MediaSessionAction, null);
    };
  }, [externalVideoLink, video.title, video.channelName, video.thumbnail, isPlaying, effectiveDuration]);

  const fillHeight = aspectClass.includes('h-full');

  return (
    <div className={`w-full ${fillHeight ? 'h-full' : ''}`}>
      <div
        ref={containerRef}
        data-interactive="true"
        data-landscape-stage={
          landscapeFullscreen && !iframeOwnsFullscreen
            ? isCssRotated90
              ? 'rotated'
              : 'landscape'
            : undefined
        }
        onClick={handleVideoSurfaceClick}
        style={
          landscapeFullscreen && !iframeOwnsFullscreen
            ? fullscreenStageStyle
            : extraHeightPx > 0
              ? {
                  paddingTop: `${Math.round(extraHeightPx / 2)}px`,
                  paddingBottom: `${Math.round(extraHeightPx / 2)}px`,
                }
              : undefined
        }
        className={`${
          landscapeFullscreen && !iframeOwnsFullscreen
            ? `bg-black flex items-center justify-center ${video.youtubeId ? '' : 'touch-none'}`
            : `relative w-full ${aspectClass} bg-black flex items-center justify-center`
        } overflow-hidden select-none transition-[padding] duration-75`}
      >
        <div
          data-rotated-inner={isCssRotated90 ? 'true' : undefined}
          style={rotatedInnerStyle}
          className={
            isCssRotated90
              ? 'relative bg-black flex items-center justify-center overflow-hidden'
              : 'relative w-full h-full bg-black flex items-center justify-center overflow-hidden'
          }
        >
        {/* 100% Watermark-Free Direct HTML5 Video + Synced Royalty-Free Audio (ZERO YouTube Watermark) */}
        {externalVideoLink ? (
          <>
          {externalAudioLink && (
            <audio
              ref={bgAudioRef}
              key={`${video.id}-audio-${externalAudioLink}`}
              src={externalAudioLink}
              muted={bgAudioElementMuted}
              loop
              preload="auto"
              onError={() => {
                // If paired background MP3 fails, automatically fall back to original video audio!
                setBgAudioFailed(true);
              }}
              className="hidden"
            />
          )}
          <video
            key={`${video.id}-video-${externalVideoLink}`}
            ref={videoElRef}
            src={externalVideoLink}
            poster={
              video.thumbnail && !video.thumbnail.includes('video_village_dance')
                ? video.thumbnail
                : undefined
            }
            preload="auto"
            autoPlay={autoPlay}
            muted={videoElementMuted}
            loop
            playsInline
            disableRemotePlayback
            controlsList="nodownload noplaybackrate"
            onContextMenu={(e) => e.preventDefault()}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onWaiting={() => {
              reportBuffering();
            }}
            onStalled={() => {
              reportBuffering();
              if (isPlaying && videoElRef.current) {
                videoElRef.current.play().catch(() => {});
              }
            }}
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration;
              if (Number.isFinite(dur) && dur > 0) {
                setMediaDuration(dur);
              }
              e.currentTarget.volume = volumeBoost <= 0.001 ? 0 : Math.min(1, volumeBoost);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            className={`block w-full h-full ${
              landscapeFullscreen || (!compactControls && video.id.startsWith('upload-'))
                ? 'object-contain'
                : 'object-cover'
            } object-center origin-center bg-black transition-transform duration-150 ${qualityFilterClass}`}
            style={mediaTransform ? { transform: mediaTransform } : undefined}
          />
          {autoplayBlockedMuted && !effectiveMainMuted && isPlaying && (
            <button
              type="button"
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                ensureMobileAudioSession();
                setAutoplayBlockedMuted(false);
                setIsMuted(false);
                const nextBoost = volumeBoost <= 0.05 ? 1 : volumeBoost;
                if (volumeBoost <= 0.05) {
                  setVolumeBoost(1);
                  saveVolumeBoost(1);
                }
                if (videoElRef.current && !shouldUseBgAudio && !video.spokenAudioText) {
                  videoElRef.current.muted = false;
                  videoElRef.current.volume = Math.min(1, nextBoost);
                  videoElRef.current.play().catch(() => {});
                }
                if (bgAudioRef.current && shouldUseBgAudio) {
                  bgAudioRef.current.muted = false;
                  bgAudioRef.current.volume = Math.min(1, nextBoost);
                  bgAudioRef.current.play().catch(() => {});
                }
              }}
              className="absolute bottom-14 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-2 shadow-2xl border-2 border-white animate-pulse cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>आवाज़ चालू करें · Tap for Sound</span>
            </button>
          )}
          </>
        ) : video.mediaKind === 'moment' || video.mediaKind === 'card' ? (
          /* 2a) Uploaded Royal Card or Moment — ALWAYS show crisp full-screen image & caption, NEVER blank! */
          <div className="relative w-full h-full bg-gradient-to-br from-[#4C0519] via-[#9D174D] to-[#581C87] flex flex-col items-center justify-center overflow-hidden">
            {video.thumbnail ? (
              <img
                src={video.thumbnail}
                alt={video.title}
                referrerPolicy="no-referrer"
                className="block w-full h-full object-contain bg-gradient-to-br from-[#2B020B] via-[#4C0519] to-[#2E1065]"
              />
            ) : (
              <div className="px-6 text-center text-white space-y-2 max-w-md">
                <span className="inline-block px-3 py-1 rounded-full bg-black/35 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
                  {video.mediaKind === 'card' ? 'Royal Card' : 'Original Moment'}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-snug">
                  {video.title}
                </h2>
                <p className="text-xs sm:text-sm text-rose-100/95 leading-relaxed">
                  {video.caption}
                </p>
              </div>
            )}
            {externalAudioLink && (
              <audio
                ref={bgAudioRef}
                src={externalAudioLink}
                loop
                autoPlay={isPlaying}
                controls
                onClick={(e) => e.stopPropagation()}
                className="relative z-20 w-[90%] max-w-sm h-9 mb-3 mt-auto"
              />
            )}
          </div>
        ) : video.mediaKind === 'audio' ? (
          /* 2b) Standalone Audio / Dhun Upload — Rich studio cover + real playable audio! */
          <div className="relative w-full h-full bg-gradient-to-br from-[#1E1B4B] via-[#701A75] to-[#BE123C] flex flex-col items-center justify-center p-5 text-center text-white overflow-hidden">
            {video.thumbnail && (
              <img
                src={video.thumbnail}
                alt={video.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/40" />
            <div className="relative z-10 flex flex-col items-center gap-3 w-full max-w-md">
              <div className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
                Audio / Dhun{video.language ? ` · ${video.language}` : ''}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold leading-snug drop-shadow">
                {video.title}
              </h2>
              {externalAudioLink ? (
                <audio
                  ref={bgAudioRef}
                  src={externalAudioLink}
                  controls
                  autoPlay={isPlaying}
                  loop
                  onClick={(e) => e.stopPropagation()}
                  className="w-full h-10 mt-1"
                />
              ) : (
                <p className="text-xs text-rose-100/90">
                  Audio track preview ready nahi hua — dobara upload karein.
                </p>
              )}
            </div>
          </div>
        ) : video.id.startsWith('upload-') ? (
          /* 2c) Uploaded video waiting for media — show crisp thumbnail or styled card, NEVER blank black screen! */
          <div className="relative w-full h-full bg-gradient-to-br from-[#3B0615] via-[#6B122B] to-[#3B0764] flex flex-col items-center justify-center p-6 text-center text-white space-y-2 overflow-hidden">
            {video.thumbnail && (
              <img
                src={video.thumbnail}
                alt={video.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-45"
              />
            )}
            <div className="relative z-10 bg-black/55 backdrop-blur-sm rounded-2xl px-4 py-3 space-y-1 max-w-sm">
              <div className="text-sm font-extrabold text-white">{video.title}</div>
              <p className="text-xs text-rose-100/90">
                {video.caption || 'Media saved in DarshanDhana. Agar purani file missing ho to dobara upload karein.'}
              </p>
            </div>
          </div>
        ) : (
          /* 3) Curated Video Scene — Centered, Pull-only 2-Finger Zoom */
          <div
            className={`relative w-full h-full bg-black flex items-center justify-center origin-center overflow-hidden transition-transform duration-150 ${qualityFilterClass}`}
            style={mediaTransform ? { transform: mediaTransform } : undefined}
          >
            <img
              src={video.thumbnail}
              alt={video.title}
              referrerPolicy="no-referrer"
              className={`block w-full h-full ${landscapeFullscreen ? 'object-contain' : 'object-cover'} object-center bg-black`}
            />
            {isPlaying && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none overflow-hidden"
              >
                <span
                  className="animate-spark absolute left-[18%] bottom-[18%] w-2 h-2 rounded-full bg-rose-200/75 blur-[1px]"
                  style={{ animationDelay: '0s' }}
                />
                <span
                  className="animate-spark absolute left-[48%] bottom-[12%] w-1.5 h-1.5 rounded-full bg-amber-100/80 blur-[1px]"
                  style={{ animationDelay: '1.1s' }}
                />
                <span
                  className="animate-spark absolute left-[76%] bottom-[22%] w-2 h-2 rounded-full bg-rose-100/70 blur-[1px]"
                  style={{ animationDelay: '2.2s' }}
                />
              </div>
            )}
          </div>
        )}

        {/* Video frame remains unobstructed — 5-minute ad renders directly below the player */}

        {/* Pull-only Pinch Zoom & Seek (-10s / +10s) toast for non-YouTube videos */}
        {!video.youtubeId && (seekToast || zoomToast) && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/80 border border-white/15 text-white text-xs sm:text-sm font-extrabold tracking-tight shadow-lg">
            {seekToast || zoomToast}
          </div>
        )}

        {/* BACK BUTTON IN ROTATED FULLSCREEN (auto-hides cleanly while watching; appears on tap!) */}
        {!video.youtubeId && landscapeFullscreen && (
          <div
            aria-hidden={!controlsVisible}
            className={`absolute top-3 left-3 right-3 z-40 flex items-center justify-between gap-2 pointer-events-none transition-opacity duration-200 ${
              controlsVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <button
              type="button"
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                void exitLandscapeFullscreen();
              }}
              aria-label="Back from rotated fullscreen"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/80 hover:bg-[#E11D48] text-white text-xs sm:text-sm font-extrabold border border-white/30 shadow-lg backdrop-blur-md cursor-pointer active:scale-95 transition-all ${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back</span>
            </button>

            {controlsVisible && (
              <div className="hidden sm:block max-w-[60%] truncate px-3 py-1.5 rounded-full bg-black/65 text-white text-xs font-bold backdrop-blur-sm">
                {video.title}
              </div>
            )}
          </div>
        )}

        {/* Measured Scrim (vanishes completely when controls are hidden so ONLY video is visible!) */}
        {!video.youtubeId && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/25 pointer-events-none transition-opacity duration-200 ${
              controlsVisible ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Top Bar: Close (optional) + Quality + Zoom/Wide Controls (auto-hides cleanly while playing!) */}
        {!video.youtubeId && !landscapeFullscreen && (
          <div
            aria-hidden={!controlsVisible}
            className={`absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-1.5 transition-all duration-200 pointer-events-none ${
              controlsVisible
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 -translate-y-3'
            }`}
          >
            <div>
              {onClosePlayer && (
                <button
                  type="button"
                  data-interactive="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClosePlayer();
                  }}
                  aria-label="Close playing video"
                  className={`px-2.5 py-1.5 rounded-xl bg-black/75 hover:bg-[#E11D48] text-white text-xs font-extrabold flex items-center gap-1 shadow-md cursor-pointer transition-colors ${
                    controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              )}
            </div>

            <div className={`flex items-center gap-1.5 ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}>
              <button
                type="button"
                onClick={() => {
                  const nextIdx = (QUALITIES.indexOf(quality) + 1) % QUALITIES.length;
                  setQuality(QUALITIES[nextIdx]);
                }}
                title="Auto Quality (Slow network: 480p, Fast network: 1080p Full HD)"
                className="px-2.5 py-1.5 rounded-lg bg-black/60 hover:bg-[#E11D48] text-white font-mono-num text-[11px] font-bold backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                {quality === 'Auto' ? `Auto · ${effectiveQuality}` : quality}
              </button>

              <button
                type="button"
                onClick={() => setShowToolsTray((s) => !s)}
                aria-label="Audio language, sound EQ, quality & zoom tools"
                className={`px-2.5 py-1.5 rounded-lg text-white text-[11px] font-bold backdrop-blur-sm flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  showToolsTray || zoom > 1 || wideStretch > 1 || eqPreset !== 'normal' || dualAudioLang !== 'original'
                    ? 'bg-[#E11D48]'
                    : 'bg-black/60 hover:bg-black/80'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sound / Tools</span>
              </button>
            </div>
          </div>
        )}

        {/* Dual Language Audio + Sound Mode EQ + Display Quality + Zoom/Wide Tray */}
        {showToolsTray && controlsVisible && !landscapeFullscreen && (
          <div
            data-interactive="true"
            className="absolute top-12 right-2.5 z-30 w-72 max-h-[75vh] overflow-y-auto rounded-2xl bg-[#2A0812]/95 backdrop-blur-md border border-rose-300/30 p-3.5 text-white space-y-3 shadow-2xl"
          >
            <div>
              <div className="text-[11px] font-bold text-amber-200 mb-1.5">
                Dual Language Audio
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'original', label: 'Original' },
                    { id: 'hi', label: 'हिंदी' },
                    { id: 'en', label: 'English' },
                  ] as ReadonlyArray<{ id: DualAudioLang; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      ensureMobileAudioSession();
                      setDualAudioLang(opt.id);
                      if (opt.id === 'original') {
                        stopVoiceSpeech();
                        setIsVoiceSpeaking(false);
                        setSeekToast('Audio: Original');
                      } else {
                        setIsMuted(false);
                        setAutoplayBlockedMuted(false);
                        speakVoiceText(buildSpokenWishForItem(video, opt.id), {
                          lang: opt.id,
                          loop: false,
                          onStart: () => setIsVoiceSpeaking(true),
                          onEnd: () => setIsVoiceSpeaking(false),
                        });
                        setSeekToast(`Audio: ${opt.label}`);
                      }
                      if (seekToastTimerRef.current !== null) {
                        window.clearTimeout(seekToastTimerRef.current);
                      }
                      seekToastTimerRef.current = window.setTimeout(() => setSeekToast(null), 1300);
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                      dualAudioLang === opt.id
                        ? 'bg-amber-400 text-[#2B020B]'
                        : 'bg-white/10 text-rose-100 hover:bg-white/20'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-emerald-200 mb-1.5">
                Sound Mode / Equalizer ({AUDIO_EQ_PRESETS.find((p) => p.id === eqPreset)?.label || 'Normal'})
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {AUDIO_EQ_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      ensureMobileAudioSession();
                      setEqPreset(preset.id);
                      saveAudioEqPreset(preset.id);
                      attachMediaVolumeBoost(videoElRef.current, volumeBoost, {
                        preserveMuted: true,
                        eqPreset: preset.id,
                      });
                      attachMediaVolumeBoost(bgAudioRef.current, volumeBoost, {
                        preserveMuted: true,
                        eqPreset: preset.id,
                      });
                      setSeekToast(`Sound: ${preset.label}`);
                      if (seekToastTimerRef.current !== null) {
                        window.clearTimeout(seekToastTimerRef.current);
                      }
                      seekToastTimerRef.current = window.setTimeout(() => setSeekToast(null), 1200);
                    }}
                    className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                      eqPreset === preset.id
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white/10 text-rose-100 hover:bg-white/20'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-rose-200 mb-1.5">
                Quality Display ({quality === 'Auto' ? `Auto · ${effectiveQuality}` : quality})
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {QUALITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`py-1.5 px-1 rounded-lg font-mono-num text-[10px] font-bold cursor-pointer transition-colors truncate ${
                      quality === q
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-white/10 text-rose-100 hover:bg-white/20'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-rose-200 mb-1">
                <span className="flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5" /> Video Zoom
                </span>
                <span className="font-mono-num">{zoom.toFixed(1)}x</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  aria-label="Zoom out"
                  className="w-7 h-7 rounded-md bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="Zoom level"
                  className="flex-1 accent-[#F43F5E] cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  aria-label="Zoom in"
                  className="w-7 h-7 rounded-md bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-rose-200 mb-1">
                <span className="flex items-center gap-1">
                  <MoveHorizontal className="w-3.5 h-3.5" /> Wide Slide
                </span>
                <span className="font-mono-num">{Math.round(wideStretch * 100)}%</span>
              </div>
              <input
                type="range"
                min={1}
                max={1.35}
                step={0.05}
                value={wideStretch}
                onChange={(e) => setWideStretch(Number(e.target.value))}
                aria-label="Wide stretch slide"
                className="w-full accent-[#F43F5E] cursor-pointer"
              />
            </div>

            {(zoom > 1 || wideStretch > 1 || extraHeightPx > 0) && (
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setWideStretch(1);
                  setExtraHeightPx(0);
                }}
                className="w-full py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer"
              >
                Reset Zoom & Size
              </button>
            )}
          </div>
        )}

        {/* Floating Mini-Window Active Placeholder inside app */}
        {isPiPActive && !video.youtubeId && (
          <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 px-4 text-center">
            <PictureInPicture2 className="w-8 h-8 text-[#FB7185]" />
            <p className="text-xs sm:text-sm font-bold text-white">
              Video bahar Mini Window me chal raha hai
            </p>
            <button
              type="button"
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                void handleTogglePiP();
              }}
              className="px-4 py-1.5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
            >
              Wapas App me layein
            </button>
          </div>
        )}

        {/* Center Play / Pause Button (clean center; -10s & +10s are at the bottom down-screen bar!) */}
        {!video.youtubeId && (
          <div
            aria-hidden={!controlsVisible}
            className={`absolute inset-0 flex items-center justify-center transition-all duration-200 pointer-events-none ${
              controlsVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
            }`}
          >
            <button
              type="button"
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#E11D48]/92 hover:bg-[#BE123C] text-white shadow-xl backdrop-blur-sm flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              {isPlaying ? (
                <Pause className="w-6 h-6 fill-white" />
              ) : (
                <Play className="w-6 h-6 fill-white ml-0.5" />
              )}
            </button>
          </div>
        )}

        {/* Bottom Scrubber & Down-Screen Controls (⏪ -10s, +10s ⏩ & Full Screen cleanly aligned with ZERO overlap) */}
        {!video.youtubeId && (
          <div
            aria-hidden={!controlsVisible}
            className={`absolute bottom-0 left-0 right-0 px-3 pb-2.5 pt-4 transition-all duration-200 ${
              controlsVisible
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
          >
            <input
              type="range"
              min={0}
              max={effectiveDuration}
              step={0.5}
              value={Math.min(currentTime, effectiveDuration)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Video progress"
              className="w-full h-1.5 accent-[#F43F5E] cursor-pointer mb-1.5"
            />

            {/* Row 1: Play/Pause, Sound, Timecode & Speed / Rotate */}
            <div className="flex items-center justify-between gap-2 text-white text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsPlaying((p) => !p);
                  }}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    ensureMobileAudioSession();
                    setAutoplayBlockedMuted(false);
                    setIsMuted((m) => {
                      const nextMuted = !m;
                      const safeVol = volumeBoost <= 0.05 ? 1 : Math.min(1, volumeBoost);
                      if (!nextMuted && volumeBoost <= 0.05) {
                        setVolumeBoost(1);
                        saveVolumeBoost(1);
                      }
                      if (videoElRef.current) {
                        videoElRef.current.muted = nextMuted || Boolean(video.spokenAudioText) || shouldUseBgAudio;
                        videoElRef.current.volume = safeVol;
                        if (!nextMuted && isPlaying) videoElRef.current.play().catch(() => {});
                      }
                      if (bgAudioRef.current) {
                        bgAudioRef.current.muted = nextMuted || Boolean(video.spokenAudioText);
                        bgAudioRef.current.volume = safeVol;
                        if (!nextMuted && shouldUseBgAudio && isPlaying) {
                          bgAudioRef.current.play().catch(() => {});
                        }
                      }
                      return nextMuted;
                    });
                  }}
                  aria-label={effectiveMainMuted || autoplayBlockedMuted ? 'Unmute audio' : 'Mute audio'}
                  className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  {effectiveMainMuted || autoplayBlockedMuted ? (
                    <VolumeX className="w-4 h-4 text-amber-300" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                <div className="relative flex items-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      ensureMobileAudioSession();
                      setAutoplayBlockedMuted(false);
                      const next = getNextVolumeBoost(volumeBoost);
                      setVolumeBoost(next);
                      saveVolumeBoost(next);
                      attachMediaVolumeBoost(videoElRef.current, next, { preserveMuted: true });
                      attachMediaVolumeBoost(bgAudioRef.current, next, { preserveMuted: true });
                      setIsMuted(false);
                      setShowVolumeSlider((v) => !v);
                      setSeekToast(`Volume Boost ${Math.round(next * 100)}%`);
                      if (seekToastTimerRef.current !== null) {
                        window.clearTimeout(seekToastTimerRef.current);
                      }
                      seekToastTimerRef.current = window.setTimeout(() => {
                        setSeekToast(null);
                      }, 1200);
                    }}
                    title="Volume Boost (mobile volume ke sath tez chalega)"
                    aria-label={`Volume Boost ${Math.round(volumeBoost * 100)} percent`}
                    className={`px-1.5 py-0.5 rounded-md font-mono-num text-[10px] font-extrabold cursor-pointer ${
                      volumeBoost > 1 ? 'bg-amber-400 text-[#2B020B]' : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {Math.round(volumeBoost * 100)}%
                  </button>
                  {showVolumeSlider && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-9 left-0 z-40 rounded-xl bg-black/90 backdrop-blur-md border border-amber-300/60 px-3 py-2 flex items-center gap-2 shadow-2xl min-w-[175px]"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={3}
                        step={0.1}
                        value={effectiveMainMuted ? 0 : volumeBoost}
                        aria-label="Player volume boost slider"
                        onChange={(e) => {
                          ensureMobileAudioSession();
                          setAutoplayBlockedMuted(false);
                          const val = Number(e.target.value);
                          setVolumeBoost(val);
                          saveVolumeBoost(val);
                          setIsMuted(val <= 0.001);
                          attachMediaVolumeBoost(videoElRef.current, val, { preserveMuted: true });
                          attachMediaVolumeBoost(bgAudioRef.current, val, { preserveMuted: true });
                        }}
                        className="flex-1 accent-amber-400 cursor-pointer"
                      />
                      <span className="font-mono-num text-[10px] font-black text-amber-300 w-8 text-right">
                        {Math.round((effectiveMainMuted ? 0 : volumeBoost) * 100)}%
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isVoiceSpeaking) {
                      stopVoiceSpeech();
                      setIsVoiceSpeaking(false);
                      return;
                    }
                    setIsMuted(false);
                    const speechLang =
                      video.spokenLang || (video.language?.toLowerCase().includes('eng') ? 'en' : 'hi');
                    speakVoiceText(buildSpokenWishForItem(video, speechLang), {
                      lang: speechLang,
                      onStart: () => setIsVoiceSpeaking(true),
                      onEnd: () => setIsVoiceSpeaking(false),
                    });
                  }}
                  title="Bolne Wala Sound"
                  aria-label="Play spoken voice"
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold flex items-center gap-0.5 cursor-pointer ${
                    isVoiceSpeaking ? 'bg-[#E11D48] text-white' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  <Mic className="w-3 h-3" />
                  <span>{isVoiceSpeaking ? 'Stop' : 'Speak'}</span>
                </button>

                <span className="font-mono-num text-[11px] text-rose-100/95 whitespace-nowrap">
                  {formatTimecode(currentTime)} / {formatTimecode(effectiveDuration)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {compactControls && supportsPiP && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleTogglePiP();
                    }}
                    aria-label="Picture in Picture Mini Window"
                    title="App ke bahar Mini Window me chalayein"
                    className={`px-2 py-1 rounded-lg text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      isPiPActive ? 'bg-[#E11D48]' : 'bg-white/15 hover:bg-[#E11D48]'
                    }`}
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5" />
                    <span>Mini</span>
                  </button>
                )}
                {compactControls && (
                  <button
                    type="button"
                    data-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFullscreen();
                    }}
                    aria-label={landscapeFullscreen ? 'Exit Full Screen' : 'Full Screen'}
                    title={landscapeFullscreen ? 'Exit Full Screen' : 'Full Screen'}
                    className="w-8 h-8 rounded-lg bg-white/15 hover:bg-[#ff5722] text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <FourCornerFullscreenIcon isFullscreen={landscapeFullscreen} />
                  </button>
                )}
                {!compactControls && supportsPiP && landscapeFullscreen && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleTogglePiP();
                    }}
                    aria-label="Picture in Picture Mini Window"
                    title="App ke bahar Mini Window me chalayein"
                    className={`px-2 py-1 rounded-lg text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      isPiPActive ? 'bg-[#E11D48]' : 'bg-white/15 hover:bg-[#E11D48]'
                    }`}
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5" />
                    <span>Mini</span>
                  </button>
                )}
                {!compactControls && landscapeFullscreen && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFullscreen();
                      }}
                      aria-label="Rotate back to Portrait"
                      title="Rotate back to Portrait"
                      className="px-2 py-1 rounded-lg bg-white/15 hover:bg-[#E11D48] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Rotate</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFullscreen();
                      }}
                      aria-label="Exit Full Screen"
                      title="Exit Full Screen"
                      className="w-8 h-8 rounded-lg hover:bg-white/15 text-white flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                    >
                      <FourCornerFullscreenIcon isFullscreen={true} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Row 2 (Down Screen): Clear Back (-10s ⏪) & Forward (+10s ⏩) Pill Buttons + Full Screen */}
            {!compactControls && (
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

                <div className="flex items-center gap-1.5">
                  {supportsPiP && !landscapeFullscreen && (
                    <button
                      type="button"
                      data-interactive="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleTogglePiP();
                      }}
                      aria-label="Picture in Picture Mini Window"
                      title="App ke bahar Mini Window me chalayein"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-white text-xs font-extrabold shadow-md backdrop-blur-sm active:scale-95 transition-transform cursor-pointer ${
                        isPiPActive
                          ? 'bg-[#E11D48] border-[#FDA4AF]'
                          : 'bg-black/75 hover:bg-white/25 border-white/25'
                      }`}
                    >
                      <PictureInPicture2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Mini</span>
                    </button>
                  )}

                  {!landscapeFullscreen && (
                    <button
                      type="button"
                      data-interactive="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFullscreen();
                      }}
                      className="bg-[#ff5722] hover:bg-[#e64a19] text-white border-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold shadow-lg cursor-pointer active:scale-95 transition-transform"
                    >
                      Full Screen
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Slim progress bar only in normal portrait view when UI hidden; ZERO bars in Landscape Fullscreen! */}
        {!controlsVisible && !video.youtubeId && !landscapeFullscreen && (
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/15 pointer-events-none"
          >
            <div
              className="h-full bg-[#F43F5E] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
        </div>
      </div>


      {/* Pull-to-Expand Drag Handle */}
      {allowDragResize && uiVisible && !landscapeFullscreen && (
        <div
          data-interactive="true"
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          onPointerCancel={handleResizePointerUp}
          title="Pull down to make video taller"
          className="w-full py-1.5 bg-[#FFE4E8] hover:bg-[#FECDD3] border-t border-[#FDA4AF]/60 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#881337] cursor-ns-resize select-none touch-none"
        >
          <GripHorizontal className="w-4 h-4 text-[#E11D48]" />
          <span>
            {extraHeightPx > 0
              ? `Expanded +${extraHeightPx}px · Drag up/down`
              : 'Pull down to enlarge video'}
          </span>
        </div>
      )}
    </div>
  );
}
