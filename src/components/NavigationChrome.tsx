import { Clapperboard, Home, Plus, ShoppingBag, User } from 'lucide-react';
import { TabId } from '../types';

interface NavigationChromeProps {
  activeTab: TabId;
  uiVisible: boolean;
  isOwnerAuthenticated: boolean;
  onSelectTab: (tab: TabId) => void;
}

const MOBILE_NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'shorts', label: 'Shorts', icon: Clapperboard },
  { id: 'create', label: 'Create', icon: Plus },
  { id: 'shop', label: 'Shop', icon: ShoppingBag },
  { id: 'profile', label: 'Channel', icon: User },
];

export function NavigationChrome({
  activeTab,
  uiVisible,
  onSelectTab,
}: NavigationChromeProps) {
  const desktopNavItems = MOBILE_NAV_ITEMS;

  return (
    <>
      {/* Desktop Left Navigation Rail */}
      <aside
        aria-hidden={!uiVisible}
        style={{ backgroundColor: 'color-mix(in srgb, var(--dd-surface, #FFF3F5) 95%, transparent)' }}
        className={`hidden lg:flex fixed top-20 left-5 bottom-5 z-30 w-52 flex-col justify-between rounded-3xl backdrop-blur-md border border-black/10 shadow-[0_12px_28px_rgba(0,0,0,0.1)] p-3.5 transition-all duration-200 ease-out ${
          uiVisible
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
                style={isActive ? { backgroundColor: 'var(--dd-accent, #E11D48)' } : undefined}
                className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'text-white shadow-sm'
                    : isCreate
                      ? 'bg-black/5 text-[#4C0519] hover:bg-black/10'
                      : 'text-[#6B122B] hover:bg-black/5'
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
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="rounded-2xl bg-[#FFF8F9] border border-[#FECDD3] p-3.5 text-xs text-[#7A1B35] leading-relaxed">
          <p className="font-display font-bold text-[#4C0519] mb-1">Clean Screen Mode</p>
          <p>
            <strong className="text-[#BE123C]">1 Tap</strong> hides all buttons (video keeps playing).{' '}
            <strong className="text-[#BE123C]">2 Taps</strong> restores buttons.
          </p>
        </div>
      </aside>

      {/* Mobile & Tablet Fixed Floating Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        aria-hidden={!uiVisible}
        className={`lg:hidden fixed bottom-2.5 left-3 right-3 z-40 transition-all duration-200 ease-out ${
          uiVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-[120%] pointer-events-none'
        }`}
      >
        <div
          style={{ backgroundColor: 'color-mix(in srgb, var(--dd-surface, #FFF3F5) 95%, transparent)' }}
          className="mx-auto max-w-md rounded-2xl backdrop-blur-md border border-black/10 shadow-[0_10px_28px_rgba(0,0,0,0.16)] grid grid-cols-5 items-center h-16 px-1"
        >
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isCreate = item.id === 'create';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 cursor-pointer group"
              >
                {isCreate ? (
                  <span
                    style={{ backgroundColor: 'var(--dd-accent, #E11D48)' }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform group-active:scale-95 text-white ${
                      isActive ? 'shadow-md ring-2 ring-black/20' : 'shadow-sm'
                    }`}
                  >
                    <Icon className="w-5 h-5 stroke-[2.5]" />
                  </span>
                ) : (
                  <Icon
                    style={isActive ? { color: 'var(--dd-accent, #E11D48)' } : undefined}
                    className={`w-5 h-5 transition-colors ${
                      isActive
                        ? 'stroke-[2.4]'
                        : 'text-[#6B122B] stroke-[2]'
                    }`}
                  />
                )}
                <span
                  style={isActive ? { color: 'var(--dd-accent, #E11D48)' } : undefined}
                  className={`text-[10px] font-bold tracking-tight whitespace-nowrap ${
                    isActive ? '' : 'text-[#6B122B]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
