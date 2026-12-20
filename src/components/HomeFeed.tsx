import {
  Ban,
  CheckCircle2,
  Edit3,
  Flame,
  Heart,
  Loader2,
  MessageCircle,
  Music,
  Play,
  Search,
  Share2,
  ThumbsDown,
  Trash2,
  Trophy,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import {
  formatCompactCount,
  VIDEO_CATEGORIES,
} from '../data/initialData';
import {
  LocalAd,
  ModerationStatus,
  NewsArticle,
  ShopAdItem,
  VideoItem,
  YouTubeSectionId,
  YouTubeSectionItem,
} from '../types';
import { HomeYouTubeHub, HubSectionChoice } from './HomeYouTubeHub';
import { AllHomeExtrasShowcase, WallpapersView } from './WallpapersView';
import { SevenWondersBanner } from './SevenWondersBanner';
import { AllJharkhandShopsShowcase } from './ShopView';
import { AllDiscoverNewsShowcase } from './NewsView';
import { KidsSubSection } from './KidsZoneView';
import { ensureMobileAudioSession } from '../utils/voiceSound';

interface HomeAutoPreviewMediaProps {
  video: VideoItem;
  muted: boolean;
  fitClass: string;
  onAutoplayBlocked: () => void;
  onRequestUnmute: () => void;
}

function HomeAutoPreviewMedia({
  video,
  muted,
  fitClass,
  onAutoplayBlocked,
  onRequestUnmute,
}: HomeAutoPreviewMediaProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onBlockedRef = useRef(onAutoplayBlocked);
  onBlockedRef.current = onAutoplayBlocked;
  const [bgAudioFailed, setBgAudioFailed] = useState(false);

  const hasPairedAudio =
    Boolean(video.audioUrl) &&
    /^(https?:|blob:|data:audio|\/uploads\/)/i.test((video.audioUrl || '').trim()) &&
    !bgAudioFailed;

  const videoMuted = muted || hasPairedAudio;
  const audioMuted = muted || !hasPairedAudio;

  useEffect(() => {
    setBgAudioFailed(false);
  }, [video.id, video.audioUrl]);

  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    let cancelled = false;

    if (v) {
      v.muted = videoMuted;
      v.volume = 1;
      const vp = v.play();
      if (vp && typeof vp.catch === 'function') {
        vp.catch(() => {
          if (cancelled) return;
          if (!videoMuted) {
            v.muted = true;
            v.play().catch(() => {});
            onBlockedRef.current();
          }
        });
      }
    }

    if (a && hasPairedAudio) {
      a.muted = audioMuted;
      a.volume = 1;
      if (!audioMuted) {
        const ap = a.play();
        if (ap && typeof ap.catch === 'function') {
          ap.catch(() => {
            if (cancelled) return;
            onBlockedRef.current();
          });
        }
      } else {
        a.pause();
      }
    } else if (a) {
      a.pause();
    }

    return () => {
      cancelled = true;
      if (a) a.pause();
    };
  }, [video.id, videoMuted, audioMuted, hasPairedAudio]);

  return (
    <>
      {hasPairedAudio && video.audioUrl && (
        <audio
          ref={audioRef}
          key={`${video.id}-preview-audio-${video.audioUrl}`}
          src={video.audioUrl}
          muted={audioMuted}
          loop
          preload="auto"
          onError={() => setBgAudioFailed(true)}
          className="hidden"
        />
      )}
      <video
        ref={videoRef}
        key={`${video.id}-preview-video-${video.videoUrl}`}
        src={video.videoUrl}
        poster={video.thumbnail && !video.thumbnail.includes('video_village_dance') ? video.thumbnail : undefined}
        autoPlay
        muted={videoMuted}
        loop
        playsInline
        controlsList="nodownload"
        disablePictureInPicture
        onContextMenu={(e) => e.preventDefault()}
        className={`w-full h-full ${fitClass} bg-black`}
      />
      {muted && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            ensureMobileAudioSession();
            // Synchronous unmute & play directly inside user tap gesture (guaranteed on Android & iOS!)
            if (videoRef.current && !hasPairedAudio) {
              videoRef.current.muted = false;
              videoRef.current.volume = 1;
              videoRef.current.play().catch(() => {});
            }
            if (audioRef.current && hasPairedAudio) {
              audioRef.current.muted = false;
              audioRef.current.volume = 1;
              audioRef.current.play().catch(() => {});
            }
            onRequestUnmute();
          }}
          className="absolute bottom-3 right-14 z-20 px-3 py-1.5 rounded-full bg-[#E11D48]/95 hover:bg-[#BE123C] text-white text-[11px] font-extrabold flex items-center gap-1.5 shadow-xl border border-white/80 cursor-pointer whitespace-nowrap"
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>आवाज़ चालू करें</span>
        </button>
      )}
    </>
  );
}

interface HomeFeedProps {
  videos: VideoItem[];
  allApprovedVideos: VideoItem[];
  firestoreVideos: VideoItem[];
  latestPublishedId?: string | null;
  prefetchedYouTubeSections?: Partial<Record<YouTubeSectionId, YouTubeSectionItem[]>>;
  videoMusicOverrides?: Record<string, { audioUrl: string; trackTitle: string; artist: string }>;
  searchQuery?: string;
  liveSearchResults?: VideoItem[];
  isSearchingLive?: boolean;
  onClearSearch?: () => void;
  onMinimizeVideo?: (video: VideoItem) => void;
  onAddFreeMusic?: (video: VideoItem) => void;
  onToast?: (msg: string) => void;
  ads: LocalAd[];
  city: string;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  likedIds: Set<string>;
  dislikedIds?: Set<string>;
  subscribedHandles: Set<string>;
  savedIds: Set<string>;
  currentUserUid?: string;
  currentUserName?: string;
  currentUserEmail?: string;
  uiVisible: boolean;
  onWatchVideo: (video: VideoItem) => void;
  onToggleLike: (videoId: string) => void;
  onToggleDislike?: (videoId: string) => void;
  onToggleSubscribe: (handle: string) => void;
  onToggleSave: (videoId: string) => void;
  onAddComment: (videoId: string, text: string, authorName?: string, authorEmail?: string) => void;
  onOpenComments: (video: VideoItem) => void;
  onShareVideo: (video: VideoItem) => void;
  onAdAction: (ad: LocalAd) => void;
  onCoinEarned: (videoId: string, amount: number) => void;
  onOpenChannel: (handle: string) => void;
  onOpenGiveaway: () => void;
  onDeleteVideo?: (videoId: string) => void;
  onEditOwnVideo?: (video: VideoItem) => void;
  onDeleteOwnVideo?: (videoId: string) => void;
  isOwnerAuthenticated?: boolean;
  onModerateVideo?: (videoId: string, status: ModerationStatus, reason?: string) => void;
  shopAds?: ShopAdItem[];
  onOpenShopSection?: () => void;
  discoverNews?: NewsArticle[];
  discoverNewsUpdatedAt?: string;
  onOpenNewsTab?: () => void;
  onOpenKidsZone?: (subSection?: KidsSubSection, episodeId?: string) => void;
}

export function HomeFeed({
  videos,
  allApprovedVideos,
  firestoreVideos,
  latestPublishedId = null,
  prefetchedYouTubeSections = {},
  videoMusicOverrides = {},
  searchQuery = '',
  liveSearchResults = [],
  isSearchingLive = false,
  onClearSearch,
  onAddFreeMusic,
  onToast,
  ads,
  city,
  selectedCategory,
  onSelectCategory,
  likedIds,
  dislikedIds,
  subscribedHandles,
  savedIds,
  currentUserUid,
  uiVisible,
  onWatchVideo,
  onToggleLike,
  onToggleDislike,
  onToggleSubscribe,
  onOpenComments,
  onShareVideo,
  onAdAction,
  onOpenChannel,
  onOpenGiveaway,
  onDeleteVideo,
  onEditOwnVideo,
  onDeleteOwnVideo,
  isOwnerAuthenticated = false,
  onModerateVideo,
  shopAds = [],
  onOpenShopSection,
  discoverNews = [],
  discoverNewsUpdatedAt = 'Live',
  onOpenNewsTab,
  onOpenKidsZone,
}: HomeFeedProps) {
  const [sortMode, setSortMode] = useState<'top' | 'latest'>('top');
  const [activeHubSection, setActiveHubSection] = useState<HubSectionChoice>('none');
  // YouTube-style Home Feed: whichever video card scrolls to the top/upper viewport auto-plays inline WITH sound after first tap!
  // Touching any video immediately opens Fixed Play Mode (WatchView) so scrolling never gets blocked.
  const [autoPlayPreviewId, setAutoPlayPreviewId] = useState<string | null>(null);
  const [previewMuted, setPreviewMuted] = useState<boolean>(true);
  const userManuallyMutedRef = useRef<boolean>(false);
  const feedContainerRef = useRef<HTMLDivElement | null>(null);

  // Automatically unlock & unmute auto-play preview on the user's first tap/click anywhere (unless user explicitly tapped Mute)
  useEffect(() => {
    const unlockPreviewSound = (ev: Event) => {
      if (userManuallyMutedRef.current) return;
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-preview-mute-toggle="true"]')) return;
      ensureMobileAudioSession();
      setPreviewMuted(false);
    };
    window.addEventListener('pointerdown', unlockPreviewSound, { passive: true });
    window.addEventListener('touchstart', unlockPreviewSound, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockPreviewSound);
      window.removeEventListener('touchstart', unlockPreviewSound);
    };
  }, []);

  // Keep Home 4-section buttons synced with Home category chips
  useEffect(() => {
    if (selectedCategory === 'Short Video') setActiveHubSection('shorts');
    else if (selectedCategory === 'Free Cinema') setActiveHubSection('movie_trailers');
    else if (
      selectedCategory === 'Space Knowledge' ||
      selectedCategory === 'Space History' ||
      selectedCategory === 'Space & History' ||
      selectedCategory === 'Nature & Tech'
    ) {
      setActiveHubSection('all_trailers');
    } else if (selectedCategory === 'Poet / Shayari' || selectedCategory === 'Gautam Buddha') {
      setActiveHubSection('shayari');
    } else if (
      selectedCategory === 'All' ||
      selectedCategory === 'Wallpapers' ||
      selectedCategory === 'Motivational Quotes'
    ) {
      setActiveHubSection('none');
      if (selectedCategory !== 'All') {
        setAutoPlayPreviewId(null);
      }
    }
  }, [selectedCategory]);

  // YouTube-style Scroll Auto-Play Detector: picks the video card closest to top/upper-center of screen
  useEffect(() => {
    let rafId = 0;

    const pickTopVisibleVideo = () => {
      const container = feedContainerRef.current;
      if (!container) return;
      const cards = Array.from(
        container.querySelectorAll<HTMLElement>('[data-feed-video-id]')
      );
      if (cards.length === 0) {
        setAutoPlayPreviewId(null);
        return;
      }

      const vh = window.innerHeight || 800;
      const targetAnchorY = Math.min(260, vh * 0.34);
      let bestId: string | null = null;
      let bestScore = Infinity;

      for (const el of cards) {
        const rect = el.getBoundingClientRect();
        // Must have substantial vertical presence inside viewport
        const visibleTop = Math.max(rect.top, 64);
        const visibleBottom = Math.min(rect.bottom, vh - 40);
        const visibleHeight = visibleBottom - visibleTop;
        if (visibleHeight < Math.min(150, rect.height * 0.5)) continue;

        const centerY = (rect.top + rect.bottom) / 2;
        const dist = Math.abs(centerY - targetAnchorY);
        if (dist < bestScore) {
          bestScore = dist;
          bestId = el.dataset.feedVideoId || null;
        }
      }

      setAutoPlayPreviewId((prev) => (prev === bestId ? prev : bestId));
    };

    const scheduleCheck = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        pickTopVisibleVideo();
      });
    };

    // Initial detection after layout settles
    const initTimer = window.setTimeout(pickTopVisibleVideo, 220);
    window.addEventListener('scroll', scheduleCheck, { passive: true });
    window.addEventListener('resize', scheduleCheck, { passive: true });

    return () => {
      window.clearTimeout(initTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleCheck);
      window.removeEventListener('resize', scheduleCheck);
    };
  }, [selectedCategory, videos.length, firestoreVideos.length, sortMode]);

  // Pause inline preview if Documentary or another audio player starts
  useEffect(() => {
    const handleOtherMediaPlay = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source && detail.source !== 'home-preview') {
        setAutoPlayPreviewId(null);
      }
    };
    window.addEventListener('darshandhana-media-play', handleOtherMediaPlay);
    return () => window.removeEventListener('darshandhana-media-play', handleOtherMediaPlay);
  }, []);

  // All published videos shown at the VERY TOP of Home strictly from Firestore `videos` collection!
  const publishedTopVideos = [...firestoreVideos].sort((a, b) => {
    if (a.id === latestPublishedId) return -1;
    if (b.id === latestPublishedId) return 1;
    const aTs = Number(a.id.replace('upload-', '')) || 0;
    const bTs = Number(b.id.replace('upload-', '')) || 0;
    return bTs - aTs;
  });
  const publishedTopIdSet = new Set(publishedTopVideos.map((v) => v.id));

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

  // Group into pairs of 2 full videos -> 1 Local Ad Banner (exclude ones already spotlighted at top unless My Uploads filter)
  const feedVideos =
    selectedCategory === 'My Uploads'
      ? sortedVideos
      : sortedVideos.filter((v) => !publishedTopIdSet.has(v.id));

  const pairs: VideoItem[][] = [];
  for (let i = 0; i < feedVideos.length; i += 2) {
    pairs.push(feedVideos.slice(i, i + 2));
  }

  return (
    <div ref={feedContainerRef} className="w-full space-y-0 m-0 p-0">

      {/* LIVE SEARCH RESULTS PANEL (Instant YouTube + App Search when user searches from Top Bar!) */}
      {searchQuery.trim().length > 0 && (
        <section
          aria-label="Live Search Results"
          className="w-full bg-[#150A17] border-b border-white/15 px-3 sm:px-4 py-3.5 text-white space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Search className="w-4 h-4 text-[#FB7185] shrink-0" />
              <h2 className="font-display text-sm sm:text-base font-black truncate">
                Free Search: &ldquo;{searchQuery.trim()}&rdquo;
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-extrabold text-emerald-300 shrink-0">
                100% Pixabay · Free
              </span>
              {isSearchingLive && (
                <Loader2 className="w-4 h-4 animate-spin text-[#FB7185] shrink-0" />
              )}
            </div>
            {onClearSearch && (
              <button
                type="button"
                onClick={onClearSearch}
                className="h-7 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {isSearchingLive && liveSearchResults.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[0, 1, 2].map((n) => (
                <div key={n} className="aspect-video rounded-2xl bg-white/10 animate-pulse" />
              ))}
            </div>
          ) : liveSearchResults.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {liveSearchResults.map((item) => {
                return (
                  <article
                    key={item.id}
                    onClick={() => onWatchVideo(item)}
                    className="rounded-2xl overflow-hidden bg-white/5 border border-white/15 hover:border-[#FB7185]/60 transition-all cursor-pointer group"
                  >
                    <div className="relative aspect-video bg-black overflow-hidden">
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="w-12 h-12 rounded-full bg-[#E11D48]/95 flex items-center justify-center border-2 border-white shadow-xl">
                          <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                        </span>
                      </div>
                    </div>
                    <div className="p-2.5 space-y-2">
                      <div className="space-y-0.5">
                        <h3 className="font-display text-xs sm:text-sm font-extrabold text-white line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="text-[11px] font-semibold text-rose-200/80 truncate">
                          {item.channelName} · {item.publishedAt}
                        </p>
                      </div>
                      {onAddFreeMusic && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddFreeMusic(item);
                          }}
                          className="w-full h-8 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <Music className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {item.customMusicTitle
                              ? `🎵 ${item.customMusicTitle}`
                              : 'Add Free Music (Pixabay)'}
                          </span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-rose-200/80 py-2">
              Koi copyright-free result nahi mila — Nature, Drone, Folk Music, ya Shayari search karein.
            </p>
          )}
        </section>
      )}

      {/* NEWLY PUBLISHED VIDEOS RIGHT AT THE VERY TOP OF HOME SCREEN (Permanent · Full Edge-to-Edge) */}
      {publishedTopVideos.length > 0 && (
        <section aria-label="Published Videos" className="w-full m-0 p-0 bg-black">
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#4C0519] text-white">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span>Aapke Published Videos ({publishedTopVideos.length})</span>
            </div>
            <span className="text-[11px] font-bold text-emerald-300">Permanent · Live</span>
          </div>
          {publishedTopVideos.map((video) => {
            const isLiked = likedIds.has(video.id);
            const isDisliked = Boolean(dislikedIds?.has(video.id));
            const displayLikes = Math.max(0, video.likes);
            const displayDislikes = Math.max(0, video.dislikes || 0);
            const isAutoPreview = autoPlayPreviewId === video.id && Boolean(video.videoUrl);

            return (
              <article
                key={video.id}
                data-feed-video-id={video.id}
                className="w-full m-0 p-0 rounded-none overflow-hidden bg-black border-0"
              >
                <div
                  onClick={() => onWatchVideo(video)}
                  className="relative min-h-[280px] sm:min-h-[420px] aspect-[4/3] sm:aspect-video w-full m-0 p-0 rounded-none overflow-hidden bg-black group cursor-pointer"
                >
                  {isAutoPreview && video.videoUrl ? (
                    <HomeAutoPreviewMedia
                      video={video}
                      muted={previewMuted}
                      fitClass="object-contain"
                      onAutoplayBlocked={() => setPreviewMuted(true)}
                      onRequestUnmute={() => {
                        userManuallyMutedRef.current = false;
                        setPreviewMuted(false);
                      }}
                    />
                  ) : video.thumbnail && !video.thumbnail.includes('video_village_dance') ? (
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : video.videoUrl ? (
                    <video
                      src={
                        video.videoUrl.startsWith('blob:') || video.videoUrl.includes('#')
                          ? video.videoUrl
                          : `${video.videoUrl}#t=0.2`
                      }
                      muted
                      playsInline
                      preload="metadata"
                      controlsList="nodownload"
                      disablePictureInPicture
                      onContextMenu={(e) => e.preventDefault()}
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#1f060e] via-black to-[#3b0a1b] flex items-center justify-center p-6 text-center">
                      <span className="text-xs font-bold text-rose-200/80">
                        {video.title}
                      </span>
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/25 pointer-events-none"
                  />
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#E11D48] text-white text-[11px] font-extrabold shadow-md">
                      {isAutoPreview ? 'AUTO-PLAY · TOUCH FOR PLAY MODE' : `PUBLISHED (${video.format === 'short' ? 'Short' : 'Video'})`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isAutoPreview && (
                        <button
                          type="button"
                          data-preview-mute-toggle="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            ensureMobileAudioSession();
                            setPreviewMuted((m) => {
                              const next = !m;
                              userManuallyMutedRef.current = next;
                              return next;
                            });
                          }}
                          aria-label={previewMuted ? 'Unmute preview' : 'Mute preview'}
                          className="w-8 h-8 rounded-lg bg-black/75 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                        >
                          {previewMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                        </button>
                      )}
                      <span className="font-mono-num text-[11px] font-bold text-white bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                        {video.durationLabel} · {formatCompactCount(video.views)} views
                      </span>
                      {isOwnerAuthenticated && onModerateVideo && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onModerateVideo(video.id, 'approved');
                            }}
                            title="Approve Video / अप्रूव"
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shadow"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onModerateVideo(video.id, 'rejected', 'Rejected by Owner');
                            }}
                            title="Reject Video / रिजेक्ट"
                            className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shadow"
                          >
                            <Ban className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                      {onDeleteVideo && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteVideo(video.id);
                          }}
                          aria-label={`Delete ${video.title}`}
                          title="Delete video"
                          className="w-7 h-7 rounded-lg bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {!isAutoPreview && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="w-16 h-16 rounded-full bg-[#E11D48]/95 text-white shadow-2xl flex items-center justify-center">
                        <Play className="w-7 h-7 fill-white ml-1" />
                      </span>
                    </div>
                  )}

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-2.5 bottom-3 flex flex-col items-center gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleLike(video.id)}
                      className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[42px] justify-center text-white cursor-pointer"
                    >
                      <Heart
                        className={`w-6 h-6 drop-shadow ${
                          isLiked ? 'fill-[#FB7185] text-[#FB7185]' : 'fill-white/90 text-white'
                        }`}
                      />
                      <span className="font-mono-num text-[11px] font-bold drop-shadow">
                        {formatCompactCount(displayLikes)}
                      </span>
                    </button>
                    {onToggleDislike && (
                      <button
                        type="button"
                        onClick={() => onToggleDislike(video.id)}
                        aria-label={isDisliked ? 'Remove dislike' : 'Dislike video'}
                        className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[38px] justify-center text-white cursor-pointer"
                      >
                        <ThumbsDown
                          className={`w-5 h-5 drop-shadow ${
                            isDisliked ? 'fill-rose-400 text-rose-400' : 'text-white'
                          }`}
                        />
                        <span className="font-mono-num text-[10px] font-bold drop-shadow">
                          {formatCompactCount(displayDislikes)}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenComments(video)}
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
                      className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[42px] justify-center text-white cursor-pointer"
                    >
                      <Share2 className="w-5 h-5 text-white drop-shadow" />
                      <span className="text-[11px] font-bold drop-shadow">Share</span>
                    </button>
                  </div>

                  <div className="absolute left-3 right-16 bottom-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="font-display text-sm sm:text-base font-extrabold text-white drop-shadow truncate">
                        {video.title}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSubscribe(video.handle);
                        }}
                        aria-label="Subscribe channel"
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 cursor-pointer shadow transition-colors ${
                          subscribedHandles.has(video.handle)
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                        }`}
                      >
                        {subscribedHandles.has(video.handle) ? 'Sub ✓' : 'Subscribe'}
                      </button>
                    </div>
                    <p className="text-xs text-rose-50/95 line-clamp-2 drop-shadow mt-0.5">
                      {video.handle} · {video.caption}
                    </p>
                  </div>
                </div>
                {onAddFreeMusic && (
                  <div className="px-3 py-2 bg-[#0B1612] border-b border-white/10 flex items-center justify-between gap-2 text-white">
                    <span className="text-[11px] font-bold text-emerald-200 truncate">
                      {video.customMusicTitle
                        ? `🎵 ${video.customMusicTitle}`
                        : 'Free Copyright-Free Music · Pixabay'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddFreeMusic(video)}
                      className="h-7 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer shadow"
                    >
                      <Music className="w-3.5 h-3.5" />
                      <span>{video.customMusicTitle ? 'Change Music' : 'Add Free Music'}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* 4 COPYRIGHT-FREE HOME SECTIONS: Short Video, Free Cinema, Nature & Tech, Poet / Shayari */}
      <HomeYouTubeHub
        uiVisible={uiVisible}
        activeSection={activeHubSection}
        activeVideoId={null}
        prefetchedSections={prefetchedYouTubeSections}
        videoMusicOverrides={videoMusicOverrides}
        onAddFreeMusic={onAddFreeMusic}
        onToast={onToast}
        onSelectSection={(sec) => {
          setActiveHubSection(sec);
          if (sec === 'none') {
            if (
              selectedCategory === 'Short Video' ||
              selectedCategory === 'Free Cinema' ||
              selectedCategory === 'Space Knowledge' ||
              selectedCategory === 'Space History' ||
              selectedCategory === 'Space & History' ||
              selectedCategory === 'Nature & Tech' ||
              selectedCategory === 'Gautam Buddha' ||
              selectedCategory === 'Poet / Shayari'
            ) {
              onSelectCategory('All');
            }
          }
        }}
        onPlayVideo={(vid) => {
          onWatchVideo(vid);
        }}
      />

      {/* Category Scroller + Sort Mode Bar (hides cleanly on 1-tap!) */}
      <div
        aria-hidden={!uiVisible}
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 bg-[#FFF5F7] transition-all duration-200 ${
          uiVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-2 pointer-events-none h-0 py-0 overflow-hidden'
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

      {/* Dedicated Full Sections for Wallpapers & Motivational Quotes */}
      {selectedCategory === 'Wallpapers' ? (
        <div className="px-3 py-3">
          <WallpapersView initialMode="wallpapers" onToast={onToast} />
        </div>
      ) : selectedCategory === 'Motivational Quotes' ? (
        <div className="px-3 py-3">
          <WallpapersView initialMode="quotes" onToast={onToast} />
        </div>
      ) : (
        <>
          {/* Inside Home -> All, showcase Live Discover News, Jharkhand Shops, Wallpapers & Motivational Quotes */}
          {selectedCategory === 'All' && (
            <>
              <AllDiscoverNewsShowcase
                articles={discoverNews}
                updatedAt={discoverNewsUpdatedAt}
                onOpenNewsTab={() => (onOpenNewsTab ? onOpenNewsTab() : onSelectCategory('All'))}
                onToast={onToast}
              />
              <AllJharkhandShopsShowcase
                shopAds={shopAds}
                onOpenShopSection={() => (onOpenShopSection ? onOpenShopSection() : onOpenGiveaway())}
              />
              <AllHomeExtrasShowcase
                onOpenWallpapers={() => onSelectCategory('Wallpapers')}
                onOpenQuotes={() => onSelectCategory('Motivational Quotes')}
                onToast={onToast}
              />
            </>
          )}

          {/* Main Layout: Full Edge-to-Edge Videos Feed + Right Companion Panel (Desktop xl+) */}
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px] gap-0 xl:gap-5 items-start">
            {/* FULL EDGE-TO-EDGE VIDEO COLUMN — 0px Left/Right Gap, 0px Gap Between Two Videos! */}
            <div className="w-full space-y-0 m-0 p-0">

              {sortedVideos.length === 0 ? (
                publishedTopVideos.length === 0 || selectedCategory !== 'All' ? (
                  <div className="bg-[#FFF5F7] p-8 text-center">
                    <h3 className="font-display text-lg font-bold text-[#4C0519]">
                      {selectedCategory === 'All'
                        ? 'Abhi koi uploaded video nahi hai'
                        : `No videos found in ${selectedCategory}`}
                    </h3>
                    <p className="text-sm text-[#881337] mt-1">
                      Naya video upload karne ke liye niche Create (+) tab par tap karein.
                    </p>
                  </div>
                ) : null
              ) : (
            pairs.map((pair, pairIdx) => {
              const ad = ads[pairIdx % ads.length];
              return (
                <Fragment key={pair[0]?.id ?? pairIdx}>
                  {pair.map((video) => {
                    const isLiked = likedIds.has(video.id);
                    const isDisliked = Boolean(dislikedIds?.has(video.id));
                    const displayLikes = Math.max(0, video.likes);
                    const displayDislikes = Math.max(0, video.dislikes || 0);
                    const isAutoPreview = autoPlayPreviewId === video.id && Boolean(video.videoUrl);

                    return (
                      <article
                        key={video.id}
                        data-feed-video-id={video.id}
                        className="w-full m-0 p-0 rounded-none overflow-hidden bg-black border-0"
                      >
                        {/* Full Edge-to-Edge Wall-to-Wall Video (Auto-Plays on Scroll, Touch opens Fixed YouTube Play Mode!) */}
                        <div
                          onClick={() => onWatchVideo(video)}
                          className="relative min-h-[280px] sm:min-h-[420px] aspect-[4/3] sm:aspect-video w-full m-0 p-0 rounded-none overflow-hidden bg-black group cursor-pointer"
                        >
                            {isAutoPreview && video.videoUrl ? (
                              <HomeAutoPreviewMedia
                                video={video}
                                muted={previewMuted}
                                fitClass="object-cover"
                                onAutoplayBlocked={() => setPreviewMuted(true)}
                                onRequestUnmute={() => {
                                  userManuallyMutedRef.current = false;
                                  setPreviewMuted(false);
                                }}
                              />
                            ) : video.thumbnail ? (
                              <img
                                src={video.thumbnail}
                                alt={video.title}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                                  if (fallback) fallback.style.display = 'flex';
                                }}
                                className={`w-full h-full ${
                                  video.mediaKind === 'card' || video.mediaKind === 'moment'
                                    ? 'object-contain bg-gradient-to-br from-[#3B0615] via-[#7E1D53] to-[#3B0764]'
                                    : 'object-cover'
                                } transition-transform duration-500 group-hover:scale-[1.03]`}
                              />
                            ) : null}

                            {/* Never-blank fallback screen if thumbnail is empty or fails to load */}
                            {!isAutoPreview && (
                              <div
                                style={{ display: video.thumbnail ? 'none' : 'flex' }}
                                className="absolute inset-0 bg-gradient-to-br from-[#BE123C] via-[#9333EA] to-[#F59E0B] flex-col items-center justify-center p-6 text-center text-white"
                              >
                                <span className="px-3 py-1 rounded-full bg-black/35 text-amber-200 text-[11px] font-extrabold uppercase tracking-wider mb-2">
                                  {video.mediaKind === 'card'
                                    ? 'Royal Card'
                                    : video.mediaKind === 'moment'
                                      ? 'Original Moment'
                                      : video.mediaKind === 'audio'
                                        ? 'Audio / Dhun'
                                        : video.category || 'DarshanDhana'}
                                </span>
                                <h3 className="font-display text-lg sm:text-2xl font-extrabold leading-snug drop-shadow max-w-md line-clamp-3">
                                  {video.title}
                                </h3>
                                {video.caption && video.caption !== video.title && (
                                  <p className="text-xs sm:text-sm text-white/90 mt-1.5 max-w-md line-clamp-2 drop-shadow">
                                    {video.caption}
                                  </p>
                                )}
                              </div>
                            )}

                            <div
                              aria-hidden="true"
                              className={`absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/25 pointer-events-none transition-opacity duration-200 ${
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
                              <span
                                className={`font-mono-num text-[11px] font-bold text-white backdrop-blur-sm px-2.5 py-1 rounded-lg ${
                                  isAutoPreview
                                    ? 'bg-[#E11D48]/95'
                                    : video.mediaKind === 'audio'
                                      ? 'bg-purple-700/95'
                                      : video.mediaKind === 'card'
                                        ? 'bg-amber-600/95'
                                        : video.mediaKind === 'moment'
                                          ? 'bg-pink-600/95'
                                          : video.id.startsWith('pxb-song-')
                                            ? 'bg-purple-600/95'
                                            : video.id.startsWith('pxb-shorts-')
                                              ? 'bg-rose-600/95'
                                              : video.id.startsWith('pxb-movie_trailers-')
                                                ? 'bg-fuchsia-700/95'
                                                : video.id.startsWith('pxb-all_trailers-')
                                                  ? 'bg-blue-600/95'
                                                  : video.id.startsWith('pxb-shayari-')
                                                    ? 'bg-amber-600/95'
                                                    : 'bg-emerald-700/85'
                                }`}
                              >
                                {isAutoPreview
                                  ? video.format === 'short'
                                    ? 'SHORT · AUTO-PLAY'
                                    : 'AUTO-PLAY · TOUCH FOR PLAY MODE'
                                  : video.mediaKind === 'audio'
                                    ? `AUDIO / DHUN${video.language ? ` · ${video.language}` : ''}`
                                    : video.mediaKind === 'card'
                                      ? `ROYAL CARD${video.language ? ` · ${video.language}` : ''}`
                                      : video.mediaKind === 'moment'
                                        ? `MOMENT${video.language ? ` · ${video.language}` : ''}`
                                        : video.format === 'short'
                                          ? `SHORT · ${video.durationLabel} · ${video.channelName}`
                                          : video.id.startsWith('pxb-song-')
                                            ? `FREE MUSIC · ${video.channelName}`
                                            : video.id.startsWith('pxb-shorts-')
                                              ? `PIXABAY FREE · ${video.channelName}`
                                              : video.id.startsWith('pxb-movie_trailers-')
                                                ? `FREE CINEMA · ${video.channelName}`
                                                : video.id.startsWith('pxb-all_trailers-')
                                                  ? `NATURE & TECH · ${video.channelName}`
                                                  : video.id.startsWith('pxb-shayari-')
                                                    ? `FREE SHAYARI · ${video.channelName}`
                                                    : `${video.category}${video.language ? ` · ${video.language}` : ''} · ${video.durationLabel}`}
                              </span>

                              <div className="flex items-center gap-1.5">
                                {isAutoPreview && (
                                  <button
                                    type="button"
                                    data-preview-mute-toggle="true"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      ensureMobileAudioSession();
                                      setPreviewMuted((m) => {
                                        const next = !m;
                                        userManuallyMutedRef.current = next;
                                        return next;
                                      });
                                    }}
                                    aria-label={previewMuted ? 'Unmute preview' : 'Mute preview'}
                                    className="w-8 h-8 rounded-lg bg-black/75 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                                  >
                                    {previewMuted ? (
                                      <VolumeX className="w-4 h-4" />
                                    ) : (
                                      <Volume2 className="w-4 h-4 text-emerald-400" />
                                    )}
                                  </button>
                                )}
                                <span className="font-mono-num text-[11px] font-bold text-rose-100 bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                                  {video.id.startsWith('pxb-')
                                    ? video.publishedAt
                                    : `${formatCompactCount(video.views)} views`}
                                </span>
                                {isOwnerAuthenticated && onModerateVideo && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onModerateVideo(video.id, 'approved');
                                      }}
                                      title="Approve Video / अप्रूव"
                                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shadow"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span className="hidden sm:inline">Approve</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onModerateVideo(video.id, 'rejected', 'Rejected by Owner');
                                      }}
                                      title="Reject Video / रिजेक्ट"
                                      className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shadow"
                                    >
                                      <Ban className="w-3 h-3" />
                                      <span className="hidden sm:inline">Reject</span>
                                    </button>
                                  </>
                                )}
                                {((video.id.startsWith('upload-') ||
                                  (currentUserUid && video.ownerUid === currentUserUid)) &&
                                  onEditOwnVideo) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onEditOwnVideo(video);
                                    }}
                                    title="Edit your upload"
                                    className="px-2 py-1 rounded-lg bg-white/90 hover:bg-white text-[#4C0519] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shadow"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    <span className="hidden sm:inline">Edit</span>
                                  </button>
                                )}
                                {((isOwnerAuthenticated && onDeleteVideo) ||
                                  ((video.id.startsWith('upload-') ||
                                    (currentUserUid && video.ownerUid === currentUserUid)) &&
                                    onDeleteOwnVideo)) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (
                                        (video.id.startsWith('upload-') ||
                                          (currentUserUid && video.ownerUid === currentUserUid)) &&
                                        onDeleteOwnVideo
                                      ) {
                                        onDeleteOwnVideo(video.id);
                                      } else if (isOwnerAuthenticated && onDeleteVideo) {
                                        onDeleteVideo(video.id);
                                      }
                                    }}
                                    title="Delete / हटाएं"
                                    className="w-7 h-7 rounded-lg bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center cursor-pointer shadow"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Center Play Button (shown when paused/poster; tapping opens Fixed Play Mode!) */}
                            {!isAutoPreview && (
                              <div
                                aria-hidden={!uiVisible}
                                className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-all duration-200 ${
                                  uiVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
                                }`}
                              >
                                <span className="w-14 h-14 rounded-full bg-[#E11D48]/92 text-white shadow-xl backdrop-blur-sm flex items-center justify-center">
                                  <Play className="w-6 h-6 fill-white ml-0.5" />
                                </span>
                              </div>
                            )}

                            {/* Right-side Like / Comment / Share Action Stack (hides on 1-tap!) */}
                            <div
                              aria-hidden={!uiVisible}
                              onClick={(e) => e.stopPropagation()}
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

                              {onToggleDislike && (
                                <button
                                  type="button"
                                  onClick={() => onToggleDislike(video.id)}
                                  aria-label={isDisliked ? 'Remove dislike' : 'Dislike video'}
                                  className="flex flex-col items-center gap-0.5 min-w-[44px] min-h-[38px] justify-center text-white cursor-pointer"
                                >
                                  <ThumbsDown
                                    className={`w-5 h-5 drop-shadow ${
                                      isDisliked ? 'fill-rose-400 text-rose-400' : 'text-white'
                                    }`}
                                  />
                                  <span className="font-mono-num text-[10px] font-bold drop-shadow">
                                    {formatCompactCount(displayDislikes)}
                                  </span>
                                </button>
                              )}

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
                                onClick={() => onToggleSubscribe(video.handle)}
                                aria-label="Subscribe channel"
                                className={`flex flex-col items-center gap-0.5 min-w-[44px] min-h-[42px] justify-center cursor-pointer ${
                                  subscribedHandles.has(video.handle) ? 'text-amber-300' : 'text-white'
                                }`}
                              >
                                <UserPlus className="w-5 h-5 drop-shadow" />
                                <span className="text-[10px] font-extrabold drop-shadow">
                                  {subscribedHandles.has(video.handle) ? 'Sub ✓' : 'Sub'}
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
                                      {video.id.startsWith('pxb-')
                                        ? `${video.channelName} · ${video.publishedAt}`
                                        : `${formatCompactCount(video.views)} views · ${formatCompactCount(displayLikes)} likes · ${formatCompactCount(video.subscribers)} subs`}
                                    </span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-rose-50/95 line-clamp-2 drop-shadow mt-0.5">
                                    {video.caption}
                                  </p>
                                  {(video.language || video.country) && (
                                    <div className="flex flex-wrap items-center gap-1 mt-1">
                                      {video.language && (
                                        <span className="px-1.5 py-0.5 rounded bg-black/55 text-[10px] font-bold text-amber-200">
                                          {video.language}
                                        </span>
                                      )}
                                      {video.country && (
                                        <span className="px-1.5 py-0.5 rounded bg-black/55 text-[10px] font-bold text-emerald-200">
                                          {video.city ? `${video.city}, ` : ''}{video.country}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Green "Add Free Music" Button Strip directly below EVERY Home feed video */}
                          {onAddFreeMusic && (
                            <div className="px-3 py-2 bg-[#0B1612] border-b border-white/10 flex items-center justify-between gap-2 text-white">
                              <span className="text-[11px] font-bold text-emerald-200 truncate">
                                {video.customMusicTitle
                                  ? `🎵 Pixabay Music: ${video.customMusicTitle}`
                                  : 'Pixabay Free Music · No Copyright'}
                              </span>
                              <button
                                type="button"
                                onClick={() => onAddFreeMusic(video)}
                                className="h-7 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer shadow"
                              >
                                <Music className="w-3.5 h-3.5" />
                                <span>{video.customMusicTitle ? 'Change Music' : 'Add Free Music'}</span>
                              </button>
                            </div>
                          )}
                      </article>
                    );
                  })}
                  {/* 7 Ajuba Darshan Auto-Sliding Banner RIGHT IN THE MIDDLE ("beach me") of Home -> All */}
                  {selectedCategory === 'All' && pairIdx === 0 && (
                    <SevenWondersBanner onToast={onToast} />
                  )}
                </Fragment>
              );
            })
          )}
          {selectedCategory === 'All' && sortedVideos.length === 0 && (
            <SevenWondersBanner onToast={onToast} />
          )}
        </div>

        {/* Monthly Giveaway Top 3 & Earning Rules Card */}
        <aside
          aria-hidden={!uiVisible}
          className={`space-y-3 px-3 py-3 xl:px-0 xl:py-0 transition-all duration-200 ${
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
              Active original creators ke liye community recognition — rewards are not guaranteed.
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
              Reward Points Guide
            </h3>
            <p className="text-xs text-[#7A1B35] leading-relaxed">
              Users can earn reward points by completing tasks, rewards are not guaranteed.
            </p>
            <div className="space-y-1 text-xs font-bold text-[#4C0519] font-mono-num pt-1">
              <div>• Original content &amp; genuine tasks earn points</div>
              <div>• Rewards are optional &amp; not guaranteed income</div>
              <div>• Live Views, Likes &amp; Subscribers on each channel</div>
            </div>
          </div>
        </aside>
      </div>
        </>
      )}
    </div>
  );
}
