import { Bell, BellOff, BellRing, LogIn, MessageCircleHeart, PlaySquare, RefreshCw, Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import darshanDualAppLogo from '../assets/images/darshan_dual_app_logo_1797351566415.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import { SystemNotifPermission } from '../services/pushNotifications';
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
  isWeatherLoading?: boolean;
  searchQuery: string;
  canGoBack: boolean;
  isOwnerActive: boolean;
  isOwnerAuthenticated: boolean;
  authUser: TopBarUser | null;
  onSignIn: () => void;
  onOpenProfile: () => void;
  onSearchChange: (q: string) => void;
  onSearchSubmit?: (q: string) => void;
  onOpenWeather: () => void;
  onOpenShop: () => void;
  onOpenOwner: () => void;
  onSecretOwnerTrigger?: () => void;
  onGoBack: () => void;
  onGoHome: () => void;
  onOpenSamvad?: () => void;
  isSamvadActive?: boolean;
  notifPermission?: SystemNotifPermission;
  notifEnabled?: boolean;
  onToggleNotifications?: () => void;
}

export function TopBar({
  uiVisible,
  weather,
  isWeatherLoading = false,
  searchQuery,
  authUser,
  onSignIn,
  onOpenProfile,
  onSearchChange,
  onSearchSubmit,
  onOpenWeather,
  onSecretOwnerTrigger,
  onGoHome,
  onOpenSamvad,
  isSamvadActive = false,
  notifPermission = 'default',
  notifEnabled = false,
  onToggleNotifications,
}: TopBarProps) {
  const { lang, setLang, t } = useAppLanguage();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const logoTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });

  const handleBrandClick = () => {
    const now = Date.now();
    if (now - logoTapRef.current.lastTap > 1400) {
      logoTapRef.current.count = 1;
    } else {
      logoTapRef.current.count += 1;
    }
    logoTapRef.current.lastTap = now;

    if (logoTapRef.current.count >= 5) {
      logoTapRef.current.count = 0;
      onSecretOwnerTrigger?.();
      return;
    }
    if (logoTapRef.current.count === 1) {
      onGoHome();
    }
  };

  return (
    <header
      aria-hidden={!uiVisible}
      className={`fixed top-0 left-0 right-0 z-40 px-3 pt-2.5 sm:px-6 transition-all duration-200 ease-out ${
        uiVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-full pointer-events-none'
      }`}
    >
      <div
        className="mx-auto max-w-7xl rounded-2xl backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.12)] border border-black/10 px-2.5 sm:px-5 py-2 flex items-center justify-between gap-1.5 sm:gap-2.5 transition-colors duration-300"
        style={{ backgroundColor: 'color-mix(in srgb, var(--dd-surface, #FFF3F5) 95%, transparent)' }}
      >
        {/* Brand Wordmark */}
        {!mobileSearchOpen ? (
          <button
            type="button"
            onClick={handleBrandClick}
            className="flex items-center gap-1.5 sm:gap-2 min-h-[38px] shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#BE123C] rounded-xl pr-0.5 cursor-pointer"
          >
            {/* 100% Original 2-in-1 Dual-App Logo (DarshanDhana + DarshanSamvad) */}
            <span
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full overflow-hidden bg-[#1a0208] ring-2 ring-amber-400/90 shadow-sm shrink-0 flex items-center justify-center"
            >
              <img
                src={darshanDualAppLogo}
                alt="DarshanDhana & DarshanSamvad 2-in-1 Logo"
                className="w-full h-full object-cover object-center scale-[1.08]"
              />
            </span>
            <span className="flex flex-col leading-none">
              <span
                className="font-display text-sm sm:text-lg font-extrabold tracking-tight whitespace-nowrap"
                style={{ color: 'var(--dd-text, #4C0519)' }}
              >
                {isSamvadActive ? 'DarshanSamvad' : 'DarshanDhana'}
              </span>
              <span className="hidden sm:inline-block text-[9px] font-extrabold uppercase tracking-wider text-[#BE123C] whitespace-nowrap mt-0.5">
                {t('2-इन-1 ऐप · मीडिया + संवाद', '2-in-1 App · Media + Samvad')}
              </span>
            </span>
          </button>
        ) : null}

        {/* Search Input Form (Live YouTube + App Search!) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = searchQuery.trim();
            if (q) {
              onSearchSubmit?.(q);
            }
          }}
          className={`${
            mobileSearchOpen ? 'flex flex-1 gap-1.5' : 'hidden md:flex flex-1 max-w-md gap-1.5'
          } items-center`}
        >
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-[#9F1239] absolute left-3 pointer-events-none" />
            <input
              type="search"
              enterKeyHint="search"
              autoFocus={mobileSearchOpen}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t(
                  'कॉपीराइट-फ्री वीडियो, संगीत, शायरी या न्यूज़ खोजें...',
                  'Search copyright-free videos, music, shayari, news...'
                )}
                className="w-full h-10 pl-9 pr-8 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] placeholder:text-[#9F1239]/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              {(searchQuery || mobileSearchOpen) && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setMobileSearchOpen(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-1.5 w-7 h-7 flex items-center justify-center rounded-lg text-[#9F1239] hover:bg-[#FFE4E6] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-10 px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold shrink-0 cursor-pointer shadow-sm whitespace-nowrap"
            >
              {t('खोजें', 'Search')}
            </button>
          </form>

          {/* Right Controls: Hindi/EN Toggle, Samvad, Search (mobile), Manual Weather, Google Login */}
          {!mobileSearchOpen && (
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* Dual Language Toggle Button: हिंदी / EN */}
              <div
                role="group"
                aria-label="Switch app language between Hindi and English"
                className="inline-flex items-center p-0.5 rounded-xl bg-[#FFE4E8] border border-[#FDA4AF] shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`min-h-[30px] sm:min-h-[34px] px-1.5 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                    lang === 'hi'
                      ? 'bg-[#4C0519] text-white shadow-sm'
                      : 'text-[#881337] hover:text-[#4C0519]'
                  }`}
                >
                  हिंदी
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`min-h-[30px] sm:min-h-[34px] px-1.5 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#4C0519] text-white shadow-sm'
                      : 'text-[#881337] hover:text-[#4C0519]'
                  }`}
                >
                  EN
                </button>
              </div>

              {onOpenSamvad && (
                <div
                  role="group"
                  aria-label={t('2-इन-1 ऐप स्विचर', '2-in-1 Dual App Switcher')}
                  className="inline-flex items-center p-0.5 rounded-xl bg-[#FFE4E8] border border-[#FDA4AF] shrink-0"
                >
                  <button
                    type="button"
                    onClick={onGoHome}
                    title={t('ऐप 1: दर्शनधना — वीडियो, न्यूज़, शॉप, रिमाइंडर', 'App 1: DarshanDhana — Videos, News, Shop, Reminders')}
                    className={`flex items-center justify-center gap-1 min-h-[30px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !isSamvadActive
                        ? 'bg-[#E11D48] text-white shadow-sm'
                        : 'text-[#881337] hover:text-[#4C0519]'
                    }`}
                  >
                    <PlaySquare className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{t('दर्शन', 'Darshan')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSamvad}
                    title={t(
                      'ऐप 2: दर्शनसंवाद — सुरक्षित चैट, अपडेट्स, चैनल्स, 24-Hr मोमेंट्स और रॉयल कार्ड्स',
                      'App 2: DarshanSamvad — Safe Chats, Updates, Channels, 24-Hr Moments & Royal Cards'
                    )}
                    className={`flex items-center justify-center gap-1 min-h-[30px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSamvadActive
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-[#065F46] hover:bg-emerald-50'
                    }`}
                  >
                    <MessageCircleHeart className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('संवाद', 'Samvad')}</span>
                  </button>
                </div>
              )}

            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Search videos"
              style={{ color: 'var(--dd-text, #FFF1F2)' }}
              className="md:hidden w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Live City Weather Widget */}
            <button
              type="button"
              onClick={onOpenWeather}
              title={
                weather.isLive
                  ? `Live Weather (${weather.updatedAt}) — tap for GPS & forecast`
                  : 'Live Weather — tap for GPS & forecast'
              }
              className="flex items-center gap-1 sm:gap-1.5 min-h-[34px] sm:min-h-[38px] px-2 sm:px-2.5 py-1 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] border border-[#FDA4AF]/70 transition-colors text-left cursor-pointer shrink-0"
            >
              <span className="relative shrink-0 flex items-center justify-center">
                {isWeatherLoading ? (
                  <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-[#BE123C] animate-spin" />
                ) : weather.iconUrl ? (
                  <img
                    src={weather.iconUrl}
                    alt={weather.condition}
                    className="w-4 h-4 sm:w-5 sm:h-5 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <WeatherIcon condition={weather.condition} className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
                {weather.isLive && !isWeatherLoading && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white animate-pulse"
                  />
                )}
              </span>
              <div className="leading-tight max-w-[66px] sm:max-w-[126px]">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] sm:text-xs font-bold text-[#4C0519] truncate">
                    {weather.city}
                  </span>
                </div>
                <div className="font-mono-num text-[9px] sm:text-[11px] font-semibold text-[#881337] whitespace-nowrap truncate">
                  {weather.tempC}°C {weather.condition}
                </div>
              </div>
            </button>

            {/* Outside-the-App Phone Notification Bell */}
            {onToggleNotifications && notifPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={onToggleNotifications}
                aria-label={
                  notifPermission === 'granted' && notifEnabled
                    ? 'Phone notifications ON'
                    : 'Enable phone notifications'
                }
                title={
                  notifPermission === 'granted' && notifEnabled
                    ? 'Phone Notifications ON (tap to mute)'
                    : notifPermission === 'denied'
                      ? 'Notifications blocked in browser settings'
                      : 'Tap to enable outside-the-app phone notifications'
                }
                className={`relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border transition-colors shrink-0 cursor-pointer ${
                  notifPermission === 'granted' && notifEnabled
                    ? 'bg-[#FFE4E8] border-[#FB7185] text-[#BE123C]'
                    : 'bg-white/80 hover:bg-[#FFE4E8] border-[#FDA4AF]/70 text-[#881337]'
                }`}
              >
                {notifPermission === 'granted' && notifEnabled ? (
                  <>
                    <BellRing className="w-4 h-4" />
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white"
                    />
                  </>
                ) : notifPermission === 'denied' || (notifPermission === 'granted' && !notifEnabled) ? (
                  <BellOff className="w-4 h-4 opacity-75" />
                ) : (
                  <>
                    <Bell className="w-4 h-4" />
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#E11D48] ring-1 ring-white animate-pulse"
                    />
                  </>
                )}
              </button>
            )}

            {/* Google Account / Sign In */}
            {authUser ? (
              <button
                type="button"
                onClick={onOpenProfile}
                title="Private Profile"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden border-2 border-[#E11D48] bg-[#E11D48] text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0 cursor-pointer"
              >
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>
                    {(authUser.displayName || 'U').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                title={t(
                  'दोनों ऐप्स (दर्शनधना + संवाद) के लिए Google Sign In / Sign Up करें',
                  'Google Sign In / Sign Up for both DarshanDhana & DarshanSamvad'
                )}
                className="flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:min-h-[38px] sm:px-3 sm:py-1.5 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4 shrink-0 text-[#FDE047]" />
                <span className="hidden sm:inline">{t('Google लॉगिन', 'Google Sign In')}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
