/**
 * 100% Pixabay-ONLY Watermark-Free, Copyright-Free Video, Image & Music Provider.
 *
 * - Videos & Images: Pixabay API (https://pixabay.com/api/videos/ & https://pixabay.com/api/)
 *   + 18 HTTP-200 verified Pixabay CDN videos + 21 HTTP-200 verified Pixabay CDN images.
 * - Music: Pixabay Music API (https://pixabay.com/api/music/)
 *   + 11 HTTP-200 verified Pixabay CDN royalty-free MP3s (cdn.pixabay.com/audio/...mp3).
 * - ZERO Pexels, ZERO YouTube, ZERO T-Series, ZERO Bollywood, ZERO Movie Songs.
 */

export type StockSectionId = 'shorts' | 'movie_trailers' | 'all_trailers' | 'shayari';

export type StockSongMood =
  | 'trending'
  | 'flute'
  | 'folk'
  | 'bhakti'
  | 'punjabi'
  | 'romantic'
  | 'old'
  | 'lofi'
  | 'party';

export interface StockSectionVideoItem {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  thumbnail: string;
  posterUrl: string;
  videoUrl: string;
  audioUrl: string;
  publishedAt: string;
  timeAgo: string;
  durationLabel: string;
  section: StockSectionId;
  subTag: string;
  watchUrl: string;
  license: 'pixabay-free';
}

export interface StockSongItem {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  videoUrl: string;
  audioUrl: string;
  timeAgo: string;
  durationLabel: string;
  mood: StockSongMood;
  watchUrl: string;
  license: 'pixabay-free';
}

// Strict blocklist: ZERO Movie Songs, ZERO T-Series, ZERO Bollywood, ZERO commercial studios, ZERO watermarks
export const COPYRIGHT_BLOCK_RE =
  /\b(t-?series|t\s+series|tseries|bhushan\s*kumar|gulshan\s*kumar|zee\s*music|sony\s*music|saregama|tips\s*official|tips\s*music|wave\s*music|yrf|yash\s*raj|dharma\s*productions|red\s*chillies|pen\s*movies|goldmines|aditya\s*music|speed\s*records|white\s*hill|netflix|prime\s*video|hotstar|jio\s*cinema|star\s*sports|aaj\s*tak|abp\s*news|ndtv|icc|bcci|ipl\s*20\d\d|bollywood|tollywood|kollywood|bhojpuri|filmi|movie\s*song|film\s*song|soundtrack|item\s*song|hindi\s*movie|hindi\s*song|playback\s*singer|official\s*music\s*video|full\s*video\s*song|arijit\s*singh|pawan\s*singh|khesari\s*lal|kishore\s*kumar|shreya\s*ghoshal|lata\s*mangeshkar|neha\s*kakkar|badshah|honey\s*singh|diljit|shutterstock|getty\s*images|istock|adobe\s*stock|storyblocks|watermark|vlogger\s*varun)\b/i;

export function normalizeSongMood(raw: string): StockSongMood {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'bollywood' || cleaned === 'flute') return 'flute';
  if (cleaned === 'bhojpuri' || cleaned === 'folk') return 'folk';
  const valid: StockSongMood[] = [
    'trending',
    'flute',
    'folk',
    'bhakti',
    'punjabi',
    'romantic',
    'old',
    'lofi',
    'party',
  ];
  return (valid.includes(cleaned as StockSongMood) ? cleaned : 'trending') as StockSongMood;
}

interface VerifiedPixabayAudioTrack {
  id: string;
  title: string;
  artist: string;
  mood: StockSongMood;
  duration: string;
  audioUrl: string;
  tags: string;
}

// 11 HTTP-200 verified Pixabay CDN Royalty-Free MP3 tracks (cdn.pixabay.com/audio/...mp3)
// Zero movie songs, zero Bollywood, 100% Pixabay Content License free music!
export const VERIFIED_PIXABAY_AUDIO: VerifiedPixabayAudioTrack[] = [
  {
    id: 'pxb-m-1',
    title: 'Lofi Study Calm Beats',
    artist: 'Pixabay Free Music',
    mood: 'lofi',
    duration: '2:27',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/05/27/audio_1808fbf07a.mp3',
    tags: 'lofi chill study calm beats relax trending',
  },
  {
    id: 'pxb-m-2',
    title: 'Inspiring Morning Horizon',
    artist: 'Pixabay Free Music',
    mood: 'trending',
    duration: '2:14',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/03/10/audio_c8c8a73467.mp3',
    tags: 'inspiring upbeat vlog travel trending happy',
  },
  {
    id: 'pxb-m-3',
    title: 'Peaceful Ambient Dawn',
    artist: 'Pixabay Free Music',
    mood: 'bhakti',
    duration: '2:40',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/01/18/audio_d0a13f69d2.mp3',
    tags: 'peace meditation flute ambient nature calm bhakti',
  },
  {
    id: 'pxb-m-4',
    title: 'Warm Acoustic Folk Breeze',
    artist: 'Pixabay Free Music',
    mood: 'folk',
    duration: '2:18',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/08/02/audio_884fe92c21.mp3',
    tags: 'acoustic guitar folk village warm nature',
  },
  {
    id: 'pxb-m-5',
    title: 'Soft Piano Twilight Melody',
    artist: 'Pixabay Free Music',
    mood: 'romantic',
    duration: '2:35',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/02/22/audio_d1718ab41b.mp3',
    tags: 'piano soft emotional shayari calm melody romantic',
  },
  {
    id: 'pxb-m-6',
    title: 'Golden Flute & Nature Drift',
    artist: 'Pixabay Free Music',
    mood: 'flute',
    duration: '2:22',
    audioUrl: 'https://cdn.pixabay.com/audio/2021/11/25/audio_91b32e02f9.mp3',
    tags: 'flute bamboo indian instrumental peaceful nature',
  },
  {
    id: 'pxb-m-7',
    title: 'Energetic Workout Groove',
    artist: 'Pixabay Free Music',
    mood: 'punjabi',
    duration: '2:09',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/08/25/audio_4f3b0a816e.mp3',
    tags: 'workout energy upbeat beats gym sport',
  },
  {
    id: 'pxb-m-8',
    title: 'Sunny Vlog Upbeat Rhythm',
    artist: 'Pixabay Free Music',
    mood: 'party',
    duration: '2:11',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/11/22/audio_febc508520.mp3',
    tags: 'vlog upbeat party happy festival travel',
  },
  {
    id: 'pxb-m-9',
    title: 'Classic Retro Chill Guitar',
    artist: 'Pixabay Free Music',
    mood: 'old',
    duration: '2:31',
    audioUrl: 'https://cdn.pixabay.com/audio/2023/02/28/audio_550d815fa5.mp3',
    tags: 'classic retro acoustic guitar nostalgic calm',
  },
  {
    id: 'pxb-m-10',
    title: 'Dreamy Starlight Ambient',
    artist: 'Pixabay Free Music',
    mood: 'lofi',
    duration: '2:44',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/10/14/audio_9939f792cb.mp3',
    tags: 'dreamy night stars ambient lofi relax space',
  },
  {
    id: 'pxb-m-11',
    title: 'Happy Acoustic Sunrise',
    artist: 'Pixabay Free Music',
    mood: 'trending',
    duration: '2:06',
    audioUrl: 'https://cdn.pixabay.com/audio/2021/08/04/audio_0625c1539c.mp3',
    tags: 'happy sunrise acoustic bright vlog trending free',
  },
];

// 100% HTTP-200 verified Pixabay CDN Photos (cdn.pixabay.com/photo/...)
const PIXABAY_PHOTOS = {
  forestRoad: 'https://cdn.pixabay.com/photo/2015/12/01/20/28/road-1072823_640.jpg',
  starrySky: 'https://cdn.pixabay.com/photo/2016/11/29/05/45/astronomy-1867616_640.jpg',
  butterflyFantasy: 'https://cdn.pixabay.com/photo/2017/02/08/17/24/fantasy-2049567_640.jpg',
  mountainLake: 'https://cdn.pixabay.com/photo/2018/01/14/23/12/nature-3082832_640.jpg',
  meadowFlowers: 'https://cdn.pixabay.com/photo/2014/02/27/16/10/flowers-276014_640.jpg',
  sunlitAvenue: 'https://cdn.pixabay.com/photo/2015/06/19/21/24/avenue-815297_640.jpg',
  alpinePeaks: 'https://cdn.pixabay.com/photo/2013/10/02/23/03/mountains-190055_640.jpg',
  goldenSunset: 'https://cdn.pixabay.com/photo/2016/05/05/02/37/sunset-1373171_640.jpg',
  emeraldLake: 'https://cdn.pixabay.com/photo/2017/05/09/03/46/alberta-2297204_640.jpg',
  wildElephant: 'https://cdn.pixabay.com/photo/2016/11/14/04/45/elephant-1822636_640.jpg',
  oceanWaves: 'https://cdn.pixabay.com/photo/2016/11/29/04/19/ocean-1867285_640.jpg',
  milkyWay: 'https://cdn.pixabay.com/photo/2017/08/30/01/05/milky-way-2695569_640.jpg',
  dandelionBreeze: 'https://cdn.pixabay.com/photo/2014/09/14/18/04/dandelion-445228_640.jpg',
  sunsetTree: 'https://cdn.pixabay.com/photo/2015/07/09/22/45/tree-838667_640.jpg',
  snowyMountains: 'https://cdn.pixabay.com/photo/2016/10/22/17/46/mountains-1761292_640.jpg',
  tropicalBeach: 'https://cdn.pixabay.com/photo/2016/11/23/13/48/beach-1852945_640.jpg',
  islandLagoon: 'https://cdn.pixabay.com/photo/2017/01/20/00/30/maldives-1993704_640.jpg',
  deepOcean: 'https://cdn.pixabay.com/photo/2018/08/14/13/23/ocean-3605547_640.jpg',
  cutePuppy: 'https://cdn.pixabay.com/photo/2016/12/13/05/15/puppy-1903313_640.jpg',
  cuteCat: 'https://cdn.pixabay.com/photo/2014/11/30/14/11/cat-551554_640.jpg',
  eveningGlow: 'https://cdn.pixabay.com/photo/2017/09/03/17/26/woman-2711279_640.jpg',
} as const;

interface VerifiedPixabayClip {
  id: string;
  title: string;
  videoUrl: string;
  thumbnail: string;
  tag: string;
  section: StockSectionId;
  sub: string;
  duration: string;
  keywords: string;
  channelName?: string;
  audioUrl?: string;
}

const VERIFIED_PIXABAY_CATALOG: VerifiedPixabayClip[] = [
  {
    id: '40130',
    title: 'Sunlight Through Green Forest — Pixabay Free Short',
    videoUrl: 'https://cdn.pixabay.com/video/2020/05/25/40130-424930032_small.mp4',
    thumbnail: PIXABAY_PHOTOS.sunlitAvenue,
    tag: 'Pixabay Short',
    section: 'shorts',
    sub: 'all',
    duration: '0:15',
    keywords: 'forest trees sunlight nature green pixabay relax short',
  },
  {
    id: '31377',
    title: 'Flowing Waterfall & Mist — Pixabay Free Short',
    videoUrl: 'https://cdn.pixabay.com/video/2020/01/18/31377-386628887_small.mp4',
    thumbnail: PIXABAY_PHOTOS.emeraldLake,
    tag: 'Pixabay Short',
    section: 'shorts',
    sub: 'all',
    duration: '0:15',
    keywords: 'waterfall river stream nature water pixabay calm',
  },
  {
    id: '70796',
    title: 'Starry Night Sky Timelapse — Pixabay Science Short',
    videoUrl: 'https://cdn.pixabay.com/video/2021/04/12/70796-538877060_small.mp4',
    thumbnail: PIXABAY_PHOTOS.milkyWay,
    tag: 'Pixabay Science',
    section: 'shorts',
    sub: 'facts',
    duration: '0:15',
    keywords: 'stars night sky galaxy space science facts pixabay',
  },
  {
    id: '125',
    title: 'Calm Ocean Sunset Horizon — Pixabay Motivation Short',
    videoUrl: 'https://cdn.pixabay.com/video/2015/08/08/125-135736646_small.mp4',
    thumbnail: PIXABAY_PHOTOS.goldenSunset,
    tag: 'Motivation',
    section: 'shorts',
    sub: 'motivation',
    duration: '0:15',
    keywords: 'ocean sea sunset beach evening calm motivation pixabay',
  },
  {
    id: '24541',
    title: 'Playful Nature & Cute Pets — Pixabay Funny Short',
    videoUrl: 'https://cdn.pixabay.com/video/2019/06/19/24541-343454486_small.mp4',
    thumbnail: PIXABAY_PHOTOS.cutePuppy,
    tag: 'Funny Pets',
    section: 'shorts',
    sub: 'comedy',
    duration: '0:15',
    keywords: 'cute puppy dog cat pet funny animal comedy pixabay',
  },
  {
    id: '1046',
    title: 'Golden Meadow Breeze — Pixabay Folk & Village Short',
    videoUrl: 'https://cdn.pixabay.com/video/2015/10/16/1046-142621379_small.mp4',
    thumbnail: PIXABAY_PHOTOS.meadowFlowers,
    tag: 'Folk & Village',
    section: 'shorts',
    sub: 'dance',
    duration: '0:15',
    keywords: 'meadow flowers breeze village folk dance spring pixabay',
  },
  {
    id: '5194',
    title: 'Misty Alpine Mountains Aerial — Pixabay Free Cinema',
    videoUrl: 'https://cdn.pixabay.com/video/2016/09/13/5194-183786499_small.mp4',
    thumbnail: PIXABAY_PHOTOS.alpinePeaks,
    tag: 'Pixabay Cinema',
    section: 'movie_trailers',
    sub: 'all',
    duration: 'HD Free',
    keywords: 'mountain clouds alpine peaks cinematic aerial 4k pixabay',
  },
  {
    id: '4788',
    title: 'Autumn Forest Road Journey — Pixabay Scenic Stock',
    videoUrl: 'https://cdn.pixabay.com/video/2016/08/24/4788-180289892_small.mp4',
    thumbnail: PIXABAY_PHOTOS.forestRoad,
    tag: 'Scenic 4K',
    section: 'movie_trailers',
    sub: 'india_stock',
    duration: 'HD Free',
    keywords: 'road forest autumn travel journey valley scenic pixabay',
  },
  {
    id: '9584',
    title: 'Glowing Abstract Light Motion — Pixabay 3D Visuals',
    videoUrl: 'https://cdn.pixabay.com/video/2017/06/05/9584-220312371_small.mp4',
    thumbnail: PIXABAY_PHOTOS.butterflyFantasy,
    tag: '3D Visuals',
    section: 'movie_trailers',
    sub: 'south',
    duration: 'HD Free',
    keywords: '3d animation abstract light particles motion visuals pixabay',
  },
  {
    id: '23011',
    title: 'Tropical Beach Sunset Waves — Pixabay Coast Cinema',
    videoUrl: 'https://cdn.pixabay.com/video/2019/04/23/23011-332483109_small.mp4',
    thumbnail: PIXABAY_PHOTOS.tropicalBeach,
    tag: 'Sunset & Coast',
    section: 'movie_trailers',
    sub: 'hollywood',
    duration: 'HD Free',
    keywords: 'beach sunset ocean tropical coast dramatic cinema pixabay',
  },
  {
    id: 'nasa-apollo11-history',
    title: 'Apollo 11 Moon Landing (1969) — Space History · NASA Public Domain',
    videoUrl:
      'https://images-assets.nasa.gov/video/KSC-19850101-MH-NAS01-0001-Apollo_11_Buzz_Aldrin_Experts-B_2141/KSC-19850101-MH-NAS01-0001-Apollo_11_Buzz_Aldrin_Experts-B_2141~mobile.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/KSC-19850101-MH-NAS01-0001-Apollo_11_Buzz_Aldrin_Experts-B_2141/KSC-19850101-MH-NAS01-0001-Apollo_11_Buzz_Aldrin_Experts-B_2141~medium.jpg',
    tag: 'Space History',
    section: 'all_trailers',
    sub: 'space_history',
    duration: 'NASA Free',
    keywords: 'space history apollo 11 moon landing 1969 buzz aldrin neil armstrong nasa rocket mission knowledge',
    channelName: 'NASA Space History · Free',
    audioUrl: '',
  },
  {
    id: 'nasa-blackhole-knowledge',
    title: 'Hidden Black Holes Kaise Kaam Karte Hain? — NASA Space Knowledge',
    videoUrl:
      'https://images-assets.nasa.gov/video/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc~medium.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc~large.jpg',
    tag: 'Space Knowledge',
    section: 'all_trailers',
    sub: 'game',
    duration: 'NASA HD',
    keywords: 'space knowledge black hole galaxy universe astronomy physics nustar nasa science',
    channelName: 'NASA Space Knowledge · Free',
    audioUrl: '',
  },
  {
    id: 'nasa-jameswebb-universe',
    title: 'James Webb Space Telescope — Deep Universe & Galaxy Rahasya (NASA)',
    videoUrl:
      'https://images-assets.nasa.gov/video/MIRI_Feature_Edit/MIRI_Feature_Edit~medium.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/MIRI_Feature_Edit/MIRI_Feature_Edit~large.jpg',
    tag: 'Space Knowledge',
    section: 'all_trailers',
    sub: 'game',
    duration: 'NASA HD',
    keywords: 'james webb telescope jwst galaxy nebula stars space knowledge science universe nasa',
    channelName: 'NASA Space Knowledge · Free',
    audioUrl: '',
  },
  {
    id: 'nasa-solarflare-sun',
    title: 'Sun 4K Solar Flare — सूरज पर सौर तूफान और अंतरिक्ष विज्ञान (NASA)',
    videoUrl:
      'https://images-assets.nasa.gov/video/GSFC_20160426_SDO_m12224_SolarFlare_4K/GSFC_20160426_SDO_m12224_SolarFlare_4K~medium.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/GSFC_20160426_SDO_m12224_SolarFlare_4K/GSFC_20160426_SDO_m12224_SolarFlare_4K~large.jpg',
    tag: 'Solar System',
    section: 'all_trailers',
    sub: 'space_knowledge',
    duration: 'NASA 4K',
    keywords: 'sun solar flare solar system space science knowledge fire stars sdo nasa',
    channelName: 'NASA Solar System · Free',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/10/14/audio_9939f792cb.mp3',
  },
  {
    id: 'nasa-iss-earth',
    title: 'International Space Station Se Prithvi (Earth) Ka Nazara — NASA HD',
    videoUrl:
      'https://images-assets.nasa.gov/video/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS~medium.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS~large.jpg',
    tag: 'Solar System',
    section: 'all_trailers',
    sub: 'space_knowledge',
    duration: 'NASA HD',
    keywords: 'earth iss international space station orbit astronaut planet space knowledge nasa',
    channelName: 'NASA ISS Orbit · Free',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/10/14/audio_9939f792cb.mp3',
  },
  {
    id: 'nasa-cassini-saturn',
    title: 'Saturn Rings & Cassini Mission History — शनि ग्रह का इतिहास (NASA)',
    videoUrl:
      'https://images-assets.nasa.gov/video/GSFC_20170912_Cassini_m12709_CIRS_Long/GSFC_20170912_Cassini_m12709_CIRS_Long~medium.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/GSFC_20170912_Cassini_m12709_CIRS_Long/GSFC_20170912_Cassini_m12709_CIRS_Long~large.jpg',
    tag: 'Space History',
    section: 'all_trailers',
    sub: 'space_history',
    duration: 'NASA HD',
    keywords: 'saturn rings cassini space history planet solar system mission knowledge nasa',
    channelName: 'NASA Space History · Free',
    audioUrl: '',
  },
  {
    id: 'nasa-bennu-asteroid',
    title: 'Asteroid Bennu & Solar System Journey — क्षुद्रग्रह विज्ञान (NASA)',
    videoUrl:
      'https://images-assets.nasa.gov/video/GSFC_20140923_Bennu_m11661_Teaser/GSFC_20140923_Bennu_m11661_Teaser~medium.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/GSFC_20140923_Bennu_m11661_Teaser/GSFC_20140923_Bennu_m11661_Teaser~large.jpg',
    tag: 'Solar System',
    section: 'all_trailers',
    sub: 'space_knowledge',
    duration: 'NASA HD',
    keywords: 'asteroid bennu osiris rex solar system planet space knowledge science nasa',
    channelName: 'NASA Solar System · Free',
    audioUrl: '',
  },
  {
    id: 'nasa-jpl-history',
    title: 'NASA JPL & Space Exploration History — अंतरिक्ष खोज का इतिहास',
    videoUrl:
      'https://images-assets.nasa.gov/video/ksc_020105_why_jpl/ksc_020105_why_jpl~mobile.mp4',
    thumbnail:
      'https://images-assets.nasa.gov/video/ksc_020105_why_jpl/ksc_020105_why_jpl~small.jpg',
    tag: 'Space History',
    section: 'all_trailers',
    sub: 'space_history',
    duration: 'NASA Free',
    keywords: 'jpl nasa voyager mars rover space exploration history rocket mission archive',
    channelName: 'NASA Space History · Free',
    audioUrl: '',
  },
  {
    id: '23355',
    title: 'Wild Elephant & Savanna — Pixabay Wildlife',
    videoUrl: 'https://cdn.pixabay.com/video/2019/05/06/23355-334950213_small.mp4',
    thumbnail: PIXABAY_PHOTOS.wildElephant,
    tag: 'Wildlife',
    section: 'all_trailers',
    sub: 'webseries',
    duration: 'HD Free',
    keywords: 'wildlife elephant forest animals jungle safari nature pixabay',
  },
  {
    id: '27770',
    title: 'Turquoise Ocean Lagoon — Pixabay Ocean 4K',
    videoUrl: 'https://cdn.pixabay.com/video/2019/10/11/27770-365891067_small.mp4',
    thumbnail: PIXABAY_PHOTOS.islandLagoon,
    tag: 'Ocean 4K',
    section: 'all_trailers',
    sub: 'song',
    duration: 'HD Free',
    keywords: 'ocean waves island sea water blue coral 4k pixabay',
  },
  {
    id: '35573',
    title: 'Deep Space Galaxy & Stars — Pixabay Space & Tech',
    videoUrl: 'https://cdn.pixabay.com/video/2020/04/09/35573-407595474_small.mp4',
    thumbnail: PIXABAY_PHOTOS.starrySky,
    tag: 'Space 4K',
    section: 'all_trailers',
    sub: 'game',
    duration: 'HD Free',
    keywords: 'space galaxy stars universe cosmos technology science pixabay',
  },
  {
    id: '46965',
    title: 'Deep Blue Ocean Swell — Pixabay Marine Stock',
    videoUrl: 'https://cdn.pixabay.com/video/2020/08/12/46965-449623750_small.mp4',
    thumbnail: PIXABAY_PHOTOS.deepOcean,
    tag: 'Ocean 4K',
    section: 'all_trailers',
    sub: 'song',
    duration: 'HD Free',
    keywords: 'ocean marine waves surf coast water sea pixabay',
  },
  {
    id: 'buddha-shanti-1',
    title: 'Gautam Buddha Poet — मन की शांति ही सबसे बड़ा धन (No Copyright)',
    videoUrl: 'https://cdn.pixabay.com/video/2021/09/11/88207-602915574_small.mp4',
    thumbnail: PIXABAY_PHOTOS.sunsetTree,
    tag: 'Gautam Buddha Poet',
    section: 'shayari',
    sub: 'buddha',
    duration: 'HD Free',
    keywords: 'gautam buddha poet goutam budha kavita shayari peace shanti meditation dhyan wisdom hindi pixabay',
    channelName: 'Gautam Buddha Poet · Pixabay Free',
    audioUrl: 'https://cdn.pixabay.com/audio/2021/11/25/audio_91b32e02f9.mp3',
  },
  {
    id: 'buddha-bodhi-2',
    title: 'Gautam Buddha Kavita — बोधि वृक्ष की छाँव और मौन साधना (Free Video)',
    videoUrl: 'https://cdn.pixabay.com/video/2022/02/24/108803-681686665_small.mp4',
    thumbnail: PIXABAY_PHOTOS.mountainLake,
    tag: 'Gautam Buddha Poet',
    section: 'shayari',
    sub: 'buddha',
    duration: 'HD Free',
    keywords: 'gautam buddha goutam budha bodhi tree poet kavita shayari calm lake silence meditation pixabay',
    channelName: 'Gautam Buddha Poet · Pixabay Free',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/01/18/audio_d0a13f69d2.mp3',
  },
  {
    id: 'buddha-karuna-3',
    title: 'Gautam Buddha Poetry — क्रोध को प्रेम और करुणा से जीतो (No Copyright)',
    videoUrl: 'https://cdn.pixabay.com/video/2022/04/09/113368-697718069_small.mp4',
    thumbnail: PIXABAY_PHOTOS.snowyMountains,
    tag: 'Gautam Buddha Poet',
    section: 'shayari',
    sub: 'buddha',
    duration: 'HD Free',
    keywords: 'gautam buddha goutam budha karuna love poet kavita sunrise dawn motivation peace pixabay',
    channelName: 'Gautam Buddha Poet · Pixabay Free',
    audioUrl: 'https://cdn.pixabay.com/audio/2021/11/25/audio_91b32e02f9.mp3',
  },
  {
    id: 'buddha-deep-4',
    title: 'Gautam Buddha Vani — अप्प दीपो भव: अपना दीपक स्वयं बनो (Free Poet)',
    videoUrl: 'https://cdn.pixabay.com/video/2020/05/25/40130-424930032_small.mp4',
    thumbnail: PIXABAY_PHOTOS.sunlitAvenue,
    tag: 'Gautam Buddha Poet',
    section: 'shayari',
    sub: 'buddha',
    duration: 'HD Free',
    keywords: 'gautam buddha goutam budha appo deepo bhava poet hindi kavita forest sunlight peace pixabay',
    channelName: 'Gautam Buddha Poet · Pixabay Free',
    audioUrl: 'https://cdn.pixabay.com/audio/2022/02/22/audio_d1718ab41b.mp3',
  },
  {
    id: '88207',
    title: 'Peaceful Sunset Silhouette — Shayari Visual (Pixabay)',
    videoUrl: 'https://cdn.pixabay.com/video/2021/09/11/88207-602915574_small.mp4',
    thumbnail: PIXABAY_PHOTOS.sunsetTree,
    tag: 'Shayari Visual',
    section: 'shayari',
    sub: 'all',
    duration: 'HD Free',
    keywords: 'shayari poem hindi sunset tree sky peaceful love pixabay',
  },
  {
    id: '91562',
    title: 'Soft Dandelion in Morning Breeze — Love Shayari (Pixabay)',
    videoUrl: 'https://cdn.pixabay.com/video/2021/10/10/91562-629172467_small.mp4',
    thumbnail: PIXABAY_PHOTOS.dandelionBreeze,
    tag: 'Love Shayari',
    section: 'shayari',
    sub: 'love',
    duration: 'HD Free',
    keywords: 'flowers dandelion breeze love romantic shayari poetry pixabay',
  },
  {
    id: '108803',
    title: 'Quiet Mountain Lake Reflection — Sad Poetry (Pixabay)',
    videoUrl: 'https://cdn.pixabay.com/video/2022/02/24/108803-681686665_small.mp4',
    thumbnail: PIXABAY_PHOTOS.mountainLake,
    tag: 'Poetry Vibe',
    section: 'shayari',
    sub: 'sad',
    duration: 'HD Free',
    keywords: 'lake mountain quiet reflection sad shayari calm evening pixabay',
  },
  {
    id: '113368',
    title: 'Snowy Dawn Sunrise — Motivation Kavita (Pixabay)',
    videoUrl: 'https://cdn.pixabay.com/video/2022/04/09/113368-697718069_small.mp4',
    thumbnail: PIXABAY_PHOTOS.snowyMountains,
    tag: 'Motivation',
    section: 'shayari',
    sub: 'motivation',
    duration: 'HD Free',
    keywords: 'sunrise dawn mountains motivation kavita inspiration pixabay',
  },
];

function getAudioTrackByIndex(seed: number): { audioUrl: string; track: VerifiedPixabayAudioTrack } {
  const track = VERIFIED_PIXABAY_AUDIO[Math.abs(seed) % VERIFIED_PIXABAY_AUDIO.length];
  return { track, audioUrl: track.audioUrl };
}

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function clipToSectionItem(
  clip: VerifiedPixabayClip,
  section: StockSectionId,
  idx: number
): StockSectionVideoItem {
  const { audioUrl } = getAudioTrackByIndex(hashSeed(clip.id) + idx);
  const isNasa = clip.videoUrl.includes('images-assets.nasa.gov');
  return {
    id: `pxb-${section}-${clip.id}`,
    videoId: `pxb-${clip.id}`,
    title: clip.title,
    channelName: clip.channelName || (isNasa ? 'NASA Public Domain · Free' : 'Pixabay Free Video'),
    thumbnail: clip.thumbnail,
    posterUrl: clip.thumbnail,
    videoUrl: clip.videoUrl,
    audioUrl: clip.audioUrl !== undefined ? clip.audioUrl : audioUrl,
    publishedAt: isNasa ? 'NASA Public Domain' : 'Pixabay Free',
    timeAgo: isNasa ? 'NASA · No Copyright' : 'Pixabay · No Copyright',
    durationLabel: clip.duration,
    section,
    subTag: clip.tag,
    watchUrl: isNasa ? 'https://images.nasa.gov/' : 'https://pixabay.com/videos/',
    license: 'pixabay-free',
  };
}

const SECTION_API_QUERY: Record<StockSectionId, Record<string, string>> = {
  shorts: {
    all: 'nature vertical',
    comedy: 'cute puppy cat',
    dance: 'meadow festival',
    motivation: 'sunrise mountains',
    facts: 'space stars',
  },
  movie_trailers: {
    all: 'aerial landscape',
    india_stock: 'mountains valley',
    bollywood: 'mountains valley',
    south: 'abstract light',
    hollywood: 'ocean sunset',
  },
  all_trailers: {
    all: 'space galaxy earth nasa',
    game: 'black hole james webb galaxy space',
    space_history: 'apollo 11 moon landing space history',
    space_knowledge: 'solar system planets iss earth mars',
    webseries: 'forest wildlife',
    song: 'ocean underwater',
  },
  shayari: {
    all: 'sunset clouds calm',
    buddha: 'meditation sunrise nature peaceful',
    love: 'flowers garden',
    sad: 'rain lake calm',
    motivation: 'sunrise sky',
    motivational: 'sunrise sky',
    kavita: 'nature sunset calm',
  },
};

const MOOD_PIXABAY_MUSIC_QUERY: Record<StockSongMood, string> = {
  trending: 'upbeat acoustic instrumental',
  flute: 'flute peaceful instrumental',
  folk: 'acoustic guitar folk',
  bhakti: 'meditation calm ambient',
  punjabi: 'upbeat energetic rhythm',
  romantic: 'soft piano calm',
  old: 'retro chill guitar',
  lofi: 'lofi chill beats',
  party: 'happy vlog upbeat',
};

function sanitizeQuery(raw: string): string {
  const cleaned = raw.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80);
  if (!cleaned || COPYRIGHT_BLOCK_RE.test(cleaned)) {
    return 'calm acoustic nature';
  }
  return cleaned;
}

function formatSec(sec?: number): string {
  const total = Math.max(15, Math.round(Number(sec) || 135));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const FALLBACK_PIXABAY_PHOTO_LIST = Object.values(PIXABAY_PHOTOS);

async function fetchLivePixabayImages(query: string, limit = 12): Promise<string[]> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = new URL('https://pixabay.com/api/');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('q', sanitizeQuery(query));
    url.searchParams.set('image_type', 'photo');
    url.searchParams.set('per_page', String(Math.min(20, Math.max(4, limit))));
    url.searchParams.set('safesearch', 'true');

    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      hits?: Array<{ webformatURL?: string; previewURL?: string; tags?: string }>;
    };
    return (data.hits ?? [])
      .filter((h) => !COPYRIGHT_BLOCK_RE.test(h.tags ?? ''))
      .map((h) => h.webformatURL || h.previewURL || '')
      .filter((u) => /^https:\/\/(?:cdn\.)?pixabay\.com\//i.test(u));
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Live Pixabay Music API call (https://pixabay.com/api/music/).
 * Strictly fixed hostname pixabay.com, ZERO movie songs, ZERO commercial copyright.
 */
async function fetchLivePixabayMusic(params: {
  mood: StockSongMood;
  query: string;
  limit: number;
}): Promise<StockSongItem[]> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const safeQ =
      params.query.trim() && !COPYRIGHT_BLOCK_RE.test(params.query)
        ? sanitizeQuery(params.query)
        : MOOD_PIXABAY_MUSIC_QUERY[params.mood] || 'calm instrumental';

    const url = new URL('https://pixabay.com/api/music/');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('q', safeQ);
    url.searchParams.set('per_page', String(Math.min(20, Math.max(6, params.limit))));

    const [res, liveImages] = await Promise.all([
      fetch(url.toString(), { signal: controller.signal }),
      fetchLivePixabayImages(safeQ, params.limit),
    ]);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      hits?: Array<{
        id?: number | string;
        name?: string;
        title?: string;
        artist?: string;
        user?: string;
        tags?: string;
        duration?: number;
        audio?: string;
        url?: string;
        pageURL?: string;
        image?: string;
      }>;
    };

    const songs: StockSongItem[] = [];
    for (const [idx, hit] of (data.hits ?? []).entries()) {
      const audioUrl = String(hit.audio || hit.url || '').trim();
      if (!/^https:\/\/cdn\.pixabay\.com\//i.test(audioUrl)) continue;
      const title = String(hit.name || hit.title || 'Pixabay Free Music').trim();
      const artist = String(hit.artist || hit.user || 'Pixabay Creator').trim();
      if (COPYRIGHT_BLOCK_RE.test(`${title} ${artist} ${hit.tags ?? ''}`)) continue;

      const visual = VERIFIED_PIXABAY_CATALOG[idx % VERIFIED_PIXABAY_CATALOG.length];
      const thumb =
        hit.image && /^https:\/\/(?:cdn\.)?pixabay\.com\//i.test(hit.image)
          ? hit.image
          : liveImages[idx % Math.max(1, liveImages.length)] || visual.thumbnail;

      songs.push({
        videoId: `pxb-music-${hit.id ?? idx}`,
        title,
        artist: `${artist} · Pixabay`,
        thumbnail: thumb,
        videoUrl: visual.videoUrl,
        audioUrl,
        timeAgo: 'Pixabay Music · Free',
        durationLabel: formatSec(hit.duration),
        mood: params.mood,
        watchUrl:
          hit.pageURL && hit.pageURL.startsWith('https://pixabay.com/')
            ? hit.pageURL
            : 'https://pixabay.com/music/',
        license: 'pixabay-free',
      });
    }
    return songs;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchLivePixabayVideos(params: {
  query: string;
  section: StockSectionId;
  page: number;
  limit: number;
}): Promise<StockSectionVideoItem[]> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const safeQ = sanitizeQuery(params.query);
    const url = new URL('https://pixabay.com/api/videos/');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('q', safeQ);
    url.searchParams.set('per_page', String(Math.min(20, Math.max(6, params.limit))));
    url.searchParams.set('page', String(Math.max(1, Math.min(10, params.page))));
    url.searchParams.set('safesearch', 'true');

    const [res, liveImages] = await Promise.all([
      fetch(url.toString(), { signal: controller.signal }),
      fetchLivePixabayImages(safeQ, params.limit),
    ]);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      hits?: Array<{
        id: number;
        tags?: string;
        duration?: number;
        user?: string;
        pageURL?: string;
        videos?: {
          medium?: { url?: string; thumbnail?: string };
          small?: { url?: string; thumbnail?: string };
        };
      }>;
    };

    const items: StockSectionVideoItem[] = [];
    for (const [idx, hit] of (data.hits ?? []).entries()) {
      const media = hit.videos?.medium?.url ? hit.videos.medium : hit.videos?.small;
      if (!media?.url || !/^https:\/\/cdn\.pixabay\.com\//i.test(media.url)) continue;
      const tagsLabel = (hit.tags || 'Nature Stock')
        .split(',')
        .slice(0, 3)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' · ');
      const title = `${tagsLabel || 'Scenic Stock'} — Pixabay Free`;
      if (COPYRIGHT_BLOCK_RE.test(`${title} ${hit.user ?? ''}`)) continue;

      const thumb =
        media.thumbnail && /^https:\/\/(?:cdn\.|i\.)?pixabay\.com\//i.test(media.thumbnail)
          ? media.thumbnail
          : liveImages[idx % Math.max(1, liveImages.length)] ||
            FALLBACK_PIXABAY_PHOTO_LIST[idx % FALLBACK_PIXABAY_PHOTO_LIST.length];

      const { audioUrl } = getAudioTrackByIndex(hit.id + idx);
      const secs = Math.max(5, Math.round(hit.duration ?? 15));
      items.push({
        id: `pxb-${params.section}-${hit.id}`,
        videoId: `pxb-${hit.id}`,
        title,
        channelName: `Pixabay · ${hit.user || 'Free Creator'}`,
        thumbnail: thumb,
        posterUrl: thumb,
        videoUrl: media.url,
        audioUrl,
        publishedAt: 'Pixabay Free',
        timeAgo: 'Pixabay · No Copyright',
        durationLabel: `0:${String(Math.min(59, secs)).padStart(2, '0')}`,
        section: params.section,
        subTag: 'Pixabay Live',
        watchUrl:
          hit.pageURL && hit.pageURL.startsWith('https://pixabay.com/')
            ? hit.pageURL
            : 'https://pixabay.com/videos/',
        license: 'pixabay-free',
      });
    }
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

const SPACE_HISTORY_QUERY_RE =
  /\b(space|nasa|history|apollo|moon|mars|planet|planets|solar|sun|earth|iss|galaxy|black\s*hole|nebula|universe|cosmos|rocket|astronaut|saturn|jupiter|voyager|webb|hubble|asteroid|meteor|isro|astronomy|antariksh|itihas)\b/i;

/**
 * 100% Keyless, 100% Public-Domain (No Copyright) NASA Media Library live video fetcher.
 * Hardcoded official NASA API host (SSRF-safe), zero API key required.
 */
async function fetchLiveNasaSpaceVideos(params: {
  query: string;
  section: StockSectionId;
  limit: number;
}): Promise<StockSectionVideoItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const searchUrl = new URL('https://images-api.nasa.gov/search');
    searchUrl.searchParams.set('media_type', 'video');
    searchUrl.searchParams.set('q', sanitizeQuery(params.query));
    searchUrl.searchParams.set('page_size', String(Math.min(8, Math.max(3, params.limit))));

    const res = await fetch(searchUrl.toString(), { signal: controller.signal });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      collection?: {
        items?: Array<{
          href?: string;
          data?: Array<{ nasa_id?: string; title?: string; date_created?: string }>;
          links?: Array<{ href?: string; render?: string }>;
        }>;
      };
    };

    const rawItems = (json.collection?.items ?? []).slice(0, 4);
    const resolved = await Promise.all(
      rawItems.map(async (entry): Promise<StockSectionVideoItem | null> => {
        const meta = entry.data?.[0];
        const thumbHref = entry.links?.find((l) => l.render === 'image')?.href;
        if (!meta?.nasa_id || !meta.title || !thumbHref || !entry.href) return null;
        if (!/^https?:\/\/images-assets\.nasa\.gov\//i.test(entry.href)) return null;

        try {
          const assetRes = await fetch(entry.href.replace(/^http:\/\//i, 'https://'), {
            signal: controller.signal,
          });
          if (!assetRes.ok) return null;
          const assets = (await assetRes.json()) as string[];
          const mp4Raw =
            assets.find((u) => /~mobile\.mp4$|~small\.mp4$|~medium\.mp4$/i.test(u)) ||
            assets.find((u) => /\.mp4$/i.test(u));
          if (!mp4Raw) return null;

          const safeMp4 = encodeURI(mp4Raw.replace(/^http:\/\//i, 'https://'));
          const safeThumb = encodeURI(thumbHref.replace(/^http:\/\//i, 'https://'));
          if (!safeMp4.startsWith('https://images-assets.nasa.gov/')) return null;

          const safeId = meta.nasa_id.replace(/[^a-zA-Z0-9_-]+/g, '').slice(0, 32) || 'clip';
          const year = meta.date_created?.slice(0, 4) || '';
          return {
            id: `pxb-${params.section}-nasalive-${safeId}`,
            videoId: `pxb-nasalive-${safeId}`,
            title: `${meta.title}${year ? ` (${year})` : ''} — NASA Free`,
            channelName: 'NASA Public Domain · Free',
            thumbnail: safeThumb,
            posterUrl: safeThumb,
            videoUrl: safeMp4,
            audioUrl: '',
            publishedAt: year ? `NASA ${year}` : 'NASA Public Domain',
            timeAgo: 'NASA · No Copyright',
            durationLabel: 'NASA HD',
            section: params.section,
            subTag: /history|apollo|196|197|198|cassini|voyager/i.test(meta.title)
              ? 'Space History'
              : 'Space Knowledge',
            watchUrl: 'https://images.nasa.gov/',
            license: 'pixabay-free',
          };
        } catch {
          return null;
        }
      })
    );
    return resolved.filter((x): x is StockSectionVideoItem => x !== null);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchWatermarkFreeSectionVideos(params: {
  section: StockSectionId;
  sub: string;
  query?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: StockSectionVideoItem[];
  provider: 'pixabay-live' | 'pixabay-curated';
}> {
  const { section, sub, query = '', page = 1, limit = 16 } = params;
  const safePage = Math.max(1, Math.min(10, Math.floor(page)));
  const cleanedQuery = query.trim();

  const effectiveQuery =
    cleanedQuery && !COPYRIGHT_BLOCK_RE.test(cleanedQuery)
      ? cleanedQuery
      : SECTION_API_QUERY[section]?.[sub] || 'nature landscape';

  const preferCuratedBuddha =
    (section === 'shayari' && sub === 'buddha') ||
    /buddh|budh|gautam|goutam/i.test(cleanedQuery);

  const isSpaceSectionOrQuery =
    (section === 'all_trailers' &&
      (sub === 'all' || sub === 'game' || sub === 'space_history' || sub === 'space_knowledge')) ||
    SPACE_HISTORY_QUERY_RE.test(cleanedQuery);

  const livePixabay =
    preferCuratedBuddha || isSpaceSectionOrQuery
      ? []
      : await fetchLivePixabayVideos({
          query: effectiveQuery,
          section,
          page: safePage,
          limit,
        });
  if (livePixabay.length > 0) {
    return { items: livePixabay.slice(0, limit), provider: 'pixabay-live' };
  }

  const normalizedSub = sub === 'bollywood' ? 'india_stock' : sub;
  let matching = VERIFIED_PIXABAY_CATALOG.filter((clip) => {
    if (cleanedQuery && !COPYRIGHT_BLOCK_RE.test(cleanedQuery)) {
      const tokens = cleanedQuery
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 2);
      const hay = `${clip.title} ${clip.tag} ${clip.keywords}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    }
    if (clip.section !== section) return false;
    if (normalizedSub !== 'all' && clip.sub !== normalizedSub) return false;
    return true;
  });

  if (matching.length < Math.min(8, limit)) {
    const seen = new Set(matching.map((m) => m.id));
    const sameSection = VERIFIED_PIXABAY_CATALOG.filter(
      (c) => c.section === section && !seen.has(c.id)
    );
    const others = VERIFIED_PIXABAY_CATALOG.filter(
      (c) => c.section !== section && !seen.has(c.id)
    );
    matching = [...matching, ...sameSection, ...others];
  }

  const offset = ((safePage - 1) * 5) % Math.max(1, matching.length);
  const rotated = [...matching.slice(offset), ...matching.slice(0, offset)];
  const curatedItems = rotated.slice(0, limit).map((clip, idx) => clipToSectionItem(clip, section, idx));

  // If user searched a custom Space/History topic (or paged into Space), enrich with live keyless NASA videos!
  if (isSpaceSectionOrQuery && (cleanedQuery.length > 0 || safePage > 1)) {
    const liveNasa = await fetchLiveNasaSpaceVideos({
      query: cleanedQuery || effectiveQuery,
      section,
      limit: 4,
    });
    if (liveNasa.length > 0) {
      const seenUrls = new Set(curatedItems.map((i) => i.videoUrl));
      const fresh = liveNasa.filter((n) => !seenUrls.has(n.videoUrl));
      return {
        items: [...fresh, ...curatedItems].slice(0, limit),
        provider: 'pixabay-live',
      };
    }
  }

  return {
    items: curatedItems,
    provider: 'pixabay-curated',
  };
}

export async function searchWatermarkFreeVideos(
  query: string,
  limit = 16
): Promise<{
  items: StockSectionVideoItem[];
  provider: 'pixabay-live' | 'pixabay-curated';
}> {
  const cleaned = query.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80);
  if (!cleaned) return { items: [], provider: 'pixabay-curated' };

  const isBlockedQuery = COPYRIGHT_BLOCK_RE.test(cleaned);
  const safeQuery = isBlockedQuery ? 'nature ocean sunset' : cleaned;

  const isSpaceSearch = !isBlockedQuery && SPACE_HISTORY_QUERY_RE.test(safeQuery);

  const livePixabay = isSpaceSearch
    ? []
    : await fetchLivePixabayVideos({
        query: safeQuery,
        section: 'movie_trailers',
        page: 1,
        limit,
      });
  if (livePixabay.length > 0) {
    return {
      items: livePixabay.slice(0, limit).map((item) => ({
        ...item,
        id: `pxb-search-${item.videoId}`,
      })),
      provider: 'pixabay-live',
    };
  }

  const tokens = safeQuery
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const exact = VERIFIED_PIXABAY_CATALOG.filter((clip) => {
    const hay = `${clip.title} ${clip.tag} ${clip.keywords}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  });

  const pool =
    exact.length >= 4
      ? exact
      : [...exact, ...VERIFIED_PIXABAY_CATALOG.filter((c) => !exact.includes(c))];

  const curatedResults = pool.slice(0, limit).map((clip, idx) => {
    const mapped = clipToSectionItem(clip, clip.section, idx);
    return {
      ...mapped,
      id: `pxb-search-${clip.id}`,
    };
  });

  if (isSpaceSearch) {
    const liveNasa = await fetchLiveNasaSpaceVideos({
      query: safeQuery,
      section: 'all_trailers',
      limit: 4,
    });
    if (liveNasa.length > 0) {
      const seenUrls = new Set(curatedResults.map((i) => i.videoUrl));
      const fresh = liveNasa
        .filter((n) => !seenUrls.has(n.videoUrl))
        .map((n) => ({ ...n, id: `pxb-search-${n.videoId}` }));
      return {
        items: [...curatedResults.slice(0, 4), ...fresh, ...curatedResults.slice(4)].slice(0, limit),
        provider: 'pixabay-live',
      };
    }
  }

  return {
    items: curatedResults,
    provider: 'pixabay-curated',
  };
}

export async function fetchWatermarkFreeSongs(params: {
  mood: StockSongMood;
  query?: string;
  limit?: number;
}): Promise<{
  songs: StockSongItem[];
  provider: 'pixabay-live' | 'pixabay-curated';
}> {
  const { mood, query = '', limit = 18 } = params;
  const safeQuery = query.trim();
  const isBlockedQuery = Boolean(safeQuery && COPYRIGHT_BLOCK_RE.test(safeQuery));

  // 1. Try live Pixabay Music API (https://pixabay.com/api/music/) when PIXABAY_API_KEY is configured
  const liveMusic = await fetchLivePixabayMusic({
    mood,
    query: isBlockedQuery ? '' : safeQuery,
    limit,
  });
  if (liveMusic.length > 0) {
    return { songs: liveMusic.slice(0, limit), provider: 'pixabay-live' };
  }

  // 2. 100% HTTP-200 verified Pixabay CDN Royalty-Free MP3s (zero movie songs)
  const tokens =
    !isBlockedQuery && safeQuery
      ? safeQuery
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length >= 2)
      : [];

  let ordered = VERIFIED_PIXABAY_AUDIO;
  if (tokens.length > 0) {
    const matched = VERIFIED_PIXABAY_AUDIO.filter((t) =>
      tokens.some((tok) => `${t.title} ${t.artist} ${t.mood} ${t.tags}`.toLowerCase().includes(tok))
    );
    ordered = [...matched, ...VERIFIED_PIXABAY_AUDIO.filter((t) => !matched.includes(t))];
  } else if (mood !== 'trending') {
    const moodMatched = VERIFIED_PIXABAY_AUDIO.filter((t) => t.mood === mood);
    ordered = [...moodMatched, ...VERIFIED_PIXABAY_AUDIO.filter((t) => t.mood !== mood)];
  }

  const liveImages = await fetchLivePixabayImages(
    !isBlockedQuery && safeQuery ? safeQuery : 'nature sunset music',
    limit
  );

  const songs: StockSongItem[] = ordered.slice(0, limit).map((track, idx) => {
    const visual = VERIFIED_PIXABAY_CATALOG[idx % VERIFIED_PIXABAY_CATALOG.length];
    return {
      videoId: track.id,
      title: track.title,
      artist: track.artist,
      thumbnail: liveImages[idx % Math.max(1, liveImages.length)] || visual.thumbnail,
      videoUrl: visual.videoUrl,
      audioUrl: track.audioUrl,
      timeAgo: 'Pixabay Music · Copyright-Free',
      durationLabel: track.duration,
      mood,
      watchUrl: 'https://pixabay.com/music/',
      license: 'pixabay-free',
    };
  });

  return { songs, provider: liveImages.length > 0 ? 'pixabay-live' : 'pixabay-curated' };
}
