import {
  Clock,
  ExternalLink,
  Newspaper,
  Radio,
  RefreshCw,
  Search,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchLiveNews } from '../services/liveNewsApi';
import { NewsArticle, NewsCategory } from '../types';

interface NewsViewProps {
  city: string;
  onToast: (msg: string) => void;
}

const NEWS_CATEGORIES: Array<{ id: NewsCategory; labelHi: string; labelEn: string }> = [
  { id: 'top', labelHi: 'मुख्य खबरें', labelEn: 'Top News' },
  { id: 'india', labelHi: 'भारत', labelEn: 'India' },
  { id: 'sports', labelHi: 'खेल', labelEn: 'Sports' },
  { id: 'entertainment', labelHi: 'मनोरंजन', labelEn: 'Entertainment' },
  { id: 'business', labelHi: 'बिज़नेस', labelEn: 'Business' },
  { id: 'technology', labelHi: 'टेक', labelEn: 'Tech' },
  { id: 'world', labelHi: 'दुनिया', labelEn: 'World' },
  { id: 'health', labelHi: 'स्वास्थ्य', labelEn: 'Health' },
  { id: 'science', labelHi: 'विज्ञान', labelEn: 'Science' },
];

const CARD_GRADIENTS = [
  'from-[#7F1D1D] via-[#9F1239] to-[#4C0519]',
  'from-[#1E3A8A] via-[#1D4ED8] to-[#0F172A]',
  'from-[#7C2D12] via-[#C2410C] to-[#431407]',
  'from-[#14532D] via-[#0F766E] to-[#042F2E]',
  'from-[#581C87] via-[#7E22CE] to-[#2E1065]',
];

function getSafeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function NewsView({ city, onToast }: NewsViewProps) {
  const [category, setCategory] = useState<NewsCategory>('top');
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  // Breaking News Articles state (100% Copyright-Free Headlines & Audio Bulletin)
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isBulletinPlaying, setIsBulletinPlaying] = useState(false);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);


  const loadNews = useCallback(
    async (opts?: { force?: boolean; qOverride?: string }) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await fetchLiveNews({
          category,
          lang,
          q: opts?.qOverride !== undefined ? opts.qOverride : activeQuery,
          force: opts?.force,
        });
        if (!mountedRef.current) return;
        setArticles(data.articles);
        if (data.updatedAt) setUpdatedAt(data.updatedAt);
        if (data.articles.length === 0) {
          setErrorMsg(
            lang === 'hi'
              ? 'Abhi koi taza khabar nahi mili — thodi der baad refresh karein.'
              : 'No live headlines matched right now — try refreshing or another topic.'
          );
        }
      } catch {
        if (!mountedRef.current) return;
        setErrorMsg(
          lang === 'hi'
            ? 'Live news load nahi ho payi. Internet check karke Refresh dabayein.'
            : 'Could not load live news right now. Please tap Refresh.'
        );
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    },
    [category, lang, activeQuery]
  );

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setIsBulletinPlaying(false);
  }, []);

  const speakArticle = useCallback(
    (article: NewsArticle) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onToast('Is device par audio news reader support nahi hai.');
        return;
      }
      if (speakingId === article.id) {
        stopSpeech();
        return;
      }
      window.speechSynthesis.cancel();
      setIsBulletinPlaying(false);
      const utter = new SpeechSynthesisUtterance(
        `${article.title}. ${article.description || ''}`
      );
      utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      utter.rate = 0.98;
      utter.onend = () => {
        if (mountedRef.current) setSpeakingId(null);
      };
      utter.onerror = () => {
        if (mountedRef.current) setSpeakingId(null);
      };
      setSpeakingId(article.id);
      window.speechSynthesis.speak(utter);
    },
    [speakingId, stopSpeech, lang, onToast]
  );

  const toggleLiveBulletin = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('Audio bulletin is device par available nahi hai.');
      return;
    }
    if (isBulletinPlaying) {
      stopSpeech();
      return;
    }
    if (articles.length === 0) return;

    window.speechSynthesis.cancel();
    setSpeakingId(null);
    const intro =
      lang === 'hi'
        ? 'DarshanDhana Live News 24x7 me aapka swagat hai. Abhi ki pramukh khabrein.'
        : 'Welcome to DarshanDhana Live News 24x7. Here are the top headlines.';
    const headlinesText = articles
      .slice(0, 6)
      .map((a, idx) => `${idx + 1}. ${a.title}.`)
      .join(' ');
    const utter = new SpeechSynthesisUtterance(`${intro} ${headlinesText}`);
    utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utter.rate = 0.96;
    utter.onend = () => {
      if (mountedRef.current) setIsBulletinPlaying(false);
    };
    utter.onerror = () => {
      if (mountedRef.current) setIsBulletinPlaying(false);
    };
    setIsBulletinPlaying(true);
    window.speechSynthesis.speak(utter);
  }, [isBulletinPlaying, stopSpeech, articles, lang, onToast]);

  const handleShareItem = useCallback(
    async (title: string, source: string, rawUrl: string) => {
      const safeUrl = getSafeExternalUrl(rawUrl);
      const text = `📰 ${title} — ${source} (DarshanDhana News)`;
      if (navigator.share && safeUrl) {
        try {
          await navigator.share({ title, text, url: safeUrl });
          return;
        } catch {
          // User cancelled share
        }
      }
      try {
        await navigator.clipboard.writeText(safeUrl ? `${text}\n${safeUrl}` : text);
        onToast('News link copy ho gaya!');
      } catch {
        onToast('Share ready');
      }
    },
    [onToast]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim().slice(0, 80);
    setActiveQuery(cleaned);
  };

  const handleRefreshAll = () => {
    void loadNews({ force: true });
  };

  const tickerHeadlines = useMemo(() => {
    return articles.slice(0, 6).map((a) => a.title);
  }, [articles]);

  const heroArticle = articles[0] ?? null;
  const restArticles = articles.slice(1);

  return (
    <section className="w-full max-w-5xl mx-auto space-y-4 pt-2 pb-8">
      {/* Live News Headlines Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#2B0410] via-[#4C0519] to-[#1A0208] text-white border border-rose-300/20 shadow-xl overflow-hidden">
        <div className="px-4 sm:px-6 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-[#E11D48] flex items-center justify-center shadow-lg shrink-0">
              <Newspaper className="w-6 h-6 text-white" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg sm:text-2xl font-black tracking-tight text-white">
                  DarshanDhana <span className="text-[#FB7185]">News 24×7</span>
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-[10px] font-black uppercase tracking-wider text-white">
                  <Radio className="w-3 h-3 animate-pulse" />
                  <span>LIVE</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-rose-100/80 mt-0.5 truncate">
                100% Copyright-Free Live Breaking Headlines & Audio Bulletin
                {updatedAt ? ` · ${updatedAt}` : ''}
              </p>
            </div>
          </div>

          {/* Right Controls: Language Switch, Audio News Anchor, Refresh */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-white/10 p-0.5 border border-white/15">
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setLang('hi');
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  lang === 'hi' ? 'bg-[#E11D48] text-white' : 'text-rose-100 hover:bg-white/10'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setLang('en');
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  lang === 'en' ? 'bg-[#E11D48] text-white' : 'text-rose-100 hover:bg-white/10'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={toggleLiveBulletin}
              disabled={articles.length === 0}
              className={`h-8 px-3 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
                isBulletinPlaying
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
              }`}
            >
              {isBulletinPlaying ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Stop Audio</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Sunien Live</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRefreshAll}
              aria-label="Refresh live news"
              className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Breaking News Strip */}
        {tickerHeadlines.length > 0 && (
          <div className="bg-[#BE123C] px-4 py-2 flex items-center gap-2.5 text-xs overflow-x-auto no-scrollbar border-t border-white/15">
            <span className="px-2 py-0.5 rounded bg-amber-400 text-[#2B0410] font-black text-[10px] uppercase tracking-wider shrink-0">
              BREAKING
            </span>
            <div className="flex items-center gap-4 whitespace-nowrap text-white font-semibold">
              {tickerHeadlines.map((headline, idx) => (
                <span key={idx} className="inline-flex items-center gap-2">
                  <span>{headline}</span>
                  {idx < tickerHeadlines.length - 1 && (
                    <span aria-hidden="true" className="text-amber-300">
                      •
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live News Search + Local City Quick Button */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center gap-2 bg-white/95 rounded-2xl border border-[#FDA4AF]/70 p-2 shadow-sm"
      >
        <div className="relative flex-1 flex items-center">
          <Search className="w-4 h-4 text-[#9F1239] absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={
              lang === 'hi'
                ? `Khabar khojein (${city || 'Ranchi'}, Bihar, Jharkhand, India)...`
                : `Search breaking headlines (${city || 'Ranchi'}, India, Tech)...`
            }
            className="w-full h-9 pl-9 pr-8 rounded-xl bg-[#FFF5F7] text-xs sm:text-sm text-[#4C0519] placeholder:text-[#9F1239]/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
          />
          {(searchInput || activeQuery) && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setActiveQuery('');
              }}
              aria-label="Clear news search"
              className="absolute right-1.5 w-7 h-7 rounded-lg flex items-center justify-center text-[#9F1239] hover:bg-[#FFE4E8] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {city && (
          <button
            type="button"
            onClick={() => {
              setSearchInput(city);
              setActiveQuery(city);
            }}
            className="h-9 px-3 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
          >
            {city} News
          </button>
        )}

        <button
          type="submit"
          className="h-9 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer shrink-0"
        >
          Search
        </button>
      </form>

      {/* BREAKING TEXT HEADLINES & AUDIO BULLETIN (Zero copyrighted TV clips) */}
      <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-black text-[#4C0519] flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-[#E11D48]" />
              <span>{lang === 'hi' ? 'ब्रेकिंग न्यूज़ हेडलाइंस' : 'Breaking News Headlines'}</span>
            </h2>
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {NEWS_CATEGORIES.map((cat) => {
              const isActive = category === cat.id && !activeQuery;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveQuery('');
                    setSearchInput('');
                    setCategory(cat.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#E11D48] text-white shadow-sm'
                      : 'bg-white/90 hover:bg-[#FFE4E8] text-[#4C0519] border border-[#FDA4AF]/60'
                  }`}
                >
                  {lang === 'hi' ? cat.labelHi : cat.labelEn}
                </button>
              );
            })}
          </div>

          {/* Loading Skeleton */}
          {loading && articles.length === 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl bg-white/85 border border-[#FDA4AF]/40 p-4 space-y-3 animate-pulse"
                >
                  <div className="h-32 rounded-xl bg-[#FFE4E8]" />
                  <div className="h-4 w-3/4 rounded bg-[#FECDD3]" />
                  <div className="h-3 w-1/2 rounded bg-[#FFE4E8]" />
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {errorMsg && !loading && (
            <div className="rounded-2xl bg-white/95 border border-[#FDA4AF] p-6 text-center space-y-3">
              <p className="text-sm font-bold text-[#4C0519]">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadNews({ force: true })}
                className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
              >
                Refresh News
              </button>
            </div>
          )}

          {/* Lead Breaking Hero Story */}
          {heroArticle && (
            <article
              onClick={() => setSelectedArticle(heroArticle)}
              className="rounded-3xl overflow-hidden bg-white border border-[#FDA4AF]/70 shadow-lg cursor-pointer group"
            >
              <div className="grid grid-cols-1 md:grid-cols-12">
                <div className="md:col-span-5 relative min-h-[180px] sm:min-h-[220px] bg-gradient-to-br from-[#7F1D1D] via-[#9F1239] to-[#4C0519] flex items-center justify-center overflow-hidden">
                  {heroArticle.imageUrl ? (
                    <img
                      src={heroArticle.imageUrl}
                      alt={heroArticle.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="p-6 text-center text-white/90 space-y-2">
                      <Newspaper className="w-10 h-10 mx-auto text-[#FDA4AF]" />
                      <div className="font-display text-xs font-extrabold uppercase tracking-wider">
                        {heroArticle.source}
                      </div>
                    </div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#E11D48] text-white text-[10px] font-black uppercase tracking-wider shadow">
                    Top Headline
                  </span>
                </div>

                <div className="md:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#9F1239]">
                      <span className="truncate">{heroArticle.source}</span>
                      <span className="inline-flex items-center gap-1 font-mono-num text-[#7A1B35] shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        {heroArticle.timeAgo}
                      </span>
                    </div>
                    <h3 className="font-display text-base sm:text-xl font-black text-[#4C0519] leading-snug group-hover:text-[#BE123C] transition-colors">
                      {heroArticle.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#6B122B] leading-relaxed line-clamp-3">
                      {heroArticle.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#FFE4E8]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakArticle(heroArticle);
                        }}
                        className={`h-8 px-3 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                          speakingId === heroArticle.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337]'
                        }`}
                      >
                        {speakingId === heroArticle.id ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleShareItem(
                            heroArticle.title,
                            heroArticle.source,
                            heroArticle.url
                          );
                        }}
                        className="h-8 px-3 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] text-[#881337] text-xs font-bold flex items-center gap-1.5 border border-[#FDA4AF]/50 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share</span>
                      </button>
                    </div>

                    {getSafeExternalUrl(heroArticle.url) && (
                      <a
                        href={getSafeExternalUrl(heroArticle.url)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-[#E11D48] hover:underline"
                      >
                        <span>Read Full</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )}

          {/* Live News Feed Grid */}
          {restArticles.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {restArticles.map((article, idx) => {
                const safeHref = getSafeExternalUrl(article.url);
                const gradient = CARD_GRADIENTS[idx % CARD_GRADIENTS.length];
                return (
                  <article
                    key={article.id}
                    onClick={() => setSelectedArticle(article)}
                    className="rounded-2xl bg-white/95 border border-[#FDA4AF]/60 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between cursor-pointer group"
                  >
                    <div className="flex gap-3 p-3.5">
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-[#9F1239]">
                          <span className="truncate">{article.source}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num text-[#7A1B35] shrink-0">
                            {article.timeAgo}
                          </span>
                        </div>
                        <h3 className="font-display text-sm sm:text-[15px] font-extrabold text-[#4C0519] leading-snug line-clamp-3 group-hover:text-[#BE123C] transition-colors">
                          {article.title}
                        </h3>
                        <p className="text-xs text-[#6B122B]/90 line-clamp-2 leading-relaxed">
                          {article.description}
                        </p>
                      </div>

                      <div
                        className={`w-24 h-24 sm:w-28 sm:h-24 rounded-xl bg-gradient-to-br ${gradient} shrink-0 overflow-hidden flex items-center justify-center relative`}
                      >
                        {article.imageUrl ? (
                          <img
                            src={article.imageUrl}
                            alt={article.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <Newspaper className="w-7 h-7 text-white/80" />
                        )}
                      </div>
                    </div>

                    <div className="px-3.5 py-2.5 bg-[#FFF8F9] border-t border-[#FFE4E8] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakArticle(article);
                          }}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                            speakingId === article.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337]'
                          }`}
                        >
                          {speakingId === article.id ? (
                            <>
                              <VolumeX className="w-3 h-3" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" />
                              <span>Sunien</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleShareItem(article.title, article.source, article.url);
                          }}
                          className="h-7 px-2 rounded-lg bg-white hover:bg-[#FFE4E8] text-[#881337] text-[11px] font-bold flex items-center gap-1 border border-[#FDA4AF]/50 cursor-pointer"
                        >
                          <Share2 className="w-3 h-3" />
                        </button>
                      </div>

                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#E11D48] hover:underline"
                        >
                          <span>Poori Khabar</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
      </div>

      {/* Article Reader Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white text-[#4C0519] shadow-2xl border border-[#FDA4AF]/60"
          >
            {selectedArticle.imageUrl && (
              <div className="w-full h-52 bg-black overflow-hidden">
                <img
                  src={selectedArticle.imageUrl}
                  alt={selectedArticle.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#E11D48]">
                    <span>{selectedArticle.source}</span>
                    <span>·</span>
                    <span className="font-mono-num text-[#7A1B35]">
                      {selectedArticle.timeAgo}
                    </span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-black leading-snug text-[#4C0519]">
                    {selectedArticle.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  aria-label="Close news story"
                  className="w-8 h-8 rounded-xl bg-[#FFE4E8] text-[#881337] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-[#6B122B] leading-relaxed">
                {selectedArticle.description}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#FFE4E8]">
                <button
                  type="button"
                  onClick={() => speakArticle(selectedArticle)}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                    speakingId === selectedArticle.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337]'
                  }`}
                >
                  {speakingId === selectedArticle.id ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>Stop Audio</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>Sunien</span>
                    </>
                  )}
                </button>

                {getSafeExternalUrl(selectedArticle.url) && (
                  <a
                    href={getSafeExternalUrl(selectedArticle.url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <span>Full Article Padhein</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
