import { onAuthStateChanged, User } from 'firebase/auth';
import { ArrowLeft, BellRing, Film, Lock, LogIn, Power, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
const darshanDualAppLogo = '/assets/darshandhana-logo-512.png?v=2';
import { AppAccountSidebar } from './components/AppAccountSidebar';
import { AppAdvantageHeader, AdvantageActionTarget } from './components/AppAdvantageHeader';
import { AppGuideNoticeView } from './components/AppGuideNoticeView';
import { CommentsDrawer } from './components/CommentsDrawer';
import { CreateView } from './components/CreateView';
import { DarshanSamvadView } from './components/DarshanSamvadView';
import { FloatingMiniPlayer } from './components/FloatingMiniPlayer';
import { FreeSoundLibraryModal } from './components/FreeSoundLibraryModal';
import { HomeFeed } from './components/HomeFeed';
import { youtubeSectionItemToVideoItem } from './components/HomeYouTubeHub';
import { NavigationChrome } from './components/NavigationChrome';
import { NewsView } from './components/NewsView';
import { NotificationCenterView } from './components/NotificationCenterView';
import {
  KidsLockState,
  KidsSubSection,
  KidsZoneView,
  loadKidsLockState,
  saveKidsLockState,
} from './components/KidsZoneView';
import {
  CompletedAuthRecord,
  MandatoryAuthGateModal,
  saveKnownMemberHint,
} from './components/MandatoryAuthGateModal';
import { WallpapersView } from './components/WallpapersView';
import { OwnerPanel } from './components/OwnerPanel';
import { ProfileView } from './components/ProfileView';
import { ShareModal } from './components/ShareModal';
import { ShopView } from './components/ShopView';
import { ShortsFeed } from './components/ShortsFeed';
import { SongsView } from './components/SongsView';
import { TopBar } from './components/TopBar';
import { WatchView } from './components/WatchView';
import { WeatherModal } from './components/WeatherModal';
import { DEFAULT_APP_SETTINGS } from './data/festivalThemes';
import {
  ASSET_IMAGES,
  DEFAULT_WEATHER,
  FREE_STOCK_DEMO_SHORTS,
  INITIAL_CHANNELS,
  INITIAL_VIDEOS,
  LOCAL_ADS,
  VIDEO_CATEGORIES,
} from './data/initialData';
import {
  COUNTRY_OPTIONS,
  INDIA_STATES,
  UPLOAD_LANGUAGES,
} from './data/studioOptions';
import { FreeSoundTrack } from './services/royaltyFreeAudio';
import { searchLiveYouTubeVideos } from './services/youtubeSearchApi';
import { renderMomentCardDataUrl } from './utils/momentCardRenderer';
import {
  auth,
  ensureFirebaseUid,
  firestoreReadyPromise,
  OWNER_EMAIL,
  readGoogleRedirectResult,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
} from './firebase';
import { useImmersiveTouch } from './hooks/useImmersiveTouch';
import { DEFAULT_JHARKHAND_SHOP_ADS } from './data/jharkhandShops';
import {
  addCommentToCloud,
  createChannelInCloud,
  deleteShopAdFromCloud,
  deleteVideoInCloud,
  moderateVideoInCloud,
  publishVideoToCloud,
  saveAppSettingsToCloud,
  saveClaimedOfferToCloud,
  saveGiveawayInCloud,
  saveShopAdToCloud,
  saveUserProfileToCloud,
  subscribeAppSettings,
  subscribeGiveaways,
  subscribePublicChannels,
  subscribePublicVideos,
  subscribeShopAds,
  subscribeUserChannelContacts,
  subscribeUserClaimedOffers,
  subscribeUserProfile,
  subscribeVideoComments,
  togglePinVideoInCloud,
  updateChannelModerationInCloud,
  updateVideoLikeInCloud,
} from './services/firestoreService';
import {
  deleteShopAdFromServer,
  fetchServerShopAds,
  saveShopAdToServer,
} from './services/shopAdsApi';
import {
  deletePublishedMediaBlob,
  deletePublishedVideoRecord,
  loadAllPublishedMediaUrls,
  loadAllPublishedVideoRecords,
  savePublishedVideoRecord,
} from './services/draftStorage';
import {
  deleteVideoFromServer,
  fetchServerPublishedVideos,
  saveVideoPermanentlyToServer,
} from './services/publishedApi';
import {
  fetchLiveWeatherByCity,
  fetchLiveWeatherByCoords,
} from './services/liveWeatherApi';
import { fetchLiveNews } from './services/liveNewsApi';
import { searchLiveSongs } from './services/liveSongsApi';
import { fetchYouTubeSection } from './services/youtubeSectionsApi';
import {
  hasCopyrightRisk,
  hasYouTubeWatermark,
  isAllowedStockOrUserVideo,
  isLegacyCopyrightedVideoId,
} from './utils/copyrightGuard';
import {
  broadcastPushNotificationToAll,
  clearNotificationHistory,
  getNotificationHistory,
  getPerAppNotifPrefs,
  getSystemNotificationPermission,
  IN_APP_NOTIF_BANNER_EVENT,
  InAppBannerAlert,
  isAppNotificationEnabled,
  isSystemNotificationPrefEnabled,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIF_HISTORY_CHANGE_EVENT,
  registerNotificationServiceWorker,
  requestSystemNotificationPermission,
  scheduleBackgroundTestNotification,
  sendSystemNotification,
  setPerAppNotifPref,
  setSystemNotificationPrefEnabled,
  subscribeDeviceToWebPush,
  SystemNotifPermission,
  UNIFIED_NOTIF_CHANGE_EVENT,
} from './services/pushNotifications';
import { ENGAGEMENT_WS_EVENT } from './utils/engagementClient';
import { initMobileVolumeUnlock } from './utils/voiceSound';
import {
  LegalPageId,
  LegalPageModal,
  SiteComplianceFooter,
  UsefulContentSection,
} from './components/ComplianceHub';
import {
  AppActivityEvent,
  AppSectionKey,
  AppSettings,
  ClaimedOffer,
  CommentItem,
  CreatorChannel,
  GiveawayRecord,
  LocalAd,
  ModerationStatus,
  NewsArticle,
  NotificationHistoryItem,
  PerAppNotifPrefs,
  SamvadSectionId,
  ShopAdItem,
  TabId,
  VideoItem,
  WeatherState,
  YouTubeSectionId,
  YouTubeSectionItem,
} from './types';

const STORAGE_KEYS = {
  weather: 'darshandhana_weather_v2',
  coins: 'darshandhana_coins_v2',
  likes: 'darshandhana_likes_v2',
  dislikes: 'darshandhana_dislikes_v1',
  subs: 'darshandhana_subs_v2',
  saved: 'darshandhana_saved_v2',
  claimed: 'darshandhana_claimed_v2',
  channels: 'darshandhana_channels_v2',
  giveaways: 'darshandhana_giveaways_v2',
  appSettings: 'darshandhana_app_settings_v1',
  uploadedVideos: 'darshandhana_uploaded_videos_v1',
  videoMusic: 'darshandhana_video_music_v1',
  shopAds: 'darshandhana_shop_ads_v1',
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

const LEGACY_CODE_VIDEO_RE = /^(full-\d+|short-\d+|wildlife-[a-z0-9-]+|sea-[a-z0-9-]+)$/i;
const COMPLETED_AUTH_STORAGE_KEY = 'darshandhana_completed_auth_v1';
const COMPLETED_AUTH_COOKIE_NAME = 'dd_verified_profile';

function readProfileFromCookie(): CompletedAuthRecord | null {
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|;\\s*)${COMPLETED_AUTH_COOKIE_NAME}=([^;]+)`)
    );
    if (!match?.[1]) return null;
    const parsed = JSON.parse(decodeURIComponent(match[1])) as CompletedAuthRecord;
    if (parsed && parsed.uid && parsed.name && parsed.email) {
      return parsed;
    }
  } catch {
    // ignore malformed cookie
  }
  return null;
}

function writeProfileToCookie(record: CompletedAuthRecord | null): void {
  try {
    if (!record) {
      document.cookie = `${COMPLETED_AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
      return;
    }
    const compact: CompletedAuthRecord = {
      uid: record.uid,
      name: record.name.slice(0, 50),
      email: record.email.slice(0, 90),
      ...(record.phone ? { phone: record.phone.slice(0, 24) } : {}),
      role: record.role,
      method: record.method,
      completedAtMs: record.completedAtMs,
    };
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    document.cookie = `${COMPLETED_AUTH_COOKIE_NAME}=${encodeURIComponent(
      JSON.stringify(compact)
    )}; Path=/; Max-Age=31536000; ${isHttps ? 'SameSite=None; Secure' : 'SameSite=Lax'}`;
  } catch {
    // ignore cookie errors
  }
}

function loadCompletedAuthRecord(): CompletedAuthRecord | null {
  try {
    const raw =
      window.localStorage.getItem(COMPLETED_AUTH_STORAGE_KEY) ||
      window.sessionStorage.getItem(COMPLETED_AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CompletedAuthRecord;
      if (parsed && parsed.uid && parsed.name && parsed.email) {
        return parsed;
      }
    }
  } catch {
    // storage may be partitioned in strict WebViews
  }
  return readProfileFromCookie();
}

function saveCompletedAuthRecord(record: CompletedAuthRecord | null): void {
  try {
    if (!record) {
      window.localStorage.removeItem(COMPLETED_AUTH_STORAGE_KEY);
      window.sessionStorage.removeItem(COMPLETED_AUTH_STORAGE_KEY);
    } else {
      const serialized = JSON.stringify(record);
      window.localStorage.setItem(COMPLETED_AUTH_STORAGE_KEY, serialized);
      window.sessionStorage.setItem(COMPLETED_AUTH_STORAGE_KEY, serialized);
    }
  } catch {
    // ignore quota / WebView errors
  }
  writeProfileToCookie(record);
}

async function syncCompletedAuthToServer(
  record: CompletedAuthRecord
): Promise<CompletedAuthRecord | null> {
  try {
    const resp = await fetch('/api/accounts/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(record),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { account?: CompletedAuthRecord | null };
    return data.account || null;
  } catch {
    return null;
  }
}

function isCodeGeneratedVideoId(id: string): boolean {
  return LEGACY_CODE_VIDEO_RE.test(id);
}

const TELEMETRY_SESSION_KEY = 'darshandhana_telemetry_session_v1';
function getOrCreateTelemetrySessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(TELEMETRY_SESSION_KEY);
    if (existing && existing.length >= 8) return existing;
    const fresh = `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(TELEMETRY_SESSION_KEY, fresh);
    return fresh;
  } catch {
    return `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

interface NavSnapshot {
  tab: TabId;
  watchingVideoId: string | null;
  viewingChannelHandle: string | null;
  category: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (
        tabParam === 'samvad' ||
        tabParam === 'notifications' ||
        tabParam === 'guide' ||
        tabParam === 'shorts' ||
        tabParam === 'songs' ||
        tabParam === 'news' ||
        tabParam === 'kids' ||
        tabParam === 'wallpapers' ||
        tabParam === 'create' ||
        tabParam === 'shop' ||
        tabParam === 'profile'
      ) {
        return tabParam;
      }
    } catch {
      // Ignore URL parse error
    }
    return 'home';
  });
  const [watchingVideoId, setWatchingVideoId] = useState<string | null>(null);
  const [watchingVideoFallback, setWatchingVideoFallback] = useState<VideoItem | null>(null);
  const [viewingChannelHandle, setViewingChannelHandle] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [samvadSection, setSamvadSection] = useState<SamvadSectionId>('chats');
  const [accountSidebarOpen, setAccountSidebarOpen] = useState(false);
  const [liveBannerAlert, setLiveBannerAlert] = useState<InAppBannerAlert | null>(null);
  const [pushPromptDismissed, setPushPromptDismissed] = useState(false);
  const [isSteppingBack, setIsSteppingBack] = useState(false);
  const stepBackTimerRef = useRef<number | null>(null);
  const telemetrySessionIdRef = useRef<string>(getOrCreateTelemetrySessionId());

  // Instant Zoom-In App Launch Intro with DarshanDhana Logo & Name
  const [splashPhase, setSplashPhase] = useState<'zooming' | 'fading' | 'done'>('zooming');

  // In-App Back History Stack (prevents accidental app exit when pressing Back)
  const navStackRef = useRef<NavSnapshot[]>([]);
  const [navHistoryCount, setNavHistoryCount] = useState(0);
  const lastRootBackPressRef = useRef<number>(0);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setSplashPhase('fading'), 520);
    const doneTimer = window.setTimeout(() => setSplashPhase('done'), 820);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  // Firebase Auth & Firestore Reachability State + One-Time Mandatory Signup Persistence
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [completedAuth, setCompletedAuth] = useState<CompletedAuthRecord | null>(() =>
    loadCompletedAuthRecord()
  );
  const [firestoreOnline, setFirestoreOnline] = useState(false);

  // Phone-Uploaded Videos ONLY (all T-Series, Bollywood, YouTube, and non-Pixabay/Pexels videos purged)
  const [localVideos, setLocalVideos] = useState<VideoItem[]>(() => {
    const isSafe = (v: VideoItem) =>
      !isCodeGeneratedVideoId(v.id) &&
      !isLegacyCopyrightedVideoId(v.id) &&
      !hasYouTubeWatermark(v) &&
      isAllowedStockOrUserVideo(v) &&
      !hasCopyrightRisk([
        v.title,
        v.channelName,
        v.handle,
        v.caption,
        v.category,
        (v.hashtags ?? []).join(' '),
        v.videoUrl,
      ]);

    // Always preserve user-published `upload-` videos across updates (copyright check runs at upload time)
    const savedUploads = readJson<VideoItem[]>(STORAGE_KEYS.uploadedVideos, []).filter(
      (v) => Boolean(v && v.id) && (v.id.startsWith('upload-') || isSafe(v))
    );
    const seen = new Set(savedUploads.map((v) => v.id));
    return [
      ...savedUploads,
      ...INITIAL_VIDEOS.filter((v) => !seen.has(v.id) && isSafe(v)),
    ];
  });
  const [serverVideos, setServerVideos] = useState<VideoItem[]>([]);
  const [cloudVideos, setCloudVideos] = useState<VideoItem[]>([]);
  const [liveSongVideos, setLiveSongVideos] = useState<VideoItem[]>([]);
  const [homeDiscoverNews, setHomeDiscoverNews] = useState<NewsArticle[]>([]);
  const [homeDiscoverNewsUpdatedAt, setHomeDiscoverNewsUpdatedAt] = useState<string>('Live');
  const [ytSectionsMap, setYtSectionsMap] = useState<
    Partial<Record<YouTubeSectionId, YouTubeSectionItem[]>>
  >({});
  const [isLoadingMoreShorts, setIsLoadingMoreShorts] = useState(false);
  const [pendingCreateSound, setPendingCreateSound] = useState<FreeSoundTrack | null>(null);
  const [miniPlayerVideo, setMiniPlayerVideo] = useState<VideoItem | null>(null);
  const [musicPickerVideo, setMusicPickerVideo] = useState<VideoItem | null>(null);
  const [editingOwnVideo, setEditingOwnVideo] = useState<VideoItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editCategory, setEditCategory] = useState('Village Life');
  const [editLanguage, setEditLanguage] = useState('Hindi');
  const [editCountry, setEditCountry] = useState('India');
  const [editState, setEditState] = useState('Jharkhand');
  const [editCity, setEditCity] = useState('');
  const [videoAudioOverrides, setVideoAudioOverrides] = useState<
    Record<string, { audioUrl: string; trackTitle: string; artist: string }>
  >(() =>
    readJson<Record<string, { audioUrl: string; trackTitle: string; artist: string }>>(
      STORAGE_KEYS.videoMusic,
      {}
    )
  );
  const [liveSearchResults, setLiveSearchResults] = useState<VideoItem[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const shortsBatchIndexRef = useRef<number>(0);
  const shortsLoadingRef = useRef<boolean>(false);
  const [liveNewsCommentsMap, setLiveNewsCommentsMap] = useState<Record<string, CommentItem[]>>({});
  const [publishedMediaUrls, setPublishedMediaUrls] = useState<Record<string, string>>({});
  const [latestPublishedId, setLatestPublishedId] = useState<string | null>(null);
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
  const [dislikedIds, setDislikedIds] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.dislikes, []))
  );
  const [engagementVideos, setEngagementVideos] = useState<
    Record<string, { views: number; likes: number; dislikes: number; comments: CommentItem[] }>
  >({});
  const [channelSubsMap, setChannelSubsMap] = useState<Record<string, number>>({});
  const [subscribedHandles, setSubscribedHandles] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.subs, []))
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
  const [localShopAds, setLocalShopAds] = useState<ShopAdItem[]>(() =>
    readJson<ShopAdItem[]>(STORAGE_KEYS.shopAds, [])
  );
  const [serverShopAds, setServerShopAds] = useState<ShopAdItem[]>([]);
  const [cloudShopAds, setCloudShopAds] = useState<ShopAdItem[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_APP_SETTINGS,
    ...readJson<Partial<AppSettings>>(STORAGE_KEYS.appSettings, {}),
  }));

  const localBlobUrlsRef = useRef<Map<string, string>>(new Map());
  const skipNextProfileSyncRef = useRef<boolean>(false);
  const profileHydratedRef = useRef<boolean>(false);
  const uploadsHydratedRef = useRef<boolean>(false);
  const resyncedIdsRef = useRef<Set<string>>(new Set());

  // Hydrate phone-uploaded videos & Jharkhand shop ads from server + IndexedDB on load,
  // and automatically re-sync any local upload missing on the server after an app update!
  useEffect(() => {
    let active = true;
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
    } catch {
      // ignore storage persist errors
    }

    void fetchServerShopAds().then((remoteShops) => {
      if (!active || remoteShops.length === 0) return;
      setServerShopAds(remoteShops);
    });

    const serverPromise = fetchServerPublishedVideos();
    const idbPromise = Promise.all([loadAllPublishedMediaUrls(), loadAllPublishedVideoRecords()]);

    void serverPromise.then((remoteList) => {
      if (!active || remoteList.length === 0) return;
      setServerVideos(remoteList);
    });

    void Promise.all([serverPromise, idbPromise]).then(([remoteList, [urlMap, records]]) => {
      if (!active) return;
      const remoteIdSet = new Set(remoteList.map((v) => v.id));
      const mergedUrls: Record<string, string> = { ...urlMap };
      const idbVideos: VideoItem[] = [];
      for (const rec of records) {
        idbVideos.push(rec.video);
        if (rec.blobUrl) {
          mergedUrls[rec.video.id] = rec.blobUrl;
        }
      }
      Object.entries(mergedUrls).forEach(([id, url]) => {
        if (!localBlobUrlsRef.current.has(id)) {
          localBlobUrlsRef.current.set(id, url);
        }
      });
      setPublishedMediaUrls((prev) => ({ ...mergedUrls, ...prev }));
      if (idbVideos.length > 0) {
        setLocalVideos((prev) => {
          const byId = new Map<string, VideoItem>();
          for (const v of prev) byId.set(v.id, v);
          let changed = false;
          const restored: VideoItem[] = [];
          for (const idbVid of idbVideos) {
            const existing = byId.get(idbVid.id);
            if (!existing) {
              restored.push(idbVid);
              changed = true;
            } else {
              const nextThumb = existing.thumbnail || idbVid.thumbnail || '';
              const nextAudio = existing.audioUrl || idbVid.audioUrl;
              const nextVideo = existing.videoUrl || idbVid.videoUrl;
              if (
                nextThumb !== existing.thumbnail ||
                nextAudio !== existing.audioUrl ||
                nextVideo !== existing.videoUrl
              ) {
                byId.set(idbVid.id, {
                  ...idbVid,
                  ...existing,
                  thumbnail: nextThumb,
                  audioUrl: nextAudio,
                  videoUrl: nextVideo,
                });
                changed = true;
              }
            }
          }
          if (!changed) return prev;
          return [...restored, ...prev.map((v) => byId.get(v.id) ?? v)];
        });
      }
      uploadsHydratedRef.current = true;

      // Auto-heal: if server lost an upload after an update/restart, restore it quietly from device backup
      for (const vid of idbVideos) {
        if (
          !vid?.id?.startsWith('upload-') ||
          remoteIdSet.has(vid.id) ||
          resyncedIdsRef.current.has(vid.id)
        ) {
          continue;
        }
        resyncedIdsRef.current.add(vid.id);
        void (async () => {
          try {
            let blobToUpload: Blob | null = null;
            const bUrl = mergedUrls[vid.id];
            if (bUrl && bUrl.startsWith('blob:')) {
              const r = await fetch(bUrl);
              if (r.ok) blobToUpload = await r.blob();
            }
            const restored = await saveVideoPermanentlyToServer(vid, blobToUpload);
            if (restored && active) {
              setServerVideos((prev) => [restored, ...prev.filter((x) => x.id !== restored.id)]);
            }
          } catch {
            // non-blocking auto-heal
          }
        })();
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Modals / Drawers
  const [weatherModalOpen, setWeatherModalOpen] = useState(false);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [notifPermission, setNotifPermission] = useState<SystemNotifPermission>(() =>
    getSystemNotificationPermission()
  );
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() =>
    isSystemNotificationPrefEnabled()
  );
  const [perAppNotifs, setPerAppNotifs] = useState<PerAppNotifPrefs>(() =>
    getPerAppNotifPrefs()
  );
  const [notifHistory, setNotifHistory] = useState<NotificationHistoryItem[]>(() =>
    getNotificationHistory()
  );
  const unreadNotifCount = useMemo(
    () => notifHistory.filter((item) => !item.read).length,
    [notifHistory]
  );
  const knownCloudVideoIdsRef = useRef<Set<string>>(new Set());
  const cloudVideosHydratedRef = useRef<boolean>(false);
  const knownCommentIdsRef = useRef<Set<string>>(new Set());
  const hydratedCommentVideosRef = useRef<Set<string>>(new Set());
  const [commentVideoId, setCommentVideoId] = useState<string | null>(null);
  const [shareVideo, setShareVideo] = useState<VideoItem | null>(null);
  const [activeLegalPage, setActiveLegalPage] = useState<LegalPageId | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const p = new URLSearchParams(window.location.search).get('page');
      if (p === 'about' || p === 'privacy' || p === 'terms' || p === 'contact') return p;
    } catch {
      // ignore URL error
    }
    return null;
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [ownerUnlockOpen, setOwnerUnlockOpen] = useState(false);
  const [ownerEmailInput, setOwnerEmailInput] = useState('');
  const [ownerPinInput, setOwnerPinInput] = useState('');
  const [ownerUnlockError, setOwnerUnlockError] = useState<string | null>(null);
  // Always LOCKED on every link/page open — unlocks ONLY via 5 taps on Logo + Owner Lock PIN
  const [ownerPanelUnlocked, setOwnerPanelUnlocked] = useState<boolean>(false);
  const [ownerApiToken, setOwnerApiToken] = useState<string | null>(null);
  const [ownerLockPin, setOwnerLockPin] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem('darshandhana_owner_pin_v1');
      return saved && /^\d{4,6}$/.test(saved) ? saved : '1008';
    } catch {
      return '1008';
    }
  });
  const maintenanceTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });

  // Strict Age-Locked Kids Mode (1–12 Years unlock; locks ALL other sections!)
  const [kidsLockState, setKidsLockState] = useState<KidsLockState>(() => loadKidsLockState());
  const [kidsSubSection, setKidsSubSection] = useState<KidsSubSection>('cartoon');
  const [kidsEpisodeId, setKidsEpisodeId] = useState<string | null>(null);

  const handleUnlockKidsWithAge = useCallback((age: number) => {
    const next: KidsLockState = { locked: true, childAge: age };
    setKidsLockState(next);
    saveKidsLockState(next);
    setWatchingVideoId(null);
    setMiniPlayerVideo(null);
  }, []);

  const handleParentExitKidsLock = useCallback(() => {
    const next: KidsLockState = { locked: false, childAge: null };
    setKidsLockState(next);
    saveKidsLockState(next);
    setActiveTab('home');
    setSelectedCategory('All');
  }, []);

  // Global single-video guarantee: whenever any video starts playing, pause all other <video> elements
  // and dismiss the floating mini player so two videos NEVER run at the same time!
  useEffect(() => {
    const handleMediaPlay = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source && detail.source !== 'mini-player') {
        setMiniPlayerVideo(null);
      }
    };
    const handleAnyVideoPlay = (e: Event) => {
      const playingEl = e.target as HTMLVideoElement | null;
      if (!playingEl || playingEl.tagName !== 'VIDEO') return;
      if (playingEl.muted && !playingEl.controls) return;
      document.querySelectorAll('video').forEach((v) => {
        if (v !== playingEl && !v.paused) {
          v.pause();
        }
      });
    };
    window.addEventListener('darshandhana-media-play', handleMediaPlay);
    document.addEventListener('play', handleAnyVideoPlay, true);
    return () => {
      window.removeEventListener('darshandhana-media-play', handleMediaPlay);
      document.removeEventListener('play', handleAnyVideoPlay, true);
    };
  }, []);

  const hasVerifiedSession = Boolean(
    (authUser && !authUser.isAnonymous && authUser.email) || completedAuth
  );
  const isMandatoryAuthGateOpen =
    authReady && splashPhase === 'done' && !kidsLockState.locked && !hasVerifiedSession;

  const modalOpen =
    weatherModalOpen ||
    commentVideoId !== null ||
    shareVideo !== null ||
    ownerUnlockOpen ||
    musicPickerVideo !== null ||
    isMandatoryAuthGateOpen;

  // Core 1-tap hide all buttons, 2-tap restore all buttons (video stays playing!)
  const { uiVisible, setUiVisible, feedback, screenTouchProps } = useImmersiveTouch({ modalOpen });
  const [navDockOpen, setNavDockOpen] = useState(true);

  const handleToggleNavDock = useCallback(() => {
    if (!uiVisible) {
      setUiVisible(true);
      setNavDockOpen(true);
      return;
    }
    setNavDockOpen((prev) => !prev);
  }, [uiVisible, setUiVisible]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Listen for Google Maps Platform Demo Key quota exhaustion events
  useEffect(() => {
    const handleQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Register Service Worker for real outside-the-app phone bar notifications
  useEffect(() => {
    try {
      const legacyKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && /vajra|fcm|bvm/i.test(k)) {
          legacyKeys.push(k);
        }
      }
      legacyKeys.forEach((k) => window.localStorage.removeItem(k));
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'vajrasetu') {
        window.history.replaceState({}, '', '/');
      }
    } catch {
      // ignore storage/history errors
    }
    void registerNotificationServiceWorker();
    void subscribeDeviceToWebPush();
    initMobileVolumeUnlock();

    const syncPerm = () => {
      const p = getSystemNotificationPermission();
      setNotifPermission(p);
      setNotifEnabled(isSystemNotificationPrefEnabled());
      if (p === 'granted') {
        void subscribeDeviceToWebPush();
      }
    };
    window.addEventListener('focus', syncPerm);
    document.addEventListener('visibilitychange', syncPerm);
    return () => {
      window.removeEventListener('focus', syncPerm);
      document.removeEventListener('visibilitychange', syncPerm);
    };
  }, []);

  // Auto-updating 100% Copyright-Free Discover News for Home -> All (refreshes every 3 min + on focus!)
  useEffect(() => {
    let active = true;
    const loadHomeDiscoverNews = async (force = false) => {
      try {
        const res = await fetchLiveNews({ category: 'top', lang: 'hi', force });
        if (!active || res.articles.length === 0) return;
        setHomeDiscoverNews(res.articles);
        setHomeDiscoverNewsUpdatedAt(res.updatedAt || 'Live');
      } catch {
        // Silently retry on next interval
      }
    };

    void loadHomeDiscoverNews(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadHomeDiscoverNews(true);
      }
    }, 3 * 60 * 1000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadHomeDiscoverNews(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Load 100% Copyright-Free Creative Commons music so it also plays inside Home -> All
  useEffect(() => {
    let active = true;

    const loadHomeSongs = async () => {
      try {
        const res = await searchLiveSongs({ mood: 'trending' });
        if (!active || res.songs.length === 0) return;

        const mapped: VideoItem[] = res.songs
          .filter((song) => !hasCopyrightRisk([song.title, song.artist]))
          .slice(0, 14)
          .map((song) => {
            const cleanArtist = song.artist.trim() || 'Free Music Creator';
            const handleSlug = cleanArtist
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '')
              .slice(0, 18);
            const initials = cleanArtist
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('') || 'FM';

            return {
              id: `pxb-song-${song.videoId}`,
              format: 'full',
              title: song.title,
              handle: `@${handleSlug || 'freemusic'}`,
              channelName: cleanArtist,
              subscribers: 0,
              caption: `${song.title} — ${cleanArtist} (100% Pixabay · Free Audio)`,
              hashtags: ['#Pixabay', '#FreeMusic', '#NoCopyright'],
              category: 'Free Songs',
              durationSec: 210,
              durationLabel: song.durationLabel || 'Free Audio',
              views: 0,
              likes: 0,
              comments: [],
              thumbnail: song.thumbnail,
              videoUrl: song.videoUrl,
              audioUrl: song.audioUrl,
              avatarBg: '#9333EA',
              avatarInitials: initials,
              publishedAt: song.timeAgo || 'Pixabay · Free',
              sceneTone: 'sunset',
              coinReward: 0,
              moderationStatus: 'approved',
            };
          });

        setLiveSongVideos(mapped);
      } catch {
        // Silently skip if offline; Songs tab has manual Refresh
      }
    };

    void loadHomeSongs();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadHomeSongs();
      }
    }, 10 * 60 * 1000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Load all 4 100% Copyright-Free Creative Commons sections (Short Video, Free Cinema, Nature & Tech, Poet / Shayari)
  // so they appear in Home -> All AND instantly inside each dedicated Home button section
  useEffect(() => {
    let active = true;
    const sections: YouTubeSectionId[] = ['shorts', 'movie_trailers', 'all_trailers', 'shayari'];

    const loadAllSections = async () => {
      try {
        const results = await Promise.allSettled(
          sections.map((section) => fetchYouTubeSection({ section, sub: 'all' }))
        );
        if (!active) return;

        setYtSectionsMap((prev) => {
          const next: Partial<Record<YouTubeSectionId, YouTubeSectionItem[]>> = { ...prev };
          let changed = false;
          results.forEach((result, idx) => {
            if (result.status === 'fulfilled' && result.value.items.length > 0) {
              next[sections[idx]] = result.value.items;
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      } catch {
        // Silently skip if offline; each Home section has its own Refresh button
      }
    };

    void loadAllSections();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadAllSections();
      }
    }, 10 * 60 * 1000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Infinite scroll loader for Shorts tab ("scroll karte jaye video aate jaye")
  const handleLoadMoreShorts = useCallback(async () => {
    if (shortsLoadingRef.current) return;
    shortsLoadingRef.current = true;
    setIsLoadingMoreShorts(true);

    const batches: Array<{ sub: string; q?: string; page?: number }> = [
      { sub: 'all', page: 2 },
      { sub: 'comedy' },
      { sub: 'dance' },
      { sub: 'motivation' },
      { sub: 'facts' },
      { sub: 'all', page: 3 },
      { sub: 'all', q: 'waterfall' },
      { sub: 'all', q: 'sunset' },
      { sub: 'all', q: 'ocean' },
      { sub: 'all', q: 'forest' },
      { sub: 'all', q: 'mountains' },
      { sub: 'all', q: 'stars' },
    ];

    const pick = batches[shortsBatchIndexRef.current % batches.length];
    shortsBatchIndexRef.current += 1;

    try {
      const res = await fetchYouTubeSection({
        section: 'shorts',
        sub: pick.sub,
        q: pick.q,
        page: pick.page,
      });
      if (res.items.length > 0) {
        setYtSectionsMap((prev) => {
          const existing = prev.shorts ?? [];
          const seenIds = new Set(existing.map((item) => item.videoId));
          const fresh = res.items.filter((item) => !seenIds.has(item.videoId));
          if (fresh.length === 0) return prev;
          return {
            ...prev,
            shorts: [...existing, ...fresh],
          };
        });
      }
    } catch {
      // Ignore offline errors
    } finally {
      shortsLoadingRef.current = false;
      setIsLoadingMoreShorts(false);
    }
  }, []);

  // Live Universal Search (debounced as user types OR immediate on Search submit!)
  const runLiveSearch = useCallback(async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (q.length < 2) {
      setLiveSearchResults([]);
      setIsSearchingLive(false);
      return;
    }
    setIsSearchingLive(true);
    try {
      const results = await searchLiveYouTubeVideos(q);
      setLiveSearchResults(results);
    } catch {
      // Keep existing results
    } finally {
      setIsSearchingLive(false);
    }
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setLiveSearchResults([]);
      setIsSearchingLive(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void runLiveSearch(q);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [searchQuery, runLiveSearch]);

  const handleMinimizeToMiniPlayer = useCallback(
    (video: VideoItem) => {
      setWatchingVideoId(null);
      setMiniPlayerVideo(video);
      showToast('Chhota Mini Player ON — Uper, niche, kahi bhi drag karein!');
    },
    [showToast]
  );

  // Unified Live Notification Banner + State Sync Listener (works 100% on Mobile & Desktop across both apps!)
  useEffect(() => {
    let dismissTimer: number | null = null;
    const onBanner = (ev: Event) => {
      const detail = (ev as CustomEvent<InAppBannerAlert>).detail;
      if (!detail) return;
      setLiveBannerAlert(detail);
      if (dismissTimer) window.clearTimeout(dismissTimer);
      dismissTimer = window.setTimeout(() => {
        setLiveBannerAlert((curr) => (curr?.id === detail.id ? null : curr));
      }, 5200);
    };
    const onPrefChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ enabled?: boolean; prefs?: PerAppNotifPrefs }>).detail;
      if (typeof detail?.enabled === 'boolean') {
        setNotifEnabled(detail.enabled);
      }
      if (detail?.prefs) {
        setPerAppNotifs(detail.prefs);
      } else {
        setPerAppNotifs(getPerAppNotifPrefs());
      }
    };
    const onHistoryChange = () => {
      setNotifHistory(getNotificationHistory());
    };
    window.addEventListener(IN_APP_NOTIF_BANNER_EVENT, onBanner);
    window.addEventListener(UNIFIED_NOTIF_CHANGE_EVENT, onPrefChange);
    window.addEventListener(NOTIF_HISTORY_CHANGE_EVENT, onHistoryChange);
    return () => {
      window.removeEventListener(IN_APP_NOTIF_BANNER_EVENT, onBanner);
      window.removeEventListener(UNIFIED_NOTIF_CHANGE_EVENT, onPrefChange);
      window.removeEventListener(NOTIF_HISTORY_CHANGE_EVENT, onHistoryChange);
      if (dismissTimer) window.clearTimeout(dismissTimer);
    };
  }, []);

  const handleToggleNotifications = useCallback(async () => {
    const next = !notifEnabled;
    setSystemNotificationPrefEnabled(next);
    setNotifEnabled(next);
    const updatedPrefs = getPerAppNotifPrefs();
    setPerAppNotifs(updatedPrefs);

    if (next) {
      const current = getSystemNotificationPermission();
      if (current === 'default') {
        try {
          const { permission } = await requestSystemNotificationPermission();
          setNotifPermission(permission);
        } catch {
          // Keep mobile in-app notifications active seamlessly
        }
      } else {
        setNotifPermission(current);
      }
      void sendSystemNotification({
        title: 'DarshanDhana & Samvad Alerts ON',
        body: 'Naye videos aur Samvad chat messages ke live alerts ab milenge!',
        tag: 'dd-unified-notif-on',
        source: activeTab === 'samvad' ? 'samvad' : 'darshandhana',
        force: true,
      });
    } else {
      showToast('Dono apps ke Notifications OFF kar diye gaye hain (ab alerts nahi aayenge).');
    }
  }, [notifEnabled, activeTab, showToast]);

  const handleToggleAppNotification = useCallback(
    (key: 'darshandhana' | 'samvad') => {
      const current = perAppNotifs[key];
      const updated = setPerAppNotifPref(key, !current);
      setPerAppNotifs(updated);
      setNotifEnabled(updated.master);
      const label = key === 'samvad' ? '2 · DarshanSamvad' : '1 · DarshanDhana';
      showToast(`${label} Notifications ${!current ? 'ON' : 'OFF'}`);
    },
    [perAppNotifs, showToast]
  );

  const handleSendTestNotification = useCallback(async () => {
    try {
      if (getSystemNotificationPermission() === 'default') {
        const perm = await requestSystemNotificationPermission();
        setNotifPermission(perm.permission);
      }
      const source: AppSectionKey = activeTab === 'samvad' ? 'samvad' : 'darshandhana';
      void sendSystemNotification({
        title: 'DarshanDhana',
        body: 'Test Notification Successful — Alerts ON hain!',
        tag: `dd-local-test-${Date.now()}`,
        source,
        actionType: 'system',
        url: source === 'samvad' ? '/?tab=samvad' : '/?tab=home',
        force: true,
      });
      showToast('Test Notification Successful!');
    } catch {
      showToast('Test Notification Successful!');
    }
  }, [activeTab, showToast]);

  // Automatic Live Weather startup load + 10-minute background refresh
  const weatherRef = useRef<WeatherState>(weather);
  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    let active = true;

    const refreshLiveWeather = async (allowManualOverride = false) => {
      const current = weatherRef.current;
      if (!allowManualOverride && current.updatedAt === 'Manual override') return;
      if (document.visibilityState === 'hidden') return;

      setIsWeatherLoading(true);
      try {
        const res =
          typeof current.lat === 'number' && typeof current.lng === 'number'
            ? await fetchLiveWeatherByCoords(current.lat, current.lng, {
                cityHint: current.city,
                includeForecast: false,
              })
            : await fetchLiveWeatherByCity(current.city || 'Kaua Kol', {
                includeForecast: false,
              });
        if (!active || !res.weather) return;
        setWeather((prev) => ({
          ...res.weather!,
          forecast: res.weather!.forecast ?? prev.forecast,
        }));
      } finally {
        if (active) setIsWeatherLoading(false);
      }
    };

    const initial = weatherRef.current;
    const isStale =
      !initial.isLive ||
      !initial.lastFetchedMs ||
      Date.now() - initial.lastFetchedMs > 10 * 60 * 1000;
    if (isStale && initial.updatedAt !== 'Manual override') {
      void refreshLiveWeather(true);
    }

    const intervalId = window.setInterval(() => {
      void refreshLiveWeather(false);
    }, 10 * 60 * 1000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const isFirebaseOwner = Boolean(
    authUser?.emailVerified &&
      authUser.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()
  );
  const isOwnerVerified = Boolean(
    ownerPanelUnlocked ||
      isFirebaseOwner ||
      (completedAuth?.role === 'owner' &&
        completedAuth.email.toLowerCase() === OWNER_EMAIL.toLowerCase())
  );
  // Owner Panel requires explicit unlock via 5-tap Logo + Lock PIN every time!
  const isOwnerAuthenticated = ownerPanelUnlocked;

  const effectiveAuthUser = useMemo(() => {
    if (authUser && !authUser.isAnonymous && authUser.email) {
      return {
        uid: authUser.uid,
        displayName: authUser.displayName,
        email: authUser.email,
        photoURL: authUser.photoURL,
        isAnonymous: false,
      };
    }
    if (completedAuth) {
      return {
        uid: completedAuth.uid,
        displayName: completedAuth.name,
        email: completedAuth.email,
        photoURL: null,
        isAnonymous: false,
      };
    }
    return null;
  }, [authUser, completedAuth]);

  const loginDateTimeLabel = useMemo(() => {
    const ms = completedAuth?.completedAtMs;
    if (!ms) return '';
    try {
      return new Date(ms).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return new Date(ms).toLocaleString();
    }
  }, [completedAuth?.completedAtMs]);

  // If Owner locks while on the owner tab, immediately return to public Home
  useEffect(() => {
    if (activeTab === 'owner' && !isOwnerAuthenticated) {
      setActiveTab('home');
    }
  }, [activeTab, isOwnerAuthenticated]);

  const currentAppKey: AppSectionKey = activeTab === 'samvad' ? 'samvad' : 'darshandhana';

  // Live Multi-App Telemetry Heartbeat (tracks entry, email ID, active duration, section 1/2 & leave)
  useEffect(() => {
    const sessionId = telemetrySessionIdRef.current;
    const sendHeartbeat = async () => {
      try {
        let fbToken: string | undefined;
        try {
          fbToken = await auth?.currentUser?.getIdToken?.();
        } catch {
          // optional
        }
        await fetch('/api/telemetry/heartbeat', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
          },
          body: JSON.stringify({
            sessionId,
            currentApp: currentAppKey,
            currentTab: activeTab,
            name: effectiveAuthUser?.displayName || completedAuth?.name || 'Visitor',
            email: effectiveAuthUser?.email || completedAuth?.email || '',
          }),
        });
      } catch {
        // ignore network hiccup
      }
    };

    void sendHeartbeat();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendHeartbeat();
      }
    }, 20000);

    const handleLeave = () => {
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            `/api/telemetry/leave?sessionId=${encodeURIComponent(sessionId)}`,
            new Blob([JSON.stringify({ sessionId })], { type: 'application/json' })
          );
        }
      } catch {
        // ignore
      }
    };

    window.addEventListener('pagehide', handleLeave);
    window.addEventListener('beforeunload', handleLeave);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', handleLeave);
      window.removeEventListener('beforeunload', handleLeave);
    };
  }, [
    currentAppKey,
    activeTab,
    effectiveAuthUser?.uid,
    effectiveAuthUser?.email,
    effectiveAuthUser?.displayName,
    completedAuth?.name,
    completedAuth?.email,
  ]);

  const voterId = useMemo(() => {
    if (effectiveAuthUser?.uid) return effectiveAuthUser.uid;
    try {
      const key = 'dd_device_voter_id_v1';
      const existing = window.localStorage.getItem(key);
      if (existing) return existing;
      const fresh = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, fresh);
      return fresh;
    } catch {
      return 'dev_guest';
    }
  }, [effectiveAuthUser?.uid]);

  // Hydrate genuine real-time views, 1-vote likes/dislikes, subscribers & comments from server
  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/engagement?voterId=${encodeURIComponent(voterId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            videos?: Record<
              string,
              { views: number; likes: number; dislikes: number; comments: CommentItem[] }
            >;
            channels?: Record<string, number>;
            viewer?: {
              likedIds?: string[];
              dislikedIds?: string[];
              subscribedHandles?: string[];
            };
          } | null
        ) => {
          if (cancelled || !data?.ok) return;
          if (data.videos) setEngagementVideos(data.videos);
          if (data.channels) setChannelSubsMap(data.channels);
          if (data.viewer) {
            if (Array.isArray(data.viewer.likedIds) && data.viewer.likedIds.length > 0) {
              setLikedIds((prev) => {
                const next = new Set(prev);
                data.viewer!.likedIds!.forEach((id) => next.add(id));
                return next;
              });
            }
            if (Array.isArray(data.viewer.dislikedIds) && data.viewer.dislikedIds.length > 0) {
              setDislikedIds((prev) => {
                const next = new Set(prev);
                data.viewer!.dislikedIds!.forEach((id) => next.add(id));
                return next;
              });
            }
            if (
              Array.isArray(data.viewer.subscribedHandles) &&
              data.viewer.subscribedHandles.length > 0
            ) {
              setSubscribedHandles((prev) => {
                const next = new Set(prev);
                data.viewer!.subscribedHandles!.forEach((h) => next.add(h));
                return next;
              });
            }
          }
        }
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [voterId]);

  // Real-Time WebSocket Activity & Engagement Listener across both apps
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;

    const connectWs = () => {
      if (closed) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        ws = new WebSocket(`${proto}//${window.location.host}/ws/samvad-chat`);
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as {
              type?: string;
              activity?: AppActivityEvent;
              kind?: 'view' | 'vote' | 'subscribe' | 'comment';
              videoId?: string;
              handle?: string;
              views?: number;
              likes?: number;
              dislikes?: number;
              subscribers?: number;
              comment?: {
                id: string;
                author: string;
                handle: string;
                text: string;
                time: string;
                likes: number;
                avatarBg: string;
              };
              action?: 'upsert' | 'delete';
              song?: unknown;
              deletedSongId?: string;
              alert?: {
                id: string;
                title: string;
                body: string;
                url: string;
                tag: string;
                image?: string;
                channelName?: string;
                mediaKind?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
                source?: 'darshandhana' | 'samvad';
                createdAtMs: number;
              };
            };
            if (msg.type === 'push_alert' && msg.alert) {
              const a = msg.alert;
              const targetApp: AppSectionKey =
                a.source === 'samvad' || a.url?.includes('samvad') ? 'samvad' : 'darshandhana';
              void sendSystemNotification({
                title: a.title,
                body: a.body,
                url: a.url || '/?tab=notifications',
                tag: a.tag || `dd-live-${a.createdAtMs}`,
                image: a.image,
                mediaPreview: a.image,
                mediaKind: a.mediaKind,
                channelLabel: a.channelName,
                source: targetApp,
                actionType: 'upload',
                force: true,
              });
              return;
            }
            if (msg.type === 'songs_updated') {
              window.dispatchEvent(
                new CustomEvent('darshandhana_songs_updated', {
                  detail: {
                    action: msg.action,
                    song: msg.song,
                    deletedSongId: msg.deletedSongId,
                  },
                })
              );
              return;
            }
            if (msg.type === 'engagement' && msg.kind) {
              window.dispatchEvent(
                new CustomEvent(ENGAGEMENT_WS_EVENT, {
                  detail: {
                    kind: msg.kind,
                    videoId: msg.videoId,
                    handle: msg.handle,
                    views: msg.views,
                    likes: msg.likes,
                    dislikes: msg.dislikes,
                    subscribers: msg.subscribers,
                    comment: msg.comment,
                  },
                })
              );
              if (msg.kind === 'view' && msg.videoId && typeof msg.views === 'number') {
                setEngagementVideos((prev) => {
                  const cur = prev[msg.videoId!] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
                  return { ...prev, [msg.videoId!]: { ...cur, views: msg.views! } };
                });
              } else if (
                msg.kind === 'vote' &&
                msg.videoId &&
                typeof msg.likes === 'number' &&
                typeof msg.dislikes === 'number'
              ) {
                setEngagementVideos((prev) => {
                  const cur = prev[msg.videoId!] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
                  return {
                    ...prev,
                    [msg.videoId!]: { ...cur, likes: msg.likes!, dislikes: msg.dislikes! },
                  };
                });
              } else if (
                msg.kind === 'subscribe' &&
                msg.handle &&
                typeof msg.subscribers === 'number'
              ) {
                setChannelSubsMap((prev) => ({
                  ...prev,
                  [msg.handle!.toLowerCase()]: msg.subscribers!,
                }));
              } else if (msg.kind === 'comment' && msg.videoId && msg.comment) {
                const mapped: CommentItem = {
                  id: msg.comment.id,
                  author: msg.comment.author,
                  handle: msg.comment.handle,
                  text: msg.comment.text,
                  timeAgo: msg.comment.time || 'Just now',
                  likes: Math.max(0, Number(msg.comment.likes) || 0),
                };
                setEngagementVideos((prev) => {
                  const cur = prev[msg.videoId!] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
                  const mergedComments = [
                    mapped,
                    ...cur.comments.filter((c) => c.id !== mapped.id),
                  ].slice(0, 200);
                  return {
                    ...prev,
                    [msg.videoId!]: { ...cur, comments: mergedComments },
                  };
                });
              }
              return;
            }
            if (msg.type === 'activity' && msg.activity) {
              const act = msg.activity;
              const isEntryEvent =
                act.actionType === 'entered_app' || act.actionType === 'switched_app';
              if (isEntryEvent) {
                // Entry notifications show to Owner only (to avoid public banner spam)
                if (!(isOwnerAuthenticated || isOwnerVerified)) return;
                if (act.uid === effectiveAuthUser?.uid) return;
              }
              const locallyDispatchedOwnActions = new Set([
                'uploaded_video',
                'liked_video',
                'subscribed_creator',
                'commented_video',
                'moderated_video',
                'deleted_video',
              ]);
              if (
                act.uid &&
                act.uid === effectiveAuthUser?.uid &&
                locallyDispatchedOwnActions.has(act.actionType)
              ) {
                return;
              }

              const mapActionType = (
                raw: string
              ): NotificationHistoryItem['actionType'] => {
                if (raw.includes('liked')) return 'like';
                if (raw.includes('subscribed')) return 'subscribe';
                if (raw.includes('comment')) return 'comment';
                if (raw.includes('uploaded_video')) return 'upload';
                if (raw.includes('moderated')) {
                  return /reject/i.test(act.summary) ? 'reject' : 'approve';
                }
                if (raw.includes('deleted')) return 'delete';
                if (raw.includes('signup') || raw.includes('login')) return 'auth';
                if (raw.includes('samvad')) return 'message';
                return 'system';
              };

              const appTitle =
                act.app === 'samvad' ? '2 · DarshanSamvad' : '1 · DarshanDhana';
              const channelBadge = act.channelHandle || act.channelName || act.channelId;
              void sendSystemNotification({
                title: `${appTitle} · ${act.userName || 'Member'}`,
                body: act.summary,
                tag: `ws-act-${act.id}`,
                source: act.app,
                actionType: mapActionType(act.actionType),
                channelLabel: channelBadge,
                mediaPreview: act.mediaUrl,
                mediaKind: act.mediaType,
                url: act.app === 'samvad' ? '/?tab=samvad' : '/',
              });
            }
          } catch {
            // ignore malformed frame
          }
        };
        ws.onclose = () => {
          if (!closed) {
            reconnectTimer = window.setTimeout(connectWs, 4500);
          }
        };
      } catch {
        // ignore offline WS
      }
    };

    connectWs();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [isOwnerAuthenticated, isOwnerVerified, effectiveAuthUser?.uid]);

  // 1. Auth Readiness, Server Session Recovery & Firestore Reachability Gate
  useEffect(() => {
    let active = true;
    const authSafetyTimer = window.setTimeout(() => {
      if (active) setAuthReady(true);
    }, 900);
    void firestoreReadyPromise.then((reachable) => {
      if (active) setFirestoreOnline(reachable);
    });
    void readGoogleRedirectResult().then((redirectCred) => {
      if (!active || !redirectCred?.user?.email) return;
      const u = redirectCred.user;
      const record: CompletedAuthRecord = {
        uid: u.uid,
        name: u.displayName?.trim() || u.email!.split('@')[0] || 'User',
        email: u.email!,
        role: u.email!.toLowerCase() === OWNER_EMAIL.toLowerCase() ? 'owner' : 'public',
        method: 'google',
        completedAtMs: Date.now(),
      };
      setCompletedAuth(record);
      saveCompletedAuthRecord(record);
      saveKnownMemberHint(record);
      void syncCompletedAuthToServer(record);
    });
    void fetch('/api/accounts/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { account?: CompletedAuthRecord | null } | null) => {
        if (!active) return;
        if (data?.account) {
          setCompletedAuth((prev) => prev || data.account || null);
          saveCompletedAuthRecord(data.account);
          saveKnownMemberHint(data.account);
          return;
        }
        const localSaved = loadCompletedAuthRecord();
        if (localSaved && (localSaved.email || localSaved.phone)) {
          void syncCompletedAuthToServer(localSaved).then((synced) => {
            if (!active || !synced) return;
            const preservedRole =
              localSaved.role === 'owner' &&
              localSaved.email.toLowerCase() === OWNER_EMAIL.toLowerCase()
                ? 'owner'
                : synced.role;
            const mergedRecord: CompletedAuthRecord = {
              ...synced,
              role: preservedRole,
            };
            setCompletedAuth(mergedRecord);
            saveCompletedAuthRecord(mergedRecord);
            saveKnownMemberHint(mergedRecord);
          });
        }
      })
      .catch(() => {
        // ignore network hiccup
      });
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      profileHydratedRef.current = false;
      setAuthUser(user);
      setAuthReady(true);
      if (user && !user.isAnonymous && user.email) {
        const record: CompletedAuthRecord = {
          uid: user.uid,
          name: user.displayName?.trim() || user.email.split('@')[0] || 'User',
          email: user.email,
          role: user.email.toLowerCase() === OWNER_EMAIL.toLowerCase() ? 'owner' : 'public',
          method: 'google',
          completedAtMs: Date.now(),
        };
        setCompletedAuth(record);
        saveCompletedAuthRecord(record);
        saveKnownMemberHint(record);
        void syncCompletedAuthToServer(record);
      }
      if (!user) {
        setPrivateContacts({});
      }
    });
    return () => {
      active = false;
      window.clearTimeout(authSafetyTimer);
      unsubscribe();
    };
  }, []);

  // 2. Real-time Firestore `videos` collection subscription (Loads directly onto Home immediately!)
  useEffect(() => {
    const unsubVideos = subscribePublicVideos(
      isFirebaseOwner,
      (items) => {
        // Alert outside the app when a brand-new video is uploaded by anyone
        if (!cloudVideosHydratedRef.current) {
          items.forEach((v) => knownCloudVideoIdsRef.current.add(v.id));
          cloudVideosHydratedRef.current = true;
        } else {
          for (const v of items) {
            if (!knownCloudVideoIdsRef.current.has(v.id)) {
              knownCloudVideoIdsRef.current.add(v.id);
              void sendSystemNotification({
                title: `🎬 ${v.channelName} uploaded a video`,
                body: v.title,
                tag: `video-${v.id}`,
                image: v.thumbnail,
                url: '/',
              });
            }
          }
        }
        setCloudVideos(items);
      },
      () => {
        // Firestore Rules in Firebase Console must allow read on /videos
      }
    );
    return () => {
      unsubVideos();
    };
  }, [isFirebaseOwner]);

  // 2b. Real-time Public Collections (Channels, Giveaways, App Settings) once auth & Firestore are ready
  useEffect(() => {
    if (!authReady || !firestoreOnline) return;
    const uid = authUser?.uid ?? null;

    const unsubChannels = subscribePublicChannels(
      isFirebaseOwner,
      uid,
      (items) => setCloudChannels(items),
      () => {}
    );

    const unsubGiveaways = subscribeGiveaways(
      (items) => setCloudGiveaways(items),
      () => {}
    );

    const unsubAppSettings = subscribeAppSettings(
      (remote) => setAppSettings(remote),
      () => {}
    );

    const unsubShopAds = subscribeShopAds(
      (items) => setCloudShopAds(items),
      () => {}
    );

    return () => {
      unsubChannels();
      unsubGiveaways();
      unsubAppSettings();
      unsubShopAds();
    };
  }, [authReady, firestoreOnline, authUser?.uid, isFirebaseOwner]);

  // 3. Authenticated User Private State Sync (Profile, Channel PII Contacts, Claimed Coupons)
  useEffect(() => {
    if (!authReady || !firestoreOnline || !authUser?.uid) return;
    const uid = authUser.uid;

    const unsubProfile = subscribeUserProfile(
      uid,
      (profile) => {
        if (profile) {
          skipNextProfileSyncRef.current = true;
          setCoins((prev) => Math.max(prev, profile.coins || 0));
          if (profile.weather?.city) {
            setWeather(profile.weather);
          }
          setLikedIds((prev) => new Set([...prev, ...(profile.likedVideoIds || [])]));
          setSavedIds((prev) => new Set([...prev, ...(profile.savedVideoIds || [])]));
          setSubscribedHandles((prev) => new Set([...prev, ...(profile.subscribedHandles || [])]));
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
        if (!hydratedCommentVideosRef.current.has(activeCommentVideoId)) {
          comments.forEach((c) => knownCommentIdsRef.current.add(c.id));
          hydratedCommentVideosRef.current.add(activeCommentVideoId);
        } else {
          for (const c of comments) {
            if (!knownCommentIdsRef.current.has(c.id)) {
              knownCommentIdsRef.current.add(c.id);
              void sendSystemNotification({
                title: `💬 New comment from ${c.author}`,
                body: c.text,
                tag: `comment-${c.id}`,
                url: '/',
              });
            }
          }
        }
        setCloudCommentsMap((prev) => ({ ...prev, [activeCommentVideoId]: comments }));
      },
      () => {}
    );
    return unsub;
  }, [authReady, firestoreOnline, activeCommentVideoId, cloudVideoIdSet]);

  // Persist user preferences + uploaded video records across refreshes & app updates
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.weather, JSON.stringify(weather));
      window.localStorage.setItem(STORAGE_KEYS.coins, JSON.stringify(coins));
      window.localStorage.setItem(STORAGE_KEYS.likes, JSON.stringify(Array.from(likedIds)));
      window.localStorage.setItem(STORAGE_KEYS.dislikes, JSON.stringify(Array.from(dislikedIds)));
      window.localStorage.setItem(
        STORAGE_KEYS.subs,
        JSON.stringify(Array.from(subscribedHandles))
      );
      window.localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(Array.from(savedIds)));
      window.localStorage.setItem(STORAGE_KEYS.claimed, JSON.stringify(claimedOffers));
      window.localStorage.setItem(STORAGE_KEYS.channels, JSON.stringify(localChannels));
      window.localStorage.setItem(STORAGE_KEYS.giveaways, JSON.stringify(localGiveaways));
      window.localStorage.setItem(STORAGE_KEYS.appSettings, JSON.stringify(appSettings));
      window.localStorage.setItem(STORAGE_KEYS.videoMusic, JSON.stringify(videoAudioOverrides));
    } catch {
      // Ignore storage quota errors
    }
    if (!uploadsHydratedRef.current) return;
    try {
      const userUploadsToSave = localVideos
        .filter((v) => v.id.startsWith('upload-'))
        .map((v) => ({
          ...v,
          videoUrl: v.videoUrl?.startsWith('blob:') ? undefined : v.videoUrl,
          audioUrl: v.audioUrl?.startsWith('blob:') ? undefined : v.audioUrl,
        }));
      try {
        window.localStorage.setItem(STORAGE_KEYS.uploadedVideos, JSON.stringify(userUploadsToSave));
      } catch {
        const compactUploads = userUploadsToSave.map((v) => ({
          ...v,
          thumbnail: v.thumbnail.startsWith('data:') ? '' : v.thumbnail,
        }));
        window.localStorage.setItem(STORAGE_KEYS.uploadedVideos, JSON.stringify(compactUploads));
      }
    } catch {
      // Ignore
    }
  }, [
    weather,
    coins,
    likedIds,
    dislikedIds,
    subscribedHandles,
    savedIds,
    claimedOffers,
    localChannels,
    localGiveaways,
    appSettings,
    localVideos,
    videoAudioOverrides,
  ]);

  // Apply dynamic Owner Theme & Hindu Festival Colours live across the entire app
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--dd-bg', appSettings.bgColor);
    root.style.setProperty('--dd-bg-end', appSettings.bgColorEnd);
    root.style.setProperty('--dd-accent', appSettings.accentColor);
    root.style.setProperty('--dd-surface', appSettings.surfaceColor);
    root.style.setProperty('--dd-text', appSettings.textColor);
    document.body.style.backgroundColor = appSettings.bgColor;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', appSettings.bgColor);
    }
  }, [appSettings]);

  // Merge Phone-Uploaded Server Videos + Firestore Videos + Local/Curated Videos
  const videos = useMemo(() => {
    const mergedMap = new Map<string, VideoItem>();
    const isCartoonFallback = (thumb?: string) =>
      !thumb || thumb.includes('video_village_dance');

    // 1. Server-saved phone uploads (always prefer verified live/IndexedDB blobUrl on this device!)
    for (const sv of serverVideos) {
      if (isCodeGeneratedVideoId(sv.id)) continue;
      const localMatch = localVideos.find((lv) => lv.id === sv.id);
      const preferredThumb = !isCartoonFallback(localMatch?.thumbnail)
        ? localMatch!.thumbnail
        : !isCartoonFallback(sv.thumbnail)
          ? sv.thumbnail
          : '';
      mergedMap.set(sv.id, {
        ...sv,
        videoUrl:
          localBlobUrlsRef.current.get(sv.id) ??
          publishedMediaUrls[sv.id] ??
          sv.videoUrl ??
          localMatch?.videoUrl,
        thumbnail: preferredThumb,
        comments: cloudCommentsMap[sv.id] ?? sv.comments ?? [],
      });
    }

    // 2. Live Firestore `videos` collection
    for (const v of cloudVideos) {
      if (isCodeGeneratedVideoId(v.id)) continue;
      const existing = mergedMap.get(v.id);
      const localMatch = localVideos.find((lv) => lv.id === v.id);
      const isUpload = v.id.startsWith('upload-');
      mergedMap.set(v.id, {
        ...v,
        videoUrl:
          localBlobUrlsRef.current.get(v.id) ??
          publishedMediaUrls[v.id] ??
          existing?.videoUrl ??
          v.videoUrl ??
          localMatch?.videoUrl,
        thumbnail:
          (!isCartoonFallback(existing?.thumbnail) ? existing?.thumbnail : '') ||
          (!isCartoonFallback(v.thumbnail) ? v.thumbnail : '') ||
          (!isCartoonFallback(localMatch?.thumbnail) ? localMatch?.thumbnail : '') ||
          (isUpload ? '' : ASSET_IMAGES.villageDance),
        comments: cloudCommentsMap[v.id] ?? v.comments,
      });
    }

    // 3. Local user uploads only
    for (const v of localVideos) {
      if (isCodeGeneratedVideoId(v.id)) continue;
      if (!mergedMap.has(v.id)) {
        const isUpload = v.id.startsWith('upload-');
        const hydratedBlobUrl =
          localBlobUrlsRef.current.get(v.id) ?? publishedMediaUrls[v.id];
        mergedMap.set(v.id, {
          ...v,
          thumbnail: isUpload
            ? !isCartoonFallback(v.thumbnail)
              ? v.thumbnail
              : ''
            : v.thumbnail || ASSET_IMAGES.villageDance,
          videoUrl: v.mediaKind === 'audio' ? v.videoUrl : hydratedBlobUrl ?? v.videoUrl,
          audioUrl: v.mediaKind === 'audio' ? hydratedBlobUrl ?? v.audioUrl : v.audioUrl,
        });
      }
    }
    // 4. Interleave 100% Copyright-Free Music, Free Cinema, Nature & Tech, Poet/Shayari & Shorts inside Home -> All
    const shortSectionVideos = (ytSectionsMap.shorts ?? []).map(youtubeSectionItemToVideoItem);
    const freeCinemaVideos = (ytSectionsMap.movie_trailers ?? []).map(
      youtubeSectionItemToVideoItem
    );
    const natureTechVideos = (ytSectionsMap.all_trailers ?? []).map(youtubeSectionItemToVideoItem);
    const shayariVideos = (ytSectionsMap.shayari ?? []).map(youtubeSectionItemToVideoItem);

    const motivationalStockVideos = INITIAL_VIDEOS.filter((v) =>
      v.id.startsWith('pxb-motiv-')
    );

    const pools = [
      motivationalStockVideos,
      liveSongVideos,
      freeCinemaVideos,
      shortSectionVideos,
      natureTechVideos,
      shayariVideos,
    ];
    const maxLen = Math.max(0, ...pools.map((p) => p.length));
    for (let i = 0; i < maxLen; i += 1) {
      for (const pool of pools) {
        const item = pool[i];
        if (item && !mergedMap.has(item.id)) {
          mergedMap.set(item.id, {
            ...item,
            comments: liveNewsCommentsMap[item.id] ?? item.comments,
          });
        }
      }
    }

    // Final safety sweep: allow ONLY Pixabay or original user uploads — ZERO T-Series, Bollywood, Movie Songs, or YouTube
    return Array.from(mergedMap.values())
      .filter(
        (v) =>
          !isLegacyCopyrightedVideoId(v.id) &&
          !hasYouTubeWatermark(v) &&
          isAllowedStockOrUserVideo(v) &&
          !hasCopyrightRisk([
            v.title,
            v.channelName,
            v.handle,
            v.caption,
            v.category,
            (v.hashtags ?? []).join(' '),
            v.videoUrl,
          ])
      )
      .map((v) => {
        const musicOverride = videoAudioOverrides[v.id];
        const eng = engagementVideos[v.id];
        const chSubs = channelSubsMap[(v.handle || '').toLowerCase()];
        const mergedComments = eng?.comments
          ? [
              ...eng.comments,
              ...(v.comments ?? []).filter((c) => !eng.comments.some((ec) => ec.id === c.id)),
            ]
          : v.comments ?? [];
        const base = musicOverride
          ? { ...v, audioUrl: musicOverride.audioUrl, customMusicTitle: musicOverride.trackTitle }
          : v;
        return {
          ...base,
          views: eng ? eng.views : 0,
          likes: eng ? eng.likes : 0,
          dislikes: eng ? eng.dislikes : 0,
          subscribers: typeof chSubs === 'number' ? chSubs : 0,
          comments: mergedComments,
        };
      });
  }, [
    serverVideos,
    cloudVideos,
    localVideos,
    ytSectionsMap,
    liveSongVideos,
    liveNewsCommentsMap,
    cloudCommentsMap,
    publishedMediaUrls,
    videoAudioOverrides,
    engagementVideos,
    channelSubsMap,
  ]);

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
    return Array.from(mergedMap.values()).map((ch) => ({
      ...ch,
      subscribers: channelSubsMap[(ch.handle || '').toLowerCase()] ?? 0,
    }));
  }, [cloudChannels, localChannels, privateContacts, channelSubsMap]);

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
    () =>
      videos.filter(
        (v) => v.moderationStatus !== 'rejected' && v.moderationStatus !== 'pending'
      ),
    [videos]
  );

  const shortVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const isSafeShort = (v: VideoItem) =>
      !hasYouTubeWatermark(v) &&
      isAllowedStockOrUserVideo(v) &&
      !hasCopyrightRisk([
        v.title,
        v.channelName,
        v.handle,
        v.caption,
        v.category,
        (v.hashtags ?? []).join(' '),
        v.videoUrl,
      ]);

    const liveAndUserShorts = approvedVideos.filter(
      (v) => v.format === 'short' && isSafeShort(v)
    );
    const seen = new Set(liveAndUserShorts.map((v) => v.id));
    const stockExtras = FREE_STOCK_DEMO_SHORTS.filter(
      (s) => !seen.has(s.id) && isSafeShort(s)
    );
    const combined =
      liveAndUserShorts.length > 0
        ? [...liveAndUserShorts, ...stockExtras]
        : stockExtras;

    return combined
      .filter((v) => {
        if (!q) return true;
        return (
          v.title.toLowerCase().includes(q) ||
          v.handle.toLowerCase().includes(q) ||
          v.caption.toLowerCase().includes(q)
        );
      })
      .map((v) => {
        const musicOverride = videoAudioOverrides[v.id];
        return musicOverride
          ? { ...v, audioUrl: musicOverride.audioUrl, customMusicTitle: musicOverride.trackTitle }
          : v;
      });
  }, [approvedVideos, searchQuery, videoAudioOverrides]);

  const fullVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    // Merge approvedVideos with FREE_STOCK_DEMO_SHORTS (deduped) so Short Videos ALWAYS appear in both All and Short Video
    const seenIds = new Set<string>();
    const combinedCandidates: VideoItem[] = [];
    for (const v of approvedVideos) {
      if (!seenIds.has(v.id)) {
        seenIds.add(v.id);
        combinedCandidates.push(v);
      }
    }
    for (const s of shortVideos) {
      if (!seenIds.has(s.id)) {
        seenIds.add(s.id);
        combinedCandidates.push(s);
      }
    }

    return combinedCandidates.filter((v) => {
      // Exclude deleted Documentary & Cricket items completely
      if (
        v.category === 'Documentary' ||
        v.category === 'Score Update' ||
        v.category === 'Pitch & Predictions' ||
        v.category === 'Match Schedule' ||
        v.id.startsWith('pxb-doc-')
      ) {
        return false;
      }
      // Route all Kids items strictly into Kids Zone
      if (
        v.category === 'Kids Learning' ||
        v.category === 'Kids Puzzle' ||
        v.category === 'Kids Cartoon' ||
        v.category === 'Kids Zone (4-12)' ||
        v.id.startsWith('pxb-kids-')
      ) {
        return false;
      }
      if (
        selectedCategory === 'My Uploads' &&
        !v.id.startsWith('upload-') &&
        (!authUser || v.ownerUid !== authUser.uid)
      ) {
        return false;
      }
      // Keep Shorts visible in BOTH 'All' and 'Short Video'
      if (selectedCategory !== 'All' && selectedCategory !== 'My Uploads') {
        const hay = `${v.title} ${v.channelName} ${v.caption} ${v.category}`.toLowerCase();
        if (selectedCategory === 'Short Video') {
          if (v.format !== 'short' && v.category !== 'Short Video') return false;
        } else if (selectedCategory === 'Space Knowledge') {
          const isSpaceKnow =
            v.category === 'Space Knowledge' ||
            /(black hole|james webb|solar flare|iss|bennu|galaxy|space knowledge|solar system)/i.test(
              hay
            );
          if (!isSpaceKnow) return false;
        } else if (selectedCategory === 'Space History') {
          const isSpaceHist =
            v.category === 'Space History' ||
            /(apollo|cassini|jpl|space history|moon landing|1969)/i.test(hay);
          if (!isSpaceHist) return false;
        } else if (selectedCategory === 'Gautam Buddha') {
          const isBuddha =
            v.category === 'Gautam Buddha' || /(gautam|goutam|buddha|budha|bodhi)/i.test(hay);
          if (!isBuddha) return false;
        } else if (selectedCategory === 'Poet / Shayari') {
          if (v.category !== 'Poet / Shayari' && v.category !== 'Gautam Buddha') return false;
        } else if (v.category !== selectedCategory) {
          return false;
        }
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
  }, [approvedVideos, shortVideos, selectedCategory, searchQuery, authUser]);

  const liveSearchResultsWithMusic = useMemo(
    () =>
      liveSearchResults.map((v) => {
        const musicOverride = videoAudioOverrides[v.id];
        return musicOverride
          ? { ...v, audioUrl: musicOverride.audioUrl, customMusicTitle: musicOverride.trackTitle }
          : v;
      }),
    [liveSearchResults, videoAudioOverrides]
  );

  const handleOpenMusicPicker = useCallback((video: VideoItem) => {
    setMusicPickerVideo(video);
  }, []);

  const userChannels = useMemo(
    () => channels.filter((c) => c.isUserOwned),
    [channels]
  );

  const watchingVideo = useMemo(() => {
    if (!watchingVideoId) return null;
    const base =
      approvedVideos.find((v) => v.id === watchingVideoId) ??
      (watchingVideoFallback?.id === watchingVideoId ? watchingVideoFallback : null);
    if (!base) return null;
    const musicOverride = videoAudioOverrides[base.id];
    return musicOverride
      ? { ...base, audioUrl: musicOverride.audioUrl, customMusicTitle: musicOverride.trackTitle }
      : base;
  }, [approvedVideos, watchingVideoId, watchingVideoFallback, videoAudioOverrides]);

  const commentVideo = useMemo(
    () => videos.find((v) => v.id === commentVideoId) ?? null,
    [videos, commentVideoId]
  );

  const handleSignIn = useCallback(async () => {
    try {
      const result = await signInWithGoogle();
      if (result.user.email) {
        const record: CompletedAuthRecord = {
          uid: result.user.uid,
          name: result.user.displayName?.trim() || result.user.email.split('@')[0] || 'Creator',
          email: result.user.email,
          role: result.user.email.toLowerCase() === OWNER_EMAIL.toLowerCase() ? 'owner' : 'public',
          method: 'google',
          completedAtMs: Date.now(),
        };
        setCompletedAuth(record);
        saveCompletedAuthRecord(record);
        void syncCompletedAuthToServer(record);
      }
      showToast(`Welcome, ${result.user.displayName ?? 'Creator'}!`);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') return;
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithGoogleRedirect();
          return;
        } catch {
          // continue to notice
        }
      }
      if (code === 'auth/operation-not-allowed') {
        showToast('Firebase Console -> Authentication me Google Sign-In enable karein.');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        showToast('Is link par Google popup domain authorized nahi hai — please niche form se sign up karein.');
        return;
      }
      showToast('Google Sign-In complete nahi ho paya. Dobara try karein.');
    }
  }, [showToast]);

  const handleGateGoogleAuth = useCallback(
    async (): Promise<{ ok: boolean; error?: string }> => {
      try {
        const result = await signInWithGoogle();
        const email = result.user.email?.trim() || '';
        if (email) {
          const record: CompletedAuthRecord = {
            uid: result.user.uid,
            name: result.user.displayName?.trim() || email.split('@')[0] || 'Member',
            email,
            role: email.toLowerCase() === OWNER_EMAIL.toLowerCase() ? 'owner' : 'public',
            method: 'google',
            completedAtMs: Date.now(),
          };
          setCompletedAuth(record);
          saveCompletedAuthRecord(record);
          void syncCompletedAuthToServer(record);
        }
        showToast(`Swagat hai, ${result.user.displayName ?? 'Member'}!`);
        return { ok: true };
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/unauthorized-domain') {
          return {
            ok: false,
            error:
              'Shared link par Google popup domain verified nahi hai — niche apna Naam व Mobile/Gmail daal kar turant 1-click me App kholein!',
          };
        }
        if (code === 'auth/popup-blocked') {
          const isInAppWebView = /FBAN|FBAV|Instagram|WhatsApp|WebView|; wv\)/i.test(
            typeof navigator !== 'undefined' ? navigator.userAgent : ''
          );
          if (!isInAppWebView) {
            try {
              await signInWithGoogleRedirect();
              return { ok: true };
            } catch {
              // fall through to inline form prompt
            }
          }
          return {
            ok: false,
            error:
              'Mobile / WhatsApp browser ne Google popup block kiya — niche apna Naam व Mobile/Gmail daal kar turant App kholein.',
          };
        }
        if (code === 'auth/popup-closed-by-user') {
          return {
            ok: false,
            error:
              'Google login window band ho gaya — dubara try karein ya niche Mobile/Gmail daal kar turant kholein.',
          };
        }
        return {
          ok: false,
          error:
            'Google login is browser me open nahi ho paya — niche apna Naam व Mobile/Gmail daal kar turant App kholein.',
        };
      }
    },
    [showToast]
  );

  const handleCompleteGateSignup = useCallback(async (record: CompletedAuthRecord) => {
    setCompletedAuth(record);
    saveCompletedAuthRecord(record);
    saveKnownMemberHint(record);
    const serverSaved = await syncCompletedAuthToServer(record);
    if (serverSaved && serverSaved.uid) {
      setCompletedAuth(serverSaved);
      saveCompletedAuthRecord(serverSaved);
      saveKnownMemberHint(serverSaved);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
    } catch {
      // ignore if user was signed up via local form
    }
    try {
      await fetch('/api/accounts/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // ignore offline
    }
    setCompletedAuth(null);
    saveCompletedAuthRecord(null);
    showToast('Account signed out');
  }, [showToast]);

  const mergedShopAds = useMemo<ShopAdItem[]>(() => {
    const map = new Map<string, ShopAdItem>();
    for (const ad of DEFAULT_JHARKHAND_SHOP_ADS) map.set(ad.id, ad);
    for (const ad of serverShopAds) map.set(ad.id, ad);
    for (const ad of cloudShopAds) map.set(ad.id, ad);
    for (const ad of localShopAds) {
      const prev = map.get(ad.id);
      if (!prev || (ad.updatedAtMs ?? 0) >= (prev.updatedAtMs ?? 0)) {
        map.set(ad.id, ad);
      }
    }
    return Array.from(map.values())
      .filter((a) => a.state === 'Jharkhand')
      .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
  }, [localShopAds, serverShopAds, cloudShopAds]);

  const handleSaveShopAd = useCallback(
    async (ad: ShopAdItem, isEdit: boolean) => {
      setLocalShopAds((prev) => {
        const next = [ad, ...prev.filter((item) => item.id !== ad.id)];
        try {
          window.localStorage.setItem(STORAGE_KEYS.shopAds, JSON.stringify(next.slice(0, 60)));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      setServerShopAds((prev) => [ad, ...prev.filter((item) => item.id !== ad.id)]);

      showToast(
        isEdit
          ? `Shop Ad manually update ho gaya! (${ad.uniqueShopId})`
          : `Shop Ad live ho gaya! Unique ID: ${ad.uniqueShopId}`
      );

      const savedRemote = await saveShopAdToServer(ad);
      const finalAd = savedRemote ?? ad;
      if (savedRemote) {
        setServerShopAds((prev) => [savedRemote, ...prev.filter((item) => item.id !== savedRemote.id)]);
      }
      if (authUser?.uid) {
        void saveShopAdToCloud(authUser.uid, finalAd);
      }
    },
    [authUser?.uid, showToast]
  );

  const handleDeleteShopAd = useCallback(
    async (adId: string) => {
      setLocalShopAds((prev) => {
        const next = prev.filter((item) => item.id !== adId);
        try {
          window.localStorage.setItem(STORAGE_KEYS.shopAds, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
      setServerShopAds((prev) => prev.filter((item) => item.id !== adId));
      setCloudShopAds((prev) => prev.filter((item) => item.id !== adId));
      showToast('Shop Ad delete kar diya gaya.');
      void deleteShopAdFromServer(adId);
      if (authUser?.uid) {
        void deleteShopAdFromCloud(adId);
      }
    },
    [authUser?.uid, showToast]
  );

  const handleToggleShopPlanStatus = useCallback(
    async (ad: ShopAdItem) => {
      const nextStatus: ShopAdItem['planStatus'] =
        ad.planStatus === 'active' ? 'pending_payment' : 'active';
      const updated: ShopAdItem = {
        ...ad,
        planStatus: nextStatus,
        updatedAt: nextStatus === 'active' ? 'Active Plan' : 'Pending Payment',
        updatedAtMs: Date.now(),
      };
      await handleSaveShopAd(updated, true);
    },
    [handleSaveShopAd]
  );

  const handleToggleLike = useCallback(
    (videoId: string) => {
      const wasLiked = likedIds.has(videoId);
      const nextVote: 'like' | 'none' = wasLiked ? 'none' : 'like';
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (wasLiked) next.delete(videoId);
        else next.add(videoId);
        return next;
      });
      if (!wasLiked) {
        setDislikedIds((prev) => {
          if (!prev.has(videoId)) return prev;
          const next = new Set(prev);
          next.delete(videoId);
          return next;
        });
      }
      void fetch('/api/engagement/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, voterId, vote: nextVote }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean; likes?: number; dislikes?: number } | null) => {
          if (data?.ok && typeof data.likes === 'number' && typeof data.dislikes === 'number') {
            setEngagementVideos((prev) => {
              const cur = prev[videoId] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
              return { ...prev, [videoId]: { ...cur, likes: data.likes!, dislikes: data.dislikes! } };
            });
          }
        })
        .catch(() => {});

      if (authUser && cloudVideoIdSet.has(videoId)) {
        void updateVideoLikeInCloud(videoId, wasLiked ? -1 : 1);
      }
      if (!wasLiked) {
        const target = videos.find((v) => v.id === videoId);
        const actorName = effectiveAuthUser?.displayName || 'Member';
        void sendSystemNotification({
          title: `❤️ लाइक · Video Liked (${target?.channelName || 'Creator'})`,
          body: `${actorName} liked: ${target?.title || 'Copyright-Free Video'}`,
          tag: `like-${videoId}`,
          source: 'darshandhana',
          actionType: 'like',
          channelLabel: target?.handle || '@darshandhana',
          mediaPreview: target?.thumbnail,
          mediaKind: 'photo',
          image: target?.thumbnail,
          url: '/?tab=home',
        });
        void fetch('/api/telemetry/event', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app: 'darshandhana',
            uid: voterId,
            userName: actorName,
            userEmail: effectiveAuthUser?.email || '',
            actionType: 'liked_video',
            summary: `लाइक किया · Liked "${target?.title || videoId}"`,
            channelHandle: target?.handle,
            channelName: target?.channelName,
            mediaUrl: target?.thumbnail,
            mediaType: 'image',
          }),
        }).catch(() => {});
      }
    },
    [likedIds, voterId, authUser, cloudVideoIdSet, videos, effectiveAuthUser]
  );

  const handleToggleDislike = useCallback(
    (videoId: string) => {
      const wasDisliked = dislikedIds.has(videoId);
      const nextVote: 'dislike' | 'none' = wasDisliked ? 'none' : 'dislike';
      setDislikedIds((prev) => {
        const next = new Set(prev);
        if (wasDisliked) next.delete(videoId);
        else next.add(videoId);
        return next;
      });
      if (!wasDisliked) {
        setLikedIds((prev) => {
          if (!prev.has(videoId)) return prev;
          const next = new Set(prev);
          next.delete(videoId);
          return next;
        });
      }
      void fetch('/api/engagement/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, voterId, vote: nextVote }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean; likes?: number; dislikes?: number } | null) => {
          if (data?.ok && typeof data.likes === 'number' && typeof data.dislikes === 'number') {
            setEngagementVideos((prev) => {
              const cur = prev[videoId] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
              return { ...prev, [videoId]: { ...cur, likes: data.likes!, dislikes: data.dislikes! } };
            });
          }
        })
        .catch(() => {});
    },
    [dislikedIds, voterId]
  );

  const handleToggleSubscribe = useCallback(
    (handle: string) => {
      const willSubscribe = !subscribedHandles.has(handle);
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

      void fetch('/api/engagement/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle, voterId, subscribed: willSubscribe }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean; handle?: string; subscribers?: number } | null) => {
          if (data?.ok && typeof data.subscribers === 'number') {
            setChannelSubsMap((prev) => ({
              ...prev,
              [(data.handle || handle).toLowerCase()]: data.subscribers!,
            }));
          }
        })
        .catch(() => {});

      if (willSubscribe) {
        const actorName = effectiveAuthUser?.displayName || 'Member';
        void sendSystemNotification({
          title: `🔔 सब्सक्राइब · Subscribed ${handle}`,
          body: `अब ${handle} के नए वीडियो व अलर्ट्स तुरंत मिलेंगे · Live creator updates enabled.`,
          tag: `sub-${handle}`,
          source: 'darshandhana',
          actionType: 'subscribe',
          channelLabel: handle,
          url: '/?tab=home',
        });

        void fetch('/api/telemetry/event', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app: 'darshandhana',
            uid: voterId,
            userName: actorName,
            userEmail: effectiveAuthUser?.email || '',
            actionType: 'subscribed_creator',
            summary: `चैनल सब्सक्राइब · Subscribed to ${handle}`,
            channelHandle: handle,
          }),
        }).catch(() => {});

        void subscribeDeviceToWebPush();
        if (getSystemNotificationPermission() === 'default') {
          void requestSystemNotificationPermission().then(({ permission }) => {
            setNotifPermission(permission);
            if (permission === 'granted') {
              setNotifEnabled(true);
              void subscribeDeviceToWebPush();
            }
          });
        }
      }
    },
    [subscribedHandles, voterId, effectiveAuthUser, showToast]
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
    (videoId: string, text: string, customName?: string, customEmail?: string) => {
      const activeUserChannel = userChannels.find((c) => c.id === activeChannelId);
      const authorName =
        customName?.trim() ||
        effectiveAuthUser?.displayName?.trim() ||
        activeUserChannel?.name ||
        'DarshanDhana User';
      const authorEmail =
        customEmail?.trim() ||
        effectiveAuthUser?.email?.trim() ||
        activeUserChannel?.email?.trim() ||
        '';
      const authorHandle =
        authorEmail || activeUserChannel?.handle || '@darshandhana_user';
      const newComment: CommentItem = {
        id: `c-${Date.now()}`,
        author: authorName,
        handle: authorHandle,
        email: authorEmail || undefined,
        text,
        timeAgo: 'Just now',
        likes: 0,
      };

      knownCommentIdsRef.current.add(newComment.id);
      setEngagementVideos((prev) => {
        const cur = prev[videoId] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
        return {
          ...prev,
          [videoId]: {
            ...cur,
            comments: [newComment, ...cur.comments.filter((c) => c.id !== newComment.id)].slice(
              0,
              200
            ),
          },
        };
      });
      void fetch('/api/engagement/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId,
          comment: {
            id: newComment.id,
            author: newComment.author,
            handle: newComment.handle,
            text: newComment.text,
            time: 'Just now',
            likes: 0,
            avatarBg: '#E11D48',
          },
        }),
      }).catch(() => {});

      const targetVideo = videos.find((v) => v.id === videoId);
      void sendSystemNotification({
        title: `💬 नया कमेंट · ${authorName} commented`,
        body: targetVideo ? `"${text}" · ${targetVideo.title}` : text,
        tag: `comment-${newComment.id}`,
        source: 'darshandhana',
        actionType: 'comment',
        channelLabel: targetVideo?.handle || authorHandle,
        mediaPreview: targetVideo?.thumbnail,
        mediaKind: 'photo',
        image: targetVideo?.thumbnail,
        url: '/?tab=home',
      });

      void fetch('/api/telemetry/event', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: 'darshandhana',
          uid: voterId,
          userName: authorName,
          userEmail: authorEmail,
          actionType: 'commented_video',
          summary: `कमेंट · Commented on "${targetVideo?.title || videoId}": "${text.slice(0, 70)}"`,
          channelHandle: targetVideo?.handle,
          channelName: targetVideo?.channelName,
          mediaUrl: targetVideo?.thumbnail,
          mediaType: 'image',
        }),
      }).catch(() => {});

      if (authUser && cloudVideoIdSet.has(videoId)) {
        void addCommentToCloud(authUser.uid, videoId, newComment)
          .then(() => showToast('Comment saved live!'))
          .catch(() => showToast('Comment posted live!'));
      } else if (videoId.startsWith('pxb-')) {
        setLiveNewsCommentsMap((prev) => ({
          ...prev,
          [videoId]: [newComment, ...(prev[videoId] ?? [])],
        }));
        showToast('Comment posted live!');
      } else {
        setLocalVideos((prev) =>
          prev.map((v) =>
            v.id === videoId ? { ...v, comments: [newComment, ...v.comments] } : v
          )
        );
        showToast('Comment posted live!');
      }
    },
    [authUser, voterId, effectiveAuthUser, userChannels, activeChannelId, cloudVideoIdSet, videos, showToast]
  );

  const handleCoinEarned = useCallback(
    (_videoId: string, _amount: number) => {
      // No public Rs/Coin popups while watching videos
    },
    []
  );

  const handlePublishVideo = useCallback(
    (newVideo: VideoItem, mediaBlob?: Blob | null) => {
      if (newVideo.videoUrl) {
        localBlobUrlsRef.current.set(newVideo.id, newVideo.videoUrl);
        setPublishedMediaUrls((prev) => ({ ...prev, [newVideo.id]: newVideo.videoUrl! }));
      }
      const enriched: VideoItem = {
        ...newVideo,
        ownerUid: authUser?.uid || 'guest_creator',
      };

      // 1. Show IMMEDIATELY on Home + persist synchronously so refresh never loses it
      setLocalVideos((prev) => {
        const next = [enriched, ...prev.filter((v) => v.id !== enriched.id)];
        try {
          const uploadsOnly = next
            .filter((v) => v.id.startsWith('upload-'))
            .map((v) => ({
              ...v,
              videoUrl: v.videoUrl?.startsWith('blob:') ? undefined : v.videoUrl,
            }));
          try {
            window.localStorage.setItem(STORAGE_KEYS.uploadedVideos, JSON.stringify(uploadsOnly));
          } catch {
            const compact = uploadsOnly.map((v) => ({
              ...v,
              thumbnail: v.thumbnail.startsWith('data:') ? '' : v.thumbnail,
            }));
            window.localStorage.setItem(STORAGE_KEYS.uploadedVideos, JSON.stringify(compact));
          }
        } catch {
          // Ignore quota errors
        }
        return next;
      });
      setServerVideos((prev) => [enriched, ...prev.filter((v) => v.id !== enriched.id)]);

      const isPendingApproval = enriched.moderationStatus === 'pending';
      if (!isPendingApproval) {
        setLatestPublishedId(enriched.id);
      }
      setWatchingVideoId(null);
      setViewingChannelHandle(null);
      setActiveTab(isPendingApproval ? 'profile' : 'home');
      setSelectedCategory('All');
      setSearchQuery('');
      setUiVisible(true);
      setNavDockOpen(true);
      window.scrollTo(0, 0);
      window.requestAnimationFrame(() => window.scrollTo(0, 0));
      window.setTimeout(() => window.scrollTo(0, 0), 80);

      knownCloudVideoIdsRef.current.add(enriched.id);
      void sendSystemNotification({
        title: isPendingApproval
          ? `⏳ वीडियो समीक्षा में · Pending Approval (${enriched.channelName})`
          : `🎬 नया वीडियो · New Video (${enriched.channelName})`,
        body: enriched.title,
        tag: `video-${enriched.id}`,
        source: 'darshandhana',
        actionType: 'upload',
        channelLabel: enriched.handle,
        mediaPreview: enriched.thumbnail,
        mediaKind: 'photo',
        image: enriched.thumbnail,
        url: '/?tab=home',
      });
      void fetch('/api/telemetry/event', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: 'darshandhana',
          uid: effectiveAuthUser?.uid || 'creator',
          userName: effectiveAuthUser?.displayName || enriched.channelName,
          userEmail: effectiveAuthUser?.email || '',
          actionType: 'uploaded_video',
          summary: `नया वीडियो अपलोड · Uploaded "${enriched.title}" (${enriched.handle})`,
          channelHandle: enriched.handle,
          channelName: enriched.channelName,
          mediaUrl: enriched.thumbnail,
          mediaType: 'image',
        }),
      }).catch(() => {});

      if (!isPendingApproval) {
        void broadcastPushNotificationToAll({
          title: `${enriched.channelName} • ${enriched.mediaKind === 'audio' ? 'New Audio' : enriched.format === 'short' ? 'New Short' : 'New Video'}`,
          body: `${enriched.title} — Dekhne ke liye tap karein!`,
          url: enriched.format === 'short' ? '/?tab=shorts' : `/?watch=${encodeURIComponent(enriched.id)}`,
          tag: `dd-upload-${enriched.id}`,
          image: enriched.thumbnail && /^https?:\/\//i.test(enriched.thumbnail) ? enriched.thumbnail : undefined,
        });
        showToast('Original Video upload ho gaya — Home par live dikh gaya!');
      } else {
        showToast(
          'Aapka Original Video Admin Approval ke liye bhej diya gaya hai — Admin Approve karega tabhi Public ko dikhega!'
        );
      }

      // 2. Save offline copy in IndexedDB
      void savePublishedVideoRecord(enriched, mediaBlob ?? null);

      // 3. Upload Phone Gallery video to free built-in app server (/uploads/...) & sync metadata to Firestore
      void (async () => {
        const savedOnServer = await saveVideoPermanentlyToServer(
          enriched,
          mediaBlob ?? null,
          effectiveAuthUser?.email || null
        );
        if (savedOnServer) {
          setServerVideos((prev) => [
            savedOnServer,
            ...prev.filter((v) => v.id !== savedOnServer.id),
          ]);
          setLocalVideos((prev) =>
            prev.map((v) =>
              v.id === savedOnServer.id
                ? {
                    ...v,
                    videoUrl: savedOnServer.videoUrl ?? v.videoUrl,
                    thumbnail: savedOnServer.thumbnail || v.thumbnail,
                  }
                : v
            )
          );
        }

        try {
          const uid = authUser?.uid || (await ensureFirebaseUid());
          await publishVideoToCloud(uid, {
            ...enriched,
            ownerUid: uid,
            videoUrl: savedOnServer?.videoUrl,
            thumbnail: savedOnServer?.thumbnail ?? enriched.thumbnail,
          });
          showToast('Video Phone se Upload & Permanent Save ho gaya!');
        } catch {
          if (savedOnServer) {
            showToast('Video Phone se Permanent Upload ho gaya! Home par hamesha dikhega.');
          }
        }
      })();
    },
    [authUser, effectiveAuthUser?.email, setUiVisible, showToast]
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

      void fetch('/api/telemetry/event', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: 'darshandhana',
          uid: effectiveAuthUser?.uid || 'creator',
          userName: effectiveAuthUser?.displayName || channel.name,
          userEmail: effectiveAuthUser?.email || channel.email || '',
          actionType: 'created_channel',
          summary: `Created Creator Channel "${channel.name}" (${channel.handle})`,
          channelId: channel.id,
          channelName: channel.name,
          channelHandle: channel.handle,
        }),
      }).catch(() => {});

      if (authUser) {
        void createChannelInCloud(authUser.uid, enriched)
          .then(() => showToast(`Channel "${channel.name}" saved to Firebase!`))
          .catch(() => showToast(`Channel "${channel.name}" created locally!`));
      } else {
        showToast(`Separate channel "${channel.name}" created! Sign in to sync.`);
      }
    },
    [authUser, effectiveAuthUser, showToast]
  );

  const handleModerateVideo = useCallback(
    (videoId: string, status: ModerationStatus, reason?: string) => {
      const target = videos.find((v) => v.id === videoId);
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
      void sendSystemNotification({
        title:
          status === 'approved'
            ? `✅ वीडियो स्वीकृत · Video Approved`
            : status === 'warning'
              ? `⚠️ नीति चेतावनी · Policy Warning`
              : `🚫 वीडियो अस्वीकृत · Video Rejected`,
        body: `${target?.title || videoId} (${target?.handle || '@creator'})`,
        tag: `mod-vid-${videoId}-${status}`,
        source: 'darshandhana',
        actionType: status === 'approved' ? 'approve' : 'reject',
        channelLabel: target?.handle,
        mediaPreview: target?.thumbnail,
        mediaKind: 'photo',
        url: '/?tab=home',
      });
      void fetch('/api/telemetry/event', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: 'darshandhana',
          uid: effectiveAuthUser?.uid || 'owner',
          userName: effectiveAuthUser?.displayName || 'Owner',
          userEmail: effectiveAuthUser?.email || '',
          actionType: 'moderated_video',
          summary: `${status.toUpperCase()} वीडियो · ${target?.title || videoId}`,
          channelHandle: target?.handle,
          mediaUrl: target?.thumbnail,
          mediaType: 'image',
        }),
      }).catch(() => {});

      showToast(
        status === 'approved'
          ? 'Video approved & live'
          : status === 'warning'
            ? 'Policy warning issued to creator'
            : `Video rejected & removed (${reason ?? 'Policy'})`
      );
    },
    [videos, watchingVideoId, isOwnerAuthenticated, cloudVideoIdSet, effectiveAuthUser, showToast]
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
      const target = videos.find((v) => v.id === videoId);
      setLocalVideos((prev) => prev.filter((v) => v.id !== videoId));
      setServerVideos((prev) => prev.filter((v) => v.id !== videoId));
      setCloudVideos((prev) => prev.filter((v) => v.id !== videoId));
      void deletePublishedMediaBlob(videoId);
      void deletePublishedVideoRecord(videoId);
      void deleteVideoFromServer(videoId);
      if (latestPublishedId === videoId) setLatestPublishedId(null);
      if (watchingVideoId === videoId) setWatchingVideoId(null);
      if (cloudVideoIdSet.has(videoId)) {
        void deleteVideoInCloud(videoId).catch(() => {});
      }
      void sendSystemNotification({
        title: `🗑️ वीडियो हटाया गया · Video Deleted`,
        body: `${target?.title || videoId} (${target?.handle || '@creator'})`,
        tag: `del-vid-${videoId}`,
        source: 'darshandhana',
        actionType: 'delete',
        channelLabel: target?.handle,
        url: '/?tab=home',
      });
      void fetch('/api/telemetry/event', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: 'darshandhana',
          uid: effectiveAuthUser?.uid || 'owner',
          userName: effectiveAuthUser?.displayName || 'Owner',
          userEmail: effectiveAuthUser?.email || '',
          actionType: 'deleted_video',
          summary: `डिलीट किया · Deleted video "${target?.title || videoId}"`,
          channelHandle: target?.handle,
        }),
      }).catch(() => {});
      showToast('Video delete ho gaya');
    },
    [videos, latestPublishedId, watchingVideoId, cloudVideoIdSet, effectiveAuthUser, showToast]
  );

  const handleOpenEditOwnVideo = useCallback((video: VideoItem) => {
    setEditingOwnVideo(video);
    setEditTitle(video.title || '');
    setEditCaption(video.caption || '');
    setEditCategory(video.category || 'Village Life');
    setEditLanguage(video.language || 'Hindi');
    setEditCountry(video.country || 'India');
    setEditState(video.state || 'Jharkhand');
    setEditCity(video.city || '');
  }, []);

  const handleSaveOwnVideoEdit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingOwnVideo) return;
      const cleanTitle = editTitle.trim();
      if (!cleanTitle) {
        showToast('Title zaruri hai.');
        return;
      }
      const updated: VideoItem = {
        ...editingOwnVideo,
        title: cleanTitle,
        caption: editCaption.trim() || cleanTitle,
        category: editCategory,
        language: editLanguage,
        country: editCountry,
        state: editState.trim() || editCountry,
        city: editCity.trim(),
      };
      setLocalVideos((prev) => {
        const exists = prev.some((v) => v.id === updated.id);
        return exists
          ? prev.map((v) => (v.id === updated.id ? { ...v, ...updated } : v))
          : [updated, ...prev];
      });
      setServerVideos((prev) =>
        prev.map((v) => (v.id === updated.id ? { ...v, ...updated } : v))
      );
      setCloudVideos((prev) =>
        prev.map((v) => (v.id === updated.id ? { ...v, ...updated } : v))
      );
      void savePublishedVideoRecord(updated, null);
      setEditingOwnVideo(null);
      showToast('Aapka audio/video update ho gaya!');
    },
    [
      editingOwnVideo,
      editTitle,
      editCaption,
      editCategory,
      editLanguage,
      editCountry,
      editState,
      editCity,
      showToast,
    ]
  );

  const handleDeleteOwnVideo = useCallback(
    (videoId: string) => {
      const target = videos.find((v) => v.id === videoId);
      const isMine =
        videoId.startsWith('upload-') ||
        Boolean(effectiveAuthUser?.uid && target?.ownerUid === effectiveAuthUser.uid);
      if (!isMine && !isOwnerAuthenticated) {
        showToast('Sirf aapka apna uploaded audio/video delete ho sakta hai.');
        return;
      }
      handleDeleteVideo(videoId);
    },
    [videos, effectiveAuthUser, isOwnerAuthenticated, handleDeleteVideo, showToast]
  );

  const handlePostCardToFeed = useCallback(
    (card: { title: string; caption: string; imageUrl: string; language?: string }) => {
      const activeCh =
        userChannels.find((c) => c.id === activeChannelId) ?? userChannels[0] ?? INITIAL_CHANNELS[0];
      const safeTitle = card.title || 'Royal Card';
      const safeCaption = card.caption || safeTitle;
      const safeThumb =
        card.imageUrl && card.imageUrl.trim().length > 20
          ? card.imageUrl
          : renderMomentCardDataUrl({
              title: safeTitle,
              caption: safeCaption,
              authorName: activeCh?.name || effectiveAuthUser?.displayName || 'Creator',
              gradientColors: ['#4C0519', '#D97706'],
              badge: 'ROYAL CARD',
            });
      const newItem: VideoItem = {
        id: `upload-card-${Date.now()}`,
        ownerUid: effectiveAuthUser?.uid,
        title: safeTitle,
        caption: safeCaption,
        channelName: activeCh?.name || effectiveAuthUser?.displayName || 'DarshanDhana Creator',
        handle: activeCh?.handle || '@creator',
        avatarBg: activeCh?.avatarBg || '#9F1239',
        avatarInitials: activeCh?.avatarInitials || 'DD',
        category: 'Festivals',
        language: card.language || 'Hinglish',
        mediaKind: 'card',
        format: 'full',
        durationSec: 15,
        durationLabel: 'Card',
        thumbnail: safeThumb,
        publishedAt: 'Just now',
        sceneTone: 'sunset',
        coinReward: 0,
        views: 0,
        likes: 0,
        dislikes: 0,
        subscribers: activeCh?.subscribers ?? 0,
        hashtags: ['#RoyalCard', '#DarshanDhana'],
        comments: [],
        country: 'India',
        state: 'Jharkhand',
        city: weather.city || '',
        moderationStatus: 'approved',
      };
      setLocalVideos((prev) => [newItem, ...prev]);
      setLatestPublishedId(newItem.id);
      void savePublishedVideoRecord(newItem, null);
      void broadcastPushNotificationToAll({
        title: `${newItem.channelName} • New Royal Card`,
        body: `${newItem.title} — Card dekhne ke liye tap karein!`,
        url: '/',
        tag: `dd-card-${newItem.id}`,
      });
      showToast('Royal Card DarshanDhana feed me upload ho gaya!');
    },
    [userChannels, activeChannelId, effectiveAuthUser, weather.city, showToast]
  );

  const handlePostMomentToFeed = useCallback(
    (moment: { title: string; caption: string; imageUrl: string; language?: string }) => {
      const activeCh =
        userChannels.find((c) => c.id === activeChannelId) ?? userChannels[0] ?? INITIAL_CHANNELS[0];
      const safeTitle = moment.title || 'Original Moment';
      const safeCaption = moment.caption || safeTitle;
      const isLogoPlaceholder =
        !moment.imageUrl || moment.imageUrl.includes('darshandhana-logo');
      const safeThumb = isLogoPlaceholder
        ? renderMomentCardDataUrl({
            title: safeTitle,
            caption: safeCaption,
            authorName: activeCh?.name || effectiveAuthUser?.displayName || 'Creator',
            gradientColors: ['#E11D48', '#7C3AED'],
            badge: 'DARSHANDHANA MOMENT',
          })
        : moment.imageUrl;
      const newItem: VideoItem = {
        id: `upload-moment-${Date.now()}`,
        ownerUid: effectiveAuthUser?.uid,
        title: safeTitle,
        caption: safeCaption,
        channelName: activeCh?.name || effectiveAuthUser?.displayName || 'DarshanDhana Creator',
        handle: activeCh?.handle || '@creator',
        avatarBg: activeCh?.avatarBg || '#BE123C',
        avatarInitials: activeCh?.avatarInitials || 'DD',
        category: 'Short Video',
        language: moment.language || 'Hindi',
        mediaKind: 'moment',
        format: 'short',
        durationSec: 15,
        durationLabel: 'Moment',
        thumbnail: safeThumb,
        publishedAt: 'Just now',
        sceneTone: 'sunset',
        coinReward: 0,
        views: 0,
        likes: 0,
        dislikes: 0,
        subscribers: activeCh?.subscribers ?? 0,
        hashtags: ['#Moment', '#DarshanDhana'],
        comments: [],
        country: 'India',
        state: 'Jharkhand',
        city: weather.city || '',
        moderationStatus: 'approved',
      };
      setLocalVideos((prev) => [newItem, ...prev]);
      setLatestPublishedId(newItem.id);
      void savePublishedVideoRecord(newItem, null);
      void broadcastPushNotificationToAll({
        title: `${newItem.channelName} • New Moment`,
        body: `${newItem.title} — Dekhne ke liye tap karein!`,
        url: '/',
        tag: `dd-moment-${newItem.id}`,
      });
      showToast('Moment DarshanDhana feed me upload ho gaya!');
    },
    [userChannels, activeChannelId, effectiveAuthUser, weather.city, showToast]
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

  const pushNavHistory = useCallback(() => {
    const current: NavSnapshot = {
      tab: activeTab,
      watchingVideoId,
      viewingChannelHandle,
      category: selectedCategory,
    };
    const prevTop = navStackRef.current[navStackRef.current.length - 1];
    const isSameAsTop =
      prevTop &&
      prevTop.tab === current.tab &&
      prevTop.watchingVideoId === current.watchingVideoId &&
      prevTop.viewingChannelHandle === current.viewingChannelHandle &&
      prevTop.category === current.category;
    if (!isSameAsTop) {
      navStackRef.current = [...navStackRef.current.slice(-24), current];
      setNavHistoryCount(navStackRef.current.length);
    }
    try {
      window.history.pushState({ ddInApp: true, ts: Date.now() }, '');
    } catch {
      // Ignore history API restrictions
    }
  }, [activeTab, watchingVideoId, viewingChannelHandle, selectedCategory]);

  const triggerGentleBackTransition = useCallback((action: () => void) => {
    if (stepBackTimerRef.current) {
      window.clearTimeout(stepBackTimerRef.current);
    }
    setIsSteppingBack(true);
    stepBackTimerRef.current = window.setTimeout(() => {
      action();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      stepBackTimerRef.current = window.setTimeout(() => {
        setIsSteppingBack(false);
      }, 90);
    }, 150);
  }, []);

  const canGoBack =
    accountSidebarOpen ||
    navHistoryCount > 0 ||
    watchingVideoId !== null ||
    viewingChannelHandle !== null ||
    (activeTab === 'samvad' && samvadSection !== 'chats') ||
    activeTab !== 'home' ||
    selectedCategory !== 'All' ||
    searchQuery.trim().length > 0;

  const handleGoBack = useCallback(
    (fromHardwareBack = false) => {
      // 1. Close any open sidebar/modal/drawer first
      if (accountSidebarOpen) {
        setAccountSidebarOpen(false);
        return;
      }
      if (ownerUnlockOpen) {
        setOwnerUnlockOpen(false);
        return;
      }
      if (shareVideo) {
        setShareVideo(null);
        return;
      }
      if (commentVideoId !== null) {
        setCommentVideoId(null);
        return;
      }
      if (weatherModalOpen) {
        setWeatherModalOpen(false);
        return;
      }

      // 2. Inside Samvad sub-category -> gently step back to root section first
      if (activeTab === 'samvad' && samvadSection !== 'chats') {
        triggerGentleBackTransition(() => {
          setSamvadSection('chats');
        });
        return;
      }

      // 3. Clear active search query before leaving screen
      if (searchQuery.trim().length > 0) {
        setSearchQuery('');
        return;
      }

      // 4. Pop previous in-app screen from navigation stack gently
      if (navStackRef.current.length > 0) {
        const nextStack = [...navStackRef.current];
        const prev = nextStack.pop()!;
        navStackRef.current = nextStack;
        setNavHistoryCount(nextStack.length);

        const safeTab: TabId =
          prev.tab === 'owner' && !isOwnerAuthenticated ? 'home' : prev.tab;
        triggerGentleBackTransition(() => {
          if (activeTab === 'owner' && safeTab !== 'owner' && ownerPanelUnlocked) {
            setOwnerPanelUnlocked(false);
            setOwnerApiToken(null);
          }
          setActiveTab(safeTab);
          setWatchingVideoId(prev.watchingVideoId);
          setViewingChannelHandle(prev.viewingChannelHandle);
          setSelectedCategory(prev.category);
        });
        return;
      }

      // 5. Fallback: return gently to Home root if on any sub-screen
      if (
        watchingVideoId !== null ||
        viewingChannelHandle !== null ||
        selectedCategory !== 'All' ||
        activeTab !== 'home'
      ) {
        triggerGentleBackTransition(() => {
          if (activeTab === 'owner' && ownerPanelUnlocked) {
            setOwnerPanelUnlocked(false);
            setOwnerApiToken(null);
          }
          setWatchingVideoId(null);
          setViewingChannelHandle(null);
          setSelectedCategory('All');
          setActiveTab('home');
        });
        return;
      }

      // 6. Already at Home root
      if (fromHardwareBack) {
        const now = Date.now();
        if (now - lastRootBackPressRef.current < 2500) {
          window.history.back();
          return;
        }
        lastRootBackPressRef.current = now;
        try {
          window.history.pushState({ ddRootGuard: true, ts: now }, '');
        } catch {
          // Ignore
        }
        showToast('App se bahar nikalne ke liye dobara Back dabayein');
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast('Aap Home screen par hain');
      }
    },
    [
      accountSidebarOpen,
      ownerUnlockOpen,
      shareVideo,
      commentVideoId,
      weatherModalOpen,
      samvadSection,
      searchQuery,
      isOwnerAuthenticated,
      activeTab,
      ownerPanelUnlocked,
      watchingVideoId,
      viewingChannelHandle,
      selectedCategory,
      triggerGentleBackTransition,
      showToast,
    ]
  );

  const handleGoBackRef = useRef(handleGoBack);
  useEffect(() => {
    handleGoBackRef.current = handleGoBack;
  }, [handleGoBack]);

  // Intercept Android / Browser Back button so users stay inside the app instead of getting kicked out
  useEffect(() => {
    try {
      if (!window.history.state?.ddRootGuard) {
        window.history.pushState({ ddRootGuard: true, ts: Date.now() }, '');
      }
    } catch {
      // Ignore history restrictions
    }
    const onPopState = () => {
      handleGoBackRef.current(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleAdAction = useCallback(
    (ad: LocalAd) => {
      pushNavHistory();
      setWatchingVideoId(null);
      setActiveTab('shop');
      showToast(`Viewing ${ad.brand} deal for ${weather.city}`);
    },
    [pushNavHistory, weather.city, showToast]
  );

  const handleWatchVideo = useCallback(
    (video: VideoItem) => {
      pushNavHistory();
      setWatchingVideoFallback(video);
      setWatchingVideoId(video.id);
      setMiniPlayerVideo(null);
      setActiveTab('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void fetch('/api/engagement/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId: video.id, voterId }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean; views?: number } | null) => {
          if (data?.ok && typeof data.views === 'number') {
            setEngagementVideos((prev) => {
              const cur = prev[video.id] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
              return { ...prev, [video.id]: { ...cur, views: data.views! } };
            });
          }
        })
        .catch(() => {});
    },
    [pushNavHistory, voterId]
  );

  const handleOpenChannel = useCallback(
    (handle: string) => {
      pushNavHistory();
      setViewingChannelHandle(handle);
      setWatchingVideoId(null);
      setActiveTab('profile');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pushNavHistory]
  );

  const handleSelectCategory = useCallback(
    (cat: string) => {
      if (cat === 'Songs') {
        pushNavHistory();
        setWatchingVideoId(null);
        setActiveTab('songs');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (cat !== selectedCategory) {
        pushNavHistory();
        setSelectedCategory(cat);
      }
    },
    [selectedCategory, pushNavHistory]
  );

  const handleSelectTab = useCallback(
    (tab: TabId) => {
      if (tab === 'owner' && !isOwnerAuthenticated) {
        return;
      }
      if (
        tab !== activeTab ||
        watchingVideoId !== null ||
        viewingChannelHandle !== null
      ) {
        pushNavHistory();
      }
      if (tab !== 'owner' && ownerPanelUnlocked) {
        setOwnerPanelUnlocked(false);
        setOwnerApiToken(null);
      }
      setActiveTab(tab);
      setWatchingVideoId(null);
      if (tab !== 'profile') setViewingChannelHandle(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [
      isOwnerAuthenticated,
      ownerPanelUnlocked,
      activeTab,
      watchingVideoId,
      viewingChannelHandle,
      pushNavHistory,
    ]
  );

  const handleNavigateNotificationDeepLink = useCallback(
    (url?: string, fallbackTab: TabId = 'notifications') => {
      let targetTab: TabId = fallbackTab;
      if (url) {
        try {
          const parsed = new URL(url, window.location.origin);
          if (parsed.origin === window.location.origin) {
            const rawTab = parsed.searchParams.get('tab');
            if (rawTab === 'vajrasetu') {
              targetTab = 'home';
            } else if (rawTab) {
              targetTab = rawTab as TabId;
            }
          }
        } catch {
          // ignore malformed URL
        }
      }
      handleSelectTab(targetTab);
    },
    [handleSelectTab]
  );

  // Listen to Service Worker + Local Notification clicks
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        url?: string;
      } | null;
      if (data?.type !== 'DD_NOTIFICATION_DEEP_LINK') return;
      handleNavigateNotificationDeepLink(data.url, 'notifications');
    };
    const onLocalNotifClick = (event: Event) => {
      const detail = (event as CustomEvent<{ url?: string }>).detail;
      if (detail?.url) {
        handleNavigateNotificationDeepLink(detail.url, 'notifications');
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    window.addEventListener('darshandhana_local_notif_click', onLocalNotifClick);
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      window.removeEventListener('darshandhana_local_notif_click', onLocalNotifClick);
    };
  }, [handleNavigateNotificationDeepLink]);

  const handleUpdateAppSettings = useCallback(
    (next: AppSettings) => {
      if (!isOwnerAuthenticated) return;
      setAppSettings(next);
      if (authUser && isFirebaseOwner && firestoreOnline) {
        void saveAppSettingsToCloud(authUser.uid, next);
      }
      if (next.appEnabled !== appSettings.appEnabled) {
        showToast(next.appEnabled ? 'App ab LIVE (ON) ho gaya hai!' : 'App ab PUBLIC ke liye BAND (OFF) hai');
      }
    },
    [isOwnerAuthenticated, isFirebaseOwner, authUser, firestoreOnline, appSettings.appEnabled, showToast]
  );

  const syncOwnerServerSession = useCallback(async (email: string, pin: string) => {
    try {
      let fbToken: string | undefined;
      try {
        fbToken = await auth?.currentUser?.getIdToken?.();
      } catch {
        // optional
      }
      const res = await fetch('/api/owner/session', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
        body: JSON.stringify({ email, pin }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { token?: string };
      if (data.token) {
        setOwnerApiToken(data.token);
      }
    } catch {
      // ignore offline
    }
  }, []);

  const handleUpdateOwnerPin = useCallback(
    (newPin: string) => {
      if (!isOwnerAuthenticated) return;
      const clean = newPin.replace(/\D/g, '').slice(0, 6);
      if (clean.length < 4) {
        showToast('Lock PIN kam se kam 4 digits ka hona chahiye.');
        return;
      }
      setOwnerLockPin(clean);
      try {
        window.localStorage.setItem('darshandhana_owner_pin_v1', clean);
      } catch {
        // Ignore storage errors
      }
      void fetch('/api/owner/pin', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(ownerApiToken ? { 'X-Owner-Token': ownerApiToken } : {}),
        },
        body: JSON.stringify({ pin: clean }),
      }).catch(() => {});
      showToast('Owner Lock PIN updated successfully!');
    },
    [isOwnerAuthenticated, ownerApiToken, showToast]
  );

  const handleOpenSecretOwnerAccess = useCallback(() => {
    setOwnerUnlockError(null);
    setOwnerEmailInput('');
    setOwnerPinInput('');
    setOwnerUnlockOpen(true);
  }, []);

  const handleMaintenanceLogoTap = useCallback(() => {
    const now = Date.now();
    if (now - maintenanceTapRef.current.lastTap > 1400) {
      maintenanceTapRef.current.count = 1;
    } else {
      maintenanceTapRef.current.count += 1;
    }
    maintenanceTapRef.current.lastTap = now;
    if (maintenanceTapRef.current.count >= 5) {
      maintenanceTapRef.current.count = 0;
      handleOpenSecretOwnerAccess();
    }
  }, [handleOpenSecretOwnerAccess]);

  const handleUnlockOwnerPanel = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      // Must be signed in as Owner Google OR enter matching Owner Gmail ID, PLUS correct Lock PIN
      const emailOk =
        isFirebaseOwner ||
        ownerEmailInput.trim().toLowerCase() === OWNER_EMAIL.toLowerCase();
      if (!emailOk) {
        setOwnerUnlockError('Sirf registered Owner Gmail ID ya Owner Google Sign-In se unlock hoga.');
        return;
      }
      const enteredPin = ownerPinInput.trim();
      if (enteredPin !== ownerLockPin) {
        setOwnerUnlockError('Galat Owner Lock PIN! Dobara try karein.');
        return;
      }
      void syncOwnerServerSession(
        isFirebaseOwner ? OWNER_EMAIL : ownerEmailInput.trim(),
        enteredPin
      );
      setOwnerPanelUnlocked(true);
      setOwnerUnlockOpen(false);
      setOwnerUnlockError(null);
      setOwnerEmailInput('');
      setOwnerPinInput('');
      setActiveTab('owner');
      setWatchingVideoId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('3-Panel Owner Command Unlocked!');
    },
    [isFirebaseOwner, ownerEmailInput, ownerPinInput, ownerLockPin, syncOwnerServerSession, showToast]
  );

  const handleLockOwnerMode = useCallback(() => {
    setOwnerPanelUnlocked(false);
    setOwnerApiToken(null);
    setActiveTab('home');
    showToast('Owner Panel Locked');
  }, [showToast]);

  const ownerUnlockModal = ownerUnlockOpen ? (
    <div
      className="fixed inset-0 w-screen h-[100dvh] z-[9990] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={() => setOwnerUnlockOpen(false)}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-[#FFF5F7] border border-[#FDA4AF] p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#E11D48]" />
            <h2 className="font-display text-base font-extrabold text-[#4C0519]">
              Owner Lock
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOwnerUnlockOpen(false)}
            aria-label="Close"
            className="w-8 h-8 rounded-xl bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#7A1B35]">
          {isFirebaseOwner
            ? 'Owner Google verified hai. Owner Panel kholne ke liye apna Lock PIN dalein:'
            : 'Owner Panel locked hai. Pehle Owner Google Sign-In karein ya apna Owner Email + Lock PIN dalein:'}
        </p>

        {!isFirebaseOwner && (
          <button
            type="button"
            onClick={async () => {
              await handleSignIn();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in with Owner Google</span>
          </button>
        )}

        <form onSubmit={handleUnlockOwnerPanel} className="space-y-2.5">
          {!isFirebaseOwner && (
            <input
              type="email"
              required
              autoComplete="off"
              value={ownerEmailInput}
              onChange={(e) => setOwnerEmailInput(e.target.value)}
              placeholder="Owner Gmail ID"
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs text-[#4C0519]"
            />
          )}
          <input
            type="password"
            inputMode="numeric"
            required
            autoComplete="off"
            maxLength={6}
            value={ownerPinInput}
            onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter Owner Lock PIN"
            className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-mono-num tracking-widest text-[#4C0519]"
          />
          {ownerUnlockError && (
            <p className="text-[11px] font-bold text-red-700">{ownerUnlockError}</p>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Unlock Owner Panel</span>
          </button>
        </form>
      </div>
    </div>
  ) : null;

  // Instant Zoom-In App Launch Intro Overlay with DarshanDhana Logo & App Name
  const launchSplashOverlay =
    splashPhase !== 'done' ? (
      <div
        onClick={() => setSplashPhase('done')}
        role="presentation"
        className={`fixed inset-0 w-screen h-[100dvh] z-[9999] flex flex-col items-center justify-center bg-gradient-to-b from-[#1a0208] via-[#2b0410] to-[#0c0104] px-6 transition-all duration-300 ease-out cursor-pointer ${
          splashPhase === 'fading' ? 'opacity-0 scale-110 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        <div className="relative flex flex-col items-center justify-center gap-4">
          <span
            aria-hidden="true"
            className="animate-dd-splash-ring absolute w-36 h-36 rounded-full border-2 border-[#FB7185]/70 shadow-[0_0_50px_rgba(225,29,72,0.75)]"
          />
          <div className="animate-dd-splash-logo relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden bg-white ring-4 ring-white/90 shadow-[0_0_50px_rgba(255,122,0,0.65)] flex items-center justify-center p-1">
            <img
              src={darshanDualAppLogo}
              alt="DarshanDhana & DarshanSamvad 2-in-1 Logo"
              className="w-full h-full object-contain object-center"
            />
          </div>
          <div className="animate-dd-splash-name text-center space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-white drop-shadow-[0_4px_18px_rgba(225,29,72,0.65)]">
              Darshan<span className="text-[#FB7185]">Dhana</span>
            </h1>
            <p className="text-xs sm:text-sm font-extrabold tracking-wide text-amber-200">
              Royal 2-in-1 App · DarshanDhana · Samvad
            </p>
          </div>
        </div>
      </div>
    ) : null;

  // If Owner turns App OFF, show clean Maintenance screen to public visitors (5 taps on Logo to unlock Owner)
  if (!appSettings.appEnabled && !isOwnerAuthenticated) {
    return (
      <div className="darshan-canvas-bg min-h-screen w-full flex items-center justify-center p-5">
        {launchSplashOverlay}
        <div
          className="w-full max-w-md rounded-3xl border border-black/10 shadow-xl p-7 text-center space-y-5"
          style={{ backgroundColor: 'var(--dd-surface, #FFF3F5)' }}
        >
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={handleMaintenanceLogoTap}
              aria-label="DarshanDhana"
              className="w-16 h-16 rounded-2xl overflow-hidden bg-white ring-4 ring-white/90 shadow-md flex items-center justify-center cursor-pointer p-0.5"
            >
              <img
                src={darshanDualAppLogo}
                alt="DarshanDhana & DarshanSamvad 2-in-1 Logo"
                className="w-full h-full object-contain object-center"
              />
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-100 text-red-800 text-xs font-extrabold">
              <Power className="w-3.5 h-3.5" />
              <span>App Temporarily OFF</span>
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-extrabold text-[#4C0519]">
              DarshanDhana Abhi Band Hai
            </h1>
            <p className="text-sm text-[#7A1B35] leading-relaxed">
              {appSettings.maintenanceMessage}
            </p>
          </div>
        </div>
        {ownerUnlockModal}
      </div>
    );
  }

  // STRICT KIDS SAFE LOCK SHELL: When child age (1–12) is entered, ONLY Kids sections open!
  // Home/All, Shorts, Songs, News, Shop, Create, Search & Channel are 100% locked.
  if (kidsLockState.locked) {
    return (
      <div className="min-h-screen w-full relative overflow-x-clip bg-[#FFFBEB]">
        <KidsZoneView
          lockState={kidsLockState}
          initialSubSection={kidsSubSection}
          initialEpisodeId={kidsEpisodeId}
          onUnlockKidsWithAge={handleUnlockKidsWithAge}
          onParentExitKidsLock={handleParentExitKidsLock}
          onToast={showToast}
        />
        {toastMessage && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#1E1B4B] text-white text-xs sm:text-sm font-bold shadow-xl border border-yellow-300/40 max-w-[92vw] text-center">
            {toastMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      {...screenTouchProps}
      className="darshan-canvas-bg min-h-screen w-full relative overflow-x-clip"
    >
      {launchSplashOverlay}

      {/* Google Maps Platform Quota Notice (Demo Key Defense) */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar: Back Button, DarshanDhana Brand, Search, Live Weather, Google Login */}
      <TopBar
        uiVisible={uiVisible}
        coins={coins}
        weather={weather}
        isWeatherLoading={isWeatherLoading}
        searchQuery={searchQuery}
        canGoBack={canGoBack}
        isOwnerActive={activeTab === 'owner'}
        isOwnerAuthenticated={isOwnerAuthenticated}
        authUser={
          effectiveAuthUser
            ? {
                displayName: effectiveAuthUser.displayName,
                email: effectiveAuthUser.email,
                photoURL: effectiveAuthUser.photoURL,
              }
            : null
        }
        onSignIn={handleSignIn}
        onOpenProfile={() => handleSelectTab('profile')}
        onOpenAccountSidebar={() => setAccountSidebarOpen(true)}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (watchingVideoId) setWatchingVideoId(null);
        }}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          if (watchingVideoId) setWatchingVideoId(null);
          if (activeTab !== 'home' && activeTab !== 'songs' && activeTab !== 'news') {
            handleSelectTab('home');
          }
          void runLiveSearch(q);
        }}
        onOpenWeather={() => setWeatherModalOpen(true)}
        onOpenShop={() => handleSelectTab('shop')}
        onOpenOwner={() => handleSelectTab('owner')}
        onSecretOwnerTrigger={handleOpenSecretOwnerAccess}
        onGoBack={() => handleGoBack(false)}
        onGoHome={() => handleSelectTab('home')}
        onOpenSamvad={() => handleSelectTab('samvad')}
        isSamvadActive={activeTab === 'samvad'}
        notifPermission={notifPermission}
        notifEnabled={notifEnabled}
        unreadNotifCount={unreadNotifCount}
        onToggleNotifications={handleToggleNotifications}
        onOpenNotifications={() => handleSelectTab('notifications')}
        onOpenGuide={() => handleSelectTab('guide')}
      />

      {/* One-Tap Phone Push Notification Enable Bar (populates real Web Push subscriptions for alerts outside app) */}
      {notifPermission === 'default' && !pushPromptDismissed && !liveBannerAlert && (
        <div className="fixed top-[68px] left-3 right-3 z-[9960] flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-[#18181B]/95 border border-emerald-400/50 text-white shadow-2xl px-3 py-2 flex items-center gap-2.5 backdrop-blur-md">
            <img
              src="/assets/darshandhana-logo-512.png?v=2"
              alt="DarshanDhana"
              className="w-8 h-8 rounded-lg object-cover bg-white shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-extrabold text-emerald-300 leading-tight">
                Push Notifications ON karein
              </div>
              <div className="text-[10px] text-white/80 leading-tight truncate">
                Video, Song, Image upload hone par phone par alert payein
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void requestSystemNotificationPermission().then(({ permission }) => {
                  setNotifPermission(permission);
                  if (permission === 'granted') {
                    setSystemNotificationPrefEnabled(true);
                    setNotifEnabled(true);
                    void subscribeDeviceToWebPush();
                    showToast('Push Notifications ON! Ab har naye upload ka alert phone par aayega.');
                  } else if (permission === 'denied') {
                    showToast('Browser settings me Notifications Allow karein.');
                  }
                });
              }}
              className="h-8 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052E16] text-[11px] font-extrabold shrink-0 cursor-pointer"
            >
              Allow
            </button>
            <button
              type="button"
              onClick={() => setPushPromptDismissed(true)}
              aria-label="Hide notification prompt"
              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* WhatsApp-Style Rich Android Notification Heads-Up Card (shows app logo, channel name, timestamp, preview & right-side thumbnail) */}
      {liveBannerAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[66px] left-3 right-3 z-[9970] flex justify-center pointer-events-none"
        >
          <div
            onClick={() => {
              const target = liveBannerAlert;
              setLiveBannerAlert(null);
              const fallbackTab: TabId =
                target.source === 'samvad' ? 'samvad' : 'notifications';
              handleNavigateNotificationDeepLink(target.url, fallbackTab);
            }}
            className="pointer-events-auto cursor-pointer w-full max-w-md rounded-3xl bg-[#1F1F23]/96 text-white shadow-[0_14px_40px_rgba(0,0,0,0.55)] px-3.5 py-3 backdrop-blur-xl border border-white/15 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <img
                  src="/assets/darshandhana-logo-512.png?v=2"
                  alt="DarshanDhana"
                  className="w-4 h-4 rounded-sm bg-white object-cover shrink-0"
                />
                <span
                  className={`text-[11px] font-bold truncate ${
                    liveBannerAlert.source === 'samvad' ? 'text-emerald-400' : 'text-rose-300'
                  }`}
                >
                  {liveBannerAlert.source === 'samvad' ? 'DarshanSamvad' : 'DarshanDhana'}
                </span>
                <span className="text-[10px] text-white/50">•</span>
                <span className="text-[10px] text-white/60 shrink-0">
                  {liveBannerAlert.createdAtLabel || 'Just now'}
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLiveBannerAlert(null);
                }}
                aria-label="Dismiss notification"
                className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-display text-[13px] font-extrabold text-white leading-snug truncate">
                  {liveBannerAlert.title}
                </div>
                {liveBannerAlert.channelLabel && (
                  <div className="text-[10px] font-semibold text-emerald-300/95 truncate mt-0.5">
                    {liveBannerAlert.channelLabel}
                  </div>
                )}
                <p className="text-[12px] text-white/85 leading-snug line-clamp-2 mt-0.5">
                  {liveBannerAlert.body}
                </p>
              </div>
              {liveBannerAlert.mediaPreview &&
                (/\.(mp4|webm|mov)(\?|$)/i.test(liveBannerAlert.mediaPreview) ? (
                  <span className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex flex-col items-center justify-center shrink-0 text-[9px] font-bold text-amber-200">
                    <Film className="w-4 h-4 mb-0.5" />
                    <span>Video</span>
                  </span>
                ) : (
                  <img
                    src={liveBannerAlert.mediaPreview}
                    alt="Notification media"
                    className="w-12 h-12 rounded-xl object-cover border border-white/20 shrink-0 bg-black/40"
                  />
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Responsive Robot-Docked Bottom Tab Bar (mobile/tablet) + Left Rail (desktop) */}
      <NavigationChrome
        activeTab={activeTab}
        uiVisible={uiVisible}
        navDockOpen={navDockOpen}
        isOwnerAuthenticated={isOwnerAuthenticated}
        unreadNotifCount={unreadNotifCount}
        samvadSection={samvadSection}
        onSelectTab={handleSelectTab}
        onSelectSamvadSection={(sec) => {
          setSamvadSection(sec);
          if (activeTab !== 'samvad') {
            handleSelectTab('samvad');
          }
        }}
        onToggleNavDock={handleToggleNavDock}
      />

      {/* Main Content Stage — Smooth gentle transition when stepping back */}
      <main
        className={`mx-auto transition-all duration-300 ease-out ${
          isSteppingBack ? 'opacity-60 translate-x-2' : 'opacity-100'
        } ${
          activeTab === 'home' || watchingVideo
            ? `w-full max-w-full lg:max-w-7xl px-0 ${
                uiVisible && navDockOpen
                  ? 'pt-[78px] pb-28 lg:pl-60 lg:pb-16'
                  : uiVisible
                    ? 'pt-[78px] pb-24 lg:pl-0'
                    : 'pt-0 pb-16 lg:pl-0'
              }`
            : `max-w-7xl px-2 sm:px-6 ${
                uiVisible && navDockOpen
                  ? 'pt-[88px] pb-28 lg:pl-64 lg:pb-16'
                  : uiVisible
                    ? 'pt-[88px] pb-24 lg:pl-6'
                    : 'pt-4 pb-16 lg:pl-6'
              }`
        }`}
      >
        {/* Owner-Only Warning Strip when App is turned OFF for Public */}
        {!appSettings.appEnabled && isOwnerAuthenticated && (
          <div className="mx-2 sm:mx-4 my-2 rounded-2xl bg-red-700 text-white px-4 py-3 shadow-md flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>App abhi PUBLIC ke liye BAND (OFF) hai — Sirf aap Owner mode me dekh rahe hain.</span>
            </div>
            <button
              type="button"
              onClick={() => handleUpdateAppSettings({ ...appSettings, appEnabled: true })}
              className="px-3.5 py-1.5 rounded-xl bg-white text-red-800 hover:bg-rose-50 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Turn App ON</span>
            </button>
          </div>
        )}

        {/* Dynamic Hindu Festival Greeting Banner (Owner Controlled) */}
        {appSettings.festivalBannerEnabled && appSettings.festivalTitle && !watchingVideo && (
          <div
            aria-hidden={!uiVisible}
            style={{
              background: `linear-gradient(135deg, ${appSettings.accentColor} 0%, color-mix(in srgb, ${appSettings.accentColor} 78%, #1f070e) 100%)`,
            }}
            className={`px-4 py-2.5 text-white shadow-sm flex items-center gap-3 transition-all duration-200 ${
              uiVisible
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 -translate-y-2 pointer-events-none h-0 py-0 overflow-hidden'
            }`}
          >
            <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-200" />
            </span>
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-extrabold leading-tight">
                {appSettings.festivalTitle}
              </div>
              {appSettings.festivalSubtitle && (
                <p className="text-xs text-white/90 mt-0.5 leading-snug">
                  {appSettings.festivalSubtitle}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Colorful Auto-Sliding & Auto-Scrolling App Advantage Heading at the Head of Home */}
        {!watchingVideo && activeTab === 'home' && (
          <AppAdvantageHeader
            uiVisible={uiVisible}
            onTriggerAction={(target: AdvantageActionTarget) => {
              if (target.type === 'kids') {
                setKidsSubSection(target.sub);
                setKidsEpisodeId(null);
                handleSelectTab('kids');
              } else if (target.type === 'tab') {
                handleSelectTab(target.tab);
              } else {
                handleSelectCategory(target.category);
              }
            }}
          />
        )}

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
            isDisliked={dislikedIds.has(watchingVideo.id)}
            isSubscribed={subscribedHandles.has(watchingVideo.handle)}
            isSaved={savedIds.has(watchingVideo.id)}
            currentUserName={
              effectiveAuthUser?.displayName ||
              userChannels.find((c) => c.id === activeChannelId)?.name ||
              ''
            }
            currentUserEmail={
              effectiveAuthUser?.email ||
              userChannels.find((c) => c.id === activeChannelId)?.email ||
              ''
            }
            onBack={() => handleGoBack(false)}
            onMinimizeVideo={handleMinimizeToMiniPlayer}
            onAddFreeMusic={handleOpenMusicPicker}
            onSelectVideo={handleWatchVideo}
            onOpenChannel={handleOpenChannel}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleSubscribe={handleToggleSubscribe}
            onToggleSave={handleToggleSave}
            onAddComment={handleAddComment}
            onShare={setShareVideo}
            onAdAction={handleAdAction}
            onCoinEarned={handleCoinEarned}
            isOwnerAuthenticated={isOwnerAuthenticated}
            onModerateVideo={handleModerateVideo}
            onDeleteVideo={handleDeleteVideo}
          />
        ) : activeTab === 'home' ? (
          <HomeFeed
            videos={fullVideos}
            allApprovedVideos={approvedVideos}
            firestoreVideos={approvedVideos.filter(
              (v) =>
                v.id.startsWith('upload-') ||
                cloudVideoIdSet.has(v.id) ||
                serverVideos.some((sv) => sv.id === v.id)
            )}
            latestPublishedId={latestPublishedId}
            prefetchedYouTubeSections={ytSectionsMap}
            videoMusicOverrides={videoAudioOverrides}
            searchQuery={searchQuery}
            liveSearchResults={liveSearchResultsWithMusic}
            isSearchingLive={isSearchingLive}
            onClearSearch={() => {
              setSearchQuery('');
              setLiveSearchResults([]);
            }}
            onMinimizeVideo={handleMinimizeToMiniPlayer}
            onAddFreeMusic={handleOpenMusicPicker}
            onToast={showToast}
            ads={LOCAL_ADS}
            city={weather.city}
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => {
              if (cat === 'Jharkhand Shops') {
                handleSelectTab('shop');
              } else if (
                cat === 'Kids Zone (4-12)' ||
                cat === 'Kids Learning' ||
                cat === 'Kids Puzzle' ||
                cat === 'Kids Cartoon'
              ) {
                setKidsSubSection(
                  cat === 'Kids Learning'
                    ? 'learning'
                    : cat === 'Kids Puzzle'
                      ? 'puzzle'
                      : 'cartoon'
                );
                handleSelectTab('kids');
              } else {
                handleSelectCategory(cat);
              }
            }}
            likedIds={likedIds}
            dislikedIds={dislikedIds}
            subscribedHandles={subscribedHandles}
            savedIds={savedIds}
            currentUserUid={effectiveAuthUser?.uid}
            currentUserName={
              effectiveAuthUser?.displayName ||
              userChannels.find((c) => c.id === activeChannelId)?.name ||
              ''
            }
            currentUserEmail={
              effectiveAuthUser?.email ||
              userChannels.find((c) => c.id === activeChannelId)?.email ||
              ''
            }
            uiVisible={uiVisible}
            onWatchVideo={(vid) => {
              setMiniPlayerVideo(null);
              handleWatchVideo(vid);
            }}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleSubscribe={handleToggleSubscribe}
            onToggleSave={handleToggleSave}
            onAddComment={handleAddComment}
            onOpenComments={(v) => setCommentVideoId(v.id)}
            onShareVideo={setShareVideo}
            onAdAction={handleAdAction}
            onCoinEarned={handleCoinEarned}
            onOpenChannel={handleOpenChannel}
            onOpenGiveaway={() => handleSelectTab('shop')}
            onDeleteVideo={handleDeleteVideo}
            onEditOwnVideo={handleOpenEditOwnVideo}
            onDeleteOwnVideo={handleDeleteOwnVideo}
            isOwnerAuthenticated={isOwnerAuthenticated}
            onModerateVideo={handleModerateVideo}
            shopAds={mergedShopAds}
            onOpenShopSection={() => handleSelectTab('shop')}
            discoverNews={homeDiscoverNews}
            discoverNewsUpdatedAt={homeDiscoverNewsUpdatedAt}
            onOpenNewsTab={() => handleSelectTab('news')}
            onOpenKidsZone={(sub, epId) => {
              setKidsSubSection(sub || 'cartoon');
              setKidsEpisodeId(epId || null);
              handleSelectTab('kids');
            }}
          />
        ) : activeTab === 'shorts' ? (
          <ShortsFeed
            shorts={shortVideos}
            ads={LOCAL_ADS}
            city={weather.city}
            uiVisible={uiVisible}
            likedIds={likedIds}
            dislikedIds={dislikedIds}
            subscribedHandles={subscribedHandles}
            isLoadingMore={isLoadingMoreShorts}
            onLoadMore={() => void handleLoadMoreShorts()}
            onAddFreeMusic={handleOpenMusicPicker}
            onUseFreeSound={(track) => {
              setPendingCreateSound(track);
              handleSelectTab('create');
              showToast(`Copyright-Free Sound ready: ${track.title}`);
            }}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleSubscribe={handleToggleSubscribe}
            onOpenComments={(v) => setCommentVideoId(v.id)}
            onOpenChannel={handleOpenChannel}
            onShare={setShareVideo}
            onAdAction={handleAdAction}
            onCoinEarned={handleCoinEarned}
          />
        ) : activeTab === 'songs' ? (
          <SongsView
            externalSearchQuery={searchQuery}
            authUser={effectiveAuthUser}
            onRequestSignIn={handleSignIn}
            onToast={showToast}
          />
        ) : activeTab === 'news' ? (
          <NewsView externalSearchQuery={searchQuery} onToast={showToast} />
        ) : activeTab === 'kids' ? (
          <KidsZoneView
            lockState={kidsLockState}
            initialSubSection={kidsSubSection}
            initialEpisodeId={kidsEpisodeId}
            onUnlockKidsWithAge={handleUnlockKidsWithAge}
            onParentExitKidsLock={handleParentExitKidsLock}
            onBackBeforeLock={() => handleSelectTab('home')}
            onToast={showToast}
          />
        ) : activeTab === 'samvad' ? (
          <DarshanSamvadView
            authUser={effectiveAuthUser}
            isOwnerAuthenticated={isOwnerVerified}
            ownerApiToken={ownerApiToken}
            onSignIn={handleSignIn}
            onSwitchToDarshanDhana={() => handleSelectTab('home')}
            onPostCardToFeed={handlePostCardToFeed}
            onPostMomentToFeed={handlePostMomentToFeed}
            activeSection={samvadSection}
            onSectionChange={setSamvadSection}
            onToast={showToast}
          />
        ) : activeTab === 'notifications' ? (
          <NotificationCenterView
            history={notifHistory}
            prefs={perAppNotifs}
            sysPermission={notifPermission}
            onTogglePref={(key) => {
              if (key === 'master') {
                void handleToggleNotifications();
              } else {
                handleToggleAppNotification(key);
              }
            }}
            onEnableSystemAlerts={() => {
              void requestSystemNotificationPermission().then(({ permission }) => {
                setNotifPermission(permission);
                if (permission === 'granted') {
                  setSystemNotificationPrefEnabled(true);
                  setNotifEnabled(true);
                }
              });
            }}
            onMarkRead={(id) => markNotificationRead(id)}
            onMarkAllRead={() => markAllNotificationsRead()}
            onClearAll={() => clearNotificationHistory()}
            onNavigateTab={(tab, url) => handleNavigateNotificationDeepLink(url, tab)}
            onTriggerTestNotification={() => void handleSendTestNotification()}
            onTriggerBackgroundTest={() => {
              void scheduleBackgroundTestNotification(5).then((ok) => {
                if (ok) {
                  showToast('5 second baad app ke bahar Push Notification aayega — ab app minimize karein!');
                } else {
                  showToast('Pehle Notifications Allow karein taaki app ke bahar alert gir sake.');
                }
              });
            }}
          />
        ) : activeTab === 'guide' ? (
          <AppGuideNoticeView
            activeUserName={effectiveAuthUser?.displayName || 'Guest Member'}
            activeUserEmail={effectiveAuthUser?.email || 'Not signed in'}
            activeUserRole={isOwnerVerified ? 'owner' : 'public'}
            loginDateTimeLabel={
              loginDateTimeLabel ||
              new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
            }
            onNavigateTab={(tab) => handleSelectTab(tab)}
          />
        ) : activeTab === 'wallpapers' ? (
          <WallpapersView
            externalSearchQuery={searchQuery}
            currentUserUid={effectiveAuthUser?.uid}
            currentUserName={effectiveAuthUser?.displayName || undefined}
            currentUserEmail={effectiveAuthUser?.email || undefined}
            onToast={showToast}
          />
        ) : activeTab === 'create' ? (
          <CreateView
            userChannels={userChannels}
            activeChannelId={activeChannelId}
            preselectedFreeSound={pendingCreateSound}
            isOwnerAuthenticated={isOwnerAuthenticated}
            onSelectChannel={setActiveChannelId}
            onGoCreateChannel={() => handleSelectTab('profile')}
            onPublish={handlePublishVideo}
            onPolicyViolation={handlePolicyViolation}
          />
        ) : activeTab === 'shop' ? (
          <ShopView
            ads={LOCAL_ADS}
            shopAds={mergedShopAds}
            city={weather.city}
            coins={coins}
            videos={approvedVideos}
            claimedOffers={claimedOffers}
            giveawayHistory={giveawayHistory}
            authUser={
              effectiveAuthUser
                ? {
                    uid: effectiveAuthUser.uid,
                    displayName: effectiveAuthUser.displayName,
                    email: effectiveAuthUser.email,
                    photoURL: effectiveAuthUser.photoURL,
                  }
                : null
            }
            isOwnerAuthenticated={isOwnerAuthenticated}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSaveShopAd={handleSaveShopAd}
            onDeleteShopAd={handleDeleteShopAd}
            onToggleShopPlanStatus={handleToggleShopPlanStatus}
            onClaimOffer={handleClaimOffer}
            onOpenWeather={() => setWeatherModalOpen(true)}
            onOpenChannel={handleOpenChannel}
            onToast={showToast}
          />
        ) : activeTab === 'owner' && isOwnerAuthenticated ? (
          <OwnerPanel
            videos={videos}
            channels={channels}
            giveawayHistory={giveawayHistory}
            appSettings={appSettings}
            isOwnerAuthenticated={isOwnerAuthenticated}
            ownerApiToken={ownerApiToken}
            onSignIn={handleSignIn}
            onLockOwnerMode={handleLockOwnerMode}
            onUpdateOwnerPin={handleUpdateOwnerPin}
            onUpdateAppSettings={handleUpdateAppSettings}
            onModerateVideo={handleModerateVideo}
            onTogglePinVideo={handleTogglePinVideo}
            onDeleteVideo={handleDeleteVideo}
            onWarnChannel={handleWarnChannel}
            onToggleSuspendChannel={handleToggleSuspendChannel}
            onDeclareMonthlyGiveaway={handleDeclareMonthlyGiveaway}
            onToast={showToast}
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
              effectiveAuthUser
                ? {
                    uid: effectiveAuthUser.uid,
                    displayName: effectiveAuthUser.displayName,
                    email: effectiveAuthUser.email,
                    photoURL: effectiveAuthUser.photoURL,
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
            onEditOwnVideo={handleOpenEditOwnVideo}
            onDeleteOwnVideo={handleDeleteOwnVideo}
            onToast={showToast}
          />
        )}

        {!watchingVideo &&
          (activeTab === 'home' || activeTab === 'guide' || activeTab === 'profile') && (
            <UsefulContentSection onOpenLegalPage={setActiveLegalPage} />
          )}

        {activeTab !== 'shorts' && activeTab !== 'samvad' && activeTab !== 'kids' && (
          <SiteComplianceFooter onOpenLegalPage={setActiveLegalPage} />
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
          className="fixed top-20 right-4 z-[9998] px-4 py-2.5 rounded-xl bg-[#4C0519] text-[#FFF5F7] text-xs sm:text-sm font-bold shadow-xl border border-[#FDA4AF]/40 pointer-events-none"
        >
          {toastMessage}
        </div>
      )}

      {/* Live Weather Modal */}
      <WeatherModal
        isOpen={weatherModalOpen}
        weather={weather}
        onSave={(next, silent) => {
          setWeather(next);
          if (!silent) {
            showToast(
              `Live Weather: ${next.city} (${next.tempC}°C ${next.description || next.condition})`
            );
          }
        }}
        onClose={() => setWeatherModalOpen(false)}
      />

      {/* Comments Drawer */}
      <CommentsDrawer
        video={commentVideo}
        currentUserName={
          effectiveAuthUser?.displayName ||
          userChannels.find((c) => c.id === activeChannelId)?.name ||
          ''
        }
        currentUserEmail={
          effectiveAuthUser?.email ||
          userChannels.find((c) => c.id === activeChannelId)?.email ||
          ''
        }
        onClose={() => setCommentVideoId(null)}
        onAddComment={handleAddComment}
      />

      {/* Draggable Floating Mini-Player (Uper/Niche/Left/Right kahi bhi drag karein + Phone Menu PiP!) */}
      {miniPlayerVideo && !watchingVideo && (
        <FloatingMiniPlayer
          video={
            videoAudioOverrides[miniPlayerVideo.id]
              ? {
                  ...miniPlayerVideo,
                  audioUrl: videoAudioOverrides[miniPlayerVideo.id].audioUrl,
                  customMusicTitle: videoAudioOverrides[miniPlayerVideo.id].trackTitle,
                }
              : miniPlayerVideo
          }
          onExpand={(vid) => {
            setMiniPlayerVideo(null);
            handleWatchVideo(vid);
          }}
          onClose={() => setMiniPlayerVideo(null)}
          onToast={showToast}
        />
      )}

      {/* Global Pixabay Free Music Picker (triggered from the Green "Add Free Music" button below ANY video!) */}
      <FreeSoundLibraryModal
        open={Boolean(musicPickerVideo)}
        targetVideoTitle={musicPickerVideo?.title ?? null}
        actionLabel="Add Music"
        onClose={() => setMusicPickerVideo(null)}
        onSelectSound={(track, asset) => {
          if (!musicPickerVideo) return;
          const nextAudioUrl = track.audioUrl || asset.url;
          setVideoAudioOverrides((prev) => ({
            ...prev,
            [musicPickerVideo.id]: {
              audioUrl: nextAudioUrl,
              trackTitle: track.title,
              artist: track.artist,
            },
          }));
          showToast(`Free Pixabay Music added: ${track.title}`);
          setMusicPickerVideo(null);
        }}
      />

      {/* Share Modal */}
      <ShareModal video={shareVideo} onClose={() => setShareVideo(null)} />

      {/* Unified Account, Profile ID, Dual Language & Per-App Notifications Sidebar Drawer */}
      <AppAccountSidebar
        open={accountSidebarOpen}
        onClose={() => setAccountSidebarOpen(false)}
        authUser={effectiveAuthUser}
        activeHandle={userChannels.find((c) => c.id === activeChannelId)?.handle}
        loginDateTimeLabel={loginDateTimeLabel}
        unreadNotifCount={unreadNotifCount}
        isSamvadActive={activeTab === 'samvad'}
        notifEnabled={notifEnabled}
        perAppNotifs={perAppNotifs}
        notifPermission={notifPermission}
        onSignIn={handleSignIn}
        onSignOut={() => void handleSignOut()}
        onOpenProfile={() => handleSelectTab('profile')}
        onOpenNotifications={() => handleSelectTab('notifications')}
        onOpenGuide={() => handleSelectTab('guide')}
        onToggleNotifications={() => void handleToggleNotifications()}
        onToggleAppNotification={handleToggleAppNotification}
        onSendTestNotification={handleSendTestNotification}
        onGoHome={() => handleSelectTab('home')}
        onOpenSamvad={() => handleSelectTab('samvad')}
        onToast={showToast}
      />

      {/* One-Time Public Sign In & Sign Up Gate (Owner stays strictly inside hidden Owner Panel) */}
      <MandatoryAuthGateModal
        open={isMandatoryAuthGateOpen}
        onGoogleAuth={handleGateGoogleAuth}
        onCompleteSignup={handleCompleteGateSignup}
        onToast={showToast}
      />

      {/* Small Gentle Bottom Back Button (dheere-dheere step-by-step back navigation) */}
      {canGoBack && (
        <button
          type="button"
          data-interactive="true"
          onClick={() => handleGoBack(false)}
          aria-label="Go back gently"
          title="Dheere Back Jaye (Step Back)"
          className={`fixed z-40 left-3 flex items-center gap-1 h-9 px-3 rounded-full bg-[#4C0519]/90 hover:bg-[#3A0413] text-white border border-amber-300/60 shadow-[0_6px_18px_rgba(0,0,0,0.28)] backdrop-blur-md text-[11px] font-extrabold active:scale-95 transition-all duration-200 cursor-pointer ${
            uiVisible && navDockOpen
              ? 'bottom-[82px] lg:bottom-5 lg:left-60'
              : 'bottom-4 lg:bottom-5 lg:left-5'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#FDE047] shrink-0" />
          <span>Back</span>
        </button>
      )}

      {/* Hidden Private Owner Access Modal (triggered by 5 taps on DarshanDhana logo) */}
      {ownerUnlockModal}

      {/* Compliance Info & Legal Pages Modal (About Us, Privacy Policy, Terms & Conditions, Contact Us) */}
      <LegalPageModal
        activePage={activeLegalPage}
        onSelectPage={setActiveLegalPage}
        onClose={() => setActiveLegalPage(null)}
      />

      {/* Lightweight Edit Own Audio / Video Modal */}
      {editingOwnVideo && (
        <div
          className="fixed inset-0 z-[9996] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingOwnVideo(null)}
        >
          <form
            onSubmit={handleSaveOwnVideoEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#FECDD3]">
              <div>
                <h3 className="font-display text-base font-extrabold text-[#4C0519]">
                  Edit Your Upload
                </h3>
                <p className="text-[11px] text-[#881337]">
                  Sirf aap apna audio/video edit ya delete kar sakte hain.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOwnVideo(null)}
                className="w-9 h-9 rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#881337] mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#881337] mb-1">Caption / Description</label>
                <textarea
                  rows={2}
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="w-full p-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#881337] mb-1">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                  >
                    {VIDEO_CATEGORIES.filter((c) => c !== 'All' && c !== 'My Uploads').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#881337] mb-1">Language *</label>
                  <select
                    value={editLanguage}
                    onChange={(e) => setEditLanguage(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                  >
                    {UPLOAD_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#881337] mb-1">Country (India / Foreign)</label>
                  <select
                    value={editCountry}
                    onChange={(e) => {
                      const next = e.target.value;
                      setEditCountry(next);
                      if (next === 'India' && !(INDIA_STATES as readonly string[]).includes(editState)) {
                        setEditState('Jharkhand');
                      } else if (next !== 'India') {
                        setEditState('');
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#881337] mb-1">
                    {editCountry === 'India' ? 'State' : 'State / Province'}
                  </label>
                  {editCountry === 'India' ? (
                    <select
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                    >
                      {INDIA_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      placeholder="e.g. Ontario, Dubai, London"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs text-[#4C0519]"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#881337] mb-1">City / District</label>
                <input
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  placeholder="e.g. Ranchi, Mumbai, New York, Dubai"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#FECDD3]">
              <button
                type="button"
                onClick={() => setEditingOwnVideo(null)}
                className="px-4 py-2 rounded-xl bg-[#FFE4E8] text-[#881337] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
