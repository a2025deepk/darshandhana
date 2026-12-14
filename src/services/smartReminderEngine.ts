import { SmartReminderItem, SmartReminderRepeat } from '../types';

export const SMART_REMINDERS_STORAGE_KEY = 'darshandhana_smart_reminders_v1';
export const SMART_REMINDER_PREFS_KEY = 'darshandhana_smart_reminder_prefs_v1';

export interface SmartReminderGlobalPrefs {
  masterNotificationOn: boolean;
  masterAlarmOn: boolean;
  masterVoiceOn: boolean;
}

export const DEFAULT_REMINDER_PREFS: SmartReminderGlobalPrefs = {
  masterNotificationOn: true,
  masterAlarmOn: true,
  masterVoiceOn: true,
};

export interface ReminderPreset {
  category: SmartReminderItem['category'];
  label: string;
  defaultTitle: string;
  defaultWarning: string;
  defaultRepeat: SmartReminderRepeat;
}

export const REMINDER_PRESETS: ReminderPreset[] = [
  {
    category: 'Dawai',
    label: 'Dawai (Medicine)',
    defaultTitle: 'Dawai Khane ka Samay',
    defaultWarning: 'Time ho gaya! Dawai kha lo, der mat karo.',
    defaultRepeat: 'daily',
  },
  {
    category: 'Meeting',
    label: 'Meeting',
    defaultTitle: 'Important Meeting',
    defaultWarning: 'Time ho gaya! Aapki meeting shuru hone wali hai, taiyar ho jao.',
    defaultRepeat: 'once',
  },
  {
    category: 'Pani Peena',
    label: 'Pani Peena',
    defaultTitle: 'Pani Peene ka Reminder',
    defaultWarning: 'Time ho gaya! Ek glass taaza pani pi lo.',
    defaultRepeat: 'daily',
  },
  {
    category: 'Exercise',
    label: 'Exercise / Yoga',
    defaultTitle: 'Subah Walk & Yoga',
    defaultWarning: 'Time ho gaya! Exercise aur walk shuru karo.',
    defaultRepeat: 'daily',
  },
  {
    category: 'Bill / Payment',
    label: 'Bill / Payment',
    defaultTitle: 'Electricity / Mobile Bill',
    defaultWarning: 'Warning! Bill jama karne ka time ho gaya hai.',
    defaultRepeat: 'weekly',
  },
  {
    category: 'Study',
    label: 'Padhai / Class',
    defaultTitle: 'Study & Revision Time',
    defaultWarning: 'Time ho gaya! Padhai aur revision shuru karo.',
    defaultRepeat: 'daily',
  },
  {
    category: 'Custom',
    label: 'Apna Kaam',
    defaultTitle: '',
    defaultWarning: '',
    defaultRepeat: 'once',
  },
];

export function formatLocalDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatLocalTimeInput(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

export function getReminderTriggerMs(dateStr: string, timeStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) {
    return Date.now() + 60_000;
  }
  return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
}

export function buildTriggerKey(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}`;
}

export function advanceReminderForRepeat(item: SmartReminderItem): SmartReminderItem {
  if (item.repeat === 'once') {
    return {
      ...item,
      completed: true,
      enabled: false,
      updatedAtMs: Date.now(),
    };
  }

  const baseMs = getReminderTriggerMs(item.date, item.time);
  const stepDays = item.repeat === 'daily' ? 1 : 7;
  const nextDate = new Date(baseMs);
  const now = Date.now();
  do {
    nextDate.setDate(nextDate.getDate() + stepDays);
  } while (nextDate.getTime() <= now);

  return {
    ...item,
    date: formatLocalDateInput(nextDate),
    completed: false,
    enabled: true,
    updatedAtMs: Date.now(),
  };
}

export function snoozeReminderByMinutes(item: SmartReminderItem, minutes = 5): SmartReminderItem {
  const target = new Date(Date.now() + minutes * 60_000);
  return {
    ...item,
    date: formatLocalDateInput(target),
    time: formatLocalTimeInput(target),
    completed: false,
    enabled: true,
    lastTriggeredKey: undefined,
    updatedAtMs: Date.now(),
  };
}

export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  const today = new Date();
  const isToday =
    dt.getFullYear() === today.getFullYear() &&
    dt.getMonth() === today.getMonth() &&
    dt.getDate() === today.getDate();

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow =
    dt.getFullYear() === tomorrow.getFullYear() &&
    dt.getMonth() === tomorrow.getMonth() &&
    dt.getDate() === tomorrow.getDate();

  const formatted = dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  if (isToday) return `Today (${formatted})`;
  if (isTomorrow) return `Tomorrow (${formatted})`;
  return formatted;
}

export function formatDisplayTime12h(timeStr: string): string {
  const [hh, mm] = timeStr.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return timeStr;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${suffix}`;
}

export function formatCountdownLabel(dateStr: string, timeStr: string, nowMs: number): string {
  const diff = getReminderTriggerMs(dateStr, timeStr) - nowMs;
  if (diff <= 0) return 'Time Ho Gaya!';
  const totalMins = Math.ceil(diff / 60_000);
  if (totalMins < 60) return `${totalMins} min baaki`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs < 24) return mins > 0 ? `${hrs}h ${mins}m baaki` : `${hrs}h baaki`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return remHrs > 0 ? `${days}d ${remHrs}h baaki` : `${days} din baaki`;
}

export function formatRepeatLabel(repeat: SmartReminderRepeat): string {
  if (repeat === 'daily') return 'Roz (Daily)';
  if (repeat === 'weekly') return 'Har Hafte (Weekly)';
  return 'Ek Baar (Once)';
}

export function getDefaultStarterReminders(): SmartReminderItem[] {
  const now = new Date();
  const today = formatLocalDateInput(now);
  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = formatLocalDateInput(tomorrowDate);

  return [
    {
      id: 'rem-sample-dawai',
      title: 'Dawai Khane ka Samay',
      category: 'Dawai',
      date: tomorrow,
      time: '09:00',
      repeat: 'daily',
      warningMessage: 'Time ho gaya! Subah ki Dawai kha lo.',
      alarmEnabled: true,
      notificationEnabled: true,
      voiceAlertEnabled: true,
      enabled: true,
      completed: false,
      createdAtMs: Date.now() - 3000,
      updatedAtMs: Date.now() - 3000,
    },
    {
      id: 'rem-sample-pani',
      title: 'Pani Peena (Hydration)',
      category: 'Pani Peena',
      date: today,
      time: '18:00',
      repeat: 'daily',
      warningMessage: 'Time ho gaya! Ek glass pani pi lo.',
      alarmEnabled: true,
      notificationEnabled: true,
      voiceAlertEnabled: true,
      enabled: true,
      completed: false,
      createdAtMs: Date.now() - 2000,
      updatedAtMs: Date.now() - 2000,
    },
    {
      id: 'rem-sample-meeting',
      title: 'Weekly Team Meeting',
      category: 'Meeting',
      date: tomorrow,
      time: '11:00',
      repeat: 'weekly',
      warningMessage: 'Warning! Time ho gaya, Meeting join karo.',
      alarmEnabled: true,
      notificationEnabled: true,
      voiceAlertEnabled: true,
      enabled: true,
      completed: false,
      createdAtMs: Date.now() - 1000,
      updatedAtMs: Date.now() - 1000,
    },
  ];
}

export function loadSmartReminders(): SmartReminderItem[] {
  try {
    const raw = window.localStorage.getItem(SMART_REMINDERS_STORAGE_KEY);
    if (!raw) return getDefaultStarterReminders();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SmartReminderItem[]) : getDefaultStarterReminders();
  } catch {
    return getDefaultStarterReminders();
  }
}

export function saveSmartReminders(items: SmartReminderItem[]): void {
  try {
    window.localStorage.setItem(SMART_REMINDERS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadReminderPrefs(): SmartReminderGlobalPrefs {
  try {
    const raw = window.localStorage.getItem(SMART_REMINDER_PREFS_KEY);
    if (!raw) return DEFAULT_REMINDER_PREFS;
    return { ...DEFAULT_REMINDER_PREFS, ...(JSON.parse(raw) as Partial<SmartReminderGlobalPrefs>) };
  } catch {
    return DEFAULT_REMINDER_PREFS;
  }
}

export function saveReminderPrefs(prefs: SmartReminderGlobalPrefs): void {
  try {
    window.localStorage.setItem(SMART_REMINDER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

// --- Zero-Dependency Web Audio Warning Alarm & Hindi Voice Alert Controller ---
let activeAlarmTimer: number | null = null;
let activeAudioCtx: AudioContext | null = null;

function playSingleWarningPulse() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!activeAudioCtx || activeAudioCtx.state === 'closed') {
      activeAudioCtx = new AudioCtx();
    }
    if (activeAudioCtx.state === 'suspended') {
      void activeAudioCtx.resume();
    }
    const ctx = activeAudioCtx;
    const now = ctx.currentTime;
    // Urgent 3-beep warning alarm cadence (A5 -> D6 -> A5)
    const tones = [
      { freq: 880, offset: 0, dur: 0.18 },
      { freq: 1174.66, offset: 0.22, dur: 0.18 },
      { freq: 880, offset: 0.44, dur: 0.22 },
      { freq: 1174.66, offset: 0.72, dur: 0.28 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(t.freq, now + t.offset);
      gain.gain.setValueAtTime(0.001, now + t.offset);
      gain.gain.exponentialRampToValueAtTime(0.24, now + t.offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.offset + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.offset);
      osc.stop(now + t.offset + t.dur + 0.02);
    }
  } catch {
    // AudioContext may require a prior gesture
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([260, 100, 260, 100, 320]);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

export function startWarningAlarmLoop(voiceText?: string): void {
  stopWarningAlarmLoop();
  playSingleWarningPulse();
  activeAlarmTimer = window.setInterval(() => {
    playSingleWarningPulse();
  }, 2400);

  if (voiceText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(voiceText);
      utter.lang = 'hi-IN';
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore TTS errors
    }
  }
}

export function stopWarningAlarmLoop(): void {
  if (activeAlarmTimer !== null) {
    window.clearInterval(activeAlarmTimer);
    activeAlarmTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}
