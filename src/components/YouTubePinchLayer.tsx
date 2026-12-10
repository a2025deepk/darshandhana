import { useEffect, useRef, useState } from 'react';
import { clampPanOffset, computePinchFillScale } from '../hooks/useAutoLandscapePlayer';

interface YouTubePinchEmbedProps {
  youtubeId: string;
  title: string;
  autoplay?: boolean;
  muted?: boolean;
  pinchZoom: number;
  pan: { x: number; y: number };
  zoomToast: string | null;
  onPinchZoomChange: (nextScale: number) => void;
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onFlashZoomToast: (label: string) => void;
}

/**
 * Pure YouTube Embed Player with ZERO custom buttons:
 * - Keeps YouTube's OWN native bottom-right 4-corner Fullscreen button 100% uncovered & untouched!
 * - Supports 2-finger Pinch-to-Zoom (1.0x -> 3.0x), Double-Tap to Zoom, and 1-finger Drag-to-Pan when zoomed in!
 */
export function YouTubePinchEmbed({
  youtubeId,
  title,
  autoplay = true,
  muted = false,
  pinchZoom,
  pan,
  zoomToast,
  onPinchZoomChange,
  onPanChange,
  onFlashZoomToast,
}: YouTubePinchEmbedProps) {
  const [passThrough, setPassThrough] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const gestureLayerRef = useRef<HTMLDivElement | null>(null);
  const passThroughTimerRef = useRef<number | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const ytPlayingRef = useRef<boolean>(autoplay);

  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const pinchZoomRef = useRef<number>(pinchZoom);
  const panRef = useRef<{ x: number; y: number }>(pan);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const lastTapRef = useRef<{ x: number; y: number; t: number } | null>(null);

  pinchZoomRef.current = pinchZoom;
  panRef.current = pan;

  useEffect(() => {
    ytPlayingRef.current = autoplay;
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      if (!event.origin.includes('youtube.com')) return;
      try {
        const data = JSON.parse(event.data) as {
          event?: string;
          info?: { playerState?: number } | number;
        };
        if (data.event === 'onStateChange' && typeof data.info === 'number') {
          ytPlayingRef.current = data.info === 1 || data.info === 3;
        } else if (
          data.event === 'infoDelivery' &&
          data.info &&
          typeof data.info === 'object' &&
          typeof data.info.playerState === 'number'
        ) {
          ytPlayingRef.current = data.info.playerState === 1 || data.info.playerState === 3;
        }
      } catch {
        // Ignore non-JSON messages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [youtubeId, autoplay]);

  const sendYouTubeCommand = (func: 'playVideo' | 'pauseVideo') => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args: [] }),
        '*'
      );
    } catch {
      // Ignore postMessage errors
    }
  };

  // Native NON-PASSIVE 2-finger Pinch-to-Zoom + Double-Tap to Zoom + 1-Finger Drag-to-Pan
  useEffect(() => {
    const layer = gestureLayerRef.current;
    if (!layer) return;

    let tapStart: { x: number; y: number; t: number } | null = null;
    let didDrag = false;

    const applyScaleWithClampedPan = (nextScale: number) => {
      const clampedScale = Math.max(1, Math.min(3, Number(nextScale.toFixed(2))));
      onPinchZoomChange(clampedScale);
      if (clampedScale <= 1.01) {
        onPanChange({ x: 0, y: 0 });
      } else {
        const rect = stageRef.current?.getBoundingClientRect();
        const w = rect?.width ?? window.innerWidth;
        const h = rect?.height ?? window.innerHeight;
        onPanChange(clampPanOffset(panRef.current.x, panRef.current.y, clampedScale, w, h));
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        if (singleTapTimerRef.current) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        tapStart = null;
        dragStartRef.current = null;
        setIsInteracting(true);
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.max(1, Math.hypot(dx, dy));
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
      if (e.touches.length === 2 && pinchStartDistRef.current) {
        e.preventDefault();
        tapStart = null;
        dragStartRef.current = null;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / pinchStartDistRef.current;
        const clamped = Math.max(
          1,
          Math.min(3, Number((pinchStartScaleRef.current * ratio).toFixed(2)))
        );
        applyScaleWithClampedPan(clamped);

        const fillScale = computePinchFillScale();
        if (clamped <= 1.04) {
          onFlashZoomToast('Original');
        } else if (Math.abs(clamped - fillScale) <= 0.09) {
          onFlashZoomToast('Zoomed to fill');
        } else {
          onFlashZoomToast(`${clamped.toFixed(1)}x`);
        }
      } else if (e.touches.length === 1 && dragStartRef.current && pinchZoomRef.current > 1.02) {
        const t = e.touches[0];
        const dx = t.clientX - dragStartRef.current.x;
        const dy = t.clientY - dragStartRef.current.y;
        if (Math.hypot(dx, dy) > 5) {
          e.preventDefault();
          didDrag = true;
          tapStart = null;
          setIsInteracting(true);
          const rect = stageRef.current?.getBoundingClientRect();
          const w = rect?.width ?? window.innerWidth;
          const h = rect?.height ?? window.innerHeight;
          onPanChange(
            clampPanOffset(
              dragStartRef.current.panX + dx,
              dragStartRef.current.panY + dy,
              pinchZoomRef.current,
              w,
              h
            )
          );
        }
      } else if (e.touches.length === 1 && tapStart) {
        const moved = Math.hypot(
          e.touches[0].clientX - tapStart.x,
          e.touches[0].clientY - tapStart.y
        );
        if (moved > 12) {
          tapStart = null;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (pinchStartDistRef.current && e.touches.length < 2) {
        pinchStartDistRef.current = null;
        setIsInteracting(false);
        const current = pinchZoomRef.current;
        const fillScale = computePinchFillScale();
        if (current < 1.08) {
          applyScaleWithClampedPan(1);
          onFlashZoomToast('Original');
        } else if (Math.abs(current - fillScale) <= 0.1) {
          applyScaleWithClampedPan(fillScale);
          onFlashZoomToast('Zoomed to fill');
        }
        return;
      }

      if (e.touches.length === 0) {
        dragStartRef.current = null;
        setIsInteracting(false);

        if (tapStart && !didDrag) {
          const now = Date.now();
          const elapsed = now - tapStart.t;
          const prev = lastTapRef.current;

          if (elapsed < 280) {
            // Double-Tap to Zoom (cancels pending single-tap so video does NOT pause!)
            if (
              prev &&
              now - prev.t < 310 &&
              Math.hypot(tapStart.x - prev.x, tapStart.y - prev.y) < 48
            ) {
              if (singleTapTimerRef.current) {
                window.clearTimeout(singleTapTimerRef.current);
                singleTapTimerRef.current = null;
              }
              lastTapRef.current = null;
              if (pinchZoomRef.current > 1.05) {
                applyScaleWithClampedPan(1);
                onFlashZoomToast('Original');
              } else {
                const targetScale = computePinchFillScale();
                applyScaleWithClampedPan(targetScale);
                onFlashZoomToast('Zoomed to fill');
              }
            } else {
              lastTapRef.current = { x: tapStart.x, y: tapStart.y, t: now };
              if (singleTapTimerRef.current) {
                window.clearTimeout(singleTapTimerRef.current);
              }
              singleTapTimerRef.current = window.setTimeout(() => {
                singleTapTimerRef.current = null;
                if (ytPlayingRef.current) {
                  sendYouTubeCommand('pauseVideo');
                  ytPlayingRef.current = false;
                } else {
                  sendYouTubeCommand('playVideo');
                  ytPlayingRef.current = true;
                }
                setPassThrough(true);
                if (passThroughTimerRef.current) {
                  window.clearTimeout(passThroughTimerRef.current);
                }
                passThroughTimerRef.current = window.setTimeout(() => {
                  setPassThrough(false);
                }, 3800);
              }, 260);
            }
          }
        }
        tapStart = null;
      }
    };

    layer.addEventListener('touchstart', onTouchStart, { passive: true });
    layer.addEventListener('touchmove', onTouchMove, { passive: false });
    layer.addEventListener('touchend', onTouchEnd, { passive: true });
    layer.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      layer.removeEventListener('touchstart', onTouchStart);
      layer.removeEventListener('touchmove', onTouchMove);
      layer.removeEventListener('touchend', onTouchEnd);
      layer.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [onPinchZoomChange, onPanChange, onFlashZoomToast]);

  useEffect(() => {
    return () => {
      if (passThroughTimerRef.current) window.clearTimeout(passThroughTimerRef.current);
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
    };
  }, []);

  const originParam =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';

  const embedUrl = `https://www.youtube.com/embed/${youtubeId}?autoplay=${autoplay ? 1 : 0}${
    muted ? '&mute=1' : ''
  }&controls=1&fs=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1${originParam}`;

  const transformStyle =
    pinchZoom > 1 || pan.x !== 0 || pan.y !== 0
      ? { transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${pinchZoom})` }
      : undefined;

  return (
    <div ref={stageRef} className="relative w-full h-full bg-black overflow-hidden">
      <div
        className={`w-full h-full will-change-transform ${
          isInteracting ? '' : 'transition-transform duration-150 ease-out'
        }`}
        style={transformStyle}
      >
        <iframe
          ref={iframeRef}
          key={youtubeId}
          src={embedUrl}
          title={title}
          onLoad={() => {
            try {
              iframeRef.current?.contentWindow?.postMessage(
                JSON.stringify({ event: 'listening' }),
                '*'
              );
            } catch {
              // Ignore
            }
          }}
          className="w-full h-full border-0 block"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
          allowFullScreen
        />
      </div>

      {/* Invisible Pinch-to-Zoom, Double-Tap Zoom & Drag-to-Pan zone — keeps YouTube's bottom 56px bar & 4-corner Fullscreen button 100% untouched! */}
      <div
        ref={gestureLayerRef}
        aria-hidden="true"
        onDoubleClick={() => {
          if (pinchZoomRef.current > 1.05) {
            onPinchZoomChange(1);
            onPanChange({ x: 0, y: 0 });
            onFlashZoomToast('Original');
          } else {
            const targetScale = computePinchFillScale();
            onPinchZoomChange(targetScale);
            onFlashZoomToast('Zoomed to fill');
          }
        }}
        className={`absolute left-0 right-0 top-12 bottom-14 z-10 ${
          passThrough ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      />

      {/* YouTube-style top-center Zoom status pill ("Zoomed to fill" / "Original" / "1.8x") */}
      {zoomToast && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-lg bg-black/75 text-white text-xs sm:text-sm font-semibold tracking-tight shadow-lg">
          {zoomToast}
        </div>
      )}
    </div>
  );
}
