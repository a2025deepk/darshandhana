import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Droplets,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Sun,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CITY_PRESETS } from '../data/initialData';
import {
  detectDeviceCoordinates,
  fetchLiveWeatherByCity,
  fetchLiveWeatherByCoords,
} from '../services/liveWeatherApi';
import { WeatherCondition, WeatherState } from '../types';
import { WeatherIcon } from './WeatherIcon';

interface WeatherModalProps {
  isOpen: boolean;
  weather: WeatherState;
  onSave: (next: WeatherState, silent?: boolean) => void;
  onClose: () => void;
}

const CONDITIONS: WeatherCondition[] = [
  'Rain',
  'Sunny',
  'Cloudy',
  'Storm',
  'Mist',
  'Windy',
  'Clear Night',
];

export function WeatherModal({ isOpen, weather, onSave, onClose }: WeatherModalProps) {
  const [searchCity, setSearchCity] = useState(weather.city);
  const [loadingLive, setLoadingLive] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'info' | 'error'>('info');
  const [manualOpen, setManualOpen] = useState(false);

  // Manual override local fields (used only if user expands Manual Override)
  const [manualCity, setManualCity] = useState(weather.city);
  const [manualTempC, setManualTempC] = useState(weather.tempC);
  const [manualCondition, setManualCondition] = useState<WeatherCondition>(weather.condition);

  useEffect(() => {
    setSearchCity(weather.city);
    setManualCity(weather.city);
    setManualTempC(weather.tempC);
    setManualCondition(weather.condition);
  }, [weather.city, weather.tempC, weather.condition]);

  const loadLiveForCurrentWeather = useCallback(
    async (force = false) => {
      setLoadingLive(true);
      setStatusMessage(null);
      try {
        const res =
          typeof weather.lat === 'number' && typeof weather.lng === 'number'
            ? await fetchLiveWeatherByCoords(weather.lat, weather.lng, {
                cityHint: weather.city,
                includeForecast: true,
                force,
              })
            : await fetchLiveWeatherByCity(weather.city || 'Kaua Kol', {
                includeForecast: true,
                force,
              });

        if (res.weather) {
          onSave(res.weather, true);
          if (force) {
            setStatusTone('info');
            setStatusMessage(`Live weather refresh ho gaya (${res.weather.city}).`);
          }
        } else if (res.error) {
          setStatusTone('error');
          setStatusMessage(res.error);
        }
      } finally {
        setLoadingLive(false);
      }
    },
    [weather.lat, weather.lng, weather.city, onSave]
  );

  // Auto-load live weather + 4-day forecast whenever modal opens and forecast is missing/stale
  useEffect(() => {
    if (!isOpen) return;
    const stale =
      !weather.isLive ||
      !weather.forecast?.length ||
      !weather.lastFetchedMs ||
      Date.now() - weather.lastFetchedMs > 10 * 60 * 1000;
    if (stale) {
      void loadLiveForCurrentWeather(false);
    }
  }, [isOpen, weather.isLive, weather.forecast?.length, weather.lastFetchedMs, loadLiveForCurrentWeather]);

  if (!isOpen) return null;

  const handleFetchCityLive = async (cityQuery: string) => {
    const cleaned = cityQuery.trim();
    if (!cleaned) {
      setStatusTone('error');
      setStatusMessage('Pehle apne shahar ya gaon ka naam likhein.');
      return;
    }
    setLoadingLive(true);
    setStatusMessage(null);
    try {
      const res = await fetchLiveWeatherByCity(cleaned, {
        includeForecast: true,
        force: true,
      });
      if (res.weather) {
        onSave(res.weather, false);
        setSearchCity(res.weather.city);
        setStatusTone('info');
        setStatusMessage(
          `Live weather set: ${res.weather.city} (${res.weather.tempC}°C · ${res.weather.description || res.weather.condition})`
        );
      } else {
        setStatusTone('error');
        setStatusMessage(res.error || 'Live weather nahi mil paya.');
      }
    } finally {
      setLoadingLive(false);
    }
  };

  const handleUseGpsLocation = async () => {
    setLocatingGps(true);
    setStatusMessage(null);
    try {
      const coords = await detectDeviceCoordinates();
      const res = await fetchLiveWeatherByCoords(coords.lat, coords.lng, {
        includeForecast: true,
        force: true,
      });
      if (res.weather) {
        onSave(res.weather, false);
        setSearchCity(res.weather.city);
        setStatusTone('info');
        setStatusMessage(`GPS Live Weather active: ${res.weather.city} (${res.weather.tempC}°C)`);
      } else {
        setStatusTone('error');
        setStatusMessage(res.error || 'GPS location ka live weather nahi mil paya.');
      }
    } catch (err) {
      setStatusTone('error');
      setStatusMessage(
        err instanceof Error ? err.message : 'GPS location detect nahi ho paya.'
      );
    } finally {
      setLocatingGps(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleFetchCityLive(searchCity);
  };

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCity = manualCity.trim() || weather.city || 'Kaua Kol';
    onSave(
      {
        ...weather,
        city: cleanedCity,
        tempC: Math.max(-10, Math.min(55, Math.round(manualTempC))),
        condition: manualCondition,
        description: manualCondition,
        isLive: false,
        updatedAt: 'Manual override',
      },
      false
    );
    onClose();
  };

  return (
    <div
      data-interactive="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FFF5F7] border border-[#FECDD3] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#FFE4E8] border-b border-[#FECDD3] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E11D48] text-white flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-extrabold text-[#4C0519] truncate">
                  Live Weather
                </h2>
                {weather.isLive ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold tracking-wide">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 animate-pulse" />
                    LIVE
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-[#FECDD3] text-[#881337] text-[10px] font-bold">
                    Manual
                  </span>
                )}
              </div>
              <p className="text-xs text-[#881337] truncate">
                Real-time mausam, GPS location aur 4-day forecast
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void loadLiveForCurrentWeather(true)}
              disabled={loadingLive || locatingGps}
              title="Refresh live weather"
              aria-label="Refresh live weather"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#881337] hover:bg-[#FECDD3] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loadingLive ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close weather modal"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#881337] hover:bg-[#FECDD3] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Live Weather Hero Card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#BE123C] via-[#E11D48] to-[#FB7185] p-4 text-white shadow-lg space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-white/95 flex items-center justify-center shrink-0 shadow-sm">
                  {weather.iconUrl ? (
                    <img
                      src={weather.iconUrl}
                      alt={weather.description || weather.condition}
                      className="w-10 h-10 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <WeatherIcon condition={weather.condition} className="w-8 h-8" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-xl font-extrabold leading-tight truncate">
                    {weather.city}
                  </div>
                  <div className="text-xs font-semibold text-white/90 truncate">
                    {weather.description || weather.condition}
                  </div>
                  <div className="text-[11px] text-white/80 mt-0.5">
                    {weather.updatedAt}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono-num text-4xl font-black leading-none">
                  {weather.tempC}°C
                </div>
                {typeof weather.feelsLikeC === 'number' && (
                  <div className="text-[11px] font-semibold text-white/85 mt-1">
                    Feels {weather.feelsLikeC}°C
                  </div>
                )}
              </div>
            </div>

            {/* Live Metrics Row */}
            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/20">
              <div className="rounded-xl bg-black/15 px-2.5 py-2 text-center">
                <Droplets className="w-3.5 h-3.5 mx-auto text-sky-200 mb-0.5" />
                <div className="font-mono-num text-xs font-extrabold">{weather.humidity}%</div>
                <div className="text-[10px] text-white/75">Humidity</div>
              </div>
              <div className="rounded-xl bg-black/15 px-2.5 py-2 text-center">
                <Wind className="w-3.5 h-3.5 mx-auto text-teal-200 mb-0.5" />
                <div className="font-mono-num text-xs font-extrabold">{weather.windKmh} km/h</div>
                <div className="text-[10px] text-white/75">Wind</div>
              </div>
              <div className="rounded-xl bg-black/15 px-2.5 py-2 text-center">
                <CloudRain className="w-3.5 h-3.5 mx-auto text-blue-200 mb-0.5" />
                <div className="font-mono-num text-xs font-extrabold">
                  {weather.rainChance ?? 0}%
                </div>
                <div className="text-[10px] text-white/75">Rain</div>
              </div>
              <div className="rounded-xl bg-black/15 px-2.5 py-2 text-center">
                <Sun className="w-3.5 h-3.5 mx-auto text-amber-200 mb-0.5" />
                <div className="font-mono-num text-xs font-extrabold">
                  {weather.uvIndex ?? 0}
                </div>
                <div className="text-[10px] text-white/75">UV Index</div>
              </div>
            </div>
          </div>

          {/* One-Tap GPS Live Weather Button */}
          <button
            type="button"
            onClick={() => void handleUseGpsLocation()}
            disabled={locatingGps || loadingLive}
            className="w-full h-11 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {locatingGps ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            <span>
              {locatingGps
                ? 'Aapki GPS location detect ho rahi hai...'
                : 'Use My Live GPS Location'}
            </span>
          </button>

          {/* Live City Search */}
          <form onSubmit={handleSearchSubmit} className="space-y-1.5">
            <label htmlFor="live-city-input" className="block text-xs font-bold text-[#881337]">
              Search Any City / Town / Village (Live)
            </label>
            <div className="flex gap-2">
              <input
                id="live-city-input"
                type="text"
                value={searchCity}
                onChange={(e) => setSearchCity(e.target.value)}
                placeholder="e.g. Ranchi, Patna, Kaua Kol, Delhi..."
                className="flex-1 h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm font-medium text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              <button
                type="submit"
                disabled={loadingLive || locatingGps}
                className="px-4 h-11 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
              >
                {loadingLive ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Live Check</span>
              </button>
            </div>
            {statusMessage && (
              <p
                className={`text-xs font-semibold ${
                  statusTone === 'error' ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {statusMessage}
              </p>
            )}
          </form>

          {/* 4-Day Live Forecast */}
          {weather.forecast && weather.forecast.length > 0 && (
            <div>
              <span className="block text-xs font-bold text-[#881337] mb-2">
                4-Day Live Forecast
              </span>
              <div className="grid grid-cols-4 gap-2">
                {weather.forecast.slice(0, 4).map((day, idx) => (
                  <div
                    key={`${day.dayLabel}-${idx}`}
                    className="rounded-xl bg-white border border-[#FECDD3] px-2 py-2.5 text-center flex flex-col items-center gap-1"
                  >
                    <span className="text-[11px] font-extrabold text-[#4C0519]">
                      {day.dayLabel}
                    </span>
                    {day.iconUrl ? (
                      <img
                        src={day.iconUrl}
                        alt={day.description}
                        className="w-7 h-7 object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <WeatherIcon condition={day.condition} className="w-5 h-5" />
                    )}
                    <div className="font-mono-num text-xs font-extrabold text-[#4C0519]">
                      {day.maxC}°{' '}
                      <span className="text-[#9F1239]/70 font-semibold">{day.minC}°</span>
                    </div>
                    <span className="text-[10px] font-semibold text-sky-700">
                      {day.rainChance}% rain
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Live Cities */}
          <div>
            <span className="block text-xs font-bold text-[#881337] mb-2">
              Quick Live Cities (Tap for Live Weather)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CITY_PRESETS.map((preset) => {
                const selected = preset.city.toLowerCase() === weather.city.trim().toLowerCase();
                return (
                  <button
                    key={preset.city}
                    type="button"
                    disabled={loadingLive || locatingGps}
                    onClick={() => void handleFetchCityLive(preset.city)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                      selected
                        ? 'bg-[#E11D48] text-white shadow-sm'
                        : 'bg-[#FFE4E8] text-[#881337] hover:bg-[#FECDD3]'
                    }`}
                  >
                    {preset.city}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collapsible Manual Override (for offline fallback) */}
          <div className="border-t border-[#FECDD3] pt-3">
            <button
              type="button"
              onClick={() => setManualOpen((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-bold text-[#881337] hover:text-[#4C0519] cursor-pointer py-1"
            >
              <span className="flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5" />
                <span>Manual Weather Override (Offline Mode)</span>
              </span>
              {manualOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {manualOpen && (
              <form onSubmit={handleManualSave} className="mt-3 space-y-3">
                <input
                  type="text"
                  value={manualCity}
                  onChange={(e) => setManualCity(e.target.value)}
                  placeholder="City name"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-medium text-[#4C0519]"
                />
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="manual-temp-slider" className="text-xs font-bold text-[#881337]">
                      Temperature (°C)
                    </label>
                    <span className="font-mono-num text-xs font-bold text-[#BE123C]">
                      {manualTempC}°C
                    </span>
                  </div>
                  <input
                    id="manual-temp-slider"
                    type="range"
                    min={5}
                    max={48}
                    value={manualTempC}
                    onChange={(e) => setManualTempC(Number(e.target.value))}
                    className="w-full accent-[#E11D48] cursor-pointer"
                  />
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {CONDITIONS.map((cond) => {
                    const active = cond === manualCondition;
                    return (
                      <button
                        key={cond}
                        type="button"
                        onClick={() => setManualCondition(cond)}
                        className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-[#E11D48] text-white border-[#BE123C]'
                            : 'bg-white text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
                        }`}
                      >
                        <WeatherIcon
                          condition={cond}
                          className={`w-3.5 h-3.5 ${active ? 'text-white' : ''}`}
                        />
                        <span className="whitespace-nowrap">{cond}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Apply Manual Weather</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
