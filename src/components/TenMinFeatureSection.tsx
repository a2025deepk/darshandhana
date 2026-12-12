import { Clock, Film, Music, Pause, Play, RotateCcw, RotateCw, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAutoLandscapePlayer } from '../hooks/useAutoLandscapePlayer';

const TOTAL_SECONDS = 600; // 10 Minutes = 600 Seconds
const VIDEO_SRC =
  'https://videos.pexels.com/video-files/2935032/2935032-hd_1920_1080_25fps.mp4';
const VIDEO_POSTER =
  'https://images.pexels.com/photos/12351/pexels-photo-12351.jpeg';
const AUDIO_SRC =
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3';

function formatMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.min(TOTAL_SECONDS, Math.floor(totalSec)));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface TenMinFeatureSectionProps {
  uiVisible?: boolean;
  stopSignal?: number;
  onPlaybackStart?: () => void;
  onPinnedHeightChange?: (height: number) => void;
}

export function TenMinFeatureSection({
  uiVisible = true,
  stopSignal = 0,
  onPlaybackStart,
  onPinnedHeightChange,
}: TenMinFeatureSectionProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [customBhajanUrl, setCustomBhajanUrl] = useState<string | null>(null);
  const [customBhajanName, setCustomBhajanName] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bhajanBarRef = useRef<HTMLAudioElement | null>(null);
  const bhajanFileInputRef = useRef<HTMLInputElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const pinnedDockRef = useRef<HTMLDivElement | null>(null);
  const [pinnedHeight, setPinnedHeight] = useState<number>(272);
  const timerRef = useRef<number | null>(null);

  const {
    isLandscapeFullscreen,
    iframeOwnsFullscreen,
    isCssRotated90,
    fullscreenStageStyle,
    rotatedInnerStyle,
    pinchZoom,
    pan,
    zoomToast,
    toggleLandscapeFullscreen,
  } = useAutoLandscapePlayer({
    enabled: isPlaying,
    containerRef: stageContainerRef,
    isYouTubeEmbed: false,
  });

  const stopPlayback = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    videoRef.current?.pause();
    audioRef.current?.pause();
    bhajanBarRef.current?.pause();
    setIsPlaying(false);
  };

  // Stop cleanly if another player on the page starts playing
  useEffect(() => {
    if (stopSignal > 0) {
      stopPlayback();
    }
  }, [stopSignal]);

  // Measure live height of fixed pinned 10-minute video so top spacer leaves zero overlap or blank gap
  useEffect(() => {
    if (!isPlaying || isLandscapeFullscreen) {
      onPinnedHeightChange?.(0);
      return;
    }
    const node = pinnedDockRef.current;
    if (!node) return;
    const update = () => {
      const h = Math.round(node.getBoundingClientRect().height);
      if (h > 0) {
        setPinnedHeight(h);
        onPinnedHeightChange?.(h);
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(node);
      return () => {
        ro.disconnect();
        onPinnedHeightChange?.(0);
      };
    }
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      onPinnedHeightChange?.(0);
    };
  }, [isPlaying, isLandscapeFullscreen, onPinnedHeightChange]);

  // Revoke any local object URL created when user selects their own MP3
  useEffect(() => {
    return () => {
      if (customBhajanUrl) {
        URL.revokeObjectURL(customBhajanUrl);
      }
    };
  }, [customBhajanUrl]);

  // Cleanup interval and audio on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      videoRef.current?.pause();
      audioRef.current?.pause();
      bhajanBarRef.current?.pause();
    };
  }, []);

  const handleSelectBhajanFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customBhajanUrl) {
      URL.revokeObjectURL(customBhajanUrl);
    }
    const url = URL.createObjectURL(file);
    setCustomBhajanUrl(url);
    setCustomBhajanName(file.name);
  };

  const handlePlay10 = () => {
    onPlaybackStart?.();
    bhajanBarRef.current?.pause();
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (elapsedSec >= TOTAL_SECONDS || isFinished) {
      setElapsedSec(0);
      setIsFinished(false);
      if (audioRef.current) audioRef.current.currentTime = 0;
      if (videoRef.current) videoRef.current.currentTime = 0;
    }

    setIsPlaying(true);
    setIsFinished(false);

    videoRef.current?.play().catch(() => {});
    audioRef.current?.play().catch(() => {});

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= TOTAL_SECONDS) {
          if (timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          videoRef.current?.pause();
          audioRef.current?.pause();
          setIsPlaying(false);
          setIsFinished(true);
          return TOTAL_SECONDS;
        }
        return next;
      });
    }, 1000);
  };

  const handleReset = () => {
    stopPlayback();
    setElapsedSec(0);
    setIsFinished(false);
    if (audioRef.current) audioRef.current.currentTime = 0;
    if (videoRef.current) videoRef.current.currentTime = 0;
  };

  const handleRotate = () => {
    if (!isPlaying) {
      handlePlay10();
    }
    void toggleLandscapeFullscreen();
  };

  const progressPct = Math.min(100, (elapsedSec / TOTAL_SECONDS) * 100);
  const mediaTransform =
    pinchZoom > 1 || pan.x !== 0 || pan.y !== 0
      ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${pinchZoom})`
      : undefined;

  return (
    <section
      aria-label="Gaya Ka Last Train 10 Minute Feature"
      className="w-full m-0 p-0 bg-[#FFF5F7]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FFF5F7]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#E11D48] text-white flex items-center justify-center shadow-sm shrink-0">
            <Film className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[#4C0519] leading-tight">
              GAYA KA LAST TRAIN - 10 Min
            </h2>
            <p className="text-[11px] font-semibold text-[#881337] flex items-center gap-1">
              <Music className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
              <span>Bhajan + Background Music - 10 Minute</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          data-interactive="true"
          onClick={handleRotate}
          className="px-3 py-1.5 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0 transition-colors"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Rotate</span>
        </button>
      </div>

      {/* Edge-to-Edge Full Width 10-Minute Player — Fixed Pinned at Top While Playing */}
      <div className="w-full m-0 p-0 bg-black text-white">
        {isPlaying && !isLandscapeFullscreen && !onPinnedHeightChange && (
          <div
            aria-hidden="true"
            style={{ height: `${pinnedHeight}px` }}
            className="w-full m-0 p-0 bg-black"
          />
        )}
        <div
          ref={pinnedDockRef}
          data-pinned-dock={isPlaying && !isLandscapeFullscreen ? 'true' : undefined}
          className={
            isPlaying && !isLandscapeFullscreen
              ? `fixed left-0 right-0 z-30 w-full m-0 p-0 bg-black shadow-xl transition-[top,left] duration-200 ${
                  uiVisible ? 'top-[68px] lg:left-60' : 'top-0 lg:left-0'
                }`
              : 'relative w-full m-0 p-0 bg-black'
          }
        >
        <div
          ref={stageContainerRef}
          data-interactive="true"
          data-landscape-stage={
            isLandscapeFullscreen && !iframeOwnsFullscreen
              ? isCssRotated90
                ? 'rotated'
                : 'landscape'
              : undefined
          }
          style={fullscreenStageStyle}
          className={
            isLandscapeFullscreen && !iframeOwnsFullscreen
              ? 'bg-black flex items-center justify-center overflow-hidden'
              : 'relative min-h-[272px] sm:min-h-[400px] aspect-[4/3] sm:aspect-video w-full m-0 p-0 rounded-none bg-black overflow-hidden flex items-center justify-center'
          }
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
            <video
              ref={videoRef}
              src={VIDEO_SRC}
              poster={VIDEO_POSTER}
              loop
              muted
              playsInline
              disablePictureInPicture
              disableRemotePlayback
              preload="metadata"
              className={`w-full h-full ${isLandscapeFullscreen ? 'object-contain' : 'object-cover'} object-center bg-black block transition-transform duration-150`}
              style={mediaTransform ? { transform: mediaTransform } : undefined}
            />

            {!isLandscapeFullscreen && (
              <button
                type="button"
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRotate();
                }}
                className="absolute bottom-3 right-3 bg-[#ff5722] hover:bg-[#e64a19] text-white border-0 px-4 py-2 rounded-full text-xs font-bold shadow-lg z-20 cursor-pointer active:scale-95 transition-transform"
              >
                Full Screen
              </button>
            )}

            {isPlaying && !isLandscapeFullscreen && uiVisible && (
              <button
                type="button"
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  stopPlayback();
                }}
                aria-label="Stop and unpin 10 minute video"
                className="absolute top-2.5 right-2.5 z-20 px-2.5 py-1.5 rounded-xl bg-black/75 hover:bg-[#E11D48] text-white text-xs font-extrabold flex items-center gap-1 shadow-md cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            )}

            {isLandscapeFullscreen && (
              <div className="absolute bottom-3 right-3 z-20 flex items-center gap-2">
                <button
                  type="button"
                  data-interactive="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isPlaying) stopPlayback();
                    else handlePlay10();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-black/75 hover:bg-[#E11D48] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
                  <span>{isPlaying ? 'Stop' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  data-interactive="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleLandscapeFullscreen();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-black/75 hover:bg-[#E11D48] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              </div>
            )}

            {zoomToast && (
              <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold">
                {zoomToast}
              </div>
            )}
          </div>
        </div>
        </div>

        {/* 10 Minute Synchronized Background Audio Track (uses user's custom MP3 if selected, else default MP3) */}
        <audio ref={audioRef} src={customBhajanUrl ?? AUDIO_SRC} loop preload="none" />

        {/* Live 10-Minute Timer & Progress Bar */}
        <div className="space-y-2 text-center px-3 pt-3">
          <div className="flex items-center justify-center gap-2 font-mono-num text-base sm:text-lg font-extrabold text-white">
            <Clock className="w-4 h-4 text-[#FB7185] shrink-0" />
            <span>
              {isFinished
                ? '10 Minute Khatam! Jai Mahadev!'
                : `Time: ${formatMMSS(elapsedSec)} / 10:00`}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#E11D48] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <p className="text-xs font-semibold text-rose-200/90">
            Bhajan + Background Music - 10 Minute
          </p>
        </div>

        {/* PLAY - 10 MINUTE & STOP Controls */}
        <div className="space-y-2 px-3 pt-2">
          <button
            type="button"
            data-interactive="true"
            onClick={handlePlay10}
            className="w-full py-3.5 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 shadow-lg cursor-pointer active:scale-[0.99] transition-all"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>{isPlaying ? 'PLAYING - 10 MINUTE' : 'PLAY - 10 MINUTE'}</span>
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              data-interactive="true"
              onClick={stopPlayback}
              className="flex-1 py-3 px-4 rounded-xl bg-[#27272A] hover:bg-[#3F3F46] text-white font-display text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Pause className="w-4 h-4" />
              <span>STOP</span>
            </button>

            {elapsedSec > 0 && (
              <button
                type="button"
                data-interactive="true"
                onClick={handleReset}
                aria-label="Reset 10 minute timer"
                className="px-4 py-3 rounded-xl bg-[#27272A] hover:bg-[#3F3F46] text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Dedicated Bhajan Audio Bar: Gaya Me Baso Mahadev - Bhajan */}
        <div className="px-3 pb-3 pt-3 mt-2 border-t border-white/15 space-y-2 text-left">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-bold text-rose-100 flex items-center gap-1.5 min-w-0">
              <Music className="w-4 h-4 text-[#FB7185] shrink-0" />
              <span className="truncate">
                {customBhajanName
                  ? `Gaya Me Baso Mahadev - ${customBhajanName}`
                  : 'Gaya Me Baso Mahadev - Bhajan'}
              </span>
            </p>
            <button
              type="button"
              data-interactive="true"
              onClick={() => bhajanFileInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#E11D48] text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Apna MP3 Chunein</span>
            </button>
            <input
              ref={bhajanFileInputRef}
              type="file"
              accept="audio/mp3,audio/mpeg,audio/*"
              onChange={handleSelectBhajanFile}
              className="hidden"
            />
          </div>

          <audio
            ref={bhajanBarRef}
            key={customBhajanUrl ?? 'default-bhajan'}
            controls
            preload="none"
            onPlay={() => {
              onPlaybackStart?.();
              videoRef.current?.pause();
              audioRef.current?.pause();
              setIsPlaying(false);
            }}
            className="w-full h-10 rounded-lg"
          >
            {customBhajanUrl ? (
              <source src={customBhajanUrl} type="audio/mpeg" />
            ) : (
              <>
                <source src="/tumhara-bhajan.mp3" type="audio/mpeg" />
                <source src={AUDIO_SRC} type="audio/mpeg" />
              </>
            )}
          </audio>
        </div>
      </div>
    </section>
  );
}
