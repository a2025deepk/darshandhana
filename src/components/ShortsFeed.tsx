import {
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
  onToggleLike,
  onToggleSubscribe,
  onOpenComments,
  onOpenChannel,
  onShare,
  onAdAction,
  onCoinEarned,
}: ShortsFeedProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartYRef = useRef<number | null>(null);

  const safeIndex = shorts.length > 0 ? activeIndex % shorts.length : 0;
  const activeShort = shorts[safeIndex];

  const goPrev = () => {
    if (shorts.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + shorts.length) % shorts.length);
  };

  const goNext = () => {
    if (shorts.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % shorts.length);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!activeShort) {
    return (
      <div className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-8 text-center">
        <h2 className="font-display text-lg font-bold text-[#4C0519]">No Shorts yet</h2>
        <p className="text-sm text-[#881337] mt-1">
          Create a 9:16 Short from the Create (+) tab to publish your first vertical video.
        </p>
      </div>
    );
  }

  const topAd = ads[safeIndex % ads.length];
  const bottomAd = ads[(safeIndex + 1) % ads.length];
  const isLiked = likedIds.has(activeShort.id);
  const isSubscribed = subscribedHandles.has(activeShort.handle);

  return (
    <div
      className="mx-auto w-full max-w-[440px] lg:max-w-[900px] grid grid-cols-1 lg:grid-cols-[430px_1fr] gap-5 items-start"
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        const startY = touchStartYRef.current;
        touchStartYRef.current = null;
        if (startY === null) return;
        const endY = e.changedTouches[0]?.clientY ?? startY;
        const delta = startY - endY;
        if (delta > 55) goNext();
        else if (delta < -55) goPrev();
      }}
    >
      {/* Left/Center Tall 9:16 Shorts Stage: Top Ad + Tall 9:16 Video + Bottom Ad */}
      <div className="flex flex-col gap-2.5 w-full">
        {/* TOP AD BANNER ("ek uper") */}
        {topAd && (
          <LocalAdBanner
            ad={topAd}
            city={city}
            variant="slim"
            positionLabel="Top Ad"
            uiVisible={uiVisible}
            onAction={onAdAction}
          />
        )}

        {/* STRICT 9:16 TALL VERTICAL SHORT VIDEO — Fills full card height edge-to-edge */}
        <div className="relative w-full h-[62dvh] min-h-[430px] max-h-[680px] sm:aspect-[9/16] sm:h-auto sm:max-h-[72dvh] rounded-3xl overflow-hidden bg-black shadow-[0_16px_38px_rgba(136,19,55,0.28)] border border-[#FDA4AF]/70">
          <VideoPlayerSurface
            key={activeShort.id}
            video={activeShort}
            uiVisible={uiVisible}
            autoPlay
            compactControls
            allowDragResize={false}
            aspectClass="h-full"
            onCoinEarned={onCoinEarned}
          />

          {/* Top Short Index Indicator & Prev/Next (hides on 1-tap!) */}
          <div
            aria-hidden={!uiVisible}
            className={`absolute top-12 left-3 right-3 flex items-center justify-between pointer-events-none transition-all duration-200 ${
              uiVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
            }`}
          >
            <span className="font-mono-num text-[11px] font-bold text-white bg-black/50 backdrop-blur-sm px-2.5 py-1 rounded-lg">
              9:16 Short {safeIndex + 1}/{shorts.length} · {activeShort.durationLabel}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous short"
                className={`w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-sm flex items-center justify-center cursor-pointer ${
                  uiVisible ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next short"
                className={`w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-sm flex items-center justify-center cursor-pointer ${
                  uiVisible ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Right-side YouTube Shorts Action Buttons (hide completely on 1-tap!) */}
          <div
            aria-hidden={!uiVisible}
            className={`absolute right-3 bottom-16 flex flex-col items-center gap-3 transition-all duration-200 ${
              uiVisible
                ? 'opacity-100 translate-x-0 pointer-events-auto'
                : 'opacity-0 translate-x-8 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={() => onToggleLike(activeShort.id)}
              aria-label={isLiked ? 'Unlike short' : 'Like short'}
              className="flex flex-col items-center gap-0.5 min-w-[46px] min-h-[46px] justify-center text-white cursor-pointer"
            >
              <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center">
                <Heart
                  className={`w-6 h-6 ${
                    isLiked ? 'fill-[#FB7185] text-[#FB7185]' : 'text-white'
                  }`}
                />
              </span>
              <span className="font-mono-num text-[11px] font-bold drop-shadow">
                {formatCompactCount(activeShort.likes + (isLiked ? 1 : 0))}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenComments(activeShort)}
              aria-label="Open short comments"
              className="flex flex-col items-center gap-0.5 min-w-[46px] min-h-[46px] justify-center text-white cursor-pointer"
            >
              <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center">
                <MessageCircle className="w-6 h-6 text-white" />
              </span>
              <span className="font-mono-num text-[11px] font-bold drop-shadow">
                {activeShort.comments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onShare(activeShort)}
              aria-label="Share short"
              className="flex flex-col items-center gap-0.5 min-w-[46px] min-h-[46px] justify-center text-white cursor-pointer"
            >
              <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center">
                <Share2 className="w-5 h-5 text-white" />
              </span>
              <span className="text-[11px] font-bold drop-shadow">Share</span>
            </button>
          </div>

          {/* Bottom-Left Creator & Subscribe Overlay (hides on 1-tap!) */}
          <div
            aria-hidden={!uiVisible}
            className={`absolute left-3.5 right-16 bottom-14 transition-all duration-200 ${
              uiVisible
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-5 pointer-events-none'
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <button
                type="button"
                onClick={() => onOpenChannel(activeShort.handle)}
                className="w-9 h-9 rounded-full border-2 border-[#FECDD3] flex items-center justify-center font-display text-xs font-extrabold text-white shrink-0 cursor-pointer"
                style={{ backgroundColor: activeShort.avatarBg }}
              >
                {activeShort.avatarInitials}
              </button>
              <button
                type="button"
                onClick={() => onOpenChannel(activeShort.handle)}
                className="font-display text-sm font-extrabold text-white drop-shadow truncate cursor-pointer"
              >
                {activeShort.handle}
              </button>
              <button
                type="button"
                onClick={() => onToggleSubscribe(activeShort.handle)}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  isSubscribed
                    ? 'bg-white/25 text-white backdrop-blur-sm'
                    : 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
                }`}
              >
                {isSubscribed ? 'Subscribed' : 'Subscribe'}
              </button>
            </div>
            <div className="font-mono-num text-[11px] font-semibold text-rose-100/95 drop-shadow mb-1">
              {formatCompactCount(activeShort.views)} views · {formatCompactCount(activeShort.likes + (isLiked ? 1 : 0))} likes · {formatCompactCount(activeShort.subscribers + (isSubscribed ? 1 : 0))} subs
            </div>
            <p className="text-xs sm:text-sm text-rose-50/95 line-clamp-2 drop-shadow">
              {activeShort.caption}
            </p>
          </div>
        </div>

        {/* BOTTOM AD BANNER ("niche ek ad rahega") */}
        {bottomAd && (
          <LocalAdBanner
            ad={bottomAd}
            city={city}
            variant="slim"
            positionLabel="Bottom Ad"
            uiVisible={uiVisible}
            onAction={onAdAction}
          />
        )}
      </div>

      {/* Desktop Companion Shorts Queue */}
      <aside
        aria-hidden={!uiVisible}
        className={`hidden lg:flex flex-col gap-3 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 shadow-sm transition-all duration-200 ${
          uiVisible
            ? 'opacity-100 translate-x-0 pointer-events-auto'
            : 'opacity-0 translate-x-4 pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-extrabold text-[#4C0519]">
            Up Next in 9:16 Shorts
          </h2>
          <span className="text-xs font-semibold text-[#881337]">Swipe or ↑ / ↓</span>
        </div>

        <div className="space-y-2.5">
          {shorts.map((item, idx) => {
            const selected = idx === safeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`w-full flex items-center gap-3 p-2 rounded-2xl border text-left transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#FFE4E8] border-[#E11D48] shadow-sm'
                    : 'bg-white/90 border-[#FECDD3] hover:bg-[#FFF5F7]'
                }`}
              >
                <img
                  src={item.thumbnail}
                  alt={item.title}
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
                    {formatCompactCount(item.views)} views · {item.durationLabel}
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
