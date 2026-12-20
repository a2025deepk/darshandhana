import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Heart,
  Loader2,
  MessageCircle,
  Music,
  Play,
  Plus,
  Share2,
  ShieldCheck,
  ThumbsDown,
  UserPlus,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatCompactCount } from '../data/initialData';
import { FreeSoundTrack } from '../services/royaltyFreeAudio';
import { LocalAd, VideoItem } from '../types';
import {
  hasCopyrightRisk,
  hasYouTubeWatermark,
  isAllowedStockOrUserVideo,
} from '../utils/copyrightGuard';
import { FreeSoundLibraryModal } from './FreeSoundLibraryModal';
import { VideoPlayerSurface } from './VideoPlayerSurface';

interface ShortsFeedProps {
  shorts: VideoItem[];
  ads: LocalAd[];
  city: string;
  uiVisible: boolean;
  likedIds: Set<string>;
  dislikedIds?: Set<string>;
  subscribedHandles: Set<string>;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  onAddFreeMusic?: (video: VideoItem) => void;
  onUseFreeSound?: (track: FreeSoundTrack) => void;
  onToggleLike: (videoId: string) => void;
  onToggleDislike?: (videoId: string) => void;
  onToggleSubscribe: (handle: string) => void;
  onOpenComments: (video: VideoItem) => void;
  onOpenChannel: (handle: string) => void;
  onShare: (video: VideoItem) => void;
  onAdAction: (ad: LocalAd) => void;
  onCoinEarned: (videoId: string, amount: number) => void;
}

export function ShortsFeed({
  shorts: rawShorts,
  ads,
  city,
  uiVisible,
  likedIds,
  dislikedIds,
  subscribedHandles,
  isLoadingMore = false,
  onLoadMore,
  onAddFreeMusic,
  onUseFreeSound,
  onToggleLike,
  onToggleDislike,
  onToggleSubscribe,
  onOpenComments,
  onOpenChannel,
  onShare,
  onAdAction,
  onCoinEarned,
}: ShortsFeedProps) {
  // Defensive Shorts scrub: allow ONLY Pixabay, Pexels, or user uploads — zero T-Series / Bollywood / YouTube
  const shorts = useMemo(
    () =>
      rawShorts.filter(
        (s) =>
          !hasYouTubeWatermark(s) &&
          isAllowedStockOrUserVideo(s) &&
          !hasCopyrightRisk([
            s.title,
            s.channelName,
            s.caption,
            s.handle,
            s.category,
            s.hashtags.join(' '),
            s.videoUrl,
          ])
      ),
    [rawShorts]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [soundModalOpen, setSoundModalOpen] = useState(false);
  const cardRefs = useRef<Map<number, HTMLElement>>(new Map());
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const lastLoadTriggerCountRef = useRef<number>(-1);
  const touchStartYRef = useRef<number | null>(null);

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

  // Track whichever vertical Short card is centered in the viewport as the user scrolls or swipes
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
      <div className="rounded-2xl bg-[#160B18] border border-white/15 p-8 text-center text-white">
        <h2 className="font-display text-lg font-bold">No Shorts yet</h2>
        <p className="text-sm text-rose-200/80 mt-1">
          Create a 15s 9:16 Short from the Create (+) tab with Copyright-Free Sounds.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto w-full max-w-[440px] lg:max-w-[920px] grid grid-cols-1 lg:grid-cols-[430px_1fr] gap-5 items-start">
        {/* Continuous Swipe Up/Down Vertical Shorts Feed (Dark Theme + Right-Side Action Rail) */}
        <div className="flex flex-col gap-5 w-full pb-10">
          {/* Quick Top Action Strip: Copyright-Free Add Sound Button */}
          <div
            aria-hidden={!uiVisible}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#160B18]/95 border border-white/15 text-white shadow-md transition-all duration-200 ${
              uiVisible ? 'opacity-100' : 'opacity-0 pointer-events-none h-0 overflow-hidden py-0'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-extrabold truncate">
                Shorts · Pixabay Free · No Copyright
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSoundModalOpen(true)}
              className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer shadow"
            >
              <Music className="w-3.5 h-3.5" />
              <span>Free Music</span>
            </button>
          </div>

          {shorts.map((short, idx) => {
            const isActive = idx === safeIndex;
            const isLiked = likedIds.has(short.id);
            const isDisliked = Boolean(dislikedIds?.has(short.id));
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
                  onTouchStart={(e) => {
                    touchStartYRef.current = e.touches[0]?.clientY ?? null;
                  }}
                  onTouchEnd={(e) => {
                    const startY = touchStartYRef.current;
                    touchStartYRef.current = null;
                    if (startY === null) return;
                    const delta = startY - (e.changedTouches[0]?.clientY ?? startY);
                    if (delta > 80 && idx < shorts.length - 1) scrollToIndex(idx + 1);
                    else if (delta < -80 && idx > 0) scrollToIndex(idx - 1);
                  }}
                  className={`relative w-full rounded-3xl overflow-hidden bg-[#0A050C] shadow-[0_16px_38px_rgba(0,0,0,0.45)] border transition-all ${
                    isActive
                      ? 'border-[#E11D48] ring-2 ring-[#E11D48]/40'
                      : 'border-white/15 opacity-95'
                  }`}
                >
                  {/* Tall 9:16 Vertical Stage — Active short plays with Sound ON, below shorts show ready poster */}
                  <div className="relative w-full h-[70dvh] min-h-[490px] max-h-[710px] bg-black overflow-hidden">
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

                    {/* Top Short Badge + Quick Up/Down Swipe Buttons */}
                    <div
                      aria-hidden={!uiVisible}
                      className={`absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none transition-all duration-200 ${
                        uiVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-white bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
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
                            aria-label="Swipe up to previous short"
                            className={`w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center cursor-pointer border border-white/15 ${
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
                            aria-label="Swipe down to next short"
                            className={`w-8 h-8 rounded-full bg-[#E11D48]/90 hover:bg-[#BE123C] text-white backdrop-blur-md flex items-center justify-center cursor-pointer ${
                              uiVisible ? 'pointer-events-auto' : 'pointer-events-none'
                            }`}
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* RIGHT-SIDE ACTION RAIL: Subscribe, Like, Comment, Share, Add Sound */}
                    <div
                      aria-hidden={!uiVisible}
                      className={`absolute right-2.5 bottom-14 flex flex-col items-center gap-2.5 transition-all duration-200 ${
                        uiVisible
                          ? 'opacity-100 translate-x-0 pointer-events-auto'
                          : 'opacity-0 translate-x-8 pointer-events-none'
                      }`}
                    >
                      {/* Subscribe Button on Right Side */}
                      <button
                        type="button"
                        onClick={() => onToggleSubscribe(short.handle)}
                        aria-label={isSubscribed ? 'Subscribed' : 'Subscribe'}
                        className="flex flex-col items-center gap-0.5 min-w-[46px] justify-center text-white cursor-pointer"
                      >
                        <span className="relative">
                          <span
                            className="w-11 h-11 rounded-full border-2 border-white flex items-center justify-center font-display text-xs font-extrabold text-white shadow-lg"
                            style={{ backgroundColor: short.avatarBg }}
                          >
                            {short.avatarInitials}
                          </span>
                          <span
                            className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center border border-white shadow ${
                              isSubscribed ? 'bg-emerald-500' : 'bg-[#E11D48]'
                            }`}
                          >
                            {isSubscribed ? (
                              <Check className="w-3 h-3 text-white stroke-[3]" />
                            ) : (
                              <Plus className="w-3 h-3 text-white stroke-[3]" />
                            )}
                          </span>
                        </span>
                        <span className="text-[10px] font-extrabold drop-shadow mt-1 flex items-center gap-0.5">
                          <UserPlus className="w-2.5 h-2.5" />
                          <span>{isSubscribed ? 'Subbed' : 'Subscribe'}</span>
                        </span>
                      </button>

                      {/* Like Button */}
                      <button
                        type="button"
                        onClick={() => onToggleLike(short.id)}
                        aria-label={isLiked ? 'Unlike short' : 'Like short'}
                        className="flex flex-col items-center gap-0.5 min-w-[44px] justify-center text-white cursor-pointer"
                      >
                        <span className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center">
                          <Heart
                            className={`w-5 h-5 ${
                              isLiked ? 'fill-[#FB7185] text-[#FB7185]' : 'text-white'
                            }`}
                          />
                        </span>
                        <span className="font-mono-num text-[11px] font-bold drop-shadow">
                          {formatCompactCount(Math.max(0, short.likes))}
                        </span>
                      </button>

                      {/* Dislike Button */}
                      {onToggleDislike && (
                        <button
                          type="button"
                          onClick={() => onToggleDislike(short.id)}
                          aria-label={isDisliked ? 'Remove dislike' : 'Dislike short'}
                          className="flex flex-col items-center gap-0.5 min-w-[44px] justify-center text-white cursor-pointer"
                        >
                          <span
                            className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center ${
                              isDisliked
                                ? 'bg-rose-600/90 border-rose-300'
                                : 'bg-black/55 border-white/15'
                            }`}
                          >
                            <ThumbsDown
                              className={`w-4.5 h-4.5 ${isDisliked ? 'fill-white text-white' : 'text-white'}`}
                            />
                          </span>
                          <span className="font-mono-num text-[11px] font-bold drop-shadow">
                            {formatCompactCount(Math.max(0, short.dislikes || 0))}
                          </span>
                        </button>
                      )}

                      {/* Comment Button */}
                      <button
                        type="button"
                        onClick={() => onOpenComments(short)}
                        aria-label="Open short comments"
                        className="flex flex-col items-center gap-0.5 min-w-[44px] justify-center text-white cursor-pointer"
                      >
                        <span className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center">
                          <MessageCircle className="w-5 h-5 text-white" />
                        </span>
                        <span className="font-mono-num text-[11px] font-bold drop-shadow">
                          {short.comments.length}
                        </span>
                      </button>

                      {/* Share Button */}
                      <button
                        type="button"
                        onClick={() => onShare(short)}
                        aria-label="Share short"
                        className="flex flex-col items-center gap-0.5 min-w-[44px] justify-center text-white cursor-pointer"
                      >
                        <span className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center">
                          <Share2 className="w-5 h-5 text-white" />
                        </span>
                        <span className="text-[10px] font-bold drop-shadow">Share</span>
                      </button>

                      {/* Add Copyright-Free Sound Button */}
                      <button
                        type="button"
                        onClick={() => (onAddFreeMusic ? onAddFreeMusic(short) : setSoundModalOpen(true))}
                        aria-label="Add copyright-free Pixabay music"
                        className="flex flex-col items-center gap-0.5 min-w-[44px] justify-center text-white cursor-pointer"
                      >
                        <span className="w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-500 border-2 border-white/85 flex items-center justify-center shadow-lg">
                          <Music className="w-4 h-4 text-white" />
                        </span>
                        <span className="text-[9px] font-extrabold drop-shadow">Music</span>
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
                          className="font-display text-xs sm:text-sm font-extrabold text-white drop-shadow truncate cursor-pointer"
                        >
                          {short.handle}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleSubscribe(short.handle)}
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                            isSubscribed
                              ? 'bg-emerald-600/90 text-white'
                              : 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
                          }`}
                        >
                          {isSubscribed ? 'Subscribed' : 'Subscribe'}
                        </button>
                      </div>
                      <p className="text-xs text-rose-50/95 line-clamp-2 drop-shadow leading-snug">
                        {short.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => (onAddFreeMusic ? onAddFreeMusic(short) : setSoundModalOpen(true))}
                        className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/75 backdrop-blur-md border border-emerald-400/35 text-[10px] font-bold text-emerald-200 hover:bg-emerald-900/80 cursor-pointer"
                      >
                        <Music className="w-3 h-3 text-emerald-400" />
                        <span className="truncate max-w-[205px]">
                          {short.customMusicTitle
                            ? `🎵 ${short.customMusicTitle}`
                            : 'Pixabay Free Music · No Movie Songs'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Green "Add Free Music" + Next Short Bar Directly Below EVERY Short Video */}
                  <div className="px-3 py-2 bg-[#0B1612] border-t border-emerald-500/25 flex items-center justify-between gap-2 text-white">
                    <button
                      type="button"
                      onClick={() => (onAddFreeMusic ? onAddFreeMusic(short) : setSoundModalOpen(true))}
                      className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer shadow min-w-0"
                    >
                      <Music className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {short.customMusicTitle ? `🎵 ${short.customMusicTitle}` : 'Add Free Music'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToIndex(idx + 1)}
                      className="h-8 px-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>

              </Fragment>
            );
          })}

          {/* Infinite Auto-Load Sentinel */}
          <div ref={sentinelRef} className="py-4 flex flex-col items-center justify-center gap-2">
            {isLoadingMore ? (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#160B18] border border-white/15 text-xs font-extrabold text-rose-100 shadow-sm">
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

        {/* Desktop Companion Shorts Queue (Dark Theme, Sticky on Right) */}
        <aside
          aria-hidden={!uiVisible}
          className={`hidden lg:flex lg:sticky lg:top-20 flex-col gap-3 rounded-3xl bg-[#140A15]/95 border border-white/15 p-4 text-white shadow-xl max-h-[80vh] overflow-y-auto transition-all duration-200 ${
            uiVisible
              ? 'opacity-100 translate-x-0 pointer-events-auto'
              : 'opacity-0 translate-x-4 pointer-events-none'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-white">
              Up Next Shorts ({shorts.length})
            </h2>
            <span className="text-xs font-semibold text-rose-300">Swipe or ↑ / ↓</span>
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
                      ? 'bg-[#2B0F22] border-[#E11D48] shadow-sm'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-12 h-20 rounded-xl object-cover shrink-0 bg-black"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-xs font-extrabold text-white line-clamp-2">
                      {item.title}
                    </div>
                    <div className="text-[11px] font-semibold text-rose-200/80 mt-1">
                      {item.handle}
                    </div>
                    <div className="font-mono-num text-[11px] text-rose-300/80 mt-0.5">
                      Short #{idx + 1} · {item.durationLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      <FreeSoundLibraryModal
        open={soundModalOpen}
        onClose={() => setSoundModalOpen(false)}
        onSelectSound={(track) => {
          onUseFreeSound?.(track);
        }}
      />
    </>
  );
}
