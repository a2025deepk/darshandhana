import {
  Flame,
  Heart,
  Maximize,
  MessageCircle,
  Play,
  Share2,
  Trophy,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import {
  formatCompactCount,
  VIDEO_CATEGORIES,
} from '../data/initialData';
import { LocalAd, VideoItem } from '../types';
import { LocalAdBanner } from './LocalAdBanner';
import { MoviesSection } from './MoviesSection';
import { TenMinFeatureSection } from './TenMinFeatureSection';
import { VideoPlayerSurface } from './VideoPlayerSurface';
import { WildlifeSeaSection } from './WildlifeSeaSection';

interface HomeFeedProps {
  videos: VideoItem[];
  allApprovedVideos: VideoItem[];
  ads: LocalAd[];
  city: string;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  likedIds: Set<string>;
  uiVisible: boolean;
  onWatchVideo: (video: VideoItem) => void;
  onToggleLike: (videoId: string) => void;
  onOpenComments: (video: VideoItem) => void;
  onShareVideo: (video: VideoItem) => void;
  onAdAction: (ad: LocalAd) => void;
  onCoinEarned: (videoId: string, amount: number) => void;
  onOpenChannel: (handle: string) => void;
  onOpenGiveaway: () => void;
}

export function HomeFeed({
  videos,
  allApprovedVideos,
  ads,
  city,
  selectedCategory,
  onSelectCategory,
  likedIds,
  uiVisible,
  onWatchVideo,
  onToggleLike,
  onOpenComments,
  onShareVideo,
  onAdAction,
  onCoinEarned,
  onOpenChannel,
  onOpenGiveaway,
}: HomeFeedProps) {
  const [sortMode, setSortMode] = useState<'top' | 'latest'>('top');
  const [inlinePlayingId, setInlinePlayingId] = useState<string | null>(null);
  const [stopMovieSignal, setStopMovieSignal] = useState(0);
  const [stopNatureSignal, setStopNatureSignal] = useState(0);
  const [stopTenMinSignal, setStopTenMinSignal] = useState(0);

  // Sort videos: Top Views puts pinned & highest-view videos on top ("sabse jayada video top video jyada")
  const sortedVideos = [...videos].sort((a, b) => {
    if (sortMode === 'top') {
      if (a.pinnedTop && !b.pinnedTop) return -1;
      if (!a.pinnedTop && b.pinnedTop) return 1;
      return b.views - a.views;
    }
    return 0;
  });

  // Top 3 creators ranked by total views for Monthly Giveaway
  const channelViewTotals = new Map<
    string,
    { handle: string; channelName: string; views: number; avatarBg: string; initials: string }
  >();
  for (const v of allApprovedVideos) {
    const prev = channelViewTotals.get(v.handle);
    if (prev) {
      prev.views += v.views;
    } else {
      channelViewTotals.set(v.handle, {
        handle: v.handle,
        channelName: v.channelName,
        views: v.views,
        avatarBg: v.avatarBg,
        initials: v.avatarInitials,
      });
    }
  }
  const top3Monthly = Array.from(channelViewTotals.values())
    .sort((a, b) => b.views - a.views)
    .slice(0, 3);

  // Group into pairs of 2 full videos -> 1 Local Ad Banner
  const pairs: VideoItem[][] = [];
  for (let i = 0; i < sortedVideos.length; i += 2) {
    pairs.push(sortedVideos.slice(i, i + 2));
  }

  return (
    <div className="space-y-4">
      {/* MOVIES Section at the very top of Home Page — 10 Embedded Official YouTube Trailers */}
      <MoviesSection
        uiVisible={uiVisible}
        stopSignal={stopMovieSignal}
        onPlaybackStart={() => {
          setInlinePlayingId(null);
          setStopNatureSignal((n) => n + 1);
          setStopTenMinSignal((n) => n + 1);
        }}
      />

      {/* GAYA KA LAST TRAIN - 10 MINUTE Video + Synchronized Bhajan/Music Sound Player */}
      <TenMinFeatureSection
        stopSignal={stopTenMinSignal}
        onPlaybackStart={() => {
          setInlinePlayingId(null);
          setStopMovieSignal((n) => n + 1);
          setStopNatureSignal((n) => n + 1);
        }}
      />

      {/* WILDLIFE DARSHAN & SEA ANIMALS DARSHAN — 12 Direct HD MP4 Videos (No YouTube) */}
      <WildlifeSeaSection
        uiVisible={uiVisible}
        city={city}
        stopSignal={stopNatureSignal}
        onPlaybackStart={() => {
          setInlinePlayingId(null);
          setStopMovieSignal((n) => n + 1);
          setStopTenMinSignal((n) => n + 1);
        }}
        onCoinEarned={onCoinEarned}
      />

      {/* Category Scroller + Sort Mode Bar (hides cleanly on 1-tap!) */}
      <div
        aria-hidden={!uiVisible}
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all duration-200 ${
          uiVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {VIDEO_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E11D48] text-white shadow-sm'
                    : 'bg-[#FFF5F7]/95 text-[#6B122B] border border-[#FECDD3] hover:bg-[#FFE4E8]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Top Views vs Latest Segmented Switch */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FFE4E8] border border-[#FECDD3] shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSortMode('top')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              sortMode === 'top'
                ? 'bg-[#E11D48] text-white shadow-sm'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Top Views</span>
          </button>
          <button
            type="button"
            onClick={() => setSortMode('latest')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
              sortMode === 'latest'
                ? 'bg-[#E11D48] text-white shadow-sm'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            Latest
          </button>
        </div>
      </div>

      {/* Main Layout: Uniform-width Full Videos Feed + Right Companion Panel (Desktop xl+) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,780px)_310px] gap-5 items-start justify-center">
        {/* UNIFORM WIDTH FULL VIDEO COLUMN — every video has identical width whether paused or playing! */}
        <div className="w-full space-y-4">
          {/* PINNED ACTIVE LONG VIDEO + PINNED AD DIRECTLY BELOW IT
              While the user scrolls other videos up & down below, the active long video & its ad stay fixed at top! */}
          {(() => {
            const activeInlineVideo = sortedVideos.find((v) => v.id === inlinePlayingId);
            if (!activeInlineVideo) return null;
            const activeLiked = likedIds.has(activeInlineVideo.id);
            const activeLikes = activeInlineVideo.likes + (activeLiked ? 1 : 0);
            const pinnedAd = ads[0];
            return (
              <div
                className={`sticky z-30 -mx-3 sm:mx-0 space-y-2 pb-2 bg-[#FDE8EC] transition-[top] duration-200 ${
                  uiVisible ? 'top-[66px] sm:top-[70px]' : 'top-0 sm:top-1'
                }`}
              >
                <div className="w-full rounded-2xl overflow-hidden bg-black p-2 shadow-[0_14px_34px_rgba(136,19,55,0.24)] border border-[#FDA4AF]/75">
                  <div className="rounded-xl overflow-hidden bg-black">
                    <VideoPlayerSurface
                      video={activeInlineVideo}
                      uiVisible={uiVisible}
                      autoPlay
                      aspectClass="min-h-[272px] sm:min-h-[400px] aspect-[4/3] sm:aspect-video"
                      allowDragResize
                      enableMidRollAd
                      midRollAdCity={city}
                      onCoinEarned={onCoinEarned}
                    />
                  </div>
                  <div
                    aria-hidden={!uiVisible}
                    className={`bg-[#FFF5F7] mt-2 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 transition-all duration-200 ${
                      uiVisible
                        ? 'opacity-100 max-h-28 pointer-events-auto'
                        : 'opacity-0 max-h-0 py-0 overflow-hidden border-t-0 pointer-events-none'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenChannel(activeInlineVideo.handle)}
                      className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                    >
                      <div
                        className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-display text-xs font-extrabold text-white"
                        style={{ backgroundColor: activeInlineVideo.avatarBg }}
                      >
                        {activeInlineVideo.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
                          {activeInlineVideo.title}
                        </div>
                        <div className="text-[11px] font-semibold text-[#881337] font-mono-num truncate">
                          {activeInlineVideo.handle} · {formatCompactCount(activeInlineVideo.views)} views
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleLike(activeInlineVideo.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                          activeLiked ? 'bg-[#E11D48] text-white' : 'bg-[#FFE4E8] text-[#881337]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${activeLiked ? 'fill-white' : ''}`} />
                        <span className="font-mono-num">{formatCompactCount(activeLikes)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenComments(activeInlineVideo)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FFE4E8] text-[#881337] text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="font-mono-num">{activeInlineVideo.comments.length}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onWatchVideo(activeInlineVideo)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#4C0519] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Maximize className="w-3.5 h-3.5" />
                        <span>Watch</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Pinned Ad directly beneath the playing long video — never moves while scrolling! */}
                {pinnedAd && (
                  <div className="px-3 sm:px-0">
                    <LocalAdBanner
                      ad={pinnedAd}
                      city={city}
                      variant="slim"
                      positionLabel="Pinned Below Video"
                      uiVisible={uiVisible}
                      onAction={onAdAction}
                    />
                  </div>
                )}
              </div>
            );
          })()}

          {sortedVideos.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-8 text-center">
              <h3 className="font-display text-lg font-bold text-[#4C0519]">
                No videos found in {selectedCategory}
              </h3>
              <p className="text-sm text-[#881337] mt-1">
                Switch categories above or upload a new video from Create (+).
              </p>
            </div>
          ) : (
            pairs.map((pair, pairIdx) => {
              const ad = ads[pairIdx % ads.length];
              return (
                <Fragment key={pair[0]?.id ?? pairIdx}>
                  {pair.map((video) => {
                    if (video.id === inlinePlayingId) return null;
                    const isLiked = likedIds.has(video.id);
                    const displayLikes = video.likes + (isLiked ? 1 : 0);

                    return (
                      <article
                        key={video.id}
                        className="w-full rounded-2xl overflow-hidden bg-black p-2 shadow-[0_12px_28px_rgba(136,19,55,0.2)] border border-[#FDA4AF]/55"
                      >
                        {/* Tall Cinema Video Card matching approved rounded black-bezel screen */}
                        <div className="relative min-h-[268px] sm:min-h-[380px] aspect-[4/3] sm:aspect-video w-full rounded-xl overflow-hidden bg-black group">
                            <img
                              src={video.thumbnail}
                              alt={video.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />

                            <div
                              aria-hidden="true"
                              className={`absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/25 pointer-events-none transition-opacity duration-200 ${
                                uiVisible ? 'opacity-100' : 'opacity-20'
                              }`}
                            />

                            {/* Top Metadata Row (hides on 1-tap!) */}
                            <div
                              aria-hidden={!uiVisible}
                              className={`absolute top-3 left-3 right-3 flex items-center justify-between gap-2 transition-all duration-200 ${
                                uiVisible
                                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                                  : 'opacity-0 -translate-y-2 pointer-events-none'
                              }`}
                            >
                              <span className="font-mono-num text-[11px] font-bold text-white bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                                {video.category} · {video.durationLabel}
                                {video.youtubeId ? ' · YouTube' : ''}
                              </span>

                              <span className="font-mono-num text-[11px] font-bold text-rose-100 bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                                {formatCompactCount(video.views)} views
                              </span>
                            </div>

                            {/* Center Play Inline Button (starts playing in exact same width!) */}
                            <div
                              aria-hidden={!uiVisible}
                              className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-all duration-200 ${
                                uiVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setStopMovieSignal((n) => n + 1);
                                  setStopNatureSignal((n) => n + 1);
                                  setStopTenMinSignal((n) => n + 1);
                                  setInlinePlayingId(video.id);
                                }}
                                aria-label={`Play ${video.title}`}
                                className={`w-14 h-14 rounded-full bg-[#E11D48]/92 hover:bg-[#BE123C] text-white shadow-xl backdrop-blur-sm flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
                                  uiVisible ? 'pointer-events-auto' : 'pointer-events-none'
                                }`}
                              >
                                <Play className="w-6 h-6 fill-white ml-0.5" />
                              </button>
                            </div>

                            {/* Right-side Like / Comment / Share Action Stack (hides on 1-tap!) */}
                            <div
                              aria-hidden={!uiVisible}
                              className={`absolute right-2.5 bottom-3 flex flex-col items-center gap-2 transition-all duration-200 ${
                                uiVisible
                                  ? 'opacity-100 translate-x-0 pointer-events-auto'
                                  : 'opacity-0 translate-x-6 pointer-events-none'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => onToggleLike(video.id)}
                                aria-label={isLiked ? 'Unlike video' : 'Like video'}
                                className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[42px] justify-center text-white cursor-pointer"
                              >
                                <Heart
                                  className={`w-6 h-6 drop-shadow ${
                                    isLiked
                                      ? 'fill-[#FB7185] text-[#FB7185]'
                                      : 'fill-white/90 text-white'
                                  }`}
                                />
                                <span className="font-mono-num text-[11px] font-bold drop-shadow">
                                  {formatCompactCount(displayLikes)}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenComments(video)}
                                aria-label="Open comments"
                                className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[42px] justify-center text-white cursor-pointer"
                              >
                                <MessageCircle className="w-6 h-6 fill-white/90 text-white drop-shadow" />
                                <span className="font-mono-num text-[11px] font-bold drop-shadow">
                                  {video.comments.length}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onShareVideo(video)}
                                aria-label="Share video"
                                className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[42px] justify-center text-white cursor-pointer"
                              >
                                <Share2 className="w-5 h-5 text-white drop-shadow" />
                                <span className="text-[11px] font-bold drop-shadow">Share</span>
                              </button>
                            </div>

                            {/* Bottom-Left Creator & Title Overlay (hides on 1-tap!) */}
                            <div
                              aria-hidden={!uiVisible}
                              className={`absolute left-3 right-16 bottom-3 transition-all duration-200 ${
                                uiVisible
                                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                                  : 'opacity-0 translate-y-4 pointer-events-none'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenChannel(video.handle)}
                                  className="w-10 h-10 rounded-full shrink-0 border-2 border-[#FECDD3] flex items-center justify-center font-display text-xs font-extrabold text-white shadow-md cursor-pointer"
                                  style={{ backgroundColor: video.avatarBg }}
                                >
                                  {video.avatarInitials}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onWatchVideo(video)}
                                  className="min-w-0 text-left cursor-pointer"
                                >
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-extrabold text-white drop-shadow">
                                    <span className="truncate">{video.handle}</span>
                                    <span aria-hidden="true" className="text-rose-200/80">
                                      ·
                                    </span>
                                    <span className="font-mono-num text-[11px] font-medium text-rose-100/95 whitespace-nowrap">
                                      {formatCompactCount(video.views)} views · {formatCompactCount(displayLikes)} likes · {formatCompactCount(video.subscribers)} subs
                                    </span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-rose-50/95 line-clamp-2 drop-shadow mt-0.5">
                                    {video.caption}
                                  </p>
                                </button>
                              </div>
                            </div>
                          </div>
                      </article>
                    );
                  })}

                  {/* Local Ad Banner after every 2 Full Videos */}
                  {ad && (
                    <LocalAdBanner
                      ad={ad}
                      city={city}
                      variant="card"
                      uiVisible={uiVisible}
                      onAction={onAdAction}
                    />
                  )}
                </Fragment>
              );
            })
          )}
        </div>

        {/* Monthly Giveaway Top 3 & Earning Rules Card (Visible right sidebar on xl+, compact strip below on mobile) */}
        <aside
          aria-hidden={!uiVisible}
          className={`space-y-4 transition-all duration-200 ${
            uiVisible
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-3 pointer-events-none'
          }`}
        >
          <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#E11D48]" />
                <h2 className="font-display text-sm font-extrabold text-[#4C0519]">
                  Monthly Giveaway Top 3
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenGiveaway}
                className="text-xs font-bold text-[#BE123C] hover:underline cursor-pointer"
              >
                Details
              </button>
            </div>
            <p className="text-xs text-[#881337]">
              Har mahine 1 baar sabse zyada views wale top 3 creators ko giveaway inaam!
            </p>
            <div className="space-y-2">
              {top3Monthly.map((creator, idx) => (
                <button
                  key={creator.handle}
                  type="button"
                  onClick={() => onOpenChannel(creator.handle)}
                  className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white hover:bg-[#FFE4E8]/60 border border-[#FECDD3] text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num w-6 h-6 rounded-full bg-[#FFE4E8] text-[#BE123C] text-xs font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#4C0519] truncate">
                        {creator.channelName}
                      </div>
                      <div className="font-mono-num text-[11px] text-[#881337]">
                        {formatCompactCount(creator.views)} views
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs font-extrabold text-[#BE123C] shrink-0">
                    {idx === 0 ? '1st · Gold' : idx === 1 ? '2nd · Silver' : '3rd · Bronze'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 shadow-sm space-y-2">
            <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
              Creator Earning Rule
            </h3>
            <p className="text-xs text-[#7A1B35] leading-relaxed">
              Direct 1,000 views ke baad channel earning start ho jaati hai:
            </p>
            <div className="space-y-1 text-xs font-bold text-[#4C0519] font-mono-num pt-1">
              <div>• Direct 1,000+ Views — Earning Start</div>
              <div>• Private Earning — Sirf Creator &amp; Owner ko dikhegi</div>
              <div>• Har Channel par Views, Likes &amp; Subscribers Live</div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
