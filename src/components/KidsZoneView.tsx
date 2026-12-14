import {
  Baby,
  BookOpen,
  ChevronRight,
  Lock,
  Play,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Tv,
  Unlock,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useMemo, useState } from 'react';
import { CARTOON_CHARACTERS, KIDS_CARTOON_EPISODES } from '../data/kidsCartoons';
import { KidsLearningView } from './DocumentaryKidsView';
import { KidsCartoonView } from './KidsCartoonView';
import { KidsPuzzleView } from './KidsPuzzleView';

export type KidsSubSection = 'cartoon' | 'learning' | 'puzzle';

export interface KidsLockState {
  locked: boolean;
  childAge: number | null;
}

const KIDS_LOCK_STORAGE_KEY = 'darshandhana_kids_age_lock_v1';

export function loadKidsLockState(): KidsLockState {
  if (typeof window === 'undefined') return { locked: false, childAge: null };
  try {
    const raw = window.localStorage.getItem(KIDS_LOCK_STORAGE_KEY);
    if (!raw) return { locked: false, childAge: null };
    const parsed = JSON.parse(raw) as Partial<KidsLockState>;
    const age = typeof parsed.childAge === 'number' ? parsed.childAge : null;
    if (parsed.locked && age !== null && age >= 1 && age <= 12) {
      return { locked: true, childAge: age };
    }
  } catch {
    // Ignore storage errors
  }
  return { locked: false, childAge: null };
}

export function saveKidsLockState(state: KidsLockState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KIDS_LOCK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

interface KidsZoneViewProps {
  lockState: KidsLockState;
  initialSubSection?: KidsSubSection;
  initialEpisodeId?: string | null;
  onUnlockKidsWithAge: (age: number) => void;
  onParentExitKidsLock: () => void;
  onBackBeforeLock?: () => void;
  onToast?: (msg: string) => void;
}

interface AllKidsZoneShowcaseProps {
  onOpenKidsZone: (subSection?: KidsSubSection, episodeId?: string) => void;
}

function generateParentChallenge(): { a: number; b: number; answer: number } {
  const a = 12 + Math.floor(Math.random() * 14); // 12..25
  const b = 6 + Math.floor(Math.random() * 9); // 6..14
  return { a, b, answer: a + b };
}

export function KidsZoneView({
  lockState,
  initialSubSection = 'cartoon',
  initialEpisodeId = null,
  onUnlockKidsWithAge,
  onParentExitKidsLock,
  onBackBeforeLock,
  onToast,
}: KidsZoneViewProps) {
  const [subSection, setSubSection] = useState<KidsSubSection>(initialSubSection);
  const [ageInput, setAgeInput] = useState<string>('');
  const [ageError, setAgeError] = useState<string>('');

  // Parent exit math lock modal
  const [showParentUnlock, setShowParentUnlock] = useState(false);
  const [challenge, setChallenge] = useState(() => generateParentChallenge());
  const [parentAnswer, setParentAnswer] = useState('');
  const [parentError, setParentError] = useState('');

  const handleOpenKidsWithAge = useCallback(
    (rawVal: string | number) => {
      const parsed = typeof rawVal === 'number' ? rawVal : Number(String(rawVal).trim());
      if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
        setAgeError(
          'केवल 1 से 12 साल के बच्चों की उम्र डालें (1–12 Years). 12 साल से ज़्यादा उम्र यहाँ नहीं खुलेगी।'
        );
        return;
      }
      setAgeError('');
      onUnlockKidsWithAge(parsed);
      onToast?.(`Kids Safe Mode Locked (उम्र: ${parsed} साल) — अब केवल Kids सेक्शन ही खुलेंगे!`);
    },
    [onUnlockKidsWithAge, onToast]
  );

  const handleAgeFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleOpenKidsWithAge(ageInput);
  };

  const openParentUnlockModal = () => {
    setChallenge(generateParentChallenge());
    setParentAnswer('');
    setParentError('');
    setShowParentUnlock(true);
  };

  const handleParentVerify = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(parentAnswer.trim());
    if (numeric !== challenge.answer) {
      setParentError('गलत जवाब! बड़ों के लिए सही जोड़ (Sum) डालें।');
      setChallenge(generateParentChallenge());
      setParentAnswer('');
      return;
    }
    setShowParentUnlock(false);
    setParentAnswer('');
    setParentError('');
    onParentExitKidsLock();
    onToast?.('Kids Lock हटाया गया — अब सभी सेक्शन खुल गए हैं।');
  };

  const ageGroupLabel = useMemo(() => {
    if (!lockState.childAge) return '4–12 Years Kids Zone';
    if (lockState.childAge <= 3) return `उम्र: ${lockState.childAge} साल · Kids Safe Zone`;
    return `उम्र: ${lockState.childAge} साल · 4–12 Years Kids Zone`;
  }, [lockState.childAge]);

  // ==========================================================================
  // GATE 1: AGE ENTRY SCREEN (MUST ENTER AGE 1 TO 12 TO OPEN & LOCK KIDS ZONE)
  // ==========================================================================
  if (!lockState.locked || !lockState.childAge) {
    return (
      <div className="max-w-2xl mx-auto py-4 px-2 sm:px-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#FFFBEB] via-[#FFF7ED] to-[#FDF2F8] border-2 border-[#FACC15] shadow-xl overflow-hidden">
          {/* Top Bright Header */}
          <div className="bg-gradient-to-r from-[#FF6B35] via-[#F59E0B] to-[#EC4899] p-6 text-white text-center">
            <div className="w-16 h-16 rounded-3xl bg-white/20 backdrop-blur-sm mx-auto flex items-center justify-center mb-3 border-2 border-white/40">
              <Lock className="w-8 h-8 text-white" />
            </div>
            <p className="text-xs font-extrabold tracking-wide text-yellow-100">
              4 से 12 साल के बच्चों का सुरक्षित सेक्शन · Age Lock
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
              Kids Safe Zone खोलें
            </h1>
            <p className="text-sm text-white/95 mt-1.5 max-w-md mx-auto">
              बच्चे की उम्र (1 से 12 साल) डालें। खुलते ही Kids Lock लग जाएगा — केवल Kids के सेक्शन ही खुलेंगे, बाकी All सेक्शन बंद रहेंगे!
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Manual Age Input Form */}
            <form onSubmit={handleAgeFormSubmit} className="space-y-3">
              <label
                htmlFor="kids-age-input"
                className="block text-sm font-extrabold text-[#1E1B4B]"
              >
                बच्चे की उम्र लिखें (1 से 12 साल तक):
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="kids-age-input"
                  type="number"
                  min={1}
                  max={12}
                  inputMode="numeric"
                  value={ageInput}
                  onChange={(e) => {
                    setAgeInput(e.target.value);
                    if (ageError) setAgeError('');
                  }}
                  placeholder="जैसे: 6 (केवल 1 से 12)"
                  className="flex-1 min-h-[48px] px-4 rounded-2xl bg-white border-2 border-[#FDBA74] focus:border-[#FF6B35] focus:outline-none text-base font-extrabold text-[#1E1B4B]"
                />
                <button
                  type="submit"
                  className="min-h-[48px] px-6 rounded-2xl bg-[#FF6B35] hover:bg-[#EA580C] text-white font-extrabold text-sm shadow flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Kids Zone खोलें व Lock करें</span>
                </button>
              </div>
              {ageError && (
                <p className="text-xs sm:text-sm font-bold text-[#BE123C] bg-[#FFE4E6] border border-[#FDA4AF] rounded-xl px-3.5 py-2.5">
                  {ageError}
                </p>
              )}
            </form>

            {/* Quick 1–12 Age Buttons */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[#9A3412]">
                या सीधे बच्चे की उम्र चुनें (1 – 12 Years):
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => handleOpenKidsWithAge(yr)}
                    className={`min-h-[46px] rounded-2xl font-extrabold text-sm transition-transform active:scale-95 cursor-pointer border-2 ${
                      yr >= 4
                        ? 'bg-white border-[#FDE047] hover:bg-[#FEF9C3] text-[#1E1B4B]'
                        : 'bg-[#FFF7ED] border-[#FED7AA] hover:bg-[#FFEDD5] text-[#9A3412]'
                    }`}
                  >
                    {yr} साल
                  </button>
                ))}
              </div>
            </div>

            {/* What's Inside Kids Section (4–12 Years) */}
            <div className="rounded-2xl bg-white border border-[#FDE68A] p-4 space-y-2.5">
              <p className="text-xs font-extrabold text-[#7C3AED]">
                Kids Lock के अंदर केवल यही 3 सुरक्षित सेक्शन खुलेंगे (4–12 Years):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold text-[#1E1B4B]">
                <div className="rounded-xl bg-[#FFF7ED] p-2.5 flex items-center gap-2">
                  <Tv className="w-4 h-4 text-[#EA580C] shrink-0" />
                  <span>Kids Cartoon (चिंटू, गोलू, चुटकी)</span>
                </div>
                <div className="rounded-xl bg-[#EFF6FF] p-2.5 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span>Kids Learning (50 बोलने वाले पाठ)</span>
                </div>
                <div className="rounded-xl bg-[#FDF2F8] p-2.5 flex items-center gap-2">
                  <Puzzle className="w-4 h-4 text-[#DB2777] shrink-0" />
                  <span>Kids Puzzle (ब्रेन पज़ल गेम)</span>
                </div>
              </div>
            </div>

            {onBackBeforeLock && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={onBackBeforeLock}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  वापस Home पर जाएँ (बिना Kids Lock लगाए)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // GATE 2: ACTIVE KIDS SAFE LOCK MODE — ONLY KIDS SECTIONS ACCESSIBLE!
  // ==========================================================================
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBEB] via-[#FFF7ED] to-[#FDF2F8] pb-10">
      {/* Sticky Kids-Only Safe Bar (NO access to Home/All/Shorts/News/Shop/Songs) */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#FF6B35] via-[#F59E0B] to-[#EC4899] text-white shadow-md">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 border border-white/30">
              <Baby className="w-5 h-5 text-white" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-yellow-200 shrink-0" />
                <span className="font-display font-extrabold text-sm sm:text-base truncate">
                  Kids Safe Lock ON
                </span>
              </div>
              <p className="text-[11px] font-bold text-yellow-100 truncate">
                {ageGroupLabel} · केवल Kids सेक्शन चालू
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openParentUnlockModal}
            className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-white/20 hover:bg-white/30 border border-white/40 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>Parent Unlock</span>
          </button>
        </div>

        {/* ONLY 3 KIDS SUB-SECTIONS — ALL OTHER APP TABS ARE LOCKED */}
        <div className="bg-white/95 border-t border-[#FDE68A] px-3 py-2">
          <div className="max-w-5xl mx-auto grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSubSection('cartoon')}
              className={`min-h-[46px] px-2 sm:px-4 py-2 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subSection === 'cartoon'
                  ? 'bg-[#FF6B35] text-white shadow'
                  : 'bg-[#FFF7ED] text-[#9A3412] hover:bg-[#FFEDD5]'
              }`}
            >
              <Tv className="w-4 h-4 shrink-0" />
              <span>Kids Cartoon</span>
            </button>

            <button
              type="button"
              onClick={() => setSubSection('learning')}
              className={`min-h-[46px] px-2 sm:px-4 py-2 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subSection === 'learning'
                  ? 'bg-[#0EA5E9] text-white shadow'
                  : 'bg-[#F0F9FF] text-[#0369A1] hover:bg-[#E0F2FE]'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Kids Learning</span>
            </button>

            <button
              type="button"
              onClick={() => setSubSection('puzzle')}
              className={`min-h-[46px] px-2 sm:px-4 py-2 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subSection === 'puzzle'
                  ? 'bg-[#EC4899] text-white shadow'
                  : 'bg-[#FDF2F8] text-[#9D174D] hover:bg-[#FCE7F3]'
              }`}
            >
              <Puzzle className="w-4 h-4 shrink-0" />
              <span>Kids Puzzle</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Kids Section Content */}
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pt-4">
        {subSection === 'cartoon' ? (
          <KidsCartoonView initialEpisodeId={initialEpisodeId} onToast={onToast} />
        ) : subSection === 'learning' ? (
          <KidsLearningView onToast={onToast} />
        ) : (
          <KidsPuzzleView onToast={onToast} />
        )}
      </div>

      {/* Parent Math Verification Modal to Exit Kids Lock */}
      {showParentUnlock && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="parent-unlock-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-[#FDE68A] shadow-2xl overflow-hidden">
            <div className="bg-[#1E1B4B] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#FACC15]" />
                <h2 id="parent-unlock-title" className="font-extrabold text-base">
                  Parent Unlock (बड़ों के लिए)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowParentUnlock(false)}
                aria-label="Close parent unlock"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleParentVerify} className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Kids Lock हटाकर बाकी सभी सेक्शन खोलने के लिए इस आसान सवाल का सही जवाब दें:
              </p>

              <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] py-3 px-4 text-center">
                <p className="text-2xl font-extrabold text-[#1E1B4B] tabular-nums">
                  {challenge.a} + {challenge.b} = ?
                </p>
              </div>

              <input
                type="number"
                inputMode="numeric"
                value={parentAnswer}
                onChange={(e) => {
                  setParentAnswer(e.target.value);
                  if (parentError) setParentError('');
                }}
                placeholder="सही उत्तर लिखें..."
                autoFocus
                className="w-full min-h-[46px] px-4 rounded-2xl border-2 border-slate-200 focus:border-[#7C3AED] focus:outline-none text-base font-extrabold text-[#1E1B4B]"
              />

              {parentError && (
                <p className="text-xs font-bold text-[#BE123C] bg-[#FFE4E6] px-3 py-2 rounded-xl">
                  {parentError}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowParentUnlock(false)}
                  className="flex-1 min-h-[44px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-extrabold text-sm cursor-pointer"
                >
                  Unlock App
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// HOME -> ALL SHOWCASE FOR AGE-LOCKED KIDS ZONE (4-12 YEARS)
// ============================================================================
export function AllKidsZoneShowcase({ onOpenKidsZone }: AllKidsZoneShowcaseProps) {
  return (
    <section className="mx-3 my-4 rounded-3xl bg-gradient-to-br from-[#FFFBEB] via-[#FFF7ED] to-[#FDF2F8] border-2 border-[#FACC15] p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF6B35] to-[#EC4899] text-white flex items-center justify-center shrink-0 shadow">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#B45309]">
              4–12 Years · Age Lock (1–12 साल) · Kids Safe Mode
            </p>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E1B4B]">
              Kids Zone — Cartoon, Learning & Puzzle
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenKidsZone('cartoon')}
          className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF6B35] hover:bg-[#EA580C] text-white font-extrabold text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto shadow-sm"
        >
          <Sparkles className="w-4 h-4" />
          <span>Kids Zone खोलें</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Kids Modules Inside Locked Kids Zone */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3.5">
        <button
          type="button"
          onClick={() => onOpenKidsZone('cartoon')}
          className="text-left rounded-2xl bg-white border-2 border-[#FED7AA] hover:border-[#FF6B35] p-3.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="w-9 h-9 rounded-xl bg-[#FFEDD5] text-[#EA580C] flex items-center justify-center">
              <Tv className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-extrabold text-[#EA580C]">6 Episodes · 2:00</span>
          </div>
          <p className="font-extrabold text-sm text-[#1E1B4B]">Kids Cartoon</p>
          <p className="text-xs text-slate-600 mt-0.5">
            {CARTOON_CHARACTERS.map((c) => c.nameEn).join(', ')} — Funny + हिंदी सीख
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenKidsZone('learning')}
          className="text-left rounded-2xl bg-white border-2 border-[#BAE6FD] hover:border-[#0EA5E9] p-3.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="w-9 h-9 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-extrabold text-[#0284C7]">50 Lessons</span>
          </div>
          <p className="font-extrabold text-sm text-[#1E1B4B]">Kids Learning</p>
          <p className="text-xs text-slate-600 mt-0.5">
            बोलकर पढ़ाने वाले पाठ · सही / गलत आवाज़ के साथ
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenKidsZone('puzzle')}
          className="text-left rounded-2xl bg-white border-2 border-[#FBCFE8] hover:border-[#EC4899] p-3.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="w-9 h-9 rounded-xl bg-[#FCE7F3] text-[#DB2777] flex items-center justify-center">
              <Puzzle className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-extrabold text-[#DB2777]">4–12 Years</span>
          </div>
          <p className="font-extrabold text-sm text-[#1E1B4B]">Kids Puzzle</p>
          <p className="text-xs text-slate-600 mt-0.5">
            बच्चों का दिमाग तेज़ करने वाले मज़ेदार पज़ल
          </p>
        </button>
      </div>

      {/* Quick Preview of Chintu-Golu-Chutki Episodes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {KIDS_CARTOON_EPISODES.slice(0, 3).map((ep) => (
          <button
            key={ep.id}
            type="button"
            onClick={() => onOpenKidsZone('cartoon', ep.id)}
            className="text-left rounded-2xl bg-white border border-[#FDE68A] hover:border-[#FF6B35] px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
          >
            <div className="min-w-0">
              <p className="font-extrabold text-xs text-[#1E1B4B] truncate">{ep.titleHindi}</p>
              <p className="text-[11px] font-bold text-[#7C3AED] truncate">सीख: {ep.seekhShortTag}</p>
            </div>
            <span
              style={{ backgroundColor: ep.themeColor }}
              className="w-8 h-8 rounded-full text-white flex items-center justify-center shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
