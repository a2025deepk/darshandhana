import {
  Activity,
  Calendar,
  ChevronDown,
  ChevronUp,
  Compass,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  buildCopyrightFreeMatches,
  CopyrightFreeMatch,
  MatchFormat,
} from '../data/cricketMatchHub';

export type CricketSectionTab =
  | 'live'
  | 'upcoming'
  | 'schedule'
  | 'pitch'
  | 'predictions'
  | 'recent';

type CricketCategoryFilter = 'all' | 'india' | 't20' | 'odi' | 'test';
type LangMode = 'hi' | 'en';

const MANUAL_MATCHES_STORAGE_KEY = 'darshandhana_manual_cricket_updates_v1';

const SECTION_TABS: Array<{ id: CricketSectionTab; label: string; icon: typeof Activity }> = [
  { id: 'live', label: 'Score Update', icon: Activity },
  { id: 'upcoming', label: 'Upcoming', icon: Calendar },
  { id: 'schedule', label: 'Match Schedule', icon: Compass },
  { id: 'pitch', label: 'Pitch Report', icon: MapPin },
  { id: 'predictions', label: 'Player Predictions', icon: Target },
  { id: 'recent', label: 'Results', icon: Trophy },
];

const CATEGORY_CHIPS: Array<{ id: CricketCategoryFilter; label: string }> = [
  { id: 'all', label: 'All Formats' },
  { id: 'india', label: 'India & Jharkhand' },
  { id: 't20', label: 'T20' },
  { id: 'odi', label: 'ODI / 50-Over' },
  { id: 'test', label: 'Test / Multi-Day' },
];

function readManualMatches(): CopyrightFreeMatch[] {
  try {
    const raw = window.localStorage.getItem(MANUAL_MATCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CopyrightFreeMatch[]) : [];
  } catch {
    return [];
  }
}

function matchesCategoryFilter(match: CopyrightFreeMatch, cat: CricketCategoryFilter): boolean {
  if (cat === 'all') return true;
  if (cat === 'india') return match.regionTag === 'india';
  if (cat === 't20') return match.format === 'T20';
  if (cat === 'odi') return match.format === 'ODI';
  if (cat === 'test') return match.format === 'Test';
  return true;
}

export function CricketCenterView({
  initialSection = 'live',
  onToast,
}: {
  initialSection?: CricketSectionTab;
  onToast?: (msg: string) => void;
}) {
  const [section, setSection] = useState<CricketSectionTab>(initialSection);
  const [category, setCategory] = useState<CricketCategoryFilter>('all');
  const [lang, setLang] = useState<LangMode>('hi');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Instant-load copyright-free built-in matches + user's manual local score updates
  const builtInMatches = useMemo(() => buildCopyrightFreeMatches(), []);
  const [manualMatches, setManualMatches] = useState<CopyrightFreeMatch[]>(() =>
    readManualMatches()
  );

  // Manual Score Update composer (100% copyright-free local/custom match updater)
  const [showManualForm, setShowManualForm] = useState(false);
  const [teamAName, setTeamAName] = useState('');
  const [teamAScore, setTeamAScore] = useState('');
  const [teamBName, setTeamBName] = useState('');
  const [teamBScore, setTeamBScore] = useState('');
  const [venueInput, setVenueInput] = useState('JSCA Ground, Ranchi');
  const [formatInput, setFormatInput] = useState<MatchFormat>('T20');
  const [pitchNoteInput, setPitchNoteInput] = useState('');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const allMatches = useMemo(
    () => [...manualMatches, ...builtInMatches],
    [manualMatches, builtInMatches]
  );

  const counts = useMemo(
    () => ({
      update: allMatches.filter((m) => m.bucket === 'update').length,
      upcoming: allMatches.filter((m) => m.bucket === 'upcoming').length,
      result: allMatches.filter((m) => m.bucket === 'result').length,
      all: allMatches.length,
    }),
    [allMatches]
  );

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allMatches.filter((m) => {
      if (!matchesCategoryFilter(m, category)) return false;
      if (section === 'live' && m.bucket !== 'update') return false;
      if (section === 'upcoming' && m.bucket !== 'upcoming') return false;
      if (section === 'recent' && m.bucket !== 'result') return false;
      if (!q) return true;
      return (
        m.series.toLowerCase().includes(q) ||
        m.venue.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.teams[0].name.toLowerCase().includes(q) ||
        m.teams[1].name.toLowerCase().includes(q) ||
        m.format.toLowerCase().includes(q)
      );
    });
  }, [allMatches, category, section, searchQuery]);

  // Date-grouped upcoming & active fixtures for Date Schedule tab
  const scheduleByDate = useMemo(() => {
    const map = new Map<string, { dateLabel: string; items: CopyrightFreeMatch[] }>();
    const sorted = [...filteredMatches].sort((a, b) => a.dayOffset - b.dayOffset);
    for (const m of sorted) {
      const existing = map.get(m.dateKey);
      if (existing) existing.items.push(m);
      else map.set(m.dateKey, { dateLabel: m.dateLabel, items: [m] });
    }
    return Array.from(map.entries());
  }, [filteredMatches]);

  const handleSpeakAnalysis = (match: CopyrightFreeMatch) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast?.('Is browser mein voice narration uplabdh nahi hai.');
      return;
    }
    if (speakingId === match.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const text =
      lang === 'hi'
        ? `${match.teams[0].name} बनाम ${match.teams[1].name}। पिच रिपोर्ट: ${match.pitch.analysisHi} रणनीति: ${match.captainStrategyHi}`
        : `${match.teams[0].name} versus ${match.teams[1].name}. Pitch Report: ${match.pitch.analysisEn} Strategy: ${match.captainStrategyEn}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
    utter.rate = 0.96;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(match.id);
    window.speechSynthesis.speak(utter);
  };

  const handleAddManualUpdate = (e: FormEvent) => {
    e.preventDefault();
    if (!teamAName.trim() || !teamBName.trim()) return;

    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    const newMatch: CopyrightFreeMatch = {
      id: `manual-${Date.now()}`,
      series: 'Custom Local Score Update',
      regionTag: 'india',
      format: formatInput,
      bucket: 'update',
      statusNote: `Manual Score Update · ${timeStr}`,
      venue: venueInput.trim() || 'Local Cricket Ground',
      city: 'Jharkhand, India',
      dayOffset: 0,
      dateKey,
      dateLabel: `Today · Manual Update`,
      timeIst: timeStr,
      teams: [
        {
          name: teamAName.trim().slice(0, 40),
          abbr: teamAName.trim().slice(0, 3).toUpperCase(),
          accent: '#16A34A',
          scoreUpdate: teamAScore.trim() || 'Yet to bat',
        },
        {
          name: teamBName.trim().slice(0, 40),
          abbr: teamBName.trim().slice(0, 3).toUpperCase(),
          accent: '#2563EB',
          scoreUpdate: teamBScore.trim() || 'Yet to bat',
        },
      ],
      winEdge: { teamA: 50, teamB: 50 },
      pitch: {
        surfaceType: 'Local Ground Pitch Note',
        avgFirstInnings: formatInput === 'T20' ? '160–175 runs' : '250–270 runs',
        pacePercent: 50,
        spinPercent: 50,
        dewFactor: 'Local weather conditions',
        tossAdviceHi: 'मैदान की नमी और हवा के अनुसार टॉस का फैसला लें।',
        tossAdviceEn: 'Evaluate morning moisture and outfield speed at toss.',
        analysisHi:
          pitchNoteInput.trim() ||
          'स्थानीय मैदान पर संतुलित पिच है जहाँ शुरुआती ओवरों में सटीक लाइन-लेंथ से गेंदबाजी और फिर खुलकर बल्लेबाजी की जा सकती है।',
        analysisEn:
          pitchNoteInput.trim() ||
          'Balanced local ground surface offering steady bounce for disciplined batting and bowling.',
      },
      predictions: [
        {
          role: 'Key All-Rounder',
          focusPick: `${teamAName.trim()} / ${teamBName.trim()} Core All-Rounder`,
          reasonHi: 'बल्ले और गेंद दोनों से योगदान देने वाले खिलाड़ी लोकल मैचों में निर्णायक रहते हैं।',
          reasonEn: 'Multi-skill all-rounders consistently influence local match outcomes.',
          impactRating: 'High Impact',
        },
      ],
      captainStrategyHi: 'अनुभवी ऑलराउंडर और ओपनर को मुख्य भूमिका में रखें।',
      captainStrategyEn: 'Back experienced openers and utility all-rounders.',
      isManual: true,
    };

    setManualMatches((prev) => {
      const next = [newMatch, ...prev].slice(0, 20);
      try {
        window.localStorage.setItem(MANUAL_MATCHES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setTeamAName('');
    setTeamAScore('');
    setTeamBName('');
    setTeamBScore('');
    setPitchNoteInput('');
    setShowManualForm(false);
    setSection('live');
    onToast?.('Manual Score Update add ho gaya!');
  };

  const handleDeleteManual = (id: string) => {
    setManualMatches((prev) => {
      const next = prev.filter((m) => m.id !== id);
      try {
        window.localStorage.setItem(MANUAL_MATCHES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    onToast?.('Manual Score Update remove ho gaya.');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      {/* Clean Copyright-Free Header Card (Zero Spinner, Instant Render!) */}
      <section className="rounded-2xl bg-[#141720] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>100% Copyright-Free</span>
              <span aria-hidden="true">·</span>
              <span>No Live Score Stream</span>
              <span aria-hidden="true">·</span>
              <span>No Live Commentary</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
              Cricket Score Update, Pitch Report &amp; Match Schedule
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Hamare apne shabdon mein original Pitch Report, Player Predictions, Score Update aur Upcoming Match Schedule — bina kisi external website ki commentary ya copyrighted feed ke.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((p) => (p === 'hi' ? 'en' : 'hi'))}
              className="h-11 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Language: {lang === 'hi' ? 'हिंदी' : 'English'}
            </button>
            <button
              type="button"
              onClick={() => setShowManualForm((v) => !v)}
              className="h-11 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Score Update</span>
            </button>
          </div>
        </div>

        {/* Section Tabs — Single-Line 44px Touch Targets */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {SECTION_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            const countNum =
              tab.id === 'live'
                ? counts.update
                : tab.id === 'upcoming'
                  ? counts.upcoming
                  : tab.id === 'recent'
                    ? counts.result
                    : null;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`h-11 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#1D2230] hover:bg-[#252C3E] text-slate-200 border border-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
                {countNum !== null && (
                  <span className="font-mono tabular-nums opacity-80">({countNum})</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Optional Manual Local Score Update Composer */}
      {showManualForm && (
        <form
          onSubmit={handleAddManualUpdate}
          className="rounded-2xl bg-[#171C28] border border-emerald-400/35 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-white">
                Add Custom / Local Score Update (100% Copyright-Free)
              </h2>
              <p className="text-xs text-slate-400">
                Apne words mein kisi bhi local ya Jharkhand match ka manual score update add karein.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              aria-label="Close form"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={teamAName}
              onChange={(e) => setTeamAName(e.target.value)}
              placeholder="Team 1 Name (e.g. Ranchi XI)"
              className="h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <input
              type="text"
              value={teamAScore}
              onChange={(e) => setTeamAScore(e.target.value)}
              placeholder="Team 1 Score (e.g. 162/4)"
              className="h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <input
              type="text"
              required
              value={teamBName}
              onChange={(e) => setTeamBName(e.target.value)}
              placeholder="Team 2 Name (e.g. Dhanbad XI)"
              className="h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <input
              type="text"
              value={teamBScore}
              onChange={(e) => setTeamBScore(e.target.value)}
              placeholder="Team 2 Score (e.g. 98/3)"
              className="h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={venueInput}
              onChange={(e) => setVenueInput(e.target.value)}
              placeholder="Ground / Stadium Name"
              className="h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <select
              value={formatInput}
              onChange={(e) => setFormatInput(e.target.value as MatchFormat)}
              className="h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
            >
              <option value="T20">T20</option>
              <option value="ODI">ODI / 50-Over</option>
              <option value="Test">Test / Multi-Day</option>
            </select>
            <input
              type="text"
              value={pitchNoteInput}
              onChange={(e) => setPitchNoteInput(e.target.value)}
              placeholder="Apne words mein short Pitch Note (Optional)"
              className="h-11 px-3.5 rounded-xl bg-[#0F131C] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="h-10 px-4 rounded-xl bg-white/10 text-slate-200 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Save Score Update
            </button>
          </div>
        </form>
      )}

      {/* Format Filter + Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORY_CHIPS.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`h-10 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-[#141720] hover:bg-[#1D2230] text-slate-200 border border-white/10'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search team, Ranchi, T20, ODI..."
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#141720] border border-white/12 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area — Instant Render, Zero Loading Spinner! */}
      {filteredMatches.length === 0 ? (
        <div className="rounded-2xl bg-[#141720] border border-white/10 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-white">
            Is filter mein koi match nahi mila
          </p>
          <p className="text-xs text-slate-400">
            All Formats select karein ya search clear karein.
          </p>
        </div>
      ) : section === 'schedule' ? (
        /* DATE-WISE UPCOMING MATCH SCHEDULE */
        <div className="space-y-5">
          {scheduleByDate.map(([dateKey, group]) => (
            <section key={dateKey} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>{group.dateLabel}</span>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {group.items.length} {group.items.length === 1 ? 'Match' : 'Matches'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {group.items.map((match) => (
                  <article
                    key={match.id}
                    className="rounded-2xl bg-[#141720] border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="font-semibold text-emerald-300 truncate">
                        {match.format} · {match.series}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300 shrink-0">
                        {match.timeIst}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="font-display text-base font-extrabold text-white truncate">
                          {match.teams[0].name} vs {match.teams[1].name}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {match.venue}, {match.city}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300 truncate">
                        Pitch: {match.pitch.surfaceType}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSection('pitch');
                          setExpandedId(match.id);
                        }}
                        className="text-amber-300 hover:text-amber-200 font-bold whitespace-nowrap cursor-pointer shrink-0"
                      >
                        Pitch &amp; Picks →
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* SCORE UPDATE / UPCOMING / PITCH REPORT / PLAYER PREDICTIONS / RESULTS CARDS */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredMatches.map((match) => {
            const isOpen =
              section === 'pitch' || section === 'predictions' || expandedId === match.id;
            const isSpeaking = speakingId === match.id;

            return (
              <article
                key={match.id}
                className="rounded-2xl bg-[#141720] border border-white/10 p-4 sm:p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3.5">
                  {/* Top Clean Metadata Row (Zero Pill Clusters!) */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-emerald-300 shrink-0">{match.format}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{match.series}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-amber-300">
                        {match.dateLabel}
                      </span>
                      {match.isManual && (
                        <button
                          type="button"
                          onClick={() => handleDeleteManual(match.id)}
                          aria-label="Delete manual update"
                          className="w-7 h-7 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Teams & Factual Score Update Rows */}
                  <div className="space-y-2.5">
                    {match.teams.map((team) => (
                      <div
                        key={team.name}
                        className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-[#1A202E]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-9 h-9 rounded-lg text-[11px] font-mono font-extrabold text-white flex items-center justify-center shrink-0"
                            style={{ backgroundColor: team.accent }}
                          >
                            {team.abbr}
                          </span>
                          <span className="font-display text-sm sm:text-base font-bold text-white truncate">
                            {team.name}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-xs sm:text-sm font-extrabold text-amber-200 shrink-0">
                          {team.scoreUpdate}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Match Status & Venue Line */}
                  <div className="space-y-1 text-xs">
                    <div className="font-semibold text-emerald-300">{match.statusNote}</div>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {match.venue}, {match.city} · {match.timeIst}
                      </span>
                    </div>
                  </div>

                  {/* Win Prediction Meter (Editorial Estimate) */}
                  {match.bucket !== 'result' && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 tabular-nums">
                        <span>
                          {match.teams[0].abbr} Prediction: {match.winEdge.teamA}%
                        </span>
                        <span>
                          {match.teams[1].abbr} Prediction: {match.winEdge.teamB}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${match.winEdge.teamA}%`,
                            backgroundColor: match.teams[0].accent,
                          }}
                        />
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${match.winEdge.teamB}%`,
                            backgroundColor: match.teams[1].accent,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Original Pitch Report & Player Predictions Panel */}
                  {isOpen && (
                    <div className="pt-3 border-t border-white/10 space-y-4">
                      {/* Pitch Report Section */}
                      {(section !== 'predictions' || expandedId === match.id) && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5" />
                              <span>Original Pitch Report ({match.city})</span>
                            </h3>
                            <button
                              type="button"
                              onClick={() => handleSpeakAnalysis(match)}
                              className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              {isSpeaking ? (
                                <VolumeX className="w-3.5 h-3.5" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                              <span>{isSpeaking ? 'Stop' : 'सुनें'}</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs bg-[#10141F] rounded-xl p-3">
                            <div>
                              <span className="text-slate-400 block text-[11px]">Surface</span>
                              <span className="font-bold text-white">{match.pitch.surfaceType}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[11px]">
                                Avg 1st Innings
                              </span>
                              <span className="font-mono tabular-nums font-bold text-emerald-300">
                                {match.pitch.avgFirstInnings}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[11px]">
                                Pace vs Spin
                              </span>
                              <span className="font-mono tabular-nums font-bold text-sky-300">
                                Pace {match.pitch.pacePercent}% · Spin {match.pitch.spinPercent}%
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[11px]">Dew / Weather</span>
                              <span className="font-semibold text-slate-200">
                                {match.pitch.dewFactor}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                            {lang === 'hi' ? match.pitch.analysisHi : match.pitch.analysisEn}
                          </p>
                          <p className="text-xs text-amber-200/90 leading-relaxed">
                            <strong>Toss Tip:</strong>{' '}
                            {lang === 'hi'
                              ? match.pitch.tossAdviceHi
                              : match.pitch.tossAdviceEn}
                          </p>
                        </div>
                      )}

                      {/* Player Predictions Section */}
                      {(section !== 'pitch' || expandedId === match.id) && (
                        <div className="space-y-2.5">
                          <h3 className="text-xs font-extrabold text-sky-300 flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5" />
                            <span>Original Player Predictions &amp; Role Picks</span>
                          </h3>

                          <div className="space-y-2">
                            {match.predictions.map((pred) => (
                              <div
                                key={`${match.id}-${pred.role}`}
                                className="rounded-xl bg-[#10141F] p-3 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-bold text-white">{pred.focusPick}</span>
                                  <span className="text-[11px] font-bold text-emerald-300 shrink-0">
                                    {pred.impactRating}
                                  </span>
                                </div>
                                <div className="text-[11px] text-amber-300 font-semibold">
                                  {pred.role}
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                  {lang === 'hi' ? pred.reasonHi : pred.reasonEn}
                                </p>
                              </div>
                            ))}
                          </div>

                          <div className="rounded-xl bg-[#1A202E] p-3 text-xs text-slate-200 leading-relaxed">
                            <strong className="text-amber-300">Captain Strategy: </strong>
                            {lang === 'hi' ? match.captainStrategyHi : match.captainStrategyEn}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Expand / Collapse Footer Button */}
                {section !== 'pitch' && section !== 'predictions' && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((prev) => (prev === match.id ? null : match.id))
                    }
                    className="w-full h-11 rounded-xl bg-[#1D2333] hover:bg-[#252D42] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isOpen ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>Hide Pitch Report &amp; Player Predictions</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>View Pitch Report &amp; Player Predictions</span>
                      </>
                    )}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Compact Instant-Load Showcase rendered inside Home -> 'All'
 * (100% Copyright-Free, Zero Network Spinner, Score Update + Pitch + Upcoming Schedule).
 */
export function AllCricketLiveShowcase({
  onOpenSection,
}: {
  onOpenSection: (cat: 'Score Update' | 'Pitch & Predictions' | 'Match Schedule') => void;
}) {
  const matches = useMemo(() => buildCopyrightFreeMatches().slice(0, 5), []);

  return (
    <section
      aria-label="Cricket Score Update, Pitch Report & Upcoming Schedule"
      className="px-3 py-3.5 bg-[#0E1320] border-b border-white/10 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <span>100% Copyright-Free</span>
            <span aria-hidden="true">·</span>
            <span>No Live Commentary</span>
          </div>
          <h2 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
            Cricket Score Update, Pitch Report &amp; Upcoming Schedule
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenSection('Score Update')}
            className="h-9 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            Score Update
          </button>
          <button
            type="button"
            onClick={() => onOpenSection('Pitch & Predictions')}
            className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Pitch &amp; Picks
          </button>
          <button
            type="button"
            onClick={() => onOpenSection('Match Schedule')}
            className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Schedule →
          </button>
        </div>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
        {matches.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() =>
              onOpenSection(m.bucket === 'upcoming' ? 'Match Schedule' : 'Score Update')
            }
            className="w-64 sm:w-72 shrink-0 rounded-xl bg-[#151B2B] hover:bg-[#1B2235] border border-white/10 p-3 text-left space-y-2.5 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="font-bold text-emerald-300 truncate">
                {m.format} · {m.city}
              </span>
              <span className="font-mono tabular-nums text-amber-300 shrink-0">
                {m.dateLabel.split('·')[0].trim()}
              </span>
            </div>

            <div className="space-y-1.5">
              {m.teams.map((t) => (
                <div key={t.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white truncate">{t.name}</span>
                  <span className="font-mono tabular-nums font-bold text-amber-200 shrink-0">
                    {t.scoreUpdate}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 text-[11px] text-slate-300 truncate">
              Pitch: {m.pitch.surfaceType}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
