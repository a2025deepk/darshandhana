import { Baby, BellRing, Bot, Clapperboard, Home, Image as ImageIcon, MessageCircleHeart, Music, Newspaper, Plus, ShoppingBag, User } from 'lucide-react';
import { useAppLanguage } from '../context/LanguageContext';
import { TabId } from '../types';

interface NavigationChromeProps {
  activeTab: TabId;
  uiVisible: boolean;
  navDockOpen: boolean;
  isOwnerAuthenticated: boolean;
  onSelectTab: (tab: TabId) => void;
  onToggleNavDock: () => void;
}

const MOBILE_NAV_ITEMS: Array<{
  id: TabId;
  hiLabel: string;
  enLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', hiLabel: 'होम', enLabel: 'Home', icon: Home },
  { id: 'samvad', hiLabel: 'संवाद', enLabel: 'Samvad', icon: MessageCircleHeart },
  { id: 'kids', hiLabel: 'किड्स', enLabel: 'Kids', icon: Baby },
  { id: 'shorts', hiLabel: 'शॉर्ट्स', enLabel: 'Shorts', icon: Clapperboard },
  { id: 'songs', hiLabel: 'गीत', enLabel: 'Songs', icon: Music },
  { id: 'news', hiLabel: 'न्यूज़', enLabel: 'News', icon: Newspaper },
  { id: 'reminders', hiLabel: 'रिमाइंडर', enLabel: 'Reminders', icon: BellRing },
  { id: 'wallpapers', hiLabel: 'वॉलपेपर', enLabel: 'Wallpapers', icon: ImageIcon },
  { id: 'create', hiLabel: 'बनाएं', enLabel: 'Create', icon: Plus },
  { id: 'shop', hiLabel: 'दुकान', enLabel: 'Shop', icon: ShoppingBag },
  { id: 'profile', hiLabel: 'चैनल', enLabel: 'Channel', icon: User },
];

export function NavigationChrome({
  activeTab,
  uiVisible,
  navDockOpen,
  onSelectTab,
  onToggleNavDock,
}: NavigationChromeProps) {
  const { lang, t } = useAppLanguage();
  const desktopNavItems = MOBILE_NAV_ITEMS;
  const showButtons = uiVisible && navDockOpen;

  return (
    <>
      {/* Desktop Left Navigation Rail (toggles smoothly via Robot button!) */}
      <aside
        aria-hidden={!showButtons}
        style={{ backgroundColor: 'color-mix(in srgb, var(--dd-surface, #FFF3F5) 95%, transparent)' }}
        className={`hidden lg:flex fixed top-20 left-5 bottom-5 z-30 w-52 flex-col justify-between rounded-3xl backdrop-blur-md border border-black/10 shadow-[0_12px_28px_rgba(0,0,0,0.1)] p-3.5 transition-all duration-200 ease-out ${
          showButtons
            ? 'opacity-100 translate-x-0 pointer-events-auto'
            : 'opacity-0 -translate-x-full pointer-events-none'
        }`}
      >
        <nav className="space-y-1.5" aria-label="Main navigation">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isCreate = item.id === 'create';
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
                className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'text-white shadow-sm'
                    : isCreate
                      ? 'bg-white/10 hover:bg-white/15'
                      : 'opacity-85 hover:opacity-100 hover:bg-white/10'
                }`}
              >
                <span
                  style={isCreate && !isActive ? { backgroundColor: 'var(--dd-accent, #E11D48)' } : undefined}
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    isCreate && !isActive ? 'text-white' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span>{lang === 'hi' ? item.hiLabel : item.enLabel}</span>
              </button>
            );
          })}
        </nav>

        <div className="rounded-2xl bg-[#FFF8F9] border border-[#FECDD3] p-3.5 text-xs text-[#7A1B35] leading-relaxed">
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

      {/* Mobile & Tablet Unified Robot Dock: All 5 Bottom Buttons tuck cleanly inside the Robot Button! */}
      <nav
        aria-label="Mobile navigation"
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
          {/* Horizontally Scrollable Bottom Navigation Buttons: Home, Shorts, Songs, Create, Shop, Channel */}
          {showButtons && (
            <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth touch-pan-x snap-x px-1">
              {MOBILE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const isCreate = item.id === 'create';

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
                    ) : (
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

          {/* Master Robot Toggle Button: pinned cleanly on right edge while tabs scroll */}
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
                backgroundColor: showButtons ? '#4C0519' : 'var(--dd-accent, #E11D48)',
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
          backgroundColor: showButtons ? '#4C0519' : 'var(--dd-accent, #E11D48)',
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
