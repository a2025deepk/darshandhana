import { ArrowLeft, PlaySquare } from 'lucide-react';
import { useState } from 'react';
import { formatCompactCount } from '../data/initialData';
import { LocalAd, VideoItem } from '../types';
import { LocalAdBanner } from './LocalAdBanner';
import { VideoEngagementPanel } from './VideoEngagementPanel';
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
  currentUserName?: string;
  currentUserEmail?: string;
  onBack: () => void;
  onSelectVideo: (video: VideoItem) => void;
  onOpenChannel: (handle: string) => void;
  onToggleLike: (videoId: string) => void;
  onToggleSubscribe: (handle: string) => void;
  onToggleSave: (videoId: string) => void;
  onAddComment: (videoId: string, text: string, authorName?: string, authorEmail?: string) => void;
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
  currentUserName,
  currentUserEmail,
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
  const [adTestNonce, setAdTestNonce] = useState(0);

  const locationText = [video.city, video.state, video.country].filter(Boolean).join(', ');

  return (
    <div className="w-full space-y-0 m-0 p-0">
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

        <button
          type="button"
          onClick={() => setAdTestNonce((n) => n + 1)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FDA4AF] text-xs font-extrabold text-[#BE123C] cursor-pointer"
        >
          <PlaySquare className="w-3.5 h-3.5" />
          <span>Preview 5-Min Short Ad</span>
        </button>
      </div>

      {/* Full Edge-to-Edge Watch Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px] gap-0 xl:gap-5 items-start xl:items-stretch">
        <div className="w-full space-y-0 m-0 p-0">
          {/* STICKY PINNED LONG VIDEO + STICKY PINNED AD DIRECTLY BENEATH IT! */}
          <div
            className={`sticky z-30 has-[[data-landscape-stage]]:z-[9998] w-full m-0 p-0 bg-black transition-[top] duration-200 ${
              uiVisible ? 'top-[64px]' : 'top-0'
            }`}
          >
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

            {/* Pinned Ad fixed directly beneath the playing long video */}
            <div className="w-full m-0 p-0">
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
            publishedAt={video.publishedAt}
            caption={video.caption}
            hashtags={video.hashtags}
            category={video.category}
            locationText={locationText}
            isLiked={isLiked}
            isSubscribed={isSubscribed}
            isSaved={isSaved}
            comments={video.comments}
            currentUserName={currentUserName}
            currentUserEmail={currentUserEmail}
            uiVisible={uiVisible}
            onToggleLike={() => onToggleLike(video.id)}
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
