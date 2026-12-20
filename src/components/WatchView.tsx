import { ArrowLeft, Ban, CheckCircle2, Minimize2, Music, PlaySquare, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatCompactCount } from '../data/initialData';
import { LocalAd, ModerationStatus, VideoItem } from '../types';
import { VideoEngagementPanel } from './VideoEngagementPanel';
import { VideoPlayerSurface } from './VideoPlayerSurface';

interface WatchViewProps {
  video: VideoItem;
  relatedVideos: VideoItem[];
  ad: LocalAd;
  city: string;
  uiVisible: boolean;
  isLiked: boolean;
  isDisliked?: boolean;
  isSubscribed: boolean;
  isSaved: boolean;
  currentUserName?: string;
  currentUserEmail?: string;
  onBack: () => void;
  onMinimizeVideo?: (video: VideoItem) => void;
  onAddFreeMusic?: (video: VideoItem) => void;
  onSelectVideo: (video: VideoItem) => void;
  onOpenChannel: (handle: string) => void;
  onToggleLike: (videoId: string) => void;
  onToggleDislike?: (videoId: string) => void;
  onToggleSubscribe: (handle: string) => void;
  onToggleSave: (videoId: string) => void;
  onAddComment: (videoId: string, text: string, authorName?: string, authorEmail?: string) => void;
  onShare: (video: VideoItem) => void;
  onAdAction: (ad: LocalAd) => void;
  onCoinEarned: (videoId: string, amount: number) => void;
  isOwnerAuthenticated?: boolean;
  onModerateVideo?: (videoId: string, status: ModerationStatus, reason?: string) => void;
  onDeleteVideo?: (videoId: string) => void;
}

export function WatchView({
  video,
  relatedVideos,
  ad,
  city,
  uiVisible,
  isLiked,
  isDisliked = false,
  isSubscribed,
  isSaved,
  currentUserName,
  currentUserEmail,
  onBack,
  onMinimizeVideo,
  onAddFreeMusic,
  onSelectVideo,
  onOpenChannel,
  onToggleLike,
  onToggleDislike,
  onToggleSubscribe,
  onToggleSave,
  onAddComment,
  onShare,
  onAdAction,
  onCoinEarned,
  isOwnerAuthenticated = false,
  onModerateVideo,
  onDeleteVideo,
}: WatchViewProps) {
  const [adTestNonce, setAdTestNonce] = useState(0);
  const pullStartYRef = useRef<number | null>(null);

  const locationText = [video.city, video.state, video.country].filter(Boolean).join(', ');

  return (
    <div className="w-full space-y-0 m-0 p-0 pb-28 sm:pb-24">
      {/* Back Button & 5-Min Ad Preview Row (hides cleanly on 1-tap!) */}
      <div
        aria-hidden={!uiVisible}
        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 transition-all duration-200 ${
          uiVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-3 pointer-events-none h-0 py-0 overflow-hidden'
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

        <div className="flex flex-wrap items-center gap-2">
          {isOwnerAuthenticated && onModerateVideo && (
            <>
              <button
                type="button"
                onClick={() => onModerateVideo(video.id, 'approved')}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve · अप्रूव</span>
              </button>
              <button
                type="button"
                onClick={() => onModerateVideo(video.id, 'rejected', 'Rejected by Owner')}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Reject · रिजेक्ट</span>
              </button>
            </>
          )}
          {isOwnerAuthenticated && onDeleteVideo && (
            <button
              type="button"
              onClick={() => {
                onDeleteVideo(video.id);
                onBack();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete · हटाएं</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAdTestNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FDA4AF] text-xs font-extrabold text-[#BE123C] cursor-pointer"
          >
            <PlaySquare className="w-3.5 h-3.5" />
            <span>Preview 5-Min Short Ad</span>
          </button>
        </div>
      </div>

      {/* Full Edge-to-Edge Watch Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px] gap-0 xl:gap-5 items-start xl:items-stretch">
        <div className="w-full space-y-0 m-0 p-0">
          {/* STICKY FIXED YOUTUBE-STYLE PLAY MODE VIDEO + PULL-DOWN MINI FLOAT BAR */}
          <div
            className={`sticky z-40 has-[[data-landscape-stage]]:z-[9998] w-full m-0 p-0 bg-black shadow-xl transition-[top] duration-200 ${
              uiVisible ? 'top-[78px]' : 'top-0'
            }`}
          >
            <div
              onTouchStart={(e) => {
                pullStartYRef.current = e.touches[0]?.clientY ?? null;
              }}
              onTouchEnd={(e) => {
                const startY = pullStartYRef.current;
                pullStartYRef.current = null;
                if (startY === null || !onMinimizeVideo) return;
                const delta = (e.changedTouches[0]?.clientY ?? startY) - startY;
                if (delta > 45) {
                  onMinimizeVideo(video);
                }
              }}
              className="px-3 py-1.5 bg-[#160A18] border-b border-white/10 text-white flex items-center justify-between gap-2"
            >
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-1.5 text-xs font-extrabold text-rose-100 hover:text-white cursor-pointer truncate"
              >
                <ArrowLeft className="w-4 h-4 text-[#FB7185] shrink-0" />
                <span className="truncate">Play Mode · Home par wapas jayein</span>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                {onMinimizeVideo && (
                  <button
                    type="button"
                    onClick={() => onMinimizeVideo(video)}
                    className="h-6 px-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-[10px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Minimize2 className="w-3 h-3" />
                    <span>Mini Float</span>
                  </button>
                )}
              </div>
            </div>
            <div className="w-full m-0 p-0 rounded-none overflow-hidden bg-black">
              <VideoPlayerSurface
                video={video}
                uiVisible={uiVisible}
                autoPlay
                aspectClass="min-h-[280px] sm:min-h-[420px] aspect-[4/3] sm:aspect-video"
                allowDragResize
                enableMidRollAd
                midRollAdCity={city}
                triggerAdNonce={adTestNonce}
                onCoinEarned={onCoinEarned}
              />
            </div>

            {onAddFreeMusic && (
              <div className="px-3 py-2 bg-[#0B1612] border-t border-emerald-500/25 flex items-center justify-between gap-2 text-white">
                <span className="text-[11px] font-bold text-emerald-200 truncate">
                  {video.customMusicTitle
                    ? `🎵 Pixabay Free Music: ${video.customMusicTitle}`
                    : 'Pixabay Free Music · 100% Copyright-Free (No Movie Songs)'}
                </span>
                <button
                  type="button"
                  onClick={() => onAddFreeMusic(video)}
                  className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer shadow"
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>{video.customMusicTitle ? 'Change Free Music' : 'Add Free Music'}</span>
                </button>
              </div>
            )}

          </div>

          {/* YouTube-Style Title, Meta (more), Subscribe/Bell, Like/Dislike/Share/Save & Comments Card */}
          <VideoEngagementPanel
            title={video.title}
            handle={video.handle}
            channelName={video.channelName}
            avatarBg={video.avatarBg}
            avatarInitials={video.avatarInitials}
            subscribers={video.subscribers}
            views={video.views}
            likes={video.likes}
            dislikes={video.dislikes ?? 0}
            publishedAt={video.publishedAt}
            caption={video.caption}
            hashtags={video.hashtags}
            category={video.category}
            locationText={locationText}
            isLiked={isLiked}
            isDisliked={isDisliked}
            isSubscribed={isSubscribed}
            isSaved={isSaved}
            comments={video.comments}
            currentUserName={currentUserName}
            currentUserEmail={currentUserEmail}
            uiVisible={uiVisible}
            onToggleLike={() => onToggleLike(video.id)}
            onToggleDislike={onToggleDislike ? () => onToggleDislike(video.id) : undefined}
            onToggleSubscribe={() => onToggleSubscribe(video.handle)}
            onToggleSave={() => onToggleSave(video.id)}
            onShare={() => onShare(video)}
            onAddComment={(text, authorName, authorEmail) =>
              onAddComment(video.id, text, authorName, authorEmail)
            }
            onOpenChannel={() => onOpenChannel(video.handle)}
          />
          {/* Mobile & Tablet Up Next inside same column so sticky video NEVER scrolls away while browsing videos below! */}
          <div className="xl:hidden space-y-3 pt-1">
            <h2 className="font-display text-sm font-extrabold text-white drop-shadow px-3 py-1 rounded-xl bg-[#4C0519]/90 border border-rose-300/30 inline-block">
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
                  <div
                    className={`relative w-32 aspect-video rounded-xl overflow-hidden shrink-0 ${
                      item.mediaKind === 'card' || item.mediaKind === 'moment'
                        ? 'bg-gradient-to-br from-[#4C0519] via-[#9F1239] to-[#6B21A8]'
                        : 'bg-[#1F070E]'
                    }`}
                  >
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className={`w-full h-full ${
                          item.mediaKind === 'card' || item.mediaKind === 'moment'
                            ? 'object-contain'
                            : 'object-cover'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-1.5 text-center bg-gradient-to-br from-[#E11D48] via-[#9333EA] to-[#4C0519]">
                        <span className="font-display text-[9px] font-extrabold text-white line-clamp-2 leading-tight">
                          {item.title}
                        </span>
                      </div>
                    )}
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
          <h2 className="font-display text-sm font-extrabold text-white drop-shadow px-3 py-1 rounded-xl bg-[#4C0519]/90 border border-rose-300/30 inline-block">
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
                <div
                  className={`relative w-32 aspect-video rounded-xl overflow-hidden shrink-0 ${
                    item.mediaKind === 'card' || item.mediaKind === 'moment'
                      ? 'bg-gradient-to-br from-[#4C0519] via-[#9F1239] to-[#6B21A8]'
                      : 'bg-[#1F070E]'
                  }`}
                >
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className={`w-full h-full ${
                        item.mediaKind === 'card' || item.mediaKind === 'moment'
                          ? 'object-contain'
                          : 'object-cover'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-1.5 text-center bg-gradient-to-br from-[#E11D48] via-[#9333EA] to-[#4C0519]">
                      <span className="font-display text-[9px] font-extrabold text-white line-clamp-2 leading-tight">
                        {item.title}
                      </span>
                    </div>
                  )}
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
