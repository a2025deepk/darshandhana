import { WeatherState } from '../types';

export interface LiveWeatherResult {
  weather: WeatherState | null;
  quotaExceeded?: boolean;
  notFound?: boolean;
  error?: string;
}

function notifyGmpQuotaExceeded(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

async function callLiveWeatherEndpoint(params: URLSearchParams): Promise<LiveWeatherResult> {
  try {
    const res = await fetch(`/api/weather/live?${params.toString()}`, {
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);

    // Tier 2 Google Maps Platform quota defense check
    if (
      res.status === 429 ||
      data?.quotaExceeded === true ||
      data?.error?.status === 'RESOURCE_EXHAUSTED'
    ) {
      notifyGmpQuotaExceeded();
      return {
        weather: null,
        quotaExceeded: true,
        error: 'Google Maps Platform quota reached.',
      };
    }

    if (res.status === 404) {
      return {
        weather: null,
        notFound: true,
        error: 'City nahi mila — sahi city ya district ka naam dalein.',
      };
    }

    if (!res.ok || !data?.weather) {
      return {
        weather: null,
        error: 'Live weather abhi load nahi ho paya. Thodi der me dubara try karein.',
      };
    }

    return { weather: data.weather as WeatherState };
  } catch {
    return {
      weather: null,
      error: 'Network issue — live weather fetch nahi ho paya.',
    };
  }
}

export function fetchLiveWeatherByCity(
  city: string,
  options?: { includeForecast?: boolean; force?: boolean }
): Promise<LiveWeatherResult> {
  const params = new URLSearchParams();
  params.set('city', city.trim());
  if (options?.includeForecast) params.set('includeForecast', '1');
  if (options?.force) params.set('force', '1');
  return callLiveWeatherEndpoint(params);
}

export function fetchLiveWeatherByCoords(
  lat: number,
  lng: number,
  options?: { cityHint?: string; includeForecast?: boolean; force?: boolean }
): Promise<LiveWeatherResult> {
  const params = new URLSearchParams();
  params.set('lat', String(lat));
  params.set('lng', String(lng));
  if (options?.cityHint?.trim()) params.set('city', options.cityHint.trim());
  if (options?.includeForecast) params.set('includeForecast', '1');
  if (options?.force) params.set('force', '1');
  return callLiveWeatherEndpoint(params);
}

export function detectDeviceCoordinates(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GPS location is browser me supported nahi hai.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission allow karein tabhi aapke area ka live weather aayega.'));
        } else {
          reject(new Error('GPS location nahi mil payi — apni city ka naam search karein.'));
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 5 * 60 * 1000,
      }
    );
  });
}
