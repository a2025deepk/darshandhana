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
  const w = Math.round(window.visualViewport?.width ?? window.innerWidth);
  const h = Math.round(window.visualViewport?.height ?? window.innerHeight);
  return { w: Math.max(1, w), h: Math.max(1, h) };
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
 * Strictly locks to ONE fixed direction ('landscape-primary') first so the video NEVER flips
 * upside-down (sidha-ulta) between landscape-primary and landscape-secondary!
 */
async function lockLandscapePrimaryOnce(): Promise<boolean> {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    if (orientation?.lock) {
      try {
        await orientation.lock('landscape-primary');
        return true;
      } catch {
        try {
          await orientation.lock('landscape');
          return true;
        } catch {
          return false;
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
      return Boolean(legacyFn.call(legacy, 'landscape-primary'));
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Cleanly returns to Portrait once when exiting Full Screen, then unlocks orientation.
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
 * Single-Rotation Landscape Fullscreen Hook:
 * - Rotates ONCE cleanly to fixed 'landscape-primary' (never flips upside-down / sidha-ulta!).
 * - NEVER applies CSS 90deg rotation on top of hardware rotation (zero double-rotation glitch!).
 * - Falls back to CSS 90deg rotation ONLY when hardware orientation lock is unavailable/rejected
 *   and viewport remains portrait.
 * - Pull-only 2-finger pinch zoom (>12px pull threshold; simple touching NEVER zooms or pauses!).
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
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => getViewportSize());

  const [pinchZoom, setPinchZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoomToast, setZoomToast] = useState<string | null>(null);

  const manualLockedRef = useRef(false);
  const hardwareLockedRef = useRef(false);
  const transitioningRef = useRef(false);
  const historyPushedRef = useRef(false);
  const prevEnabledRef = useRef(enabled);
  const isLandscapeFsRef = useRef(isLandscapeFullscreen);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const pinchStartDistRef = useRef<number | null>(null);
  const pinchActiveDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const pinchZoomRef = useRef<number>(1);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  pinchZoomRef.current = pinchZoom;
  panRef.current = pan;
  isLandscapeFsRef.current = isLandscapeFullscreen;

  const flashZoomToast = useCallback((label: string) => {
    setZoomToast(label);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setZoomToast(null);
    }, 1200);
  }, []);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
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

  // Keep live viewport dimensions synced
  useEffect(() => {
    const updateViewport = () => {
      const vp = getViewportSize();
      setViewport(vp);
      // If hardware finished rotating to landscape, immediately ensure CSS rotation stays OFF
      if (vp.w > vp.h) {
        setNeedsCssRotate90(false);
      }
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
    };
  }, []);

  // Manage immersive chrome hiding, black status bar theme-color, Back gesture exit & Wake Lock
  useEffect(() => {
    const active = isLandscapeFullscreen || isNativeFullscreen;
    if (!active) {
      document.documentElement.removeAttribute('data-video-fullscreen');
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
      manualLockedRef.current = false;
      hardwareLockedRef.current = false;
      transitioningRef.current = false;
      isLandscapeFsRef.current = false;
      setIsLandscapeFullscreen(false);
      setIsNativeFullscreen(false);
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

  /**
   * Enter Landscape Fullscreen cleanly ONCE:
   * 1. Enter native fullscreen on container.
   * 2. Attempt hardware lock to 'landscape-primary' FIRST.
   * 3. ONLY if hardware lock is NOT supported / failed AND screen is still Portrait,
   *    apply CSS 90deg rotation once (so hardware + CSS NEVER overlap or double-rotate!).
   */
  const enterLandscapeFullscreen = useCallback(async () => {
    if (isLandscapeFsRef.current || transitioningRef.current) return;
    transitioningRef.current = true;
    clearSettleTimer();

    const initialVp = getViewportSize();
    setViewport(initialVp);

    manualLockedRef.current = true;
    isLandscapeFsRef.current = true;
    setIframeOwnsFullscreen(false);
    setIsLandscapeFullscreen(true);
    // Start with CSS rotation OFF so hardware rotation never collides with CSS rotation!
    setNeedsCssRotate90(false);

    const enteredNative = await enterImmersiveFullscreen(containerRef.current);
    setIsNativeFullscreen(enteredNative || Boolean(getNativeFullscreenElement()));

    const alreadyLandscape = getViewportSize().w > getViewportSize().h;
    if (alreadyLandscape) {
      hardwareLockedRef.current = true;
      setNeedsCssRotate90(false);
      transitioningRef.current = false;
      return;
    }

    const hwLocked = await lockLandscapePrimaryOnce();
    hardwareLockedRef.current = hwLocked;

    if (hwLocked) {
      // Hardware rotated cleanly ONCE to landscape-primary — keep CSS rotation OFF!
      settleTimerRef.current = window.setTimeout(() => {
        const vpNow = getViewportSize();
        setViewport(vpNow);
        // Only if browser falsely resolved lock() without actually rotating after 350ms
        if (isLandscapeFsRef.current && vpNow.h > vpNow.w) {
          hardwareLockedRef.current = false;
          setNeedsCssRotate90(true);
        } else {
          setNeedsCssRotate90(false);
        }
        transitioningRef.current = false;
      }, 360);
    } else {
      // Hardware orientation lock unsupported (e.g. iOS / Auto-Rotate OFF WebView):
      // Apply single clean CSS 90deg rotation once!
      const vpNow = getViewportSize();
      setViewport(vpNow);
      setNeedsCssRotate90(vpNow.h > vpNow.w);
      transitioningRef.current = false;
    }
  }, [containerRef, clearSettleTimer]);

  const exitLandscapeFullscreen = useCallback(async () => {
    clearSettleTimer();
    transitioningRef.current = true;
    manualLockedRef.current = false;
    hardwareLockedRef.current = false;
    isLandscapeFsRef.current = false;
    setIsLandscapeFullscreen(false);
    setIsNativeFullscreen(false);
    setIframeOwnsFullscreen(false);
    setNeedsCssRotate90(false);
    setPinchZoom(1);
    setPan({ x: 0, y: 0 });
    returnToPortraitAndUnlock();
    await exitImmersiveFullscreen();
    window.setTimeout(() => {
      transitioningRef.current = false;
    }, 220);
  }, [clearSettleTimer]);

  const enterLandscapeFullscreenRef = useRef(enterLandscapeFullscreen);
  const exitLandscapeFullscreenRef = useRef(exitLandscapeFullscreen);
  enterLandscapeFullscreenRef.current = enterLandscapeFullscreen;
  exitLandscapeFullscreenRef.current = exitLandscapeFullscreen;

  const toggleLandscapeFullscreen = useCallback(async () => {
    if (transitioningRef.current) return;
    if (!isLandscapeFsRef.current) {
      await enterLandscapeFullscreen();
    } else {
      await exitLandscapeFullscreen();
    }
  }, [enterLandscapeFullscreen, exitLandscapeFullscreen]);

  // PULL-ONLY 2-Finger Pinch for non-YouTube players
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

        if (!pinchActiveDistRef.current) {
          if (Math.abs(delta) < PINCH_PULL_THRESHOLD_PX) {
            return;
          }
          pinchActiveDistRef.current = dist;
          pinchStartScaleRef.current = pinchZoomRef.current;
        }

        if (!isLandscapeFsRef.current && delta > 24 && !triggeredFullscreenOnPull) {
          triggeredFullscreenOnPull = true;
          void enterLandscapeFullscreenRef.current();
          flashZoomToast('Full Screen');
          return;
        }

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
  }, [containerRef, enabled, isYouTubeEmbed, flashZoomToast, updateZoomAndClampPan]);

  // Listen to native fullscreen changes & OS screen orientation changes (never double-rotates!)
  useEffect(() => {
    const wasEnabled = prevEnabledRef.current;
    prevEnabledRef.current = enabled;

    if (!enabled) {
      if (wasEnabled) {
        clearSettleTimer();
        manualLockedRef.current = false;
        hardwareLockedRef.current = false;
        transitioningRef.current = false;
        isLandscapeFsRef.current = false;
        setIsLandscapeFullscreen(false);
        setIsNativeFullscreen(false);
        setIframeOwnsFullscreen(false);
        setNeedsCssRotate90(false);
        setPinchZoom(1);
        setPan({ x: 0, y: 0 });
      }
      return;
    }

    const syncOrientation = () => {
      if (transitioningRef.current) return;
      const vp = getViewportSize();
      setViewport(vp);
      const physicallyLandscape = vp.w > vp.h;
      const fsEl = getNativeFullscreenElement();
      const inNative = Boolean(fsEl);
      const isIframeFs = Boolean(fsEl && fsEl.tagName === 'IFRAME');

      setIsNativeFullscreen(inNative);
      setIframeOwnsFullscreen(isIframeFs);

      if (isIframeFs) {
        setIsLandscapeFullscreen(true);
        setNeedsCssRotate90(false);
        return;
      }

      if (physicallyLandscape) {
        // Screen is physically landscape -> NEVER apply CSS 90deg rotation on top!
        setNeedsCssRotate90(false);
        if (isMobileLandscapeViewport() && !isLandscapeFsRef.current) {
          isLandscapeFsRef.current = true;
          setIsLandscapeFullscreen(true);
        }
      } else {
        // Screen is physically portrait
        if (isLandscapeFsRef.current && manualLockedRef.current) {
          // If hardware lock wasn't used, keep single CSS 90deg rotation steady
          if (!hardwareLockedRef.current) {
            setNeedsCssRotate90(true);
          }
        } else if (!manualLockedRef.current && isLandscapeFsRef.current) {
          // User physically turned phone back to portrait after OS auto-rotate entered fullscreen
          isLandscapeFsRef.current = false;
          setIsLandscapeFullscreen(false);
          setNeedsCssRotate90(false);
          setPinchZoom(1);
          setPan({ x: 0, y: 0 });
          if (inNative) {
            void exitImmersiveFullscreen();
          }
        }
      }
    };

    const handleFullscreenChange = () => {
      if (transitioningRef.current) return;
      const fsEl = getNativeFullscreenElement();
      const inNative = Boolean(fsEl);
      const isIframeFs = Boolean(fsEl && fsEl.tagName === 'IFRAME');

      setIsNativeFullscreen(inNative);
      setIframeOwnsFullscreen(isIframeFs);

      if (!inNative) {
        // User pressed ESC / system Back to exit native fullscreen
        if (hardwareLockedRef.current || !manualLockedRef.current) {
          clearSettleTimer();
          manualLockedRef.current = false;
          hardwareLockedRef.current = false;
          isLandscapeFsRef.current = false;
          setIsLandscapeFullscreen(false);
          setNeedsCssRotate90(false);
          setPinchZoom(1);
          setPan({ x: 0, y: 0 });
          returnToPortraitAndUnlock();
        }
      }
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    screen.orientation?.addEventListener?.('change', syncOrientation);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      clearSettleTimer();
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      screen.orientation?.removeEventListener?.('change', syncOrientation);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [enabled, clearSettleTimer]);

  const isCssRotated90 = isLandscapeFullscreen && !iframeOwnsFullscreen && needsCssRotate90;

  const fullscreenStageStyle: React.CSSProperties | undefined =
    isLandscapeFullscreen && !iframeOwnsFullscreen
      ? {
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#000000',
          zIndex: 99999,
          overflow: 'hidden',
        }
      : undefined;

  const rotatedInnerStyle: React.CSSProperties | undefined = isCssRotated90
    ? {
        width: `${viewport.h}px`,
        height: `${viewport.w}px`,
        transform: 'rotate(90deg)',
        transformOrigin: 'center center',
        flexShrink: 0,
      }
    : undefined;

  return {
    isLandscapeFullscreen,
    isNativeFullscreen,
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
  };
}
