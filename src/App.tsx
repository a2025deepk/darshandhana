import { useCallback, useEffect, useMemo, useState } from 'react';
import { CommentsDrawer } from './components/CommentsDrawer';
import { CreateView } from './components/CreateView';
import { HomeFeed } from './components/HomeFeed';
import { NavigationChrome } from './components/NavigationChrome';
import { OwnerPanel } from './components/OwnerPanel';
import { ProfileView } from './components/ProfileView';
import { ShareModal } from './components/ShareModal';
import { ShopView } from './components/ShopView';
import { ShortsFeed } from './components/ShortsFeed';
import { TopBar } from './components/TopBar';
import { WatchView } from './components/WatchView';
import { WeatherModal } from './components/WeatherModal';
import {
  DEFAULT_WEATHER,
  INITIAL_CHANNELS,
  INITIAL_VIDEOS,
  LOCAL_ADS,
} from './data/initialData';
import { useImmersiveTouch } from './hooks/useImmersiveTouch';
import {
  ClaimedOffer,
  CreatorChannel,
  GiveawayRecord,
  LocalAd,
  ModerationStatus,
  TabId,
  VideoItem,
  WeatherState,
} from './types';

const STORAGE_KEYS = {
  weather: 'darshandhana_weather_v2',
  coins: 'darshandhana_coins_v2',
  likes: 'darshandhana_likes_v2',
  subs: 'darshandhana_subs_v2',
  saved: 'darshandhana_saved_v2',
  claimed: 'darshandhana_claimed_v2',
  channels: 'darshandhana_channels_v2',
  giveaways: 'darshandhana_giveaways_v2',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [watchingVideoId, setWatchingVideoId] = useState<string | null>(null);
  const [viewingChannelHandle, setViewingChannelHandle] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [videos, setVideos] = useState<VideoItem[]>(INITIAL_VIDEOS);
  const [channels, setChannels] = useState<CreatorChannel[]>(() =>
    readJson<CreatorChannel[]>(STORAGE_KEYS.channels, INITIAL_CHANNELS)
  );
  const [activeChannelId, setActiveChannelId] = useState<string>('ch-user-default');
  const [coins, setCoins] = useState<number>(() =>
    readJson<number>(STORAGE_KEYS.coins, 1250)
  );
  const [weather, setWeather] = useState<WeatherState>(() =>
    readJson<WeatherState>(STORAGE_KEYS.weather, DEFAULT_WEATHER)
  );
  const [likedIds, setLikedIds] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.likes, []))
  );
  const [subscribedHandles, setSubscribedHandles] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.subs, ['@rohan_village']))
  );
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.saved, []))
  );
  const [claimedOffers, setClaimedOffers] = useState<ClaimedOffer[]>(() =>
    readJson<ClaimedOffer[]>(STORAGE_KEYS.claimed, [])
  );
  const [giveawayHistory, setGiveawayHistory] = useState<GiveawayRecord[]>(() =>
    readJson<GiveawayRecord[]>(STORAGE_KEYS.giveaways, [])
  );

  // Modals / Drawers
  const [weatherModalOpen, setWeatherModalOpen] = useState(false);
  const [commentVideoId, setCommentVideoId] = useState<string | null>(null);
  const [shareVideo, setShareVideo] = useState<VideoItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const modalOpen = weatherModalOpen || commentVideoId !== null || shareVideo !== null;

  // Core 1-tap hide all buttons, 2-tap restore all buttons (video stays playing!)
  const { uiVisible, feedback, screenTouchProps } = useImmersiveTouch({ modalOpen });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.weather, JSON.stringify(weather));
      window.localStorage.setItem(STORAGE_KEYS.coins, JSON.stringify(coins));
      window.localStorage.setItem(STORAGE_KEYS.likes, JSON.stringify(Array.from(likedIds)));
      window.localStorage.setItem(
        STORAGE_KEYS.subs,
        JSON.stringify(Array.from(subscribedHandles))
      );
      window.localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(Array.from(savedIds)));
      window.localStorage.setItem(STORAGE_KEYS.claimed, JSON.stringify(claimedOffers));
      window.localStorage.setItem(STORAGE_KEYS.channels, JSON.stringify(channels));
      window.localStorage.setItem(STORAGE_KEYS.giveaways, JSON.stringify(giveawayHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    weather,
    coins,
    likedIds,
    subscribedHandles,
    savedIds,
    claimedOffers,
    channels,
    giveawayHistory,
  ]);

  const approvedVideos = useMemo(
    () => videos.filter((v) => v.moderationStatus !== 'rejected'),
    [videos]
  );

  const fullVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedVideos.filter((v) => {
      if (v.format !== 'full') return false;
      if (selectedCategory === 'My Uploads' && !v.id.startsWith('upload-')) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'My Uploads' &&
        v.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.handle.toLowerCase().includes(q) ||
        v.channelName.toLowerCase().includes(q) ||
        v.caption.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
      );
    });
  }, [approvedVideos, selectedCategory, searchQuery]);

  const shortVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedVideos.filter((v) => {
      if (v.format !== 'short') return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.handle.toLowerCase().includes(q) ||
        v.caption.toLowerCase().includes(q)
      );
    });
  }, [approvedVideos, searchQuery]);

  const userChannels = useMemo(
    () => channels.filter((c) => c.isUserOwned),
    [channels]
  );

  const watchingVideo = useMemo(
    () => approvedVideos.find((v) => v.id === watchingVideoId) ?? null,
    [approvedVideos, watchingVideoId]
  );

  const commentVideo = useMemo(
    () => videos.find((v) => v.id === commentVideoId) ?? null,
    [videos, commentVideoId]
  );

  const handleToggleLike = useCallback((videoId: string) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(videoId)) next.delete(videoId);
      else next.add(videoId);
      return next;
    });
  }, []);

  const handleToggleSubscribe = useCallback(
    (handle: string) => {
      setSubscribedHandles((prev) => {
        const next = new Set(prev);
        if (next.has(handle)) {
          next.delete(handle);
          showToast(`Unsubscribed from ${handle}`);
        } else {
          next.add(handle);
          showToast(`Subscribed to ${handle}`);
        }
        return next;
      });
    },
    [showToast]
  );

  const handleToggleSave = useCallback(
    (videoId: string) => {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(videoId)) {
          next.delete(videoId);
          showToast('Removed from Saved Watchlist');
        } else {
          next.add(videoId);
          showToast('Saved to Watchlist');
        }
        return next;
      });
    },
    [showToast]
  );

  const handleAddComment = useCallback(
    (videoId: string, text: string) => {
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? {
                ...v,
                comments: [
                  {
                    id: `c-${Date.now()}`,
                    author: 'You',
                    handle: '@darshandhana_you',
                    text,
                    timeAgo: 'Just now',
                    likes: 1,
                  },
                  ...v.comments,
                ],
              }
            : v
        )
      );
      showToast('Comment posted');
    },
    [showToast]
  );

  const handleCoinEarned = useCallback(
    (_videoId: string, amount: number) => {
      setCoins((c) => c + amount);
      showToast(`+${amount} DarshanDhana Coins earned!`);
    },
    [showToast]
  );

  const handlePublishVideo = useCallback(
    (newVideo: VideoItem) => {
      setVideos((prev) => [newVideo, ...prev]);
      setCoins((c) => c + 50);
      setWatchingVideoId(null);
      setActiveTab(newVideo.format === 'short' ? 'shorts' : 'home');
      setSelectedCategory('All');
      showToast(
        `${newVideo.format === 'short' ? '9:16 Short' : '16:9 Full Video'} published! +50 Coins`
      );
    },
    [showToast]
  );

  const handlePolicyViolation = useCallback(
    (channelHandle: string, reason: string) => {
      setChannels((prev) =>
        prev.map((ch) =>
          ch.handle === channelHandle
            ? { ...ch, warnings: ch.warnings + 1, suspended: ch.warnings + 1 >= 3 }
            : ch
        )
      );
      showToast(reason);
    },
    [showToast]
  );

  const handleCreateChannel = useCallback(
    (channel: CreatorChannel) => {
      setChannels((prev) => [channel, ...prev]);
      setActiveChannelId(channel.id);
      setViewingChannelHandle(null);
      showToast(`Separate channel "${channel.name}" created!`);
    },
    [showToast]
  );

  const handleModerateVideo = useCallback(
    (videoId: string, status: ModerationStatus, reason?: string) => {
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? {
                ...v,
                moderationStatus: status,
                moderationReason: status === 'approved' ? undefined : reason,
              }
            : v
        )
      );
      if (status === 'rejected' && watchingVideoId === videoId) {
        setWatchingVideoId(null);
      }
      showToast(
        status === 'approved'
          ? 'Video approved & live'
          : status === 'warning'
            ? 'Policy warning issued to creator'
            : `Video rejected & removed (${reason ?? 'Policy'})`
      );
    },
    [watchingVideoId, showToast]
  );

  const handleTogglePinVideo = useCallback((videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === videoId ? { ...v, pinnedTop: !v.pinnedTop } : v))
    );
  }, []);

  const handleDeleteVideo = useCallback(
    (videoId: string) => {
      setVideos((prev) => prev.filter((v) => v.id !== videoId));
      if (watchingVideoId === videoId) setWatchingVideoId(null);
      showToast('Video deleted permanently');
    },
    [watchingVideoId, showToast]
  );

  const handleWarnChannel = useCallback(
    (handle: string) => {
      setChannels((prev) =>
        prev.map((ch) =>
          ch.handle === handle ? { ...ch, warnings: ch.warnings + 1 } : ch
        )
      );
      showToast(`Warning added to ${handle}`);
    },
    [showToast]
  );

  const handleToggleSuspendChannel = useCallback(
    (handle: string) => {
      setChannels((prev) =>
        prev.map((ch) =>
          ch.handle === handle ? { ...ch, suspended: !ch.suspended } : ch
        )
      );
      showToast(`Updated posting access for ${handle}`);
    },
    [showToast]
  );

  const handleDeclareMonthlyGiveaway = useCallback(() => {
    const totals = new Map<string, { handle: string; channelName: string; views: number }>();
    for (const v of approvedVideos) {
      const prev = totals.get(v.handle);
      if (prev) prev.views += v.views;
      else totals.set(v.handle, { handle: v.handle, channelName: v.channelName, views: v.views });
    }
    const top3 = Array.from(totals.values())
      .sort((a, b) => b.views - a.views)
      .slice(0, 3);

    if (top3.length === 0) return;

    const prizes = ['₹5,000 + Gold Crown', '₹2,500 + Silver Crown', '₹1,000 + Bronze Crown'];
    const now = new Date();
    const monthLabel = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const record: GiveawayRecord = {
      monthLabel,
      declaredAt: now.toLocaleDateString('en-IN'),
      winners: top3.map((item, i) => ({
        rank: (i + 1) as 1 | 2 | 3,
        handle: item.handle,
        channelName: item.channelName,
        views: item.views,
        prize: prizes[i],
      })),
    };
    setGiveawayHistory((prev) => [record, ...prev]);
    showToast(`Monthly Giveaway winners declared for ${monthLabel}!`);
  }, [approvedVideos, showToast]);

  const handleClaimOffer = useCallback(
    (ad: LocalAd) => {
      if (coins < ad.coinCost) {
        showToast(`Need ${ad.coinCost - coins} more coins to redeem ${ad.brand}`);
        return;
      }
      setCoins((c) => c - ad.coinCost);
      const claim: ClaimedOffer = {
        id: `claim-${Date.now()}`,
        adId: ad.id,
        brand: ad.brand,
        city: weather.city,
        couponCode: ad.couponCode,
        claimedAt: 'Just now',
      };
      setClaimedOffers((prev) => [claim, ...prev]);
      showToast(`Coupon ${ad.couponCode} unlocked for ${ad.brand} (${weather.city})!`);
    },
    [coins, weather.city, showToast]
  );

  const handleAdAction = useCallback(
    (ad: LocalAd) => {
      setWatchingVideoId(null);
      setActiveTab('shop');
      showToast(`Viewing ${ad.brand} deal for ${weather.city}`);
    },
    [weather.city, showToast]
  );

  const handleWatchVideo = useCallback((video: VideoItem) => {
    if (video.format === 'short') {
      setWatchingVideoId(null);
      setActiveTab('shorts');
      return;
    }
    setWatchingVideoId(video.id);
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenChannel = useCallback((handle: string) => {
    setViewingChannelHandle(handle);
    setWatchingVideoId(null);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    setWatchingVideoId(null);
    if (tab !== 'profile') setViewingChannelHandle(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div
      {...screenTouchProps}
      className="darshan-canvas-bg min-h-screen w-full text-[#4C0519] relative overflow-x-hidden"
    >
      {/* Top Bar: DarshanDhana Brand, Search, Owner Panel, Coins, Manual City Weather */}
      <TopBar
        uiVisible={uiVisible}
        coins={coins}
        weather={weather}
        searchQuery={searchQuery}
        isOwnerActive={activeTab === 'owner'}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (watchingVideoId) setWatchingVideoId(null);
        }}
        onOpenWeather={() => setWeatherModalOpen(true)}
        onOpenShop={() => handleSelectTab('shop')}
        onOpenOwner={() => handleSelectTab('owner')}
        onGoHome={() => handleSelectTab('home')}
      />

      {/* Responsive Bottom Tab Bar (mobile/tablet) + Left Rail (desktop) */}
      <NavigationChrome
        activeTab={activeTab}
        uiVisible={uiVisible}
        onSelectTab={handleSelectTab}
      />

      {/* Main Content Stage — videos stay uniform width & keep playing when buttons hide */}
      <main
        className={`mx-auto max-w-7xl px-3 sm:px-6 lg:pl-64 transition-all duration-200 ${
          uiVisible ? 'pt-20 pb-24 lg:pb-10' : 'pt-4 pb-6 lg:pl-6'
        }`}
      >
        {watchingVideo ? (
          <WatchView
            video={watchingVideo}
            relatedVideos={approvedVideos.filter(
              (v) => v.format === 'full' && v.id !== watchingVideo.id
            )}
            ad={LOCAL_ADS[0]}
            city={weather.city}
            uiVisible={uiVisible}
            isLiked={likedIds.has(watchingVideo.id)}
            isSubscribed={subscribedHandles.has(watchingVideo.handle)}
            isSaved={savedIds.has(watchingVideo.id)}
            onBack={() => setWatchingVideoId(null)}
            onSelectVideo={handleWatchVideo}
            onOpenChannel={handleOpenChannel}
            onToggleLike={handleToggleLike}
            onToggleSubscribe={handleToggleSubscribe}
            onToggleSave={handleToggleSave}
            onAddComment={handleAddComment}
            onShare={setShareVideo}
            onAdAction={handleAdAction}
            onCoinEarned={handleCoinEarned}
          />
        ) : activeTab === 'home' ? (
          <HomeFeed
            videos={fullVideos}
            allApprovedVideos={approvedVideos}
            ads={LOCAL_ADS}
            city={weather.city}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            likedIds={likedIds}
            uiVisible={uiVisible}
            onWatchVideo={handleWatchVideo}
            onToggleLike={handleToggleLike}
            onOpenComments={(v) => setCommentVideoId(v.id)}
            onShareVideo={setShareVideo}
            onAdAction={handleAdAction}
            onCoinEarned={handleCoinEarned}
            onOpenChannel={handleOpenChannel}
            onOpenGiveaway={() => handleSelectTab('shop')}
          />
        ) : activeTab === 'shorts' ? (
          <ShortsFeed
            shorts={shortVideos}
            ads={LOCAL_ADS}
            city={weather.city}
            uiVisible={uiVisible}
            likedIds={likedIds}
            subscribedHandles={subscribedHandles}
            onToggleLike={handleToggleLike}
            onToggleSubscribe={handleToggleSubscribe}
            onOpenComments={(v) => setCommentVideoId(v.id)}
            onOpenChannel={handleOpenChannel}
            onShare={setShareVideo}
            onAdAction={handleAdAction}
            onCoinEarned={handleCoinEarned}
          />
        ) : activeTab === 'create' ? (
          <CreateView
            userChannels={userChannels}
            activeChannelId={activeChannelId}
            onSelectChannel={setActiveChannelId}
            onGoCreateChannel={() => handleSelectTab('profile')}
            onPublish={handlePublishVideo}
            onPolicyViolation={handlePolicyViolation}
          />
        ) : activeTab === 'shop' ? (
          <ShopView
            ads={LOCAL_ADS}
            city={weather.city}
            coins={coins}
            videos={approvedVideos}
            claimedOffers={claimedOffers}
            giveawayHistory={giveawayHistory}
            onClaimOffer={handleClaimOffer}
            onOpenWeather={() => setWeatherModalOpen(true)}
            onOpenChannel={handleOpenChannel}
          />
        ) : activeTab === 'owner' ? (
          <OwnerPanel
            videos={videos}
            channels={channels}
            giveawayHistory={giveawayHistory}
            onModerateVideo={handleModerateVideo}
            onTogglePinVideo={handleTogglePinVideo}
            onDeleteVideo={handleDeleteVideo}
            onWarnChannel={handleWarnChannel}
            onToggleSuspendChannel={handleToggleSuspendChannel}
            onDeclareMonthlyGiveaway={handleDeclareMonthlyGiveaway}
          />
        ) : (
          <ProfileView
            coins={coins}
            weather={weather}
            channels={channels}
            activeChannelId={activeChannelId}
            viewingChannelHandle={viewingChannelHandle}
            videos={approvedVideos}
            likedIds={likedIds}
            savedIds={savedIds}
            subscribedHandles={subscribedHandles}
            onSelectActiveChannel={setActiveChannelId}
            onCreateChannel={handleCreateChannel}
            onClearViewingChannel={() => setViewingChannelHandle(null)}
            onToggleSubscribe={handleToggleSubscribe}
            onWatchVideo={handleWatchVideo}
            onOpenWeather={() => setWeatherModalOpen(true)}
            onOpenOwner={() => handleSelectTab('owner')}
          />
        )}
      </main>

      {/* Fleeting Touch Gesture Confirmation Ripple */}
      {feedback && (
        <div
          key={feedback.id}
          aria-live="polite"
          className="fixed inset-0 z-50 pointer-events-none"
        >
          <span
            className="animate-tap-ripple fixed w-12 h-12 -ml-6 -mt-6 rounded-full border-2 border-[#FDA4AF]/90 bg-rose-400/20"
            style={{ left: feedback.x, top: feedback.y }}
          />
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-[#4C0519]/90 text-[#FFF5F7] text-xs font-bold backdrop-blur-md shadow-xl whitespace-nowrap">
            {feedback.message}
          </div>
        </div>
      )}

      {/* Action Feedback Toast */}
      {toastMessage && uiVisible && (
        <div
          role="status"
          className="fixed top-20 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#4C0519] text-[#FFF5F7] text-xs sm:text-sm font-bold shadow-xl border border-[#FDA4AF]/40 pointer-events-none"
        >
          {toastMessage}
        </div>
      )}

      {/* Manual City Weather Modal */}
      <WeatherModal
        isOpen={weatherModalOpen}
        weather={weather}
        onSave={(next) => {
          setWeather(next);
          showToast(`Weather updated: ${next.city} (${next.tempC}°C ${next.condition})`);
        }}
        onClose={() => setWeatherModalOpen(false)}
      />

      {/* Comments Drawer */}
      <CommentsDrawer
        video={commentVideo}
        onClose={() => setCommentVideoId(null)}
        onAddComment={handleAddComment}
      />

      {/* Share Modal */}
      <ShareModal video={shareVideo} onClose={() => setShareVideo(null)} />
    </div>
  );
}
