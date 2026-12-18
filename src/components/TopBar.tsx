import { Bell, BookOpenCheck, Menu, MessageCircleHeart, PlaySquare, RefreshCw, Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import darshanDualAppLogo from '../assets/images/darshan_dual_app_logo_1797351566415.jpg';
import vajraSetuLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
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
  onOpenAccountSidebar: () => void;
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
  onOpenVajraSetu?: () => void;
  isVajraActive?: boolean;
  notifPermission?: SystemNotifPermission;
  notifEnabled?: boolean;
  unreadNotifCount?: number;
  onToggleNotifications?: () => void;
  onOpenNotifications?: () => void;
  onOpenGuide?: () => void;
}

export function TopBar({
  uiVisible,
  weather,
  isWeatherLoading = false,
  searchQuery,
  authUser,
  onOpenAccountSidebar,
  onSearchChange,
  onSearchSubmit,
  onOpenWeather,
  onSecretOwnerTrigger,
  onGoHome,
  onOpenSamvad,
  isSamvadActive = false,
  onOpenVajraSetu,
  isVajraActive = false,
  notifEnabled = false,
  unreadNotifCount = 0,
  onOpenNotifications,
  onOpenGuide,
}: TopBarProps) {
  const isSpecialApp = isSamvadActive || isVajraActive;
  const { t } = useAppLanguage();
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
      className={`fixed top-0 left-0 right-0 z-40 px-2.5 pt-2.5 sm:px-6 transition-all duration-200 ease-out ${
        uiVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-full pointer-events-none'
      }`}
    >
      <div
        className="mx-auto max-w-7xl rounded-2xl backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.12)] border border-black/10 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-1.5 sm:gap-2.5 transition-colors duration-300"
        style={{ backgroundColor: 'color-mix(in srgb, var(--dd-surface, #FFF3F5) 95%, transparent)' }}
      >
        {/* Brand Wordmark */}
        {!mobileSearchOpen ? (
          <button
            type="button"
            onClick={handleBrandClick}
            className="flex items-center gap-1.5 sm:gap-2 min-h-[38px] shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#BE123C] rounded-xl pr-0.5 cursor-pointer"
          >
            {/* 100% Original 3-in-1 Super-App Logo with 1 / 2 / 3 Active App Badge */}
            <span className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#1a0208] ring-2 ring-amber-400/90 shadow-sm shrink-0 flex items-center justify-center">
              <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                <img
                  src={isVajraActive ? vajraSetuLogo : darshanDualAppLogo}
                  alt={
                    isVajraActive
                      ? 'VajraSetu Broadcast Messenger Logo'
                      : isSamvadActive
                        ? 'DarshanSamvad Chat Logo'
                        : 'DarshanDhana Flagship 3-in-1 Logo'
                  }
                  className="w-full h-full object-cover object-center scale-[1.08]"
                />
              </span>
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center border border-white shadow-xs ${
                  isVajraActive
                    ? 'bg-[#B45309] text-white'
                    : isSamvadActive
                      ? 'bg-emerald-700 text-white'
                      : 'bg-[#E11D48] text-white'
                }`}
              >
                {isVajraActive ? '3' : isSamvadActive ? '2' : '1'}
              </span>
            </span>
            <span className="flex flex-col leading-none">
              <span
                className="font-display text-sm sm:text-lg font-extrabold tracking-tight whitespace-nowrap"
                style={{ color: 'var(--dd-text, #4C0519)' }}
              >
                {isVajraActive
                  ? '3 · VajraSetu'
                  : isSamvadActive
                    ? '2 · DarshanSamvad'
                    : '1 · DarshanDhana'}
              </span>
              <span className="hidden sm:inline-block text-[9px] font-extrabold uppercase tracking-wider text-[#BE123C] whitespace-nowrap mt-0.5">
                {isVajraActive
                  ? t('ब्रॉडकास्ट चैनल्स, वीडियो व क्लाउड', 'Broadcast Channels, Videos & Cloud Vault')
                  : isSamvadActive
                    ? t('पर्सनल कॉन्टैक्ट्स, वीडियो चैट व मोमेंट्स', 'Contacts, Video Chats, Moments & Cards')
                    : t('1 दर्शन · 2 संवाद · 3 वज्रसेतु (रॉयल 3-इन-1)', '1 Darshan · 2 Samvad · 3 VajraSetu (Royal 3-in-1)')}
              </span>
            </span>
          </button>
        ) : null}

        {/* Search Input Form (DarshanDhana Live Search) */}
        {!isSpecialApp && (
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
        )}

        {/* Right Controls: Royal 3-in-1 Switcher (1 · Darshan, 2 · Samvad, 3 · VajraSetu) + Search + Weather + Menu */}
        {!mobileSearchOpen && (
          <div className="flex items-center gap-1.5 shrink-0">
            {(onOpenSamvad || onOpenVajraSetu) && (
              <div
                role="group"
                aria-label={t('3-इन-1 ऐप स्विचर', '3-in-1 App Switcher')}
                className="inline-flex items-center p-0.5 rounded-xl bg-[#FFE4E8] border border-[#FDA4AF] shrink-0 gap-0.5"
              >
                <button
                  type="button"
                  onClick={onGoHome}
                  title={t('ऐप 1: दर्शनधना', 'App 1: DarshanDhana')}
                  className={`flex items-center justify-center gap-1 min-h-[32px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !isSpecialApp
                      ? 'bg-[#E11D48] text-white shadow-sm'
                      : 'text-[#881337] hover:text-[#4C0519]'
                  }`}
                >
                  <PlaySquare className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono-num">1</span>
                  <span className="hidden sm:inline">{t('दर्शन', 'Darshan')}</span>
                </button>
                {onOpenSamvad && (
                  <button
                    type="button"
                    onClick={onOpenSamvad}
                    title={t('ऐप 2: दर्शनसंवाद', 'App 2: DarshanSamvad')}
                    className={`flex items-center justify-center gap-1 min-h-[32px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSamvadActive
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-[#065F46] hover:bg-emerald-50'
                    }`}
                  >
                    <MessageCircleHeart className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-num">2</span>
                    <span className="hidden sm:inline">{t('संवाद', 'Samvad')}</span>
                  </button>
                )}
                {onOpenVajraSetu && (
                  <button
                    type="button"
                    onClick={onOpenVajraSetu}
                    title={t('ऐप 3: वज्रसेतु', 'App 3: VajraSetu')}
                    className={`flex items-center justify-center gap-1 min-h-[32px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isVajraActive
                        ? 'bg-[#4C0519] text-[#F5D37A] ring-1 ring-[#D4A13E]/60 shadow-sm'
                        : 'text-[#4C0519] hover:bg-amber-50'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full overflow-hidden ring-1 ring-[#D4A13E] bg-[#1a0208] shrink-0 flex items-center justify-center">
                      <img
                        src={vajraSetuLogo}
                        alt=""
                        className="w-full h-full object-cover scale-[1.08]"
                      />
                    </span>
                    <span className="font-mono-num">3</span>
                    <span className="hidden md:inline">{t('वज्रसेतु', 'VajraSetu')}</span>
                  </button>
                )}
              </div>
            )}

            {!isSpecialApp && (
              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                aria-label="Search videos"
                style={{ color: 'var(--dd-text, #4C0519)' }}
                className="md:hidden w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/20 transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {/* Live City Weather Widget */}
            <button
              type="button"
              onClick={onOpenWeather}
              title={
                weather.isLive
                  ? `Live Weather (${weather.updatedAt}) — tap for GPS & forecast`
                  : 'Live Weather — tap for GPS & forecast'
              }
              className={`${
                isSpecialApp ? 'hidden md:flex' : 'hidden sm:flex'
              } items-center gap-1.5 min-h-[34px] sm:min-h-[38px] px-2.5 py-1 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] border border-[#FDA4AF]/70 transition-colors text-left cursor-pointer shrink-0`}
            >
              <span className="relative shrink-0 flex items-center justify-center">
                {isWeatherLoading ? (
                  <RefreshCw className="w-4 h-4 text-[#BE123C] animate-spin" />
                ) : weather.iconUrl ? (
                  <img
                    src={weather.iconUrl}
                    alt={weather.condition}
                    className="w-4 h-4 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <WeatherIcon condition={weather.condition} className="w-4 h-4" />
                )}
                {weather.isLive && !isWeatherLoading && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white animate-pulse"
                  />
                )}
              </span>
              <div className="leading-tight max-w-[110px]">
                <div className="text-[11px] font-bold text-[#4C0519] truncate">{weather.city}</div>
                <div className="font-mono-num text-[10px] font-semibold text-[#881337] whitespace-nowrap truncate">
                  {weather.tempC}°C {weather.condition}
                </div>
              </div>
            </button>

            {/* Android-Style Live Notification Shade Bell Button */}
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label={t('नोटिफिकेशन पैनल खोलें', 'Open Notifications')}
                title={t('सभी 3 ऐप्स के लाइव नोटिफिकेशन', 'All 3 Apps Live Notifications')}
                className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] border border-[#FDA4AF]/80 text-[#4C0519] transition-colors cursor-pointer shrink-0"
              >
                <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#BE123C]" />
                {unreadNotifCount > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E11D48] text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white shadow-xs">
                    {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                  </span>
                ) : (
                  notifEnabled && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white"
                    />
                  )
                )}
              </button>
            )}

            {/* Public App Guide, Do's/Don'ts & Screen Directory Button */}
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                aria-label={t('ऐप गाइड व सूचना खोलें', 'Open App Guide & Public Notice')}
                title={t('ऐप जानकारी, नियम (क्या करें / न करें) व सभी स्क्रीन', 'App Info, Rules & All Screens')}
                className="hidden sm:flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-[#78350F] transition-colors cursor-pointer shrink-0"
              >
                <BookOpenCheck className="w-4 h-4" />
              </button>
            )}

            {/* Unified Account, Profile ID, Dual Language & Notifications Sidebar Button */}
            <button
              type="button"
              onClick={onOpenAccountSidebar}
              aria-label={t('मेनू, प्रोफ़ाइल ID, भाषा व नोटिफिकेशन खोलें', 'Open Account, Language & Notifications Sidebar')}
              title={t('लॉगिन, प्रोफ़ाइल ID, भाषा व नोटिफिकेशन साइडबार', 'Login, Profile ID, Language & Notifications Sidebar')}
              className="relative flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-2 sm:px-2.5 py-1 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] text-white shadow-sm transition-colors cursor-pointer shrink-0"
            >
              {authUser?.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt="Profile"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-lg object-cover ring-1 ring-amber-300 shrink-0"
                />
              ) : (
                <Menu className="w-4 h-4 text-[#FDE047] shrink-0" />
              )}
              <span className="text-[11px] sm:text-xs font-extrabold whitespace-nowrap">
                {authUser ? t('मेनू', 'Menu') : t('लॉगिन / मेनू', 'Sign In')}
              </span>
              {notifEnabled && (
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-emerald-400 ring-1 ring-[#4C0519] shrink-0"
                />
              )}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
