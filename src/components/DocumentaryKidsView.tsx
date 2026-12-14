import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Film,
  Globe,
  GraduationCap,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KIDS_50_LESSONS,
  KIDS_SUBJECT_TABS,
  KidsLesson50,
  KidsSubjectId,
} from '../data/kidsLessons50';

type DualLang = 'hi' | 'en';

interface DocumentaryItem {
  id: string;
  topic: 'space' | 'wildlife' | 'ocean' | 'earth';
  titleHi: string;
  titleEn: string;
  duration: string;
  sourceLabel: string;
  thumbnail: string;
  videoUrl: string;
  narrationHi: string;
  narrationEn: string;
  factsHi: string[];
  factsEn: string[];
}


const DUAL_LANGUAGE_DOCUMENTARIES: DocumentaryItem[] = [
  {
    id: 'doc-earth-iss',
    topic: 'earth',
    titleHi: 'हमारी पृथ्वी — अंतरिक्ष स्टेशन (ISS) से अद्भुत डॉक्यूमेंट्री',
    titleEn: 'Planet Earth — Documentary View from International Space Station',
    duration: 'NASA HD',
    sourceLabel: 'NASA Public Domain',
    thumbnail:
      'https://images-assets.nasa.gov/video/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS~large.jpg',
    videoUrl:
      'https://images-assets.nasa.gov/video/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS/NHQ_2019_0626_Earth%20Views%20from%20the%20ISS~medium.mp4',
    narrationHi:
      'यह हमारी नीली पृथ्वी है, जिसे 400 किलोमीटर ऊपर अंतरिक्ष स्टेशन से देखा जा रहा है। पृथ्वी का लगभग 71 प्रतिशत हिस्सा महासागरों से ढका है और इसका वायुमंडल हमें सूर्य की हानिकारक किरणों से बचाता है। अंतरिक्ष यात्री हर 90 मिनट में पृथ्वी का एक पूरा चक्कर लगाते हैं और एक दिन में 16 बार सूर्योदय देखते हैं।',
    narrationEn:
      'This is our blue planet Earth, filmed from 400 kilometers above aboard the International Space Station. Nearly 71 percent of Earth is covered by oceans, while its atmosphere shields all life from harmful radiation. Astronauts orbit Earth every 90 minutes, witnessing 16 sunrises every single day.',
    factsHi: [
      'पृथ्वी का 71% हिस्सा पानी से ढका है',
      'ISS हर 90 मिनट में पृथ्वी का 1 चक्कर लगाता है',
      'सौरमंडल में जीवन वाला एकमात्र ज्ञात ग्रह',
    ],
    factsEn: [
      '71% of Earth surface is covered with water',
      'ISS orbits Earth once every 90 minutes',
      'Only known planet supporting rich life',
    ],
  },
  {
    id: 'doc-black-holes',
    topic: 'space',
    titleHi: 'ब्लैक होल का रहस्य — ब्रह्मांड की सबसे शक्तिशाली खोज',
    titleEn: 'Mystery of Hidden Black Holes — Deep Space Science Documentary',
    duration: 'NASA HD',
    sourceLabel: 'NASA NuSTAR Free',
    thumbnail:
      'https://images-assets.nasa.gov/video/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc~large.jpg',
    videoUrl:
      'https://images-assets.nasa.gov/video/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc/JPL-20250409-NUSTARf-0001-Hunting_Hidden_Black_Holes_2160cc~medium.mp4',
    narrationHi:
      'ब्लैक होल अंतरिक्ष का वह क्षेत्र है जहाँ गुरुत्वाकर्षण इतना प्रबल होता है कि प्रकाश भी बाहर नहीं निकल सकता। जब कोई विशाल तारा अपने जीवन के अंत में ढह जाता है, तो ब्लैक होल का निर्माण होता है। नासा के एक्स-रे टेलीस्कोप ब्रह्मांड में छिपे करोड़ों ब्लैक होल की खोज कर रहे हैं।',
    narrationEn:
      'A black hole is a region in space where gravity is so strong that even light cannot escape. Black holes form when massive stars collapse at the end of their life cycle. NASA X-ray telescopes like NuSTAR help scientists discover hidden supermassive black holes across distant galaxies.',
    factsHi: [
      'ब्लैक होल से प्रकाश भी बाहर नहीं जा सकता',
      'विशाल तारों के अंत से ब्लैक होल बनते हैं',
      'हर बड़ी आकाशगंगा के केंद्र में सुपरमैसिव ब्लैक होल है',
    ],
    factsEn: [
      'Not even light can escape a black hole',
      'Born when giant stars collapse in supernovas',
      'Most large galaxies host a supermassive black hole',
    ],
  },
  {
    id: 'doc-wild-elephant',
    topic: 'wildlife',
    titleHi: 'जंगल के महाबली हाथी — वाइल्डलाइफ डॉक्यूमेंट्री',
    titleEn: 'Giants of the Wild — Elephant & Savanna Wildlife Documentary',
    duration: '4K Free',
    sourceLabel: 'Pixabay Free Video',
    thumbnail: 'https://cdn.pixabay.com/photo/2016/11/14/04/45/elephant-1822636_640.jpg',
    videoUrl: 'https://cdn.pixabay.com/video/2019/05/06/23355-334950213_small.mp4',
    narrationHi:
      'हाथी धरती का सबसे बड़ा स्थलीय स्तनधारी प्राणी है। इनकी याददाश्त बेहद तेज़ होती है और ये अपने पूरे झुंड के साथ मिलजुल कर रहते हैं। हाथी की सूंड में लगभग 40 हजार मांसपेशियाँ होती हैं, जिससे वह भारी पेड़ उठा सकता है और एक छोटा सा पत्ता भी कोमलता से पकड़ सकता है।',
    narrationEn:
      'Elephants are the largest land mammals on Earth. Known for their remarkable memory and deep family bonds, elephants travel together in protective herds. An elephant trunk contains around 40,000 muscles, strong enough to lift heavy logs yet gentle enough to pick a single leaf.',
    factsHi: [
      'धरती का सबसे बड़ा स्थलीय जीव है हाथी',
      'हाथी की सूंड में करीब 40,000 मांसपेशियाँ होती हैं',
      'हाथी एक दिन में 150 किलो तक भोजन खा सकता है',
    ],
    factsEn: [
      'Largest land mammal living on Earth',
      'Trunk has around 40,000 individual muscles',
      'Can eat up to 150 kg of plants per day',
    ],
  },
  {
    id: 'doc-ocean-world',
    topic: 'ocean',
    titleHi: 'नीले महासागर की गहराई — समुद्री दुनिया डॉक्यूमेंट्री',
    titleEn: 'Secrets of the Deep Blue Ocean — Marine Life Documentary',
    duration: '4K Free',
    sourceLabel: 'Pixabay Free Video',
    thumbnail: 'https://cdn.pixabay.com/photo/2018/08/14/13/23/ocean-3605547_640.jpg',
    videoUrl: 'https://cdn.pixabay.com/video/2020/08/12/46965-449623750_small.mp4',
    narrationHi:
      'महासागर हमारी पृथ्वी का सबसे बड़ा पारिस्थितिकी तंत्र है। दुनिया की आधी से अधिक ऑक्सीजन समुद्र में रहने वाले सूक्ष्म पौधों फाइटोप्लैंकटन से आती है। आज भी समुद्र का लगभग 80 प्रतिशत गहरा हिस्सा अनदेखा और रहस्यमयी बना हुआ है।',
    narrationEn:
      'The ocean is Earth largest ecosystem and climate regulator. Over half of the oxygen we breathe is produced by microscopic marine plants called phytoplankton. Astonishingly, more than 80 percent of our deep oceans remain unexplored to this day.',
    factsHi: [
      'धरती की 50% से अधिक ऑक्सीजन समुद्र से मिलती है',
      '80% से ज़्यादा गहरा समुद्र अभी भी अनखोजा है',
      'मारियाना ट्रेंच समुद्र का सबसे गहरा स्थान है',
    ],
    factsEn: [
      'Produces over 50% of Earth oxygen supply',
      'More than 80% of deep oceans are unexplored',
      'Mariana Trench is the deepest known point',
    ],
  },
  {
    id: 'doc-sun-solar',
    topic: 'space',
    titleHi: 'सूर्य और सौर तूफान — हमारे तारे की 4K डॉक्यूमेंट्री',
    titleEn: 'The Living Sun & Solar Flares — 4K Space Documentary',
    duration: 'NASA 4K',
    sourceLabel: 'NASA SDO Public Domain',
    thumbnail:
      'https://images-assets.nasa.gov/video/GSFC_20160426_SDO_m12224_SolarFlare_4K/GSFC_20160426_SDO_m12224_SolarFlare_4K~large.jpg',
    videoUrl:
      'https://images-assets.nasa.gov/video/GSFC_20160426_SDO_m12224_SolarFlare_4K/GSFC_20160426_SDO_m12224_SolarFlare_4K~medium.mp4',
    narrationHi:
      'सूर्य हमारे सौरमंडल का केंद्र है और इसमें सौरमंडल का 99.8 प्रतिशत द्रव्यमान समाया है। सूर्य का प्रकाश पृथ्वी तक पहुँचने में लगभग 8 मिनट 20 सेकंड का समय लेता है। इसकी सतह पर उठने वाले सौर तूफान करोड़ों परमाणु बमों के बराबर ऊर्जा छोड़ते हैं।',
    narrationEn:
      'The Sun sits at the center of our Solar System and holds 99.8 percent of its total mass. Sunlight travels 150 million kilometers to reach Earth in about 8 minutes and 20 seconds. Giant solar flares on its surface unleash energy equivalent to millions of atomic bombs.',
    factsHi: [
      'सूर्य का प्रकाश 8 मिनट 20 सेकंड में पृथ्वी पहुँचता है',
      'सूर्य के अंदर करीब 13 लाख पृथ्वियाँ समा सकती हैं',
      'सौरमंडल का 99.8% भार अकेले सूर्य में है',
    ],
    factsEn: [
      'Sunlight reaches Earth in 8 min 20 seconds',
      'About 1.3 million Earths fit inside the Sun',
      'Contains 99.8% of the Solar System mass',
    ],
  },
  {
    id: 'doc-forest-water',
    topic: 'earth',
    titleHi: 'हरे जंगल और जल चक्र — प्रकृति की जीवनरेखा डॉक्यूमेंट्री',
    titleEn: 'Green Forests & The Water Cycle — Nature Ecosystem Documentary',
    duration: 'HD Free',
    sourceLabel: 'Pixabay Free Video',
    thumbnail: 'https://cdn.pixabay.com/photo/2015/06/19/21/24/avenue-815297_640.jpg',
    videoUrl: 'https://cdn.pixabay.com/video/2020/01/18/31377-386628887_small.mp4',
    narrationHi:
      'जंगल हमारी धरती के फेफड़े हैं। पेड़ कार्बन डाइऑक्साइड सोखते हैं और शुद्ध ऑक्सीजन छोड़ते हैं। एक बड़ा पेड़ साल भर में कई लोगों के लिए पर्याप्त ऑक्सीजन बनाता है और बारिश के पानी को ज़मीन के भीतर सहेज कर नदियों को जीवित रखता है।',
    narrationEn:
      'Forests act as the living lungs of our planet. Trees absorb carbon dioxide and release fresh oxygen through photosynthesis. A mature forest also anchors soil, filters rainwater naturally, and keeps freshwater rivers flowing year-round.',
    factsHi: [
      'जंगल पृथ्वी के 31% भूभाग पर फैले हैं',
      'पेड़ प्रकाश संश्लेषण से ऑक्सीजन बनाते हैं',
      'जंगल भूजल और वर्षा चक्र को संतुलित रखते हैं',
    ],
    factsEn: [
      'Forests cover about 31% of Earth land area',
      'Trees produce oxygen via photosynthesis',
      'Roots protect soil and recharge groundwater',
    ],
  },
];


function playQuizChime(correct: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = correct ? [523.25, 659.25, 783.99] : [260, 210];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = correct ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.1;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // Ignore if AudioContext is locked
  }
}

export function DocumentaryView({ onToast }: { onToast?: (msg: string) => void }) {
  const [lang, setLang] = useState<DualLang>('hi');
  const [topic, setTopic] = useState<'all' | 'space' | 'wildlife' | 'ocean' | 'earth'>('all');
  const [activeDocId, setActiveDocId] = useState<string>(DUAL_LANGUAGE_DOCUMENTARIES[0].id);
  const [speakingDocId, setSpeakingDocId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const handleOtherMediaPlay = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source && detail.source !== 'documentary') {
        if (videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
        }
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
        setSpeakingDocId(null);
      }
    };
    window.addEventListener('darshandhana-media-play', handleOtherMediaPlay);
    return () => {
      window.removeEventListener('darshandhana-media-play', handleOtherMediaPlay);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredDocs = DUAL_LANGUAGE_DOCUMENTARIES.filter(
    (d) => topic === 'all' || d.topic === topic
  );
  const activeDoc =
    DUAL_LANGUAGE_DOCUMENTARIES.find((d) => d.id === activeDocId) ?? DUAL_LANGUAGE_DOCUMENTARIES[0];

  const handleToggleNarration = (doc: DocumentaryItem, targetLang: DualLang) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast?.('Voice narration aapke browser mein support nahi hai.');
      return;
    }
    if (speakingDocId === `${doc.id}-${targetLang}`) {
      window.speechSynthesis.cancel();
      setSpeakingDocId(null);
      return;
    }
    window.dispatchEvent(
      new CustomEvent('darshandhana-media-play', { detail: { source: 'documentary' } })
    );
    window.speechSynthesis.cancel();
    setLang(targetLang);
    setActiveDocId(doc.id);
    if (videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.play().catch(() => {});
    }
    const text = targetLang === 'hi' ? doc.narrationHi : doc.narrationEn;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = targetLang === 'hi' ? 'hi-IN' : 'en-US';
    utter.rate = 0.94;
    utter.onend = () => setSpeakingDocId(null);
    utter.onerror = () => setSpeakingDocId(null);
    setSpeakingDocId(`${doc.id}-${targetLang}`);
    window.speechSynthesis.speak(utter);
    onToast?.(
      targetLang === 'hi'
        ? 'Hindi Documentary Narration shuru ho gayi!'
        : 'English Documentary Narration started!'
    );
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0C1220] border border-sky-400/30 p-4 sm:p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sky-300 text-[11px] font-extrabold uppercase tracking-wider">
              <Globe className="w-3.5 h-3.5" />
              <span>Dual Language · हिंदी + English · 100% Free & No Copyright</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white mt-1">
              Documentary Hub (Hindi &amp; English)
            </h1>
            <p className="text-xs text-sky-100/75 mt-1">
              Har documentary ko ek tap mein Hindi ya English voice + dual subtitles ke saath dekhein aur sunein.
            </p>
          </div>

          <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/15">
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                lang === 'hi' ? 'bg-sky-500 text-slate-950' : 'text-white/80 hover:text-white'
              }`}
            >
              हिंदी (Hindi)
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                lang === 'en' ? 'bg-sky-500 text-slate-950' : 'text-white/80 hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      {/* Featured Dual-Language Player Stage */}
      <div className="rounded-3xl overflow-hidden bg-[#111622] border border-sky-400/25 shadow-xl">
        <div className="relative aspect-video bg-black">
          <video
            key={activeDoc.id}
            ref={videoRef}
            src={activeDoc.videoUrl}
            poster={activeDoc.thumbnail}
            controls
            playsInline
            loop
            onPlay={() => {
              window.dispatchEvent(
                new CustomEvent('darshandhana-media-play', { detail: { source: 'documentary' } })
              );
            }}
            className="w-full h-full object-cover"
          />
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-sky-400/40 text-[10px] font-extrabold text-sky-200">
            {activeDoc.sourceLabel} · Dual Audio ({lang === 'hi' ? 'हिंदी' : 'English'})
          </span>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-lg font-display font-extrabold text-white">
                {lang === 'hi' ? activeDoc.titleHi : activeDoc.titleEn}
              </h2>
              <p className="text-xs text-sky-200/80 mt-0.5">
                {lang === 'hi' ? activeDoc.titleEn : activeDoc.titleHi}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleNarration(activeDoc, 'hi')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  speakingDocId === `${activeDoc.id}-hi`
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200'
                }`}
              >
                {speakingDocId === `${activeDoc.id}-hi` ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{speakingDocId === `${activeDoc.id}-hi` ? 'Stop Hindi' : 'हिंदी में सुनें'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleNarration(activeDoc, 'en')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  speakingDocId === `${activeDoc.id}-en`
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200'
                }`}
              >
                {speakingDocId === `${activeDoc.id}-en` ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{speakingDocId === `${activeDoc.id}-en` ? 'Stop English' : 'Listen English'}</span>
              </button>
            </div>
          </div>

          {/* Dual Language Live Subtitle / Narration Box */}
          <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 space-y-2">
            <p className="text-xs sm:text-sm text-white font-semibold leading-relaxed">
              {lang === 'hi' ? activeDoc.narrationHi : activeDoc.narrationEn}
            </p>
            <p className="text-[11px] sm:text-xs text-white/65 italic leading-relaxed border-t border-white/10 pt-2">
              {lang === 'hi' ? activeDoc.narrationEn : activeDoc.narrationHi}
            </p>
          </div>

          {/* Key Documentary Facts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(lang === 'hi' ? activeDoc.factsHi : activeDoc.factsEn).map((fact, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-sky-500/10 border border-sky-400/20 px-3 py-2 text-xs font-bold text-sky-100 flex items-center gap-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{fact}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Topic Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: 'All Documentaries (6)' },
          { id: 'space', label: 'Space & Sun' },
          { id: 'earth', label: 'Earth & Forest' },
          { id: 'wildlife', label: 'Wildlife' },
          { id: 'ocean', label: 'Ocean World' },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setTopic(chip.id as typeof topic)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
              topic === chip.id
                ? 'bg-sky-500 text-slate-950'
                : 'bg-white/10 text-white/80 hover:bg-white/15'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Documentary Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredDocs.map((doc) => {
          const isCurrent = doc.id === activeDoc.id;
          return (
            <button
              key={doc.id}
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
                setSpeakingDocId(null);
                setActiveDocId(doc.id);
              }}
              className={`text-left rounded-2xl overflow-hidden border transition-all cursor-pointer ${
                isCurrent
                  ? 'bg-sky-950/60 border-sky-400 ring-2 ring-sky-400/40'
                  : 'bg-[#151A26] border-white/10 hover:border-sky-400/50'
              }`}
            >
              <div className="relative aspect-video bg-black">
                <img
                  src={doc.thumbnail}
                  alt={doc.titleEn}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-extrabold text-sky-300">
                  हिंदी + ENG
                </span>
                <span className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-sky-500 text-slate-950 flex items-center justify-center shadow">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </div>
              <div className="p-3">
                <h3 className="text-xs sm:text-sm font-extrabold text-white line-clamp-2">
                  {lang === 'hi' ? doc.titleHi : doc.titleEn}
                </h3>
                <p className="text-[11px] text-sky-200/75 truncate mt-1">
                  {doc.sourceLabel} · {doc.duration}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function speakTextAloud(
  text: string,
  lang: DualLang,
  onStart?: () => void,
  onEnd?: () => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
  u.rate = 0.92;
  u.onstart = () => onStart?.();
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export function KidsLearningView({ onToast }: { onToast?: (msg: string) => void }) {
  const [lang, setLang] = useState<DualLang>('hi');
  const [subject, setSubject] = useState<KidsSubjectId>('all');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [activeLessonId, setActiveLessonId] = useState<string>(KIDS_50_LESSONS[0].id);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const subjectLessons = useMemo(
    () =>
      subject === 'all'
        ? KIDS_50_LESSONS
        : KIDS_50_LESSONS.filter((lesson) => lesson.subject === subject),
    [subject]
  );

  const currentIdx = Math.max(
    0,
    subjectLessons.findIndex((l) => l.id === activeLessonId)
  );
  const currentLesson: KidsLesson50 = subjectLessons[currentIdx] ?? subjectLessons[0];
  const chosenKey = selectedAnswers[currentLesson.id] ?? null;
  const chosenOpt = currentLesson.options.find((o) => o.key === chosenKey) ?? null;
  const correctOpt = currentLesson.options.find((o) => o.isCorrect) ?? currentLesson.options[0];

  const totalScore = KIDS_50_LESSONS.reduce((acc, lesson) => {
    const ans = selectedAnswers[lesson.id];
    const ok = lesson.options.find((o) => o.key === ans)?.isCorrect;
    return acc + (ok ? 1 : 0);
  }, 0);

  const speakLessonFull = (lesson: KidsLesson50) => {
    const optionsSpoken = lesson.options
      .map((o) => `${o.key}: ${lang === 'hi' ? o.textHi : o.textEn}`)
      .join('. ');
    const text =
      lang === 'hi'
        ? `पाठ ${lesson.lessonNumber}. ${lesson.learnFactHi} सवाल है: ${lesson.questionHi} आपके विकल्प हैं: ${optionsSpoken}`
        : `Lesson ${lesson.lessonNumber}. ${lesson.learnFactEn} Question: ${lesson.questionEn} Options are: ${optionsSpoken}`;
    speakTextAloud(
      text,
      lang,
      () => setSpeaking(true),
      () => setSpeaking(false)
    );
  };

  const handleToggleSpeakLesson = () => {
    if (speaking) {
      window.speechSynthesis?.cancel();
      setSpeaking(false);
      return;
    }
    speakLessonFull(currentLesson);
  };

  const handleSelectOption = (key: 'A' | 'B' | 'C' | 'D', isCorrect: boolean) => {
    if (chosenKey) return;
    setSelectedAnswers((prev) => ({ ...prev, [currentLesson.id]: key }));
    playQuizChime(isCorrect);

    if (voiceEnabled) {
      const verdictText = isCorrect
        ? lang === 'hi'
          ? `शाबाश! बिल्कुल सही जवाब, राइट आंसर! ${currentLesson.explainHi}`
          : `Awesome! Right Answer! ${currentLesson.explainEn}`
        : lang === 'hi'
          ? `ओह! यह गलत जवाब है, रॉन्ग आंसर! सही जवाब है विकल्प ${correctOpt.key}, ${correctOpt.textHi}। ${currentLesson.explainHi}`
          : `Oops! Wrong Answer! The right answer is option ${correctOpt.key}, ${correctOpt.textEn}. ${currentLesson.explainEn}`;

      window.setTimeout(() => {
        speakTextAloud(
          verdictText,
          lang,
          () => setSpeaking(true),
          () => setSpeaking(false)
        );
      }, 220);
    }

    onToast?.(
      isCorrect
        ? lang === 'hi'
          ? 'शाबाश! सही जवाब (Right Answer) ✓ (+1 Star)'
          : 'Awesome! Right Answer ✓ (+1 Star)'
        : lang === 'hi'
          ? `गलत जवाब (Wrong Answer) ✗ — सही जवाब: ${correctOpt.key}. ${correctOpt.textHi}`
          : `Wrong Answer ✗ — Right Answer: ${correctOpt.key}. ${correctOpt.textEn}`
    );
  };

  const handleRetryCurrent = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[currentLesson.id];
      return next;
    });
  };

  const handleGoLesson = (lesson: KidsLesson50) => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setActiveLessonId(lesson.id);
    if (voiceEnabled) {
      window.setTimeout(() => speakLessonFull(lesson), 180);
    }
  };

  const handleResetQuiz = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setSelectedAnswers({});
    setSubject('all');
    setActiveLessonId(KIDS_50_LESSONS[0].id);
    onToast?.('Saare 50 Kids Learning Lessons reset ho gaye — fir se kheliye!');
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Fun Kids 50-Lesson Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#1E1B4B] border border-fuchsia-400/35 p-4 sm:p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
              <GraduationCap className="w-4 h-4" />
              <span>50 Learning Lessons · All Subjects · बोलने वाला (Right / Wrong Voice)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white mt-1">
              बच्चों के 50 बोलने वाले Learning Lessons (हर Subject से)
            </h1>
            <p className="text-xs text-purple-100/80 mt-1">
              Image देखें, Sunien से सवाल सुनें और 4 Options में से सही चुनें — ऐप खुद बोलकर बताएगा Right या Wrong!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
              <span>
                Score: {totalScore} / {KIDS_50_LESSONS.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer border ${
                voiceEnabled
                  ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/10 border-white/15 text-white/75'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>बोलना: {voiceEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLang((p) => (p === 'hi' ? 'en' : 'hi'))}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
            >
              {lang === 'hi' ? 'हिंदी' : 'English'}
            </button>
            <button
              type="button"
              onClick={handleResetQuiz}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Subject Category Tabs */}
        <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {KIDS_SUBJECT_TABS.map((s) => {
            const active = subject === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSubject(s.id);
                  const first =
                    s.id === 'all'
                      ? KIDS_50_LESSONS[0]
                      : KIDS_50_LESSONS.find((l) => l.subject === s.id) ?? KIDS_50_LESSONS[0];
                  setActiveLessonId(first.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-black/30 text-purple-100 hover:bg-black/45 border border-white/10'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal Scrollable Lesson Number Strip (Exact Screenshot Pill Style!) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {subjectLessons.map((lesson) => {
          const ans = selectedAnswers[lesson.id];
          const isSolved = Boolean(ans);
          const isRight = lesson.options.find((o) => o.key === ans)?.isCorrect;
          const active = lesson.id === currentLesson.id;
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => handleGoLesson(lesson)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                active
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : isSolved
                    ? isRight
                      ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                      : 'bg-rose-500/25 border border-rose-400/50 text-rose-200'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              <span>Lesson {lesson.lessonNumber}</span>
              {isSolved &&
                (isRight ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                ))}
            </button>
          );
        })}
      </div>

      {/* Main 2-Panel Kids Learning Image Card + 4-Option Bolne Wala Quiz (Matching User Screenshot!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Crisp Image Learning Card */}
        <div className="rounded-3xl overflow-hidden bg-[#171226] border border-purple-400/30 shadow-xl">
          <div className="relative aspect-video bg-black overflow-hidden">
            <img
              key={currentLesson.id}
              src={currentLesson.imageUrl}
              alt={currentLesson.titleEn}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />

            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-purple-950/85 border border-amber-400/40 text-[11px] font-extrabold text-amber-200">
              {currentLesson.badge}
            </span>

            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/70 border border-white/15 text-[10px] font-extrabold text-white">
              #{currentLesson.lessonNumber} / 50
            </span>

            {currentLesson.visualBanner && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4">
                <div className="px-5 py-2.5 rounded-2xl bg-black/75 backdrop-blur-sm border-2 border-amber-400/70 text-2xl sm:text-3xl font-display font-black text-amber-300 shadow-2xl">
                  {currentLesson.visualBanner}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base sm:text-lg font-display font-extrabold text-white leading-snug">
                {lang === 'hi' ? currentLesson.titleHi : currentLesson.titleEn}
              </h2>
              <button
                type="button"
                onClick={handleToggleSpeakLesson}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 shadow"
              >
                {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{speaking ? 'Stop' : 'Sunien'}</span>
              </button>
            </div>

            <div className="rounded-2xl bg-purple-500/15 border border-purple-400/25 p-3 text-xs sm:text-sm text-purple-50 font-semibold leading-relaxed">
              <span className="text-amber-300 font-extrabold mr-1.5">
                <BookOpen className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
                {lang === 'hi' ? 'सीखें:' : 'Learn:'}
              </span>
              {lang === 'hi' ? currentLesson.learnFactHi : currentLesson.learnFactEn}
            </div>
          </div>
        </div>

        {/* 4-Option 1-Tick Interactive Talking Quiz Card */}
        <div className="rounded-3xl bg-[#19132B] border border-amber-400/35 p-4 sm:p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 text-[11px] font-extrabold">
              Question {currentLesson.lessonNumber} of {KIDS_50_LESSONS.length}
            </span>
            <span className="text-[11px] font-bold text-purple-200/80">
              4 Options · 1 Correct Tick (✓)
            </span>
          </div>

          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base sm:text-lg font-display font-extrabold text-white leading-snug">
              {lang === 'hi' ? currentLesson.questionHi : currentLesson.questionEn}
            </h3>
            <button
              type="button"
              onClick={handleToggleSpeakLesson}
              title="सवाल और ऑप्शन सुनें"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-amber-300 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="space-y-2.5">
            {currentLesson.options.map((opt) => {
              const isSelected = chosenKey === opt.key;
              const reveal = Boolean(chosenKey);
              const showGreenTick = reveal && opt.isCorrect;
              const showRedCross = reveal && isSelected && !opt.isCorrect;

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={reveal}
                  onClick={() => handleSelectOption(opt.key, opt.isCorrect)}
                  className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                    showGreenTick
                      ? 'bg-emerald-500/25 border-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.28)]'
                      : showRedCross
                        ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                        : reveal
                          ? 'bg-white/5 border-white/10 text-white/50'
                          : 'bg-white/10 hover:bg-purple-500/25 border-white/15 hover:border-amber-400 text-white cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 ${
                        showGreenTick
                          ? 'bg-emerald-500 text-slate-950'
                          : showRedCross
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/15 text-amber-200'
                      }`}
                    >
                      {opt.key}
                    </span>
                    <span className="text-sm font-bold truncate">
                      {lang === 'hi' ? opt.textHi : opt.textEn}
                    </span>
                  </div>

                  <span
                    className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      showGreenTick
                        ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                        : showRedCross
                          ? 'bg-rose-500 border-rose-300 text-white'
                          : 'border-white/30 text-transparent'
                    }`}
                  >
                    {showGreenTick ? (
                      <Check className="w-4 h-4 stroke-[3]" />
                    ) : showRedCross ? (
                      <XCircle className="w-4 h-4" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {chosenOpt && (
            <div
              className={`rounded-2xl p-3.5 border space-y-2.5 ${
                chosenOpt.isCorrect
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/50 text-rose-100'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Award className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    {chosenOpt.isCorrect
                      ? lang === 'hi'
                        ? '✓ सही जवाब (Right Answer!)'
                        : '✓ Right Answer!'
                      : lang === 'hi'
                        ? '✗ गलत जवाब (Wrong Answer!)'
                        : '✗ Wrong Answer!'}
                  </p>
                  <p className="text-xs sm:text-sm font-bold leading-snug text-white">
                    {lang === 'hi' ? currentLesson.explainHi : currentLesson.explainEn}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {!chosenOpt.isCorrect && (
                  <button
                    type="button"
                    onClick={handleRetryCurrent}
                    className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Try Again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const nextLesson = subjectLessons[(currentIdx + 1) % subjectLessons.length];
                    handleGoLesson(nextLesson);
                  }}
                  className="ml-auto px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Next Lesson →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Compact preview rendered inside Home -> 'All' so Dual-Language Documentaries
 * AND 50 Kids Learning Bolne Wala Quiz also appear inside the unified All view!
 */
export function AllDocKidsShowcase({
  onOpenDocumentary,
  onOpenKids,
  onToast,
}: {
  onOpenDocumentary: () => void;
  onOpenKids: () => void;
  onToast?: (msg: string) => void;
}) {
  const [quickAnswer, setQuickAnswer] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const sampleLesson = KIDS_50_LESSONS[0];
  const sampleCorrect = sampleLesson.options.find((o) => o.isCorrect) ?? sampleLesson.options[0];

  return (
    <div className="space-y-3 px-3 py-3 bg-[#0E1320] border-b border-white/10">
      {/* Strip 1: Dual Language Documentary (Hindi + English) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-display font-extrabold text-white">
              Dual-Language Documentary (हिंदी + English)
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenDocumentary}
            className="text-xs font-extrabold text-sky-300 hover:text-sky-200 cursor-pointer shrink-0"
          >
            See All (6) →
          </button>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {DUAL_LANGUAGE_DOCUMENTARIES.slice(0, 5).map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={onOpenDocumentary}
              className="w-56 sm:w-64 shrink-0 rounded-2xl overflow-hidden bg-[#151C2E] border border-sky-400/25 text-left group cursor-pointer"
            >
              <div className="relative aspect-video bg-black">
                <img
                  src={doc.thumbnail}
                  alt={doc.titleEn}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-extrabold text-sky-300">
                  हिंदी + ENG
                </span>
              </div>
              <div className="p-2.5">
                <p className="text-xs font-extrabold text-white line-clamp-1">{doc.titleHi}</p>
                <p className="text-[10px] text-sky-200/75 line-clamp-1 mt-0.5">{doc.titleEn}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Strip 2: Kids Learning 50 Lessons Bolne Wala Quick Quiz */}
      <section className="rounded-2xl bg-gradient-to-r from-[#26124A] via-[#341663] to-[#1E1B4B] border border-amber-400/30 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <h2 className="text-sm font-display font-extrabold text-white">
              Kids Learning · 50 बोलने वाले Lessons (4 Option · Right/Wrong)
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenKids}
            className="text-xs font-extrabold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
          >
            All 50 Lessons →
          </button>
        </div>

        <p className="text-xs sm:text-sm font-bold text-amber-100">
          Q: {sampleLesson.questionHi} ({sampleLesson.questionEn})
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {sampleLesson.options.map((opt) => {
            const picked = quickAnswer === opt.key;
            const reveal = Boolean(quickAnswer);
            const isTick = reveal && opt.isCorrect;
            const isWrong = reveal && picked && !opt.isCorrect;
            return (
              <button
                key={opt.key}
                type="button"
                disabled={reveal}
                onClick={() => {
                  setQuickAnswer(opt.key);
                  playQuizChime(opt.isCorrect);
                  speakTextAloud(
                    opt.isCorrect
                      ? `शाबाश! सही जवाब, राइट आंसर! ${sampleLesson.explainHi}`
                      : `ओह! गलत जवाब, रॉन्ग आंसर! सही जवाब है ${sampleCorrect.textHi}`,
                    'hi'
                  );
                  onToast?.(
                    opt.isCorrect
                      ? 'शाबाश! Right Answer ✓ — Aur 50 lessons ke liye Kids Learning kholein!'
                      : `Wrong Answer ✗ — Sahi jawab: ${sampleCorrect.textHi}`
                  );
                }}
                className={`px-2.5 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-1.5 transition-all ${
                  isTick
                    ? 'bg-emerald-500/30 border-emerald-400 text-white'
                    : isWrong
                      ? 'bg-rose-500/30 border-rose-400 text-rose-100'
                      : 'bg-white/10 hover:bg-white/20 border-white/15 text-white cursor-pointer'
                }`}
              >
                <span className="truncate">
                  {opt.key}. {opt.textHi}
                </span>
                {isTick && <Check className="w-4 h-4 text-emerald-300 stroke-[3] shrink-0" />}
                {isWrong && <XCircle className="w-4 h-4 text-rose-300 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
