import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  MessageCircleHeart,
  Newspaper,
  Pause,
  Play,
  ShieldCheck,
  ShoppingBag,
  Tv,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import bannerDarshanSamvad from '../assets/images/banner_darshan_samvad_1797683415749.jpg';
import bannerEntertainmentHub from '../assets/images/banner_entertainment_hub_1797683421562.jpg';
import bannerJharkhandShops from '../assets/images/banner_jharkhand_shops_1797683423887.jpg';
import bannerLiveNews from '../assets/images/banner_live_news_1797683415729.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import { KidsSubSection } from './KidsZoneView';

const HERO_DARSHAN_3D_BANNER = '/assets/aistudio/IMG-20261219-WA9423_29a1a26d.jpg';
const SAFE_KIDS_3D_BANNER = '/assets/aistudio/IMG-20261219-WA3512_06d4a1cc.jpg';

export type AdvantageActionTarget =
  | { type: 'kids'; sub: KidsSubSection }
  | {
      type: 'tab';
      tab: 'samvad' | 'news' | 'shop' | 'songs' | 'wallpapers' | 'shorts';
    }
  | { type: 'category'; category: string };

interface AdvantageSlide {
  id: string;
  imageUrl: string;
  fitClass: 'object-cover object-center' | 'object-contain object-center';
  bgFallbackClass: string;
  headline: { hi: string; en: string };
  ctaLabel: { hi: string; en: string };
  action: AdvantageActionTarget;
}

const ADVANTAGE_SLIDES: AdvantageSlide[] = [
  {
    id: 'darshandhana-hero',
    imageUrl: HERO_DARSHAN_3D_BANNER,
    fitClass: 'object-cover object-center',
    bgFallbackClass: 'from-[#FF7A00] via-[#E11D48] to-[#7C3AED]',
    headline: {
      hi: 'DarshanDhana — सब कुछ एक ऐप में: किड्स, शॉर्ट्स, संवाद और वीडियो',
      en: 'DarshanDhana — All in One App: Kids, Shorts, Samvad & Create Video',
    },
    ctaLabel: { hi: 'संवाद खोलें', en: 'Explore DarshanDhana' },
    action: { type: 'tab', tab: 'samvad' },
  },
  {
    id: 'kids-cartoon-lock',
    imageUrl: SAFE_KIDS_3D_BANNER,
    fitClass: 'object-contain object-center',
    bgFallbackClass: 'from-[#FB923C] via-[#F472B6] to-[#EC4899]',
    headline: {
      hi: 'बच्चों का सुरक्षित Kids Zone (4–12 साल) — उम्र लॉक के साथ',
      en: 'Safe Kids Zone (Ages 4–12) — Protected with Strict Age Lock',
    },
    ctaLabel: { hi: 'Kids Zone खोलें', en: 'Open Kids Zone' },
    action: { type: 'kids', sub: 'cartoon' },
  },
  {
    id: 'darshan-samvad',
    imageUrl: bannerDarshanSamvad,
    fitClass: 'object-contain object-center',
    bgFallbackClass: 'from-[#FF7A00] via-[#D946EF] to-[#6D28D9]',
    headline: {
      hi: '2 · DarshanSamvad: सुरक्षित चैट, वीडियो कॉल और 60 रॉयल कार्ड्स',
      en: '2 · DarshanSamvad: Safe Chats, Video Calls & 60 Royal Cards',
    },
    ctaLabel: { hi: '2 · संवाद खोलें', en: 'Open Samvad' },
    action: { type: 'tab', tab: 'samvad' },
  },
  {
    id: 'live-news',
    imageUrl: bannerLiveNews,
    fitClass: 'object-contain object-center',
    bgFallbackClass: 'from-[#0EA5E9] via-[#6366F1] to-[#9333EA]',
    headline: {
      hi: 'हर 3 मिनट में अपडेट होने वाली Live News 24x7',
      en: 'Live News 24x7 — Updated Every 3 Minutes',
    },
    ctaLabel: { hi: 'ताज़ा न्यूज़ पढ़ें', en: 'Read Live News' },
    action: { type: 'tab', tab: 'news' },
  },
  {
    id: 'jharkhand-shops',
    imageUrl: bannerJharkhandShops,
    fitClass: 'object-contain object-center',
    bgFallbackClass: 'from-[#EC4899] via-[#D946EF] to-[#7C3AED]',
    headline: {
      hi: 'झारखंड लोकल दुकान विज्ञापन — ₹300/महीना, 100% प्राइवेट नंबर',
      en: 'Jharkhand Local Shops — ₹300/mo, 100% Private Number',
    },
    ctaLabel: { hi: 'झारखंड शॉप्स देखें', en: 'Explore Shops' },
    action: { type: 'tab', tab: 'shop' },
  },
  {
    id: 'entertainment-hub',
    imageUrl: bannerEntertainmentHub,
    fitClass: 'object-contain object-center',
    bgFallbackClass: 'from-[#FF7A00] via-[#F43F5E] to-[#7C3AED]',
    headline: {
      hi: 'फ्री गीत, शॉर्ट्स, HD वॉलपेपर और लाइव मौसम',
      en: 'Songs & Shorts — Free Music, Wallpapers & Weather',
    },
    ctaLabel: { hi: 'फ्री गीत सुनें', en: 'Play Free Songs' },
    action: { type: 'tab', tab: 'songs' },
  },
];

interface MarqueeFeatureItem {
  id: string;
  label: { hi: string; en: string };
  colorClass: string;
  icon: typeof Tv;
  action: AdvantageActionTarget;
}

const MARQUEE_FEATURES: MarqueeFeatureItem[] = [
  {
    id: 'm-samvad',
    label: {
      hi: '2 · दर्शनसंवाद (कॉन्टैक्ट सेव, वीडियो/फ़ोटो चैट व 60 कार्ड्स)',
      en: '2 · DarshanSamvad (Saved Contacts, Video Chats & 60 Cards)',
    },
    colorClass: 'bg-white/95 text-[#6D28D9] ring-1 ring-white/80',
    icon: MessageCircleHeart,
    action: { type: 'tab', tab: 'samvad' },
  },
  {
    id: 'm-cartoon',
    label: {
      hi: 'किड्स कार्टून (चिंटू, गोलू, चुटकी · 2 मिनट + हिंदी सीख)',
      en: 'Kids Cartoon (Chintu, Golu & Chutki · 2 Min + Hindi Moral)',
    },
    colorClass: 'bg-white/95 text-[#EA580C] ring-1 ring-white/80',
    icon: Tv,
    action: { type: 'kids', sub: 'cartoon' },
  },
  {
    id: 'm-lock',
    label: {
      hi: 'किड्स सेफ लॉक (1–12 साल उम्र लॉक · सुरक्षित)',
      en: 'Kids Safe Lock (Ages 1–12 Protected Zone)',
    },
    colorClass: 'bg-white/95 text-[#DB2777] ring-1 ring-white/80',
    icon: ShieldCheck,
    action: { type: 'kids', sub: 'cartoon' },
  },
  {
    id: 'm-learning',
    label: {
      hi: '50 बोलने वाले किड्स पाठ (सही / गलत आवाज़)',
      en: '50 Speaking Kids Learning Lessons (Voice Feedback)',
    },
    colorClass: 'bg-white/95 text-[#0284C7] ring-1 ring-white/80',
    icon: BookOpen,
    action: { type: 'kids', sub: 'learning' },
  },
  {
    id: 'm-news',
    label: {
      hi: 'ऑटो-अपडेट लाइव न्यूज़ (झारखंड, देश-दुनिया · जीरो कॉपीराइट)',
      en: 'Auto-Update Live News (Jharkhand, India & World · Zero Copyright)',
    },
    colorClass: 'bg-white/95 text-[#059669] ring-1 ring-white/80',
    icon: Newspaper,
    action: { type: 'tab', tab: 'news' },
  },
  {
    id: 'm-shop',
    label: {
      hi: 'झारखंड दुकान विज्ञापन (₹300/महीना · प्राइवेट नंबर)',
      en: 'Jharkhand Shop Ads (₹300/Month · Private Number)',
    },
    colorClass: 'bg-white/95 text-[#BE123C] ring-1 ring-white/80',
    icon: ShoppingBag,
    action: { type: 'tab', tab: 'shop' },
  },
  {
    id: 'm-music',
    label: {
      hi: 'फ्री गीत, शॉर्ट्स और HD वॉलपेपर (जीरो कॉपीराइट)',
      en: 'Free Songs, Shorts & HD Wallpapers (Zero Copyright)',
    },
    colorClass: 'bg-white/95 text-[#9333EA] ring-1 ring-white/80',
    icon: ImageIcon,
    action: { type: 'tab', tab: 'wallpapers' },
  },
];

interface AppAdvantageHeaderProps {
  uiVisible: boolean;
  onTriggerAction: (target: AdvantageActionTarget) => void;
}

export function AppAdvantageHeader({
  uiVisible,
  onTriggerAction,
}: AppAdvantageHeaderProps) {
  const { lang } = useAppLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ADVANTAGE_SLIDES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = ADVANTAGE_SLIDES[activeIndex];

  return (
    <section
      aria-label="DarshanDhana App Advantages and Features"
      aria-hidden={!uiVisible}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`w-full px-1.5 sm:px-2.5 pt-2 pb-1.5 transition-all duration-200 ${
        uiVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-2 pointer-events-none h-0 py-0 overflow-hidden'
      }`}
    >
      <div className="w-full rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_14px_32px_-12px_rgba(124,58,237,0.45)] ring-1 ring-white/60 bg-gradient-to-r from-[#FF7A00] via-[#E11D48] to-[#7C3AED]">
        {/* Exact 3:1 Ultra-Wide 3D Banner Stage matching the user's flagship banner */}
        <div
          className={`relative w-full aspect-[3/1] max-h-[340px] overflow-hidden bg-gradient-to-r ${current.bgFallbackClass}`}
        >
          {ADVANTAGE_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onTriggerAction(slide.action)}
                aria-label={`${slide.headline[lang]} — ${slide.ctaLabel[lang]}`}
                aria-hidden={!isActive}
                tabIndex={isActive ? 0 : -1}
                className={`absolute inset-0 w-full h-full block cursor-pointer focus-visible:outline-2 focus-visible:outline-yellow-300 transition-all duration-500 ease-out ${
                  isActive
                    ? 'opacity-100 scale-100 z-10 pointer-events-auto'
                    : 'opacity-0 scale-[1.015] z-0 pointer-events-none'
                }`}
              >
                <img
                  src={slide.imageUrl}
                  alt={slide.headline[lang]}
                  referrerPolicy="no-referrer"
                  loading={idx <= 1 ? 'eager' : 'lazy'}
                  className={`w-full h-full ${slide.fitClass} select-none`}
                  draggable={false}
                />
                {/* Subtle top glossy 3D highlight lip */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1/6 bg-gradient-to-b from-white/15 to-transparent"
                />
              </button>
            );
          })}

          {/* Compact Corner Controls (never covering the 3D text or bottom pills) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex(
                (prev) => (prev - 1 + ADVANTAGE_SLIDES.length) % ADVANTAGE_SLIDES.length
              );
            }}
            aria-label="Previous slide"
            className="absolute left-1 sm:left-2.5 top-1/2 -translate-y-1/2 z-20 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black/25 hover:bg-black/45 backdrop-blur-sm border border-white/40 text-white flex items-center justify-center shadow-md cursor-pointer transition-transform active:scale-95"
          >
            <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev + 1) % ADVANTAGE_SLIDES.length);
            }}
            aria-label="Next slide"
            className="absolute right-1 sm:right-2.5 top-1/2 -translate-y-1/2 z-20 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black/25 hover:bg-black/45 backdrop-blur-sm border border-white/40 text-white flex items-center justify-center shadow-md cursor-pointer transition-transform active:scale-95"
          >
            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPaused((p) => !p);
            }}
            aria-label={paused ? 'Resume auto-sliding' : 'Pause auto-sliding'}
            className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 z-20 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-black/25 hover:bg-black/45 backdrop-blur-sm border border-white/40 text-white flex items-center justify-center shadow-md cursor-pointer transition-transform active:scale-95"
          >
            {paused ? (
              <Play className="w-3 h-3 fill-current" />
            ) : (
              <Pause className="w-3 h-3 fill-current" />
            )}
          </button>
        </div>

        {/* Dedicated Slim Slide Indicator Bar + Glossy Pill Feature Strip */}
        <div
          className={`bg-gradient-to-r ${current.bgFallbackClass} border-t border-white/35`}
        >
          <div className="flex items-center justify-center gap-1.5 pt-1.5 pb-1">
            {ADVANTAGE_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Slide ${idx + 1}: ${s.ctaLabel[lang]}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeIndex
                    ? 'w-7 bg-yellow-300 shadow-[0_0_8px_rgba(253,224,71,0.95)]'
                    : 'w-2 bg-white/60 hover:bg-white/90'
                }`}
              />
            ))}
          </div>

          <div className="py-1.5 overflow-hidden dd-marquee-wrap">
            <div
              className={`animate-dd-marquee flex items-center gap-2 ${
                paused ? 'animate-dd-marquee-paused' : ''
              }`}
            >
              {[...MARQUEE_FEATURES, ...MARQUEE_FEATURES].map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <button
                    key={`${feat.id}-${idx}`}
                    type="button"
                    onClick={() => onTriggerAction(feat.action)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer hover:brightness-95 transition-transform active:scale-95 ${feat.colorClass}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{feat.label[lang]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
