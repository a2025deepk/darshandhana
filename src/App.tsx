import { onAuthStateChanged, User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  auth,
  firestoreReadyPromise,
  OWNER_EMAIL,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { useImmersiveTouch } from './hooks/useImmersiveTouch';
import {
  addCommentToCloud,
  createChannelInCloud,
  deleteVideoInCloud,
  moderateVideoInCloud,
  publishVideoToCloud,
  saveClaimedOfferToCloud,
  saveGiveawayInCloud,
  saveUserProfileToCloud,
  subscribeGiveaways,
  subscribePublicChannels,
  subscribePublicVideos,
  subscribeUserChannelContacts,
  subscribeUserClaimedOffers,
  subscribeUserProfile,
  subscribeVideoComments,
  togglePinVideoInCloud,
  updateChannelModerationInCloud,
  updateVideoLikeInCloud,
} from './services/firestoreService';
import {
  ClaimedOffer,
  CommentItem,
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

  // Firebase Auth & Firestore Reachability State
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [firestoreOnline, setFirestoreOnline] = useState(false);

  // Local + Cloud State
  const [localVideos, setLocalVideos] = useState<VideoItem[]>(INITIAL_VIDEOS);
  const [cloudVideos, setCloudVideos] = useState<VideoItem[]>([]);
  const [cloudCommentsMap, setCloudCommentsMap] = useState<Record<string, CommentItem[]>>({});

  const [localChannels, setLocalChannels] = useState<CreatorChannel[]>(() =>
    readJson<CreatorChannel[]>(STORAGE_KEYS.channels, INITIAL_CHANNELS)
  );
  const [cloudChannels, setCloudChannels] = useState<CreatorChannel[]>([]);
  const [privateContacts, setPrivateContacts] = useState<
    Record<string, { email: string; phone: string }>
  >({});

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
  const [localGiveaways, setLocalGiveaways] = useState<GiveawayRecord[]>(() =>
    readJson<GiveawayRecord[]>(STORAGE_KEYS.giveaways, [])
  );
  const [cloudGiveaways, setCloudGiveaways] = useState<GiveawayRecord[]>([]);

  // Ephemeral session blob URLs so recorded/uploaded files stay playable while metadata syncs in Firestore
  const localBlobUrlsRef = useRef<Map<string, string>>(new Map());
  const skipNextProfileSyncRef = useRef<boolean>(false);
  const profileHydratedRef = useRef<boolean>(false);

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
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const isOwnerAuthenticated = Boolean(
    authUser?.emailVerified &&
      authUser.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()
  );

  // If Owner signs out while on the owner tab, immediately return to public Home
  useEffect(() => {
    if (activeTab === 'owner' && !isOwnerAuthenticated) {
      setActiveTab('home');
    }
  }, [activeTab, isOwnerAuthenticated]);

  // 1. Auth Readiness & Firestore Reachability Gate
  useEffect(() => {
    let active = true;
    void firestoreReadyPromise.then((reachable) => {
      if (active) setFirestoreOnline(reachable);
    });
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      profileHydratedRef.current = false;
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setPrivateContacts({});
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // 2. Real-time Public Collections (Videos, Channels, Giveaways) once auth & Firestore are ready
  useEffect(() => {
    if (!authReady || !firestoreOnline) return;
    const uid = authUser?.uid ?? null;

    const unsubVideos = subscribePublicVideos(
      isOwnerAuthenticated,
      (items) => setCloudVideos(items),
      () => {
        // Gracefully fall back to local curated catalog if Firestore rules aren't configured yet
      }
    );

    const unsubChannels = subscribePublicChannels(
      isOwnerAuthenticated,
      uid,
      (items) => setCloudChannels(items),
      () => {}
    );

    const unsubGiveaways = subscribeGiveaways(
      (items) => setCloudGiveaways(items),
      () => {}
    );

    return () => {
      unsubVideos();
      unsubChannels();
      unsubGiveaways();
    };
  }, [authReady, firestoreOnline, authUser?.uid, isOwnerAuthenticated]);

  // 3. Authenticated User Private State Sync (Profile, Channel PII Contacts, Claimed Coupons)
  useEffect(() => {
    if (!authReady || !firestoreOnline || !authUser?.uid) return;
    const uid = authUser.uid;

    const unsubProfile = subscribeUserProfile(
      uid,
      (profile) => {
        if (profile) {
          skipNextProfileSyncRef.current = true;
          setCoins(profile.coins);
          if (profile.weather?.city) {
            setWeather(profile.weather);
          }
          setLikedIds(new Set(profile.likedVideoIds));
          setSavedIds(new Set(profile.savedVideoIds));
          setSubscribedHandles(new Set(profile.subscribedHandles));
        }
        profileHydratedRef.current = true;
      },
      () => {
        profileHydratedRef.current = true;
      }
    );

    const unsubContacts = subscribeUserChannelContacts(
      uid,
      (map) => setPrivateContacts(map),
      () => {}
    );

    const unsubOffers = subscribeUserClaimedOffers(
      uid,
      (offers) => {
        if (offers.length > 0) {
          setClaimedOffers(offers);
        }
      },
      () => {}
    );

    return () => {
      unsubProfile();
      unsubContacts();
      unsubOffers();
    };
  }, [authReady, firestoreOnline, authUser?.uid]);

  // 4. Debounced User Profile Cloud Save (>= 1.2s, skips snapshot echo to avoid write loops)
  useEffect(() => {
    if (!authReady || !firestoreOnline || !authUser?.uid || !profileHydratedRef.current) return;
    if (skipNextProfileSyncRef.current) {
      skipNextProfileSyncRef.current = false;
      return;
    }

    const uid = authUser.uid;
    const timer = window.setTimeout(() => {
      void saveUserProfileToCloud(uid, {
        displayName: authUser.displayName,
        photoURL: authUser.photoURL,
        coins,
        weather,
        likedVideoIds: Array.from(likedIds),
        savedVideoIds: Array.from(savedIds),
        subscribedHandles: Array.from(subscribedHandles),
      }).catch(() => {
        // Error already logged with structured FirestoreErrorInfo
      });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    firestoreOnline,
    authUser,
    coins,
    weather,
    likedIds,
    savedIds,
    subscribedHandles,
  ]);

  // 5. Subscribe to live comments for the currently open cloud video
  const activeCommentVideoId = commentVideoId ?? watchingVideoId;
  const cloudVideoIdSet = useMemo(
    () => new Set(cloudVideos.map((v) => v.id)),
    [cloudVideos]
  );

  useEffect(() => {
    if (
      !authReady ||
      !firestoreOnline ||
      !activeCommentVideoId ||
      !cloudVideoIdSet.has(activeCommentVideoId)
    ) {
      return;
    }
    const unsub = subscribeVideoComments(
      activeCommentVideoId,
      (comments) => {
        setCloudCommentsMap((prev) => ({ ...prev, [activeCommentVideoId]: comments }));
      },
      () => {}
    );
    return unsub;
  }, [authReady, firestoreOnline, activeCommentVideoId, cloudVideoIdSet]);

  // LocalStorage fallback persistence (always kept up to date for offline/guest use)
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
      window.localStorage.setItem(STORAGE_KEYS.channels, JSON.stringify(localChannels));
      window.localStorage.setItem(STORAGE_KEYS.giveaways, JSON.stringify(localGiveaways));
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
    localChannels,
    localGiveaways,
  ]);

  // Merge Cloud + Local Videos (cloud takes precedence by ID; preserve session blob URLs & live comments)
  const videos = useMemo(() => {
    const mergedMap = new Map<string, VideoItem>();
    for (const v of cloudVideos) {
      mergedMap.set(v.id, {
        ...v,
        videoUrl: localBlobUrlsRef.current.get(v.id) ?? v.videoUrl,
        comments: cloudCommentsMap[v.id] ?? v.comments,
      });
    }
    for (const v of localVideos) {
      if (!mergedMap.has(v.id)) {
        mergedMap.set(v.id, v);
      }
    }
    return Array.from(mergedMap.values());
  }, [cloudVideos, localVideos, cloudCommentsMap]);

  // Merge Cloud + Local Channels (attach private email/phone ONLY to current user's channels)
  const channels = useMemo(() => {
    const mergedMap = new Map<string, CreatorChannel>();
    for (const ch of cloudChannels) {
      const contact = privateContacts[ch.id];
      mergedMap.set(ch.id, {
        ...ch,
        email: contact?.email ?? ch.email,
        phone: contact?.phone ?? ch.phone,
      });
    }
    for (const ch of localChannels) {
      if (!mergedMap.has(ch.id)) {
        mergedMap.set(ch.id, ch);
      }
    }
    return Array.from(mergedMap.values());
  }, [cloudChannels, localChannels, privateContacts]);

  // Merge Cloud + Local Giveaways
  const giveawayHistory = useMemo(() => {
    const seen = new Set<string>();
    const combined: GiveawayRecord[] = [];
    for (const g of [...cloudGiveaways, ...localGiveaways]) {
      const key = g.id ?? `${g.monthLabel}-${g.declaredAt}`;
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(g);
      }
    }
    return combined;
  }, [cloudGiveaways, localGiveaways]);

  const approvedVideos = useMemo(
    () => videos.filter((v) => v.moderationStatus !== 'rejected'),
    [videos]
  );

  const fullVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedVideos.filter((v) => {
      if (v.format !== 'full') return false;
      if (
        selectedCategory === 'My Uploads' &&
        !v.id.startsWith('upload-') &&
        (!authUser || v.ownerUid !== authUser.uid)
      ) {
        return false;
      }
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
  }, [approvedVideos, selectedCategory, searchQuery, authUser]);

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

  const handleSignIn = useCallback(async () => {
    try {
      const result = await signInWithGoogle();
      showToast(`Welcome, ${result.user.displayName ?? 'Creator'}!`);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') return;
      if (code === 'auth/operation-not-allowed') {
        showToast('Firebase Console -> Authentication me Google Sign-In enable karein.');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        showToast('Firebase Console -> Auth -> Authorized domains me apna domain add karein.');
        return;
      }
      showToast('Google Sign-In complete nahi ho paya. Dobara try karein.');
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      showToast('Signed out from Firebase');
    } catch {
      showToast('Sign out failed');
    }
  }, [showToast]);

  const handleToggleLike = useCallback(
    (videoId: string) => {
      const wasLiked = likedIds.has(videoId);
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (next.has(videoId)) next.delete(videoId);
        else next.add(videoId);
        return next;
      });
      if (authUser && cloudVideoIdSet.has(videoId)) {
        void updateVideoLikeInCloud(videoId, wasLiked ? -1 : 1);
      }
    },
    [likedIds, authUser, cloudVideoIdSet]
  );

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
      const authorName = authUser?.displayName || 'You';
      const authorHandle = authUser?.email
        ? `@${authUser.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_')}`
        : '@darshandhana_you';
      const newComment: CommentItem = {
        id: `c-${Date.now()}`,
        author: authorName,
        handle: authorHandle,
        text,
        timeAgo: 'Just now',
        likes: 1,
      };

      if (authUser && cloudVideoIdSet.has(videoId)) {
        void addCommentToCloud(authUser.uid, videoId, newComment)
          .then(() => showToast('Comment saved to Firebase'))
          .catch(() => showToast('Comment posted locally'));
      } else {
        setLocalVideos((prev) =>
          prev.map((v) =>
            v.id === videoId ? { ...v, comments: [newComment, ...v.comments] } : v
          )
        );
        showToast('Comment posted');
      }
    },
    [authUser, cloudVideoIdSet, showToast]
  );

  const handleCoinEarned = useCallback(
    (_videoId: string, _amount: number) => {
      // No public Rs/Coin popups while watching videos
    },
    []
  );

  const handlePublishVideo = useCallback(
    (newVideo: VideoItem) => {
      if (newVideo.videoUrl) {
        localBlobUrlsRef.current.set(newVideo.id, newVideo.videoUrl);
      }
      const enriched: VideoItem = {
        ...newVideo,
        ownerUid: authUser?.uid,
      };
      setLocalVideos((prev) => [enriched, ...prev]);
      setWatchingVideoId(null);
      setActiveTab(newVideo.format === 'short' ? 'shorts' : 'home');
      setSelectedCategory('All');

      if (authUser) {
        void publishVideoToCloud(authUser.uid, enriched)
          .then(() =>
            showToast(
              `${newVideo.format === 'short' ? '9:16 Short' : '16:9 Full Video'} saved to Firebase!`
            )
          )
          .catch(() =>
            showToast(
              `${newVideo.format === 'short' ? '9:16 Short' : '16:9 Full Video'} published locally!`
            )
          );
      } else {
        showToast(
          `${newVideo.format === 'short' ? '9:16 Short' : '16:9 Full Video'} published! Sign in with Google to sync to cloud.`
        );
      }
    },
    [authUser, showToast]
  );

  const handlePolicyViolation = useCallback(
    (channelHandle: string, reason: string) => {
      setLocalChannels((prev) =>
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
      const enriched: CreatorChannel = {
        ...channel,
        ownerUid: authUser?.uid,
        isUserOwned: true,
      };
      setLocalChannels((prev) => [enriched, ...prev]);
      setActiveChannelId(channel.id);
      setViewingChannelHandle(null);

      if (authUser) {
        void createChannelInCloud(authUser.uid, enriched)
          .then(() => showToast(`Channel "${channel.name}" saved to Firebase!`))
          .catch(() => showToast(`Channel "${channel.name}" created locally!`));
      } else {
        showToast(`Separate channel "${channel.name}" created! Sign in to sync.`);
      }
    },
    [authUser, showToast]
  );

  const handleModerateVideo = useCallback(
    (videoId: string, status: ModerationStatus, reason?: string) => {
      setLocalVideos((prev) =>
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
      if (isOwnerAuthenticated && cloudVideoIdSet.has(videoId)) {
        void moderateVideoInCloud(videoId, status, reason).catch(() => {});
      }
      showToast(
        status === 'approved'
          ? 'Video approved & live'
          : status === 'warning'
            ? 'Policy warning issued to creator'
            : `Video rejected & removed (${reason ?? 'Policy'})`
      );
    },
    [watchingVideoId, isOwnerAuthenticated, cloudVideoIdSet, showToast]
  );

  const handleTogglePinVideo = useCallback(
    (videoId: string) => {
      const target = videos.find((v) => v.id === videoId);
      const nextPinned = !target?.pinnedTop;
      setLocalVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, pinnedTop: nextPinned } : v))
      );
      if (isOwnerAuthenticated && cloudVideoIdSet.has(videoId)) {
        void togglePinVideoInCloud(videoId, nextPinned).catch(() => {});
      }
    },
    [videos, isOwnerAuthenticated, cloudVideoIdSet]
  );

  const handleDeleteVideo = useCallback(
    (videoId: string) => {
      setLocalVideos((prev) => prev.filter((v) => v.id !== videoId));
      if (watchingVideoId === videoId) setWatchingVideoId(null);
      if (cloudVideoIdSet.has(videoId)) {
        void deleteVideoInCloud(videoId).catch(() => {});
      }
      showToast('Video deleted permanently');
    },
    [watchingVideoId, cloudVideoIdSet, showToast]
  );

  const handleWarnChannel = useCallback(
    (handle: string) => {
      const target = channels.find((ch) => ch.handle === handle);
      setLocalChannels((prev) =>
        prev.map((ch) =>
          ch.handle === handle ? { ...ch, warnings: ch.warnings + 1 } : ch
        )
      );
      if (isOwnerAuthenticated && target && cloudChannels.some((c) => c.id === target.id)) {
        void updateChannelModerationInCloud(target.id, {
          warnings: target.warnings + 1,
        }).catch(() => {});
      }
      showToast(`Warning added to ${handle}`);
    },
    [channels, cloudChannels, isOwnerAuthenticated, showToast]
  );

  const handleToggleSuspendChannel = useCallback(
    (handle: string) => {
      const target = channels.find((ch) => ch.handle === handle);
      setLocalChannels((prev) =>
        prev.map((ch) =>
          ch.handle === handle ? { ...ch, suspended: !ch.suspended } : ch
        )
      );
      if (isOwnerAuthenticated && target && cloudChannels.some((c) => c.id === target.id)) {
        void updateChannelModerationInCloud(target.id, {
          suspended: !target.suspended,
        }).catch(() => {});
      }
      showToast(`Updated posting access for ${handle}`);
    },
    [channels, cloudChannels, isOwnerAuthenticated, showToast]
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

    const prizes = ['1st Place · Gold Crown', '2nd Place · Silver Crown', '3rd Place · Bronze Crown'];
    const now = new Date();
    const monthLabel = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const record: GiveawayRecord = {
      id: `giveaway-${Date.now()}`,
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
    setLocalGiveaways((prev) => [record, ...prev]);

    if (authUser && isOwnerAuthenticated) {
      void saveGiveawayInCloud(authUser.uid, record)
        .then(() => showToast(`Monthly Giveaway saved to Firebase for ${monthLabel}!`))
        .catch(() => showToast(`Monthly Giveaway declared for ${monthLabel}!`));
    } else {
      showToast(`Monthly Giveaway winners declared for ${monthLabel}!`);
    }
  }, [approvedVideos, authUser, isOwnerAuthenticated, showToast]);

  const handleClaimOffer = useCallback(
    (ad: LocalAd) => {
      const claim: ClaimedOffer = {
        id: `claim-${Date.now()}`,
        adId: ad.id,
        brand: ad.brand,
        city: weather.city,
        couponCode: ad.couponCode,
        claimedAt: 'Just now',
      };
      setClaimedOffers((prev) => [claim, ...prev]);
      if (authUser) {
        void saveClaimedOfferToCloud(authUser.uid, claim).catch(() => {});
      }
      showToast(`Coupon ${ad.couponCode} unlocked for ${ad.brand} (${weather.city})!`);
    },
    [weather.city, authUser, showToast]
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

  const handleSelectTab = useCallback(
    (tab: TabId) => {
      if (tab === 'owner' && !isOwnerAuthenticated) {
        return;
      }
      setActiveTab(tab);
      setWatchingVideoId(null);
      if (tab !== 'profile') setViewingChannelHandle(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [isOwnerAuthenticated]
  );

  return (
    <div
      {...screenTouchProps}
      className="darshan-canvas-bg min-h-screen w-full text-[#4C0519] relative overflow-x-clip"
    >
      {/* Top Bar: DarshanDhana Brand, Search, Coins, Manual City Weather, Google Login */}
      <TopBar
        uiVisible={uiVisible}
        coins={coins}
        weather={weather}
        searchQuery={searchQuery}
        isOwnerActive={activeTab === 'owner'}
        isOwnerAuthenticated={isOwnerAuthenticated}
        authUser={
          authUser
            ? {
                displayName: authUser.displayName,
                email: authUser.email,
                photoURL: authUser.photoURL,
              }
            : null
        }
        onSignIn={handleSignIn}
        onOpenProfile={() => handleSelectTab('profile')}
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
        isOwnerAuthenticated={isOwnerAuthenticated}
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
        ) : activeTab === 'owner' && isOwnerAuthenticated ? (
          <OwnerPanel
            videos={videos}
            channels={channels}
            giveawayHistory={giveawayHistory}
            isOwnerAuthenticated={isOwnerAuthenticated}
            onSignIn={handleSignIn}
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
            authUser={
              authUser
                ? {
                    uid: authUser.uid,
                    displayName: authUser.displayName,
                    email: authUser.email,
                    photoURL: authUser.photoURL,
                  }
                : null
            }
            isOwnerAuthenticated={isOwnerAuthenticated}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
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
