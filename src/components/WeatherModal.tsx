import { Check, LocateFixed, MapPin, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { CITY_PRESETS } from '../data/initialData';
import { WeatherCondition, WeatherState } from '../types';
import { WeatherIcon } from './WeatherIcon';

interface WeatherModalProps {
  isOpen: boolean;
  weather: WeatherState;
  onSave: (next: WeatherState) => void;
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

function mapWmoCodeToCondition(code: number): WeatherCondition {
  if (code === 0) return 'Sunny';
  if (code >= 1 && code <= 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Mist';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if (code >= 95) return 'Storm';
  return 'Windy';
}

export function WeatherModal({ isOpen, weather, onSave, onClose }: WeatherModalProps) {
  const [city, setCity] = useState(weather.city);
  const [tempC, setTempC] = useState(weather.tempC);
  const [condition, setCondition] = useState<WeatherCondition>(weather.condition);
  const [humidity, setHumidity] = useState(weather.humidity);
  const [windKmh, setWindKmh] = useState(weather.windKmh);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFetchLive = async () => {
    const query = city.trim();
    if (!query) {
      setLiveStatus('Please enter a city or town name first.');
      return;
    }
    setLoadingLive(true);
    setLiveStatus(null);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`
      );
      if (!geoRes.ok) throw new Error('Geo lookup failed');
      const geoData = await geoRes.json();
      const match = geoData?.results?.[0];
      if (!match) {
        setLiveStatus('City not found online — set temperature & weather manually below.');
        setLoadingLive(false);
        return;
      }

      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${match.latitude}&longitude=${match.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`
      );
      if (!wxRes.ok) throw new Error('Weather lookup failed');
      const wxData = await wxRes.json();
      const current = wxData?.current;
      if (current) {
        setCity(match.name);
        setTempC(Math.round(current.temperature_2m));
        setCondition(mapWmoCodeToCondition(current.weather_code));
        setHumidity(Math.round(current.relative_humidity_2m ?? 65));
        setWindKmh(Math.round(current.wind_speed_10m ?? 12));
        setLiveStatus(`Live weather loaded for ${match.name}. You can still edit manually.`);
      }
    } catch {
      setLiveStatus('Could not reach live weather service — manual weather setting is ready below.');
    } finally {
      setLoadingLive(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCity = city.trim() || 'Kaua Kol';
    onSave({
      city: cleanedCity,
      tempC: Math.max(-10, Math.min(55, Math.round(tempC))),
      condition,
      humidity,
      windKmh,
      updatedAt: 'Updated just now',
    });
    onClose();
  };

  return (
    <div
      data-interactive="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FFF5F7] border border-[#FECDD3] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-4 bg-[#FFE4E8] border-b border-[#FECDD3] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-[#BE123C]" />
            <div>
              <h2 className="font-display text-base font-extrabold text-[#4C0519]">
                Manual City Weather
              </h2>
              <p className="text-xs text-[#881337]">
                Apne sehar ke hisab se weather & local ads set karein
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close weather modal"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#881337] hover:bg-[#FECDD3] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto">
          <div className="rounded-2xl bg-gradient-to-r from-[#FDA4AF] to-[#FB7185] p-4 flex items-center justify-between text-[#4C0519]">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/85 flex items-center justify-center">
                <WeatherIcon condition={condition} className="w-7 h-7" />
              </div>
              <div>
                <div className="font-display text-lg font-extrabold leading-tight">
                  {city.trim() || 'Your City'}
                </div>
                <div className="text-xs font-semibold text-[#5F0B22]">
                  {condition} · Humidity {humidity}% · Wind {windKmh} km/h
                </div>
              </div>
            </div>
            <div className="font-mono-num text-3xl font-extrabold text-[#4C0519]">
              {tempC}°C
            </div>
          </div>

          <div>
            <label htmlFor="city-input" className="block text-xs font-bold text-[#881337] mb-1.5">
              City / Town / Village Name
            </label>
            <div className="flex gap-2">
              <input
                id="city-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Enter your city (e.g. Kaua Kol, Patna, Delhi)"
                className="flex-1 h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm font-medium text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              <button
                type="button"
                onClick={handleFetchLive}
                disabled={loadingLive}
                className="px-3.5 h-11 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] border border-[#FDA4AF] text-xs font-bold text-[#881337] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {loadingLive ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <LocateFixed className="w-4 h-4" />
                )}
                <span>Fetch Live</span>
              </button>
            </div>
            {liveStatus && (
              <p className="mt-1.5 text-xs text-[#9F1239] font-medium">{liveStatus}</p>
            )}
          </div>

          <div>
            <span className="block text-xs font-bold text-[#881337] mb-2">Quick City Presets</span>
            <div className="flex flex-wrap gap-1.5">
              {CITY_PRESETS.map((preset) => {
                const selected = preset.city.toLowerCase() === city.trim().toLowerCase();
                return (
                  <button
                    key={preset.city}
                    type="button"
                    onClick={() => {
                      setCity(preset.city);
                      setTempC(preset.tempC);
                      setCondition(preset.condition);
                      setHumidity(preset.humidity);
                      setWindKmh(preset.windKmh);
                      setLiveStatus(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#FFE4E8] text-[#881337] hover:bg-[#FECDD3]'
                    }`}
                  >
                    {preset.city}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="temp-slider" className="text-xs font-bold text-[#881337]">
                Manual Temperature (°C)
              </label>
              <span className="font-mono-num text-sm font-bold text-[#BE123C]">{tempC}°C</span>
            </div>
            <input
              id="temp-slider"
              type="range"
              min={5}
              max={48}
              value={tempC}
              onChange={(e) => setTempC(Number(e.target.value))}
              className="w-full accent-[#E11D48] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[#9F1239]/80 font-mono-num">
              <span>5°C Cold</span>
              <span>26°C Mild</span>
              <span>48°C Hot</span>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#881337] mb-2">
              Manual Weather Condition
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {CONDITIONS.map((cond) => {
                const active = cond === condition;
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setCondition(cond)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#E11D48] text-white border-[#BE123C] shadow-sm'
                        : 'bg-white text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
                    }`}
                  >
                    <WeatherIcon condition={cond} className={`w-4 h-4 ${active ? 'text-white' : ''}`} />
                    <span className="whitespace-nowrap">{cond}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save Weather & Update Local Ads</span>
          </button>
        </form>
      </div>
    </div>
  );
}
