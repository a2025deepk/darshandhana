import {
  ChevronDown,
  Clapperboard,
  Copy,
  Feather,
  Film,
  Flame,
  Gamepad2,
  Loader2,
  Music,
  Play,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchYouTubeSection } from '../services/youtubeSectionsApi';
import { VideoItem, YouTubeSectionId, YouTubeSectionItem } from '../types';
import { getAppShareUrl, shareWithAppLink } from '../utils/appShare';
import { VideoPlayerSurface } from './VideoPlayerSurface';

export type HubSectionChoice = 'none' | YouTubeSectionId;

interface HomeYouTubeHubProps {
  uiVisible: boolean;
  activeSection: HubSectionChoice;
  activeVideoId?: string | null;
  prefetchedSections: Partial<Record<YouTubeSectionId, YouTubeSectionItem[]>>;
  videoMusicOverrides?: Record<string, { audioUrl: string; trackTitle: string; artist: string }>;
  onSelectSection: (section: HubSectionChoice) => void;
  onPlayVideo: (video: VideoItem) => void;
  onAddFreeMusic?: (video: VideoItem) => void;
  onToast?: (msg: string) => void;
}

const HUB_BUTTONS: Array<{
  id: YouTubeSectionId;
  label: string;
  sub: string;
  icon: typeof Film;
  gradient: string;
  activeRing: string;
}> = [
  {
    id: 'shorts',
    label: 'Short Video',
    sub: 'No Copyright Shorts',
    icon: Flame,
    gradient: 'from-[#E11D48] via-[#F43F5E] to-[#FB7185]',
    activeRing: 'ring-[#E11D48]',
  },
  {
    id: 'movie_trailers',
    label: 'Free Cinema',
    sub: 'CC Short Films · 4K',
    icon: Film,
    gradient: 'from-[#7C3AED] via-[#9333EA] to-[#C026D3]',
    activeRing: 'ring-purple-500',
  },
  {
    id: 'all_trailers',
    label: 'Space & History',
    sub: 'NASA Space · History · Solar',
    icon: Sparkles,
    gradient: 'from-[#0284C7] via-[#2563EB] to-[#4F46E5]',
    activeRing: 'ring-blue-500',
  },
  {
    id: 'shayari',
    label: 'Poet / Shayari',
    sub: 'Free Hindi Shayari',
    icon: Feather,
    gradient: 'from-[#B45309] via-[#D97706] to-[#E11D48]',
    activeRing: 'ring-amber-500',
  },
];

const SUB_FILTERS: Record<YouTubeSectionId, Array<{ id: string; label: string }>> = {
  shorts: [
    { id: 'all', label: 'Free Stock' },
    { id: 'comedy', label: 'Funny Pets' },
    { id: 'dance', label: 'Folk & Village' },
    { id: 'motivation', label: 'Motivation' },
    { id: 'facts', label: 'Science Facts' },
  ],
  movie_trailers: [
    { id: 'all', label: 'Pixabay Cinema' },
    { id: 'india_stock', label: 'Scenic 4K Stock' },
    { id: 'south', label: '3D Visuals' },
    { id: 'hollywood', label: 'Sunset & Coast' },
  ],
  all_trailers: [
    { id: 'all', label: 'All Space & Nature' },
    { id: 'game', label: 'Space Knowledge' },
    { id: 'space_history', label: 'Space History' },
    { id: 'space_knowledge', label: 'Solar System' },
    { id: 'webseries', label: 'Wildlife' },
    { id: 'song', label: 'Ocean 4K' },
  ],
  shayari: [
    { id: 'all', label: 'All Shayari' },
    { id: 'buddha', label: 'Gautam Buddha' },
    { id: 'love', label: 'Love / Ishq' },
    { id: 'sad', label: 'Dard / Sad' },
    { id: 'motivational', label: 'Motivational' },
    { id: 'kavita', label: 'Hindi Kavita' },
  ],
};

const FEATURED_HINDI_SHAYARI: Array<{
  id: string;
  tag: string;
  sub: string;
  poet: string;
  lines: string[];
}> = [
  {
    id: 'buddha-poet-1',
    tag: 'Gautam Buddha Poet',
    sub: 'buddha',
    poet: 'गौतम बुद्ध वाणी · Free',
    lines: [
      'बाहर क्या खोजे मन बावरे, शांति का दीप तो तेरे भीतर जलता है,',
      'जो क्रोध छोड़कर करुणा चुन ले, वही बुद्ध के पथ पर चलता है।',
    ],
  },
  {
    id: 'buddha-poet-2',
    tag: 'Gautam Buddha Poet',
    sub: 'buddha',
    poet: 'बोधि कविता · Free',
    lines: [
      'बीते कल का बोझ न ढो, आने वाले कल का भय न रख,',
      'अप्प दीपो भव — इस एक पल में जाग और अपना प्रकाश स्वयं बन।',
    ],
  },
  {
    id: 'buddha-poet-3',
    tag: 'Gautam Buddha Poet',
    sub: 'buddha',
    poet: 'शांति पथ · Free',
    lines: [
      'हज़ारों रण जीतने से कहीं बड़ा है अपने चंचल मन को जीत लेना,',
      'सच्चा सुख त्याग और प्रेम में है, न कि तृष्णा के पीछे दौड़ने में।',
    ],
  },
  {
    id: 'sh-1',
    tag: 'Motivational',
    sub: 'motivational',
    poet: 'DarshanDhana Kavita',
    lines: [
      'मंज़िल उन्हीं को मिलती है, जिनके सपनों में जान होती है,',
      'पंखों से कुछ नहीं होता, हौसलों से उड़ान होती है।',
    ],
  },
  {
    id: 'sh-2',
    tag: 'Love / Ishq',
    sub: 'love',
    poet: 'Hindi Shayari',
    lines: [
      'तुम्हारी मुस्कान ही मेरी सबसे बड़ी दौलत है,',
      'तुम पास रहो तो हर शाम किसी जश्न से कम नहीं।',
    ],
  },
  {
    id: 'sh-3',
    tag: 'Dard / Sad',
    sub: 'sad',
    poet: 'Urdu Ghazal',
    lines: [
      'खामोशियाँ बोल देती हैं जिनकी बातें नहीं होतीं,',
      'इश्क़ वो भी करते हैं जिनकी मुलाक़ातें नहीं होतीं।',
    ],
  },
  {
    id: 'sh-4',
    tag: 'Hindi Kavita',
    sub: 'kavita',
    poet: 'Zindagi Kavita',
    lines: [
      'वक्त से लड़कर जो नसीब बदल दे, इंसान वही जो अपनी तक़दीर बदल दे,',
      'कल क्या होगा कभी मत सोचो, क्या पता कल वक्त खुद अपनी तस्वीर बदल दे।',
    ],
  },
];

export function youtubeSectionItemToVideoItem(item: YouTubeSectionItem): VideoItem {
  const cleanChannel = item.channelName.trim() || 'DarshanDhana TV';
  const handleSlug = cleanChannel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);
  const initials =
    cleanChannel
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'DD';

  const categoryLabel =
    item.section === 'shorts'
      ? 'Short Video'
      : item.section === 'movie_trailers'
        ? 'Free Cinema'
        : item.section === 'all_trailers'
          ? 'Space & History'
          : 'Poet / Shayari';

  const avatarBg =
    item.section === 'shorts'
      ? '#E11D48'
      : item.section === 'movie_trailers'
        ? '#7C3AED'
        : item.section === 'all_trailers'
          ? '#2563EB'
          : '#D97706';

  return {
    id: item.id || `pxb-${item.section}-${item.videoId}`,
    format: item.section === 'shorts' ? 'short' : 'full',
    title: item.title,
    handle: `@${handleSlug || 'pixabay_free'}`,
    channelName: cleanChannel,
    subscribers: 0,
    caption: `${item.title} — ${cleanChannel} (${item.subTag} · 100% Pixabay Free)`,
    hashtags: ['#Pixabay', '#NoCopyright', '#FreeStock'],
    category: categoryLabel,
    durationSec: item.section === 'shorts' ? 15 : 22,
    durationLabel: item.durationLabel || item.subTag,
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: item.thumbnail,
    videoUrl: item.videoUrl,
    audioUrl: item.audioUrl,
    avatarBg,
    avatarInitials: initials,
    publishedAt: item.timeAgo || 'Pixabay Free',
    sceneTone: 'sunset',
    coinReward: 0,
    moderationStatus: 'approved',
  };
}

export function HomeYouTubeHub({
  uiVisible,
  activeSection,
  activeVideoId = null,
  prefetchedSections,
  videoMusicOverrides = {},
  onSelectSection,
  onPlayVideo,
  onAddFreeMusic,
  onToast,
}: HomeYouTubeHubProps) {
  const applyMusicOverride = (vid: VideoItem): VideoItem => {
    const ov = videoMusicOverrides[vid.id];
    return ov ? { ...vid, audioUrl: ov.audioUrl, customMusicTitle: ov.trackTitle } : vid;
  };
  const [subFilter, setSubFilter] = useState<string>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');
  const [items, setItems] = useState<YouTubeSectionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMoreReels, setLoadingMoreReels] = useState<boolean>(false);
  const [reelIndex, setReelIndex] = useState<number>(0);
  const [speakingShayariId, setSpeakingShayariId] = useState<string | null>(null);

  const reelCardRefs = useRef<Map<number, HTMLElement>>(new Map());
  const reelSentinelRef = useRef<HTMLDivElement | null>(null);
  const reelBatchRef = useRef<number>(0);
  const reelLoadingMoreRef = useRef<boolean>(false);

  // Stop speech when leaving Shayari
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Reset sub-filter & search when switching between the 4 main buttons
  useEffect(() => {
    setSubFilter('all');
    setSearchInput('');
    setActiveQuery('');
    setReelIndex(0);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingShayariId(null);
    }
  }, [activeSection]);

  const loadSection = useCallback(
    async (section: YouTubeSectionId, sub: string, q: string, force = false) => {
      if (!force && sub === 'all' && !q) {
        const pre = prefetchedSections[section];
        if (pre && pre.length > 0) {
          setItems(pre);
          setLoading(false);
          return;
        }
      }
      setLoading(true);
      try {
        const res = await fetchYouTubeSection({ section, sub, q, force });
        setItems(res.items);
        setReelIndex(0);
      } catch {
        // Keep previous items if offline
      } finally {
        setLoading(false);
      }
    },
    [prefetchedSections]
  );

  useEffect(() => {
    if (activeSection === 'none') return;
    reelBatchRef.current = 0;
    void loadSection(activeSection, subFilter, activeQuery);
  }, [activeSection, subFilter, activeQuery, loadSection]);

  const loadMoreHomeReels = useCallback(async () => {
    if (activeSection !== 'shorts' || reelLoadingMoreRef.current) return;
    reelLoadingMoreRef.current = true;
    setLoadingMoreReels(true);

    const batches: Array<{ sub: string; page?: number; q?: string }> = [
      { sub: 'all', page: 2 },
      { sub: 'comedy' },
      { sub: 'dance' },
      { sub: 'motivation' },
      { sub: 'facts' },
      { sub: 'all', page: 3 },
      { sub: 'all', q: 'waterfall' },
      { sub: 'all', q: 'sunset' },
      { sub: 'all', q: 'ocean' },
      { sub: 'all', q: 'forest' },
    ];
    const pick = batches[reelBatchRef.current % batches.length];
    reelBatchRef.current += 1;

    try {
      const res = await fetchYouTubeSection({
        section: 'shorts',
        sub: pick.sub,
        page: pick.page,
        q: activeQuery || pick.q,
      });
      if (res.items.length > 0) {
        setItems((prev) => {
          const seen = new Set(prev.map((x) => x.videoId));
          const fresh = res.items.filter((x) => !seen.has(x.videoId));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
      }
    } catch {
      // Ignore offline
    } finally {
      reelLoadingMoreRef.current = false;
      setLoadingMoreReels(false);
    }
  }, [activeSection, activeQuery]);

  // Auto-focus whichever vertical Short card is in view inside Home Short Video section
  useEffect(() => {
    if (activeSection !== 'shorts' || items.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const ratios = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const rawIdx = (entry.target as HTMLElement).dataset.hubReelIdx;
          const idx = rawIdx ? Number(rawIdx) : -1;
          if (idx >= 0) {
            ratios.set(idx, entry.isIntersecting ? entry.intersectionRatio : 0);
          }
        }
        let bestIdx = -1;
        let bestRatio = 0.45;
        ratios.forEach((r, i) => {
          if (r > bestRatio) {
            bestRatio = r;
            bestIdx = i;
          }
        });
        if (bestIdx >= 0) {
          setReelIndex((prev) => (prev === bestIdx ? prev : bestIdx));
        }
      },
      { threshold: [0.3, 0.5, 0.7, 0.9] }
    );

    reelCardRefs.current.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [activeSection, items.length]);

  // Infinite load sentinel for Home Short Video section
  useEffect(() => {
    if (activeSection !== 'shorts' || typeof IntersectionObserver === 'undefined') return;
    const node = reelSentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !reelLoadingMoreRef.current) {
          void loadMoreHomeReels();
        }
      },
      { rootMargin: '500px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeSection, items.length, loadMoreHomeReels]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(searchInput.trim().slice(0, 80));
  };

  const handleSpeakShayari = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast?.('Is device par audio reader support nahi hai.');
      return;
    }
    if (speakingShayariId === id) {
      window.speechSynthesis.cancel();
      setSpeakingShayariId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'hi-IN';
    utter.volume = 1;
    utter.rate = 0.92;
    utter.onend = () => setSpeakingShayariId(null);
    utter.onerror = () => setSpeakingShayariId(null);
    setSpeakingShayariId(id);
    window.speechSynthesis.speak(utter);
  };

  const handleCopyShayari = async (text: string) => {
    const appUrl = getAppShareUrl();
    const payload = appUrl
      ? `${text}\n— DarshanDhana Shayari\n📲 ${appUrl}`
      : `${text}\n— DarshanDhana Shayari`;
    try {
      await navigator.clipboard.writeText(payload);
      onToast?.('Shayari aur App Link copy ho gaya!');
    } catch {
      onToast?.('Shayari ready');
    }
  };

  const handleShareItem = async (title: string, url: string) => {
    await shareWithAppLink({
      title,
      text: `${title} — DarshanDhana`,
      itemUrl: url,
      onToast,
    });
  };

  const safeReelIndex = items.length > 0 ? Math.min(reelIndex, items.length - 1) : 0;

  const filteredQuotes =
    activeSection === 'shayari'
      ? subFilter === 'all'
        ? FEATURED_HINDI_SHAYARI
        : FEATURED_HINDI_SHAYARI.filter((q) => q.sub === subFilter)
      : [];

  return (
    <section
      aria-label="Home Entertainment Sections"
      className="w-full bg-[#FFF5F7] border-b border-[#FECDD3] px-3 py-2.5 space-y-3"
    >
      {/* 4 Dedicated Home Section Buttons (Always easy to tap on Home Page!) */}
      <div
        aria-hidden={!uiVisible}
        className={`grid grid-cols-2 sm:grid-cols-4 gap-2 transition-all duration-200 ${
          uiVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-2 pointer-events-none h-0 overflow-hidden'
        }`}
      >
        {HUB_BUTTONS.map((btn) => {
          const Icon = btn.icon;
          const isSelected = activeSection === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => onSelectSection(isSelected ? 'none' : btn.id)}
              className={`relative overflow-hidden rounded-2xl p-2.5 sm:p-3 text-left text-white bg-gradient-to-br ${btn.gradient} shadow-sm hover:shadow-md active:scale-[0.98] transition-all cursor-pointer flex items-center gap-2.5 ${
                isSelected ? `ring-2 ring-offset-2 ${btn.activeRing} shadow-lg` : 'opacity-95'
              }`}
            >
              <span className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-white" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-xs sm:text-sm font-black leading-tight truncate">
                  {btn.label}
                </div>
                <div className="text-[10px] text-white/90 font-semibold truncate mt-0.5">
                  {btn.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* EXPANDED DEDICATED SECTION VIEW (Opens right on Home when any of the 4 buttons is tapped!) */}
      {activeSection !== 'none' && (
        <div className="rounded-3xl bg-white border border-[#FDA4AF]/70 shadow-lg overflow-hidden">
          {/* Section Panel Header */}
          <div className="px-3.5 sm:px-5 py-3 bg-gradient-to-r from-[#2B0410] via-[#4C0519] to-[#2B0410] text-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Clapperboard className="w-4 h-4 text-[#FB7185] shrink-0" />
              <h2 className="font-display text-sm sm:text-base font-black truncate">
                {HUB_BUTTONS.find((b) => b.id === activeSection)?.label}
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-emerald-600/85 text-[10px] font-bold">
                Pixabay Free
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void loadSection(activeSection, subFilter, activeQuery, true)}
                aria-label="Refresh section"
                className="h-7 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('none')}
                className="h-7 px-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Back to All</span>
              </button>
            </div>
          </div>

          {/* Sub-Filters + Search Bar */}
          <div className="px-3.5 sm:px-5 pt-3 pb-2 space-y-2.5 bg-[#FFF8F9] border-b border-[#FFE4E8]">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {SUB_FILTERS[activeSection].map((sf) => {
                const isActive = subFilter === sf.id && !activeQuery;
                return (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setActiveQuery('');
                      setSubFilter(sf.id);
                    }}
                    className={`px-3 py-1 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#E11D48] text-white shadow-sm'
                        : 'bg-white text-[#4C0519] border border-[#FDA4AF]/60 hover:bg-[#FFE4E8]'
                    }`}
                  >
                    {sf.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1 flex items-center">
                <Search className="w-3.5 h-3.5 text-[#9F1239] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={
                    activeSection === 'shorts'
                      ? 'Copyright-Free Short video search karein...'
                      : activeSection === 'movie_trailers'
                        ? 'Creative Commons short film ya 4K nature video search karein...'
                        : activeSection === 'all_trailers'
                          ? 'Space, Black Hole, Apollo History, Mars ya Solar System search karein...'
                          : 'Copyright-Free Hindi Shayari ya Kavita search karein...'
                  }
                  className="w-full h-8 pl-8 pr-7 rounded-xl bg-white border border-[#FDA4AF]/70 text-xs text-[#4C0519] placeholder:text-[#9F1239]/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                />
                {(searchInput || activeQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setActiveQuery('');
                    }}
                    className="absolute right-1.5 text-[#9F1239] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="h-8 px-3.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>
          </div>

          {/* BODY CONTENT PER SECTION */}
          <div className="p-3.5 sm:p-5 space-y-4">
            {/* 1. SHORT VIDEO (Continuous Vertical Infinite-Scroll Reels Feed — Ek ke niche ek, Sound ON!) */}
            {activeSection === 'shorts' && (
              <div className="space-y-4">
                {loading && items.length === 0 ? (
                  <div className="mx-auto w-full max-w-[380px] aspect-[9/16] rounded-3xl bg-[#FFE4E8] animate-pulse" />
                ) : items.length > 0 ? (
                  <div className="mx-auto w-full max-w-[400px] flex flex-col gap-4">
                    {items.map((item, idx) => {
                      const isCurrent = idx === safeReelIndex;
                      const playableShort = applyMusicOverride(youtubeSectionItemToVideoItem(item));
                      return (
                        <article
                          key={item.id}
                          data-hub-reel-idx={idx}
                          ref={(el) => {
                            if (el) reelCardRefs.current.set(idx, el);
                            else reelCardRefs.current.delete(idx);
                          }}
                          className={`rounded-3xl overflow-hidden bg-black border-2 shadow-xl transition-all ${
                            isCurrent ? 'border-[#E11D48]' : 'border-[#FDA4AF]/50'
                          }`}
                        >
                          <div className="relative h-[66dvh] min-h-[450px] max-h-[650px] w-full bg-black overflow-hidden">
                            {isCurrent && playableShort.videoUrl ? (
                              <VideoPlayerSurface
                                key={playableShort.id}
                                video={playableShort}
                                uiVisible={uiVisible}
                                autoPlay
                                compactControls
                                allowDragResize={false}
                                aspectClass="h-full"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setReelIndex(idx);
                                  reelCardRefs.current
                                    .get(idx)
                                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                }}
                                className="relative w-full h-full block bg-black text-left cursor-pointer group"
                              >
                                <img
                                  src={item.thumbnail}
                                  alt={item.title}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/25" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="w-14 h-14 rounded-full bg-[#E11D48]/95 border-2 border-white shadow-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                                  </span>
                                </div>
                              </button>
                            )}

                            <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-black/60 text-white text-[10px] font-black backdrop-blur-sm pointer-events-none">
                              Short #{idx + 1} · {item.subTag}
                            </span>
                          </div>

                          <div className="p-3 bg-[#16070D] text-white space-y-2 border-t border-white/10">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-extrabold text-[#FB7185] truncate">
                                  {item.channelName}
                                </div>
                                <p className="text-xs font-bold text-white line-clamp-2 mt-0.5">
                                  {item.title}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {idx < items.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReelIndex(idx + 1);
                                      reelCardRefs.current
                                        .get(idx + 1)
                                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                    }}
                                    className="h-8 px-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>Next</span>
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleShareItem(item.title, item.watchUrl)}
                                  aria-label="Share short"
                                  className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {onAddFreeMusic && (
                              <button
                                type="button"
                                onClick={() => onAddFreeMusic(playableShort)}
                                className="w-full h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow"
                              >
                                <Music className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {playableShort.customMusicTitle
                                    ? `🎵 ${playableShort.customMusicTitle}`
                                    : 'Add Free Music (Pixabay)'}
                                </span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}

                    <div ref={reelSentinelRef} className="py-3 flex justify-center">
                      {loadingMoreReels ? (
                        <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-extrabold text-[#9F1239]">
                          <Loader2 className="w-4 h-4 animate-spin text-[#E11D48]" />
                          <span>Naye Shorts load ho rahe hain...</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void loadMoreHomeReels()}
                          className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
                        >
                          Aur Short Videos Load Karein ↓
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-center text-[#7A1B35] py-6">
                    Shorts load nahi ho paye — Refresh dabayein.
                  </p>
                )}
              </div>
            )}

            {/* 2. MOVIE TRAILER (Cinema Poster Cards 2:3 with Official Trailer Badge!) */}
            {activeSection === 'movie_trailers' && (
              <div>
                {loading && items.length === 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {[0, 1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="aspect-[2/3] rounded-2xl bg-[#FFE4E8] animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {items.map((item) => {
                      const vidItem = applyMusicOverride(youtubeSectionItemToVideoItem(item));
                      const isPlaying = activeVideoId === vidItem.id;
                      return (
                        <article
                          key={item.id}
                          onClick={() => onPlayVideo(vidItem)}
                          className={`rounded-2xl overflow-hidden bg-[#14071A] text-white border shadow-md hover:shadow-xl transition-all cursor-pointer group flex flex-col justify-between ${
                            isPlaying
                              ? 'border-[#E11D48] ring-2 ring-[#E11D48]/50'
                              : 'border-purple-400/30'
                          }`}
                        >
                          {/* Cinema Poster Frame */}
                          <div className="relative aspect-[3/4] bg-black overflow-hidden">
                            <img
                              src={item.posterUrl}
                              alt={item.title}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover scale-[1.18] group-hover:scale-[1.24] transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#14071A] via-black/25 to-black/35" />

                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-purple-600/95 text-[9px] font-black uppercase tracking-wider text-white shadow">
                              {item.subTag}
                            </span>

                            <div className="absolute inset-0 flex items-center justify-center">
                              <span
                                className={`w-12 h-12 rounded-full flex items-center justify-center shadow-2xl border-2 border-white/90 transition-transform group-hover:scale-110 ${
                                  isPlaying ? 'bg-emerald-500' : 'bg-[#E11D48]/95'
                                }`}
                              >
                                <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                              </span>
                            </div>

                            <div className="absolute bottom-2 left-2.5 right-2.5 space-y-0.5">
                              <h3 className="font-display text-xs font-extrabold text-white line-clamp-2 leading-snug drop-shadow">
                                {item.title}
                              </h3>
                              <p className="text-[10px] font-semibold text-purple-200 truncate">
                                {item.channelName}
                              </p>
                            </div>
                          </div>

                          <div className="p-2 bg-[#1D0B26] space-y-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPlayVideo(vidItem);
                              }}
                              className={`w-full h-7 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                                isPlaying
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                              }`}
                            >
                              <Play className="w-3 h-3 fill-white" />
                              <span>{isPlaying ? 'Playing' : 'Watch Free CC'}</span>
                            </button>
                            {onAddFreeMusic && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onAddFreeMusic(vidItem);
                                }}
                                className="w-full h-7 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Music className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {vidItem.customMusicTitle ? `🎵 ${vidItem.customMusicTitle}` : 'Add Free Music'}
                                </span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 3. ALL TRAILER (Web Series, Song & Game Trailers!) */}
            {activeSection === 'all_trailers' && (
              <div>
                {loading && items.length === 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[0, 1, 2].map((n) => (
                      <div
                        key={n}
                        className="aspect-video rounded-2xl bg-[#FFE4E8] animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {items.map((item) => {
                      const vidItem = applyMusicOverride(youtubeSectionItemToVideoItem(item));
                      const isPlaying = activeVideoId === vidItem.id;
                      const tagColor =
                        item.subTag === 'Web Series'
                          ? 'bg-blue-600'
                          : item.subTag === 'Game Trailer'
                            ? 'bg-emerald-600'
                            : item.subTag === 'Song Trailer'
                              ? 'bg-pink-600'
                              : 'bg-indigo-600';
                      return (
                        <article
                          key={item.id}
                          onClick={() => onPlayVideo(vidItem)}
                          className={`rounded-2xl overflow-hidden bg-white border shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between ${
                            isPlaying
                              ? 'border-[#E11D48] ring-2 ring-[#E11D48]/35'
                              : 'border-[#FDA4AF]/60'
                          }`}
                        >
                          <div>
                            <div className="relative aspect-video bg-black overflow-hidden">
                              <img
                                src={item.thumbnail}
                                alt={item.title}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                              <span
                                className={`absolute top-2 left-2 px-2 py-0.5 rounded-md ${tagColor} text-white text-[10px] font-black uppercase`}
                              >
                                {item.subTag}
                              </span>
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white font-mono-num text-[10px] font-bold">
                                {item.timeAgo}
                              </span>
                              <div className="absolute inset-0 flex items-center justify-center">
                                <span
                                  className={`w-12 h-12 rounded-full flex items-center justify-center shadow-xl border-2 border-white/90 transition-transform group-hover:scale-110 ${
                                    isPlaying ? 'bg-emerald-500' : 'bg-[#E11D48]/95'
                                  }`}
                                >
                                  <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                                </span>
                              </div>
                            </div>

                            <div className="p-3 space-y-1">
                              <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] line-clamp-2">
                                {item.title}
                              </h3>
                              <p className="text-[11px] font-semibold text-[#9F1239] truncate">
                                {item.channelName}
                              </p>
                            </div>
                          </div>

                          <div className="px-3 py-2 bg-[#FFF8F9] border-t border-[#FFE4E8] space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPlayVideo(vidItem);
                                }}
                                className={`h-7 px-3 rounded-lg text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                                  isPlaying
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#E11D48] text-white'
                                }`}
                              >
                                <Play className="w-3 h-3 fill-white" />
                                <span>{isPlaying ? 'Playing' : 'Play Free'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleShareItem(item.title, item.watchUrl);
                                }}
                                className="h-7 px-2.5 rounded-lg bg-white border border-[#FDA4AF]/50 text-[#881337] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>Share</span>
                              </button>
                            </div>
                            {onAddFreeMusic && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onAddFreeMusic(vidItem);
                                }}
                                className="w-full h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Music className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {vidItem.customMusicTitle
                                    ? `🎵 ${vidItem.customMusicTitle}`
                                    : 'Add Free Music (Pixabay)'}
                                </span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 4. POET / SHAYARI (Hindi Shayari / Poem Quote Cards + YouTube Poetry Videos!) */}
            {activeSection === 'shayari' && (
              <div className="space-y-4">
                {/* Readable Hindi Shayari & Poem Cards */}
                {filteredQuotes.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredQuotes.map((q) => {
                      const fullText = q.lines.join(' ');
                      const isSpeaking = speakingShayariId === q.id;
                      return (
                        <div
                          key={q.id}
                          className="rounded-2xl bg-gradient-to-br from-[#3B0A1A] via-[#5C1226] to-[#260711] text-white p-4 border border-amber-300/25 shadow-md space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[10px] font-extrabold">
                              <Sparkles className="w-3 h-3" />
                              <span>{q.tag}</span>
                            </span>
                            <span className="text-[10px] font-semibold text-rose-200/80">
                              — {q.poet}
                            </span>
                          </div>

                          <div className="space-y-1 text-sm sm:text-[15px] font-bold leading-relaxed text-amber-50">
                            {q.lines.map((line, i) => (
                              <p key={i}>{line}</p>
                            ))}
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSpeakShayari(q.id, fullText)}
                              className={`h-7 px-3 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer ${
                                isSpeaking
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-white/15 hover:bg-white/25 text-white'
                              }`}
                            >
                              {isSpeaking ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5" />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>Sunien</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyShayari(fullText)}
                              className="h-7 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* YouTube Shayari & Poem Videos */}
                <div className="space-y-2">
                  <h3 className="font-display text-xs sm:text-sm font-black text-[#4C0519] flex items-center gap-1.5">
                    <Feather className="w-4 h-4 text-[#D97706]" />
                    <span>Pixabay Free Hindi Shayari & Kavita Videos</span>
                  </h3>

                  {loading && items.length === 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[0, 1, 2].map((n) => (
                        <div
                          key={n}
                          className="aspect-video rounded-2xl bg-[#FFE4E8] animate-pulse"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {items.map((item) => {
                        const vidItem = applyMusicOverride(youtubeSectionItemToVideoItem(item));
                        const isPlaying = activeVideoId === vidItem.id;
                        return (
                          <article
                            key={item.id}
                            onClick={() => onPlayVideo(vidItem)}
                            className={`rounded-2xl overflow-hidden bg-white border shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between ${
                              isPlaying
                                ? 'border-amber-500 ring-2 ring-amber-400/40'
                                : 'border-[#FDA4AF]/60'
                            }`}
                          >
                            <div>
                              <div className="relative aspect-video bg-black overflow-hidden">
                                <img
                                  src={item.thumbnail}
                                  alt={item.title}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-black">
                                  {item.subTag}
                                </span>
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span
                                    className={`w-12 h-12 rounded-full flex items-center justify-center shadow-xl border-2 border-white/90 transition-transform group-hover:scale-110 ${
                                      isPlaying ? 'bg-emerald-500' : 'bg-amber-600/95'
                                    }`}
                                  >
                                    <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                                  </span>
                                </div>
                              </div>
                              <div className="p-3 space-y-1">
                                <h4 className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] line-clamp-2">
                                  {item.title}
                                </h4>
                                <p className="text-[11px] font-semibold text-[#9F1239] truncate">
                                  {item.channelName}
                                </p>
                              </div>
                            </div>

                            <div className="px-3 py-2 bg-[#FFF8F9] border-t border-[#FFE4E8] space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onPlayVideo(vidItem);
                                  }}
                                  className={`h-7 px-3 rounded-lg text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                                    isPlaying
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-amber-600 hover:bg-amber-700 text-white'
                                  }`}
                                >
                                  <Play className="w-3 h-3 fill-white" />
                                  <span>{isPlaying ? 'Playing' : 'Sunien Video'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleShareItem(item.title, item.watchUrl);
                                  }}
                                  className="h-7 px-2.5 rounded-lg bg-white border border-[#FDA4AF]/50 text-[#881337] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Share2 className="w-3 h-3" />
                                  <span>Share</span>
                                </button>
                              </div>
                              {onAddFreeMusic && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAddFreeMusic(vidItem);
                                  }}
                                  className="w-full h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Music className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">
                                    {vidItem.customMusicTitle
                                      ? `🎵 ${vidItem.customMusicTitle}`
                                      : 'Add Free Music (Pixabay)'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
