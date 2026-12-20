import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  BookOpen,
  Flame,
  Loader2,
  Music2,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { useAppLanguage } from '../../context/LanguageContext';
import { searchLiveSongs } from '../../services/liveSongsApi';
import { SongItem, SongMood } from '../../types';
import {
  BHAKTI_SOUNDS,
  BhaktiSoundId,
  playSingleBhaktiChime,
  RunningSoundHandle,
  startBhaktiSoundLoop,
} from './bhaktiAudioEngine';

export interface BhajanTextItem {
  id: string;
  titleHi: string;
  titleEn: string;
  categoryHi: string;
  categoryEn: string;
  defaultSound: BhaktiSoundId;
  textHi: string;
  textEn: string;
}

// 100% Traditional Public-Domain Aarti, Mantra & Bhajan Verses (Zero Copyright)
export const PUBLIC_DOMAIN_BHAJANS: BhajanTextItem[] = [
  {
    id: 'gayatri',
    titleHi: 'गायत्री मंत्र',
    titleEn: 'Gayatri Mantra',
    categoryHi: 'प्रभात मंत्र',
    categoryEn: 'Morning Mantra',
    defaultSound: 'om',
    textHi: `ॐ भूर्भुवः स्वः
तत्सवितुर्वरेण्यं
भर्गो देवस्य धीमहि
धियो यो नः प्रचोदयात्॥`,
    textEn: `Om Bhur Bhuvah Svah
Tat Savitur Varenyam
Bhargo Devasya Dheemahi
Dhiyo Yo Nah Prachodayat.`,
  },
  {
    id: 'mahamrityunjaya',
    titleHi: 'महामृत्युंजय मंत्र',
    titleEn: 'Mahamrityunjaya Mantra',
    categoryHi: 'शांति व रक्षा मंत्र',
    categoryEn: 'Peace Mantra',
    defaultSound: 'shankh',
    textHi: `ॐ त्र्यम्बकं यजामहे
सुगन्धिं पुष्टिवर्धनम्।
उर्वारुकमिव बन्धनान्
मृत्योर्मुक्षीय मामृतात्॥`,
    textEn: `Om Tryambakam Yajamahe
Sugandhim Pushtivardhanam,
Urvarukamiva Bandhanan
Mrityor Mukshiya Maamritat.`,
  },
  {
    id: 'hanuman-chalisa',
    titleHi: 'श्री हनुमान चालीसा (दोहा व प्रारंभ)',
    titleEn: 'Hanuman Chalisa (Opening Verses)',
    categoryHi: 'चालीसा',
    categoryEn: 'Chalisa',
    defaultSound: 'bell',
    textHi: `श्रीगुरु चरन सरोज रज निज मनु मुकुरु सुधारि।
बरनउँ रघुबर बिमल जसु जो दायकु फल चारि॥
बुद्धिहीन तनु जानिके, सुमिरौं पवन-कुमार।
बल बुधि बिद्या देहु मोहिं, हरहु कलेस बिकार॥

जय हनुमान ज्ञान गुन सागर।
जय कपीस तिहुँ लोक उजागर॥
राम दूत अतुलित बल धामा।
अंजनि-पुत्र पवनसुत नामा॥`,
    textEn: `Shri Guru Charan Saroj Raj, Nij Manu Mukuru Sudhari.
Baranau Raghubar Bimal Jasu, Jo Dayaku Phala Chari.
Buddhihin Tanu Janike, Sumirau Pavan-Kumar.
Bal Buddhi Vidya Dehu Mohi, Harahu Kales Bikar.

Jai Hanuman Gyan Gun Sagar,
Jai Kapis Tihun Lok Ujagar.
Ram Doot Atulit Bal Dhama,
Anjani-Putra Pavansut Nama.`,
  },
  {
    id: 'ganesh-aarti',
    titleHi: 'जय गणेश जय गणेश देवा',
    titleEn: 'Ganesh Aarti',
    categoryHi: 'आरती',
    categoryEn: 'Aarti',
    defaultSound: 'manjira',
    textHi: `जय गणेश जय गणेश जय गणेश देवा।
माता जाकी पार्वती पिता महादेवा॥

एकदंत दयावंत चार भुजाधारी।
माथे पर तिलक सोहे मूसे की सवारी॥
पान चढ़े फूल चढ़े और चढ़े मेवा।
लड्डुअन का भोग लगे संत करें सेवा॥`,
    textEn: `Jai Ganesh Jai Ganesh Jai Ganesh Deva,
Mata Jaki Parvati, Pita Mahadeva.

Ek Dant Dayavant, Char Bhujadhari,
Mathe Par Tilak Sohe, Muse Ki Savari.
Paan Chadhe Phool Chadhe, Aur Chadhe Meva,
Ladduan Ka Bhog Lage, Sant Karen Seva.`,
  },
  {
    id: 'om-jai-jagdish',
    titleHi: 'ॐ जय जगदीश हरे',
    titleEn: 'Om Jai Jagdish Hare',
    categoryHi: 'आरती',
    categoryEn: 'Aarti',
    defaultSound: 'bell',
    textHi: `ॐ जय जगदीश हरे, स्वामी जय जगदीश हरे।
भक्त जनों के संकट, क्षण में दूर करे॥

जो ध्यावे फल पावे, दुख बिनसे मन का।
सुख-सम्पत्ति घर आवे, कष्ट मिटे तन का॥
मात-पिता तुम मेरे, शरण गहूं मैं किसकी।
तुम बिन और न दूजा, आस करूं जिसकी॥`,
    textEn: `Om Jai Jagdish Hare, Swami Jai Jagdish Hare,
Bhakt Janon Ke Sankat, Kshan Mein Door Kare.

Jo Dhyave Phal Pave, Dukh Binse Man Ka,
Sukh-Sampatti Ghar Aave, Kasht Mite Tan Ka.
Mat-Pita Tum Mere, Sharan Gahun Main Kiski,
Tum Bin Aur Na Dooja, Aas Karun Jiski.`,
  },
  {
    id: 'shiv-panchakshar',
    titleHi: 'श्री शिव पंचाक्षर स्तोत्र (प्रारंभ)',
    titleEn: 'Shiv Panchakshar Stotra',
    categoryHi: 'शिव स्तुति',
    categoryEn: 'Shiva Chant',
    defaultSound: 'tanpura',
    textHi: `ॐ नमः शिवाय॥

नागेन्द्रहाराय त्रिलोचनाय
भस्माङ्गरागाय महेश्वराय।
नित्याय शुद्धाय दिगम्बराय
तस्मै नकाराय नमः शिवाय॥`,
    textEn: `Om Namah Shivaya.

Nagendraharaya Trilochanaya
Bhasmangaragaya Maheshvaraya,
Nityaya Shuddhaya Digambaraya
Tasmai Nakaraya Namah Shivaya.`,
  },
  {
    id: 'raghupati',
    titleHi: 'रघुपति राघव राजा राम (धुन)',
    titleEn: 'Raghupati Raghav Raja Ram',
    categoryHi: 'भजन धुन',
    categoryEn: 'Bhajan Dhun',
    defaultSound: 'flute',
    textHi: `रघुपति राघव राजा राम,
पतित पावन सीता राम।
सीता राम सीताराम,
भज प्यारे तू सीताराम।
ईश्वर अल्लाह तेरो नाम,
सबको सन्मति दे भगवान॥`,
    textEn: `Raghupati Raghav Raja Ram,
Patit Pavan Sita Ram.
Sita Ram Sita Ram,
Bhaj Pyare Tu Sita Ram.
Ishwar Allah Tero Naam,
Sabko Sanmati De Bhagwan.`,
  },
];

export interface AlarmPresetSelection {
  soundId: BhaktiSoundId;
  bhajanId?: string;
  audioUrl?: string;
  audioTitle?: string;
}

interface BhajanBhaktiViewProps {
  onUseAsAlarmSound: (preset: AlarmPresetSelection) => void;
}

export function BhajanBhaktiView({ onUseAsAlarmSound }: BhajanBhaktiViewProps) {
  const { lang, t } = useAppLanguage();
  const [activeSound, setActiveSound] = useState<BhaktiSoundId | null>(null);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.75);
  const handleRef = useRef<RunningSoundHandle | null>(null);
  const mp3Ref = useRef<HTMLAudioElement | null>(null);

  // Live copyright-free Bhakti MP3 tracks (0 KB storage — streamed from /api/songs/search)
  const [trackMood, setTrackMood] = useState<Extract<SongMood, 'bhakti' | 'flute' | 'folk'>>('bhakti');
  const [liveTracks, setLiveTracks] = useState<SongItem[]>([]);
  const [loadingTracks, setLoadingTracks] = useState(false);

  const [selectedBhajanId, setSelectedBhajanId] = useState<string>(PUBLIC_DOMAIN_BHAJANS[0].id);
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');

  // Digital 108 Jaap Mala State
  const [malaCount, setMalaCount] = useState(0);
  const [completedMalas, setCompletedMalas] = useState(0);

  const selectedBhajan =
    PUBLIC_DOMAIN_BHAJANS.find((b) => b.id === selectedBhajanId) ?? PUBLIC_DOMAIN_BHAJANS[0];

  const loadBhaktiTracks = async (mood: Extract<SongMood, 'bhakti' | 'flute' | 'folk'>, force = false) => {
    setLoadingTracks(true);
    try {
      const res = await searchLiveSongs({ mood, force });
      setLiveTracks(res.songs.filter((s) => Boolean(s.audioUrl)).slice(0, 12));
    } finally {
      setLoadingTracks(false);
    }
  };

  useEffect(() => {
    void loadBhaktiTracks(trackMood);
  }, [trackMood]);

  useEffect(() => {
    return () => {
      handleRef.current?.stop();
      handleRef.current = null;
      if (mp3Ref.current) {
        mp3Ref.current.pause();
        mp3Ref.current = null;
      }
    };
  }, []);

  useEffect(() => {
    handleRef.current?.setVolume(volume);
    if (mp3Ref.current) mp3Ref.current.volume = Math.max(0.05, Math.min(1, volume));
  }, [volume]);

  const stopAllAudio = () => {
    handleRef.current?.stop();
    handleRef.current = null;
    setActiveSound(null);
    if (mp3Ref.current) {
      mp3Ref.current.pause();
      mp3Ref.current.currentTime = 0;
      mp3Ref.current = null;
    }
    setActiveTrackId(null);
  };

  const toggleSound = (id: BhaktiSoundId) => {
    if (activeSound === id) {
      stopAllAudio();
      return;
    }
    stopAllAudio();
    handleRef.current = startBhaktiSoundLoop(id, volume);
    setActiveSound(id);
  };

  const toggleLiveTrack = (track: SongItem) => {
    if (!track.audioUrl) return;
    if (activeTrackId === track.id) {
      stopAllAudio();
      return;
    }
    stopAllAudio();
    const audio = new Audio(track.audioUrl);
    audio.volume = Math.max(0.05, Math.min(1, volume));
    audio.loop = true;
    audio.play().catch(() => {
      setActiveTrackId(null);
    });
    mp3Ref.current = audio;
    setActiveTrackId(track.id);
  };

  const handleJaapTap = () => {
    playSingleBhaktiChime('bell', Math.min(0.45, volume));
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(18);
    }
    setMalaCount((prev) => {
      if (prev + 1 >= 108) {
        setCompletedMalas((m) => m + 1);
        playSingleBhaktiChime('shankh', volume);
        return 0;
      }
      return prev + 1;
    });
  };

  const fontCls =
    fontScale === 'lg'
      ? 'text-lg sm:text-xl leading-loose'
      : fontScale === 'sm'
        ? 'text-xs sm:text-sm leading-relaxed'
        : 'text-sm sm:text-base leading-loose';

  return (
    <div className="space-y-5">
      {/* 1. Live Copyright-Free Bhakti Audio Tracks (Real MP3 Streaming — NO Download/Share) */}
      <section className="rounded-3xl bg-white border border-amber-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-black text-[#4C0519] flex items-center gap-2">
              <Music2 className="w-5 h-5 text-amber-600" />
              <span>{t('कॉपीराइट-फ्री भक्ति ऑडियो व भजन ट्रैक (MP3)', 'Copyright-Free Bhakti Audio Tracks (Live MP3)')}</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {t(
                'असली फ्री डिवोशनल व बांसुरी ऑडियो (0 KB स्टोरेज) — बिना डाउनलोड/शेयर के सीधे सुनें या अलार्म रिंगटोन बनाएं।',
                'Free devotional & flute MP3 streams (0 KB storage) — listen live or set directly as your Alarm ringtone.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
              <Volume2 className="w-4 h-4 text-amber-700" />
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="w-20 accent-amber-600"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadBhaktiTracks(trackMood, true)}
              aria-label="Refresh tracks"
              className="w-9 h-9 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingTracks ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'bhakti', hi: 'भक्ति व ध्यान', en: 'Bhakti / Devotional' },
            { id: 'flute', hi: 'प्रभात बांसुरी', en: 'Flute' },
            { id: 'folk', hi: 'लोक / पारंपरिक', en: 'Folk Instrumental' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTrackMood(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                trackMood === tab.id
                  ? 'bg-[#4C0519] text-amber-200 border-[#4C0519]'
                  : 'bg-amber-50 text-[#4C0519] border-amber-200 hover:bg-amber-100'
              }`}
            >
              {t(tab.hi, tab.en)}
            </button>
          ))}
        </div>

        {loadingTracks && liveTracks.length === 0 ? (
          <div className="py-6 text-center text-xs font-bold text-amber-800 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t('कॉपीराइट-फ्री भक्ति ऑडियो लोड हो रहे हैं...', 'Loading copyright-free Bhakti audio tracks...')}</span>
          </div>
        ) : liveTracks.length === 0 ? (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs font-bold text-amber-900">
            {t(
              'ऑडियो ट्रैक अभी उपलब्ध नहीं हैं (इंटरनेट जांचें) — नीचे दी गई ऑफलाइन भक्ति धुनें हमेशा चलती हैं।',
              'No live audio tracks right now (check connection) — offline Bhakti tones below always work.'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {liveTracks.map((track) => {
              const playing = activeTrackId === track.id;
              return (
                <div
                  key={track.id}
                  className={`rounded-2xl border p-3 transition space-y-2.5 ${
                    playing
                      ? 'bg-emerald-50 border-emerald-500 shadow-sm'
                      : 'bg-[#FFFDFB] border-amber-200/80 hover:border-amber-400'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {track.thumbnail ? (
                      <img
                        src={track.thumbnail}
                        alt=""
                        className="w-11 h-11 rounded-xl object-cover shrink-0 bg-amber-100"
                      />
                    ) : (
                      <span className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                        <Music2 className="w-5 h-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="font-display text-xs font-black text-[#4C0519] line-clamp-2 leading-snug">
                        {track.title}
                      </div>
                      <div className="text-[10px] font-bold text-slate-600 truncate mt-0.5">
                        {track.artist} {track.durationLabel ? `• ${track.durationLabel}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleLiveTrack(track)}
                      className={`flex-1 min-h-[36px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                        playing ? 'bg-rose-700 text-white' : 'bg-amber-600 hover:bg-amber-700 text-white'
                      }`}
                    >
                      {playing ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                      <span>{playing ? t('रोकें', 'Stop') : t('सुनें', 'Play')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopAllAudio();
                        onUseAsAlarmSound({
                          soundId: 'flute',
                          bhajanId: selectedBhajanId,
                          audioUrl: track.audioUrl,
                          audioTitle: track.title,
                        });
                      }}
                      className="px-2.5 min-h-[36px] rounded-xl bg-[#065F46] hover:bg-[#047857] text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <AlarmClock className="w-3.5 h-3.5" />
                      <span>{t('अलार्म', 'Alarm')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-[10px] font-semibold text-slate-500">
          {t(
            'नोट: ये 100% कॉपीराइट-फ्री भक्ति व वाद्य (instrumental) ट्रैक हैं — बॉलीवुड या T-Series के कॉपीराइट गीत यहाँ नहीं रखे जाते।',
            'Note: Only 100% copyright-free devotional & instrumental audio is streamed here — no copyrighted T-Series/Bollywood songs.'
          )}
        </p>
      </section>

      {/* 2. Offline Bhakti Dhun Player */}
      <section className="rounded-3xl bg-white border border-amber-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div>
          <h3 className="font-display text-base sm:text-lg font-black text-[#4C0519] flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-600" />
            <span>{t('ऑफलाइन भक्ति धुन (बिना इंटरनेट)', 'Offline Bhakti Tones (Always Available)')}</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {BHAKTI_SOUNDS.filter((s) => s.id !== 'beep').map((sound) => {
            const playing = activeSound === sound.id;
            return (
              <div
                key={sound.id}
                className={`rounded-2xl border p-3.5 transition space-y-2.5 ${
                  playing
                    ? 'bg-amber-50 border-amber-500 shadow-sm'
                    : 'bg-[#FFFDFB] border-amber-200/80 hover:border-amber-400'
                }`}
              >
                <div>
                  <div className="font-display text-sm font-black text-[#4C0519]">
                    {t(sound.nameHi, sound.nameEn)}
                  </div>
                  <p className="text-[11px] text-slate-600">{t(sound.descHi, sound.descEn)}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleSound(sound.id)}
                    className={`flex-1 min-h-[38px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      playing
                        ? 'bg-rose-700 text-white'
                        : 'bg-amber-600 hover:bg-amber-700 text-white'
                    }`}
                  >
                    {playing ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                    <span>{playing ? t('रोकें', 'Stop') : t('बजाएं', 'Play')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAudio();
                      onUseAsAlarmSound({ soundId: sound.id });
                    }}
                    className="px-2.5 min-h-[38px] rounded-xl bg-[#065F46] hover:bg-[#047857] text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    title={t('अलार्म घड़ी में लगाएं', 'Use in Alarm Clock')}
                  >
                    <AlarmClock className="w-3.5 h-3.5" />
                    <span>{t('अलार्म', 'Alarm')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Digital 108 Jaap Mala */}
      <section className="rounded-3xl bg-gradient-to-br from-[#4C0519] via-[#7C2D12] to-[#92400E] text-white p-5 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
            {t('डिजिटल 108 जाप माला', 'Digital 108 Jaap Mala')}
          </div>
          <h3 className="font-display text-xl font-black">
            {t(`पूर्ण माला: ${completedMalas}`, `Completed Malas: ${completedMalas}`)}
          </h3>
          <p className="text-xs text-amber-100/90">
            {t('बटन दबाकर हर मंत्र गिनें — 108 पूरा होते ही शंख नाद होगा।', 'Tap for each chant — a Shankh chime plays on completing 108.')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleJaapTap}
            className="w-28 h-28 rounded-full bg-amber-400 hover:bg-amber-300 active:scale-95 text-[#4C0519] shadow-xl ring-4 ring-amber-200/50 flex flex-col items-center justify-center transition cursor-pointer"
          >
            <span className="font-mono-num text-3xl font-black leading-none">{malaCount}</span>
            <span className="text-[10px] font-black mt-1">/ 108 {t('जाप', 'TAP')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMalaCount(0);
              setCompletedMalas(0);
            }}
            aria-label="Reset Mala"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 4. Public-Domain Bhajan, Aarti, Chalisa & Mantra Reader (NO Download / NO Share) */}
      <section className="rounded-3xl bg-white border border-amber-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-black text-[#4C0519] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-600" />
            <span>{t('भजन, आरती, चालीसा व मंत्र संग्रह', 'Aarti, Chalisa, Bhajan & Mantra Reader')}</span>
          </h3>
          <div className="inline-flex rounded-xl bg-amber-50 border border-amber-200 p-0.5 gap-0.5">
            {(['sm', 'md', 'lg'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                className={`px-2.5 py-1 rounded-lg text-xs font-black cursor-pointer ${
                  fontScale === sz ? 'bg-amber-600 text-white' : 'text-amber-900'
                }`}
              >
                {sz === 'sm' ? 'A-' : sz === 'md' ? 'A' : 'A+'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {PUBLIC_DOMAIN_BHAJANS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedBhajanId(b.id)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                selectedBhajanId === b.id
                  ? 'bg-[#4C0519] text-amber-200 border-[#4C0519]'
                  : 'bg-amber-50/70 text-[#4C0519] border-amber-200 hover:bg-amber-100'
              }`}
            >
              {t(b.titleHi, b.titleEn)}
            </button>
          ))}
        </div>

        <article className="rounded-2xl bg-[#FFFDF7] border border-amber-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                {t(selectedBhajan.categoryHi, selectedBhajan.categoryEn)}
              </span>
              <h4 className="font-display text-lg font-black text-[#4C0519]">
                {t(selectedBhajan.titleHi, selectedBhajan.titleEn)}
              </h4>
            </div>
            <button
              type="button"
              onClick={() =>
                onUseAsAlarmSound({
                  soundId: selectedBhajan.defaultSound,
                  bhajanId: selectedBhajan.id,
                })
              }
              className="px-3 py-2 rounded-xl bg-[#065F46] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <AlarmClock className="w-3.5 h-3.5" />
              <span>{t('सुबह अलार्म में लगाएं', 'Set as Alarm')}</span>
            </button>
          </div>

          {(lang === 'hi' || lang === 'dual') && (
            <p className={`font-semibold text-[#3B0A18] whitespace-pre-line ${fontCls}`}>
              {selectedBhajan.textHi}
            </p>
          )}
          {(lang === 'en' || lang === 'dual') && (
            <p
              className={`font-medium text-slate-700 whitespace-pre-line ${fontCls} ${
                lang === 'dual' ? 'pt-3 border-t border-amber-100' : ''
              }`}
            >
              {selectedBhajan.textEn}
            </p>
          )}
        </article>
      </section>
    </div>
  );
}
