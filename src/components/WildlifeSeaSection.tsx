import { Play, Trees, Waves, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { VideoItem } from '../types';
import { VideoPlayerSurface } from './VideoPlayerSurface';

export interface DirectNatureVideo {
  id: string;
  section: 'wildlife' | 'sea';
  title: string;
  src: string;
  img: string;
  subtitle: string;
  views: number;
  likes: number;
}

export const WILDLIFE_DARSHAN_VIDEOS: DirectNatureVideo[] = [
  {
    id: 'wildlife-sher',
    section: 'wildlife',
    title: 'Sher - Jungle Ka Raja',
    src: 'https://videos.pexels.com/video-files/2935032/2935032-hd_1920_1080_25fps.mp4',
    img: 'https://images.pexels.com/photos/247502/pexels-photo-247502.jpeg',
    subtitle: 'Wildlife Darshan · HD MP4',
    views: 342000,
    likes: 28400,
  },
  {
    id: 'wildlife-hathi',
    section: 'wildlife',
    title: 'Hathi - Jungle Safari',
    src: 'https://videos.pexels.com/video-files/3195394/3195394-hd_1920_1080_25fps.mp4',
    img: 'https://images.pexels.com/photos/66898/elephant-cub-tsavo-kenya-66898.jpeg',
    subtitle: 'Wildlife Darshan · HD MP4',
    views: 289000,
    likes: 24100,
  },
  {
    id: 'wildlife-hiran',
    section: 'wildlife',
    title: 'Hiran - Jungle Me',
    src: 'https://videos.pexels.com/video-files/3205624/3205624-hd_1920_1080_25fps.mp4',
    img: 'https://images.pexels.com/photos/34231/antelope-calf.jpg',
    subtitle: 'Wildlife Darshan · HD MP4',
    views: 214000,
    likes: 18600,
  },
  {
    id: 'wildlife-bandar',
    section: 'wildlife',
    title: 'Bandar - Masti',
    src: 'https://videos.pexels.com/video-files/856973/856973-hd_1920_1080_30fps.mp4',
    img: 'https://images.pexels.com/photos/1207875/pexels-photo-1207875.jpeg',
    subtitle: 'Wildlife Darshan · HD MP4',
    views: 318000,
    likes: 27900,
  },
  {
    id: 'wildlife-mor',
    section: 'wildlife',
    title: 'Mor - Dance',
    src: 'https://videos.pexels.com/video-files/5738966/5738966-hd_1920_1080_25fps.mp4',
    img: 'https://images.pexels.com/photos/434013/pexels-photo-434013.jpeg',
    subtitle: 'Wildlife Darshan · HD MP4',
    views: 396000,
    likes: 35200,
  },
  {
    id: 'wildlife-bhalu',
    section: 'wildlife',
    title: 'Bhalu - Jungle',
    src: 'https://videos.pexels.com/video-files/3196344/3196344-hd_1920_1080_25fps.mp4',
    img: 'https://images.pexels.com/photos/158109/bear-brown-bear-grizzly-bear-158109.jpeg',
    subtitle: 'Wildlife Darshan · HD MP4',
    views: 245000,
    likes: 19800,
  },
];

export const SEA_ANIMALS_DARSHAN_VIDEOS: DirectNatureVideo[] = [
  {
    id: 'sea-dolphin',
    section: 'sea',
    title: 'Dolphin - Samundar Ki Rani',
    src: 'https://videos.pexels.com/video-files/1093662/1093662-hd_1920_1080_30fps.mp4',
    img: 'https://images.pexels.com/photos/64219/dolphin-marine-mammals-water-sea-64219.jpeg',
    subtitle: 'Sea Animals Darshan · HD MP4',
    views: 412000,
    likes: 36400,
  },
  {
    id: 'sea-shark',
    section: 'sea',
    title: 'Shark - Samundar Ka Raja',
    src: 'https://videos.pexels.com/video-files/5421537/5421537-hd_1920_1080_25fps.mp4',
    img: 'https://images.pexels.com/photos/2547122/pexels-photo-2547122.jpeg',
    subtitle: 'Sea Animals Darshan · HD MP4',
    views: 378000,
    likes: 31200,
  },
  {
    id: 'sea-kachhua',
    section: 'sea',
    title: 'Kachhua - Turtle',
    src: 'https://videos.pexels.com/video-files/2870097/2870097-hd_1920_1080_25fps.mp4',
    img: 'https://images.pexels.com/photos/847448/pexels-photo-847448.jpeg',
    subtitle: 'Sea Animals Darshan · HD MP4',
    views: 264000,
    likes: 22900,
  },
  {
    id: 'sea-machli',
    section: 'sea',
    title: 'Machli - Colourful Fish',
    src: 'https://videos.pexels.com/video-files/1104848/1104848-hd_1920_1080_30fps.mp4',
    img: 'https://images.pexels.com/photos/1786433/pexels-photo-1786433.jpeg',
    subtitle: 'Sea Animals Darshan · HD MP4',
    views: 298000,
    likes: 25400,
  },
  {
    id: 'sea-octopus',
    section: 'sea',
    title: 'Octopus - 8 Haath Wala',
    src: 'https://videos.pexels.com/video-files/3571264/3571264-hd_1920_1080_30fps.mp4',
    img: 'https://images.pexels.com/photos/4015037/pexels-photo-4015037.jpeg',
    subtitle: 'Sea Animals Darshan · HD MP4',
    views: 331000,
    likes: 28700,
  },
  {
    id: 'sea-whale',
    section: 'sea',
    title: 'Whale - Sabse Bada Janwar',
    src: 'https://videos.pexels.com/video-files/2169880/2169880-hd_1920_1080_30fps.mp4',
    img: 'https://images.pexels.com/photos/64221/whale-ocean-sea-water-64221.jpeg',
    subtitle: 'Sea Animals Darshan · HD MP4',
    views: 449000,
    likes: 39100,
  },
];

function toVideoItem(item: DirectNatureVideo): VideoItem {
  const isSea = item.section === 'sea';
  return {
    id: item.id,
    format: 'full',
    title: item.title,
    handle: isSea ? '@sea_darshan' : '@wildlife_darshan',
    channelName: isSea ? 'Sea Animals Darshan' : 'Wildlife Darshan',
    subscribers: isSea ? 184000 : 212000,
    caption: `${item.title} — Direct HD Video (No YouTube)`,
    hashtags: isSea ? ['#SeaAnimals', '#OceanDarshan'] : ['#WildlifeDarshan', '#JungleSafari'],
    category: isSea ? 'Sea Animals' : 'Wildlife',
    durationSec: 25,
    durationLabel: 'HD',
    views: item.views,
    likes: item.likes,
    thumbnail: item.img,
    videoUrl: item.src,
    avatarBg: isSea ? '#003566' : '#15803D',
    avatarInitials: isSea ? 'SD' : 'WD',
    publishedAt: 'HD Direct',
    sceneTone: isSea ? 'river' : 'monsoon',
    coinReward: 15,
    moderationStatus: 'approved',
    comments: [],
  };
}

interface WildlifeSeaSectionProps {
  uiVisible: boolean;
  city: string;
  stopSignal?: number;
  onPlaybackStart?: () => void;
  onCoinEarned?: (videoId: string, amount: number) => void;
  onPinnedHeightChange?: (height: number) => void;
}

export function WildlifeSeaSection({
  uiVisible,
  city,
  stopSignal = 0,
  onPlaybackStart,
  onCoinEarned,
  onPinnedHeightChange,
}: WildlifeSeaSectionProps) {
  const [activeVideo, setActiveVideo] = useState<DirectNatureVideo | null>(null);
  const pinnedDockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (stopSignal > 0) {
      setActiveVideo(null);
    }
  }, [stopSignal]);

  useEffect(() => {
    if (!activeVideo) {
      onPinnedHeightChange?.(0);
      return;
    }
    const node = pinnedDockRef.current;
    if (!node) return;
    const update = () => {
      const h = Math.round(node.getBoundingClientRect().height);
      if (h > 0) onPinnedHeightChange?.(h);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(node);
      return () => {
        ro.disconnect();
        onPinnedHeightChange?.(0);
      };
    }
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      onPinnedHeightChange?.(0);
    };
  }, [activeVideo, onPinnedHeightChange]);

  const handleSelectVideo = (item: DirectNatureVideo) => {
    setActiveVideo(item);
    onPlaybackStart?.();
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="w-full space-y-0 m-0 p-0">
      {/* Pinned Top Direct MP4 Player — Full Edge-to-Edge Wall-to-Wall, Never Scrolls Away */}
      {activeVideo && (
        <div
          ref={pinnedDockRef}
          data-pinned-dock="true"
          className={`fixed left-0 right-0 z-30 has-[[data-landscape-stage]]:z-[9998] w-full m-0 p-0 bg-black shadow-xl transition-[top,left] duration-200 ${
            uiVisible ? 'top-[68px] lg:left-60' : 'top-0 lg:left-0'
          }`}
        >
          <div className="w-full m-0 p-0 bg-black">
            <VideoPlayerSurface
              key={activeVideo.id}
              video={toVideoItem(activeVideo)}
              uiVisible={uiVisible}
              autoPlay
              aspectClass="min-h-[272px] sm:min-h-[400px] aspect-[4/3] sm:aspect-video"
              allowDragResize={false}
              enableMidRollAd={false}
              midRollAdCity={city}
              onCoinEarned={onCoinEarned}
            />
            <div
              className={`px-3 py-2 flex items-center justify-between gap-2 text-white ${
                activeVideo.section === 'sea' ? 'bg-[#001a33]' : 'bg-[#1A0810]'
              }`}
            >
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-extrabold truncate">
                  {activeVideo.title}
                </div>
                <div className="text-[11px] text-white/75 truncate">
                  {activeVideo.subtitle}
                </div>
              </div>
              <button
                type="button"
                data-interactive="true"
                onClick={() => setActiveVideo(null)}
                aria-label="Close playing wildlife or sea video"
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-[#E11D48] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. WILDLIFE DARSHAN SECTION (Direct HD MP4 — Full Edge-to-Edge Zero Gap) */}
      <section
        aria-label="Wildlife Darshan"
        className="w-full m-0 p-0 bg-[#FFF5F7]"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#15803D] text-white flex items-center justify-center shadow-sm shrink-0">
              <Trees className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[#4C0519] leading-tight">
                Wildlife Darshan
              </h2>
              <p className="text-[11px] font-semibold text-[#881337]">
                6 HD Jungle Videos · Direct MP4 Play
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-0 w-full m-0 p-0">
          {WILDLIFE_DARSHAN_VIDEOS.map((v) => {
            const isActive = activeVideo?.id === v.id;
            return (
              <button
                key={v.id}
                type="button"
                data-interactive="true"
                onClick={() => handleSelectVideo(v)}
                className={`group rounded-none overflow-hidden bg-[#121212] text-white text-left border-0 transition-all cursor-pointer ${
                  isActive ? 'ring-2 ring-inset ring-[#E11D48]' : ''
                }`}
              >
                <div className="relative aspect-video w-full bg-black overflow-hidden">
                  <img
                    src={v.img}
                    alt={v.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 ${
                        isActive ? 'bg-[#E11D48] text-white' : 'bg-black/70 text-white'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </span>
                  </div>
                  {isActive && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#E11D48] text-white text-[10px] font-extrabold">
                      Playing
                    </span>
                  )}
                </div>
                <div className="px-2.5 py-2">
                  <p className="font-display text-xs sm:text-[13px] font-bold text-white leading-snug line-clamp-2 text-center">
                    {v.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. SEA ANIMALS DARSHAN SECTION (Direct HD MP4 — Full Edge-to-Edge Zero Gap) */}
      <section
        aria-label="Sea Animals Darshan"
        className="w-full m-0 p-0 bg-[#FFF5F7]"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#003566] text-white flex items-center justify-center shadow-sm shrink-0">
              <Waves className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[#4C0519] leading-tight">
                Sea Animals Darshan
              </h2>
              <p className="text-[11px] font-semibold text-[#881337]">
                6 HD Ocean Videos · Direct MP4 Play
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-0 w-full m-0 p-0">
          {SEA_ANIMALS_DARSHAN_VIDEOS.map((v) => {
            const isActive = activeVideo?.id === v.id;
            return (
              <button
                key={v.id}
                type="button"
                data-interactive="true"
                onClick={() => handleSelectVideo(v)}
                className={`group rounded-none overflow-hidden bg-[#001a33] text-white text-left border-0 transition-all cursor-pointer ${
                  isActive ? 'ring-2 ring-inset ring-[#38BDF8]' : ''
                }`}
              >
                <div className="relative aspect-video w-full bg-[#001122] overflow-hidden">
                  <img
                    src={v.img}
                    alt={v.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#001a33]/85 via-black/15 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 ${
                        isActive ? 'bg-[#0284C7] text-white' : 'bg-[#001a33]/75 text-white'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </span>
                  </div>
                  {isActive && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#0284C7] text-white text-[10px] font-extrabold">
                      Playing
                    </span>
                  )}
                </div>
                <div className="px-2.5 py-2">
                  <p className="font-display text-xs sm:text-[13px] font-bold text-white leading-snug line-clamp-2 text-center">
                    {v.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
