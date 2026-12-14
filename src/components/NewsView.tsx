import {
  Bookmark,
  ExternalLink,
  Link2,
  Newspaper,
  RefreshCw,
  Search,
  Share2,
  Square,
  ThumbsUp,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLiveNews, isValidGoogleNewsRssUrl } from '../services/liveNewsApi';
import { NewsArticle, NewsCategory } from '../types';

interface NewsViewProps {
  externalSearchQuery?: string;
  onToast: (msg: string) => void;
}

const NEWS_CATEGORIES: Array<{ id: NewsCategory | 'saved'; label: string }> = [
  { id: 'top', label: 'Top News' },
  { id: 'jharkhand', label: 'Jharkhand & UP' },
  { id: 'india', label: 'India' },
  { id: 'sports', label: 'Sports' },
  { id: 'business', label: 'Business' },
  { id: 'technology', label: 'Tech' },
  { id: 'health', label: 'Health' },
  { id: 'science', label: 'Science' },
  { id: 'world', label: 'World' },
  { id: 'saved', label: 'Saved' },
];

const CATEGORY_DISPLAY_LABEL: Record<NewsCategory, string> = {
  top: 'Top Headline',
  jharkhand: 'Jharkhand & Regional',
  india: 'India',
  world: 'World',
  sports: 'Sports',
  entertainment: 'Culture',
  business: 'Business',
  technology: 'Tech',
  health: 'Health',
  science: 'Science',
};

const AUTO_REFRESH_INTERVAL_MS = 3 * 60 * 1000;
const LIKED_NEWS_KEY = 'darshandhana_liked_news_v1';
const SAVED_NEWS_KEY = 'darshandhana_saved_news_v1';

const PUBLISHER_AVATAR_COLORS = [
  '#E11D48',
  '#2563EB',
  '#D97706',
  '#059669',
  '#7C3AED',
  '#0891B2',
  '#DC2626',
  '#4F46E5',
];

function getPublisherColor(source: string): string {
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) {
    hash = (hash * 31 + source.charCodeAt(i)) >>> 0;
  }
  return PUBLISHER_AVATAR_COLORS[hash % PUBLISHER_AVATAR_COLORS.length];
}

function getPublisherInitials(source: string): string {
  const words = source
    .replace(/[^a-zA-Z0-9\u0900-\u097F\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'N';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function getSafeNewsUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function readLocalSet(key: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function readSavedArticles(): NewsArticle[] {
  try {
    const raw = window.localStorage.getItem(SAVED_NEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NewsArticle[]) : [];
  } catch {
    return [];
  }
}

function buildQuickFact(article: NewsArticle): string {
  if (article.description && article.description.trim().length > 10) {
    return article.description.trim();
  }
  const catLabel = CATEGORY_DISPLAY_LABEL[article.category] || 'Update';
  return `${catLabel} · Source: ${article.source} · ${article.timeAgo}`;
}

export function NewsView({ externalSearchQuery = '', onToast }: NewsViewProps) {
  const [category, setCategory] = useState<NewsCategory | 'saved'>('top');
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [searchInput, setSearchInput] = useState(externalSearchQuery);
  const [activeQuery, setActiveQuery] = useState(externalSearchQuery);
  const [autoUpdateOn, setAutoUpdateOn] = useState(true);

  const [showRssInput, setShowRssInput] = useState(false);
  const [rssInput, setRssInput] = useState('');
  const [activeRssUrl, setActiveRssUrl] = useState('');

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [updatedAt, setUpdatedAt] = useState('Live');
  const [loading, setLoading] = useState(true);
  const [refreshingSilent, setRefreshingSilent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => readLocalSet(LIKED_NEWS_KEY));
  const [savedArticles, setSavedArticles] = useState<NewsArticle[]>(() => readSavedArticles());

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(LIKED_NEWS_KEY, JSON.stringify(Array.from(likedIds)));
    } catch {
      // Ignore storage error
    }
  }, [likedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_NEWS_KEY, JSON.stringify(savedArticles.slice(0, 40)));
    } catch {
      // Ignore storage error
    }
  }, [savedArticles]);

  useEffect(() => {
    const trimmed = externalSearchQuery.trim();
    if (trimmed) {
      setSearchInput(trimmed);
      setActiveQuery(trimmed);
      setActiveRssUrl('');
      if (category === 'saved') setCategory('top');
    }
  }, [externalSearchQuery, category]);

  const loadNews = useCallback(
    async (opts?: { force?: boolean; silent?: boolean }) => {
      if (category === 'saved') {
        setLoading(false);
        return;
      }
      if (opts?.silent) {
        setRefreshingSilent(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const res = await fetchLiveNews({
          category,
          lang,
          q: activeRssUrl ? '' : activeQuery,
          rssUrl: activeRssUrl || undefined,
          force: opts?.force,
        });
        if (!mountedRef.current) return;
        if (res.articles.length > 0) {
          setArticles(res.articles);
          setUpdatedAt(res.updatedAt || 'Live');
        } else if (!opts?.silent) {
          setArticles([]);
          setErrorMsg('Abhi news load nahi hui — Update button dabayein ya dusri category chunein.');
        }
      } catch {
        if (!mountedRef.current) return;
        if (!opts?.silent) {
          setErrorMsg('News load nahi ho payi. Internet check karke Update dabayein.');
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshingSilent(false);
        }
      }
    },
    [category, lang, activeQuery, activeRssUrl]
  );

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  // Automatic Background News Refresh every 3 minutes + on returning to the app
  useEffect(() => {
    if (!autoUpdateOn || category === 'saved') return;

    const timerId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadNews({ force: true, silent: true });
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadNews({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [autoUpdateOn, category, loadNews]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveRssUrl('');
    if (category === 'saved') setCategory('top');
    setActiveQuery(searchInput.trim().slice(0, 80));
  };

  const handleRssSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = rssInput.trim();
    if (!trimmed) {
      setActiveRssUrl('');
      return;
    }
    if (!isValidGoogleNewsRssUrl(trimmed)) {
      onToast('Sirf https://news.google.com/rss/... link dalein.');
      return;
    }
    setActiveQuery('');
    setSearchInput('');
    if (category === 'saved') setCategory('top');
    setActiveRssUrl(trimmed);
    setShowRssInput(false);
    onToast('Live RSS feed connect ho gaya!');
  };

  const handleToggleLike = (articleId: string) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(articleId)) next.delete(articleId);
      else next.add(articleId);
      return next;
    });
  };

  const handleToggleSave = (article: NewsArticle) => {
    setSavedArticles((prev) => {
      const exists = prev.some((a) => a.url === article.url);
      if (exists) {
        onToast('Saved list se hataya gaya');
        return prev.filter((a) => a.url !== article.url);
      }
      onToast('News Saved list me add ho gayi');
      return [article, ...prev];
    });
  };

  const handleSpeakHeadline = (article: NewsArticle) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('Is device par voice read supported nahi hai.');
      return;
    }
    if (speakingId === article.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`${article.title}. Source: ${article.source}`);
      utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      utter.rate = 0.96;
      utter.onend = () => {
        if (mountedRef.current) setSpeakingId(null);
      };
      utter.onerror = () => {
        if (mountedRef.current) setSpeakingId(null);
      };
      setSpeakingId(article.id);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingId(null);
    }
  };

  const handleShareArticle = async (article: NewsArticle) => {
    const safeUrl = getSafeNewsUrl(article.url);
    if (!safeUrl) return;
    const text = `${article.title} (${article.source})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: article.title, text, url: safeUrl });
        return;
      } catch {
        // User cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${safeUrl}`);
      onToast('News link copy ho gaya!');
    } catch {
      onToast('Share ready');
    }
  };

  const displayedArticles = category === 'saved' ? savedArticles : articles;
  const savedUrlSet = new Set(savedArticles.map((a) => a.url));

  return (
    <section className="w-full max-w-3xl mx-auto pb-12 text-white">
      {/* Dark Header, Search & Auto-Update Controls */}
      <div className="bg-[#111318] border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3 mb-3">
        <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'News headline khojein (Jharkhand, UP, India, Yojana, Cricket...)'
                  : 'Search headlines (India, Jharkhand, Tech, Cricket...)'
              }
              className="w-full h-11 pl-10 pr-9 rounded-full bg-[#20232B] border border-white/10 focus:border-white/30 focus:outline-none text-sm text-white placeholder:text-slate-400"
            />
            {(searchInput || activeQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setActiveQuery('');
                }}
                aria-label="Clear search"
                className="absolute right-2 w-7 h-7 rounded-full flex items-center justify-center text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="h-11 px-4 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-400 flex items-center gap-1.5 min-w-0">
            <Newspaper className="w-3.5 h-3.5 text-[#FB7185] shrink-0" />
            <span className="truncate font-semibold text-slate-200">
              Headlines & Facts · Updated {updatedAt}
            </span>
            {refreshingSilent && (
              <RefreshCw className="w-3 h-3 animate-spin text-emerald-400 shrink-0" />
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center rounded-xl bg-[#20232B] p-0.5 border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setActiveRssUrl('');
                  setLang('hi');
                }}
                className={`h-7 px-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  lang === 'hi' ? 'bg-[#E11D48] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveRssUrl('');
                  setLang('en');
                }}
                className={`h-7 px-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  lang === 'en' ? 'bg-[#E11D48] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setAutoUpdateOn((prev) => {
                  const next = !prev;
                  onToast(next ? 'Auto-Update ON (Har 3 min me nayi headlines)' : 'Auto-Update Paused');
                  return next;
                });
              }}
              className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold border cursor-pointer whitespace-nowrap transition-colors ${
                autoUpdateOn
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-[#20232B] border-white/10 text-slate-400'
              }`}
            >
              Auto {autoUpdateOn ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => setShowRssInput((v) => !v)}
              aria-label="Custom RSS link"
              className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer border transition-colors ${
                showRssInput || activeRssUrl
                  ? 'bg-emerald-600 border-emerald-400/50 text-white'
                  : 'bg-[#20232B] hover:bg-white/10 border-white/10 text-slate-200'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>RSS</span>
            </button>

            <button
              type="button"
              onClick={() => void loadNews({ force: true })}
              aria-label="Refresh news now"
              className="h-8 px-2.5 rounded-xl bg-[#20232B] hover:bg-white/10 border border-white/10 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Update</span>
            </button>
          </div>
        </div>

        {showRssInput && (
          <form
            onSubmit={handleRssSubmit}
            className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="url"
              value={rssInput}
              onChange={(e) => setRssInput(e.target.value)}
              placeholder="Paste Google News RSS URL (https://news.google.com/rss?...)"
              className="flex-1 h-9 px-3 rounded-xl bg-[#0B0D12] border border-emerald-400/40 text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Load Feed
              </button>
              {activeRssUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setRssInput('');
                    setActiveRssUrl('');
                  }}
                  className="h-9 px-3 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
          </form>
        )}

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {NEWS_CATEGORIES.map((item) => {
            const isSelected = !activeRssUrl && !activeQuery && category === item.id;
            const countBadge =
              item.id === 'saved' && savedArticles.length > 0 ? ` (${savedArticles.length})` : '';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveRssUrl('');
                  setActiveQuery('');
                  setSearchInput('');
                  setCategory(item.id);
                }}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-[#20232B] hover:bg-white/10 text-slate-200 border border-white/10'
                }`}
              >
                {item.label}
                {countBadge}
              </button>
            );
          })}
        </div>
      </div>

      {/* ZERO-PHOTO, ZERO-COPY HEADLINE & FACT FEED (100% Copyright-Safe) */}
      <div className="rounded-2xl bg-[#111318] border border-white/10 overflow-hidden">
        {loading && displayedArticles.length === 0 ? (
          <div className="divide-y divide-white/10">
            {[0, 1, 2, 3, 4].map((n) => (
              <div key={n} className="p-4 space-y-2.5 animate-pulse">
                <div className="h-3 w-24 rounded bg-white/10" />
                <div className="h-5 w-11/12 rounded bg-white/15" />
                <div className="h-4 w-4/5 rounded bg-white/10" />
                <div className="h-3.5 w-1/3 rounded bg-white/8 mt-2" />
              </div>
            ))}
          </div>
        ) : errorMsg && displayedArticles.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-bold text-slate-200">{errorMsg}</p>
            <button
              type="button"
              onClick={() => void loadNews({ force: true })}
              className="min-h-[42px] px-5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
            >
              News Refresh Karein
            </button>
          </div>
        ) : displayedArticles.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-bold text-slate-200">
              {category === 'saved'
                ? 'Abhi koi Saved news nahi hai.'
                : 'Is topic par abhi koi taaza headline nahi mili.'}
            </p>
            <p className="text-xs text-slate-400">
              {category === 'saved'
                ? 'Kisi bhi headline par Bookmark icon dabakar save karein.'
                : 'Top News ya dusra topic select karein.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {displayedArticles.map((article) => {
              const safeUrl = getSafeNewsUrl(article.url);
              if (!safeUrl) return null;
              const isLiked = likedIds.has(article.id);
              const isSaved = savedUrlSet.has(article.url);
              const isSpeaking = speakingId === article.id;
              const factLine = buildQuickFact(article);

              return (
                <article
                  key={article.id}
                  className="px-4 py-4 bg-[#111318] hover:bg-[#161922] transition-colors space-y-2.5"
                >
                  {/* Clean Category & Time Metadata */}
                  <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                    <span className="text-[#FB7185] uppercase tracking-wide">
                      {CATEGORY_DISPLAY_LABEL[article.category] || 'News'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-num">{article.timeAgo}</span>
                  </div>

                  {/* Bold Headline ONLY (no copied article paragraphs, no copied photos!) */}
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block group"
                  >
                    <h2 className="font-display text-[17px] sm:text-[19px] font-bold text-[#F3F4F6] group-hover:text-white leading-[1.38]">
                      {article.title}
                    </h2>
                  </a>

                  {/* Concise Factual Brief Line */}
                  <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                    <span className="font-extrabold text-amber-300">Fact: </span>
                    {factLine}
                  </p>

                  {/* Publisher Attribution + Action Row */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 min-w-0 group"
                    >
                      <span
                        style={{ backgroundColor: getPublisherColor(article.source) }}
                        className="w-6 h-6 rounded-full text-white text-[10px] font-black flex items-center justify-center shrink-0"
                      >
                        {getPublisherInitials(article.source)}
                      </span>
                      <span className="text-xs sm:text-[13px] font-semibold text-slate-300 group-hover:text-white truncate">
                        {article.source}
                      </span>
                      <span className="text-slate-500 text-xs">·</span>
                      <span className="text-xs font-bold text-emerald-300 group-hover:text-emerald-200 whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                        <span>Source</span>
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </a>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(article.id)}
                        aria-label={isLiked ? 'Unlike headline' : 'Like headline'}
                        className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                          isLiked
                            ? 'text-rose-400 bg-rose-500/15'
                            : 'text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-rose-400' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSpeakHeadline(article)}
                        aria-label={isSpeaking ? 'Stop voice' : 'Listen headline'}
                        title="Sunien (Voice)"
                        className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                          isSpeaking
                            ? 'text-amber-300 bg-amber-500/20'
                            : 'text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {isSpeaking ? (
                          <Square className="w-3.5 h-3.5 fill-amber-300" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleSave(article)}
                        aria-label={isSaved ? 'Remove bookmark' : 'Save headline'}
                        className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                          isSaved
                            ? 'text-emerald-400 bg-emerald-500/15'
                            : 'text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-emerald-400' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShareArticle(article)}
                        aria-label="Share headline"
                        className="w-9 h-9 rounded-full text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Strict Copyright-Free Notice */}
        <div className="px-4 py-3 bg-[#0C0E12] border-t border-white/10 text-[11px] text-slate-400 text-center">
          100% Copyright-Free · Sirf Headline aur Fact dikhaya jata hai — kisi website ka pura article ya photo copy nahi kiya jata · Auto-updates every 3 min.
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Compact Headline & Fact Showcase inside Home -> All (Zero Copied Photos!)  */
/* -------------------------------------------------------------------------- */

interface AllDiscoverNewsShowcaseProps {
  articles: NewsArticle[];
  updatedAt?: string;
  onOpenNewsTab: () => void;
  onToast?: (msg: string) => void;
}

export function AllDiscoverNewsShowcase({
  articles,
  updatedAt = 'Live',
  onOpenNewsTab,
  onToast,
}: AllDiscoverNewsShowcaseProps) {
  const preview = articles.slice(0, 4);
  if (preview.length === 0) return null;

  return (
    <section
      aria-label="Live Auto-Updating News Headlines & Facts"
      className="w-full bg-[#111318] border-y border-white/10 text-white"
    >
      <div className="px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <Newspaper className="w-4 h-4 text-[#FB7185] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
              Taaza Headlines & Facts · Auto-Update ({updatedAt})
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenNewsTab}
          className="min-h-[34px] px-3 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sabhi News →
        </button>
      </div>

      <div className="divide-y divide-white/10">
        {preview.map((article) => {
          const safeUrl = getSafeNewsUrl(article.url);
          if (!safeUrl) return null;
          const factLine = buildQuickFact(article);

          return (
            <article key={article.id} className="px-3.5 sm:px-4 py-3.5 bg-[#111318] space-y-1.5">
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <h3 className="font-display text-[15px] sm:text-base font-bold text-[#F3F4F6] hover:text-white leading-snug">
                  {article.title}
                </h3>
              </a>

              <p className="text-xs text-slate-300 leading-relaxed">
                <span className="font-extrabold text-amber-300">Fact: </span>
                {factLine}
              </p>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    style={{ backgroundColor: getPublisherColor(article.source) }}
                    className="w-5 h-5 rounded-full text-white text-[9px] font-black flex items-center justify-center shrink-0"
                  >
                    {getPublisherInitials(article.source)}
                  </span>
                  <span className="text-xs font-semibold text-slate-300 truncate">
                    {article.source}
                  </span>
                  <span className="text-slate-500 text-xs">·</span>
                  <span className="text-xs font-mono-num text-slate-400 shrink-0">
                    {article.timeAgo}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.share) {
                        void navigator
                          .share({
                            title: article.title,
                            text: `${article.title} (${article.source})`,
                            url: safeUrl,
                          })
                          .catch(() => {});
                      } else if (navigator.clipboard) {
                        void navigator.clipboard
                          .writeText(`${article.title}\n${safeUrl}`)
                          .then(() => onToast?.('News link copy ho gaya!'))
                          .catch(() => {});
                      }
                    }}
                    aria-label="Share headline"
                    className="w-8 h-8 rounded-full text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-emerald-300 hover:text-emerald-200 whitespace-nowrap px-2 py-1"
                  >
                    Source →
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
