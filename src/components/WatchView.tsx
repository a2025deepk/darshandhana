import {
  ArrowLeft,
  BellRing,
  Bookmark,
  Eye,
  Heart,
  MapPin,
  MessageCircle,
  PlaySquare,
  Send,
  Share2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { formatCompactCount } from '../data/initialData';
import { LocalAd, VideoItem } from '../types';
import { LocalAdBanner } from './LocalAdBanner';
import { VideoPlayerSurface } from './VideoPlayerSurface';

interface WatchViewProps {
  video: VideoItem;
  relatedVideos: VideoItem[];
  ad: LocalAd;
  city: string;
  uiVisible: boolean;
  isLiked: boolean;
  isSubscribed: boolean;
  isSaved: boolean;
  onBack: () => void;
  onSelectVideo: (video: VideoItem) => void;
  onOpenChannel: (handle: string) => void;
  onToggleLike: (videoId: string) => void;
  onToggleSubscribe: (handle: string) => void;
  onToggleSave: (videoId: string) => void;
  onAddComment: (videoId: string, text: string) => void;
  onShare: (video: VideoItem) => void;
  onAdAction: (ad: LocalAd) => void;
  onCoinEarned: (videoId: string, amount: number) => void;
}

export function WatchView({
  video,
  relatedVideos,
  ad,
  city,
  uiVisible,
  isLiked,
  isSubscribed,
  isSaved,
  onBack,
  onSelectVideo,
  onOpenChannel,
  onToggleLike,
  onToggleSubscribe,
  onToggleSave,
  onAddComment,
  onShare,
  onAdAction,
  onCoinEarned,
}: WatchViewProps) {
  const [commentText, setCommentText] = useState('');
  const [adTestNonce, setAdTestNonce] = useState(0);

  const displayLikes = video.likes + (isLiked ? 1 : 0);
  const displaySubs = video.subscribers + (isSubscribed ? 1 : 0);

  const locationText = [video.city, video.state, video.country].filter(Boolean).join(', ');

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onAddComment(video.id, trimmed);
    setCommentText('');
  };

  return (
    <div className="space-y-4">
      {/* Back Button & 5-Min Ad Preview Row (hides cleanly on 1-tap!) */}
      <div
        aria-hidden={!uiVisible}
        className={`flex flex-wrap items-center justify-between gap-2 transition-all duration-200 ${
          uiVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-sm font-bold shadow-sm cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Full Videos</span>
        </button>

        <button
          type="button"
          onClick={() => setAdTestNonce((n) => n + 1)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FDA4AF] text-xs font-extrabold text-[#BE123C] cursor-pointer"
        >
          <PlaySquare className="w-3.5 h-3.5" />
          <span>Preview 5-Min Short Ad</span>
        </button>
      </div>

      {/* Uniform-Width Watch Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,780px)_310px] gap-5 items-start xl:items-stretch justify-center">
        <div className="w-full space-y-4">
          {/* STICKY PINNED LONG VIDEO + STICKY PINNED AD DIRECTLY BENEATH IT!
              No backdrop-blur on sticky wrapper so position:fixed landscape fullscreen covers 100% viewport cleanly! */}
          <div
            className={`sticky z-30 -mx-3 sm:mx-0 space-y-2 pb-2 bg-[#FDE8EC] transition-[top] duration-200 ${
              uiVisible ? 'top-[66px] sm:top-[70px]' : 'top-0 sm:top-1'
            }`}
          >
            <div className="w-full rounded-2xl overflow-hidden shadow-[0_14px_34px_rgba(136,19,55,0.24)] border border-[#FDA4AF]/75 bg-black p-2">
              <div className="rounded-xl overflow-hidden bg-black">
                <VideoPlayerSurface
                  video={video}
                  uiVisible={uiVisible}
                  autoPlay
                  aspectClass="min-h-[272px] sm:min-h-[400px] aspect-[4/3] sm:aspect-video"
                  allowDragResize
                  enableMidRollAd
                  midRollAdCity={city}
                  triggerAdNonce={adTestNonce}
                  onCoinEarned={onCoinEarned}
                />
              </div>
            </div>

            {/* Pinned Ad fixed directly beneath the playing long video — never moves away while scrolling! */}
            <div className="px-3 sm:px-0">
              <LocalAdBanner
                ad={ad}
                city={city}
                variant="slim"
                positionLabel="Pinned Below Video"
                uiVisible={uiVisible}
                onAction={onAdAction}
              />
            </div>
          </div>

          {/* Scrollable Content Below Pinned Video & Pinned Ad */}
          <div className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 sm:p-5 space-y-4 shadow-sm">
            <div>
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#4C0519] leading-snug">
                {video.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#881337] mt-1.5">
                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#4C0519]">
                  <Eye className="w-3.5 h-3.5 text-[#E11D48]" />
                  {formatCompactCount(video.views)} views
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#4C0519]">
                  <Heart className="w-3.5 h-3.5 text-[#E11D48]" />
                  {formatCompactCount(displayLikes)} likes
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#4C0519]">
                  <Users className="w-3.5 h-3.5 text-[#E11D48]" />
                  {formatCompactCount(displaySubs)} subscribers
                </span>
                <span aria-hidden="true">·</span>
                <span>{video.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span>{video.category}</span>
                {locationText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#E11D48]" />
                      {locationText}
                    </span>
                  </>
                )}
                {video.creatorAge && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Age {video.creatorAge}</span>
                  </>
                )}
              </div>
            </div>

            {/* Channel & Subscribe Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#FECDD3]">
              <button
                type="button"
                onClick={() => onOpenChannel(video.handle)}
                className="flex items-center gap-3 text-left cursor-pointer"
              >
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center font-display text-sm font-extrabold text-white shadow-sm shrink-0"
                  style={{ backgroundColor: video.avatarBg }}
                >
                  {video.avatarInitials}
                </div>
                <div>
                  <div className="font-display text-sm font-extrabold text-[#4C0519] hover:underline">
                    {video.channelName}
                  </div>
                  <div className="text-xs font-semibold text-[#881337] font-mono-num">
                    {video.handle} · {formatCompactCount(displaySubs)} subscribers
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onToggleSubscribe(video.handle)}
                aria-hidden={!uiVisible}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  isSubscribed
                    ? 'bg-[#FFE4E8] text-[#881337] hover:bg-[#FECDD3]'
                    : 'bg-[#E11D48] text-white hover:bg-[#BE123C] shadow-sm'
                } ${
                  uiVisible
                    ? 'opacity-100 scale-100 pointer-events-auto'
                    : 'opacity-0 scale-95 pointer-events-none'
                }`}
              >
                {isSubscribed && <BellRing className="w-4 h-4" />}
                <span>{isSubscribed ? 'Subscribed' : 'Subscribe'}</span>
              </button>
            </div>

            {/* YouTube Action Controls */}
            <div
              aria-hidden={!uiVisible}
              className={`flex flex-wrap items-center gap-2 transition-all duration-200 ${
                uiVisible
                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 translate-y-2 pointer-events-none'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleLike(video.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isLiked
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-[#FFE4E8] text-[#881337] hover:bg-[#FECDD3]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-white' : ''}`} />
                <span className="font-mono-num">{formatCompactCount(displayLikes)}</span>
              </button>

              <button
                type="button"
                onClick={() => onShare(video)}
                className="px-3.5 py-2 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSave(video.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-[#881337] text-white'
                    : 'bg-[#FFE4E8] text-[#881337] hover:bg-[#FECDD3]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-white' : ''}`} />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            <p className="text-sm text-[#5F0B22] leading-relaxed">{video.caption}</p>
            <p className="text-xs text-[#881337]">
              Long Video Ad Rule: Har 5 minute par ek chhota non-skippable short video ad chalta hai (main video chalta rehta hai, sirf uska sound ad ke dauran pause hota hai).
            </p>
          </div>

          {/* Comments Section (scrolls cleanly under the pinned video + pinned ad) */}
          <div className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#BE123C]" />
              <h2 className="font-display text-sm font-extrabold text-[#4C0519]">
                Comments ({video.comments.length})
              </h2>
            </div>

            <form
              onSubmit={handleSubmitComment}
              className={`flex gap-2 transition-opacity duration-200 ${
                uiVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment on this video..."
                className="flex-1 h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] placeholder:text-[#9F1239]/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              <button
                type="submit"
                aria-label="Post comment"
                className="px-4 h-11 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Post</span>
              </button>
            </form>

            <div className="space-y-3">
              {video.comments.map((c) => (
                <div
                  key={c.id}
                  className="pt-3 border-t border-[#FECDD3]/70 first:border-t-0 first:pt-0"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-[#4C0519]">{c.author}</span>
                    <span className="text-[#9F1239]">{c.handle}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#9F1239]">{c.timeAgo}</span>
                  </div>
                  <p className="text-sm text-[#5F0B22] mt-1">{c.text}</p>
                </div>
              ))}
            </div>
          </div>
          {/* Mobile & Tablet Up Next inside same column so sticky video NEVER scrolls away while browsing videos below! */}
          <div className="xl:hidden space-y-3 pt-1">
            <h2 className="font-display text-sm font-extrabold text-[#4C0519] px-1">
              Up Next on DarshanDhana
            </h2>
            <div className="space-y-3">
              {relatedVideos.map((item) => (
                <button
                  key={`mobile-${item.id}`}
                  type="button"
                  onClick={() => onSelectVideo(item)}
                  className="w-full flex gap-3 p-2 rounded-2xl bg-[#FFF5F7]/95 hover:bg-white border border-[#FECDD3] text-left transition-colors cursor-pointer"
                >
                  <div className="relative w-32 aspect-video rounded-xl overflow-hidden shrink-0 bg-[#1F070E]">
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 font-mono-num text-[10px] font-bold text-white bg-black/75 px-1.5 py-0.5 rounded">
                      {item.durationLabel}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 py-0.5">
                    <h3 className="font-display text-xs sm:text-sm font-bold text-[#4C0519] line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                    <div className="text-[11px] font-semibold text-[#881337] mt-1 truncate">
                      {item.channelName}
                    </div>
                    <div className="text-[11px] text-[#9F1239] font-mono-num mt-0.5">
                      {formatCompactCount(item.views)} views
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Desktop Up Next Full Videos Sidebar (scrolls smoothly while playing video + ad stay fixed!) */}
        <aside className="hidden xl:block space-y-3">
          <h2 className="font-display text-sm font-extrabold text-[#4C0519] px-1">
            Up Next on DarshanDhana
          </h2>
          <div className="space-y-3">
            {relatedVideos.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectVideo(item)}
                className="w-full flex gap-3 p-2 rounded-2xl bg-[#FFF5F7]/95 hover:bg-white border border-[#FECDD3] text-left transition-colors cursor-pointer"
              >
                <div className="relative w-32 aspect-video rounded-xl overflow-hidden shrink-0 bg-[#1F070E]">
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 font-mono-num text-[10px] font-bold text-white bg-black/75 px-1.5 py-0.5 rounded">
                    {item.durationLabel}
                  </span>
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <h3 className="font-display text-xs sm:text-sm font-bold text-[#4C0519] line-clamp-2 leading-snug">
                    {item.title}
                  </h3>
                  <div className="text-[11px] font-semibold text-[#881337] mt-1 truncate">
                    {item.channelName}
                  </div>
                  <div className="text-[11px] text-[#9F1239] font-mono-num mt-0.5">
                    {formatCompactCount(item.views)} views
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
