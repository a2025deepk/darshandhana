import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import darshanDualAppLogo from '../assets/images/darshan_dual_app_logo_1797351566415.jpg';
import { useAppLanguage } from '../context/LanguageContext';

export interface CompletedAuthRecord {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'public' | 'owner';
  method: 'google' | 'signup';
  completedAtMs: number;
}

const KNOWN_MEMBER_HINT_KEY = 'dd_known_member_hint_v1';

interface KnownMemberHint {
  uid: string;
  name: string;
  contact: string;
  email: string;
  phone?: string;
  role: 'public' | 'owner';
  method: 'google' | 'signup';
}

export function saveKnownMemberHint(record: CompletedAuthRecord): void {
  try {
    const hint: KnownMemberHint = {
      uid: record.uid,
      name: record.name,
      contact: record.phone || record.email,
      email: record.email,
      ...(record.phone ? { phone: record.phone } : {}),
      role: record.role,
      method: record.method,
    };
    window.localStorage.setItem(KNOWN_MEMBER_HINT_KEY, JSON.stringify(hint));
  } catch {
    // ignore storage limits
  }
}

function loadKnownMemberHint(): KnownMemberHint | null {
  try {
    const raw = window.localStorage.getItem(KNOWN_MEMBER_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KnownMemberHint;
    if (parsed && parsed.uid && parsed.email && parsed.name) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

interface MandatoryAuthGateModalProps {
  open: boolean;
  ownerEmail: string;
  ownerLockPin: string;
  onGoogleAuth: (role: 'public' | 'owner') => Promise<{ ok: boolean; error?: string }>;
  onCompleteSignup: (record: CompletedAuthRecord) => void | Promise<void>;
  onToast: (msg: string) => void;
}

export function MandatoryAuthGateModal({
  open,
  ownerEmail,
  ownerLockPin,
  onGoogleAuth,
  onCompleteSignup,
  onToast,
}: MandatoryAuthGateModalProps) {
  const { lang, setLang, t } = useAppLanguage();
  const [knownHint, setKnownHint] = useState<KnownMemberHint | null>(() => loadKnownMemberHint());
  const [roleTab, setRoleTab] = useState<'public' | 'owner'>('public');
  const [authAction, setAuthAction] = useState<'signin' | 'signup'>(() =>
    loadKnownMemberHint() ? 'signin' : 'signup'
  );

  // Public Sign-Up / Direct Sign-In fields
  const [fullName, setFullName] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [matchedServerInfo, setMatchedServerInfo] = useState<{
    exists: boolean;
    maskedName?: string;
    role?: 'public' | 'owner';
  } | null>(null);

  // Owner verification fields
  const [ownerEmailInput, setOwnerEmailInput] = useState('');
  const [ownerPinInput, setOwnerPinInput] = useState('');

  const [busyGoogle, setBusyGoogle] = useState(false);
  const [busySubmit, setBusySubmit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const contactInputRef = useRef<HTMLInputElement | null>(null);
  const ownerEmailRef = useRef<HTMLInputElement | null>(null);
  const ownerPinRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      const hint = loadKnownMemberHint();
      setKnownHint(hint);
      if (hint) {
        setAuthAction('signin');
      }
    }
  }, [open]);

  // Smart lookup when typing email/phone: automatically detects already-signed-up members
  useEffect(() => {
    if (!open || roleTab !== 'public') return;
    const clean = contactInput.trim();
    const digits = clean.replace(/\D/g, '');
    const looksComplete =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || (digits.length >= 10 && digits.length <= 15);
    if (!looksComplete) {
      setMatchedServerInfo(null);
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/accounts/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contact: clean }),
        });
        if (!active || !res.ok) return;
        const data = (await res.json()) as {
          exists?: boolean;
          maskedName?: string;
          role?: 'public' | 'owner';
        };
        if (active && data.exists) {
          setMatchedServerInfo({
            exists: true,
            maskedName: data.maskedName,
            role: data.role,
          });
          if (data.role === 'owner') {
            setRoleTab('owner');
            setOwnerEmailInput(clean.toLowerCase());
          } else {
            setAuthAction('signin');
          }
        } else if (active) {
          setMatchedServerInfo({ exists: false });
        }
      } catch {
        // ignore offline
      }
    }, 260);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [contactInput, open, roleTab]);

  if (!open || typeof document === 'undefined') return null;

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setBusyGoogle(true);
    try {
      const res = await onGoogleAuth(roleTab);
      if (!res.ok) {
        setErrorMsg(
          res.error ||
            t(
              'इस लिंक/ब्राउज़र में Google पॉपअप ब्लॉक है — नीचे मोबाइल/Gmail से 1 क्लिक में सीधा लॉगिन या साइनअप करें।',
              'Google popup is blocked in this link/browser — use Direct Sign In or Sign Up below in 1 tap.'
            )
        );
        window.setTimeout(() => {
          if (roleTab === 'owner') {
            ownerEmailRef.current?.focus();
          } else {
            contactInputRef.current?.focus();
          }
        }, 120);
      }
    } finally {
      setBusyGoogle(false);
    }
  };

  const handleOneTapReturningSignIn = async () => {
    if (!knownHint || busySubmit) return;
    setErrorMsg(null);
    if (knownHint.role === 'owner' || knownHint.email.toLowerCase() === ownerEmail.toLowerCase()) {
      setRoleTab('owner');
      setOwnerEmailInput(knownHint.email);
      window.setTimeout(() => ownerPinRef.current?.focus(), 100);
      return;
    }

    setBusySubmit(true);
    try {
      const res = await fetch('/api/accounts/direct-signin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact: knownHint.phone || knownHint.email, uid: knownHint.uid }),
      });
      if (res.ok) {
        const data = (await res.json()) as { account?: CompletedAuthRecord };
        if (data.account) {
          saveKnownMemberHint(data.account);
          await onCompleteSignup(data.account);
          onToast(
            t(
              `वापसी पर स्वागत है ${data.account.name}! बिना साइनअप के सीधा लॉगिन सफल।`,
              `Welcome back ${data.account.name}! Direct Sign In successful.`
            )
          );
          return;
        }
      }
      // Fallback to local saved record if server restarted cleanly
      const refreshed: CompletedAuthRecord = {
        uid: knownHint.uid,
        name: knownHint.name,
        email: knownHint.email,
        ...(knownHint.phone ? { phone: knownHint.phone } : {}),
        role: 'public',
        method: knownHint.method,
        completedAtMs: Date.now(),
      };
      saveKnownMemberHint(refreshed);
      await onCompleteSignup(refreshed);
      onToast(
        t(
          `वापसी पर स्वागत है ${knownHint.name}! सीधा लॉगिन हो गया।`,
          `Welcome back ${knownHint.name}! Signed in directly.`
        )
      );
    } finally {
      setBusySubmit(false);
    }
  };

  const handlePublicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busySubmit) return;
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    const trimmedContact = contactInput.trim();
    const digitsOnly = trimmedContact.replace(/\D/g, '');
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedContact);
    const isPhone = digitsOnly.length >= 10 && digitsOnly.length <= 15;

    if (!trimmedContact) {
      setErrorMsg(
        t(
          'कृपया अपना 10-अंकों का मोबाइल नंबर या Gmail ID डालें।',
          'Please enter your 10-digit mobile number or Gmail ID.'
        )
      );
      contactInputRef.current?.focus();
      return;
    }

    if (!isEmail && !isPhone) {
      setErrorMsg(
        t(
          'कृपया सही 10-अंकों का मोबाइल नंबर या सही Gmail ID (उदा. name@gmail.com) डालें।',
          'Please enter a valid 10-digit mobile number or valid Gmail ID (e.g. name@gmail.com).'
        )
      );
      contactInputRef.current?.focus();
      return;
    }

    if (isEmail && trimmedContact.toLowerCase() === ownerEmail.toLowerCase()) {
      setErrorMsg(
        t(
          'यह ऑनर Gmail है — नीचे अपना Owner PIN डालकर "ऑनर वेरीफाई करें" दबाएं।',
          'This is the Owner Gmail — enter your Owner PIN below and tap "Verify Owner".'
        )
      );
      setRoleTab('owner');
      setOwnerEmailInput(trimmedContact);
      window.setTimeout(() => ownerPinRef.current?.focus(), 100);
      return;
    }

    setBusySubmit(true);
    try {
      // 1. Always try Direct Sign In first if user already signed up earlier!
      const directRes = await fetch('/api/accounts/direct-signin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact: trimmedContact }),
      });

      if (directRes.ok) {
        const directData = (await directRes.json()) as { account?: CompletedAuthRecord };
        if (directData.account) {
          saveKnownMemberHint(directData.account);
          await onCompleteSignup(directData.account);
          onToast(
            t(
              `आपका अकाउंट पहले से बना है — ${directData.account.name}, सीधा लॉगिन सफल!`,
              `Account already registered — Welcome back ${directData.account.name}! Direct Sign In complete.`
            )
          );
          return;
        }
      } else if (directRes.status === 403) {
        const errData = (await directRes.json().catch(() => ({}))) as { error?: string };
        setRoleTab('owner');
        setOwnerEmailInput(trimmedContact.toLowerCase());
        setErrorMsg(
          errData.error || t('ऑनर लॉगिन के लिए Owner PIN दर्ज करें।', 'Enter Owner Lock PIN to continue.')
        );
        return;
      }

      // 2. If in Direct Sign-In tab and not found yet -> smoothly switch to New Sign Up (1-time)
      if (authAction === 'signin' && trimmedName.length < 2) {
        setAuthAction('signup');
        setErrorMsg(
          t(
            'यह नया नंबर/Gmail है — कृपया पहली बार अपना पूरा नाम डालकर 1-बार साइनअप पूरा करें।',
            'First time here! Enter your Full Name below to complete 1-time Sign Up.'
          )
        );
        window.setTimeout(() => nameInputRef.current?.focus(), 100);
        return;
      }

      const emailValue = isEmail
        ? trimmedContact.toLowerCase()
        : `user.${digitsOnly}@darshandhana.app`;

      const resolvedName =
        trimmedName.length >= 2
          ? trimmedName
          : isEmail
            ? trimmedContact.split('@')[0] || 'Member'
            : `Member ${digitsOnly.slice(-4)}`;

      const nextRecord: CompletedAuthRecord = {
        uid: `dd-pub-${isPhone ? digitsOnly.slice(-8) : Date.now().toString(36)}`,
        name: resolvedName,
        email: emailValue,
        ...(isPhone ? { phone: trimmedContact } : {}),
        role: 'public',
        method: 'signup',
        completedAtMs: Date.now(),
      };
      saveKnownMemberHint(nextRecord);
      await onCompleteSignup(nextRecord);
      onToast(
        t(
          `स्वागत है ${resolvedName}! 1-बार साइनअप सेव हो गया — अगली बार सीधा लॉगिन होगा।`,
          `Welcome ${resolvedName}! Sign up saved — next time Direct Sign In happens automatically.`
        )
      );
    } finally {
      setBusySubmit(false);
    }
  };

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busySubmit) return;
    setErrorMsg(null);
    const emailClean = ownerEmailInput.trim().toLowerCase();
    if (emailClean !== ownerEmail.toLowerCase()) {
      setErrorMsg(
        t(
          'गलत ऑनर Gmail ID — कृपया रजिस्टर्ड ऑनर ईमेल डालें।',
          'Incorrect Owner Gmail ID — please enter the registered Owner email.'
        )
      );
      ownerEmailRef.current?.focus();
      return;
    }
    if (ownerPinInput.trim() !== ownerLockPin) {
      setErrorMsg(
        t('गलत ऑनर लॉक PIN — कृपया सही PIN डालें।', 'Incorrect Owner Lock PIN — please try again.')
      );
      ownerPinRef.current?.focus();
      return;
    }

    setBusySubmit(true);
    try {
      const ownerRecord: CompletedAuthRecord = {
        uid: 'dd-owner-verified',
        name: 'Deepak Gope (Owner)',
        email: ownerEmail,
        role: 'owner',
        method: 'signup',
        completedAtMs: Date.now(),
      };
      saveKnownMemberHint(ownerRecord);
      await onCompleteSignup(ownerRecord);
      onToast(
        t(
          'ऑनर लॉगिन सफल! अब आपका अकाउंट सेव हो गया — दोबारा नहीं मांगेगा।',
          'Owner login complete! Saved permanently — you will not be asked again.'
        )
      );
    } finally {
      setBusySubmit(false);
    }
  };

  const nowDateTimeLabel = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('लॉगिन व साइनअप आवश्यक', 'Login & Sign Up Required')}
      className="fixed inset-0 z-[9996] bg-[#1a0208]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#FFFDFB] border-2 border-[#D4A13E]/70 shadow-2xl overflow-hidden my-auto">
        {/* 3-in-1 Super App Branded Top Header */}
        <div className="bg-gradient-to-r from-[#4C0519] via-[#7A0B2B] to-[#065F46] p-4 sm:p-5 text-white space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-full overflow-hidden ring-2 ring-amber-300 shadow-lg bg-[#1a0208] shrink-0">
                <img
                  src={darshanDualAppLogo}
                  alt="DarshanDhana 3-in-1 Super App Logo"
                  className="w-full h-full object-cover scale-[1.08]"
                />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>1 · DarshanDhana ↔ 2 · Samvad ↔ 3 · VajraSetu</span>
                </div>
                <h2 className="font-display text-base sm:text-lg font-black leading-tight">
                  {t('ऐप खोलने के लिए लॉगिन / साइनअप', 'Sign In or Sign Up to Enter')}
                </h2>
              </div>
            </div>

            {/* Instant Dual-Language Switcher right on Gate */}
            <div className="inline-flex rounded-xl bg-black/30 p-0.5 border border-white/20 shrink-0">
              <button
                type="button"
                onClick={() => setLang('dual')}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  lang === 'dual' ? 'bg-amber-300 text-[#1a0208]' : 'text-white/85'
                }`}
              >
                Dual
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  lang === 'hi' ? 'bg-amber-300 text-[#1a0208]' : 'text-white/85'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  lang === 'en' ? 'bg-amber-300 text-[#1a0208]' : 'text-white/85'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-amber-200">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-0.5 border border-white/15">
              <Clock className="w-3 h-3" />
              {nowDateTimeLabel}
            </span>
            <span>{t('केवल DarshanDhana नेटवर्क · पूरा रिकॉर्ड सुरक्षित', 'DarshanDhana Only · All Entries Recorded')}</span>
          </div>

          <p className="text-[11px] sm:text-xs text-rose-100 leading-snug">
            {t(
              'नया अकाउंट है तो 1-बार साइनअप करें; जिनका अकाउंट पहले से बना है उनसे साइनअप नहीं मांगेगा — सीधा लॉगिन होगा।',
              'First time? Sign up once. Already registered? Skip Sign Up and Direct Sign In instantly.'
            )}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5">
          {/* 1-Tap Direct Sign-In Card if this device already signed up before */}
          {knownHint && roleTab === 'public' && (
            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-black text-emerald-800">
                    <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t('पहले से साइनअप मिला (सीधा लॉगिन)', 'Already Signed Up — Direct Sign In')}</span>
                  </div>
                  <p className="text-xs font-extrabold text-[#064E3B] truncate">
                    {knownHint.name} · <span className="font-mono">{knownHint.contact}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      window.localStorage.removeItem(KNOWN_MEMBER_HINT_KEY);
                    } catch {
                      // ignore
                    }
                    setKnownHint(null);
                    setAuthAction('signup');
                  }}
                  className="text-[10px] font-bold text-emerald-700 underline shrink-0 cursor-pointer"
                >
                  {t('दूसरा अकाउंट?', 'Switch')}
                </button>
              </div>
              <button
                type="button"
                disabled={busySubmit}
                onClick={() => void handleOneTapReturningSignIn()}
                className="w-full min-h-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-amber-300" />
                <span>
                  {busySubmit
                    ? t('सीधा लॉगिन हो रहा है...', 'Signing in...')
                    : t(`${knownHint.name} के रूप में सीधा लॉगिन करें`, `Direct Sign In as ${knownHint.name}`)}
                </span>
              </button>
            </div>
          )}

          {/* Role Selector: Public Member vs App Owner */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FFE4E8] border border-[#FECDD3]">
            <button
              type="button"
              onClick={() => {
                setRoleTab('public');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                roleTab === 'public'
                  ? 'bg-[#4C0519] text-white shadow-sm'
                  : 'text-[#881337] hover:bg-white/60'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>{t('पब्लिक अकाउंट', 'Public Account')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRoleTab('owner');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                roleTab === 'owner'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-[#065F46] hover:bg-white/60'
              }`}
            >
              <Crown className="w-4 h-4 shrink-0 text-amber-300" />
              <span>{t('ऑनर लॉगिन', 'Owner Login')}</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border-2 border-red-300 px-3 py-2.5 text-xs font-bold text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1-Tap Google Sign In / Sign Up */}
          <button
            type="button"
            disabled={busyGoogle || busySubmit}
            onClick={() => void handleGoogleClick()}
            className="w-full min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-[#E11D48] via-[#BE123C] to-[#881337] hover:brightness-110 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              {busyGoogle
                ? t('Google लॉगिन खुल रहा है...', 'Opening Google Sign In...')
                : roleTab === 'owner'
                  ? t('Owner Google से सीधा Login करें', 'Direct Sign In with Owner Google')
                  : t('Google से 1-टैप Direct Login / Sign Up', '1-Tap Google Direct Sign In / Sign Up')}
            </span>
          </button>

          {roleTab === 'public' ? (
            <form onSubmit={(e) => void handlePublicSubmit(e)} noValidate className="space-y-2.5">
              {/* Direct Sign In vs New Sign Up Tabs */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthAction('signin');
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    authAction === 'signin'
                      ? 'bg-white text-[#4C0519] shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {t('सीधा लॉगिन (Direct Sign In)', 'Direct Sign In')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthAction('signup');
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    authAction === 'signup'
                      ? 'bg-white text-[#4C0519] shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {t('नया साइनअप (New Sign Up)', 'New Sign Up')}
                </button>
              </div>

              {matchedServerInfo?.exists && (
                <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-[11px] font-extrabold text-sky-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>
                    {t(
                      `पहले से रजिस्टर्ड अकाउंट मिला (${matchedServerInfo.maskedName || 'Member'}) — साइनअप की ज़रूरत नहीं, सीधा लॉगिन होगा!`,
                      `Existing account found (${matchedServerInfo.maskedName || 'Member'}) — skipping Sign Up for Direct Sign In!`
                    )}
                  </span>
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-[11px] font-extrabold text-[#4C0519]">
                  {t('मोबाइल नंबर या Gmail ID *', 'Mobile Number or Gmail ID *')}
                </span>
                <input
                  ref={contactInputRef}
                  type="text"
                  maxLength={80}
                  value={contactInput}
                  onChange={(e) => setContactInput(e.target.value)}
                  placeholder={t('जैसे: 9876543210 या name@gmail.com', 'e.g. 9876543210 or name@gmail.com')}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                />
              </label>

              {authAction === 'signup' && !matchedServerInfo?.exists && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-extrabold text-[#4C0519]">
                    {t('आपका पूरा नाम (नए साइनअप के लिए) *', 'Your Full Name (for 1-time Sign Up) *')}
                  </span>
                  <input
                    ref={nameInputRef}
                    type="text"
                    maxLength={60}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('जैसे: राहुल कुमार', 'e.g. Rahul Kumar')}
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={busySubmit}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                {authAction === 'signin' || matchedServerInfo?.exists ? (
                  <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
                ) : (
                  <UserPlus className="w-4 h-4 text-amber-300 shrink-0" />
                )}
                <span>
                  {busySubmit
                    ? t('खुल रहा है...', 'Entering App...')
                    : authAction === 'signin' || matchedServerInfo?.exists
                      ? t('सीधा लॉगिन करें (No Sign Up)', 'Direct Sign In & Enter App')
                      : t('1-बार साइनअप करें और ऐप खोलें', 'Complete 1-Time Sign Up & Enter')}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleOwnerSubmit(e)} noValidate className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-extrabold text-[#064E3B]">
                  {t('ऑनर Gmail ID *', 'Owner Gmail ID *')}
                </span>
                <input
                  ref={ownerEmailRef}
                  type="email"
                  autoComplete="email"
                  value={ownerEmailInput}
                  onChange={(e) => setOwnerEmailInput(e.target.value)}
                  placeholder="Owner Gmail ID"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-emerald-300 text-sm font-semibold text-[#064E3B] focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-extrabold text-[#064E3B]">
                  {t('ऑनर लॉक PIN *', 'Owner Lock PIN *')}
                </span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={ownerPinRef}
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={ownerPinInput}
                    onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder={t('ऑनर PIN डालें', 'Enter Owner PIN')}
                    className="w-full h-11 pl-9 pr-3.5 rounded-xl bg-white border border-emerald-300 text-sm font-mono-num tracking-widest font-bold text-[#064E3B] focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </label>

              <button
                type="submit"
                disabled={busySubmit}
                className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {busySubmit
                    ? t('वेरीफाई हो रहा है...', 'Verifying...')
                    : t('ऑनर वेरीफाई करें और ऐप खोलें', 'Verify Owner & Enter App')}
                </span>
              </button>
            </form>
          )}

          {/* Clear Do's & Don'ts Rules Notice */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-bold">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-900">
              <div className="flex items-center gap-1 font-black text-emerald-800 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{t('क्या करना है (Do)', 'What To Do (Allowed)')}</span>
              </div>
              <p className="leading-snug">
                {t(
                  'ओरिजिनल वीडियो, शॉर्ट्स, सुरक्षित चैट, लाइक, सब्सक्राइब, कमेंट और वज्रसेतु अपडेट्स।',
                  'Original videos, shorts, safe chats, likes, subscribes, comments & VajraSetu posts.'
                )}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-rose-900">
              <div className="flex items-center gap-1 font-black text-rose-800 mb-1">
                <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>{t('क्या नहीं करना है (Don’t)', 'What Not To Do (Blocked)')}</span>
              </div>
              <p className="leading-snug">
                {t(
                  'कॉपीराइट कंटेंट, पाइरेसी, स्कैम, गाली या अवैध सामग्री अपलोड/चैट सख़्त मना है।',
                  'Copyright clips, piracy, scam links, abuse or illegal uploads are strictly blocked.'
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
