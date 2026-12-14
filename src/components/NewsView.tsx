import {
  Clock,
  ExternalLink,
  Link2,
  Newspaper,
  RefreshCw,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLiveNews, isValidGoogleNewsRssUrl } from '../services/liveNewsApi';
import { NewsArticle, NewsCategory } from '../types';

interface NewsViewProps {
  externalSearchQuery?: string;
  onToast: (msg: string) => void;
}

const NEWS_CATEGORIES: Array<{ id: NewsCategory; label: string }> = [
  { id: 'top', label: 'Top News' },
  { id: 'india', label: 'India' },
  { id: 'world', label: 'World' },
  { id: 'sports', label: 'Sports' },
  { id: 'technology', label: 'Tech' },
  { id: 'business', label: 'Business' },
  { id: 'health', label: 'Health' },
  { id: 'science', label: 'Science' },
];

const FALLBACK_PHOTO =
  'https://cdn.pixabay.com/photo/2015/06/19/21/24/avenue-815297_640.jpg';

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

function formatReadablePubDate(pubDate: string, timeAgo: string): string {
  const ms = Date.parse(pubDate);
  if (!Number.isFinite(ms)) return timeAgo || 'Live';
  try {
    const formatted = new Date(ms).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return timeAgo && timeAgo !== 'Live' ? `${timeAgo} · ${formatted}` : formatted;
  } catch {
    return timeAgo || 'Live';
  }
}

export function NewsView({ externalSearchQuery = '', onToast }: NewsViewProps) {
  const [category, setCategory] = useState<NewsCategory>('top');
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [searchInput, setSearchInput] = useState(externalSearchQuery);
  const [activeQuery, setActiveQuery] = useState(externalSearchQuery);

  const [showRssInput, setShowRssInput] = useState(false);
  const [rssInput, setRssInput] = useState('');
  const [activeRssUrl, setActiveRssUrl] = useState('');

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [updatedAt, setUpdatedAt] = useState('Live');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const trimmed = externalSearchQuery.trim();
    if (trimmed) {
      setSearchInput(trimmed);
      setActiveQuery(trimmed);
      setActiveRssUrl('');
    }
  }, [externalSearchQuery]);

  const loadNews = useCallback(
    async (opts?: { force?: boolean }) => {
      setLoading(true);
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
        setArticles(res.articles);
        setUpdatedAt(res.updatedAt || 'Live');
        if (res.articles.length === 0) {
          setErrorMsg('Abhi news load nahi hui — Refresh dabayein ya dusri category chunein.');
        }
      } catch {
        if (!mountedRef.current) return;
        setErrorMsg('News load nahi ho payi. Internet check karke Refresh dabayein.');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    },
    [category, lang, activeQuery, activeRssUrl]
  );

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveRssUrl('');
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
    setActiveRssUrl(trimmed);
    setShowRssInput(false);
    onToast('Google News RSS feed parse ho raha hai!');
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

  return (
    <section className="w-full max-w-5xl mx-auto space-y-4 pt-2 pb-10">
      {/* Clean Dark Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1C0610] via-[#3A091B] to-[#11040A] text-white border border-white/15 shadow-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-[#E11D48] flex items-center justify-center shadow-lg shrink-0">
              <Newspaper className="w-6 h-6 text-white" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg sm:text-2xl font-black tracking-tight text-white">
                  DarshanDhana <span className="text-[#FB7185]">News</span>
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600/90 text-[10px] font-black uppercase tracking-wider text-white">
                  <span>Google News Live</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-rose-100/80 mt-0.5 truncate">
                Photo + Headline + Time · Tap karke original news padhein · Updated {updatedAt}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Hindi / English Toggle */}
            <div className="flex items-center rounded-xl bg-white/10 p-0.5 border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setActiveRssUrl('');
                  setLang('hi');
                }}
                className={`h-7 px-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  lang === 'hi' ? 'bg-[#E11D48] text-white' : 'text-rose-100 hover:text-white'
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
                  lang === 'en' ? 'bg-[#E11D48] text-white' : 'text-rose-100 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowRssInput((v) => !v)}
              className={`h-8 px-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer border transition-colors ${
                showRssInput || activeRssUrl
                  ? 'bg-emerald-600 border-emerald-400/50 text-white'
                  : 'bg-white/15 hover:bg-white/25 border-white/15 text-white'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>RSS Link</span>
            </button>

            <button
              type="button"
              onClick={() => void loadNews({ force: true })}
              aria-label="Refresh news"
              className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Optional Custom Google News RSS Link Parser */}
        {showRssInput && (
          <form
            onSubmit={handleRssSubmit}
            className="px-4 sm:px-6 pb-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="url"
              value={rssInput}
              onChange={(e) => setRssInput(e.target.value)}
              placeholder="Paste Google News RSS link (e.g. https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi)"
              className="flex-1 h-9 px-3 rounded-xl bg-black/40 border border-emerald-400/40 text-xs text-white placeholder:text-rose-200/60 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Parse RSS
              </button>
              {activeRssUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setRssInput('');
                    setActiveRssUrl('');
                  }}
                  className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
          </form>
        )}

        {/* News Search Bar */}
        <div className="px-4 sm:px-6 pb-4">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-2xl p-1.5"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-rose-200 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="News khojein (Ranchi, Jharkhand, India, Cricket, Weather)..."
                className="w-full h-9 pl-9 pr-8 rounded-xl bg-black/35 text-xs sm:text-sm text-white placeholder:text-rose-200/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              {(searchInput || activeQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setActiveQuery('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-1.5 w-7 h-7 rounded-lg flex items-center justify-center text-rose-200 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Category Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {NEWS_CATEGORIES.map((item) => {
          const isSelected = !activeRssUrl && !activeQuery && category === item.id;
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
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'bg-[#1D0B16] hover:bg-[#2E1122] text-rose-100 border border-white/15'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Active Custom RSS Indicator */}
      {activeRssUrl && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-emerald-950/70 border border-emerald-500/35 text-emerald-100 text-xs">
          <span className="truncate font-semibold">Custom RSS Feed Active</span>
          <button
            type="button"
            onClick={() => {
              setActiveRssUrl('');
              setRssInput('');
            }}
            className="text-emerald-300 font-extrabold hover:underline shrink-0 cursor-pointer"
          >
            Back to Top News
          </button>
        </div>
      )}

      {/* CLEAN NEWS CARDS GRID — Photo + Headline + Source + Time ONLY (Zero raw XML/HTML code!) */}
      {loading && articles.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-[#160A13] border border-white/10 overflow-hidden animate-pulse"
            >
              <div className="aspect-video bg-white/10" />
              <div className="p-3.5 space-y-2.5">
                <div className="h-4 w-11/12 rounded bg-white/15" />
                <div className="h-4 w-3/4 rounded bg-white/10" />
                <div className="h-3 w-1/2 rounded bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      ) : errorMsg && articles.length === 0 ? (
        <div className="rounded-2xl bg-[#160A13] border border-white/15 p-8 text-center text-white space-y-3">
          <p className="text-sm font-bold text-rose-100">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void loadNews({ force: true })}
            className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
          >
            Refresh News
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {articles.map((article) => {
            const safeUrl = getSafeNewsUrl(article.url);
            if (!safeUrl) return null;
            const photoSrc = article.imageUrl || FALLBACK_PHOTO;
            const timeLabel = formatReadablePubDate(article.publishedAt, article.timeAgo);

            return (
              <article
                key={article.id}
                className="rounded-2xl bg-[#140912] border border-white/12 hover:border-[#FB7185]/60 overflow-hidden shadow-lg hover:shadow-xl transition-all flex flex-col justify-between group"
              >
                {/* Clicking Photo or Headline opens the original news article */}
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block flex-1"
                >
                  {/* Photo */}
                  <div className="relative aspect-video w-full bg-black overflow-hidden">
                    <img
                      src={photoSrc}
                      alt={article.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_PHOTO) {
                          e.currentTarget.src = FALLBACK_PHOTO;
                        }
                      }}
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                    {/* Source Badge */}
                    <span className="absolute top-2.5 left-2.5 max-w-[72%] truncate px-2.5 py-0.5 rounded-lg bg-black/75 backdrop-blur-sm border border-white/15 text-white text-[10px] font-extrabold">
                      {article.source}
                    </span>

                    {/* Relative Time Pill */}
                    <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#E11D48]/90 text-white font-mono-num text-[10px] font-extrabold shadow">
                      {article.timeAgo}
                    </span>
                  </div>

                  {/* Clean Headline + Formatted Time */}
                  <div className="p-3.5 space-y-2.5">
                    <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-white leading-snug line-clamp-3 group-hover:text-[#FDA4AF] transition-colors">
                      {article.title}
                    </h2>

                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-200/80">
                      <Clock className="w-3.5 h-3.5 text-[#FB7185] shrink-0" />
                      <span className="truncate">{timeLabel}</span>
                    </div>
                  </div>
                </a>

                {/* Card Footer: Open Original News + Share */}
                <div className="px-3.5 py-2.5 bg-white/[0.03] border-t border-white/10 flex items-center justify-between gap-2">
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300 hover:text-emerald-200 transition-colors"
                  >
                    <span>Original News Padhein</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleShareArticle(article)}
                    aria-label="Share news"
                    className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-rose-100 flex items-center justify-center cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
