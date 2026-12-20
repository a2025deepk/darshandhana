import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  ExternalLink,
  Film,
  Image as ImageIcon,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAppLanguage } from '../context/LanguageContext';
const darshanLogo = '/assets/darshandhana-logo-512.png?v=2';
import {
  AppSectionKey,
  NotificationHistoryItem,
  PerAppNotifPrefs,
  TabId,
} from '../types';
import { SystemNotifPermission } from '../services/pushNotifications';

interface NotificationCenterViewProps {
  history: NotificationHistoryItem[];
  prefs: PerAppNotifPrefs;
  sysPermission: SystemNotifPermission;
  onTogglePref: (key: keyof PerAppNotifPrefs) => void;
  onEnableSystemAlerts: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onNavigateTab: (tab: TabId, url?: string) => void;
  onTriggerTestNotification: () => void;
  onTriggerBackgroundTest?: () => void;
}

const APP_META: Record<
  AppSectionKey,
  {
    nameHi: string;
    nameEn: string;
    badgeBg: string;
    iconBg: string;
    logo: string;
    defaultTab: TabId;
  }
> = {
  darshandhana: {
    nameHi: '1 · दर्शनधना',
    nameEn: '1 · DarshanDhana',
    badgeBg: 'bg-rose-500/20 text-rose-200 border-rose-400/35',
    iconBg: 'from-rose-600 to-amber-500',
    logo: darshanLogo,
    defaultTab: 'home',
  },
  samvad: {
    nameHi: '2 · दर्शनसंवाद',
    nameEn: '2 · DarshanSamvad',
    badgeBg: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
    iconBg: 'from-emerald-600 to-teal-500',
    logo: darshanLogo,
    defaultTab: 'samvad',
  },
};

function formatRelativeAgo(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d`;
}

function parseTabFromUrl(url?: string, fallback: TabId = 'home'): TabId {
  if (!url) return fallback;
  try {
    const parsed = new URL(url, 'https://darshandhana.app');
    const tab = parsed.searchParams.get('tab') as TabId | null;
    if (tab) return tab;
  } catch {
    // ignore
  }
  return fallback;
}

export const NotificationCenterView: React.FC<NotificationCenterViewProps> = ({
  history,
  prefs,
  sysPermission,
  onTogglePref,
  onEnableSystemAlerts,
  onMarkRead,
  onMarkAllRead,
  onClearAll,
  onNavigateTab,
  onTriggerTestNotification,
  onTriggerBackgroundTest,
}) => {
  const { t } = useAppLanguage();
  const [filterApp, setFilterApp] = useState<'all' | AppSectionKey>('all');

  const counts = useMemo(
    () => ({
      all: history.length,
      unread: history.filter((h) => !h.read).length,
      darshandhana: history.filter((h) => h.app === 'darshandhana').length,
      samvad: history.filter((h) => h.app === 'samvad').length,
    }),
    [history]
  );

  const visibleItems = useMemo(
    () =>
      filterApp === 'all' ? history : history.filter((item) => item.app === filterApp),
    [history, filterApp]
  );

  return (
    <div className="mx-auto max-w-4xl px-3 sm:px-6 pb-28 pt-2">
      {/* Android Shade Inspired Royal Dark Notification Container */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1C0A10] via-[#2B0C18] to-[#16080E] p-4 sm:p-6 text-white shadow-2xl border border-amber-400/25">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-[#2E050E] shadow-lg">
              <BellRing className="h-6 w-6" />
              {counts.unread > 0 && (
                <span className="absolute -right-1.5 -top-1.5 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black text-emerald-950 shadow">
                  {counts.unread}
                </span>
              )}
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-black text-white">
                {t('लाइव नोटिफिकेशन सेंटर', 'Live Notification Shade')}
              </h1>
              <p className="text-[11px] font-bold text-amber-200/90">
                {t(
                  'दोनों ऐप्स की हर गतिविधि (Like · Subscribe · Comment · Upload · Chat · Approve/Reject)',
                  'Every activity across both Apps (Like · Subscribe · Comment · Upload · Chat · Approve/Reject)'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sysPermission === 'granted' ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/50 px-3 py-2 text-[11px] font-black text-emerald-200">
                <BellRing className="h-3.5 w-3.5 text-emerald-300" />
                {t('ऐप के बाहर Push चालू है ✓', 'Outside-App Push ON ✓')}
              </span>
            ) : sysPermission !== 'unsupported' ? (
              <button
                type="button"
                onClick={onEnableSystemAlerts}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-[11px] font-black text-amber-950 shadow hover:bg-amber-300 cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" />
                {t('ऐप के बाहर Push चालू करें', 'Enable Outside-App Push')}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onTriggerTestNotification}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-[11px] font-black text-amber-100 hover:bg-white/20 border border-white/15 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {t('टेस्ट अलर्ट', 'Test Alert')}
            </button>
            {onTriggerBackgroundTest && (
              <button
                type="button"
                onClick={onTriggerBackgroundTest}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#9333EA] px-3 py-2 text-[11px] font-black text-white shadow hover:brightness-110 cursor-pointer"
              >
                <BellRing className="h-3.5 w-3.5" />
                {t('5s बाद बाहर Push टेस्ट', '5s Outside-App Test')}
              </button>
            )}
          </div>
        </div>

        {sysPermission === 'denied' && (
          <div className="mt-3 rounded-2xl bg-rose-950/80 border border-rose-400/50 px-3.5 py-2.5 text-[11px] font-bold text-rose-100">
            {t(
              '⚠️ ब्राउज़र में नोटिफिकेशन Block है। ऊपर एड्रेस बार के 🔒 लॉक आइकन पर टैप करें → Permissions → Notifications को Allow करें।',
              '⚠️ Notifications are blocked in your browser. Tap the 🔒 icon in the address bar → Permissions → Set Notifications to Allow.'
            )}
          </div>
        )}

        {/* Per-App ON/OFF Notification Controls (1, 2 + Master) */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(
            [
              {
                key: 'master' as const,
                hi: 'मास्टर अलर्ट',
                en: 'Master Alerts',
                active: prefs.master,
              },
              {
                key: 'darshandhana' as const,
                hi: '1 · दर्शनधना',
                en: '1 · DarshanDhana',
                active: prefs.master && prefs.darshandhana,
              },
              {
                key: 'samvad' as const,
                hi: '2 · संवाद',
                en: '2 · Samvad',
                active: prefs.master && prefs.samvad,
              },
            ] as const
          ).map((ctrl) => (
            <button
              key={ctrl.key}
              type="button"
              onClick={() => onTogglePref(ctrl.key)}
              className={`flex items-center justify-between rounded-2xl px-3 py-2.5 text-left border transition-all ${
                ctrl.active
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                  : 'bg-white/5 border-white/10 text-rose-200/70'
              }`}
            >
              <div className="min-w-0 pr-2">
                <p className="text-[11px] font-black truncate">{t(ctrl.hi, ctrl.en)}</p>
                <p className="text-[9px] font-bold opacity-80">
                  {ctrl.active ? 'ON ✓' : 'OFF'}
                </p>
              </div>
              {ctrl.active ? (
                <Bell className="h-4 w-4 shrink-0 text-emerald-300" />
              ) : (
                <BellOff className="h-4 w-4 shrink-0 text-rose-300/60" />
              )}
            </button>
          ))}
        </div>

        {/* Filter & Bulk Actions Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all' as const, label: `${t('सभी', 'All')} (${counts.all})` },
                { id: 'darshandhana' as const, label: `1 · DarshanDhana (${counts.darshandhana})` },
                { id: 'samvad' as const, label: `2 · Samvad (${counts.samvad})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterApp(f.id)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-black transition-all ${
                  filterApp === f.id
                    ? 'bg-amber-400 text-amber-950 shadow'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {counts.unread > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] font-black text-emerald-200 hover:bg-white/15"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t('सभी पढ़ा हुआ करें', 'Mark All Read')}
              </button>
            )}
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 px-2.5 py-1.5 text-[10px] font-black text-rose-200 hover:bg-rose-500/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('साफ़ करें', 'Clear all')}
              </button>
            )}
          </div>
        </div>

        {/* Android-Style Stacked Notification Cards */}
        <div className="mt-4 space-y-2.5">
          {visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-10 text-center">
              <Bell className="mx-auto h-8 w-8 text-amber-300/60" />
              <p className="mt-2 text-sm font-black text-white">
                {t('अभी कोई नोटिफिकेशन नहीं है', 'No notifications yet')}
              </p>
              <p className="mt-1 text-xs font-bold text-white/65">
                {t(
                  'दोनों ऐप्स में कोई भी वीडियो, लाइक, सब्सक्राइब, कमेंट या चैट होते ही यहाँ और आपके फोन पर अलर्ट आएगा।',
                  'Every video, like, subscribe, comment or chat across both apps will drop live here and on your phone.'
                )}
              </p>
            </div>
          ) : (
            visibleItems.map((item) => {
              const meta = APP_META[item.app] || APP_META.darshandhana;
              const targetTab = parseTabFromUrl(item.url, meta.defaultTab);
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onMarkRead(item.id);
                    onNavigateTab(targetTab, item.url);
                  }}
                  className={`group relative flex cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-3 transition-all ${
                    item.read
                      ? 'bg-[#211017]/80 border-white/10 opacity-85 hover:opacity-100'
                      : 'bg-[#2C131D] border-amber-400/40 shadow-lg hover:bg-[#361724]'
                  }`}
                >
                  {/* App Icon */}
                  <div className="relative h-10 w-10 shrink-0">
                    <img
                      src={meta.logo}
                      alt={meta.nameEn}
                      className="h-10 w-10 rounded-full object-cover ring-1 ring-white/25"
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br ${meta.iconBg} text-[9px] font-black text-white ring-2 ring-[#2C131D]`}
                    >
                      {item.app === 'samvad' ? '2' : '1'}
                    </span>
                  </div>

                  {/* Android Shade Header + Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-white/75">
                      <span className={`rounded-md border px-1.5 py-0.5 text-[9px] font-black ${meta.badgeBg}`}>
                        {t(meta.nameHi, meta.nameEn)}
                      </span>
                      <span>•</span>
                      <span>{formatRelativeAgo(item.createdAtMs)}</span>
                      <span className="hidden sm:inline text-white/50">({item.createdAtLabel})</span>
                      {item.channelLabel && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-amber-300">{item.channelLabel}</span>
                        </>
                      )}
                      {!item.read && (
                        <span className="ml-auto inline-block h-2 w-2 rounded-full bg-emerald-400" />
                      )}
                    </div>

                    <p className="mt-1 text-xs sm:text-sm font-black text-white line-clamp-1">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] sm:text-xs font-medium text-white/80 line-clamp-2">
                      {item.body}
                    </p>
                  </div>

                  {/* Right-side Thumbnail / Media Chip (like Android YouTube/Chrome notifications) */}
                  {item.mediaPreview ? (
                    <img
                      src={item.mediaPreview}
                      alt="media"
                      className="h-12 w-12 shrink-0 rounded-xl object-cover border border-white/20"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                      {item.mediaKind === 'video' ? (
                        <Film className="h-5 w-5" />
                      ) : item.mediaKind === 'photo' ? (
                        <ImageIcon className="h-5 w-5" />
                      ) : item.app === 'samvad' ? (
                        <MessageSquare className="h-5 w-5" />
                      ) : (
                        <ExternalLink className="h-4 w-4" />
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Safeguard Note */}
        <div className="mt-5 flex items-center gap-2 rounded-2xl bg-white/5 px-3.5 py-2.5 text-[11px] font-bold text-emerald-200 border border-emerald-400/20">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
          <span>
            {t(
              '100% कॉपीराइट-मुक्त और सुरक्षित · हर नोटिफिकेशन सिर्फ verified और सुरक्षित गतिविधि पर गिरता है।',
              '100% Copyright-Free & Safe · Notifications trigger only for verified, policy-compliant activities.'
            )}
          </span>
        </div>
      </div>
    </div>
  );
};
