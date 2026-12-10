import { useCallback, useEffect, useRef, useState } from 'react';

interface TapFeedback {
  id: number;
  x: number;
  y: number;
  message: string;
}

interface UseImmersiveTouchOptions {
  modalOpen: boolean;
}

/**
 * Implements DarshanDhana's core screen interaction:
 * - Single tap (1 touch) on non-button screen surface when buttons are visible -> hides ALL buttons cleanly.
 * - Double tap (2 touches within 420ms) anywhere on screen when buttons are hidden -> restores ALL buttons cleanly.
 * - Drag/scroll gestures (> 12px movement) are ignored so scrolling feeds or Shorts never misfires.
 */
export function useImmersiveTouch({ modalOpen }: UseImmersiveTouchOptions) {
  const [uiVisible, setUiVisible] = useState(true);
  const [feedback, setFeedback] = useState<TapFeedback | null>(null);

  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastHiddenTapRef = useRef<number>(0);
  const hideHintTimerRef = useRef<number | null>(null);

  const showTransientFeedback = useCallback((x: number, y: number, message: string) => {
    if (hideHintTimerRef.current) {
      window.clearTimeout(hideHintTimerRef.current);
    }
    setFeedback({ id: Date.now(), x, y, message });
    hideHintTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
    }, 1250);
  }, []);

  useEffect(() => {
    return () => {
      if (hideHintTimerRef.current) {
        window.clearTimeout(hideHintTimerRef.current);
      }
    };
  }, []);

  // Keyboard accessibility fallback: Escape restores buttons if hidden
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uiVisible) {
        setUiVisible(true);
        lastHiddenTapRef.current = 0;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [uiVisible]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (modalOpen) return;

      const start = pointerDownPosRef.current;
      pointerDownPosRef.current = null;
      if (!start) return;

      // Ignore scroll/swipe drags
      const dx = Math.abs(e.clientX - start.x);
      const dy = Math.abs(e.clientY - start.y);
      if (dx > 12 || dy > 12) return;

      const target = e.target as HTMLElement | null;

      if (uiVisible) {
        // When UI is visible, let interactive elements (buttons, inputs, links) work normally
        if (
          target?.closest(
            'button, a, input, textarea, select, label, [role="button"], [data-interactive="true"]'
          )
        ) {
          return;
        }
        // Single tap on screen surface -> hide ALL buttons immediately
        setUiVisible(false);
        lastHiddenTapRef.current = 0;
        showTransientFeedback(e.clientX, e.clientY, 'Buttons hidden · Double-tap to show');
      } else {
        // When UI is hidden, double-tap anywhere restores ALL buttons
        const now = Date.now();
        const elapsed = now - lastHiddenTapRef.current;
        if (elapsed > 0 && elapsed <= 420) {
          lastHiddenTapRef.current = 0;
          setUiVisible(true);
          showTransientFeedback(e.clientX, e.clientY, 'Buttons restored');
        } else {
          lastHiddenTapRef.current = now;
          showTransientFeedback(e.clientX, e.clientY, 'Tap once more (2x) to show buttons');
        }
      }
    },
    [modalOpen, uiVisible, showTransientFeedback]
  );

  return {
    uiVisible,
    setUiVisible,
    feedback,
    screenTouchProps: {
      onPointerDown: handlePointerDown,
      onPointerUp: handlePointerUp,
    },
  };
}
