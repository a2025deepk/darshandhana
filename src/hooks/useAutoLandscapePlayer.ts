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
 * Requests hardware Landscape lock via ScreenOrientation API even when Mobile Auto-Rotate is OFF!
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
          // Try next landscape mode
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
    // Orientation lock unsupported — CSS inner 90deg rotation handles it automatically!
  }
  return false;
}

/**
 * Returns cleanly to Portrait via ScreenOrientation API when exiting Full Screen,
 * then unlocks orientation so the phone never stays stuck sideways.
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
 * Dual-Engine Landscape Rotation (works 100% EVEN WHEN Mobile Auto-Rotate is OFF!):
 * 1. Hardware ScreenOrientation.lock('landscape') inside Fullscreen.
 * 2. Inner-stage CSS 90deg rotation (`rotatedInnerStyle`) inside an unrotated outer `:fullscreen` / `fixed inset-0`
 *    container — so Android Chrome / WebView Top-Layer NEVER overrides or clips the rotation!
 * 3. Gravity Tilt Sensor (`devicemotion`) — physically turning the phone sideways while a video is playing
 *    auto-rotates to Landscape even when Phone Auto-Rotate is OFF, and turning upright returns to Portrait!
 * 4. Pull-only 2-finger pinch zoom (>12px pull threshold; touching alone NEVER zooms or pauses!).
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

  // Pull-only 2-finger pinch zoom state (default 1.0x centered; ZERO zoom on tap/touch!)
  const [pinchZoom, setPinchZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoomToast, setZoomToast] = useState<string | null>(null);

  const manualLockedRef = useRef(false);
  const tiltEnteredRef = useRef(false);
  const sawPhysicalLandscapeRef = useRef(false);
  const rotatedFallbackStageRef = useRef(false);
  const exitingPortraitIframeRef = useRef(false);
  const historyPushedRef = useRef(false);
  const prevEnabledRef = useRef(enabled);
  const isLandscapeFsRef = useRef(isLandscapeFullscreen);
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
   * Attempts hardware ScreenOrientation.lock('landscape') AND syncs CSS 90deg inner rotation fallback
   * whenever viewport remains Portrait (e.g. Mobile Auto-Rotate OFF, WebView, iOS Safari, or iframe).
   */
  const enforceLandscapeNow = useCallback(
    (targetFsElement?: Element | null) => {
      clearRotateTimers();
      void lockLandscapeOrientation();

      const syncCssFallback = () => {
        const vp = getViewportSize();
        setViewport(vp);
        const stillPortrait = vp.h > vp.w;
        const fsEl = targetFsElement ?? getNativeFullscreenElement();

        if (!stillPortrait) {
          rotatedFallbackStageRef.current = false;
          setNeedsCssRotate90(false);
          return;
        }

        // If native iframe took Top-Layer fullscreen in Portrait without rotating, switch to our rotated inner stage
        if (fsEl && fsEl.tagName === 'IFRAME') {
          const htmlFs = fsEl as HTMLElement;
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
            return;
          }
        }

        // Viewport is still Portrait -> keep inner stage rotated 90deg to full-screen Landscape!
        setNeedsCssRotate90(true);
      };

      const t1 = window.setTimeout(() => {
        void lockLandscapeOrientation();
        syncCssFallback();
      }, 90);

      const t2 = window.setTimeout(() => {
        syncCssFallback();
      }, 280);

      const t3 = window.setTimeout(() => {
        syncCssFallback();
      }, 650);

      rotateCheckTimersRef.current.push(t1, t2, t3);
    },
    [clearRotateTimers]
  );

  // Keep live viewport dimensions synced so rotated inner stage always matches exact visible screen size (0 clipping!)
  useEffect(() => {
    const updateViewport = () => {
      setViewport(getViewportSize());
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

  // Manage global immersive chrome hiding, black status bar theme-color, Back gesture exit & Wake Lock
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
      rotatedFallbackStageRef.current = false;
      manualLockedRef.current = false;
      tiltEnteredRef.current = false;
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

  const enterLandscapeFullscreen = useCallback(
    async (viaTilt = false) => {
      if (isLandscapeFsRef.current) return;
      const vp = getViewportSize();
      setViewport(vp);
      const isPortraitNow = vp.h > vp.w;

      manualLockedRef.current = !viaTilt;
      tiltEnteredRef.current = viaTilt;
      rotatedFallbackStageRef.current = true;
      sawPhysicalLandscapeRef.current = !isPortraitNow;
      isLandscapeFsRef.current = true;

      setIframeOwnsFullscreen(false);
      setIsLandscapeFullscreen(true);
      // Immediately rotate inner stage 90deg on Portrait phones so rotation happens with 0ms delay!
      setNeedsCssRotate90(isPortraitNow);

      // Silently request DeviceMotion permission on iOS 13+ during user gesture if available
      if (!viaTilt) {
        try {
          const dme = DeviceMotionEvent as unknown as {
            requestPermission?: () => Promise<string>;
          };
          if (typeof dme?.requestPermission === 'function') {
            void dme.requestPermission().catch(() => {});
          }
        } catch {
          // Ignore
        }
      }

      if (!viaTilt) {
        const entered = await enterImmersiveFullscreen(containerRef.current);
        setIsNativeFullscreen(entered || Boolean(getNativeFullscreenElement()));
        enforceLandscapeNow(getNativeFullscreenElement() ?? containerRef.current);
      } else {
        // Tilt events don't carry a browser user-gesture token for requestFullscreen,
        // so still attempt lockLandscapeOrientation + let our full-screen rotated stage take over instantly!
        void lockLandscapeOrientation();
        enforceLandscapeNow(containerRef.current);
      }
    },
    [containerRef, enforceLandscapeNow]
  );

  const exitLandscapeFullscreen = useCallback(async () => {
    clearRotateTimers();
    rotatedFallbackStageRef.current = false;
    manualLockedRef.current = false;
    tiltEnteredRef.current = false;
    sawPhysicalLandscapeRef.current = false;
    isLandscapeFsRef.current = false;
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
  const exitLandscapeFullscreenRef = useRef(exitLandscapeFullscreen);
  enterLandscapeFullscreenRef.current = enterLandscapeFullscreen;
  exitLandscapeFullscreenRef.current = exitLandscapeFullscreen;

  /**
   * Dedicated Rotate / Full Screen Button handler:
   * Rotates video into Landscape Full Screen EVEN WHEN Mobile Auto-Rotate is OFF!
   * Tapping again rotates cleanly back to Portrait.
   */
  const toggleLandscapeFullscreen = useCallback(async () => {
    if (!isLandscapeFsRef.current) {
      await enterLandscapeFullscreen(false);
    } else {
      await exitLandscapeFullscreen();
    }
  }, [enterLandscapeFullscreen, exitLandscapeFullscreen]);

  // Gravity Tilt Sensor: physically turning the phone sideways while video is playing
  // auto-rotates video into Landscape Full Screen EVEN WHEN Mobile Auto-Rotate is OFF!
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let landscapeHoldStart: number | null = null;
    let portraitHoldStart: number | null = null;

    const handleDeviceMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x == null || acc.y == null) return;

      const absX = Math.abs(acc.x);
      const absY = Math.abs(acc.y);
      const absZ = Math.abs(acc.z ?? 0);

      // Ignore when phone is lying flat on a table/bed (z dominates gravity)
      if (absZ > 8.2) {
        landscapeHoldStart = null;
        portraitHoldStart = null;
        return;
      }

      const now = Date.now();
      const tiltedLandscape = absX >= 6.8 && absY <= 3.8;
      const tiltedPortrait = absY >= 6.8 && absX <= 3.8;

      if (tiltedLandscape) {
        portraitHoldStart = null;
        if (!isLandscapeFsRef.current) {
          if (landscapeHoldStart === null) {
            landscapeHoldStart = now;
          } else if (now - landscapeHoldStart >= 450) {
            landscapeHoldStart = null;
            void enterLandscapeFullscreenRef.current(true);
          }
        }
      } else if (tiltedPortrait) {
        landscapeHoldStart = null;
        // Only auto-exit back to portrait if entered via tilt (never fight an explicit Rotate button tap!)
        if (isLandscapeFsRef.current && tiltEnteredRef.current && !manualLockedRef.current) {
          if (portraitHoldStart === null) {
            portraitHoldStart = now;
          } else if (now - portraitHoldStart >= 500) {
            portraitHoldStart = null;
            void exitLandscapeFullscreenRef.current();
          }
        }
      } else {
        landscapeHoldStart = null;
        portraitHoldStart = null;
      }
    };

    window.addEventListener('devicemotion', handleDeviceMotion);
    return () => {
      window.removeEventListener('devicemotion', handleDeviceMotion);
    };
  }, [enabled]);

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
          void enterLandscapeFullscreenRef.current(false);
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

  // Listen to native fullscreen changes & OS screen orientation changes
  useEffect(() => {
    const wasEnabled = prevEnabledRef.current;
    prevEnabledRef.current = enabled;

    // Only reset fullscreen if playback was explicitly stopped (true -> false), NOT on initial mount or manual Rotate click!
    if (!enabled) {
      if (wasEnabled) {
        clearRotateTimers();
        rotatedFallbackStageRef.current = false;
        manualLockedRef.current = false;
        tiltEnteredRef.current = false;
        sawPhysicalLandscapeRef.current = false;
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
        if (physicallyLandscape) {
          setNeedsCssRotate90(false);
        } else {
          enforceLandscapeNow(fsEl);
        }
        return;
      }

      if (isMobileLandscapeViewport()) {
        sawPhysicalLandscapeRef.current = true;
        manualLockedRef.current = false;
        tiltEnteredRef.current = false;
        rotatedFallbackStageRef.current = false;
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
          tiltEnteredRef.current ||
          inNative
        ) {
          // Stay rotated 90deg in Landscape even though phone OS viewport is still Portrait!
          setNeedsCssRotate90(true);
        } else {
          manualLockedRef.current = false;
          tiltEnteredRef.current = false;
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
        returnToPortraitAndUnlock();
        if (!isMobileLandscapeViewport() && !rotatedFallbackStageRef.current) {
          manualLockedRef.current = false;
          tiltEnteredRef.current = false;
          sawPhysicalLandscapeRef.current = false;
          setIsLandscapeFullscreen(false);
          setNeedsCssRotate90(false);
          setPinchZoom(1);
          setPan({ x: 0, y: 0 });
        } else if (!rotatedFallbackStageRef.current) {
          const vp = getViewportSize();
          setViewport(vp);
          setNeedsCssRotate90(vp.h > vp.w);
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

  const isCssRotated90 = isLandscapeFullscreen && !iframeOwnsFullscreen && needsCssRotate90;

  // Outer fullscreen container stays clean & unrotated (NEVER fights browser :fullscreen Top-Layer!)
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

  // Inner stage handles exact-viewport 90deg Landscape rotation whenever OS Auto-Rotate is OFF!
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
