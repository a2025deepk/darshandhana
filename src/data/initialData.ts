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
  city: 'Kaua Kol',
  tempC: 28,
  condition: 'Rain',
  humidity: 78,
  windKmh: 14,
  updatedAt: 'Manual',
};

export const CITY_PRESETS: Array<{
  city: string;
  tempC: number;
  condition: WeatherCondition;
  humidity: number;
  windKmh: number;
}> = [
  { city: 'Kaua Kol', tempC: 28, condition: 'Rain', humidity: 78, windKmh: 14 },
  { city: 'Nawada', tempC: 30, condition: 'Cloudy', humidity: 68, windKmh: 11 },
  { city: 'Patna', tempC: 32, condition: 'Sunny', humidity: 58, windKmh: 10 },
  { city: 'Gaya', tempC: 31, condition: 'Windy', humidity: 54, windKmh: 18 },
  { city: 'Ranchi', tempC: 25, condition: 'Rain', humidity: 82, windKmh: 15 },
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
    email: 'creator@gmail.com',
    phone: '+91 9876543210',
  },
];

export const INITIAL_VIDEOS: VideoItem[] = [
  {
    id: 'full-1',
    format: 'full',
    title: 'Village beats at sunset — Dhol & Folk Dance Celebration',
    handle: '@rohan_village',
    channelName: 'Rohan Village Vlogs',
    subscribers: 148200,
    caption: 'Village beats at sunset #villageDance #fun',
    hashtags: ['#villageDance', '#fun', '#DarshanDhana'],
    category: 'Village Life',
    durationSec: 375,
    durationLabel: '6:15',
    views: 124500,
    likes: 12300,
    thumbnail: ASSET_IMAGES.villageDance,
    avatarBg: '#BE123C',
    avatarInitials: 'RV',
    publishedAt: '3 hours ago',
    sceneTone: 'sunset',
    coinReward: 15,
    moderationStatus: 'approved',
    pinnedTop: true,
    creatorAge: 23,
    city: 'Kaua Kol',
    state: 'Bihar',
    country: 'India',
    comments: [
      {
        id: 'c-101',
        author: 'Suman Kumari',
        handle: '@suman_k',
        text: 'Kitna sundar gaon ka mahol hai! Sunset lighting aur dance dono zabardast.',
        timeAgo: '1h ago',
        likes: 42,
      },
      {
        id: 'c-102',
        author: 'Vikash Yadav',
        handle: '@vikash_nawada',
        text: 'Kaua Kol se pyaar bhai, agla video mela ka banana!',
        timeAgo: '45m ago',
        likes: 19,
      },
    ],
  },
  {
    id: 'full-2',
    format: 'full',
    title: 'Early monsoon sowing guide — Organic paddy & vegetable terrace farming',
    handle: '@kissan_pratap',
    channelName: 'Kissan Pratap Official',
    subscribers: 96400,
    caption: 'Early monsoon sowing #farminglife #kisaani',
    hashtags: ['#farminglife', '#kisaani', '#monsoon'],
    category: 'Farming',
    durationSec: 492,
    durationLabel: '8:12',
    views: 84200,
    likes: 8100,
    thumbnail: ASSET_IMAGES.monsoonFarming,
    avatarBg: '#15803D',
    avatarInitials: 'KP',
    publishedAt: '6 hours ago',
    sceneTone: 'monsoon',
    coinReward: 20,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'c-201',
        author: 'Ramesh Mahto',
        handle: '@ramesh_farm',
        text: 'Bahut sahi jaankari di chacha ji, barish ke baad beej dalne ka sahi tarika bataya.',
        timeAgo: '2h ago',
        likes: 31,
      },
    ],
  },
  {
    id: 'full-3',
    format: 'full',
    title: 'Clay Chulha Twilight Cooking — Hand-pounded Masala Dal & Bajra Roti',
    handle: '@dadi_rasoi',
    channelName: 'Dadi Ki Rasoi',
    subscribers: 215000,
    caption: 'Mitti ke chulhe par garam garam desi khana #villagefood #chulha',
    hashtags: ['#villagefood', '#chulha', '#desirasoi'],
    category: 'Cooking',
    durationSec: 618,
    durationLabel: '10:18',
    views: 193800,
    likes: 16400,
    thumbnail: ASSET_IMAGES.villageKitchen,
    avatarBg: '#9F1239',
    avatarInitials: 'DR',
    publishedAt: '1 day ago',
    sceneTone: 'hearth',
    coinReward: 25,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'c-301',
        author: 'Priya Singh',
        handle: '@priya_s',
        text: 'Dekh kar hi bhookh lag gayi! Mitti ke bartan ka swad alag hi hota hai.',
        timeAgo: '8h ago',
        likes: 64,
      },
    ],
  },
  {
    id: 'full-4',
    format: 'full',
    title: 'Morning Bansuri Raag Bhairav — Full Unplugged River Ghat Session',
    handle: '@sur_ghat',
    channelName: 'Sur Ghat Folk Studio',
    subscribers: 74900,
    caption: 'Subah ki shanti aur bansuri ki dhun #folkMusic #sunrise',
    hashtags: ['#folkMusic', '#sunrise', '#bansuri'],
    category: 'Music',
    durationSec: 380,
    durationLabel: '6:20',
    views: 61900,
    likes: 7200,
    thumbnail: ASSET_IMAGES.templeFlute,
    avatarBg: '#881337',
    avatarInitials: 'SG',
    publishedAt: '2 days ago',
    sceneTone: 'river',
    coinReward: 15,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'c-401',
        author: 'Ankit Mishra',
        handle: '@ankit_m',
        text: 'Subah chai ke sath sunne me dil khush ho gaya.',
        timeAgo: '1d ago',
        likes: 27,
      },
    ],
  },
  {
    id: 'full-5',
    format: 'full',
    title: 'Sunday Courtyard Cricket Final — Last Over 18 Runs Thriller!',
    handle: '@gully_champs',
    channelName: 'Gully Champs India',
    subscribers: 182300,
    caption: 'Aakhiri ball par chhakka! Gaon ka sabse bada match #cricket #gully',
    hashtags: ['#cricket', '#gully', '#sports'],
    category: 'Sports',
    durationSec: 540,
    durationLabel: '9:00',
    views: 241000,
    likes: 21800,
    thumbnail: ASSET_IMAGES.cricketGully,
    avatarBg: '#B91C1C',
    avatarInitials: 'GC',
    publishedAt: '3 days ago',
    sceneTone: 'courtyard',
    coinReward: 20,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'c-501',
        author: 'Deepak Kumar',
        handle: '@deepak_11',
        text: 'Bachpan ki yaad taza ho gayi, patthar ke wicket best hote the!',
        timeAgo: '1d ago',
        likes: 88,
      },
    ],
  },
  {
    id: 'full-6',
    format: 'full',
    title: 'Monsoon Evening Samosa & Chutney Street Tour — Best Local Flavours',
    handle: '@swad_bazaar',
    channelName: 'Swad Bazaar Local',
    subscribers: 112600,
    caption: 'Barish me garam samosa aur hari chutney ka maza #streetfood #samosa',
    hashtags: ['#streetfood', '#samosa', '#monsoon'],
    category: 'Cooking',
    durationSec: 348,
    durationLabel: '5:48',
    views: 156000,
    likes: 14900,
    thumbnail: ASSET_IMAGES.samosaAd,
    avatarBg: '#C2410C',
    avatarInitials: 'SB',
    publishedAt: '4 days ago',
    sceneTone: 'sunset',
    coinReward: 15,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'c-601',
        author: 'Neha Verma',
        handle: '@neha_v',
        text: 'Hari chutney ki recipe bhi upload kijiye!',
        timeAgo: '2d ago',
        likes: 23,
      },
    ],
  },
  // Tall 9:16 Shorts
  {
    id: 'short-1',
    format: 'short',
    title: 'Sunrise Bansuri Duet at River Ghat',
    handle: '@sur_ghat',
    channelName: 'Sur Ghat Folk Studio',
    subscribers: 74900,
    caption: 'Subah ke pehle sur ghat kinare #bansuri #shorts #peace',
    hashtags: ['#bansuri', '#shorts', '#peace'],
    category: 'Music',
    durationSec: 42,
    durationLabel: '0:42',
    views: 312000,
    likes: 28400,
    thumbnail: ASSET_IMAGES.templeFlute,
    avatarBg: '#881337',
    avatarInitials: 'SG',
    publishedAt: '5 hours ago',
    sceneTone: 'river',
    coinReward: 10,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'sc-1',
        author: 'Aarti Devi',
        handle: '@aarti_d',
        text: 'Kitna sukoon mila sun kar!',
        timeAgo: '2h ago',
        likes: 54,
      },
    ],
  },
  {
    id: 'short-2',
    format: 'short',
    title: 'One-Handed Sixer in Village Courtyard!',
    handle: '@gully_champs',
    channelName: 'Gully Champs India',
    subscribers: 182300,
    caption: 'Neem ke ped ke upar sidha six! #gullycricket #shorts #village',
    hashtags: ['#gullycricket', '#shorts', '#village'],
    category: 'Sports',
    durationSec: 35,
    durationLabel: '0:35',
    views: 485000,
    likes: 41200,
    thumbnail: ASSET_IMAGES.cricketGully,
    avatarBg: '#B91C1C',
    avatarInitials: 'GC',
    publishedAt: '9 hours ago',
    sceneTone: 'courtyard',
    coinReward: 10,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'sc-2',
        author: 'Rohit Raj',
        handle: '@rohit_r',
        text: 'Kya shot mara chhote ne!',
        timeAgo: '3h ago',
        likes: 91,
      },
    ],
  },
  {
    id: 'short-3',
    format: 'short',
    title: 'Golden Sunset Folk Hook Step Challenge',
    handle: '@rohan_village',
    channelName: 'Rohan Village Vlogs',
    subscribers: 148200,
    caption: 'Try this 15-second sunset dance beat! #villageDance #shorts',
    hashtags: ['#villageDance', '#shorts', '#trending'],
    category: 'Village Life',
    durationSec: 28,
    durationLabel: '0:28',
    views: 229000,
    likes: 19700,
    thumbnail: ASSET_IMAGES.villageDance,
    avatarBg: '#BE123C',
    avatarInitials: 'RV',
    publishedAt: '12 hours ago',
    sceneTone: 'sunset',
    coinReward: 10,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'sc-3',
        author: 'Kajal Kumari',
        handle: '@kajal_k',
        text: 'Full energy dance bhai!',
        timeAgo: '5h ago',
        likes: 38,
      },
    ],
  },
  {
    id: 'short-4',
    format: 'short',
    title: 'First Raindrops on Fresh Paddy Seedlings',
    handle: '@kissan_pratap',
    channelName: 'Kissan Pratap Official',
    subscribers: 96400,
    caption: 'Pehli barish aur mitti ki khushboo #kisaani #monsoon #shorts',
    hashtags: ['#kisaani', '#monsoon', '#shorts'],
    category: 'Farming',
    durationSec: 38,
    durationLabel: '0:38',
    views: 174000,
    likes: 15800,
    thumbnail: ASSET_IMAGES.monsoonFarming,
    avatarBg: '#15803D',
    avatarInitials: 'KP',
    publishedAt: '1 day ago',
    sceneTone: 'monsoon',
    coinReward: 10,
    moderationStatus: 'approved',
    comments: [
      {
        id: 'sc-4',
        author: 'Santosh Patel',
        handle: '@santosh_p',
        text: 'Jai Jawan Jai Kisan!',
        timeAgo: '6h ago',
        likes: 73,
      },
    ],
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
 * - Minimum 1,000 Views + 100 Subscribers + 500 Likes -> Earning Active!
 * - Estimated channel earnings scale dynamically with views & likes once unlocked.
 */
export const MONETIZATION_RULES = {
  minViews: 1000,
  minSubscribers: 100,
  minLikes: 500,
  rupeesPer1kViews: 45,
} as const;

export function calculateChannelMonetization(
  totalViews: number,
  totalLikes: number,
  subscribers: number
) {
  const viewsMet = totalViews >= MONETIZATION_RULES.minViews;
  const subsMet = subscribers >= MONETIZATION_RULES.minSubscribers;
  const likesMet = totalLikes >= MONETIZATION_RULES.minLikes;
  const isUnlocked = viewsMet && subsMet && likesMet;

  const estimatedRupees = isUnlocked
    ? Math.round((totalViews / 1000) * MONETIZATION_RULES.rupeesPer1kViews + totalLikes * 0.12)
    : 0;

  return {
    viewsMet,
    subsMet,
    likesMet,
    isUnlocked,
    estimatedRupees,
    viewsPct: Math.min(100, Math.round((totalViews / MONETIZATION_RULES.minViews) * 100)),
    subsPct: Math.min(100, Math.round((subscribers / MONETIZATION_RULES.minSubscribers) * 100)),
    likesPct: Math.min(100, Math.round((totalLikes / MONETIZATION_RULES.minLikes) * 100)),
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
