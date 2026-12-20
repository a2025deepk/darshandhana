import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Play,
  RotateCcw,
  Share2,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useAppLanguage } from '../../context/LanguageContext';
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS, QuizCategoryId, QuizQuestion } from './quizBank';
import { downloadBlob, renderSummaryCardPng, shareOrDownloadFile } from './toolExportHelpers';

interface QuizMockTestViewProps {
  onToast: (msg: string) => void;
}

type QuizPhase = 'setup' | 'playing' | 'result';

export function QuizMockTestView({ onToast }: QuizMockTestViewProps) {
  const { lang, t } = useAppLanguage();
  const [category, setCategory] = useState<QuizCategoryId>('all');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [timedMode, setTimedMode] = useState<boolean>(true);
  const [phase, setPhase] = useState<QuizPhase>('setup');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [totalTimeSpent, setTotalTimeSpent] = useState<number>(0);
  const [busy, setBusy] = useState(false);

  const pool = useMemo(
    () =>
      category === 'all'
        ? QUIZ_QUESTIONS
        : QUIZ_QUESTIONS.filter((q) => q.category === category),
    [category]
  );

  const startQuiz = () => {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(questionCount, shuffled.length));
    setQuestions(chosen);
    setAnswers({});
    setCurrentIdx(0);
    setSecondsLeft(30);
    setTotalTimeSpent(0);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing' || !timedMode) return;
    const currentQ = questions[currentIdx];
    if (!currentQ || answers[currentQ.id] !== undefined) return;

    const timer = window.setInterval(() => {
      setTotalTimeSpent((s) => s + 1);
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          // Time up — mark unanswered (-1) so explanation displays
          setAnswers((a) => ({ ...a, [currentQ.id]: -1 }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, timedMode, currentIdx, questions, answers]);

  const currentQ = questions[currentIdx];
  const selectedOpt = currentQ ? answers[currentQ.id] : undefined;
  const isAnswered = selectedOpt !== undefined;

  const handleSelectOption = (idx: number) => {
    if (!currentQ || isAnswered) return;
    setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }));
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      setPhase('result');
    } else {
      setCurrentIdx((i) => i + 1);
      setSecondsLeft(30);
    }
  };

  const stats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    for (const q of questions) {
      const a = answers[q.id];
      if (a === undefined || a === -1) skipped += 1;
      else if (a === q.answerIndex) correct += 1;
      else wrong += 1;
    }
    const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    const grade =
      pct >= 90 ? 'A+ Outstanding' : pct >= 75 ? 'A Excellent' : pct >= 60 ? 'B Good' : pct >= 40 ? 'C Keep Going' : 'Practice More';
    return { correct, wrong, skipped, pct, grade };
  }, [questions, answers]);

  const renderDualText = (hi: string, en: string) => {
    if (lang === 'hi') return hi;
    if (lang === 'en') return en;
    return `${hi}\n${en}`;
  };

  const handleDownloadScorecard = async () => {
    setBusy(true);
    try {
      const catLabel = QUIZ_CATEGORIES.find((c) => c.id === category);
      const blob = await renderSummaryCardPng({
        badge: 'QUIZ SCORECARD • 100% FREE',
        title: catLabel ? `${catLabel.en} Mock Test` : 'GK Mock Test',
        rows: [
          { label: 'Score (अंक)', value: `${stats.correct} / ${questions.length}`, highlight: true },
          { label: 'Accuracy (सटीकता)', value: `${stats.pct}%` },
          { label: 'Right / Wrong', value: `${stats.correct} ✓  /  ${stats.wrong} ✕` },
          { label: 'Time Taken (समय)', value: `${totalTimeSpent} sec` },
          { label: 'Grade (रैंक)', value: stats.grade, highlight: true },
        ],
        footer: 'Challenge friends free with SevaHub Quiz!',
      });
      downloadBlob(blob, `quiz-scorecard-${stats.correct}-of-${questions.length}.png`);
      onToast(t('स्कोरकार्ड फ्री डाउनलोड हो गया!', 'Scorecard downloaded free!'));
    } finally {
      setBusy(false);
    }
  };

  const handleShareScore = async () => {
    setBusy(true);
    try {
      const blob = await renderSummaryCardPng({
        badge: 'QUIZ SCORECARD • 100% FREE',
        title: 'My Mock Test Score',
        rows: [
          { label: 'Score', value: `${stats.correct} / ${questions.length}`, highlight: true },
          { label: 'Accuracy', value: `${stats.pct}%` },
          { label: 'Grade', value: stats.grade, highlight: true },
        ],
      });
      await shareOrDownloadFile({
        title: 'SevaHub Quiz Scorecard',
        text: `मैंने SevaHub Quiz में ${stats.correct}/${questions.length} (${stats.pct}%) स्कोर किया! क्या आप मुझसे बेहतर कर सकते हैं?`,
        blob,
        filename: `quiz-score-${stats.correct}.png`,
        onToast,
      });
    } finally {
      setBusy(false);
    }
  };

  if (phase === 'setup') {
    return (
      <div className="rounded-3xl bg-white border border-emerald-200 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-black text-[#0F172A]">
              {t('03. क्विज़ और मॉक टेस्ट (SSC · रेलवे · दैनिक GK)', '03. Quiz & Mock Test (SSC · Railway · GK)')}
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              {t(
                'हिंदी व अंग्रेज़ी दोनों भाषाओं में टाइमर वाला टेस्ट खेलें, सही जवाब की व्याख्या पढ़ें और स्कोरकार्ड फ्री डाउनलोड व शेयर करें।',
                'Timed bilingual quiz with full explanations, free scorecard download & WhatsApp share.'
              )}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black">
            {t('हिन्दी + English • Free', 'Bilingual • Free')}
          </span>
        </div>

        {/* Category Picker */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-slate-800">
            {t('विषय चुनें (Select Category)', 'Select Category')}
          </div>
          <div className="flex flex-wrap gap-2">
            {QUIZ_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                  category === c.id
                    ? 'bg-[#065F46] text-white border-[#065F46]'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-emerald-50'
                }`}
              >
                {t(c.hi, c.en)}
              </button>
            ))}
          </div>
        </div>

        {/* Count & Timer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-800">
              {t('प्रश्नों की संख्या', 'Number of Questions')}
            </div>
            <div className="flex gap-2">
              {[5, 10, 15, 20].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  disabled={cnt > pool.length && pool.length < 5 ? false : cnt > pool.length}
                  onClick={() => setQuestionCount(cnt)}
                  className={`flex-1 min-h-[42px] rounded-xl text-xs font-black border cursor-pointer disabled:opacity-40 ${
                    questionCount === cnt
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-white text-slate-800 border-slate-300'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-800">
              {t('टेस्ट मोड', 'Test Mode')}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTimedMode(true)}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 cursor-pointer ${
                  timedMode
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{t('30s टाइमर', 'Timed 30s')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTimedMode(false)}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                  !timedMode
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {t('प्रैक्टिस मोड', 'Practice Mode')}
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={startQuiz}
          className="w-full min-h-[50px] rounded-2xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-black flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{t('टेस्ट शुरू करें (Start Mock Test)', 'Start Mock Test')}</span>
        </button>
      </div>
    );
  }

  if (phase === 'playing' && currentQ) {
    return (
      <div className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
          <span className="px-3 py-1 rounded-xl bg-emerald-50 text-[#065F46] border border-emerald-200 font-mono-num">
            {t('प्रश्न', 'Question')} {currentIdx + 1} / {questions.length}
          </span>
          {timedMode && (
            <span
              className={`px-3 py-1 rounded-xl font-mono-num flex items-center gap-1.5 border ${
                secondsLeft <= 8
                  ? 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{secondsLeft}s</span>
            </span>
          )}
        </div>

        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-[#047857] transition-all duration-300"
            style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
          />
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <h4 className="font-display text-base sm:text-lg font-black text-[#0F172A] whitespace-pre-line leading-snug">
            {renderDualText(currentQ.qHi, currentQ.qEn)}
          </h4>
        </div>

        <div className="space-y-2.5">
          {currentQ.options.map((opt, i) => {
            const isCorrect = i === currentQ.answerIndex;
            const isPicked = i === selectedOpt;
            let cls =
              'bg-white border-slate-300 text-slate-900 hover:bg-emerald-50 hover:border-emerald-300';
            if (isAnswered) {
              if (isCorrect) cls = 'bg-emerald-50 border-emerald-600 text-emerald-950 ring-1 ring-emerald-500';
              else if (isPicked) cls = 'bg-rose-50 border-rose-500 text-rose-900';
              else cls = 'bg-slate-50 border-slate-200 text-slate-500';
            }

            return (
              <button
                key={i}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(i)}
                className={`w-full text-left p-3.5 rounded-2xl border-2 transition flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${cls}`}
              >
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-black/5 flex items-center justify-center text-xs font-black shrink-0">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className="text-xs sm:text-sm font-bold whitespace-pre-line leading-snug">
                    {renderDualText(opt.hi, opt.en)}
                  </span>
                </div>
                {isAnswered && isCorrect && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                {isAnswered && isPicked && !isCorrect && (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-1.5">
            <div className="text-xs font-black text-amber-900">
              {selectedOpt === currentQ.answerIndex
                ? t('✓ बिल्कुल सही जवाब!', '✓ Correct Answer!')
                : selectedOpt === -1
                  ? t('समय समाप्त! सही उत्तर ऊपर हरे रंग में है।', 'Time Up! Correct answer highlighted above.')
                  : t('✕ गलत जवाब — नीचे व्याख्या पढ़ें:', '✕ Wrong Answer — Read Explanation:')}
            </div>
            <p className="text-xs font-medium text-amber-950 whitespace-pre-line leading-relaxed">
              {renderDualText(currentQ.expHi, currentQ.expEn)}
            </p>
          </div>
        )}

        <div className="flex justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer"
          >
            {t('बाहर निकलें', 'Exit')}
          </button>
          <button
            type="button"
            disabled={!isAnswered}
            onClick={handleNext}
            className="min-h-[44px] px-6 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:opacity-40 text-white text-xs sm:text-sm font-black cursor-pointer"
          >
            {currentIdx + 1 >= questions.length
              ? t('स्कोरकार्ड देखें →', 'View Scorecard →')
              : t('अगला प्रश्न →', 'Next Question →')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white border border-emerald-200 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Trophy className="w-9 h-9" />
          </div>
          <h3 className="font-display text-xl font-black text-[#0F172A]">
            {t('आपका स्कोरकार्ड (Mock Test Result)', 'Your Quiz Scorecard')}
          </h3>
          <div className="font-mono-num text-4xl font-black text-[#047857]">
            {stats.correct} / {questions.length}
          </div>
          <div className="inline-flex px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-xs font-black">
            {stats.pct}% • {stats.grade}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-emerald-50 p-3 border border-emerald-200">
            <div className="font-mono-num text-xl font-black text-emerald-700">{stats.correct}</div>
            <div className="text-[11px] font-bold text-emerald-900">{t('सही', 'Correct')}</div>
          </div>
          <div className="rounded-2xl bg-rose-50 p-3 border border-rose-200">
            <div className="font-mono-num text-xl font-black text-rose-700">{stats.wrong}</div>
            <div className="text-[11px] font-bold text-rose-900">{t('गलत', 'Wrong')}</div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 border border-slate-200">
            <div className="font-mono-num text-xl font-black text-slate-700">{stats.skipped}</div>
            <div className="text-[11px] font-bold text-slate-800">{t('छोड़े गए', 'Skipped')}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadScorecard()}
            className="min-h-[46px] px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t('स्कोरकार्ड डाउनलोड', 'Download Card')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleShareScore()}
            className="min-h-[46px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{t('WhatsApp शेयर', 'Share Score')}</span>
          </button>
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="min-h-[46px] px-4 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('फिर से खेलें', 'Play Again')}</span>
          </button>
        </div>

        {/* Review list */}
        <div className="space-y-2.5 pt-3 border-t border-slate-200">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
            {t('उत्तर व्याख्या (Answer Review)', 'Answer Review & Explanations')}
          </h4>
          {questions.map((q, idx) => {
            const picked = answers[q.id];
            const ok = picked === q.answerIndex;
            return (
              <div
                key={q.id}
                className={`p-3 rounded-2xl border text-xs space-y-1 ${
                  ok ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/50 border-rose-200'
                }`}
              >
                <div className="font-extrabold text-slate-900 whitespace-pre-line">
                  {idx + 1}. {renderDualText(q.qHi, q.qEn)}
                </div>
                <div className="font-bold text-[#065F46]">
                  {t('सही जवाब:', 'Correct:')}{' '}
                  {renderDualText(q.options[q.answerIndex].hi, q.options[q.answerIndex].en)}
                </div>
                <p className="text-slate-700 whitespace-pre-line">
                  {renderDualText(q.expHi, q.expEn)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
