import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useRef, useState } from 'react';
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
  const [roleTab, setRoleTab] = useState<'public' | 'owner'>('public');

  // Public Sign-Up / Login fields
  const [fullName, setFullName] = useState('');
  const [contactInput, setContactInput] = useState('');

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
              'इस लिंक/ब्राउज़र में Google पॉपअप ब्लॉक है — नीचे अपना नाम और मोबाइल/Gmail डालकर 1 क्लिक में ऐप खोलें।',
              'Google popup is blocked in this link/browser — enter your Name & Mobile/Gmail below to open the app in 1 tap.'
            )
        );
        window.setTimeout(() => {
          if (roleTab === 'owner') {
            ownerEmailRef.current?.focus();
          } else {
            nameInputRef.current?.focus();
          }
        }, 120);
      }
    } finally {
      setBusyGoogle(false);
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

    const emailValue = isEmail
      ? trimmedContact.toLowerCase()
      : `user.${digitsOnly}@darshandhana.app`;

    const resolvedName =
      trimmedName.length >= 2
        ? trimmedName
        : isEmail
          ? trimmedContact.split('@')[0] || 'Member'
          : `Member ${digitsOnly.slice(-4)}`;

    setBusySubmit(true);
    try {
      await onCompleteSignup({
        uid: `dd-pub-${isPhone ? digitsOnly.slice(-8) : Date.now().toString(36)}`,
        name: resolvedName,
        email: emailValue,
        ...(isPhone ? { phone: trimmedContact } : {}),
        role: 'public',
        method: 'signup',
        completedAtMs: Date.now(),
      });
      onToast(
        t(
          `स्वागत है ${resolvedName}! आपका अकाउंट सेव हो गया — अब दोबारा नहीं मांगेगा।`,
          `Welcome ${resolvedName}! Account saved — you won't be asked again.`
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
      await onCompleteSignup({
        uid: 'dd-owner-verified',
        name: 'Deepak Gope (Owner)',
        email: ownerEmail,
        role: 'owner',
        method: 'signup',
        completedAtMs: Date.now(),
      });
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
                  <span>1 · DarshanDhana · 2 · Samvad · 3 · VajraSetu</span>
                </div>
                <h2 className="font-display text-base sm:text-lg font-black leading-tight">
                  {t('लॉगिन व साइनअप ज़रूरी है', 'Login & Sign Up Required')}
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
            <span>{t('ग्लोबल 100% कॉपीराइट-मुक्त ऐप', 'Global 100% Copyright-Free App')}</span>
          </div>

          <p className="text-[11px] sm:text-xs text-rose-100 leading-snug">
            {t(
              'सिर्फ 1 बार लॉगिन या साइनअप करें — लॉगिन की तारीख व समय रिकॉर्ड होगी और सभी 3 ऐप्स तुरंत खुलेंगे।',
              'Complete Login or Sign Up once — your Login Date & Time is logged and all 3 Apps unlock cleanly.'
            )}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Role Selector: Public Member vs App Owner */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FFE4E8] border border-[#FECDD3]">
            <button
              type="button"
              onClick={() => {
                setRoleTab('public');
                setErrorMsg(null);
              }}
              className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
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
              className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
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
            className="w-full min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#E11D48] via-[#BE123C] to-[#881337] hover:brightness-110 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              {busyGoogle
                ? t('Google लॉगिन खुल रहा है...', 'Opening Google Sign In...')
                : roleTab === 'owner'
                  ? t('Owner Google से Login करें', 'Sign In with Owner Google')
                  : t('Google से 1-टैप Login / Sign Up करें', '1-Tap Google Login / Sign Up')}
            </span>
          </button>

          <div className="flex items-center gap-2 text-[11px] font-bold text-[#9F1239]">
            <span className="h-[1px] flex-1 bg-[#FECDD3]" />
            <span>{t('या तुरंत नीचे नाम व नंबर से खोलें', 'OR Enter Directly Below')}</span>
            <span className="h-[1px] flex-1 bg-[#FECDD3]" />
          </div>

          {roleTab === 'public' ? (
            <form onSubmit={(e) => void handlePublicSubmit(e)} noValidate className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-extrabold text-[#4C0519]">
                  {t('आपका पूरा नाम (नए यूज़र के लिए)', 'Your Full Name (optional if returning)')}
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

              <button
                type="submit"
                disabled={busySubmit}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {busySubmit
                    ? t('खुल रहा है...', 'Entering App...')
                    : t('साइनअप / लॉगिन करें और ऐप खोलें', 'Complete Sign Up & Enter App')}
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
