import { useCallback, useEffect, useRef, useState } from 'react';

interface UseAutoLandscapePlayerOptions {
  enabled: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** True when rendering a YouTube iframe */
  isYouTubeEmbed?: boolean;
}

interface VendorFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

interface VendorFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
}

interface LegacyOrientationScreen extends Screen {
  lockOrientation?: (orientation: string) => boolean;
  webkitLockOrientation?: (orientation: string) => boolean;
  mozLockOrientation?: (orientation: string) => boolean;
  msLockOrientation?: (orientation: string) => boolean;
  unlockOrientation?: () => boolean;
  webkitUnlockOrientation?: () => boolean;
  mozUnlockOrientation?: () => boolean;
  msUnlockOrientation?: () => boolean;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

/** Minimum finger movement (px) required before pinch-pull zoom activates (simple touching NEVER zooms!) */
export const PINCH_PULL_THRESHOLD_PX = 12;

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

function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as VendorFullscreenDocument;
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement ||
    null
  );
}

function clearForceLandscapeAttrs() {
  if (typeof document === 'undefined') return;
  document
    .querySelectorAll('[data-force-landscape="true"]')
    .forEach((node) => node.removeAttribute('data-force-landscape'));
}

async function tryRequestElementImmersive(el: HTMLElement | null): Promise<boolean> {
  if (!el) return false;
  const target = el as VendorFullscreenElement;
  try {
    if (target.requestFullscreen) {
      await target
        .requestFullscreen({ navigationUI: 'hide' })
        .catch(() => target.requestFullscreen());
      return true;
    }
    if (target.webkitRequestFullscreen) {
      await target.webkitRequestFullscreen({ navigationUI: 'hide' });
      return true;
    }
    if (target.mozRequestFullScreen) {
      await target.mozRequestFullScreen();
      return true;
    }
    if (target.msRequestFullscreen) {
      await target.msRequestFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

async function enterImmersiveFullscreen(el: HTMLElement | null): Promise<boolean> {
  if (!el) return false;
  const onContainer = await tryRequestElementImmersive(el);
  if (onContainer && getNativeFullscreenElement()) return true;
  return Boolean(getNativeFullscreenElement());
}

async function exitImmersiveFullscreen() {
  clearForceLandscapeAttrs();
  const doc = document as VendorFullscreenDocument;
  try {
    if (doc.fullscreenElement && doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    } else if (doc.mozFullScreenElement && doc.mozCancelFullScreen) {
      await doc.mozCancelFullScreen();
    } else if (doc.msFullscreenElement && doc.msExitFullscreen) {
      await doc.msExitFullscreen();
    }
  } catch {
    // Ignore exit errors
  }
}

/**
 * Forces Landscape orientation via ScreenOrientation API even when Phone Auto-Rotate is OFF!
 */
async function lockLandscapeOrientation(): Promise<boolean> {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    if (orientation?.lock) {
      for (const mode of ['landscape', 'landscape-primary', 'landscape-secondary']) {
        try {
          await orientation.lock(mode);
          return true;
        } catch {
          // Try next mode
        }
      }
    }
    const legacy = screen as LegacyOrientationScreen;
    const legacyFn =
      legacy.lockOrientation ||
      legacy.webkitLockOrientation ||
      legacy.mozLockOrientation ||
      legacy.msLockOrientation;
    if (legacyFn) {
      return Boolean(legacyFn.call(legacy, 'landscape'));
    }
  } catch {
    // Orientation lock unsupported
  }
  return false;
}

/**
 * Explicitly returns to Portrait via ScreenOrientation API when exiting Full Screen,
 * then unlocks orientation cleanly so the phone doesn't stay stuck sideways!
 */
function returnToPortraitAndUnlock() {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
      unlock?: () => void;
    };
    if (orientation?.lock) {
      orientation
        .lock('portrait-primary')
        .catch(() => orientation.lock?.('portrait'))
        .catch(() => {})
        .finally(() => {
          window.setTimeout(() => {
            try {
              orientation.unlock?.();
            } catch {
              // Ignore unlock errors
            }
          }, 260);
        });
      return;
    }
    orientation?.unlock?.();
    const legacy = screen as LegacyOrientationScreen;
    (
      legacy.lockOrientation ||
      legacy.webkitLockOrientation ||
      legacy.mozLockOrientation ||
      legacy.msLockOrientation
    )?.call(legacy, 'portrait');
    window.setTimeout(() => {
      try {
        (
          legacy.unlockOrientation ||
          legacy.webkitUnlockOrientation ||
          legacy.mozUnlockOrientation ||
          legacy.msUnlockOrientation
        )?.call(legacy);
      } catch {
        // Ignore
      }
    }, 260);
  } catch {
    // Ignore
  }
}

export function computePinchFillScale(): number {
  const { w, h } = getViewportSize();
  const longSide = Math.max(w, h);
  const shortSide = Math.max(1, Math.min(w, h));
  const screenRatio = longSide / shortSide;
  const videoRatio = 16 / 9;
  const raw = screenRatio > videoRatio ? screenRatio / videoRatio : videoRatio / screenRatio;
  // Ensure CinemaScope (2.39:1) & 16:9 videos visibly fill edge-to-edge on tall 20:9 mobile screens
  return Number(Math.max(1.36, Math.min(1.85, raw * 1.08)).toFixed(2));
}

export function clampPanOffset(
  x: number,
  y: number,
  scale: number,
  width: number,
  height: number
): { x: number; y: number } {
  if (scale <= 1.01) return { x: 0, y: 0 };
  const maxX = Math.max(0, ((scale - 1) * width) / 2);
  const maxY = Math.max(0, ((scale - 1) * height) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

/**
 * 1. ROTATE BUTTON + AUTO-ROTATE: Forces Landscape even when Phone Auto-Rotate is OFF (ScreenOrientation API + 90deg fallback),
 *    and returns cleanly to Portrait on exit.
 * 2. PULL-ONLY 2-FINGER PINCH ZOOM: Video zooms ONLY when pulling 2 fingers apart/together (>12px pull threshold).
 *    Touching or tapping NEVER zooms and NEVER pauses/stops the video!
 */
export function useAutoLandscapePlayer({
  enabled,
  containerRef,
  isYouTubeEmbed = false,
}: UseAutoLandscapePlayerOptions) {
  const [isLandscapeFullscreen, setIsLandscapeFullscreen] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [iframeOwnsFullscreen, setIframeOwnsFullscreen] = useState(false);
  const [needsCssRotate90, setNeedsCssRotate90] = useState(false);

  // Pull-only 2-finger pinch zoom state (default 1.0x centered; ZERO zoom on tap/touch!)
  const [pinchZoom, setPinchZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoomToast, setZoomToast] = useState<string | null>(null);

  const manualLockedRef = useRef(false);
  const sawPhysicalLandscapeRef = useRef(false);
  const rotatedFallbackStageRef = useRef(false);
  const exitingPortraitIframeRef = useRef(false);
  const historyPushedRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const rotateCheckTimersRef = useRef<number[]>([]);

  const pinchStartDistRef = useRef<number | null>(null);
  const pinchActiveDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const pinchZoomRef = useRef<number>(1);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  pinchZoomRef.current = pinchZoom;
  panRef.current = pan;

  const flashZoomToast = useCallback((label: string) => {
    setZoomToast(label);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setZoomToast(null);
    }, 1200);
  }, []);

  const clearRotateTimers = useCallback(() => {
    for (const id of rotateCheckTimersRef.current) {
      window.clearTimeout(id);
    }
    rotateCheckTimersRef.current = [];
  }, []);

  const resetPinchZoom = useCallback(() => {
    setPinchZoom(1);
    setPan({ x: 0, y: 0 });
    setZoomToast(null);
  }, []);

  const updateZoomAndClampPan = useCallback(
    (nextScale: number, el?: HTMLElement | null) => {
      const clampedScale = Math.max(1, Math.min(3, Number(nextScale.toFixed(2))));
      setPinchZoom(clampedScale);
      if (clampedScale <= 1.01) {
        setPan({ x: 0, y: 0 });
      } else {
        const box = (el ?? containerRef.current)?.getBoundingClientRect();
        const w = box?.width ?? window.innerWidth;
        const h = box?.height ?? window.innerHeight;
        setPan((prev) => clampPanOffset(prev.x, prev.y, clampedScale, w, h));
      }
    },
    [containerRef]
  );

  /**
   * 3-Layer Landscape Auto-Rotate (works even when Phone Auto-Rotate is OFF!):
   * Layer 1: ScreenOrientation API lock('landscape' / 'landscape-primary') immediately + 80ms retry
   * Layer 2: CSS 90deg landscape rotation via [data-force-landscape="true"] on the fullscreen element
   * Layer 3: If Android WebView's iframe Top Layer ignores CSS rotation, cleanly switches to our 90deg Landscape Stage
   */
  const enforceLandscapeNow = useCallback(
    (targetFsElement?: Element | null) => {
      clearRotateTimers();
      void lockLandscapeOrientation();

      const t1 = window.setTimeout(() => {
        void lockLandscapeOrientation();
      }, 80);

      const t2 = window.setTimeout(() => {
        const { w, h } = getViewportSize();
        const stillPortrait = h > w;
        const fsEl = targetFsElement ?? getNativeFullscreenElement();

        if (!stillPortrait) {
          clearForceLandscapeAttrs();
          rotatedFallbackStageRef.current = false;
          setNeedsCssRotate90(false);
          return;
        }

        if (fsEl instanceof HTMLElement) {
          fsEl.setAttribute('data-force-landscape', 'true');
        }

        if (fsEl && fsEl.tagName === 'IFRAME') {
          const t3 = window.setTimeout(() => {
            const currentFs = getNativeFullscreenElement();
            if (!currentFs || currentFs.tagName !== 'IFRAME') return;
            const curViewport = getViewportSize();
            if (curViewport.w > curViewport.h) {
              clearForceLandscapeAttrs();
              setNeedsCssRotate90(false);
              return;
            }
            const htmlFs = currentFs as HTMLElement;
            const hasLandscapeBox = htmlFs.offsetWidth > htmlFs.offsetHeight + 20;
            if (!hasLandscapeBox) {
              exitingPortraitIframeRef.current = true;
              rotatedFallbackStageRef.current = true;
              setIframeOwnsFullscreen(false);
              setIsLandscapeFullscreen(true);
              setNeedsCssRotate90(true);
              void exitImmersiveFullscreen().finally(() => {
                window.setTimeout(() => {
                  exitingPortraitIframeRef.current = false;
                }, 150);
              });
            }
          }, 110);
          rotateCheckTimersRef.current.push(t3);
        } else {
          setNeedsCssRotate90(true);
        }
      }, 180);

      rotateCheckTimersRef.current.push(t1, t2);
    },
    [clearRotateTimers]
  );

  // Manage global immersive chrome hiding, black status bar theme-color, Back gesture exit & Wake Lock
  useEffect(() => {
    const active = isLandscapeFullscreen || isNativeFullscreen;
    if (!active) {
      document.documentElement.removeAttribute('data-video-fullscreen');
      clearForceLandscapeAttrs();
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      return;
    }

    document.documentElement.setAttribute('data-video-fullscreen', 'true');
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prevThemeColor = themeMeta?.getAttribute('content') ?? '#FDE8EC';
    themeMeta?.setAttribute('content', '#000000');

    const navWithWakeLock = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    navWithWakeLock.wakeLock
      ?.request('screen')
      .then((sentinel) => {
        wakeLockRef.current = sentinel;
      })
      .catch(() => {});

    try {
      if (!historyPushedRef.current) {
        window.history.pushState({ darshanLandscapeFs: true }, '');
        historyPushedRef.current = true;
      }
    } catch {
      // Ignore restricted history
    }

    const handlePopState = () => {
      historyPushedRef.current = false;
      rotatedFallbackStageRef.current = false;
      manualLockedRef.current = false;
      sawPhysicalLandscapeRef.current = false;
      setIsLandscapeFullscreen(false);
      setIframeOwnsFullscreen(false);
      setNeedsCssRotate90(false);
      setPinchZoom(1);
      setPan({ x: 0, y: 0 });
      returnToPortraitAndUnlock();
      void exitImmersiveFullscreen();
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      document.documentElement.removeAttribute('data-video-fullscreen');
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      themeMeta?.setAttribute('content', prevThemeColor);
      clearForceLandscapeAttrs();
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        try {
          if (window.history.state?.darshanLandscapeFs) {
            window.history.back();
          }
        } catch {
          // Ignore history pop error
        }
      }
    };
  }, [isLandscapeFullscreen, isNativeFullscreen]);

  // PULL-ONLY 2-Finger Pinch:
  // - In Portrait: pulling 2 fingers apart immediately opens Landscape Full Screen (without pausing video!)
  // - In Full Screen: pulling 2 fingers apart smoothly fills the whole screen (Zoomed to fill, 1x-3x), pinching in returns to Original / exits fullscreen!
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !enabled || isYouTubeEmbed) return;

    let wasPinching = false;
    let triggeredFullscreenOnPull = false;

    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input')) return;

      if (e.touches.length >= 2) {
        e.preventDefault();
        e.stopPropagation();
        wasPinching = true;
        triggeredFullscreenOnPull = false;
        dragStartRef.current = null;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.max(1, Math.hypot(dx, dy));
        pinchActiveDistRef.current = null;
        pinchStartScaleRef.current = pinchZoomRef.current;
      } else if (e.touches.length === 1 && pinchZoomRef.current > 1.02) {
        const touch = e.touches[0];
        dragStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
        };
      } else {
        dragStartRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && pinchStartDistRef.current) {
        e.preventDefault();
        e.stopPropagation();
        wasPinching = true;
        dragStartRef.current = null;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const delta = dist - pinchStartDistRef.current;

        // Require actual finger pulling (>12px) — touching alone does NOTHING!
        if (!pinchActiveDistRef.current) {
          if (Math.abs(delta) < PINCH_PULL_THRESHOLD_PX) {
            return;
          }
          pinchActiveDistRef.current = dist;
          pinchStartScaleRef.current = pinchZoomRef.current;
        }

        // If still in Portrait and user pulls 2 fingers apart (>24px), open Landscape Full Screen automatically!
        if (!isLandscapeFullscreen && delta > 24 && !triggeredFullscreenOnPull) {
          triggeredFullscreenOnPull = true;
          void enterLandscapeFullscreenRef.current();
          flashZoomToast('Full Screen');
          return;
        }

        // Responsive pinch ratio so an easy finger spread smoothly fills the entire screen
        const rawRatio = dist / pinchActiveDistRef.current;
        const boostedRatio = 1 + (rawRatio - 1) * 1.45;
        const clamped = Math.max(
          1,
          Math.min(3, Number((pinchStartScaleRef.current * boostedRatio).toFixed(2)))
        );

        updateZoomAndClampPan(clamped, el);

        const fillScale = computePinchFillScale();
        if (clamped <= 1.05) {
          flashZoomToast('Original');
        } else if (clamped >= fillScale - 0.14 && clamped <= fillScale + 0.14) {
          flashZoomToast('Zoomed to fill');
        } else {
          flashZoomToast(`${clamped.toFixed(1)}x`);
        }
      } else if (e.touches.length === 1 && dragStartRef.current && pinchZoomRef.current > 1.02) {
        const touch = e.touches[0];
        const dx = touch.clientX - dragStartRef.current.x;
        const dy = touch.clientY - dragStartRef.current.y;
        if (Math.hypot(dx, dy) > 8) {
          e.preventDefault();
          e.stopPropagation();
          const rect = el.getBoundingClientRect();
          const clampedPan = clampPanOffset(
            dragStartRef.current.panX + dx,
            dragStartRef.current.panY + dy,
            pinchZoomRef.current,
            rect.width,
            rect.height
          );
          setPan(clampedPan);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (wasPinching) {
        e.preventDefault();
        e.stopPropagation();
        if (pinchStartDistRef.current && e.touches.length < 2) {
          const didPull = Boolean(pinchActiveDistRef.current);
          const startScale = pinchStartScaleRef.current;
          pinchStartDistRef.current = null;
          pinchActiveDistRef.current = null;
          if (didPull && !triggeredFullscreenOnPull) {
            const current = pinchZoomRef.current;
            const fillScale = computePinchFillScale();
            if (current < 1.08) {
              updateZoomAndClampPan(1, el);
              flashZoomToast('Original');
            } else if (startScale <= 1.05 && current >= 1.12 && current < fillScale + 0.15) {
              // Pulling outward from Original smoothly snaps to edge-to-edge Full Fill!
              updateZoomAndClampPan(fillScale, el);
              flashZoomToast('Zoomed to fill');
            }
          }
        }
        if (e.touches.length === 0) {
          wasPinching = false;
          triggeredFullscreenOnPull = false;
          dragStartRef.current = null;
        }
        return;
      }

      if (e.touches.length === 0) {
        dragStartRef.current = null;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [containerRef, enabled, isYouTubeEmbed, isLandscapeFullscreen, flashZoomToast, updateZoomAndClampPan]);

  // Listen to native fullscreen changes & phone rotation
  useEffect(() => {
    if (!enabled) {
      clearRotateTimers();
      clearForceLandscapeAttrs();
      rotatedFallbackStageRef.current = false;
      manualLockedRef.current = false;
      sawPhysicalLandscapeRef.current = false;
      setIsLandscapeFullscreen(false);
      setIsNativeFullscreen(false);
      setIframeOwnsFullscreen(false);
      setNeedsCssRotate90(false);
      setPinchZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }

    const syncOrientation = () => {
      const { w, h } = getViewportSize();
      const physicallyLandscape = w > h;
      const fsEl = getNativeFullscreenElement();
      const inNative = Boolean(fsEl);
      const isIframeFs = Boolean(fsEl && fsEl.tagName === 'IFRAME');

      setIsNativeFullscreen(inNative);
      setIframeOwnsFullscreen(isIframeFs);

      if (isIframeFs) {
        setIsLandscapeFullscreen(true);
        if (physicallyLandscape) {
          clearForceLandscapeAttrs();
          setNeedsCssRotate90(false);
        } else {
          enforceLandscapeNow(fsEl);
        }
        return;
      }

      if (isMobileLandscapeViewport()) {
        sawPhysicalLandscapeRef.current = true;
        manualLockedRef.current = false;
        rotatedFallbackStageRef.current = false;
        clearForceLandscapeAttrs();
        setIsLandscapeFullscreen(true);
        setNeedsCssRotate90(false);
        if (!inNative && !isYouTubeEmbed) {
          void enterImmersiveFullscreen(containerRef.current).then((ok) => {
            if (ok) {
              setIsNativeFullscreen(true);
              void lockLandscapeOrientation();
            }
          });
        }
      } else if (!physicallyLandscape) {
        if (
          rotatedFallbackStageRef.current ||
          (manualLockedRef.current && !sawPhysicalLandscapeRef.current) ||
          inNative
        ) {
          if (fsEl instanceof HTMLElement) {
            fsEl.setAttribute('data-force-landscape', 'true');
          }
          setNeedsCssRotate90(true);
        } else {
          manualLockedRef.current = false;
          sawPhysicalLandscapeRef.current = false;
          setIsLandscapeFullscreen(false);
          setNeedsCssRotate90(false);
          setPinchZoom(1);
          setPan({ x: 0, y: 0 });
          if (inNative) {
            returnToPortraitAndUnlock();
            void exitImmersiveFullscreen();
          }
        }
      } else {
        clearForceLandscapeAttrs();
        setNeedsCssRotate90(false);
      }
    };

    const handleFullscreenChange = () => {
      const fsEl = getNativeFullscreenElement();
      const inNative = Boolean(fsEl);
      const isIframeFs = Boolean(fsEl && fsEl.tagName === 'IFRAME');

      if (!inNative && exitingPortraitIframeRef.current) {
        setIsNativeFullscreen(false);
        setIframeOwnsFullscreen(false);
        return;
      }

      if (inNative && isIframeFs && rotatedFallbackStageRef.current) {
        rotatedFallbackStageRef.current = false;
        setIsLandscapeFullscreen(false);
        setIframeOwnsFullscreen(false);
        setNeedsCssRotate90(false);
        setPinchZoom(1);
        setPan({ x: 0, y: 0 });
        returnToPortraitAndUnlock();
        void exitImmersiveFullscreen();
        return;
      }

      setIsNativeFullscreen(inNative);
      setIframeOwnsFullscreen(isIframeFs);

      if (inNative) {
        setIsLandscapeFullscreen(true);
        enforceLandscapeNow(fsEl);
      } else {
        clearRotateTimers();
        clearForceLandscapeAttrs();
        returnToPortraitAndUnlock();
        if (!isMobileLandscapeViewport() && !rotatedFallbackStageRef.current) {
          manualLockedRef.current = false;
          sawPhysicalLandscapeRef.current = false;
          setIsLandscapeFullscreen(false);
          setNeedsCssRotate90(false);
          setPinchZoom(1);
          setPan({ x: 0, y: 0 });
        } else if (!rotatedFallbackStageRef.current) {
          const { w, h } = getViewportSize();
          setNeedsCssRotate90(h > w);
        }
      }
    };

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: landscape)')
        : null;

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    screen.orientation?.addEventListener?.('change', syncOrientation);
    mql?.addEventListener?.('change', syncOrientation);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    syncOrientation();

    return () => {
      clearRotateTimers();
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      screen.orientation?.removeEventListener?.('change', syncOrientation);
      mql?.removeEventListener?.('change', syncOrientation);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [enabled, containerRef, isYouTubeEmbed, clearRotateTimers, enforceLandscapeNow]);

  const enterLandscapeFullscreen = useCallback(async () => {
    if (isLandscapeFullscreen) return;
    const { w, h } = getViewportSize();
    manualLockedRef.current = true;
    rotatedFallbackStageRef.current = true;
    sawPhysicalLandscapeRef.current = w > h;
    setIframeOwnsFullscreen(false);
    setIsLandscapeFullscreen(true);
    setNeedsCssRotate90(h > w);

    // Apply data-force-landscape BEFORE requesting fullscreen so :fullscreen CSS rotates 90deg immediately when Auto-Rotate is OFF
    if (h > w && containerRef.current) {
      containerRef.current.setAttribute('data-force-landscape', 'true');
    }

    const entered = await enterImmersiveFullscreen(containerRef.current);
    setIsNativeFullscreen(entered || Boolean(getNativeFullscreenElement()));
    enforceLandscapeNow(getNativeFullscreenElement() ?? containerRef.current);
  }, [isLandscapeFullscreen, containerRef, enforceLandscapeNow]);

  const exitLandscapeFullscreen = useCallback(async () => {
    clearRotateTimers();
    clearForceLandscapeAttrs();
    rotatedFallbackStageRef.current = false;
    manualLockedRef.current = false;
    sawPhysicalLandscapeRef.current = false;
    setIsLandscapeFullscreen(false);
    setIsNativeFullscreen(false);
    setIframeOwnsFullscreen(false);
    setNeedsCssRotate90(false);
    setPinchZoom(1);
    setPan({ x: 0, y: 0 });
    returnToPortraitAndUnlock();
    await exitImmersiveFullscreen();
  }, [clearRotateTimers]);

  const enterLandscapeFullscreenRef = useRef(enterLandscapeFullscreen);
  enterLandscapeFullscreenRef.current = enterLandscapeFullscreen;

  /**
   * Dedicated Rotate / Full Screen Button handler:
   * Rotates video into Landscape Full Screen EVEN WHEN Phone Auto-Rotate is OFF
   * (ScreenOrientation API lock + immediate 90deg CSS landscape rotation fallback),
   * and tapping again rotates cleanly back to Portrait!
   */
  const toggleLandscapeFullscreen = useCallback(async () => {
    if (!isLandscapeFullscreen) {
      await enterLandscapeFullscreen();
    } else {
      await exitLandscapeFullscreen();
    }
  }, [isLandscapeFullscreen, enterLandscapeFullscreen, exitLandscapeFullscreen]);

  const fullscreenStageStyle: React.CSSProperties | undefined =
    isLandscapeFullscreen && !iframeOwnsFullscreen
      ? needsCssRotate90
        ? {
            position: 'fixed',
            top: '50%',
            left: '50%',
            width: '100vh',
            height: '100vw',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: 'translate(-50%, -50%) rotate(90deg)',
            zIndex: 99999,
          }
        : {
            position: 'fixed',
            inset: 0,
            width: '100vw',
            height: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
          }
      : undefined;

  return {
    isLandscapeFullscreen,
    isNativeFullscreen,
    iframeOwnsFullscreen,
    fullscreenStageStyle,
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
  };
}
