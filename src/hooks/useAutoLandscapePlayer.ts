import { useCallback, useEffect, useRef, useState } from 'react';

interface UseAutoLandscapePlayerOptions {
  enabled: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

interface VendorFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

interface VendorFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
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

async function enterNativeFullscreen(el: HTMLElement | null) {
  const target = (el ?? document.documentElement) as VendorFullscreenElement;
  try {
    if (target.requestFullscreen) {
      await target.requestFullscreen({ navigationUI: 'hide' }).catch(() => target.requestFullscreen());
    } else if (target.webkitRequestFullscreen) {
      await target.webkitRequestFullscreen();
    } else if (target.mozRequestFullScreen) {
      await target.mozRequestFullScreen();
    } else if (target.msRequestFullscreen) {
      await target.msRequestFullscreen();
    }
  } catch {
    // Fallback to full-viewport CSS layer cleanly
  }
}

async function exitNativeFullscreen() {
  const doc = document as VendorFullscreenDocument;
  try {
    if (doc.fullscreenElement && doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    } else if (doc.mozCancelFullScreen) {
      await doc.mozCancelFullScreen();
    } else if (doc.msExitFullscreen) {
      await doc.msExitFullscreen();
    }
  } catch {
    // Ignore exit errors
  }
}

/**
 * YouTube-style Landscape Fullscreen controller:
 * - NO automatic zoom or cropping (object-fit: contain / 100% uncropped video frame)
 * - Portrait phone -> 16:9 Full Width at top
 * - Phone rotated sideways -> automatically opens Full Screen Landscape
 * - Hides all app headers, bottom navigation bars, and requests native Android/WebView fullscreen
 *   so system navigation buttons & WebView banners stay hidden during Full Screen
 */
export function useAutoLandscapePlayer({
  enabled,
  containerRef,
}: UseAutoLandscapePlayerOptions) {
  const [isLandscapeFullscreen, setIsLandscapeFullscreen] = useState(false);
  const [needsCssRotate90, setNeedsCssRotate90] = useState(false);

  const manualLockedRef = useRef(false);
  const sawPhysicalLandscapeRef = useRef(false);

  // Toggle global fullscreen flag on <html> so ALL app nav/header chrome hides completely
  useEffect(() => {
    if (!isLandscapeFullscreen) {
      document.documentElement.removeAttribute('data-video-fullscreen');
      return;
    }

    document.documentElement.setAttribute('data-video-fullscreen', 'true');
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const { w, h } = getViewportSize();
    setNeedsCssRotate90(h > w);

    return () => {
      document.documentElement.removeAttribute('data-video-fullscreen');
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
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
        if (!document.fullscreenElement) {
          void enterNativeFullscreen(containerRef.current);
        }
      } else if (!physicallyLandscape) {
        if (manualLockedRef.current && !sawPhysicalLandscapeRef.current) {
          setNeedsCssRotate90(true);
        } else {
          manualLockedRef.current = false;
          sawPhysicalLandscapeRef.current = false;
          setIsLandscapeFullscreen(false);
          setNeedsCssRotate90(false);
          void exitNativeFullscreen();
        }
      } else {
        setNeedsCssRotate90(false);
      }
    };

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: landscape)')
        : null;

    const handleFullscreenChange = () => {
      const doc = document as VendorFullscreenDocument;
      const inNative = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      if (!inNative && !isMobileLandscapeViewport() && !manualLockedRef.current) {
        setIsLandscapeFullscreen(false);
        setNeedsCssRotate90(false);
      }
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    screen.orientation?.addEventListener?.('change', syncOrientation);
    mql?.addEventListener?.('change', syncOrientation);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    syncOrientation();

    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      screen.orientation?.removeEventListener?.('change', syncOrientation);
      mql?.removeEventListener?.('change', syncOrientation);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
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
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        await enterNativeFullscreen(containerRef.current);
        await orientation?.lock?.('landscape').catch(() => {});
        const after = getViewportSize();
        setNeedsCssRotate90(after.h > after.w);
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
        await exitNativeFullscreen();
      } catch {
        // Ignore unlock errors
      }
    }
  }, [isLandscapeFullscreen, containerRef]);

  const fullscreenStageStyle: React.CSSProperties | undefined = isLandscapeFullscreen
    ? needsCssRotate90
      ? {
          position: 'fixed',
          top: '50%',
          left: '50%',
          width: '100dvh',
          height: '100vw',
          transform: 'translate(-50%, -50%) rotate(90deg)',
          zIndex: 99999,
        }
      : {
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100dvh',
          zIndex: 99999,
        }
    : undefined;

  return {
    isLandscapeFullscreen,
    needsCssRotate90,
    fullscreenStageStyle,
    toggleLandscapeFullscreen,
  };
}
