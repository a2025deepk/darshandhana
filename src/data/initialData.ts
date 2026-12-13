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
  'Movie Trailer',
  'All Trailer',
  'Poet / Shayari',
  'Live Matches',
  'Songs',
  'News',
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
    id: 'stock-short-ranchi-sunset',
    format: 'short',
    title: 'Golden Sunset Folk Rhythm — Ranchi Free Stock Reel',
    handle: '@rohan_village',
    channelName: 'Rohan Village Vlogs',
    subscribers: 148200,
    caption: 'Free stock sunset visuals · Copyright-Free Sound: Ranchi Rain Lo-Fi #Shorts #NoCopyright',
    hashtags: ['#Shorts', '#NoCopyright', '#Ranchi'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 24800,
    likes: 1840,
    comments: [],
    thumbnail: ASSET_IMAGES.villageDance,
    avatarBg: '#E11D48',
    avatarInitials: 'RV',
    publishedAt: 'Free Stock',
    sceneTone: 'sunset',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'stock-short-bamboo-flute',
    format: 'short',
    title: 'Morning Bamboo Flute by the River — Peaceful Stock Short',
    handle: '@sur_ghat',
    channelName: 'Sur Ghat Folk Studio',
    subscribers: 74900,
    caption: '100% Free Stock visuals · Sound: Morning Bamboo Flute Breeze (Royalty-Free) #Shorts #Flute',
    hashtags: ['#Shorts', '#RoyaltyFree', '#Peaceful'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 19400,
    likes: 1520,
    comments: [],
    thumbnail: ASSET_IMAGES.templeFlute,
    avatarBg: '#881337',
    avatarInitials: 'SG',
    publishedAt: 'Free Stock',
    sceneTone: 'river',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'stock-short-monsoon-fields',
    format: 'short',
    title: 'Green Monsoon Fields — Movie Filter Trend Free Stock',
    handle: '@kissan_pratap',
    channelName: 'Kissan Pratap Official',
    subscribers: 96400,
    caption: 'Free stock monsoon greenery · Sound: Movie Filter Cinema Pulse (No Copyright) #MovieFilter',
    hashtags: ['#Shorts', '#MovieFilter', '#Nature'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 31200,
    likes: 2390,
    comments: [],
    thumbnail: ASSET_IMAGES.monsoonFarming,
    avatarBg: '#15803D',
    avatarInitials: 'KP',
    publishedAt: 'Free Stock',
    sceneTone: 'monsoon',
    coinReward: 5,
    moderationStatus: 'approved',
  },
  {
    id: 'stock-short-gully-cricket',
    format: 'short',
    title: 'Last Ball Six! Village Courtyard Cricket — Free Stock Short',
    handle: '@gully_champs',
    channelName: 'Gully Champs India',
    subscribers: 182300,
    caption: 'Free stock action shot · Sound: Viral Travel Groove (Copyright-Free) #Cricket #Shorts',
    hashtags: ['#Shorts', '#Cricket', '#FreeStock'],
    category: 'Short Video',
    durationSec: 15,
    durationLabel: '0:15',
    views: 42100,
    likes: 3250,
    comments: [],
    thumbnail: ASSET_IMAGES.cricketGully,
    avatarBg: '#B91C1C',
    avatarInitials: 'GC',
    publishedAt: 'Free Stock',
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
