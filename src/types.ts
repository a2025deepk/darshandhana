export type TabId =
  | 'home'
  | 'samvad'
  | 'shorts'
  | 'songs'
  | 'news'
  | 'kids'
  | 'wallpapers'
  | 'create'
  | 'shop'
  | 'notifications'
  | 'guide'
  | 'profile'
  | 'owner';

export type AppSectionKey = 'darshandhana' | 'samvad';

export type SamvadSectionId = 'chats' | 'moments' | 'cards' | 'rooms' | 'notes' | 'locked';

export type SongMood =
  | 'trending'
  | 'flute'
  | 'folk'
  | 'bhakti'
  | 'punjabi'
  | 'romantic'
  | 'old'
  | 'lofi'
  | 'party';

export interface SongItem {
  id: string;
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  videoUrl?: string;
  audioUrl?: string;
  publishedAt: string;
  timeAgo: string;
  durationLabel?: string;
  mood: SongMood;
  watchUrl: string;
  license?: string;
  isUserUpload?: boolean;
  ownerUid?: string;
  ownerName?: string;
  ownerHandle?: string;
  language?: string;
}

export type LiveMatchFilter = 'all' | 'india' | 't20' | 'highlights';

export interface LiveCricketMatch {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  thumbnail: string;
  isLive: boolean;
  publishedAt: string;
  timeAgo: string;
  filter: LiveMatchFilter;
  watchUrl: string;
}

export type YouTubeSectionId = 'shorts' | 'movie_trailers' | 'all_trailers' | 'shayari';

export interface YouTubeSectionItem {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  thumbnail: string;
  posterUrl: string;
  videoUrl?: string;
  audioUrl?: string;
  publishedAt: string;
  timeAgo: string;
  durationLabel?: string;
  section: YouTubeSectionId;
  subTag: string;
  watchUrl: string;
  license?: string;
}

export type NewsCategory =
  | 'top'
  | 'jharkhand'
  | 'india'
  | 'world'
  | 'sports'
  | 'entertainment'
  | 'business'
  | 'technology'
  | 'health'
  | 'science';

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  source: string;
  url: string;
  imageUrl?: string;
  publishedAt: string;
  timeAgo: string;
  category: NewsCategory;
}

export type VideoNewsChannelId = 'all' | 'aajtak' | 'abp' | 'ndtv';

export interface NewsVideoItem {
  id: string;
  videoId: string;
  title: string;
  channelKey: Exclude<VideoNewsChannelId, 'all'>;
  channelName: string;
  thumbnail: string;
  publishedAt: string;
  timeAgo: string;
  watchUrl: string;
}

export type VideoFormat = 'full' | 'short';

export type VideoQuality =
  | 'Auto'
  | '144p'
  | '240p'
  | '360p'
  | '480p'
  | '720p HD'
  | '1080p Full HD'
  | '1440p 2K'
  | '2160p 4K';

export type AudioEqPreset =
  | 'normal'
  | 'hall'
  | 'jazz'
  | 'bass'
  | 'vocal'
  | 'pop'
  | 'rock'
  | 'classic';

export type DualAudioLang = 'original' | 'hi' | 'en';

export type ModerationStatus = 'pending' | 'approved' | 'warning' | 'rejected';

export type WeatherCondition =
  | 'Rain'
  | 'Sunny'
  | 'Cloudy'
  | 'Storm'
  | 'Mist'
  | 'Windy'
  | 'Clear Night';

export interface WeatherForecastDay {
  dayLabel: string;
  maxC: number;
  minC: number;
  condition: WeatherCondition;
  description: string;
  rainChance: number;
  iconUrl?: string;
}

export interface WeatherState {
  city: string;
  tempC: number;
  condition: WeatherCondition;
  humidity: number;
  windKmh: number;
  updatedAt: string;
  feelsLikeC?: number;
  description?: string;
  rainChance?: number;
  uvIndex?: number;
  isDaytime?: boolean;
  iconUrl?: string;
  lat?: number;
  lng?: number;
  isLive?: boolean;
  lastFetchedMs?: number;
  forecast?: WeatherForecastDay[];
}

export interface CommentItem {
  id: string;
  author: string;
  handle: string;
  email?: string;
  text: string;
  timeAgo: string;
  likes: number;
}

export interface CreatorChannel {
  id: string;
  name: string;
  handle: string;
  category: string;
  bio: string;
  avatarBg: string;
  avatarInitials: string;
  subscribers: number;
  warnings: number;
  suspended: boolean;
  isUserOwned?: boolean;
  ownerUid?: string;
  email?: string;
  phone?: string;
}

export interface VideoItem {
  id: string;
  format: VideoFormat;
  title: string;
  handle: string;
  channelName: string;
  subscribers: number;
  caption: string;
  hashtags: string[];
  category: string;
  durationSec: number;
  durationLabel: string;
  views: number;
  likes: number;
  dislikes?: number;
  comments: CommentItem[];
  thumbnail: string;
  avatarBg: string;
  avatarInitials: string;
  videoUrl?: string;
  audioUrl?: string;
  customMusicTitle?: string;
  spokenAudioText?: string;
  spokenLang?: 'hi' | 'en';
  youtubeId?: string;
  publishedAt: string;
  sceneTone: 'sunset' | 'monsoon' | 'hearth' | 'river' | 'courtyard';
  coinReward: number;
  moderationStatus: ModerationStatus;
  moderationReason?: string;
  pinnedTop?: boolean;
  creatorAge?: number;
  city?: string;
  state?: string;
  country?: string;
  language?: string;
  mediaKind?: 'video' | 'audio' | 'card' | 'moment';
  ownerUid?: string;
}

export interface LocalAd {
  id: string;
  brand: string;
  offerTemplate: string;
  ctaLabel: string;
  category: string;
  image: string;
  couponCode: string;
  discountText: string;
  coinCost: number;
  accentFrom: string;
  accentTo: string;
}

export interface ClaimedOffer {
  id: string;
  adId: string;
  brand: string;
  city: string;
  couponCode: string;
  claimedAt: string;
}

export interface GiveawayRecord {
  id?: string;
  monthLabel: string;
  declaredAt: string;
  winners: Array<{
    rank: 1 | 2 | 3;
    handle: string;
    channelName: string;
    views: number;
    prize: string;
  }>;
}

export type FestivalPresetId =
  | 'default'
  | 'diwali'
  | 'holi'
  | 'mahashivratri'
  | 'navratri'
  | 'ramnavami'
  | 'janmashtami'
  | 'chhath'
  | 'ganesh'
  | 'custom';

export interface AppSettings {
  appEnabled: boolean;
  maintenanceMessage: string;
  themePreset: FestivalPresetId;
  bgColor: string;
  bgColorEnd: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  festivalBannerEnabled: boolean;
  festivalTitle: string;
  festivalSubtitle: string;
}

export interface ShopAdItem {
  id: string;
  uniqueShopId: string;
  shopName: string;
  ownerName: string;
  ownerEmail: string;
  ownerUid: string;
  ownerUniqueId: string;
  category: string;
  state: 'Jharkhand';
  district: string;
  address: string;
  offerTitle: string;
  offerDetails: string;
  priceText: string;
  shopPhone: string;
  imageUrl: string;
  monthlyFeeInr: number;
  planStatus: 'active' | 'pending_payment';
  createdAt: string;
  updatedAt: string;
  updatedAtMs: number;
}

export interface PerAppNotifPrefs {
  master: boolean;
  darshandhana: boolean;
  samvad: boolean;
}

export interface NotificationHistoryItem {
  id: string;
  app: AppSectionKey;
  actionType: string;
  title: string;
  body: string;
  channelLabel?: string;
  mediaPreview?: string;
  mediaKind?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
  url?: string;
  createdAtMs: number;
  createdAtLabel: string;
  read: boolean;
}

export interface AppTelemetrySession {
  sessionId: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'public' | 'owner';
  currentApp: AppSectionKey;
  currentTab: string;
  appsVisited: AppSectionKey[];
  entryAtMs: number;
  lastSeenAtMs: number;
  leftAtMs?: number;
  isOnline?: boolean;
  activeDurationMs?: number;
  loginDateTime?: string;
  acceptedRules?: boolean;
  permissionsSummary?: string;
}

export interface AppActivityEvent {
  id: string;
  app: AppSectionKey;
  uid: string;
  userName: string;
  userEmail: string;
  actionType: string;
  summary: string;
  channelId?: string;
  channelName?: string;
  channelHandle?: string;
  mediaUrl?: string;
  mediaType?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
  createdAt: string;
  createdAtMs: number;
}

export interface TelemetryAccountSummary {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'public' | 'owner';
  method: 'google' | 'signup';
  completedAtMs: number;
  loginDateTime?: string;
  acceptedRules?: boolean;
  permissionsSummary?: string;
}
