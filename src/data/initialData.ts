import {
  CreatorChannel,
  LocalAd,
  VideoItem,
  WeatherCondition,
  WeatherState,
} from '../types';

export const ASSET_IMAGES = {
  villageDance: '/src/assets/images/video_village_dance_1796835722918.jpg',
  monsoonFarming: '/src/assets/images/video_monsoon_farming_1796835723381.jpg',
  samosaAd: '/src/assets/images/ad_samosa_shop_1796835725505.jpg',
  villageKitchen: '/src/assets/images/video_village_kitchen_1796835724543.jpg',
  templeFlute: '/src/assets/images/short_temple_flute_1796835725913.jpg',
  cricketGully: '/src/assets/images/short_cricket_gully_1796835727636.jpg',
} as const;

export const DEFAULT_WEATHER: WeatherState = {
  city: 'Ranchi',
  tempC: 24,
  condition: 'Cloudy',
  humidity: 74,
  windKmh: 12,
  updatedAt: 'Manual',
};

export const CITY_PRESETS: Array<{
  city: string;
  tempC: number;
  condition: WeatherCondition;
  humidity: number;
  windKmh: number;
}> = [
  { city: 'Ranchi', tempC: 24, condition: 'Cloudy', humidity: 74, windKmh: 12 },
  { city: 'Kaua Kol', tempC: 28, condition: 'Rain', humidity: 78, windKmh: 14 },
  { city: 'Nawada', tempC: 30, condition: 'Cloudy', humidity: 68, windKmh: 11 },
  { city: 'Patna', tempC: 32, condition: 'Sunny', humidity: 58, windKmh: 10 },
  { city: 'Gaya', tempC: 31, condition: 'Windy', humidity: 54, windKmh: 18 },
  { city: 'Varanasi', tempC: 33, condition: 'Sunny', humidity: 52, windKmh: 9 },
  { city: 'Delhi', tempC: 34, condition: 'Mist', humidity: 44, windKmh: 12 },
  { city: 'Mumbai', tempC: 29, condition: 'Storm', humidity: 86, windKmh: 24 },
  { city: 'Jaipur', tempC: 36, condition: 'Sunny', humidity: 35, windKmh: 13 },
  { city: 'Kolkata', tempC: 30, condition: 'Rain', humidity: 81, windKmh: 16 },
  { city: 'Lucknow', tempC: 32, condition: 'Cloudy', humidity: 60, windKmh: 10 },
  { city: 'Bhopal', tempC: 27, condition: 'Clear Night', humidity: 64, windKmh: 8 },
];

export const VIDEO_CATEGORIES = [
  'All',
  'Short Video',
  'Free Cinema',
  'Nature & Tech',
  'Poet / Shayari',
  'Free Songs',
  'Wildlife',
  'Sea Animals',
  'Village Life',
  'Farming',
  'Cooking',
  'Music',
  'Sports',
  'Comedy',
  'Devotional',
  'Education',
  'My Uploads',
] as const;

export const INITIAL_CHANNELS: CreatorChannel[] = [
  {
    id: 'ch-rohan',
    name: 'Rohan Village Vlogs',
    handle: '@rohan_village',
    category: 'Village Life',
    bio: 'Daily village life, sunset folk dance, and local festivals.',
    avatarBg: '#BE123C',
    avatarInitials: 'RV',
    subscribers: 148200,
    warnings: 0,
    suspended: false,
  },
  {
    id: 'ch-kissan',
    name: 'Kissan Pratap Official',
    handle: '@kissan_pratap',
    category: 'Farming',
    bio: 'Organic farming, monsoon sowing tips, and real field guides.',
    avatarBg: '#15803D',
    avatarInitials: 'KP',
    subscribers: 96400,
    warnings: 0,
    suspended: false,
  },
  {
    id: 'ch-dadi',
    name: 'Dadi Ki Rasoi',
    handle: '@dadi_rasoi',
    category: 'Cooking',
    bio: 'Traditional clay chulha recipes and village sweets.',
    avatarBg: '#9F1239',
    avatarInitials: 'DR',
    subscribers: 215000,
    warnings: 0,
    suspended: false,
  },
  {
    id: 'ch-sur',
    name: 'Sur Ghat Folk Studio',
    handle: '@sur_ghat',
    category: 'Music',
    bio: 'Morning bansuri ragas and unplugged Indian folk melodies.',
    avatarBg: '#881337',
    avatarInitials: 'SG',
    subscribers: 74900,
    warnings: 0,
    suspended: false,
  },
  {
    id: 'ch-gully',
    name: 'Gully Champs India',
    handle: '@gully_champs',
    category: 'Sports',
    bio: 'Courtyard cricket matches, last-over thrillers & village sports.',
    avatarBg: '#B91C1C',
    avatarInitials: 'GC',
    subscribers: 182300,
    warnings: 0,
    suspended: false,
  },
  {
    id: 'ch-swad',
    name: 'Swad Bazaar Local',
    handle: '@swad_bazaar',
    category: 'Cooking',
    bio: 'Street food tours, hot samosas, and local bazaar flavours.',
    avatarBg: '#C2410C',
    avatarInitials: 'SB',
    subscribers: 112600,
    warnings: 0,
    suspended: false,
  },
  {
    id: 'ch-user-default',
    name: 'DarshanDhana Studio',
    handle: '@darshandhana_you',
    category: 'Village Life',
    bio: 'Official personal creator channel on DarshanDhana.',
    avatarBg: '#E11D48',
    avatarInitials: 'DD',
    subscribers: 120,
    warnings: 0,
    suspended: false,
    isUserOwned: true,
  },
];

export const INITIAL_VIDEOS: VideoItem[] = [];

export const FREE_STOCK_DEMO_SHORTS: VideoItem[] = [
  {
    id: 'px-short-ocean-waves',
    format: 'short',
    title: 'Golden Ocean Waves Aerial — Pexels Free Short',
    handle: '@pexels_free',
    channelName: 'Pexels Free Video',
    subscribers: 0,
    caption: '100% Pixabay & Pexels Free Stock · Royalty-Free Ambient Music #Shorts #NoCopyright',
    hashtags: ['#Shorts', '#Pexels', '#NoCopyright'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: 'https://images.pexels.com/videos/2795405/free-video-2795405.jpg?auto=compress&cs=tinysrgb&w=720',
    videoUrl: 'https://videos.pexels.com/video-files/2795405/2795405-sd_360_640_25fps.mp4',
    audioUrl: 'https://assets.mixkit.co/music/112/112.mp3',
    avatarBg: '#E11D48',
    avatarInitials: 'PX',
    publishedAt: 'Pexels Free',
    sceneTone: 'sunset',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'px-short-forest-canopy',
    format: 'short',
    title: 'Sunlight Through Green Forest — Pixabay Free Short',
    handle: '@pixabay_free',
    channelName: 'Pixabay Free Video',
    subscribers: 0,
    caption: '100% Pixabay Free Nature Stock · Royalty-Free Acoustic Music #Shorts #Pixabay',
    hashtags: ['#Shorts', '#Pixabay', '#Nature'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: 'https://images.pexels.com/videos/1448735/free-video-1448735.jpg?auto=compress&cs=tinysrgb&w=720',
    videoUrl: 'https://cdn.pixabay.com/video/2020/05/25/40130-424930032_small.mp4',
    audioUrl: 'https://assets.mixkit.co/music/138/138.mp3',
    avatarBg: '#10B981',
    avatarInitials: 'PB',
    publishedAt: 'Pixabay Free',
    sceneTone: 'river',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'px-short-alpine-clouds',
    format: 'short',
    title: 'Mountain Clouds & Alpine Peak — Pexels HD Short',
    handle: '@pexels_free',
    channelName: 'Pexels Free Video',
    subscribers: 0,
    caption: '100% Pexels Free Stock · Royalty-Free Horizon Theme #Shorts #Mountains',
    hashtags: ['#Shorts', '#Pexels', '#NoCopyright'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: 'https://images.pexels.com/videos/3571264/free-video-3571264.jpg?auto=compress&cs=tinysrgb&w=720',
    videoUrl: 'https://videos.pexels.com/video-files/3571264/3571264-hd_1280_720_30fps.mp4',
    audioUrl: 'https://assets.mixkit.co/music/23/23.mp3',
    avatarBg: '#2563EB',
    avatarInitials: 'PX',
    publishedAt: 'Pexels Free',
    sceneTone: 'monsoon',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'px-short-waterfall-mist',
    format: 'short',
    title: 'Flowing Waterfall & Mist — Pixabay Free Short',
    handle: '@pixabay_free',
    channelName: 'Pixabay Free Video',
    subscribers: 0,
    caption: '100% Pixabay Free Video · Royalty-Free Guitar Folk #Shorts #Waterfall',
    hashtags: ['#Shorts', '#Pixabay', '#FreeStock'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: 'https://images.pexels.com/videos/1093662/free-video-1093662.jpg?auto=compress&cs=tinysrgb&w=720',
    videoUrl: 'https://cdn.pixabay.com/video/2020/01/18/31377-386628887_small.mp4',
    audioUrl: 'https://assets.mixkit.co/music/76/76.mp3',
    avatarBg: '#0EA5E9',
    avatarInitials: 'PB',
    publishedAt: 'Pixabay Free',
    sceneTone: 'river',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'px-short-playful-puppy',
    format: 'short',
    title: 'Playful Puppy Outdoors — Pexels Cute Pets Short',
    handle: '@pexels_free',
    channelName: 'Pexels Free Video',
    subscribers: 0,
    caption: '100% Pexels Free Stock · Royalty-Free Happy Rhythm #Shorts #Pets',
    hashtags: ['#Shorts', '#Pexels', '#Pets'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: 'https://images.pexels.com/videos/3015510/free-video-3015510.jpg?auto=compress&cs=tinysrgb&w=720',
    videoUrl: 'https://videos.pexels.com/video-files/3015510/3015510-hd_1280_720_24fps.mp4',
    audioUrl: 'https://assets.mixkit.co/music/52/52.mp3',
    avatarBg: '#D97706',
    avatarInitials: 'PX',
    publishedAt: 'Pexels Free',
    sceneTone: 'courtyard',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'px-short-starry-night',
    format: 'short',
    title: 'Starry Night Sky Timelapse — Pixabay Free Short',
    handle: '@pixabay_free',
    channelName: 'Pixabay Free Video',
    subscribers: 0,
    caption: '100% Pixabay Free Space Stock · Royalty-Free Lo-Fi Chill #Shorts #Space',
    hashtags: ['#Shorts', '#Pixabay', '#Space'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: 'https://images.pexels.com/videos/1851190/free-video-1851190.jpg?auto=compress&cs=tinysrgb&w=720',
    videoUrl: 'https://cdn.pixabay.com/video/2021/04/12/70796-538877060_small.mp4',
    audioUrl: 'https://assets.mixkit.co/music/46/46.mp3',
    avatarBg: '#7C3AED',
    avatarInitials: 'PB',
    publishedAt: 'Pixabay Free',
    sceneTone: 'courtyard',
    coinReward: 5,
    moderationStatus: 'approved',
  },
];

export const LOCAL_ADS: LocalAd[] = [
  {
    id: 'ad-samosa',
    brand: 'Samosa Shop',
    offerTemplate: 'Rs 20 Off - {city}',
    ctaLabel: 'Order Now',
    category: 'Local Snacks',
    image: ASSET_IMAGES.samosaAd,
    couponCode: 'SAMOSA20',
    discountText: 'Flat Rs 20 Off on Hot Samosa & Mint Chutney Combo',
    coinCost: 150,
    accentFrom: '#FFE4E6',
    accentTo: '#FDA4AF',
  },
  {
    id: 'ad-kisan',
    brand: 'Kisan Beej Bhandar',
    offerTemplate: '15% Off Monsoon Seeds - {city}',
    ctaLabel: 'Claim Deal',
    category: 'Farming Store',
    image: ASSET_IMAGES.monsoonFarming,
    couponCode: 'KISAN15',
    discountText: '15% Discount on Organic Paddy & Vegetable Seed Kits',
    coinCost: 220,
    accentFrom: '#FFF1F2',
    accentTo: '#FECDD3',
  },
  {
    id: 'ad-chulha',
    brand: 'Desi Rasoi Tiffin',
    offerTemplate: 'Free Sweet Lassi - {city}',
    ctaLabel: 'Order Now',
    category: 'Home Food',
    image: ASSET_IMAGES.villageKitchen,
    couponCode: 'RASOI50',
    discountText: 'Complimentary Kulhad Lassi on Traditional Thali Orders',
    coinCost: 180,
    accentFrom: '#FFE4E6',
    accentTo: '#FB7185',
  },
  {
    id: 'ad-sports',
    brand: 'Gully Sports House',
    offerTemplate: 'Rs 100 Off Cricket Bat - {city}',
    ctaLabel: 'Shop Now',
    category: 'Local Sports',
    image: ASSET_IMAGES.cricketGully,
    couponCode: 'SIXER100',
    discountText: 'Rs 100 Instant Cashback on Kashmir Willow Tennis Bats',
    coinCost: 300,
    accentFrom: '#FFF1F2',
    accentTo: '#FDA4AF',
  },
];

/**
 * Monetization rules requested by user:
 * - Direct 1,000 Views ke baad earning start!
 * - Earning sirf channel owner (apne account me) aur app Owner ko dikhegi.
 */
export const MONETIZATION_RULES = {
  minViews: 1000,
  rupeesPer1kViews: 45,
} as const;

export function calculateChannelMonetization(
  totalViews: number,
  _totalLikes: number = 0,
  _subscribers: number = 0
) {
  const viewsMet = totalViews >= MONETIZATION_RULES.minViews;
  const isUnlocked = viewsMet;

  const estimatedRupees = isUnlocked
    ? Math.round((totalViews / 1000) * MONETIZATION_RULES.rupeesPer1kViews)
    : 0;

  return {
    viewsMet,
    isUnlocked,
    estimatedRupees,
    viewsPct: Math.min(100, Math.round((totalViews / MONETIZATION_RULES.minViews) * 100)),
  };
}

/**
 * Automated safety check to prevent adult (18+) and misleading (bharamak) posts.
 */
const BLOCKED_POLICY_TERMS = [
  '18+',
  'adult',
  'porn',
  'xxx',
  'nude',
  'sex',
  'nsfw',
  'ashleel',
  'ganda',
  'scam',
  'fake lottery',
  'free iphone hack',
  'bharamak',
  'rumour',
  'fake news',
  'betting hack',
  'juaa',
  'gambling',
];

export function checkContentSafety(text: string): {
  safe: boolean;
  reason?: string;
} {
  const lower = text.toLowerCase();
  for (const term of BLOCKED_POLICY_TERMS) {
    if (lower.includes(term)) {
      return {
        safe: false,
        reason: `Policy Warning: Adult ya bharamak content ("${term}") post karna mana hai. Post cancel kar diya gaya hai.`,
      };
    }
  }
  return { safe: true };
}

/**
 * Extracts YouTube video ID from standard watch URLs, youtu.be, and YouTube Shorts URLs.
 */
export function extractYouTubeId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function formatCompactCount(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(num);
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
