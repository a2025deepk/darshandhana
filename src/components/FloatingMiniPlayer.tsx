import {
  Maximize2,
  Move,
  Pause,
  PictureInPicture2,
  Play,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { VideoItem } from '../types';

interface FloatingMiniPlayerProps {
  video: VideoItem;
  onExpand: (video: VideoItem) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export function FloatingMiniPlayer({
  video,
  onExpand,
  onClose,
  onToast,
}: FloatingMiniPlayerProps) {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 12, y: 76 };
    return {
      x: Math.max(10, Math.min(14, window.innerWidth - 236)),
      y: 74,
    };
  });
  const [isPlaying, setIsPlaying] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [systemPipActive, setSystemPipActive] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    origX: number;
    origY: number;
  } | null>(null);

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

  const clampPos = useCallback((x: number, y: number) => {
    if (typeof window === 'undefined') return { x, y };
    const boxW = containerRef.current?.offsetWidth || 226;
    const boxH = containerRef.current?.offsetHeight || 168;
    const maxX = Math.max(8, window.innerWidth - boxW - 8);
    const maxY = Math.max(8, window.innerHeight - boxH - 12);
    return {
      x: Math.max(8, Math.min(x, maxX)),
      y: Math.max(8, Math.min(y, maxY)),
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      setPos((p) => clampPos(p.x, p.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPos]);

  // Sync paired royalty-free background audio with mini video playback
  useEffect(() => {
    const audioEl = audioElRef.current;
    if (!audioEl || !externalAudioLink) return;
    audioEl.volume = 0.85;
    if (isPlaying) {
      audioEl.play().catch(() => {});
    } else {
      audioEl.pause();
    }
    return () => {
      audioEl.pause();
    };
  }, [isPlaying, externalAudioLink]);

  // Trigger real OS-level Picture-in-Picture (floats outside the app on mobile menu / desktop!)
  const handleTriggerSystemPiP = useCallback(async () => {
    const el = videoElRef.current;
    if (el && externalVideoLink) {
      try {
        if (document.pictureInPictureElement === el) {
          await document.exitPictureInPicture();
          setSystemPipActive(false);
          return;
        }
        if (document.pictureInPictureEnabled && typeof el.requestPictureInPicture === 'function') {
          await el.requestPictureInPicture();
          setSystemPipActive(true);
          onToast?.('Video ab phone ke home screen par floating chalega! Home button daba sakte hain.');
          return;
        }
      } catch {
        // Fall through
      }
    }

    onToast?.(
      'Mini Floating Player active hai — aap ise upar/niche kahi bhi drag karein! Phone menu PiP ke liye Chrome Settings me Picture-in-Picture ON rakhein.'
    );
  }, [externalVideoLink, onToast]);

  // Register MediaSession API + auto-PiP when user presses phone Home / Menu button
  useEffect(() => {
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
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        setIsPlaying(true);
        if (videoElRef.current) void videoElRef.current.play().catch(() => {});
        if (audioElRef.current) void audioElRef.current.play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        setIsPlaying(false);
        if (videoElRef.current) videoElRef.current.pause();
        if (audioElRef.current) audioElRef.current.pause();
      });
      try {
        (
          navigator.mediaSession as MediaSession & {
            setActionHandler: (action: string, handler: (() => void) | null) => void;
          }
        ).setActionHandler('enterpictureinpicture', () => {
          void handleTriggerSystemPiP();
        });
      } catch {
        // Not supported on older browsers
      }
    } catch {
      // Ignore MediaSession errors
    }
  }, [video, isPlaying, handleTriggerSystemPiP]);

  // Set autoPictureInPicture attribute on HTML5 video element for seamless Android Home button PiP
  useEffect(() => {
    const el = videoElRef.current as (HTMLVideoElement & { autoPictureInPicture?: boolean }) | null;
    if (!el) return;
    try {
      el.autoPictureInPicture = true;
    } catch {
      // Ignore
    }
  }, [externalVideoLink]);

  // Pointer/Touch Dragging — move freely ANYWHERE (up, down, left, right)
  const startDrag = (clientX: number, clientY: number) => {
    dragStartRef.current = {
      pointerX: clientX,
      pointerY: clientY,
      origX: pos.x,
      origY: pos.y,
    };
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;

    const onPointerMove = (e: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dx = e.clientX - start.pointerX;
      const dy = e.clientY - start.pointerY;
      setPos(clampPos(start.origX + dx, start.origY + dy));
    };

    const onTouchMove = (e: TouchEvent) => {
      const start = dragStartRef.current;
      const t = e.touches[0];
      if (!start || !t) return;
      e.preventDefault();
      const dx = t.clientX - start.pointerX;
      const dy = t.clientY - start.pointerY;
      setPos(clampPos(start.origX + dx, start.origY + dy));
    };

    const stopDrag = () => {
      dragStartRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', stopDrag);
    window.addEventListener('touchcancel', stopDrag);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', stopDrag);
      window.removeEventListener('touchcancel', stopDrag);
    };
  }, [isDragging, clampPos]);

  const handleTogglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (videoElRef.current && externalVideoLink) {
      if (next) {
        videoElRef.current.muted = Boolean(externalAudioLink);
        videoElRef.current.play().catch(() => {});
        if (audioElRef.current) audioElRef.current.play().catch(() => {});
      } else {
        videoElRef.current.pause();
        if (audioElRef.current) audioElRef.current.pause();
      }
    }
  };

  return (
    <div
      ref={containerRef}
      data-interactive="true"
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        touchAction: 'none',
      }}
      className={`fixed z-[9990] w-[224px] sm:w-[272px] rounded-2xl overflow-hidden bg-[#0E0711] border-2 shadow-[0_14px_38px_rgba(0,0,0,0.65)] select-none transition-shadow ${
        isDragging ? 'border-[#FB7185] scale-[1.02] shadow-2xl' : 'border-[#E11D48]/85'
      }`}
    >
      {externalAudioLink && (
        <audio
          ref={audioElRef}
          key={externalAudioLink}
          src={externalAudioLink}
          autoPlay
          loop
          className="hidden"
        />
      )}

      {/* Compact Watermark-Free Video Window with Pause (left) and Close X (right) overlay */}
      <div className="relative w-full aspect-video bg-black overflow-hidden">
        {externalVideoLink ? (
          <video
            ref={videoElRef}
            src={externalVideoLink}
            poster={video.thumbnail}
            autoPlay
            muted={Boolean(externalAudioLink)}
            playsInline
            loop
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className="w-full h-full object-cover bg-black"
          />
        ) : (
          <img
            src={video.thumbnail}
            alt={video.title}
            className="w-full h-full object-cover"
          />
        )}

        {/* Transparent Drag-Catcher Strip + Play/Pause & Close buttons */}
        <div
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            startDrag(e.clientX, e.clientY);
          }}
          onTouchStart={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            const t = e.touches[0];
            if (t) startDrag(t.clientX, t.clientY);
          }}
          className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/55 cursor-grab active:cursor-grabbing"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleTogglePlay();
            }}
            aria-label={isPlaying ? 'Pause mini video' : 'Play mini video'}
            className="absolute top-2 left-2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-sm cursor-pointer shadow"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close mini video"
            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/65 hover:bg-[#E11D48] text-white flex items-center justify-center backdrop-blur-sm cursor-pointer shadow"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Dedicated Draggable Grip Bar + Expand + Mobile Menu PiP Button */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          startDrag(e.clientX, e.clientY);
        }}
        onTouchStart={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          const t = e.touches[0];
          if (t) startDrag(t.clientX, t.clientY);
        }}
        className="px-2 py-1.5 bg-[#160B18] text-white flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing border-t border-white/10"
      >
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <Move className="w-3.5 h-3.5 text-[#FB7185] shrink-0" />
          <span className="text-[10px] font-bold text-rose-100 truncate">
            {video.title}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleTriggerSystemPiP();
            }}
            title="Phone Menu PiP (App hatakar floating chalayein)"
            className={`h-6 px-1.5 rounded-md text-[9px] font-black flex items-center gap-0.5 cursor-pointer ${
              systemPipActive
                ? 'bg-emerald-600 text-white'
                : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
            }`}
          >
            <PictureInPicture2 className="w-3 h-3" />
            <span>PiP</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExpand(video);
            }}
            title="Bada karein (Expand)"
            className="w-6 h-6 rounded-md bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
