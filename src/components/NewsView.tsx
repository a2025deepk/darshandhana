import {
  Clock,
  ExternalLink,
  Newspaper,
  Play,
  Radio,
  RefreshCw,
  Search,
  Share2,
  SkipForward,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchLiveNews, fetchLiveNewsVideos } from '../services/liveNewsApi';
import { NewsArticle, NewsCategory, NewsVideoItem, VideoNewsChannelId } from '../types';

interface NewsViewProps {
  city: string;
  onToast: (msg: string) => void;
}

const NEWS_CATEGORIES: Array<{ id: NewsCategory; labelHi: string; labelEn: string }> = [
  { id: 'top', labelHi: 'मुख्य खबरें', labelEn: 'Top News' },
  { id: 'india', labelHi: 'भारत', labelEn: 'India' },
  { id: 'sports', labelHi: 'खेल / क्रिकेट', labelEn: 'Sports' },
  { id: 'entertainment', labelHi: 'मनोरंजन', labelEn: 'Entertainment' },
  { id: 'business', labelHi: 'बिज़नेस', labelEn: 'Business' },
  { id: 'technology', labelHi: 'टेक', labelEn: 'Tech' },
  { id: 'world', labelHi: 'दुनिया', labelEn: 'World' },
  { id: 'health', labelHi: 'स्वास्थ्य', labelEn: 'Health' },
  { id: 'science', labelHi: 'विज्ञान', labelEn: 'Science' },
];

const VIDEO_CHANNELS: Array<{
  id: VideoNewsChannelId;
  label: string;
  badgeBg: string;
}> = [
  { id: 'all', label: 'All Channels', badgeBg: 'bg-[#E11D48]' },
  { id: 'aajtak', label: 'Aaj Tak', badgeBg: 'bg-red-600' },
  { id: 'abp', label: 'ABP News', badgeBg: 'bg-rose-700' },
  { id: 'ndtv', label: 'NDTV', badgeBg: 'bg-neutral-900' },
];

const CARD_GRADIENTS = [
  'from-[#7F1D1D] via-[#9F1239] to-[#4C0519]',
  'from-[#1E3A8A] via-[#1D4ED8] to-[#0F172A]',
  'from-[#7C2D12] via-[#C2410C] to-[#431407]',
  'from-[#14532D] via-[#0F766E] to-[#042F2E]',
  'from-[#581C87] via-[#7E22CE] to-[#2E1065]',
];

const SAFE_YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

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

function getChannelBadgeStyle(channelKey: NewsVideoItem['channelKey']): string {
  if (channelKey === 'aajtak') return 'bg-red-600 text-white';
  if (channelKey === 'abp') return 'bg-rose-700 text-white';
  return 'bg-neutral-900 text-white';
}

export function NewsView({ city, onToast }: NewsViewProps) {
  const [sectionMode, setSectionMode] = useState<'all' | 'videos' | 'articles'>('all');
  const [videoChannel, setVideoChannel] = useState<VideoNewsChannelId>('all');
  const [category, setCategory] = useState<NewsCategory>('top');
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  // Video News state (Aaj Tak, ABP News, NDTV)
  const [videoNews, setVideoNews] = useState<NewsVideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState<boolean>(true);
  const [videosError, setVideosError] = useState<string | null>(null);
  const [playingVideo, setPlayingVideo] = useState<NewsVideoItem | null>(null);

  // Breaking News Articles state
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isBulletinPlaying, setIsBulletinPlaying] = useState(false);

  const playerAnchorRef = useRef<HTMLDivElement | null>(null);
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

  const loadVideos = useCallback(
    async (opts?: { force?: boolean; qOverride?: string }) => {
      setVideosLoading(true);
      setVideosError(null);
      try {
        const res = await fetchLiveNewsVideos({
          channel: videoChannel,
          lang,
          q: opts?.qOverride !== undefined ? opts.qOverride : activeQuery,
          force: opts?.force,
        });
        if (!mountedRef.current) return;
        setVideoNews(res.videos);
        if (res.updatedAt) setUpdatedAt(res.updatedAt);
        if (res.videos.length === 0) {
          setVideosError('Abhi video news load nahi ho payi — Refresh dabayein.');
        }
      } catch {
        if (!mountedRef.current) return;
        setVideosError('Video News load nahi ho payi. Dobara Refresh karein.');
      } finally {
        if (mountedRef.current) setVideosLoading(false);
      }
    },
    [videoChannel, lang, activeQuery]
  );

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
    void loadVideos();
  }, [loadVideos]);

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

  const handlePlayVideoNews = useCallback(
    (item: NewsVideoItem) => {
      if (!SAFE_YOUTUBE_ID_RE.test(item.videoId)) return;
      stopSpeech();
      setPlayingVideo(item);
      window.requestAnimationFrame(() => {
        playerAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },
    [stopSpeech]
  );

  const handlePlayRelatedVideoForArticle = useCallback(
    (article: NewsArticle) => {
      if (videoNews.length === 0) {
        onToast('Video News load ho raha hai...');
        return;
      }
      // Pick the best matching live video news by title/source keywords, or fallback to latest breaking video
      const words = article.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4);
      const matched =
        videoNews.find((v) => {
          const hay = `${v.title} ${v.channelName}`.toLowerCase();
          return words.some((w) => hay.includes(w));
        }) || videoNews[0];
      if (sectionMode === 'articles') {
        setSectionMode('all');
      }
      handlePlayVideoNews(matched);
    },
    [videoNews, sectionMode, handlePlayVideoNews, onToast]
  );

  const handlePlayNextVideo = useCallback(() => {
    if (!playingVideo || videoNews.length === 0) return;
    const idx = videoNews.findIndex((v) => v.videoId === playingVideo.videoId);
    const next = videoNews[(idx + 1) % videoNews.length];
    if (next) handlePlayVideoNews(next);
  }, [playingVideo, videoNews, handlePlayVideoNews]);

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
    void loadVideos({ force: true });
    void loadNews({ force: true });
  };

  const tickerHeadlines = useMemo(() => {
    const vidTitles = videoNews.slice(0, 3).map((v) => `${v.channelName}: ${v.title}`);
    const artTitles = articles.slice(0, 4).map((a) => a.title);
    return [...vidTitles, ...artTitles].slice(0, 6);
  }, [videoNews, articles]);

  const heroArticle = articles[0] ?? null;
  const restArticles = articles.slice(1);
  const showVideosSection = sectionMode === 'all' || sectionMode === 'videos';
  const showArticlesSection = sectionMode === 'all' || sectionMode === 'articles';

  return (
    <section className="w-full max-w-5xl mx-auto space-y-4 pt-2 pb-8">
      {/* Broadcast TV News Channel Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#2B0410] via-[#4C0519] to-[#1A0208] text-white border border-rose-300/20 shadow-xl overflow-hidden">
        <div className="px-4 sm:px-6 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-[#E11D48] flex items-center justify-center shadow-lg shrink-0">
              <Tv className="w-6 h-6 text-white" />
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
                Aaj Tak · ABP News · NDTV Video News & Breaking Headlines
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
              <RefreshCw className={`w-4 h-4 ${loading || videosLoading ? 'animate-spin' : ''}`} />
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

      {/* Mode Switcher: All | Video News (Aaj Tak, ABP, NDTV) | Breaking Headlines */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSectionMode('all')}
          className={`px-4 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
            sectionMode === 'all'
              ? 'bg-[#4C0519] text-white shadow-sm'
              : 'bg-white/90 text-[#4C0519] border border-[#FDA4AF]/70 hover:bg-[#FFE4E8]'
          }`}
        >
          All (Video + Headlines)
        </button>
        <button
          type="button"
          onClick={() => setSectionMode('videos')}
          className={`px-4 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
            sectionMode === 'videos'
              ? 'bg-[#E11D48] text-white shadow-sm'
              : 'bg-white/90 text-[#4C0519] border border-[#FDA4AF]/70 hover:bg-[#FFE4E8]'
          }`}
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Video News (Aaj Tak · ABP · NDTV)</span>
        </button>
        <button
          type="button"
          onClick={() => setSectionMode('articles')}
          className={`px-4 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
            sectionMode === 'articles'
              ? 'bg-[#E11D48] text-white shadow-sm'
              : 'bg-white/90 text-[#4C0519] border border-[#FDA4AF]/70 hover:bg-[#FFE4E8]'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span>Breaking Headlines</span>
        </button>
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
                ? `Khabar ya video khojein (${city || 'Ranchi'}, Bihar, Cricket, Aaj Tak)...`
                : `Search news or videos (${city || 'Ranchi'}, Cricket, India)...`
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

      {/* ACTIVE VIDEO NEWS PLAYER STAGE (Plays immediately when any Play button is tapped!) */}
      <div ref={playerAnchorRef} className="scroll-mt-20">
        {playingVideo && SAFE_YOUTUBE_ID_RE.test(playingVideo.videoId) && (
          <div className="rounded-3xl overflow-hidden bg-[#0F0F0F] text-white border border-rose-400/35 shadow-2xl">
            <div className="aspect-video w-full bg-black relative">
              <iframe
                key={playingVideo.videoId}
                src={`https://www.youtube.com/embed/${playingVideo.videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
                title={playingVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
                allowFullScreen
              />
            </div>

            <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#141414]">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${getChannelBadgeStyle(
                      playingVideo.channelKey
                    )}`}
                  >
                    {playingVideo.channelName}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400 font-mono-num">
                    <Clock className="w-3 h-3" />
                    {playingVideo.timeAgo}
                  </span>
                </div>
                <h2 className="font-display text-sm sm:text-base font-extrabold text-white leading-snug">
                  {playingVideo.title}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePlayNextVideo}
                  className="h-8 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Next</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleShareItem(
                      playingVideo.title,
                      playingVideo.channelName,
                      playingVideo.watchUrl
                    )
                  }
                  className="h-8 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlayingVideo(null)}
                  aria-label="Close video player"
                  className="h-8 px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 1: YOUTUBE LIVE VIDEO NEWS (Aaj Tak, ABP News, NDTV) */}
      {showVideosSection && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
              <h2 className="font-display text-base sm:text-lg font-black text-[#4C0519]">
                Video News · Aaj Tak, ABP News & NDTV
              </h2>
            </div>

            {/* Channel Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {VIDEO_CHANNELS.map((ch) => {
                const isSelected = videoChannel === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setVideoChannel(ch.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      isSelected
                        ? `${ch.badgeBg} text-white shadow-sm`
                        : 'bg-white/95 text-[#4C0519] border border-[#FDA4AF]/70 hover:bg-[#FFE4E8]'
                    }`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>
          </div>

          {videosLoading && videoNews.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl bg-white/85 border border-[#FDA4AF]/40 overflow-hidden animate-pulse"
                >
                  <div className="aspect-video bg-[#FFE4E8]" />
                  <div className="p-3 space-y-2">
                    <div className="h-3.5 w-4/5 rounded bg-[#FECDD3]" />
                    <div className="h-3 w-1/2 rounded bg-[#FFE4E8]" />
                  </div>
                </div>
              ))}
            </div>
          ) : videosError && videoNews.length === 0 ? (
            <div className="rounded-2xl bg-white/95 border border-[#FDA4AF] p-5 text-center space-y-2">
              <p className="text-xs sm:text-sm font-bold text-[#4C0519]">{videosError}</p>
              <button
                type="button"
                onClick={() => void loadVideos({ force: true })}
                className="px-4 py-1.5 rounded-xl bg-[#E11D48] text-white text-xs font-extrabold cursor-pointer"
              >
                Refresh Video News
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {(sectionMode === 'all' ? videoNews.slice(0, 9) : videoNews).map((item) => {
                const isNowPlaying = playingVideo?.videoId === item.videoId;
                return (
                  <article
                    key={item.id}
                    onClick={() => handlePlayVideoNews(item)}
                    className={`rounded-2xl bg-white overflow-hidden border shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between ${
                      isNowPlaying
                        ? 'border-[#E11D48] ring-2 ring-[#E11D48]/30'
                        : 'border-[#FDA4AF]/60'
                    }`}
                  >
                    <div>
                      {/* Video Thumbnail with Prominent Play Button */}
                      <div className="relative aspect-video bg-black overflow-hidden">
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

                        {/* Channel Badge */}
                        <span
                          className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shadow ${getChannelBadgeStyle(
                            item.channelKey
                          )}`}
                        >
                          {item.channelName}
                        </span>

                        {/* Time Badge */}
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/70 text-white font-mono-num text-[10px] font-bold">
                          {item.timeAgo}
                        </span>

                        {/* Center Bold Play Button — Tap to Play Immediately! */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePlayVideoNews(item);
                          }}
                          aria-label={`Play ${item.title}`}
                          className="absolute inset-0 flex items-center justify-center cursor-pointer"
                        >
                          <span
                            className={`w-13 h-13 rounded-full flex items-center justify-center shadow-2xl border-2 border-white/90 transition-transform group-hover:scale-110 active:scale-95 ${
                              isNowPlaying ? 'bg-emerald-600' : 'bg-[#E11D48]/95'
                            }`}
                          >
                            <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                          </span>
                        </button>
                      </div>

                      <div className="p-3 space-y-1">
                        <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] leading-snug line-clamp-2 group-hover:text-[#BE123C]">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    <div className="px-3 py-2 bg-[#FFF8F9] border-t border-[#FFE4E8] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlayVideoNews(item);
                        }}
                        className={`h-7 px-3 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer ${
                          isNowPlaying
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                        }`}
                      >
                        <Play className="w-3 h-3 fill-white" />
                        <span>{isNowPlaying ? 'Playing Now' : 'Play Video'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleShareItem(item.title, item.channelName, item.watchUrl);
                        }}
                        aria-label="Share video news"
                        className="h-7 px-2.5 rounded-lg bg-white hover:bg-[#FFE4E8] text-[#881337] text-[11px] font-bold flex items-center gap-1 border border-[#FDA4AF]/50 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>Share</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {sectionMode === 'all' && videoNews.length > 9 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setSectionMode('videos')}
                className="px-4 py-2 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] text-xs font-extrabold cursor-pointer"
              >
                Show All {videoNews.length} Video News
              </button>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: BREAKING TEXT HEADLINES (with Play Video + Listen Audio buttons on every card!) */}
      {showArticlesSection && (
        <div className="space-y-3 pt-2">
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
                          handlePlayRelatedVideoForArticle(heroArticle);
                        }}
                        className="h-8 px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Play Video</span>
                      </button>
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
                            handlePlayRelatedVideoForArticle(article);
                          }}
                          className="h-7 px-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-white" />
                          <span>Play</span>
                        </button>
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
      )}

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
                  onClick={() => {
                    const art = selectedArticle;
                    setSelectedArticle(null);
                    handlePlayRelatedVideoForArticle(art);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Video News Chalayein</span>
                </button>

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
