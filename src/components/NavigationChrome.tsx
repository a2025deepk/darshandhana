import {
  Baby,
  Bell,
  BookmarkCheck,
  BookOpenCheck,
  Bot,
  Clapperboard,
  Crown,
  Film,
  Home,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Megaphone,
  MessageCircleHeart,
  Music,
  Newspaper,
  Plus,
  Settings,
  ShoppingBag,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import darshanDualAppLogo from '../assets/images/darshan_dual_app_logo_1797351566415.jpg';
import vajraSetuLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import { SamvadSectionId, TabId, VajraSectionId } from '../types';

interface NavigationChromeProps {
  activeTab: TabId;
  uiVisible: boolean;
  navDockOpen: boolean;
  isOwnerAuthenticated: boolean;
  unreadNotifCount?: number;
  samvadSection?: SamvadSectionId;
  vajraSection?: VajraSectionId;
  onSelectTab: (tab: TabId) => void;
  onSelectSamvadSection?: (section: SamvadSectionId) => void;
  onSelectVajraSection?: (section: VajraSectionId) => void;
  onToggleNavDock: () => void;
}

const HOME_NAV_ITEMS: Array<{
  id: TabId;
  hiLabel: string;
  enLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', hiLabel: '1 · दर्शनधना', enLabel: '1 · Darshan', icon: Home },
  { id: 'samvad', hiLabel: '2 · संवाद', enLabel: '2 · Samvad', icon: MessageCircleHeart },
  { id: 'vajrasetu', hiLabel: '3 · वज्रसेतु', enLabel: '3 · VajraSetu', icon: Megaphone },
  { id: 'kids', hiLabel: 'किड्स', enLabel: 'Kids', icon: Baby },
  { id: 'shorts', hiLabel: 'शॉर्ट्स', enLabel: 'Shorts', icon: Clapperboard },
  { id: 'songs', hiLabel: 'गीत', enLabel: 'Songs', icon: Music },
  { id: 'news', hiLabel: 'न्यूज़', enLabel: 'News', icon: Newspaper },
  { id: 'wallpapers', hiLabel: 'वॉलपेपर', enLabel: 'Wallpapers', icon: ImageIcon },
  { id: 'create', hiLabel: 'बनाएं', enLabel: 'Create', icon: Plus },
  { id: 'shop', hiLabel: 'दुकान', enLabel: 'Shop', icon: ShoppingBag },
  { id: 'notifications', hiLabel: 'अलर्ट्स', enLabel: 'Alerts', icon: Bell },
  { id: 'guide', hiLabel: 'गाइड / नियम', enLabel: 'App Guide', icon: BookOpenCheck },
  { id: 'profile', hiLabel: 'चैनल', enLabel: 'Channel', icon: User },
];

const SAMVAD_NAV_ITEMS: Array<{
  id: 'home' | 'vajrasetu' | 'notifications' | 'guide' | SamvadSectionId;
  hiLabel: string;
  enLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', hiLabel: '1 · होम', enLabel: '1 · Home', icon: Home },
  { id: 'chats', hiLabel: '2 · चैट्स', enLabel: '2 · Chats', icon: MessageCircleHeart },
  { id: 'vajrasetu', hiLabel: '3 · वज्रसेतु', enLabel: '3 · VajraSetu', icon: Megaphone },
  { id: 'moments', hiLabel: 'मोमेंट्स', enLabel: 'Moments', icon: Sparkles },
  { id: 'cards', hiLabel: 'कार्ड्स', enLabel: 'Cards', icon: Crown },
  { id: 'rooms', hiLabel: 'सीक्रेट रूम', enLabel: 'Rooms', icon: KeyRound },
  { id: 'notes', hiLabel: 'क्लाउड', enLabel: 'Cloud', icon: BookmarkCheck },
  { id: 'locked', hiLabel: 'लॉक्ड', enLabel: 'Locked', icon: Lock },
  { id: 'notifications', hiLabel: 'अलर्ट्स', enLabel: 'Alerts', icon: Bell },
  { id: 'guide', hiLabel: 'गाइड', enLabel: 'Guide', icon: BookOpenCheck },
];

const VAJRA_NAV_ITEMS: Array<{
  id: 'home' | 'samvad' | 'notifications' | 'guide' | VajraSectionId;
  hiLabel: string;
  enLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', hiLabel: '1 · दर्शनधना', enLabel: '1 · Darshan', icon: Home },
  { id: 'samvad', hiLabel: '2 · संवाद', enLabel: '2 · Samvad', icon: MessageCircleHeart },
  { id: 'channels', hiLabel: '3 · चैट्स / चैनल्स', enLabel: '3 · Chats', icon: Megaphone },
  { id: 'contacts', hiLabel: 'कॉन्टैक्ट्स', enLabel: 'Contacts', icon: Users },
  { id: 'settings', hiLabel: 'सेटिंग्स', enLabel: 'Settings', icon: Settings },
  { id: 'profile', hiLabel: 'प्रोफ़ाइल', enLabel: 'Profile', icon: User },
  { id: 'vault', hiLabel: 'मीडिया वॉल्ट', enLabel: 'Media Vault', icon: Film },
  { id: 'cloud', hiLabel: 'वज्र क्लाउड', enLabel: 'Vajra Cloud', icon: BookmarkCheck },
  { id: 'notifications', hiLabel: 'अलर्ट्स', enLabel: 'Alerts', icon: Bell },
  { id: 'guide', hiLabel: 'गाइड', enLabel: 'Guide', icon: BookOpenCheck },
];

export function NavigationChrome({
  activeTab,
  uiVisible,
  navDockOpen,
  unreadNotifCount = 0,
  samvadSection = 'chats',
  vajraSection = 'channels',
  onSelectTab,
  onSelectSamvadSection,
  onSelectVajraSection,
  onToggleNavDock,
}: NavigationChromeProps) {
  const { lang, t } = useAppLanguage();
  const isSamvadMode = activeTab === 'samvad';
  const isVajraMode = activeTab === 'vajrasetu';
  const showButtons = uiVisible && navDockOpen;

  const handleSamvadNavClick = (
    id: 'home' | 'vajrasetu' | 'notifications' | 'guide' | SamvadSectionId
  ) => {
    if (id === 'home' || id === 'vajrasetu' || id === 'notifications' || id === 'guide') {
      onSelectTab(id);
      return;
    }
    onSelectSamvadSection?.(id);
  };

  const handleVajraNavClick = (
    id: 'home' | 'samvad' | 'notifications' | 'guide' | VajraSectionId
  ) => {
    if (id === 'home' || id === 'samvad' || id === 'notifications' || id === 'guide') {
      onSelectTab(id);
      return;
    }
    onSelectVajraSection?.(id);
  };

  return (
    <>
      {/* Desktop Left Navigation Rail (switches seamlessly across 1 · Darshan, 2 · Samvad, 3 · VajraSetu) */}
      <aside
        aria-hidden={!showButtons}
        style={{ backgroundColor: 'color-mix(in srgb, var(--dd-surface, #FFF3F5) 95%, transparent)' }}
        className={`hidden lg:flex fixed top-20 left-5 bottom-5 z-30 w-52 flex-col justify-between rounded-3xl backdrop-blur-md border border-black/10 shadow-[0_12px_28px_rgba(0,0,0,0.1)] p-3.5 transition-all duration-200 ease-out ${
          showButtons
            ? 'opacity-100 translate-x-0 pointer-events-auto'
            : 'opacity-0 -translate-x-full pointer-events-none'
        }`}
      >
        <div className="space-y-2 overflow-y-auto no-scrollbar pr-0.5">
          {isSamvadMode && (
            <div className="px-3 py-2 rounded-2xl bg-gradient-to-r from-[#2D0312] via-[#4C0519] to-emerald-900 text-white flex items-center gap-2.5 shadow-sm border border-[#D4A13E]/30">
              <span className="relative w-8 h-8 rounded-full overflow-hidden ring-2 ring-[#F5D37A] bg-[#1a0208] shrink-0 flex items-center justify-center">
                <MessageCircleHeart className="w-4 h-4 text-emerald-300" />
              </span>
              <div className="min-w-0 leading-tight">
                <div className="font-display text-xs font-extrabold truncate text-[#F5D37A]">2 · DarshanSamvad</div>
                <div className="text-[10px] text-emerald-100 truncate">
                  {t('चैट्स, कॉन्टैक्ट्स व मोमेंट्स', 'Contacts, Chats & Moments')}
                </div>
              </div>
            </div>
          )}

          {isVajraMode && (
            <div className="px-3 py-2 rounded-2xl bg-gradient-to-r from-[#160208] via-[#4C0519] to-[#78350F] text-white flex items-center gap-2.5 shadow-sm border border-[#F5D37A]/40">
              <span className="relative w-8 h-8 rounded-full overflow-hidden ring-2 ring-[#F5D37A] bg-[#1a0208] shrink-0">
                <img
                  src={vajraSetuLogo}
                  alt="VajraSetu Logo"
                  className="w-full h-full object-cover scale-[1.08]"
                />
              </span>
              <div className="min-w-0 leading-tight">
                <div className="font-display text-xs font-extrabold truncate text-[#F5D37A]">3 · VajraSetu</div>
                <div className="text-[10px] text-amber-100 truncate">
                  {t('ब्रॉडकास्ट चैनल्स व वॉल्ट', 'Broadcast Channels & Vault')}
                </div>
              </div>
            </div>
          )}

          <nav
            className="space-y-1"
            aria-label={
              isVajraMode
                ? 'VajraSetu navigation'
                : isSamvadMode
                  ? 'Samvad navigation'
                  : 'Main navigation'
            }
          >
            {isVajraMode
              ? VAJRA_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isHomeOrSamvad = item.id === 'home' || item.id === 'samvad';
                  const isGlobalTab = isHomeOrSamvad || item.id === 'notifications' || item.id === 'guide';
                  const isActive = !isGlobalTab && vajraSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleVajraNavClick(item.id)}
                      style={
                        isActive
                          ? { backgroundColor: '#4C0519', color: '#F5D37A' }
                          : { color: 'var(--dd-text, #4C0519)' }
                      }
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'shadow-sm ring-1 ring-[#D4A13E]/60'
                          : isHomeOrSamvad
                            ? 'bg-[#FFE4E8]/80 text-[#881337] hover:bg-[#FECDD3]/80 border border-[#FDA4AF]/60 mb-1'
                            : 'opacity-85 hover:opacity-100 hover:bg-amber-50'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-full flex items-center justify-center shrink-0">
                          {item.id === 'home' ? (
                            <span className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-[#E11D48]">
                              <img
                                src={darshanDualAppLogo}
                                alt="App 1"
                                className="w-full h-full object-cover scale-[1.08]"
                              />
                            </span>
                          ) : (
                            <Icon className="w-4 h-4" />
                          )}
                        </span>
                        <span className="truncate">{t(item.hiLabel, item.enLabel)}</span>
                      </span>
                      {item.id === 'notifications' && unreadNotifCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[10px] font-black shrink-0">
                          {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                        </span>
                      )}
                    </button>
                  );
                })
              : isSamvadMode
                ? SAMVAD_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isCrossApp = item.id === 'home' || item.id === 'vajrasetu';
                    const isGlobalTab = isCrossApp || item.id === 'notifications' || item.id === 'guide';
                    const isActive = !isGlobalTab && samvadSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSamvadNavClick(item.id)}
                        style={
                          isActive
                            ? { backgroundColor: '#047857' }
                            : { color: 'var(--dd-text, #4C0519)' }
                        }
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'text-white shadow-sm'
                            : isCrossApp
                              ? 'bg-[#FFE4E8]/80 text-[#881337] hover:bg-[#FECDD3]/80 border border-[#FDA4AF]/60 mb-1'
                              : 'opacity-85 hover:opacity-100 hover:bg-emerald-50'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-full flex items-center justify-center shrink-0">
                            {item.id === 'home' ? (
                              <span className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-[#E11D48]">
                                <img
                                  src={darshanDualAppLogo}
                                  alt="App 1"
                                  className="w-full h-full object-cover scale-[1.08]"
                                />
                              </span>
                            ) : item.id === 'vajrasetu' ? (
                              <span className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-[#D4A13E]">
                                <img
                                  src={vajraSetuLogo}
                                  alt="App 3"
                                  className="w-full h-full object-cover scale-[1.08]"
                                />
                              </span>
                            ) : (
                              <Icon className="w-4 h-4" />
                            )}
                          </span>
                          <span className="truncate">{t(item.hiLabel, item.enLabel)}</span>
                        </span>
                        {item.id === 'notifications' && unreadNotifCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[10px] font-black shrink-0">
                            {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                          </span>
                        )}
                      </button>
                    );
                  })
                : HOME_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const isCreate = item.id === 'create';
                    const isVajraBtn = item.id === 'vajrasetu';
                    const isHomeLogoBtn = item.id === 'home';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectTab(item.id)}
                        style={
                          isActive
                            ? { backgroundColor: 'var(--dd-accent, #E11D48)' }
                            : { color: 'var(--dd-text, #FFF1F2)' }
                        }
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'text-white shadow-sm'
                            : isCreate
                              ? 'bg-white/10 hover:bg-white/15'
                              : 'opacity-85 hover:opacity-100 hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-3.5 min-w-0">
                          <span
                            style={
                              isCreate && !isActive
                                ? { backgroundColor: 'var(--dd-accent, #E11D48)' }
                                : undefined
                            }
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                              isCreate && !isActive ? 'text-white' : ''
                            }`}
                          >
                            {isVajraBtn || isHomeLogoBtn ? (
                              <span className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-amber-300 bg-[#1a0208]">
                                <img
                                  src={isVajraBtn ? vajraSetuLogo : darshanDualAppLogo}
                                  alt=""
                                  className="w-full h-full object-cover scale-[1.08]"
                                />
                              </span>
                            ) : (
                              <Icon className="w-5 h-5" />
                            )}
                          </span>
                          <span className="truncate">{t(item.hiLabel, item.enLabel)}</span>
                        </span>
                        {item.id === 'notifications' && unreadNotifCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[10px] font-black shrink-0">
                            {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
          </nav>
        </div>

        <div className="rounded-2xl bg-[#FFF8F9] border border-[#FECDD3] p-3 text-xs text-[#7A1B35] leading-relaxed shrink-0 mt-2">
          <p className="font-display font-bold text-[#4C0519] mb-1">
            {t('रोबोट बटन', 'Robot Button')}
          </p>
          <p>
            {t(
              'नीचे दाईं ओर रोबोट बटन 1 बार दबाने पर सारे बटन छिप जाएंगे, दोबारा दबाने पर वापस आ जाएंगे।',
              'Tap the bottom-right Robot button once to hide navigation buttons, and tap again to bring them back.'
            )}
          </p>
        </div>
      </aside>

      {/* Mobile & Tablet Unified Robot Dock */}
      <nav
        aria-label={isVajraMode ? 'VajraSetu mobile navigation' : isSamvadMode ? 'Samvad mobile navigation' : 'Mobile navigation'}
        data-robot-dock="true"
        className="lg:hidden fixed bottom-3 left-2.5 right-2.5 z-40 pointer-events-none flex items-center justify-end"
      >
        <div
          style={{
            backgroundColor: showButtons
              ? 'color-mix(in srgb, var(--dd-surface, #FFF3F5) 96%, transparent)'
              : 'transparent',
          }}
          className={`pointer-events-auto flex items-center justify-end transition-all duration-200 ease-out ${
            showButtons
              ? 'w-full max-w-md mx-auto rounded-2xl backdrop-blur-md border border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.38)] h-16 pl-1 pr-1.5 gap-0.5'
              : 'w-auto ml-auto rounded-full'
          }`}
        >
          {showButtons && (
            <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth touch-pan-x snap-x px-1">
              {isVajraMode
                ? VAJRA_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isCrossApp = item.id === 'home' || item.id === 'samvad';
                    const isActive = !isCrossApp && vajraSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleVajraNavClick(item.id)}
                        className={`shrink-0 snap-start flex flex-col items-center justify-center min-w-[60px] min-h-[48px] px-2 py-1 rounded-xl gap-0.5 cursor-pointer group transition-colors ${
                          isActive
                            ? 'bg-[#4C0519] text-[#F5D37A] shadow-sm'
                            : isCrossApp
                              ? 'bg-[#FFE4E8]/85 text-[#881337] border border-[#FDA4AF]/70'
                              : 'hover:bg-amber-50'
                        }`}
                      >
                        {item.id === 'home' ? (
                          <span className="w-5 h-5 rounded-full overflow-hidden ring-1 ring-amber-300 bg-[#1a0208] shrink-0">
                            <img src={darshanDualAppLogo} alt="" className="w-full h-full object-cover scale-[1.08]" />
                          </span>
                        ) : item.id === 'channels' ? (
                          <span className="w-5 h-5 rounded-full overflow-hidden ring-1 ring-[#D4A13E] bg-[#1a0208] shrink-0">
                            <img src={vajraSetuLogo} alt="" className="w-full h-full object-cover scale-[1.08]" />
                          </span>
                        ) : (
                          <span className="relative">
                            <Icon
                              style={isActive ? undefined : { color: 'var(--dd-text, #4C0519)' }}
                              className={`w-5 h-5 ${isActive ? 'text-[#F5D37A] stroke-[2.4]' : 'opacity-85 stroke-[2]'}`}
                            />
                            {item.id === 'notifications' && unreadNotifCount > 0 && (
                              <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#E11D48] ring-1 ring-white" />
                            )}
                          </span>
                        )}
                        <span
                          style={isActive || isCrossApp ? undefined : { color: 'var(--dd-text, #4C0519)' }}
                          className={`text-[10px] font-bold tracking-tight whitespace-nowrap ${
                            isActive ? 'text-[#F5D37A]' : 'opacity-85'
                          }`}
                        >
                          {lang === 'hi' ? item.hiLabel : item.enLabel}
                        </span>
                      </button>
                    );
                  })
                : isSamvadMode
                  ? SAMVAD_NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isCrossApp = item.id === 'home' || item.id === 'vajrasetu';
                      const isActive = !isCrossApp && samvadSection === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSamvadNavClick(item.id)}
                          className={`shrink-0 snap-start flex flex-col items-center justify-center min-w-[58px] min-h-[48px] px-2 py-1 rounded-xl gap-0.5 cursor-pointer group transition-colors ${
                            isActive
                              ? 'bg-emerald-700 text-white shadow-sm'
                              : isCrossApp
                                ? 'bg-[#FFE4E8]/85 text-[#881337] border border-[#FDA4AF]/70'
                                : 'hover:bg-white/15'
                          }`}
                        >
                          {item.id === 'home' || item.id === 'vajrasetu' ? (
                            <span className="w-5 h-5 rounded-full overflow-hidden ring-1 ring-amber-300 bg-[#1a0208] shrink-0">
                              <img
                                src={item.id === 'vajrasetu' ? vajraSetuLogo : darshanDualAppLogo}
                                alt=""
                                className="w-full h-full object-cover scale-[1.08]"
                              />
                            </span>
                          ) : (
                            <span className="relative">
                              <Icon
                                style={isActive ? undefined : { color: 'var(--dd-text, #4C0519)' }}
                                className={`w-5 h-5 transition-colors ${
                                  isActive ? 'text-white stroke-[2.4]' : 'opacity-85 stroke-[2]'
                                }`}
                              />
                              {item.id === 'notifications' && unreadNotifCount > 0 && (
                                <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#E11D48] ring-1 ring-white" />
                              )}
                            </span>
                          )}
                          <span
                            style={isActive || isCrossApp ? undefined : { color: 'var(--dd-text, #4C0519)' }}
                            className={`text-[10px] font-bold tracking-tight whitespace-nowrap ${
                              isActive ? 'text-white' : 'opacity-85'
                            }`}
                          >
                            {lang === 'hi' ? item.hiLabel : item.enLabel}
                          </span>
                        </button>
                      );
                    })
                  : HOME_NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      const isCreate = item.id === 'create';
                      const isVajraBtn = item.id === 'vajrasetu';
                      const isHomeLogoBtn = item.id === 'home';

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectTab(item.id)}
                          className={`shrink-0 snap-start flex flex-col items-center justify-center min-w-[58px] min-h-[48px] px-2 py-1 rounded-xl gap-0.5 cursor-pointer group transition-colors ${
                            isActive && !isCreate ? 'bg-white/10' : 'hover:bg-white/10'
                          }`}
                        >
                          {isCreate ? (
                            <span
                              style={{ backgroundColor: 'var(--dd-accent, #E11D48)' }}
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform group-active:scale-95 text-white ${
                                isActive ? 'shadow-md ring-2 ring-white/40' : 'shadow-sm'
                              }`}
                            >
                              <Icon className="w-4 h-4 stroke-[2.5]" />
                            </span>
                          ) : isVajraBtn || isHomeLogoBtn ? (
                            <span
                              className={`w-6 h-6 rounded-full overflow-hidden bg-[#1a0208] shrink-0 ${
                                isActive ? 'ring-2 ring-amber-300' : 'ring-1 ring-amber-300/75'
                              }`}
                            >
                              <img
                                src={isVajraBtn ? vajraSetuLogo : darshanDualAppLogo}
                                alt=""
                                className="w-full h-full object-cover scale-[1.08]"
                              />
                            </span>
                          ) : (
                            <span className="relative">
                              <Icon
                                style={{
                                  color: isActive
                                    ? 'var(--dd-accent, #E11D48)'
                                    : 'var(--dd-text, #FFF1F2)',
                                }}
                                className={`w-5 h-5 transition-colors ${
                                  isActive ? 'stroke-[2.4]' : 'opacity-80 stroke-[2]'
                                }`}
                              />
                              {item.id === 'notifications' && unreadNotifCount > 0 && (
                                <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#E11D48] ring-1 ring-white" />
                              )}
                            </span>
                          )}
                          <span
                            style={{
                              color: isActive
                                ? 'var(--dd-accent, #E11D48)'
                                : 'var(--dd-text, #FFF1F2)',
                            }}
                            className={`text-[10px] font-bold tracking-tight whitespace-nowrap ${
                              isActive ? '' : 'opacity-80'
                            }`}
                          >
                            {lang === 'hi' ? item.hiLabel : item.enLabel}
                          </span>
                        </button>
                      );
                    })}
            </div>
          )}

          {/* Master Robot Toggle Button */}
          <div className={showButtons ? 'shrink-0 pl-1.5 border-l border-black/10' : 'shrink-0'}>
            <button
              type="button"
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                onToggleNavDock();
              }}
              aria-label={showButtons ? 'Hide buttons' : 'Show buttons'}
              title={showButtons ? t('बटन छुपाएं', 'Hide buttons') : t('बटन वापस लाएं', 'Show buttons')}
              style={{
                backgroundColor: showButtons
                  ? isSamvadMode
                    ? '#064E3B'
                    : '#4C0519'
                  : isSamvadMode
                    ? '#047857'
                    : 'var(--dd-accent, #E11D48)',
              }}
              className={`shrink-0 flex flex-col items-center justify-center text-white shadow-[0_8px_22px_rgba(0,0,0,0.3)] border-2 border-white/85 active:scale-90 transition-all duration-200 cursor-pointer ${
                showButtons
                  ? 'w-12 h-12 rounded-xl'
                  : 'w-13 h-13 rounded-full ring-4 ring-black/15'
              }`}
            >
              <Bot className={showButtons ? 'w-5 h-5' : 'w-6 h-6'} />
              <span className="text-[8px] font-extrabold leading-none mt-0.5 tracking-tight">
                {showButtons ? t('छुपाएं', 'Hide') : t('मेनू', 'Menu')}
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Desktop Floating Robot Toggle Button (bottom-right) */}
      <button
        type="button"
        data-robot-dock="true"
        data-interactive="true"
        onClick={(e) => {
          e.stopPropagation();
          onToggleNavDock();
        }}
        aria-label={showButtons ? 'Hide navigation buttons' : 'Show navigation buttons'}
        title={showButtons ? t('बटन छुपाएं', 'Hide buttons') : t('बटन वापस लाएं', 'Show buttons')}
        style={{
          backgroundColor: showButtons
            ? isSamvadMode
              ? '#064E3B'
              : '#4C0519'
            : isSamvadMode
              ? '#047857'
              : 'var(--dd-accent, #E11D48)',
        }}
        className="hidden lg:flex fixed bottom-5 right-5 z-40 w-13 h-13 rounded-full text-white border-2 border-white/85 shadow-[0_10px_26px_rgba(0,0,0,0.28)] flex-col items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <Bot className="w-6 h-6" />
        <span className="text-[8px] font-extrabold leading-none mt-0.5">
          {showButtons ? t('छुपाएं', 'Hide') : t('मेनू', 'Menu')}
        </span>
      </button>
    </>
  );
}
