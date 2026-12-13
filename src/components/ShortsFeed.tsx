import {
  ChevronDown,
  ChevronUp,
  Flame,
  Heart,
  Loader2,
  MessageCircle,
  Play,
  Share2,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { formatCompactCount } from '../data/initialData';
import { LocalAd, VideoItem } from '../types';
import { LocalAdBanner } from './LocalAdBanner';
import { VideoPlayerSurface } from './VideoPlayerSurface';

interface ShortsFeedProps {
  shorts: VideoItem[];
  ads: LocalAd[];
  city: string;
  uiVisible: boolean;
  likedIds: Set<string>;
  subscribedHandles: Set<string>;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  onToggleLike: (videoId: string) => void;
  onToggleSubscribe: (handle: string) => void;
  onOpenComments: (video: VideoItem) => void;
  onOpenChannel: (handle: string) => void;
  onShare: (video: VideoItem) => void;
  onAdAction: (ad: LocalAd) => void;
  onCoinEarned: (videoId: string, amount: number) => void;
}

export function ShortsFeed({
  shorts,
  ads,
  city,
  uiVisible,
  likedIds,
  subscribedHandles,
  isLoadingMore = false,
  onLoadMore,
  onToggleLike,
  onToggleSubscribe,
  onOpenComments,
  onOpenChannel,
  onShare,
  onAdAction,
  onCoinEarned,
}: ShortsFeedProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const cardRefs = useRef<Map<number, HTMLElement>>(new Map());
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const lastLoadTriggerCountRef = useRef<number>(-1);

  const safeIndex = shorts.length > 0 ? Math.min(activeIndex, shorts.length - 1) : 0;

  const scrollToIndex = useCallback(
    (idx: number) => {
      if (shorts.length === 0) return;
      const clamped = Math.max(0, Math.min(idx, shorts.length - 1));
      setActiveIndex(clamped);
      const el = cardRefs.current.get(clamped);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    [shorts.length]
  );

  // Track whichever vertical Short card is centered in the viewport as the user scrolls!
  useEffect(() => {
    if (shorts.length === 0 || typeof IntersectionObserver === 'undefined') return;
    const ratios = new Map<number, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const rawIdx = (entry.target as HTMLElement).dataset.shortIndex;
          const idx = rawIdx ? Number(rawIdx) : -1;
          if (idx >= 0) {
            ratios.set(idx, entry.isIntersecting ? entry.intersectionRatio : 0);
          }
        }
        let bestIdx = -1;
        let bestRatio = 0.42;
        ratios.forEach((ratio, idx) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestIdx = idx;
          }
        });
        if (bestIdx >= 0) {
          setActiveIndex((prev) => (prev === bestIdx ? prev : bestIdx));
        }
      },
      { threshold: [0.25, 0.45, 0.65, 0.85] }
    );

    cardRefs.current.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [shorts.length]);

  // Infinite scroll trigger 1: automatically load more Shorts when nearing the bottom
  useEffect(() => {
    if (!onLoadMore || isLoadingMore || shorts.length === 0) return;
    if (safeIndex >= shorts.length - 4 && lastLoadTriggerCountRef.current !== shorts.length) {
      lastLoadTriggerCountRef.current = shorts.length;
      onLoadMore();
    }
  }, [safeIndex, shorts.length, isLoadingMore, onLoadMore]);

  // Infinite scroll trigger 2: bottom sentinel IntersectionObserver
  useEffect(() => {
    if (!onLoadMore || typeof IntersectionObserver === 'undefined') return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !isLoadingMore) {
          onLoadMore();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [onLoadMore, isLoadingMore, shorts.length]);

  // Keyboard ↑ / ↓ navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToIndex(safeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToIndex(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [safeIndex, scrollToIndex]);

  if (shorts.length === 0) {
    return (
      <div className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-8 text-center">
        <h2 className="font-display text-lg font-bold text-[#4C0519]">No Shorts yet</h2>
        <p className="text-sm text-[#881337] mt-1">
          Create a 9:16 Short from the Create (+) tab or refresh to load viral Short Videos.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[440px] lg:max-w-[920px] grid grid-cols-1 lg:grid-cols-[430px_1fr] gap-5 items-start">
      {/* Continuous Vertical Infinite-Scroll Shorts Column (Ek ke niche ek — scroll karte jaye video aate jaye!) */}
      <div className="flex flex-col gap-5 w-full pb-10">
        {shorts.map((short, idx) => {
          const isActive = idx === safeIndex;
          const isLiked = likedIds.has(short.id);
          const isSubscribed = subscribedHandles.has(short.handle);
          const showAdAfter = ads.length > 0 && (idx + 1) % 4 === 0;
          const slotAd = showAdAfter ? ads[Math.floor(idx / 4) % ads.length] : null;

          return (
            <Fragment key={short.id}>
              <article
                data-short-index={idx}
                ref={(el) => {
                  if (el) cardRefs.current.set(idx, el);
                  else cardRefs.current.delete(idx);
                }}
                className={`relative w-full rounded-3xl overflow-hidden bg-black shadow-[0_14px_34px_rgba(136,19,55,0.26)] border transition-all ${
                  isActive
                    ? 'border-[#E11D48] ring-2 ring-[#FB7185]/45'
                    : 'border-[#FDA4AF]/60 opacity-95'
                }`}
              >
                {/* Tall 9:16 Vertical Stage — Active short plays with Sound ON, below shorts show ready poster */}
                <div className="relative w-full h-[68dvh] min-h-[470px] max-h-[690px] bg-black overflow-hidden">
                  {isActive ? (
                    <VideoPlayerSurface
                      key={short.id}
                      video={short}
                      uiVisible={uiVisible}
                      autoPlay
                      compactControls
                      allowDragResize={false}
                      aspectClass="h-full"
                      onCoinEarned={onCoinEarned}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => scrollToIndex(idx)}
                      className="relative w-full h-full block bg-black text-left cursor-pointer group"
                    >
                      <img
                        src={short.thumbnail}
                        alt={short.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-85 group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/30" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="w-16 h-16 rounded-full bg-[#E11D48]/95 border-2 border-white shadow-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                          <Play className="w-7 h-7 text-white fill-white ml-1" />
                        </span>
                      </div>
                    </button>
                  )}

                  {/* Top Short Badge + Quick Prev/Next */}
                  <div
                    aria-hidden={!uiVisible}
                    className={`absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none transition-all duration-200 ${
                      uiVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-white bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                      <Flame className="w-3.5 h-3.5 text-[#FB7185]" />
                      <span>
                        Short #{idx + 1} · {short.durationLabel}
                      </span>
                    </span>

                    <div className="flex items-center gap-1.5">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => scrollToIndex(idx - 1)}
                          aria-label="Previous short"
                          className={`w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center cursor-pointer ${
                            uiVisible ? 'pointer-events-auto' : 'pointer-events-none'
                          }`}
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                      )}
                      {idx < shorts.length - 1 && (
                        <button
                          type="button"
                          onClick={() => scrollToIndex(idx + 1)}
                          aria-label="Next short"
                          className={`w-8 h-8 rounded-full bg-[#E11D48]/90 hover:bg-[#BE123C] text-white backdrop-blur-sm flex items-center justify-center cursor-pointer ${
                            uiVisible ? 'pointer-events-auto' : 'pointer-events-none'
                          }`}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right-Side Shorts Actions (Like / Comment / Share) */}
                  <div
                    aria-hidden={!uiVisible}
                    className={`absolute right-2.5 bottom-16 flex flex-col items-center gap-3 transition-all duration-200 ${
                      uiVisible
                        ? 'opacity-100 translate-x-0 pointer-events-auto'
                        : 'opacity-0 translate-x-8 pointer-events-none'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleLike(short.id)}
                      aria-label={isLiked ? 'Unlike short' : 'Like short'}
                      className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[44px] justify-center text-white cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                        <Heart
                          className={`w-5 h-5 ${
                            isLiked ? 'fill-[#FB7185] text-[#FB7185]' : 'text-white'
                          }`}
                        />
                      </span>
                      <span className="font-mono-num text-[11px] font-bold drop-shadow">
                        {formatCompactCount(short.likes + (isLiked ? 1 : 0))}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenComments(short)}
                      aria-label="Open short comments"
                      className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[44px] justify-center text-white cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                        <MessageCircle className="w-5 h-5 text-white" />
                      </span>
                      <span className="font-mono-num text-[11px] font-bold drop-shadow">
                        {short.comments.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onShare(short)}
                      aria-label="Share short"
                      className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[44px] justify-center text-white cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                        <Share2 className="w-5 h-5 text-white" />
                      </span>
                      <span className="text-[10px] font-bold drop-shadow">Share</span>
                    </button>
                  </div>

                  {/* Bottom-Left Creator & Caption Overlay */}
                  <div
                    aria-hidden={!uiVisible}
                    className={`absolute left-3 right-16 bottom-3 transition-all duration-200 ${
                      uiVisible
                        ? 'opacity-100 translate-y-0 pointer-events-auto'
                        : 'opacity-0 translate-y-5 pointer-events-none'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <button
                        type="button"
                        onClick={() => onOpenChannel(short.handle)}
                        className="w-8 h-8 rounded-full border-2 border-[#FECDD3] flex items-center justify-center font-display text-[11px] font-extrabold text-white shrink-0 cursor-pointer"
                        style={{ backgroundColor: short.avatarBg }}
                      >
                        {short.avatarInitials}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenChannel(short.handle)}
                        className="font-display text-xs sm:text-sm font-extrabold text-white drop-shadow truncate cursor-pointer"
                      >
                        {short.handle}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSubscribe(short.handle)}
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                          isSubscribed
                            ? 'bg-white/25 text-white backdrop-blur-sm'
                            : 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
                        }`}
                      >
                        {isSubscribed ? 'Subscribed' : 'Subscribe'}
                      </button>
                    </div>
                    <p className="text-xs text-rose-50/95 line-clamp-2 drop-shadow leading-snug">
                      {short.title}
                    </p>
                  </div>
                </div>

                {/* Native Touch-Scroll Grip Strip Below Each Short (Always easy to scroll even on YouTube embeds!) */}
                <div className="px-3 py-2 bg-[#16070D] border-t border-white/10 flex items-center justify-between gap-2 text-white">
                  <span className="text-[11px] font-bold text-rose-200 truncate">
                    {short.channelName} · Scroll niche agle Short ke liye
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToIndex(idx + 1)}
                    className="px-2.5 py-1 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <span>Next Short</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {slotAd && (
                <LocalAdBanner
                  ad={slotAd}
                  city={city}
                  variant="slim"
                  positionLabel="Sponsored"
                  uiVisible={uiVisible}
                  onAction={onAdAction}
                />
              )}
            </Fragment>
          );
        })}

        {/* Infinite Auto-Load Sentinel */}
        <div ref={sentinelRef} className="py-4 flex flex-col items-center justify-center gap-2">
          {isLoadingMore ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-extrabold text-[#9F1239] shadow-sm">
              <Loader2 className="w-4 h-4 animate-spin text-[#E11D48]" />
              <span>Naye Short Videos load ho rahe hain...</span>
            </div>
          ) : onLoadMore ? (
            <button
              type="button"
              onClick={onLoadMore}
              className="px-4 py-2 rounded-2xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold shadow-sm cursor-pointer"
            >
              Aur Short Videos Load Karein ↓
            </button>
          ) : null}
        </div>
      </div>

      {/* Desktop Companion Shorts Queue (Sticky on right) */}
      <aside
        aria-hidden={!uiVisible}
        className={`hidden lg:flex lg:sticky lg:top-20 flex-col gap-3 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 shadow-sm max-h-[80vh] overflow-y-auto transition-all duration-200 ${
          uiVisible
            ? 'opacity-100 translate-x-0 pointer-events-auto'
            : 'opacity-0 translate-x-4 pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-extrabold text-[#4C0519]">
            Continuous Shorts ({shorts.length})
          </h2>
          <span className="text-xs font-semibold text-[#881337]">Scroll ya ↑ / ↓</span>
        </div>

        <div className="space-y-2.5">
          {shorts.map((item, idx) => {
            const selected = idx === safeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToIndex(idx)}
                className={`w-full flex items-center gap-3 p-2 rounded-2xl border text-left transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#FFE4E8] border-[#E11D48] shadow-sm'
                    : 'bg-white/90 border-[#FECDD3] hover:bg-[#FFF5F7]'
                }`}
              >
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-12 h-20 rounded-xl object-cover shrink-0 bg-[#1F070E]"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-xs font-extrabold text-[#4C0519] line-clamp-2">
                    {item.title}
                  </div>
                  <div className="text-[11px] font-semibold text-[#881337] mt-1">
                    {item.handle}
                  </div>
                  <div className="font-mono-num text-[11px] text-[#9F1239] mt-0.5">
                    Short #{idx + 1} · {item.durationLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
