import {
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import tajMahalImg from '../assets/images/taj_mahal_wonder_1797701970734.jpg';
import greatWallImg from '../assets/images/great_wall_wonder_1797701970704.jpg';
import petraImg from '../assets/images/petra_jordan_wonder_1797701973126.jpg';
import christRedeemerImg from '../assets/images/christ_redeemer_wonder_1797701972459.jpg';
import machuPicchuImg from '../assets/images/machu_picchu_wonder_1797701971245.jpg';
import chichenItzaImg from '../assets/images/chichen_itza_wonder_1797701970324.jpg';
import colosseumImg from '../assets/images/colosseum_wonder.jpg';
import { speakVoiceText, stopVoiceSpeech } from '../utils/voiceSound';
import { getAppShareUrl } from '../utils/appShare';

export interface WonderItem {
  number: number;
  titleHi: string;
  titleEn: string;
  locationHi: string;
  locationEn: string;
  yearLabel: string;
  image: string;
  shortDescHi: string;
  spokenTextHi: string;
  accentFrom: string;
  accentTo: string;
}

export const SEVEN_WONDERS_LIST: WonderItem[] = [
  {
    number: 1,
    titleHi: 'ताजमहल',
    titleEn: 'Taj Mahal',
    locationHi: 'आगरा, भारत',
    locationEn: 'Agra, India',
    yearLabel: '1632–1653 ई.',
    image: tajMahalImg,
    shortDescHi:
      'सफ़ेद संगमरमर से बना प्रेम का अमर प्रतीक, भारत की शान और दुनिया का सबसे प्रसिद्ध अजूबा।',
    spokenTextHi:
      'अजूबा नंबर एक: ताजमहल, आगरा, भारत। यह सफ़ेद संगमरमर से बना प्रेम का अमर प्रतीक है और पूरी दुनिया में भारत की पहचान है।',
    accentFrom: '#E11D48',
    accentTo: '#F59E0B',
  },
  {
    number: 2,
    titleHi: 'चीन की महान दीवार',
    titleEn: 'Great Wall of China',
    locationHi: 'चीन',
    locationEn: 'China',
    yearLabel: '7वीं सदी ई.पू.',
    image: greatWallImg,
    shortDescHi:
      'पहाड़ों और घाटियों के ऊपर फैली 21,000 किमी से लंबी प्राचीन ऐतिहासिक दीवार और किलेबंदी।',
    spokenTextHi:
      'अजूबा नंबर दो: चीन की महान दीवार। यह पहाड़ों और घाटियों पर फैली इक्कीस हज़ार किलोमीटर से भी लंबी ऐतिहासिक दीवार है।',
    accentFrom: '#059669',
    accentTo: '#D97706',
  },
  {
    number: 3,
    titleHi: 'पेट्रा (गुलाबी नगरी)',
    titleEn: 'Petra',
    locationHi: 'जॉर्डन',
    locationEn: 'Jordan',
    yearLabel: '312 ई.पू.',
    image: petraImg,
    shortDescHi:
      'लाल-गुलाबी चट्टानों को काटकर बनाई गई रहस्यमयी प्राचीन नगरी और भव्य अल-खज़नेह महल।',
    spokenTextHi:
      'अजूबा नंबर तीन: पेट्रा, जॉर्डन। इसे गुलाबी नगरी कहा जाता है क्योंकि इसके भव्य महल लाल चट्टानों को काटकर बनाए गए हैं।',
    accentFrom: '#C2410C',
    accentTo: '#9F1239',
  },
  {
    number: 4,
    titleHi: 'क्राइस्ट द रिडीमर',
    titleEn: 'Christ the Redeemer',
    locationHi: 'रियो डी जनेरियो, ब्राज़ील',
    locationEn: 'Rio de Janeiro, Brazil',
    yearLabel: '1931 ई.',
    image: christRedeemerImg,
    shortDescHi:
      'कोर्कोवाडो पर्वत पर 38 मीटर ऊँची शांति और करुणा की विशाल प्रतिमा, जहाँ से पूरा रियो दिखता है।',
    spokenTextHi:
      'अजूबा नंबर चार: क्राइस्ट द रिडीमर, ब्राज़ील। यह शांति और प्रेम का प्रतीक है जो ऊँचे पर्वत से पूरे रियो डी जनेरियो शहर को देखता है।',
    accentFrom: '#0284C7',
    accentTo: '#16A34A',
  },
  {
    number: 5,
    titleHi: 'माचू पिचू',
    titleEn: 'Machu Picchu',
    locationHi: 'एंडीज पर्वत, पेरू',
    locationEn: 'Cusco, Peru',
    yearLabel: '1450 ई.',
    image: machuPicchuImg,
    shortDescHi:
      'बादलों के ऊपर हरे-भरे एंडीज पहाड़ों पर बसा रहस्यमयी इंका सभ्यता का प्राचीन नगर।',
    spokenTextHi:
      'अजूबा नंबर पाँच: माचू पिचू, पेरू। यह बादलों के ऊपर हरे-भरे एंडीज पहाड़ों पर बसा प्राचीन इंका सभ्यता का अद्भुत शहर है।',
    accentFrom: '#15803D',
    accentTo: '#CA8A04',
  },
  {
    number: 6,
    titleHi: 'चिचेन इत्ज़ा',
    titleEn: 'Chichen Itza',
    locationHi: 'युकाटन, मेक्सिको',
    locationEn: 'Yucatán, Mexico',
    yearLabel: '600 ई.',
    image: chichenItzaImg,
    shortDescHi:
      'माया सभ्यता का अद्वितीय सीढ़ीदार पिरामिड, जो प्राचीन खगोल विज्ञान और वास्तुकला का चमत्कार है।',
    spokenTextHi:
      'अजूबा नंबर छह: चिचेन इत्ज़ा, मेक्सिको। यह प्राचीन माया सभ्यता का विशाल सीढ़ीदार पिरामिड और खगोल विज्ञान का चमत्कार है।',
    accentFrom: '#B45309',
    accentTo: '#2563EB',
  },
  {
    number: 7,
    titleHi: 'कोलोसियम',
    titleEn: 'Colosseum',
    locationHi: 'रोम, इटली',
    locationEn: 'Rome, Italy',
    yearLabel: '70–80 ई.',
    image: colosseumImg,
    shortDescHi:
      'रोमन साम्राज्य का सबसे विशाल प्राचीन अखाड़ा, जहाँ कभी 50,000 से अधिक दर्शक बैठते थे।',
    spokenTextHi:
      'अजूबा नंबर सात: कोलोसियम, रोम, इटली। यह रोमन साम्राज्य का सबसे बड़ा और ऐतिहासिक अखाड़ा है जो आज भी भव्य रूप में खड़ा है।',
    accentFrom: '#1D4ED8',
    accentTo: '#9333EA',
  },
];

interface SevenWondersBannerProps {
  onToast?: (msg: string) => void;
}

export function SevenWondersBanner({ onToast }: SevenWondersBannerProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [speakingNumber, setSpeakingNumber] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const current = SEVEN_WONDERS_LIST[activeIdx];

  // Auto-slide banner smoothly every 4 seconds (pauses when touched, hovered, or viewer modal is open)
  useEffect(() => {
    if (paused || modalOpen) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SEVEN_WONDERS_LIST.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused, modalOpen]);

  useEffect(() => {
    return () => stopVoiceSpeech();
  }, []);

  const goPrev = () => {
    setActiveIdx((prev) => (prev - 1 + SEVEN_WONDERS_LIST.length) % SEVEN_WONDERS_LIST.length);
  };

  const goNext = () => {
    setActiveIdx((prev) => (prev + 1) % SEVEN_WONDERS_LIST.length);
  };

  const handleToggleSpeak = (wonder: WonderItem) => {
    if (speakingNumber === wonder.number) {
      stopVoiceSpeech();
      setSpeakingNumber(null);
      return;
    }
    setSpeakingNumber(wonder.number);
    speakVoiceText(wonder.spokenTextHi, {
      lang: 'hi',
      onStart: () => setSpeakingNumber(wonder.number),
      onEnd: () => setSpeakingNumber(null),
    });
  };

  const handleShareWonder = async (wonder: WonderItem) => {
    const shareUrl = getAppShareUrl();
    const text = `🌍 दुनिया का #${wonder.number} अजूबा: ${wonder.titleHi} (${wonder.titleEn}) — ${wonder.locationHi}\n${wonder.shortDescHi}\n${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${wonder.titleHi} - 7 Ajuba Darshan`, text, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      onToast?.(`#${wonder.number} ${wonder.titleHi} copy ho gaya — share karein!`);
    } catch {
      onToast?.('Share text ready hai!');
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    setPaused(true);
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX;
    touchStartXRef.current = null;
    setPaused(false);
    if (startX === null || endX === undefined) return;
    const delta = endX - startX;
    if (Math.abs(delta) > 40) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <>
      <section
        aria-label="7 Ajuba Darshan Sliding Banner"
        className="w-full my-3 px-2 sm:px-3"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="rounded-3xl overflow-hidden bg-gradient-to-br from-[#2B020B] via-[#4C0519] to-[#1E1B4B] border-2 border-amber-300/70 shadow-xl">
          {/* Top Label Strip */}
          <div className="px-3.5 py-2 bg-gradient-to-r from-[#E11D48] via-[#B45309] to-[#7C3AED] flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-1.5 min-w-0">
              <Compass className="w-4 h-4 text-amber-200 shrink-0" />
              <span className="font-display text-xs sm:text-sm font-black tracking-wide truncate">
                दुनिया के 7 अजूबे दर्शन (1 से 7)
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-black/30 text-amber-200 text-[10px] font-extrabold shrink-0">
              {current.number} / 7
            </span>
          </div>

          {/* Sliding Panorama Banner */}
          <div
            className="relative w-full aspect-[16/9] sm:aspect-[21/9] overflow-hidden cursor-pointer select-none"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            onClick={() => setModalOpen(true)}
          >
            {/* Horizontal Sliding Track */}
            <div
              className="flex w-full h-full transition-transform duration-700 ease-out"
              style={{ transform: `translateX(-${activeIdx * 100}%)` }}
            >
              {SEVEN_WONDERS_LIST.map((wonder) => (
                <div key={wonder.number} className="relative w-full h-full shrink-0">
                  <img
                    src={wonder.image}
                    alt={`#${wonder.number} ${wonder.titleEn} - ${wonder.titleHi}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {/* Readability Gradient Scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/20" />

                  {/* Number Badge Top-Left */}
                  <div
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${wonder.accentFrom}, ${wonder.accentTo})`,
                    }}
                    className="absolute top-3 left-3 px-3 py-1 rounded-full text-white font-display text-xs sm:text-sm font-black shadow-lg flex items-center gap-1 border border-white/40"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>अजूबा #{wonder.number}</span>
                  </div>

                  {/* Speak Voice Button Top-Right */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleSpeak(wonder);
                    }}
                    aria-label={
                      speakingNumber === wonder.number
                        ? `Stop voice for ${wonder.titleEn}`
                        : `Speak details for ${wonder.titleEn}`
                    }
                    className={`absolute top-3 right-3 h-8 px-2.5 rounded-full text-white text-[11px] font-extrabold flex items-center gap-1 shadow-lg cursor-pointer transition-colors ${
                      speakingNumber === wonder.number
                        ? 'bg-[#E11D48]'
                        : 'bg-black/60 hover:bg-black/80 backdrop-blur-sm border border-white/30'
                    }`}
                  >
                    {speakingNumber === wonder.number ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                    )}
                    <span>{speakingNumber === wonder.number ? 'रोकें' : 'सुनें'}</span>
                  </button>

                  {/* Bottom Darshan Overlay */}
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 text-white flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {wonder.locationHi} · {wonder.locationEn} · {wonder.yearLabel}
                      </span>
                    </div>
                    <h3 className="font-display text-lg sm:text-2xl font-black leading-tight drop-shadow">
                      {wonder.number}. {wonder.titleHi}{' '}
                      <span className="text-rose-100/90 text-sm sm:text-lg font-bold">
                        ({wonder.titleEn})
                      </span>
                    </h3>
                    <p className="text-[11px] sm:text-xs text-white/90 line-clamp-2 max-w-2xl drop-shadow">
                      {wonder.shortDescHi}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Left / Right Manual Slide Arrows */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label="Previous Wonder"
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center shadow-lg cursor-pointer backdrop-blur-sm border border-white/25"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label="Next Wonder"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center shadow-lg cursor-pointer backdrop-blur-sm border border-white/25"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Numbered 1 to 7 Darshan Quick-Jump Strip */}
          <div className="px-2.5 py-2 bg-[#1A040B]/95 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {SEVEN_WONDERS_LIST.map((w, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={w.number}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl shrink-0 transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-[#2B020B] border-white font-black shadow-md scale-[1.03]'
                      : 'bg-white/10 hover:bg-white/20 text-white/90 border-white/10 font-bold'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-black/25 flex items-center justify-center text-[10px] font-black shrink-0">
                    {w.number}
                  </span>
                  <span className="text-[11px] whitespace-nowrap">{w.titleHi}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Full-Screen 1-to-7 Darshan Modal */}
      {modalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="7 Ajuba Full Darshan"
            className="fixed inset-0 z-[10020] bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
            onClick={() => {
              stopVoiceSpeech();
              setSpeakingNumber(null);
              setModalOpen(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[92dvh] rounded-3xl overflow-hidden bg-[#1D050D] border-2 border-amber-300/70 shadow-2xl flex flex-col text-white"
            >
              <div className="px-4 py-3 bg-gradient-to-r from-[#E11D48] via-[#B45309] to-[#7C3AED] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2.5 py-0.5 rounded-full bg-black/30 text-amber-200 text-xs font-black shrink-0">
                    #{current.number} / 7
                  </span>
                  <h2 className="font-display text-sm sm:text-base font-black truncate">
                    {current.titleHi} · {current.titleEn}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopVoiceSpeech();
                    setSpeakingNumber(null);
                    setModalOpen(false);
                  }}
                  aria-label="Close Darshan Viewer"
                  className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative w-full aspect-[16/10] bg-black overflow-hidden shrink-0">
                <img
                  src={current.image}
                  alt={current.titleEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous Wonder"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next Wonder"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </div>

              <div className="p-4 space-y-3 overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>
                      {current.locationHi} ({current.locationEn}) · {current.yearLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleSpeak(current)}
                      className="h-9 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#2B020B] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      {speakingNumber === current.number ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                      <span>{speakingNumber === current.number ? 'रोकें' : 'बोलकर सुनें'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareWonder(current)}
                      className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-rose-50 leading-relaxed">{current.shortDescHi}</p>

                <div className="grid grid-cols-7 gap-1.5 pt-1">
                  {SEVEN_WONDERS_LIST.map((w, idx) => (
                    <button
                      key={w.number}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`relative rounded-xl overflow-hidden aspect-[4/3] border-2 cursor-pointer transition-transform ${
                        idx === activeIdx
                          ? 'border-amber-300 scale-105 shadow-lg'
                          : 'border-white/15 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={w.image}
                        alt={`#${w.number}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-amber-300 text-[9px] font-black flex items-center justify-center">
                        {w.number}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
