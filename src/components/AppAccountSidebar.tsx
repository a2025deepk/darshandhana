import {
  Bell,
  BellOff,
  BellRing,
  BookOpenCheck,
  Check,
  Clock,
  Copy,
  Globe,
  IdCard,
  LogIn,
  LogOut,
  Megaphone,
  MessageCircleHeart,
  PlaySquare,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import darshanDualAppLogo from '../assets/images/darshan_dual_app_logo_1797351566415.jpg';
import vajraSetuLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import { SystemNotifPermission } from '../services/pushNotifications';
import { PerAppNotifPrefs } from '../types';

export interface SidebarAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  isAnonymous?: boolean;
}

interface AppAccountSidebarProps {
  open: boolean;
  onClose: () => void;
  authUser: SidebarAuthUser | null;
  activeHandle?: string;
  loginDateTimeLabel?: string;
  unreadNotifCount?: number;
  isSamvadActive: boolean;
  isVajraActive?: boolean;
  notifEnabled: boolean;
  perAppNotifs: PerAppNotifPrefs;
  notifPermission: SystemNotifPermission;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenProfile: () => void;
  onOpenNotifications?: () => void;
  onOpenGuide?: () => void;
  onToggleNotifications: () => void;
  onToggleAppNotification: (key: 'darshandhana' | 'samvad' | 'vajrasetu') => void;
  onSendTestNotification: () => void;
  onGoHome: () => void;
  onOpenSamvad: () => void;
  onOpenVajraSetu: () => void;
  onToast: (msg: string) => void;
}

export function AppAccountSidebar({
  open,
  onClose,
  authUser,
  activeHandle,
  loginDateTimeLabel,
  unreadNotifCount = 0,
  isSamvadActive,
  isVajraActive = false,
  notifEnabled,
  perAppNotifs,
  notifPermission,
  onSignIn,
  onSignOut,
  onOpenProfile,
  onOpenNotifications,
  onOpenGuide,
  onToggleNotifications,
  onToggleAppNotification,
  onSendTestNotification,
  onGoHome,
  onOpenSamvad,
  onOpenVajraSetu,
  onToast,
}: AppAccountSidebarProps) {
  const { lang, setLang, t } = useAppLanguage();
  const [copiedId, setCopiedId] = useState(false);

  if (!open) return null;

  const isVerifiedUser = Boolean(authUser && authUser.email && !authUser.isAnonymous);
  const displayName =
    authUser?.displayName?.trim() ||
    authUser?.email?.split('@')[0] ||
    t('गेस्ट यूज़र', 'Guest User');
  const profileIdText = isVerifiedUser
    ? activeHandle || `@${(authUser?.email?.split('@')[0] || 'member').replace(/[^a-z0-9]/gi, '').toLowerCase()}`
    : t('लॉगिन के बाद आपकी ID बनेगी', 'Your ID activates after Sign In');

  const handleCopyId = async () => {
    if (!isVerifiedUser) return;
    try {
      await navigator.clipboard.writeText(profileIdText);
      setCopiedId(true);
      onToast(t(`आपकी प्रोफ़ाइल ID कॉपी हो गई: ${profileIdText}`, `Profile ID copied: ${profileIdText}`));
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      onToast(profileIdText);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9980] flex justify-end bg-black/55 backdrop-blur-xs transition-opacity"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('अकाउंट, भाषा और नोटिफिकेशन साइडबार', 'Account, Language & Notifications Sidebar')}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-[88vw] max-w-sm h-full bg-[#FFFDFB] border-l border-[#FECDD3] shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
      >
        {/* Top Royal Header */}
        <div className="p-4 bg-gradient-to-r from-[#160208] via-[#4C0519] to-[#065F46] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-[#F5D37A] bg-[#1a0208] shrink-0">
              <img
                src={isVajraActive ? vajraSetuLogo : darshanDualAppLogo}
                alt="DarshanDhana · Samvad · VajraSetu Logo"
                className="w-full h-full object-cover scale-[1.08]"
              />
            </span>
            <div className="min-w-0">
              <div className="font-display text-sm font-black tracking-tight truncate text-[#F5D37A]">
                1 Darshan · 2 Samvad · 3 VajraSetu
              </div>
              <div className="text-[10px] font-bold text-rose-100 truncate">
                {t('3-इन-1 रॉयल अकाउंट, भाषा व अलर्ट्स', '3-in-1 Royal Account, Language & Alerts')}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('साइडबार बंद करें', 'Close sidebar')}
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Sidebar Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 1. PROFILE ID & UNIFIED 3-IN-1 LOGIN / SIGN UP */}
          <section className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
              <IdCard className="w-3.5 h-3.5" />
              <span>{t('आपकी प्रोफ़ाइल ID व एकल लॉगिन', 'Your Profile ID & Unified Account')}</span>
            </div>

            {isVerifiedUser ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl overflow-hidden bg-[#4C0519] text-white font-display font-extrabold flex items-center justify-center ring-2 ring-[#E11D48] shrink-0">
                    {authUser?.photoURL ? (
                      <img
                        src={authUser.photoURL}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{displayName.slice(0, 2).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] text-[#881337] truncate font-mono-num">
                      {authUser?.email}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                      <ShieldCheck className="w-3 h-3 shrink-0" />
                      <span>{t('तीनों ऐप्स (1·2·3) में सत्यापित', 'Verified Across All 3 Apps')}</span>
                    </div>
                  </div>
                </div>

                {loginDateTimeLabel && (
                  <div className="rounded-xl bg-white border border-emerald-200 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-900">
                    <Clock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <span className="font-bold">{t('लॉगिन समय:', 'Login Date & Time:')} </span>
                      <span className="font-mono-num font-extrabold">{loginDateTimeLabel}</span>
                    </div>
                  </div>
                )}

                {/* Personal Profile ID Row */}
                <div className="rounded-xl bg-white border border-[#FDA4AF]/70 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-[#9F1239]">
                      {t('आपकी पर्सनल ID', 'Your Personal ID')}
                    </div>
                    <div className="font-mono-num text-xs font-extrabold text-[#4C0519] truncate">
                      {profileIdText}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyId()}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId ? t('कॉपी', 'Copied') : t('कॉपी ID', 'Copy ID')}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProfile();
                    }}
                    className="min-h-[42px] px-3 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserCircle2 className="w-4 h-4 text-[#FDE047] shrink-0" />
                    <span className="truncate">{t('मेरी प्रोफ़ाइल ID', 'Open My Profile')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>{t('लॉगआउट', 'Sign Out')}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#6B122B] leading-relaxed">
                  {t(
                    'एक ही लॉगिन / साइनअप से 1 · DarshanDhana, 2 · Samvad और 3 · VajraSetu तीनों ऐप्स चलाएं।',
                    'One Sign In / Sign Up unlocks 1 · DarshanDhana, 2 · Samvad & 3 · VajraSetu together.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignIn();
                  }}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-gradient-to-r from-[#4C0519] to-[#BE123C] hover:brightness-110 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#FDE047] shrink-0" />
                  <span>{t('Google से Login / Sign Up करें', 'Google Sign In / Sign Up')}</span>
                </button>
              </div>
            )}
          </section>

          {/* 2. DUAL LANGUAGE (Dual / हिंदी / English) */}
          <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#4C0519]">
                <Globe className="w-4 h-4 text-[#BE123C]" />
                <span>{t('डुअल भाषा (Dual Language)', 'Dual Language')}</span>
              </div>
              <span className="text-[10px] font-bold text-[#881337]">
                {lang === 'dual' ? 'हिन्दी + EN' : lang === 'hi' ? 'हिंदी सक्रिय' : 'English Active'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setLang('dual')}
                className={`min-h-[42px] px-1 rounded-xl text-[11px] font-extrabold border transition-colors cursor-pointer ${
                  lang === 'dual'
                    ? 'bg-gradient-to-r from-[#4C0519] to-[#BE123C] text-[#FDE047] border-[#4C0519] shadow-sm'
                    : 'bg-[#FFF5F7] text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
                }`}
              >
                Dual (हिं+EN)
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`min-h-[42px] px-1 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                  lang === 'hi'
                    ? 'bg-[#4C0519] text-white border-[#4C0519] shadow-sm'
                    : 'bg-[#FFF5F7] text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[42px] px-1 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#4C0519] text-white border-[#4C0519] shadow-sm'
                    : 'bg-[#FFF5F7] text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
                }`}
              >
                English
              </button>
            </div>
          </section>

          {/* 3. ALL-APP & SECTION-WISE NOTIFICATIONS (ON / OFF) */}
          <section className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#4C0519]">
                {notifEnabled ? (
                  <BellRing className="w-4 h-4 text-emerald-700" />
                ) : (
                  <BellOff className="w-4 h-4 text-[#9F1239]" />
                )}
                <span>{t('नोटिफिकेशन (तीनों ऐप्स)', 'Notifications (All 3 Apps)')}</span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={notifEnabled}
                onClick={onToggleNotifications}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer ${
                  notifEnabled
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-[#FFE4E8] text-[#881337] border border-[#FDA4AF]'
                }`}
              >
                <span>{notifEnabled ? 'ON' : 'OFF'}</span>
                <span
                  className={`inline-flex items-center w-7 h-4 rounded-full p-0.5 ${
                    notifEnabled ? 'bg-emerald-950/40 justify-end' : 'bg-[#FDA4AF] justify-start'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                </span>
              </button>
            </div>

            {/* Per-App Notification ON/OFF Matrix */}
            <div className="space-y-1.5 pt-1">
              {(
                [
                  {
                    key: 'darshandhana' as const,
                    label: t('1 · DarshanDhana (वीडियो/शॉर्ट्स/शॉप)', '1 · DarshanDhana Alerts'),
                    active: notifEnabled && perAppNotifs.darshandhana,
                  },
                  {
                    key: 'samvad' as const,
                    label: t('2 · DarshanSamvad (चैट/मोमेंट्स)', '2 · DarshanSamvad Alerts'),
                    active: notifEnabled && perAppNotifs.samvad,
                  },
                  {
                    key: 'vajrasetu' as const,
                    label: t('3 · VajraSetu (ब्रॉडकास्ट चैनल्स)', '3 · VajraSetu Channel Alerts'),
                    active: notifEnabled && perAppNotifs.vajrasetu,
                  },
                ]
              ).map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FFF5F7] border border-[#FECDD3]"
                >
                  <span className="text-[11px] font-bold text-[#4C0519] truncate">
                    {row.label}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.active}
                    onClick={() => onToggleAppNotification(row.key)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer shrink-0 ${
                      row.active
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white border border-[#FDA4AF] text-[#881337]'
                    }`}
                  >
                    {row.active ? 'ON' : 'OFF'}
                  </button>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[#6B122B] leading-relaxed">
              {notifEnabled
                ? notifPermission === 'granted'
                  ? t(
                      '✓ वीडियो पब्लिश, चैट मैसेज और VajraSetu चैनल एक्टिविटी के अलर्ट्स तुरंत चैनल ID व फोटो प्रीव्यू के साथ दिखेंगे।',
                      '✓ Live alerts with Channel ID & photo/video previews are active across all 3 apps.'
                    )
                  : t(
                      '✓ इन-ऐप लाइव नोटिफिकेशन बैनर व साउंड चालू हैं (चैनल ID व मीडिया प्रीव्यू सहित)।',
                      '✓ In-app live alert banners & chime active across all 3 apps.'
                    )
                : t(
                    'सभी नोटिफिकेशन बंद हैं। पब्लिश और चैट अलर्ट्स पाने के लिए ऊपर से ON करें।',
                    'All alerts muted. Switch ON above to receive publish & chat notifications.'
                  )}
            </p>

            {notifEnabled && (
              <button
                type="button"
                onClick={onSendTestNotification}
                className="w-full min-h-[38px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-emerald-700" />
                <span>{t('टेस्ट नोटिफिकेशन भेजकर देखें', 'Send Test Notification')}</span>
              </button>
            )}

            {/* Direct Links to Live Notification Shade & Public App Guide */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {onOpenNotifications && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenNotifications();
                  }}
                  className="min-h-[40px] px-2.5 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] text-[#FDE047] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {t('अलर्ट शेड', 'Notif Shade')}
                    {unreadNotifCount > 0 ? ` (${unreadNotifCount})` : ''}
                  </span>
                </button>
              )}
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGuide();
                  }}
                  className="min-h-[40px] px-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-[#78350F] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookOpenCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t('गाइड व नियम', 'App Guide')}</span>
                </button>
              )}
            </div>
          </section>

          {/* 4. QUICK 3-IN-1 ROYAL APP SWITCH */}
          <section className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('3-इन-1 रॉयल ऐप स्विच', '3-in-1 Royal App Switch')}</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoHome();
                }}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 border cursor-pointer ${
                  !isSamvadActive && !isVajraActive
                    ? 'bg-[#E11D48] text-white border-[#E11D48] shadow-sm'
                    : 'bg-white text-[#4C0519] border-[#FECDD3] hover:bg-[#FFE4E8]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <PlaySquare className="w-4 h-4 shrink-0" />
                  <span>1 · DarshanDhana</span>
                </span>
                <span className="text-[10px] opacity-85">Videos · Shorts · News · Shop</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSamvad();
                }}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 border cursor-pointer ${
                  isSamvadActive
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                    : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <MessageCircleHeart className="w-4 h-4 shrink-0" />
                  <span>2 · DarshanSamvad</span>
                </span>
                <span className="text-[10px] opacity-85">Contacts · Chats · Moments</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVajraSetu();
                }}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 border cursor-pointer ${
                  isVajraActive
                    ? 'bg-[#4C0519] text-[#F5D37A] border-[#D4A13E] shadow-sm'
                    : 'bg-white text-[#4C0519] border-[#F5D37A] hover:bg-amber-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span>3 · VajraSetu</span>
                </span>
                <span className="text-[10px] opacity-85">@Channels · Vault · Cloud</span>
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
