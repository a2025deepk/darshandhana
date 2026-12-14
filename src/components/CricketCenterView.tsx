import {
  Activity,
  Calendar,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

export type CricketSectionTab =
  | 'live'
  | 'upcoming'
  | 'schedule'
  | 'pitch'
  | 'predictions'
  | 'recent';

type CricketCategoryFilter = 'all' | 'india' | 't20' | 'odi' | 'test';

interface CricketTeamScore {
  name: string;
  abbr: string;
  score: string;
  isWinner: boolean;
}

interface CricketPitchReport {
  surfaceType: string;
  avgFirstInnings: string;
  pacePercent: number;
  spinPercent: number;
  tossAdvice: string;
  summaryHi: string;
  summaryEn: string;
}

interface CricketPlayerPrediction {
  role: string;
  pickTitle: string;
  reasonHi: string;
  reasonEn: string;
  confidence: string;
}

interface CricketMatchCard {
  id: string;
  series: string;
  title: string;
  shortTitle: string;
  formatLabel: string;
  state: 'live' | 'upcoming' | 'recent';
  statusText: string;
  venue: string;
  isoDate: string;
  dateKey: string;
  dateLabel: string;
  timeIstLabel: string;
  note: string;
  teams: [CricketTeamScore, CricketTeamScore];
  winProbability: {
    teamA: number;
    teamB: number;
  };
  pitchReport: CricketPitchReport;
  playerPredictions: CricketPlayerPrediction[];
  captainTipHi: string;
  captainTipEn: string;
}

interface CricketCenterResponse {
  matches: CricketMatchCard[];
  counts: {
    all: number;
    live: number;
    upcoming: number;
    recent: number;
  };
  updatedAt: string;
  source: string;
}

const SECTION_TABS: Array<{ id: CricketSectionTab; label: string; icon: typeof Activity }> = [
  { id: 'live', label: 'Score Update', icon: Activity },
  { id: 'upcoming', label: 'Upcoming', icon: Calendar },
  { id: 'schedule', label: 'Date Schedule', icon: Compass },
  { id: 'pitch', label: 'Pitch Report', icon: MapPin },
  { id: 'predictions', label: 'Player Predictions', icon: Target },
  { id: 'recent', label: 'Results', icon: Trophy },
];

const CATEGORY_CHIPS: Array<{ id: CricketCategoryFilter; label: string }> = [
  { id: 'all', label: 'All Formats' },
  { id: 'india', label: 'India & Domestic' },
  { id: 't20', label: 'T20' },
  { id: 'odi', label: 'ODI / 50-Over' },
  { id: 'test', label: 'Test / Multi-Day' },
];

function matchesCategoryFilter(match: CricketMatchCard, cat: CricketCategoryFilter): boolean {
  if (cat === 'all') return true;
  if (cat === 'india') {
    const hay = `${match.series} ${match.title} ${match.venue} ${match.note}`.toLowerCase();
    return /india|ranchi|vijay hazare|ranji|mumbai|bengaluru|chennai|delhi|kolkata|ispl|jharkhand|karnataka|keralam|assam|tripura/i.test(
      hay
    );
  }
  if (cat === 't20') return match.formatLabel === 'T20';
  if (cat === 'odi') return match.formatLabel.includes('ODI');
  if (cat === 'test') return match.formatLabel.includes('Test');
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
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<CricketCenterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [fanVotes, setFanVotes] = useState<Record<string, 'A' | 'B'>>({});

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const loadCricketData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch('/api/cricket/live');
        if (!res.ok) throw new Error('Failed');
        const json = (await res.json()) as CricketCenterResponse;
        setData(json);
      } catch {
        if (!silent) onToast?.('Score update refresh mein dikkat aayi — dobara try karein.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    loadCricketData(false);
    const interval = window.setInterval(() => loadCricketData(true), 45_000);
    return () => window.clearInterval(interval);
  }, [loadCricketData]);

  const filteredMatches = useMemo(() => {
    const all = data?.matches ?? [];
    const q = search.trim().toLowerCase();
    return all.filter((m) => {
      if (!matchesCategoryFilter(m, category)) return false;
      if (section === 'live' && m.state !== 'live') return false;
      if (section === 'upcoming' && m.state !== 'upcoming') return false;
      if (section === 'recent' && m.state !== 'recent') return false;
      if (!q) return true;
      const hay = `${m.title} ${m.series} ${m.venue} ${m.dateLabel} ${m.formatLabel}`.toLowerCase();
      return hay.includes(q);
    });
  }, [data, category, section, search]);

  // If Live tab is empty for a category, show all matches as fallback note
  const displayMatches = useMemo(() => {
    if (section === 'live' && filteredMatches.length === 0 && (data?.matches.length ?? 0) > 0) {
      return (data?.matches ?? []).filter((m) => matchesCategoryFilter(m, category)).slice(0, 12);
    }
    return filteredMatches;
  }, [section, filteredMatches, data, category]);

  // Date-grouped schedule for 'schedule' tab
  const scheduleGroups = useMemo(() => {
    const map = new Map<string, { dateLabel: string; items: CricketMatchCard[] }>();
    for (const m of displayMatches) {
      const existing = map.get(m.dateKey);
      if (existing) {
        existing.items.push(m);
      } else {
        map.set(m.dateKey, { dateLabel: m.dateLabel, items: [m] });
      }
    }
    return Array.from(map.entries()).map(([dateKey, group]) => ({
      dateKey,
      ...group,
    }));
  }, [displayMatches]);

  const handleFanVote = (matchId: string, side: 'A' | 'B', teamName: string) => {
    setFanVotes((prev) => ({ ...prev, [matchId]: side }));
    onToast?.(`Aapka prediction vote "${teamName}" ke liye save ho gaya!`);
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#0F172A] to-[#1E1B4B] border border-emerald-400/35 p-4 sm:p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-emerald-300 text-[11px] font-extrabold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>100% Copyright-Free · No API Key · Score Update · Schedule · Original Pitch Report</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white mt-1">
              Cricket Score Update, Schedule &amp; Pitch Report
            </h1>
            <p className="text-xs text-emerald-100/80 mt-1">
              Har match ka Score Update, Date-wise Full Schedule, aur hamare apne words mein Pitch Report &amp; Player Predictions (bina kisi website ki commentary copy kiye).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((p) => (p === 'hi' ? 'en' : 'hi'))}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
            >
              Report: {lang === 'hi' ? 'हिंदी' : 'English'}
            </button>
            <button
              type="button"
              onClick={() => {
                loadCricketData(false);
                onToast?.('Match score updates refresh ho rahe hain...');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Update</span>
            </button>
          </div>
        </div>

        {/* Score Update Counters */}
        {data && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              {data.counts.live} In Progress (Score Update)
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/35 text-sky-200">
              {data.counts.upcoming} Upcoming Scheduled
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200">
              {data.counts.recent} Recent Scorecards
            </span>
          </div>
        )}

        {/* 6 Dedicated Sub-Section Tabs */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {SECTION_TABS.map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-all ${
                  active
                    ? 'bg-emerald-400 text-slate-950 shadow'
                    : 'bg-black/35 text-white/80 hover:bg-black/55 border border-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Chips + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORY_CHIPS.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Team, Ranchi, T20, series search..."
            className="w-full h-9 pl-8 pr-8 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading && !data ? (
        <div className="rounded-3xl bg-white/5 border border-white/10 p-10 flex flex-col items-center justify-center gap-2 text-emerald-200">
          <Loader2 className="w-7 h-7 animate-spin" />
          <span className="text-xs font-bold">Cricket Score Updates &amp; Schedule load ho raha hai...</span>
        </div>
      ) : displayMatches.length === 0 ? (
        <div className="rounded-3xl bg-white/5 border border-white/10 p-8 text-center text-sm text-white/75">
          Is category mein abhi koi match nahi mila — "All Formats" ya "Date Schedule" select karein.
        </div>
      ) : section === 'schedule' ? (
        /* DEDICATED DATE-WISE FULL SCHEDULE VIEW */
        <div className="space-y-4">
          {scheduleGroups.map((group) => (
            <section
              key={group.dateKey}
              className="rounded-3xl bg-[#101622] border border-sky-400/25 overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-sky-950/60 border-b border-sky-400/20 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sky-200 font-display font-extrabold text-sm">
                  <Calendar className="w-4 h-4 text-sky-400" />
                  <span>{group.dateLabel}</span>
                </div>
                <span className="text-[11px] font-bold text-sky-300">
                  {group.items.length} Matches
                </span>
              </div>

              <div className="divide-y divide-white/10">
                {group.items.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-white/5 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                        <span
                          className={`px-2 py-0.5 rounded ${
                            m.state === 'live'
                              ? 'bg-emerald-600 text-white'
                              : m.state === 'upcoming'
                                ? 'bg-sky-500/25 text-sky-200'
                                : 'bg-white/15 text-white/80'
                          }`}
                        >
                          {m.state === 'live' ? 'IN PROGRESS' : m.state === 'upcoming' ? 'UPCOMING' : 'FINAL'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-200">
                          {m.formatLabel}
                        </span>
                        <span className="text-white/65 truncate">{m.series}</span>
                      </div>
                      <p className="text-sm font-extrabold text-white">{m.title}</p>
                      <p className="text-xs text-white/65 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{m.venue}</span>
                      </p>
                    </div>

                    <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1.5 shrink-0">
                      <span className="text-xs font-extrabold text-emerald-300">
                        {m.timeIstLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSection('predictions');
                          setExpandedId(m.id);
                        }}
                        className="px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-extrabold cursor-pointer"
                      >
                        Pitch &amp; Predictions →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* LIVE / UPCOMING / PITCH REPORT / PLAYER PREDICTIONS / RECENT CARDS */
        <div className="space-y-3">
          {section === 'live' && filteredMatches.length === 0 && (
            <div className="rounded-2xl bg-amber-500/15 border border-amber-400/35 px-4 py-2.5 text-xs font-bold text-amber-200">
              Is category mein abhi koi ongoing match nahi hai — niche latest scheduled aur recent score updates dikh rahe hain:
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {displayMatches.map((m) => {
              const showPitchOpen = section === 'pitch' || expandedId === m.id;
              const showPredOpen = section === 'predictions' || expandedId === m.id;
              const userVote = fanVotes[m.id];

              return (
                <article
                  key={m.id}
                  className="rounded-3xl bg-[#111722] border border-white/10 overflow-hidden shadow-md flex flex-col"
                >
                  {/* Top Series + Status Strip */}
                  <div className="px-4 py-2.5 bg-black/35 border-b border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {m.state === 'live' ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold flex items-center gap-1 shrink-0">
                          SCORE UPDATE
                        </span>
                      ) : m.state === 'upcoming' ? (
                        <span className="px-2 py-0.5 rounded-md bg-sky-500/25 text-sky-200 text-[10px] font-extrabold shrink-0">
                          UPCOMING
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-white/15 text-white/85 text-[10px] font-extrabold shrink-0">
                          FINAL
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-white/75 truncate">
                        {m.series}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-200 text-[10px] font-extrabold shrink-0">
                      {m.formatLabel}
                    </span>
                  </div>

                  {/* Scoreboard Body */}
                  <div className="p-4 space-y-3">
                    <div className="space-y-2">
                      {m.teams.map((team, tIdx) => (
                        <div
                          key={tIdx}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2.5 border border-white/5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-display font-black shrink-0 ${
                                tIdx === 0
                                  ? 'bg-sky-600/30 border border-sky-400/40 text-sky-200'
                                  : 'bg-amber-600/30 border border-amber-400/40 text-amber-200'
                              }`}
                            >
                              {team.abbr.slice(0, 4)}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-extrabold truncate ${
                                  team.isWinner ? 'text-emerald-300' : 'text-white'
                                }`}
                              >
                                {team.name} {team.isWinner ? '🏆' : ''}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-num text-sm font-extrabold text-white shrink-0">
                            {team.score || (m.state === 'upcoming' ? 'Yet to Bat' : '—')}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Live Status + Date/Venue */}
                    <div className="space-y-1">
                      <p className="text-xs font-extrabold text-amber-300">{m.statusText}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/65">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-sky-400" />
                          {m.dateLabel} · {m.timeIstLabel}
                        </span>
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{m.venue}</span>
                        </span>
                      </div>
                    </div>

                    {/* Win Prediction Bar */}
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="text-sky-300">
                          {m.teams[0].abbr} Win {m.winProbability.teamA}%
                        </span>
                        <span className="text-white/55 text-[10px]">Win Prediction</span>
                        <span className="text-amber-300">
                          {m.teams[1].abbr} Win {m.winProbability.teamB}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-amber-500/70 overflow-hidden flex">
                        <div
                          style={{ width: `${m.winProbability.teamA}%` }}
                          className="h-full bg-sky-500 transition-all duration-500"
                        />
                      </div>
                    </div>

                    {/* Expand / Collapse Intelligence Drawer */}
                    {section !== 'pitch' && section !== 'predictions' && (
                      <button
                        type="button"
                        onClick={() => setExpandedId((prev) => (prev === m.id ? null : m.id))}
                        className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-extrabold flex items-center justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          Pitch Report &amp; Player Predictions
                        </span>
                        {expandedId === m.id ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    {/* Pitch Report Block */}
                    {showPitchOpen && (
                      <div className="rounded-2xl bg-[#0C141A] border border-emerald-400/30 p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            Pitch Report (Original Analysis)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-extrabold">
                            {m.pitchReport.surfaceType}
                          </span>
                        </div>

                        <p className="text-xs text-white/90 leading-relaxed font-medium">
                          {lang === 'hi' ? m.pitchReport.summaryHi : m.pitchReport.summaryEn}
                        </p>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                            <p className="text-[10px] text-white/60">Avg 1st Inn</p>
                            <p className="text-xs font-extrabold text-amber-300 mt-0.5">
                              {m.pitchReport.avgFirstInnings}
                            </p>
                          </div>
                          <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                            <p className="text-[10px] text-white/60">Pace vs Spin</p>
                            <p className="text-xs font-extrabold text-sky-300 mt-0.5">
                              {m.pitchReport.pacePercent}% / {m.pitchReport.spinPercent}%
                            </p>
                          </div>
                          <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                            <p className="text-[10px] text-white/60">Toss Edge</p>
                            <p className="text-[11px] font-extrabold text-emerald-300 mt-0.5 truncate">
                              {m.pitchReport.tossAdvice.replace('Win Toss & ', '')}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Player Predictions Block */}
                    {showPredOpen && (
                      <div className="rounded-2xl bg-[#151226] border border-purple-400/30 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-purple-200 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-amber-300" />
                            Players Predictions &amp; Key Picks
                          </span>
                          <span className="text-[10px] font-bold text-amber-300">
                            Match Analysis
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {m.playerPredictions.map((pick, pIdx) => (
                            <div
                              key={pIdx}
                              className="rounded-xl bg-black/35 border border-white/10 p-2.5 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-extrabold text-amber-300 uppercase">
                                  {pick.role}
                                </span>
                                <span className="text-[9px] font-bold text-emerald-300">
                                  {pick.confidence}
                                </span>
                              </div>
                              <p className="text-xs font-extrabold text-white">{pick.pickTitle}</p>
                              <p className="text-[11px] text-white/70 leading-snug">
                                {lang === 'hi' ? pick.reasonHi : pick.reasonEn}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-xl bg-amber-400/15 border border-amber-400/35 px-3 py-2 text-[11px] font-bold text-amber-200">
                          {lang === 'hi' ? m.captainTipHi : m.captainTipEn}
                        </div>

                        {/* Fan Prediction Poll */}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] font-bold text-white/75">
                            {lang === 'hi' ? 'Aapki Prediction:' : 'Your Pick:'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleFanVote(m.id, 'A', m.teams[0].name)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                                userVote === 'A'
                                  ? 'bg-sky-500 text-slate-950'
                                  : 'bg-white/10 hover:bg-white/20 text-white'
                              }`}
                            >
                              {m.teams[0].abbr}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFanVote(m.id, 'B', m.teams[1].name)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                                userVote === 'B'
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-white/10 hover:bg-white/20 text-white'
                              }`}
                            >
                              {m.teams[1].abbr}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Compact Cricket Score Update, Original Pitch Report & Schedule Strip rendered inside Home -> 'All'
 */
export function AllCricketLiveShowcase({
  onOpenSection,
}: {
  onOpenSection: (cat: 'Score Update' | 'Pitch & Predictions' | 'Match Schedule') => void;
}) {
  const [matches, setMatches] = useState<CricketMatchCard[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/cricket/live')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: CricketCenterResponse | null) => {
        if (active && json?.matches) {
          setMatches(json.matches.slice(0, 6));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (matches.length === 0) return null;

  return (
    <div className="px-3 py-3 bg-[#091318] border-b border-white/10 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-display font-extrabold text-white">
            Cricket Score Update · Original Pitch Report · Schedule
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenSection('Score Update')}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-extrabold cursor-pointer"
          >
            Score Update
          </button>
          <button
            type="button"
            onClick={() => onOpenSection('Pitch & Predictions')}
            className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 text-[11px] font-extrabold cursor-pointer"
          >
            Pitch &amp; Picks
          </button>
          <button
            type="button"
            onClick={() => onOpenSection('Match Schedule')}
            className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-[11px] font-extrabold cursor-pointer"
          >
            Date Schedule →
          </button>
        </div>
      </div>

      <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {matches.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onOpenSection('Score Update')}
            className="w-64 shrink-0 rounded-2xl bg-[#121D26] hover:bg-[#162530] border border-emerald-400/25 p-3 text-left space-y-1.5 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold">
              <span
                className={`px-1.5 py-0.5 rounded ${
                  m.state === 'live'
                    ? 'bg-emerald-600 text-white'
                    : m.state === 'upcoming'
                      ? 'bg-sky-500/25 text-sky-200'
                      : 'bg-white/15 text-white/80'
                }`}
              >
                {m.state === 'live' ? 'SCORE UPDATE' : m.state === 'upcoming' ? m.dateLabel : 'FINAL'}
              </span>
              <span className="text-amber-300 truncate">{m.formatLabel}</span>
            </div>

            <div className="space-y-1 text-xs font-extrabold text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">{m.teams[0].abbr}</span>
                <span className="font-mono-num text-emerald-300 truncate">
                  {m.teams[0].score || m.timeIstLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">{m.teams[1].abbr}</span>
                <span className="font-mono-num text-white/85 truncate">
                  {m.teams[1].score || 'Scheduled'}
                </span>
              </div>
            </div>

            <p className="text-[10px] text-amber-200/85 truncate pt-0.5 border-t border-white/10">
              Pitch: {m.pitchReport.surfaceType} · {m.teams[0].abbr} {m.winProbability.teamA}%
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
