import {
  Baby,
  BellRing,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  MessageCircleHeart,
  Music,
  Newspaper,
  Pause,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  Tv,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppLanguage } from '../context/LanguageContext';
import { KidsSubSection } from './KidsZoneView';

export type AdvantageActionTarget =
  | { type: 'kids'; sub: KidsSubSection }
  | {
      type: 'tab';
      tab: 'samvad' | 'news' | 'reminders' | 'shop' | 'songs' | 'wallpapers' | 'shorts';
    }
  | { type: 'category'; category: string };

interface AdvantageSlide {
  id: string;
  tag: { hi: string; en: string };
  headline: { hi: string; en: string };
  advantageText: { hi: string; en: string };
  ctaLabel: { hi: string; en: string };
  gradientClass: string;
  accentBg: string;
  icon: typeof Tv;
  action: AdvantageActionTarget;
}

const ADVANTAGE_SLIDES: AdvantageSlide[] = [
  {
    id: 'darshan-samvad',
    tag: {
      hi: 'दर्शनसंवाद · 100% ओरिजिनल और सुरक्षित चैट',
      en: 'DarshanSamvad · 100% Original & Safe Chat',
    },
    headline: {
      hi: 'बिना फोन नंबर लीक किए सेफ चैट, सीक्रेट रूम्स और 24-घंटे मोमेंट्स!',
      en: 'Phone-Number-Free Safe Chat, Secret Rooms & 24-Hr Moments!',
    },
    advantageText: {
      hi: 'वॉइस नोट्स, लाइव पोल, ऑटो-डिलीट टाइमर, हिंदी/English स्विच और 6-अंकों का प्राइवेट रूम — ऑटो कॉपीराइट सुरक्षा के साथ!',
      en: 'Voice notes, live polls, auto-delete timer, Hindi/English switch & 6-digit private rooms — with Auto Copyright protection!',
    },
    ctaLabel: { hi: 'दर्शनसंवाद खोलें', en: 'Open DarshanSamvad' },
    gradientClass: 'from-[#BE123C] via-[#E11D48] to-[#D97706]',
    accentBg: 'bg-amber-300 text-[#4C0519]',
    icon: MessageCircleHeart,
    action: { type: 'tab', tab: 'samvad' },
  },
  {
    id: 'kids-cartoon-lock',
    tag: {
      hi: 'DarshanDhana की खासियत · 100% कॉपीराइट-फ्री',
      en: 'DarshanDhana Feature · 100% Copyright-Free',
    },
    headline: {
      hi: 'बच्चों का सुरक्षित Kids Zone (4–12 साल) — उम्र लॉक के साथ!',
      en: 'Safe Kids Zone (Ages 4–12) — Protected with Strict Age Lock!',
    },
    advantageText: {
      hi: 'चिंटू, गोलू और चुटकी के 2 मिनट के मज़ेदार हिंदी कार्टून (हिंदी सीख के साथ), 50 बोलने वाले पाठ और पज़ल — 1–12 उम्र डालते ही बाकी ऐप लॉक!',
      en: 'Original 2-minute Chintu, Golu & Chutki cartoons with Hindi moral lessons, 50 speaking lessons & puzzles — entering age 1–12 locks all adult tabs!',
    },
    ctaLabel: { hi: 'Kids Zone खोलें', en: 'Open Kids Zone' },
    gradientClass: 'from-[#FF512F] via-[#F09819] to-[#EC4899]',
    accentBg: 'bg-yellow-300 text-[#7C2D12]',
    icon: Baby,
    action: { type: 'kids', sub: 'cartoon' },
  },
  {
    id: 'live-news',
    tag: {
      hi: 'ऑटो-अपडेट ताज़ा खबरें · जीरो कॉपीराइट',
      en: 'Auto-Updating Live News · Zero Copyright',
    },
    headline: {
      hi: 'हर 3 मिनट में अपडेट होने वाली Live News — सिर्फ हेडलाइन और फैक्ट!',
      en: 'Live News Updated Every 3 Minutes — Clean Headlines & Facts!',
    },
    advantageText: {
      hi: 'झारखंड, यूपी, देश-दुनिया, खेल और बिज़नेस की सच्ची खबरें हिंदी/English में — बिना किसी वेबसाइट का आर्टिकल या फोटो कॉपी किए।',
      en: 'Verified headlines from Jharkhand, India, World, Sports & Business in Hindi and English without copying external articles.',
    },
    ctaLabel: { hi: 'ताज़ा न्यूज़ पढ़ें', en: 'Read Live News' },
    gradientClass: 'from-[#059669] via-[#0D9488] to-[#0284C7]',
    accentBg: 'bg-emerald-200 text-[#064E3B]',
    icon: Newspaper,
    action: { type: 'tab', tab: 'news' },
  },
  {
    id: 'smart-reminder',
    tag: {
      hi: 'स्मार्ट अलार्म और अलर्ट · ऐप के बाहर भी नोटिफिकेशन',
      en: 'Smart Alarm & Alerts · Outside-App Notifications',
    },
    headline: {
      hi: 'दवाई, मीटिंग और पानी का Smart Reminder — समय होते ही बजेगा अलार्म!',
      en: 'Smart Reminder for Medicine, Meetings & Water — Automatic Alarms!',
    },
    advantageText: {
      hi: 'तारीख और समय सेट करें, रोज़ या हर हफ्ते रिपीट चुनें — टाइम आते ही चेतावनी मैसेज, नोटिफिकेशन और अलार्म अपने-आप बजेगा।',
      en: 'Set date, time, and daily/weekly repeat — get instant warning messages, voice alerts, and alarms right on time.',
    },
    ctaLabel: { hi: 'रिमाइंडर सेट करें', en: 'Set Reminder' },
    gradientClass: 'from-[#7C3AED] via-[#6366F1] to-[#2563EB]',
    accentBg: 'bg-indigo-200 text-[#312E81]',
    icon: BellRing,
    action: { type: 'tab', tab: 'reminders' },
  },
  {
    id: 'jharkhand-shops',
    tag: {
      hi: 'झारखंड लोकल दुकान विज्ञापन · सिर्फ ₹300/महीना',
      en: 'Jharkhand Local Shop Ads · Only ₹300/Month',
    },
    headline: {
      hi: 'झारखंड दुकानदारों के लिए डिजिटल प्रचार — 100% नंबर प्राइवेसी के साथ!',
      en: 'Digital Promotion for Jharkhand Shopkeepers — 100% Number Privacy!',
    },
    advantageText: {
      hi: 'Google साइन-इन से अपनी दुकान का फोटो, नाम और दाम अपडेट करें — पब्लिक को कभी पर्सनल नंबर नहीं दिखेगा, सिर्फ Contact Shop बटन।',
      en: 'Update your shop photo, offers & prices with Google sign-in — personal phone numbers stay hidden behind a private Contact Shop button.',
    },
    ctaLabel: { hi: 'झारखंड शॉप्स देखें', en: 'Explore Shops' },
    gradientClass: 'from-[#E11D48] via-[#DB2777] to-[#9333EA]',
    accentBg: 'bg-pink-200 text-[#831843]',
    icon: ShoppingBag,
    action: { type: 'tab', tab: 'shop' },
  },
  {
    id: 'cricket-center',
    tag: {
      hi: '100% कॉपीराइट-फ्री क्रिकेट सेंटर',
      en: '100% Copyright-Free Cricket Center',
    },
    headline: {
      hi: 'क्रिकेट स्कोर अपडेट, पिच रिपोर्ट, प्लेयर प्रेडिक्शन और शेड्यूल!',
      en: 'Cricket Score Updates, Pitch Reports, Player Predictions & Schedule!',
    },
    advantageText: {
      hi: 'बिना कॉपीराइट रिस्क के हर मैच का स्कोर अपडेट, तारीख के अनुसार आने वाले मैचों का पूरा शेड्यूल और ओरिजिनल पिच रिपोर्ट।',
      en: 'Copyright-safe match score updates, upcoming match schedules by date, and original pitch analysis.',
    },
    ctaLabel: { hi: 'क्रिकेट सेंटर खोलें', en: 'Open Cricket Center' },
    gradientClass: 'from-[#0284C7] via-[#0EA5E9] to-[#10B981]',
    accentBg: 'bg-sky-200 text-[#0C4A6E]',
    icon: Trophy,
    action: { type: 'category', category: 'Score Update' },
  },
  {
    id: 'entertainment-hub',
    tag: {
      hi: 'ऑल-इन-वन परिवार का मनोरंजन और ज्ञान',
      en: 'All-in-One Family Entertainment & Knowledge',
    },
    headline: {
      hi: 'फ्री गीत, शॉर्ट्स, HD वॉलपेपर, डॉक्यूमेंट्री और लाइव मौसम!',
      en: 'Free Songs, Shorts, HD Wallpapers, Documentaries & Live Weather!',
    },
    advantageText: {
      hi: 'बिना कॉपीराइट संगीत, मोटिवेशनल कोट्स, स्पेस नॉलेज, डॉक्यूमेंट्री और आपके शहर का ताज़ा मौसम — सब कुछ एक ही तेज़ ऐप में।',
      en: 'Royalty-free music, motivational quotes, space knowledge, documentaries & live local weather — all in one fast app.',
    },
    ctaLabel: { hi: 'फ्री गीत सुनें', en: 'Listen to Free Songs' },
    gradientClass: 'from-[#D97706] via-[#EA580C] to-[#DC2626]',
    accentBg: 'bg-amber-200 text-[#78350F]',
    icon: Music,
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
      hi: 'दर्शनसंवाद (बिना फोन नंबर सुरक्षित चैट, सीक्रेट रूम और 24-घंटे मोमेंट्स)',
      en: 'DarshanSamvad (Phone-Free Safe Chat, Secret Rooms & 24-Hr Moments)',
    },
    colorClass: 'bg-[#BE123C] text-white',
    icon: MessageCircleHeart,
    action: { type: 'tab', tab: 'samvad' },
  },
  {
    id: 'm-cartoon',
    label: {
      hi: 'किड्स कार्टून (चिंटू, गोलू, चुटकी · 2 मिनट + हिंदी सीख)',
      en: 'Kids Cartoon (Chintu, Golu & Chutki · 2 Min + Hindi Moral)',
    },
    colorClass: 'bg-[#FF6B35] text-white',
    icon: Tv,
    action: { type: 'kids', sub: 'cartoon' },
  },
  {
    id: 'm-lock',
    label: {
      hi: 'किड्स सेफ लॉक (1–12 साल उम्र लॉक · सुरक्षित)',
      en: 'Kids Safe Lock (Ages 1–12 Protected Zone)',
    },
    colorClass: 'bg-[#EC4899] text-white',
    icon: ShieldCheck,
    action: { type: 'kids', sub: 'cartoon' },
  },
  {
    id: 'm-learning',
    label: {
      hi: '50 बोलने वाले किड्स पाठ (सही / गलत आवाज़)',
      en: '50 Speaking Kids Learning Lessons (Voice Feedback)',
    },
    colorClass: 'bg-[#0EA5E9] text-white',
    icon: BookOpen,
    action: { type: 'kids', sub: 'learning' },
  },
  {
    id: 'm-news',
    label: {
      hi: 'ऑटो-अपडेट लाइव न्यूज़ (झारखंड, देश-दुनिया · जीरो कॉपीराइट)',
      en: 'Auto-Update Live News (Jharkhand, India & World · Zero Copyright)',
    },
    colorClass: 'bg-[#10B981] text-white',
    icon: Newspaper,
    action: { type: 'tab', tab: 'news' },
  },
  {
    id: 'm-reminder',
    label: {
      hi: 'स्मार्ट रिमाइंडर और अलार्म (दवाई, मीटिंग · ऐप के बाहर अलर्ट)',
      en: 'Smart Reminder & Alarm (Medicine, Meetings · Outside-App Alerts)',
    },
    colorClass: 'bg-[#7C3AED] text-white',
    icon: BellRing,
    action: { type: 'tab', tab: 'reminders' },
  },
  {
    id: 'm-shop',
    label: {
      hi: 'झारखंड दुकान विज्ञापन (₹300/महीना · प्राइवेट नंबर)',
      en: 'Jharkhand Shop Ads (₹300/Month · Private Number)',
    },
    colorClass: 'bg-[#E11D48] text-white',
    icon: ShoppingBag,
    action: { type: 'tab', tab: 'shop' },
  },
  {
    id: 'm-cricket',
    label: {
      hi: 'क्रिकेट स्कोर अपडेट, पिच रिपोर्ट और मैच शेड्यूल',
      en: 'Cricket Score Updates, Pitch Report & Match Schedule',
    },
    colorClass: 'bg-[#0284C7] text-white',
    icon: Trophy,
    action: { type: 'category', category: 'Score Update' },
  },
  {
    id: 'm-music',
    label: {
      hi: 'फ्री गीत, शॉर्ट्स और HD वॉलपेपर (जीरो कॉपीराइट)',
      en: 'Free Songs, Shorts & HD Wallpapers (Zero Copyright)',
    },
    colorClass: 'bg-[#D97706] text-white',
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
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = ADVANTAGE_SLIDES[activeIndex];
  const SlideIcon = current.icon;

  return (
    <section
      aria-label="DarshanDhana App Advantages and Features"
      aria-hidden={!uiVisible}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`w-full px-2 sm:px-3 pt-2 pb-1 transition-all duration-200 ${
        uiVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-2 pointer-events-none h-0 py-0 overflow-hidden'
      }`}
    >
      <div
        className={`rounded-3xl bg-gradient-to-r ${current.gradientClass} text-white shadow-lg overflow-hidden transition-colors duration-500`}
      >
        <div className="px-4 sm:px-6 pt-4 pb-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                <SlideIcon className="w-6 h-6 text-white" />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold text-yellow-100">
                  <Sparkles className="w-3.5 h-3.5 shrink-0 text-yellow-200" />
                  <span className="truncate">{current.tag[lang]}</span>
                </div>

                <h2 className="font-display text-base sm:text-xl font-extrabold leading-snug text-white text-balance">
                  {current.headline[lang]}
                </h2>

                <p className="text-xs sm:text-sm text-white/95 leading-relaxed line-clamp-2">
                  {current.advantageText[lang]}
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + ADVANTAGE_SLIDES.length) % ADVANTAGE_SLIDES.length)
                }
                aria-label="Previous advantage"
                className="w-9 h-9 rounded-xl bg-black/20 hover:bg-black/30 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume auto-sliding' : 'Pause auto-sliding'}
                className="w-9 h-9 rounded-xl bg-black/20 hover:bg-black/30 text-white flex items-center justify-center cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % ADVANTAGE_SLIDES.length)}
                aria-label="Next advantage"
                className="w-9 h-9 rounded-xl bg-black/20 hover:bg-black/30 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {ADVANTAGE_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Slide ${idx + 1}: ${s.ctaLabel[lang]}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex ? 'w-7 bg-yellow-300' : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Start scrolling' : 'Pause scrolling'}
                className="sm:hidden min-h-[36px] min-w-[36px] rounded-xl bg-black/20 text-white flex items-center justify-center cursor-pointer"
              >
                {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => onTriggerAction(current.action)}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm shadow flex items-center gap-1 cursor-pointer whitespace-nowrap transition-transform active:scale-95 ${current.accentBg}`}
              >
                <span>{current.ctaLabel[lang]}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="bg-black/20 backdrop-blur-sm border-t border-white/20 py-2 overflow-hidden dd-marquee-wrap">
          <div
            className={`animate-dd-marquee flex items-center gap-2.5 ${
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
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110 transition-transform active:scale-95 ${feat.colorClass}`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{feat.label[lang]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
