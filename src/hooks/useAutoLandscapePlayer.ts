import { useCallback, useEffect, useRef, useState } from 'react';

interface UseAutoLandscapePlayerOptions {
  enabled: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

function getViewportSize() {
  if (typeof window === 'undefined') return { w: 1280, h: 720 };
  return {
    w: window.visualViewport?.width ?? window.innerWidth,
    h: window.visualViewport?.height ?? window.innerHeight,
  };
}

function isMobileLandscapeViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const { w, h } = getViewportSize();
  if (w <= h) return false;

  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const isCompactHeight = h <= 620 && w <= 1024;
  return isCoarsePointer ? h <= 700 : isCompactHeight;
}

/**
 * Always computes Landscape (Chauda) cover scale using (longEdge / shortEdge)
 * so a 16:9 trailer/video NEVER crops into a vertical Portrait Short-video frame,
 * and ALWAYS fills 100% Width & 100% Height in Landscape with ZERO black bars.
 */
function computeLandscapeCoverScale(): number {
  const { w, h } = getViewportSize();
  if (w <= 0 || h <= 0) return 1;
  const longEdge = Math.max(w, h);
  const shortEdge = Math.min(w, h);
  const landscapeRatio = longEdge / shortEdge;
  const targetRatio = 16 / 9;
  const rawScale =
    landscapeRatio > targetRatio
      ? landscapeRatio / targetRatio
      : targetRatio / landscapeRatio;
  return Number((Math.max(1, rawScale) * 1.02).toFixed(3));
}

export function useAutoLandscapePlayer({
  enabled,
  containerRef,
}: UseAutoLandscapePlayerOptions) {
  const [isLandscapeFullscreen, setIsLandscapeFullscreen] = useState(false);
  const [needsCssRotate90, setNeedsCssRotate90] = useState(false);
  const [coverScale, setCoverScale] = useState(1);

  // Track whether the user tapped the manual button while in portrait vs physical phone rotation
  const manualLockedRef = useRef(false);
  const sawPhysicalLandscapeRef = useRef(false);

  // Lock background body scroll while in fullscreen
  useEffect(() => {
    if (!isLandscapeFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const { w, h } = getViewportSize();
    setNeedsCssRotate90(h > w);
    setCoverScale(computeLandscapeCoverScale());
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isLandscapeFullscreen]);

  // Listen to physical phone rotation across Android, iOS & WebViews
  useEffect(() => {
    if (!enabled) {
      manualLockedRef.current = false;
      sawPhysicalLandscapeRef.current = false;
      setIsLandscapeFullscreen(false);
      setNeedsCssRotate90(false);
      return;
    }

    const syncOrientation = () => {
      const { w, h } = getViewportSize();
      const physicallyLandscape = w > h;

      if (isMobileLandscapeViewport()) {
        sawPhysicalLandscapeRef.current = true;
        manualLockedRef.current = false;
        setIsLandscapeFullscreen(true);
        setNeedsCssRotate90(false);
        setCoverScale(computeLandscapeCoverScale());
        if (containerRef.current && !document.fullscreenElement) {
          containerRef.current.requestFullscreen?.().catch(() => {});
        }
      } else if (!physicallyLandscape) {
        // Phone is upright (Portrait)
        if (manualLockedRef.current && !sawPhysicalLandscapeRef.current) {
          // User tapped Full Screen button while phone is portrait -> rotate 90deg into Chauda Landscape!
          setNeedsCssRotate90(true);
          setCoverScale(computeLandscapeCoverScale());
        } else {
          // Phone rotated back upright from landscape -> shrink back to 16:9 top player!
          manualLockedRef.current = false;
          sawPhysicalLandscapeRef.current = false;
          setIsLandscapeFullscreen(false);
          setNeedsCssRotate90(false);
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
        }
      } else {
        // Desktop wide screen in manual fullscreen
        setNeedsCssRotate90(false);
        setCoverScale(computeLandscapeCoverScale());
      }
    };

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: landscape)')
        : null;

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !isMobileLandscapeViewport() && !manualLockedRef.current) {
        setIsLandscapeFullscreen(false);
        setNeedsCssRotate90(false);
      }
      setCoverScale(computeLandscapeCoverScale());
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    screen.orientation?.addEventListener?.('change', syncOrientation);
    mql?.addEventListener?.('change', syncOrientation);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    syncOrientation();

    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      screen.orientation?.removeEventListener?.('change', syncOrientation);
      mql?.removeEventListener?.('change', syncOrientation);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [enabled, containerRef]);

  const toggleLandscapeFullscreen = useCallback(async () => {
    const next = !isLandscapeFullscreen;
    const { w, h } = getViewportSize();

    if (next) {
      manualLockedRef.current = true;
      sawPhysicalLandscapeRef.current = w > h;
      setIsLandscapeFullscreen(true);
      setNeedsCssRotate90(h > w);
      setCoverScale(computeLandscapeCoverScale());
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (containerRef.current && !document.fullscreenElement) {
          await containerRef.current.requestFullscreen?.().catch(() => {});
        }
        await orientation?.lock?.('landscape').catch(() => {});
        // Re-check if native lock actually rotated the viewport to landscape
        const after = getViewportSize();
        setNeedsCssRotate90(after.h > after.w);
        setCoverScale(computeLandscapeCoverScale());
      } catch {
        // CSS 90deg landscape rotation fallback stays active cleanly
      }
    } else {
      manualLockedRef.current = false;
      sawPhysicalLandscapeRef.current = false;
      setIsLandscapeFullscreen(false);
      setNeedsCssRotate90(false);
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        orientation?.unlock?.();
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
      } catch {
        // Ignore unlock errors
      }
    }
  }, [isLandscapeFullscreen, containerRef]);

  // Exact CSS styles for the fullscreen stage: ALWAYS Chauda (Landscape) 100% W x 100% H!
  const fullscreenStageStyle: React.CSSProperties | undefined = isLandscapeFullscreen
    ? needsCssRotate90
      ? {
          position: 'fixed',
          top: '50%',
          left: '50%',
          width: '100dvh',
          height: '100vw',
          transform: 'translate(-50%, -50%) rotate(90deg)',
          zIndex: 100,
        }
      : {
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100dvh',
          zIndex: 100,
        }
    : undefined;

  return {
    isLandscapeFullscreen,
    needsCssRotate90,
    coverScale,
    fullscreenStageStyle,
    toggleLandscapeFullscreen,
  };
}
