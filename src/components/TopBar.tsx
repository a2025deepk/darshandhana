import { LogIn, Search, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { WeatherState } from '../types';
import { WeatherIcon } from './WeatherIcon';

interface TopBarUser {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface TopBarProps {
  uiVisible: boolean;
  coins: number;
  weather: WeatherState;
  searchQuery: string;
  isOwnerActive: boolean;
  authUser: TopBarUser | null;
  onSignIn: () => void;
  onOpenProfile: () => void;
  onSearchChange: (q: string) => void;
  onOpenWeather: () => void;
  onOpenShop: () => void;
  onOpenOwner: () => void;
  onGoHome: () => void;
}

export function TopBar({
  uiVisible,
  coins,
  weather,
  searchQuery,
  isOwnerActive,
  authUser,
  onSignIn,
  onOpenProfile,
  onSearchChange,
  onOpenWeather,
  onOpenShop,
  onOpenOwner,
  onGoHome,
}: TopBarProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  return (
    <header
      aria-hidden={!uiVisible}
      className={`fixed top-0 left-0 right-0 z-40 px-3 pt-2.5 sm:px-6 transition-all duration-200 ease-out ${
        uiVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-full pointer-events-none'
      }`}
    >
      <div className="mx-auto max-w-7xl rounded-2xl bg-[#FFF3F5]/95 backdrop-blur-md shadow-[0_8px_24px_rgba(136,19,55,0.14)] border border-[#FECDD3] px-3 sm:px-5 py-2 flex items-center justify-between gap-2.5">
        {/* Brand Wordmark */}
        {!mobileSearchOpen ? (
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 min-h-[40px] shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#BE123C] rounded-xl pr-1 cursor-pointer"
          >
            {/* Faceted Ruby-Red Gem Emblem matching Soft Light Red theme */}
            <svg
              viewBox="0 0 36 36"
              className="w-8 h-8 shrink-0 drop-shadow-sm"
              aria-hidden="true"
            >
              <polygon points="18,2 32,12 27,31 9,31 4,12" fill="#E11D48" />
              <polygon points="18,2 32,12 18,16" fill="#FDA4AF" />
              <polygon points="18,2 4,12 18,16" fill="#FB7185" />
              <polygon points="4,12 18,16 9,31" fill="#BE123C" />
              <polygon points="32,12 18,16 27,31" fill="#F43F5E" />
              <polygon points="18,16 27,31 9,31" fill="#881337" />
            </svg>
            <span className="font-display text-base sm:text-xl font-extrabold tracking-tight text-[#4C0519] whitespace-nowrap">
              DarshanDhana
            </span>
          </button>
        ) : null}

        {/* Search Input */}
        <div
          className={`${
            mobileSearchOpen ? 'flex flex-1' : 'hidden md:flex flex-1 max-w-md'
          } items-center relative`}
        >
          <Search className="w-4 h-4 text-[#9F1239] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search videos, channels, categories..."
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] placeholder:text-[#9F1239]/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
          />
          {(searchQuery || mobileSearchOpen) && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                setMobileSearchOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-1.5 w-8 h-8 flex items-center justify-center rounded-lg text-[#9F1239] hover:bg-[#FFE4E6] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Right Controls: Search (mobile), Owner Panel, Coins, Manual Weather, Google Login */}
        {!mobileSearchOpen && (
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Search videos"
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl text-[#881337] hover:bg-[#FFE4E6] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Owner Moderation Panel Quick Trigger */}
            <button
              type="button"
              onClick={onOpenOwner}
              title="Owner Moderation & Control Panel"
              className={`flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                isOwnerActive
                  ? 'bg-[#BE123C] text-white shadow-sm'
                  : 'bg-[#FFE4E8] text-[#881337] hover:bg-[#FECDD3]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Owner</span>
            </button>

            {/* Coin Balance */}
            <button
              type="button"
              onClick={onOpenShop}
              title="DarshanDhana Coins & Monthly Giveaway"
              className="flex items-center gap-1.5 min-h-[38px] px-2 py-1.5 rounded-xl hover:bg-[#FFE4E8] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#B45309] border border-[#FEF08A] shadow-inner flex items-center justify-center text-[10px] font-extrabold text-[#5B2703]"
              >
                ₹
              </span>
              <span className="font-mono-num text-xs sm:text-sm font-bold text-[#4C0519]">
                {coins.toLocaleString('en-IN')}
              </span>
            </button>

            {/* Manual City Weather Widget */}
            <button
              type="button"
              onClick={onOpenWeather}
              title="Set your city & weather manually"
              className="flex items-center gap-1.5 min-h-[38px] px-2.5 py-1 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] border border-[#FDA4AF]/70 transition-colors text-left cursor-pointer"
            >
              <WeatherIcon condition={weather.condition} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <div className="leading-tight max-w-[78px] sm:max-w-[120px]">
                <div className="text-[10px] sm:text-xs font-bold text-[#4C0519] truncate">
                  {weather.city}
                </div>
                <div className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-[#881337] whitespace-nowrap">
                  {weather.tempC}°C {weather.condition}
                </div>
              </div>
            </button>

            {/* Google Account / Sign In */}
            {authUser ? (
              <button
                type="button"
                onClick={onOpenProfile}
                title={authUser.email ?? authUser.displayName ?? 'Firebase Account'}
                className="w-9 h-9 rounded-xl overflow-hidden border-2 border-[#E11D48] bg-[#E11D48] text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0 cursor-pointer"
              >
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName ?? 'Account'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>
                    {(authUser.displayName || authUser.email || 'U')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                title="Sign in with Google for Firebase Cloud Sync"
                className="flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
