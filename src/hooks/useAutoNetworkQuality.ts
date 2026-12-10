import { useCallback, useEffect, useRef, useState } from 'react';

export type ResolvedAutoQuality = '480p' | '1080p';

interface NetworkInformationLike extends EventTarget {
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g' | string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
  mozConnection?: NetworkInformationLike;
  webkitConnection?: NetworkInformationLike;
}

function getNetworkConnection(): NetworkInformationLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as NavigatorWithConnection;
  return nav.connection || nav.mozConnection || nav.webkitConnection || null;
}

/**
 * Evaluates current network speed silently (ZERO mobile data warnings!):
 * - Slow network (2G/3G, downlink < 4 Mbps, high RTT >= 300ms, or saveData) -> '480p'
 * - Fast network (4G/5G/Wi-Fi, downlink >= 4 Mbps) -> '1080p' Full HD
 */
function detectNetworkQuality(hasRecentStall: boolean): ResolvedAutoQuality {
  if (hasRecentStall) return '480p';
  const conn = getNetworkConnection();
  if (!conn) return '1080p';

  if (conn.saveData) return '480p';

  const eff = (conn.effectiveType || '').toLowerCase();
  if (eff === 'slow-2g' || eff === '2g' || eff === '3g') {
    return '480p';
  }

  if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 4) {
    return '480p';
  }

  if (typeof conn.rtt === 'number' && conn.rtt >= 300) {
    return '480p';
  }

  return '1080p';
}

export function mapAutoQualityToYouTube(q: ResolvedAutoQuality): 'large' | 'hd1080' {
  return q === '480p' ? 'large' : 'hd1080';
}

/**
 * Adaptive Auto Quality hook:
 * - Automatically selects 480p on slow networks and 1080p Full HD on fast networks
 * - Steps down to 480p immediately if playback stalls/buffers so video never stops
 * - Recovers cleanly back to 1080p when network speeds up and playback is smooth
 * - Zero mobile-data warnings or popups
 */
export function useAutoNetworkQuality() {
  const [autoQuality, setAutoQuality] = useState<ResolvedAutoQuality>(() =>
    detectNetworkQuality(false)
  );
  const recentStallRef = useRef(false);
  const stallResetTimerRef = useRef<number | null>(null);

  const syncQuality = useCallback(() => {
    setAutoQuality(detectNetworkQuality(recentStallRef.current));
  }, []);

  const reportBuffering = useCallback(() => {
    recentStallRef.current = true;
    setAutoQuality('480p');
    if (stallResetTimerRef.current) {
      window.clearTimeout(stallResetTimerRef.current);
    }
    // Re-check for 1080p upgrade after 25s of smooth playback
    stallResetTimerRef.current = window.setTimeout(() => {
      recentStallRef.current = false;
      syncQuality();
    }, 25000);
  }, [syncQuality]);

  useEffect(() => {
    syncQuality();
    const conn = getNetworkConnection();
    const handleChange = () => syncQuality();

    conn?.addEventListener?.('change', handleChange);
    window.addEventListener('online', handleChange);

    return () => {
      conn?.removeEventListener?.('change', handleChange);
      window.removeEventListener('online', handleChange);
      if (stallResetTimerRef.current) {
        window.clearTimeout(stallResetTimerRef.current);
      }
    };
  }, [syncQuality]);

  return {
    autoQuality,
    youtubeQuality: mapAutoQualityToYouTube(autoQuality),
    reportBuffering,
  };
}
