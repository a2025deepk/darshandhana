import {
  Award,
  BookOpen,
  Check,
  GraduationCap,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  KIDS_50_LESSONS,
  KIDS_SUBJECT_TABS,
  KidsLesson50,
  KidsSubjectId,
} from '../data/kidsLessons50';

type DualLang = 'hi' | 'en';

function playQuizChime(correct: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = correct ? [523.25, 659.25, 783.99] : [260, 210];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = correct ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.1;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // Ignore if AudioContext is locked
  }
}

function speakTextAloud(
  text: string,
  lang: DualLang,
  onStart?: () => void,
  onEnd?: () => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
  u.rate = 0.92;
  u.onstart = () => onStart?.();
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export function KidsLearningView({ onToast }: { onToast?: (msg: string) => void }) {
  const [lang, setLang] = useState<DualLang>('hi');
  const [subject, setSubject] = useState<KidsSubjectId>('all');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [activeLessonId, setActiveLessonId] = useState<string>(KIDS_50_LESSONS[0].id);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const subjectLessons = useMemo(
    () =>
      subject === 'all'
        ? KIDS_50_LESSONS
        : KIDS_50_LESSONS.filter((lesson) => lesson.subject === subject),
    [subject]
  );

  const currentIdx = Math.max(
    0,
    subjectLessons.findIndex((l) => l.id === activeLessonId)
  );
  const currentLesson: KidsLesson50 = subjectLessons[currentIdx] ?? subjectLessons[0];
  const chosenKey = selectedAnswers[currentLesson.id] ?? null;
  const chosenOpt = currentLesson.options.find((o) => o.key === chosenKey) ?? null;
  const correctOpt = currentLesson.options.find((o) => o.isCorrect) ?? currentLesson.options[0];

  const totalScore = KIDS_50_LESSONS.reduce((acc, lesson) => {
    const ans = selectedAnswers[lesson.id];
    const ok = lesson.options.find((o) => o.key === ans)?.isCorrect;
    return acc + (ok ? 1 : 0);
  }, 0);

  const speakLessonFull = (lesson: KidsLesson50) => {
    const optionsSpoken = lesson.options
      .map((o) => `${o.key}: ${lang === 'hi' ? o.textHi : o.textEn}`)
      .join('. ');
    const text =
      lang === 'hi'
        ? `पाठ ${lesson.lessonNumber}. ${lesson.learnFactHi} सवाल है: ${lesson.questionHi} आपके विकल्प हैं: ${optionsSpoken}`
        : `Lesson ${lesson.lessonNumber}. ${lesson.learnFactEn} Question: ${lesson.questionEn} Options are: ${optionsSpoken}`;
    speakTextAloud(
      text,
      lang,
      () => setSpeaking(true),
      () => setSpeaking(false)
    );
  };

  const handleToggleSpeakLesson = () => {
    if (speaking) {
      window.speechSynthesis?.cancel();
      setSpeaking(false);
      return;
    }
    speakLessonFull(currentLesson);
  };

  const handleSelectOption = (key: 'A' | 'B' | 'C' | 'D', isCorrect: boolean) => {
    if (chosenKey) return;
    setSelectedAnswers((prev) => ({ ...prev, [currentLesson.id]: key }));
    playQuizChime(isCorrect);

    if (voiceEnabled) {
      const verdictText = isCorrect
        ? lang === 'hi'
          ? `शाबाश! बिल्कुल सही जवाब, राइट आंसर! ${currentLesson.explainHi}`
          : `Awesome! Right Answer! ${currentLesson.explainEn}`
        : lang === 'hi'
          ? `ओह! यह गलत जवाब है, रॉन्ग आंसर! सही जवाब है विकल्प ${correctOpt.key}, ${correctOpt.textHi}। ${currentLesson.explainHi}`
          : `Oops! Wrong Answer! The right answer is option ${correctOpt.key}, ${correctOpt.textEn}. ${currentLesson.explainEn}`;

      window.setTimeout(() => {
        speakTextAloud(
          verdictText,
          lang,
          () => setSpeaking(true),
          () => setSpeaking(false)
        );
      }, 220);
    }

    onToast?.(
      isCorrect
        ? lang === 'hi'
          ? 'शाबाश! सही जवाब (Right Answer) ✓ (+1 Star)'
          : 'Awesome! Right Answer ✓ (+1 Star)'
        : lang === 'hi'
          ? `गलत जवाब (Wrong Answer) ✗ — सही जवाब: ${correctOpt.key}. ${correctOpt.textHi}`
          : `Wrong Answer ✗ — Right Answer: ${correctOpt.key}. ${correctOpt.textEn}`
    );
  };

  const handleRetryCurrent = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[currentLesson.id];
      return next;
    });
  };

  const handleGoLesson = (lesson: KidsLesson50) => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setActiveLessonId(lesson.id);
    if (voiceEnabled) {
      window.setTimeout(() => speakLessonFull(lesson), 180);
    }
  };

  const handleResetQuiz = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setSelectedAnswers({});
    setSubject('all');
    setActiveLessonId(KIDS_50_LESSONS[0].id);
    onToast?.('Saare 50 Kids Learning Lessons reset ho gaye — fir se kheliye!');
  };

  return (
    <div className="space-y-4 pb-8">
      <div className="rounded-3xl bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#1E1B4B] border border-fuchsia-400/35 p-4 sm:p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
              <GraduationCap className="w-4 h-4" />
              <span>50 Learning Lessons · All Subjects · बोलने वाला (Right / Wrong Voice)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white mt-1">
              बच्चों के 50 बोलने वाले Learning Lessons (हर Subject से)
            </h1>
            <p className="text-xs text-purple-100/80 mt-1">
              Image देखें, Sunien से सवाल सुनें और 4 Options में से सही चुनें — ऐप खुद बोलकर बताएगा Right या Wrong!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
              <span>
                Score: {totalScore} / {KIDS_50_LESSONS.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer border ${
                voiceEnabled
                  ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/10 border-white/15 text-white/75'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>बोलना: {voiceEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLang((p) => (p === 'hi' ? 'en' : 'hi'))}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
            >
              {lang === 'hi' ? 'हिंदी' : 'English'}
            </button>
            <button
              type="button"
              onClick={handleResetQuiz}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {KIDS_SUBJECT_TABS.map((s) => {
            const active = subject === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSubject(s.id);
                  const first =
                    s.id === 'all'
                      ? KIDS_50_LESSONS[0]
                      : KIDS_50_LESSONS.find((l) => l.subject === s.id) ?? KIDS_50_LESSONS[0];
                  setActiveLessonId(first.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-black/30 text-purple-100 hover:bg-black/45 border border-white/10'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {subjectLessons.map((lesson) => {
          const ans = selectedAnswers[lesson.id];
          const isSolved = Boolean(ans);
          const isRight = lesson.options.find((o) => o.key === ans)?.isCorrect;
          const active = lesson.id === currentLesson.id;
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => handleGoLesson(lesson)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                active
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : isSolved
                    ? isRight
                      ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                      : 'bg-rose-500/25 border border-rose-400/50 text-rose-200'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              <span>Lesson {lesson.lessonNumber}</span>
              {isSolved &&
                (isRight ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                ))}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="rounded-3xl overflow-hidden bg-[#171226] border border-purple-400/30 shadow-xl">
          <div className="relative aspect-video bg-black overflow-hidden">
            <img
              key={currentLesson.id}
              src={currentLesson.imageUrl}
              alt={currentLesson.titleEn}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />

            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-purple-950/85 border border-amber-400/40 text-[11px] font-extrabold text-amber-200">
              {currentLesson.badge}
            </span>

            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/70 border border-white/15 text-[10px] font-extrabold text-white">
              #{currentLesson.lessonNumber} / 50
            </span>

            {currentLesson.visualBanner && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4">
                <div className="px-5 py-2.5 rounded-2xl bg-black/75 backdrop-blur-sm border-2 border-amber-400/70 text-2xl sm:text-3xl font-display font-black text-amber-300 shadow-2xl">
                  {currentLesson.visualBanner}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base sm:text-lg font-display font-extrabold text-white leading-snug">
                {lang === 'hi' ? currentLesson.titleHi : currentLesson.titleEn}
              </h2>
              <button
                type="button"
                onClick={handleToggleSpeakLesson}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 shadow"
              >
                {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{speaking ? 'Stop' : 'Sunien'}</span>
              </button>
            </div>

            <div className="rounded-2xl bg-purple-500/15 border border-purple-400/25 p-3 text-xs sm:text-sm text-purple-50 font-semibold leading-relaxed">
              <span className="text-amber-300 font-extrabold mr-1.5">
                <BookOpen className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
                {lang === 'hi' ? 'सीखें:' : 'Learn:'}
              </span>
              {lang === 'hi' ? currentLesson.learnFactHi : currentLesson.learnFactEn}
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-[#19132B] border border-amber-400/35 p-4 sm:p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 text-[11px] font-extrabold">
              Question {currentLesson.lessonNumber} of {KIDS_50_LESSONS.length}
            </span>
            <span className="text-[11px] font-bold text-purple-200/80">
              4 Options · 1 Correct Tick (✓)
            </span>
          </div>

          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base sm:text-lg font-display font-extrabold text-white leading-snug">
              {lang === 'hi' ? currentLesson.questionHi : currentLesson.questionEn}
            </h3>
            <button
              type="button"
              onClick={handleToggleSpeakLesson}
              title="सवाल और ऑप्शन सुनें"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-amber-300 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="space-y-2.5">
            {currentLesson.options.map((opt) => {
              const isSelected = chosenKey === opt.key;
              const reveal = Boolean(chosenKey);
              const showGreenTick = reveal && opt.isCorrect;
              const showRedCross = reveal && isSelected && !opt.isCorrect;

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={reveal}
                  onClick={() => handleSelectOption(opt.key, opt.isCorrect)}
                  className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                    showGreenTick
                      ? 'bg-emerald-500/25 border-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.28)]'
                      : showRedCross
                        ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                        : reveal
                          ? 'bg-white/5 border-white/10 text-white/50'
                          : 'bg-white/10 hover:bg-purple-500/25 border-white/15 hover:border-amber-400 text-white cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 ${
                        showGreenTick
                          ? 'bg-emerald-500 text-slate-950'
                          : showRedCross
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/15 text-amber-200'
                      }`}
                    >
                      {opt.key}
                    </span>
                    <span className="text-sm font-bold truncate">
                      {lang === 'hi' ? opt.textHi : opt.textEn}
                    </span>
                  </div>

                  <span
                    className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      showGreenTick
                        ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                        : showRedCross
                          ? 'bg-rose-500 border-rose-300 text-white'
                          : 'border-white/30 text-transparent'
                    }`}
                  >
                    {showGreenTick ? (
                      <Check className="w-4 h-4 stroke-[3]" />
                    ) : showRedCross ? (
                      <XCircle className="w-4 h-4" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {chosenOpt && (
            <div
              className={`rounded-2xl p-3.5 border space-y-2.5 ${
                chosenOpt.isCorrect
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/50 text-rose-100'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Award className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    {chosenOpt.isCorrect
                      ? lang === 'hi'
                        ? '✓ सही जवाब (Right Answer!)'
                        : '✓ Right Answer!'
                      : lang === 'hi'
                        ? '✗ गलत जवाब (Wrong Answer!)'
                        : '✗ Wrong Answer!'}
                  </p>
                  <p className="text-xs sm:text-sm font-bold leading-snug text-white">
                    {lang === 'hi' ? currentLesson.explainHi : currentLesson.explainEn}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {!chosenOpt.isCorrect && (
                  <button
                    type="button"
                    onClick={handleRetryCurrent}
                    className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Try Again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const nextLesson = subjectLessons[(currentIdx + 1) % subjectLessons.length];
                    handleGoLesson(nextLesson);
                  }}
                  className="ml-auto px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Next Lesson →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
