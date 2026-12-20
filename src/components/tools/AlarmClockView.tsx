import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  BellRing,
  Plus,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useAppLanguage } from '../../context/LanguageContext';
import { searchLiveSongs } from '../../services/liveSongsApi';
import { SongItem } from '../../types';
import {
  BHAKTI_SOUNDS,
  BhaktiSoundId,
  playSingleBhaktiChime,
  RunningSoundHandle,
  startBhaktiSoundLoop,
} from './bhaktiAudioEngine';
import { AlarmPresetSelection, PUBLIC_DOMAIN_BHAJANS } from './BhajanBhaktiView';

export interface BhaktiAlarmItem {
  id: string;
  time: string; // "HH:MM" 24-hour
  label: string;
  soundId: BhaktiSoundId;
  audioUrl?: string;
  audioTitle?: string;
  bhajanId?: string;
  days: number[]; // 0=Sun..6=Sat; empty means Once/Daily toggle
  repeatDaily: boolean;
  enabled: boolean;
}

const STORAGE_KEY = 'dd_bhakti_alarms_v1';
const ALARMS_EVENT = 'dd_bhakti_alarms_updated';

const DAY_LABELS = [
  { id: 0, hi: 'रवि', en: 'S' },
  { id: 1, hi: 'सोम', en: 'M' },
  { id: 2, hi: 'मंगल', en: 'T' },
  { id: 3, hi: 'बुध', en: 'W' },
  { id: 4, hi: 'गुरु', en: 'T' },
  { id: 5, hi: 'शुक्र', en: 'F' },
  { id: 6, hi: 'शनि', en: 'S' },
];

export function loadSavedAlarms(): BhaktiAlarmItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BhaktiAlarmItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAlarms(items: BhaktiAlarmItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(ALARMS_EVENT));
  } catch {
    // ignore storage errors
  }
}

function format12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

/* ==================== GLOBAL BACKGROUND ALARM WATCHER ==================== */
export function GlobalAlarmWatcher() {
  const { lang, t } = useAppLanguage();
  const [ringing, setRinging] = useState<BhaktiAlarmItem | null>(null);
  const lastFiredRef = useRef<string>('');
  const soundRef = useRef<RunningSoundHandle | null>(null);
  const mp3Ref = useRef<HTMLAudioElement | null>(null);
  const snoozeTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const check = () => {
      const alarms = loadSavedAlarms().filter((a) => a.enabled);
      if (alarms.length === 0) return;

      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const curTime = `${hh}:${mm}`;
      const day = now.getDay();
      const stamp = `${now.toDateString()}-${curTime}`;

      if (lastFiredRef.current === stamp) return;

      const match = alarms.find((a) => {
        if (a.time !== curTime) return false;
        if (a.repeatDaily || a.days.length === 0) return true;
        return a.days.includes(day);
      });

      if (match) {
        lastFiredRef.current = stamp;
        setRinging(match);
        // Disable one-time alarm automatically
        if (!match.repeatDaily && match.days.length === 0) {
          saveAlarms(
            loadSavedAlarms().map((x) => (x.id === match.id ? { ...x, enabled: false } : x))
          );
        }
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(match.label || 'Bhakti Alarm', {
              body: `${format12h(match.time)} — Tap to stop or snooze.`,
              icon: '/assets/darshandhana-logo-512.png?v=2',
            });
          }
        } catch {
          // ignore
        }
      }
    };

    const id = window.setInterval(check, 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const stopAll = () => {
      soundRef.current?.stop();
      soundRef.current = null;
      if (mp3Ref.current) {
        mp3Ref.current.pause();
        mp3Ref.current.currentTime = 0;
        mp3Ref.current = null;
      }
    };
    if (!ringing) {
      stopAll();
      return;
    }
    stopAll();
    if (ringing.audioUrl) {
      const audio = new Audio(ringing.audioUrl);
      audio.loop = true;
      audio.volume = 0.9;
      audio.play().catch(() => {
        // Automatic offline fallback to Bhakti Dhun if MP3 fails or offline
        soundRef.current = startBhaktiSoundLoop(ringing.soundId, 0.85);
      });
      mp3Ref.current = audio;
    } else {
      soundRef.current = startBhaktiSoundLoop(ringing.soundId, 0.85);
    }
    return stopAll;
  }, [ringing]);

  useEffect(() => {
    return () => {
      if (snoozeTimeoutRef.current) window.clearTimeout(snoozeTimeoutRef.current);
    };
  }, []);

  if (!ringing) return null;

  const bhajan = ringing.bhajanId
    ? PUBLIC_DOMAIN_BHAJANS.find((b) => b.id === ringing.bhajanId)
    : undefined;
  const soundMeta = BHAKTI_SOUNDS.find((s) => s.id === ringing.soundId);

  const handleStop = () => {
    soundRef.current?.stop();
    soundRef.current = null;
    if (mp3Ref.current) {
      mp3Ref.current.pause();
      mp3Ref.current.currentTime = 0;
      mp3Ref.current = null;
    }
    setRinging(null);
  };

  const handleSnooze = () => {
    const alarmCopy = ringing;
    handleStop();
    if (snoozeTimeoutRef.current) window.clearTimeout(snoozeTimeoutRef.current);
    snoozeTimeoutRef.current = window.setTimeout(() => {
      setRinging(alarmCopy);
    }, 5 * 60 * 1000);
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[9999] bg-gradient-to-br from-[#2B030F] via-[#5B1A0D] to-[#064E3B] text-white flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-white/10 backdrop-blur-md border-2 border-amber-300/70 p-6 text-center space-y-4 shadow-2xl">
        <div className="w-20 h-20 rounded-full bg-amber-400 text-[#4C0519] flex items-center justify-center mx-auto animate-bounce shadow-xl">
          <BellRing className="w-10 h-10" />
        </div>
        <div className="font-mono-num text-4xl font-black text-amber-300">
          {format12h(ringing.time)}
        </div>
        <h2 className="font-display text-xl font-black">
          {ringing.label || t('भक्ति अलार्म बज रहा है', 'Bhakti Alarm Ringing')}
        </h2>
        {(ringing.audioTitle || soundMeta) && (
          <div className="text-xs font-bold text-amber-100">
            {ringing.audioTitle
              ? t(`भक्ति ट्रैक: ${ringing.audioTitle}`, `Bhakti Track: ${ringing.audioTitle}`)
              : soundMeta
                ? t(`ध्वनि: ${soundMeta.nameHi}`, `Sound: ${soundMeta.nameEn}`)
                : null}
          </div>
        )}
        {bhajan && (
          <div className="rounded-2xl bg-black/30 border border-amber-200/30 p-3.5 text-left max-h-44 overflow-y-auto">
            <div className="text-[11px] font-black text-amber-300 mb-1">
              {t(bhajan.titleHi, bhajan.titleEn)}
            </div>
            <p className="text-xs whitespace-pre-line leading-relaxed text-amber-50">
              {lang === 'en' ? bhajan.textEn : bhajan.textHi}
            </p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={handleSnooze}
            className="min-h-[48px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-[#3B0A18] text-sm font-black cursor-pointer"
          >
            {t('5 मिनट स्नूज़', 'Snooze 5 min')}
          </button>
          <button
            type="button"
            onClick={handleStop}
            className="min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black cursor-pointer"
          >
            {t('बंद करें (Stop)', 'Stop Alarm')}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== MAIN ALARM CLOCK VIEW ==================== */
interface AlarmClockViewProps {
  preset?: AlarmPresetSelection;
  onToast: (msg: string) => void;
}

export function AlarmClockView({
  preset,
  onToast,
}: AlarmClockViewProps) {
  const { t } = useAppLanguage();
  const [now, setNow] = useState(() => new Date());
  const [use24h, setUse24h] = useState(false);
  const [alarms, setAlarms] = useState<BhaktiAlarmItem[]>(() => loadSavedAlarms());

  // New alarm builder state
  const [time, setTime] = useState('06:00');
  const [label, setLabel] = useState('');
  const [soundId, setSoundId] = useState<BhaktiSoundId>(preset?.soundId || 'bell');
  const [selectedAudioUrl, setSelectedAudioUrl] = useState<string>(preset?.audioUrl || '');
  const [selectedAudioTitle, setSelectedAudioTitle] = useState<string>(preset?.audioTitle || '');
  const [bhajanId, setBhajanId] = useState<string>(preset?.bhajanId || 'gayatri');
  const [repeatDaily, setRepeatDaily] = useState(true);
  const [days, setDays] = useState<number[]>([]);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [liveTracks, setLiveTracks] = useState<SongItem[]>([]);
  const previewRef = useRef<RunningSoundHandle | null>(null);
  const previewMp3Ref = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!preset) return;
    setSoundId(preset.soundId);
    setSelectedAudioUrl(preset.audioUrl || '');
    setSelectedAudioTitle(preset.audioTitle || '');
    if (preset.bhajanId) setBhajanId(preset.bhajanId);
  }, [preset]);

  useEffect(() => {
    let active = true;
    void searchLiveSongs({ mood: 'bhakti' }).then((res) => {
      if (active) setLiveTracks(res.songs.filter((s) => Boolean(s.audioUrl)).slice(0, 10));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    const sync = () => setAlarms(loadSavedAlarms());
    window.addEventListener(ALARMS_EVENT, sync);
    return () => window.removeEventListener(ALARMS_EVENT, sync);
  }, []);

  useEffect(() => {
    return () => {
      previewRef.current?.stop();
      if (previewMp3Ref.current) {
        previewMp3Ref.current.pause();
        previewMp3Ref.current = null;
      }
    };
  }, []);

  const toggleDay = (dayId: number) => {
    setRepeatDaily(false);
    setDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId].sort()
    );
  };

  const stopPreview = () => {
    previewRef.current?.stop();
    previewRef.current = null;
    if (previewMp3Ref.current) {
      previewMp3Ref.current.pause();
      previewMp3Ref.current.currentTime = 0;
      previewMp3Ref.current = null;
    }
    setPreviewPlaying(false);
  };

  const togglePreview = () => {
    if (previewPlaying) {
      stopPreview();
      return;
    }
    stopPreview();
    if (selectedAudioUrl) {
      const a = new Audio(selectedAudioUrl);
      a.volume = 0.75;
      a.loop = true;
      a.play().catch(() => {
        previewRef.current = startBhaktiSoundLoop(soundId, 0.7);
      });
      previewMp3Ref.current = a;
    } else {
      previewRef.current = startBhaktiSoundLoop(soundId, 0.7);
    }
    setPreviewPlaying(true);
  };

  const handleAddAlarm = () => {
    if (!time) return;
    const item: BhaktiAlarmItem = {
      id: `alm-${Date.now().toString(36)}`,
      time,
      label: label.trim() || t('सुबह का भक्ति अलार्म', 'Morning Bhakti Alarm'),
      soundId,
      audioUrl: selectedAudioUrl || undefined,
      audioTitle: selectedAudioTitle || undefined,
      bhajanId: bhajanId || undefined,
      days,
      repeatDaily,
      enabled: true,
    };
    const next = [item, ...alarms];
    setAlarms(next);
    saveAlarms(next);
    setLabel('');
    playSingleBhaktiChime(soundId, 0.5);
    onToast(t(`अलार्म सेट हो गया: ${format12h(time)}`, `Alarm set for ${format12h(time)}`));
  };

  const toggleAlarm = (id: string) => {
    const next = alarms.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
    setAlarms(next);
    saveAlarms(next);
  };

  const deleteAlarm = (id: string) => {
    const next = alarms.filter((a) => a.id !== id);
    setAlarms(next);
    saveAlarms(next);
  };

  const hrs = now.getHours();
  const mins = now.getMinutes();
  const secs = now.getSeconds();
  const hourDeg = ((hrs % 12) + mins / 60) * 30;
  const minDeg = (mins + secs / 60) * 6;
  const secDeg = secs * 6;

  const digitalStr = use24h
    ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    : `${String(hrs % 12 === 0 ? 12 : hrs % 12).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} ${hrs >= 12 ? 'PM' : 'AM'}`;

  return (
    <div className="space-y-5">
      {/* Live Analog + Digital Clock */}
      <section className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#4C0519] text-white p-5 sm:p-6 shadow-md flex flex-col sm:flex-row items-center justify-between gap-5">
        <div className="relative w-32 h-32 rounded-full bg-white/10 border-4 border-amber-300/80 shadow-inner shrink-0 flex items-center justify-center">
          {/* Clock center dot */}
          <span className="w-2.5 h-2.5 rounded-full bg-amber-300 z-20" />
          {/* Hour hand */}
          <span
            className="absolute bottom-1/2 left-1/2 -ml-[2px] w-1 h-8 bg-white rounded-full origin-bottom"
            style={{ transform: `rotate(${hourDeg}deg)` }}
          />
          {/* Minute hand */}
          <span
            className="absolute bottom-1/2 left-1/2 -ml-[1.5px] w-[3px] h-11 bg-amber-200 rounded-full origin-bottom"
            style={{ transform: `rotate(${minDeg}deg)` }}
          />
          {/* Second hand */}
          <span
            className="absolute bottom-1/2 left-1/2 -ml-[1px] w-[2px] h-12 bg-rose-400 rounded-full origin-bottom"
            style={{ transform: `rotate(${secDeg}deg)` }}
          />
          <span className="absolute top-1.5 text-[9px] font-black text-amber-200">12</span>
          <span className="absolute bottom-1.5 text-[9px] font-black text-amber-200">6</span>
          <span className="absolute right-2 text-[9px] font-black text-amber-200">3</span>
          <span className="absolute left-2 text-[9px] font-black text-amber-200">9</span>
        </div>

        <div className="text-center sm:text-left space-y-1.5 flex-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-200">
            <AlarmClock className="w-4 h-4" />
            <span>{t('लाइव अलार्म घड़ी (भक्ति ध्वनि के साथ)', 'Live Alarm Clock with Bhakti Sounds')}</span>
          </div>
          <div className="font-mono-num text-3xl sm:text-5xl font-black tracking-tight">
            {digitalStr}
          </div>
          <div className="text-xs font-semibold text-emerald-100">
            {now.toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setUse24h((v) => !v)}
          className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold cursor-pointer shrink-0"
        >
          {use24h ? '12h Mode' : '24h Mode'}
        </button>
      </section>

      {/* Create Alarm Card */}
      <section className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-4">
        <h3 className="font-display text-base sm:text-lg font-black text-[#0F172A]">
          {t('नया अलार्म सेट करें', 'Set a New Alarm')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-xs font-extrabold text-slate-800 space-y-1">
            <span>{t('समय चुनें (Time)', 'Alarm Time')}</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full h-12 px-3 rounded-xl border border-emerald-300 bg-emerald-50/40 font-mono-num text-lg font-black text-[#065F46]"
            />
          </label>
          <label className="block text-xs font-extrabold text-slate-800 space-y-1">
            <span>{t('अलार्म नाम (Label)', 'Alarm Name')}</span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t('जैसे: सुबह आरती / उठना / पढ़ाई', 'e.g. Morning Aarti / Wake Up')}
              className="w-full h-12 px-3 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </label>
        </div>

        {/* Ringtone Selector using ALL Bhakti Sounds + Real Free MP3 Tracks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-xs font-extrabold text-slate-800 space-y-1">
            <span>{t('अलार्म ध्वनि / कॉपीराइट-फ्री भजन MP3 चुनें', 'Select Ringtone / Free Bhakti MP3')}</span>
            <div className="flex gap-2">
              <select
                value={selectedAudioUrl ? `mp3::${selectedAudioUrl}` : `dhun::${soundId}`}
                onChange={(e) => {
                  stopPreview();
                  const val = e.target.value;
                  if (val.startsWith('mp3::')) {
                    const url = val.slice(5);
                    const tr = liveTracks.find((x) => x.audioUrl === url);
                    setSelectedAudioUrl(url);
                    setSelectedAudioTitle(tr?.title || 'Bhakti Track');
                  } else {
                    setSelectedAudioUrl('');
                    setSelectedAudioTitle('');
                    setSoundId(val.slice(6) as BhaktiSoundId);
                  }
                }}
                className="flex-1 h-11 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold min-w-0"
              >
                <optgroup label={t('ऑफलाइन भक्ति धुन (हमेशा चलेगा)', 'Offline Bhakti Tones')}>
                  {BHAKTI_SOUNDS.map((s) => (
                    <option key={s.id} value={`dhun::${s.id}`}>
                      {t(`${s.nameHi} (${s.nameEn})`, s.nameEn)}
                    </option>
                  ))}
                </optgroup>
                {liveTracks.length > 0 && (
                  <optgroup label={t('कॉपीराइट-फ्री भक्ति MP3 ट्रैक', 'Copyright-Free Bhakti MP3 Tracks')}>
                    {liveTracks.map((tr) => (
                      <option key={tr.id} value={`mp3::${tr.audioUrl}`}>
                        {tr.title}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <button
                type="button"
                onClick={togglePreview}
                className={`px-3 h-11 rounded-xl text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer ${
                  previewPlaying ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}
              >
                {previewPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-4 h-4" />}
                <span>{previewPlaying ? t('रोकें', 'Stop') : t('सुनें', 'Test')}</span>
              </button>
            </div>
            {selectedAudioTitle && (
              <span className="block text-[10px] font-bold text-[#047857] truncate">
                ✓ {selectedAudioTitle}
              </span>
            )}
          </label>

          <label className="block text-xs font-extrabold text-slate-800 space-y-1">
            <span>{t('जागते समय स्क्रीन पर मंत्र/आरती दिखाएं', 'Show Mantra / Aarti on Alarm')}</span>
            <select
              value={bhajanId}
              onChange={(e) => setBhajanId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="">{t('केवल ध्वनि (No text)', 'Sound Only')}</option>
              {PUBLIC_DOMAIN_BHAJANS.map((b) => (
                <option key={b.id} value={b.id}>
                  {t(b.titleHi, b.titleEn)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Repeat Days */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-800">
              {t('दोहराएं (Repeat)', 'Repeat')}
            </span>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#065F46] cursor-pointer">
              <input
                type="checkbox"
                checked={repeatDaily}
                onChange={(e) => {
                  setRepeatDaily(e.target.checked);
                  if (e.target.checked) setDays([]);
                }}
                className="w-4 h-4 accent-[#047857]"
              />
              <span>{t('हर रोज़ (Daily)', 'Every Day')}</span>
            </label>
          </div>
          <div className="flex gap-1.5">
            {DAY_LABELS.map((d) => {
              const active = !repeatDaily && days.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDay(d.id)}
                  className={`flex-1 min-h-[38px] rounded-xl text-[11px] font-black border cursor-pointer ${
                    active
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {t(d.hi, d.en)}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddAlarm}
          className="w-full min-h-[48px] rounded-2xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('अलार्म सेव करें (Save Alarm)', 'Save Alarm')}</span>
        </button>

        <p className="text-[11px] font-medium text-slate-500 text-center">
          {t(
            'नोट: अलार्म आपके अपने फ़ोन/ब्राउज़र में सेव होता है (0 KB सर्वर स्टोरेज)। तय समय पर बजने के लिए ऐप/टैब खुला रखें।',
            'Saved locally in your browser (0 KB server storage). Keep the app/tab open for live alarm ringing.'
          )}
        </p>
      </section>

      {/* Saved Alarms List */}
      <section className="rounded-3xl bg-white border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-black text-[#0F172A]">
            {t(`मेरे अलार्म (${alarms.length})`, `Saved Alarms (${alarms.length})`)}
          </h3>
        </div>

        {alarms.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-xs font-bold text-slate-500">
            {t('अभी कोई अलार्म नहीं है — ऊपर से अपना पहला भक्ति अलार्म सेट करें।', 'No alarms yet — add your first Bhakti Alarm above.')}
          </div>
        ) : (
          <div className="space-y-2.5">
            {alarms.map((alm) => {
              const sMeta = BHAKTI_SOUNDS.find((s) => s.id === alm.soundId);
              const bMeta = alm.bhajanId
                ? PUBLIC_DOMAIN_BHAJANS.find((b) => b.id === alm.bhajanId)
                : undefined;
              return (
                <div
                  key={alm.id}
                  className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                    alm.enabled
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-slate-50 border-slate-200 opacity-75'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-mono-num text-xl font-black text-[#0F172A]">
                      {use24h ? alm.time : format12h(alm.time)}
                    </div>
                    <div className="text-xs font-extrabold text-[#065F46] truncate">
                      {alm.label}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 truncate">
                      {alm.audioTitle
                        ? alm.audioTitle
                        : sMeta
                          ? t(sMeta.nameHi, sMeta.nameEn)
                          : alm.soundId}
                      {bMeta ? ` • ${t(bMeta.titleHi, bMeta.titleEn)}` : ''}
                      {' • '}
                      {alm.repeatDaily
                        ? t('रोज़', 'Daily')
                        : alm.days.length > 0
                          ? alm.days.map((d) => t(DAY_LABELS[d].hi, DAY_LABELS[d].en)).join(', ')
                          : t('1 बार', 'Once')}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => playSingleBhaktiChime(alm.soundId, 0.7)}
                      aria-label="Test alarm sound"
                      className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={alm.enabled}
                      onClick={() => toggleAlarm(alm.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                        alm.enabled ? 'bg-[#047857] text-white' : 'bg-slate-300 text-slate-700'
                      }`}
                    >
                      {alm.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAlarm(alm.id)}
                      aria-label="Delete alarm"
                      className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
