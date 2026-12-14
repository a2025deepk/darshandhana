import {
  AlarmClock,
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  Repeat,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { SystemNotifPermission } from '../services/pushNotifications';
import {
  formatCountdownLabel,
  formatDisplayDate,
  formatDisplayTime12h,
  formatLocalDateInput,
  formatLocalTimeInput,
  formatRepeatLabel,
  getReminderTriggerMs,
  REMINDER_PRESETS,
  SmartReminderGlobalPrefs,
} from '../services/smartReminderEngine';
import { SmartReminderItem, SmartReminderRepeat } from '../types';

export interface SmartReminderDraft {
  id?: string;
  title: string;
  category: SmartReminderItem['category'];
  date: string;
  time: string;
  repeat: SmartReminderRepeat;
  warningMessage: string;
  alarmEnabled: boolean;
  notificationEnabled: boolean;
  voiceAlertEnabled: boolean;
  enabled: boolean;
}

interface SmartReminderViewProps {
  reminders: SmartReminderItem[];
  prefs: SmartReminderGlobalPrefs;
  notifPermission: SystemNotifPermission;
  onSaveReminder: (draft: SmartReminderDraft) => void;
  onDeleteReminder: (id: string) => void;
  onToggleReminderEnabled: (id: string) => void;
  onCompleteReminder: (id: string) => void;
  onTestReminder: (item: SmartReminderItem) => void;
  onUpdatePrefs: (next: Partial<SmartReminderGlobalPrefs>) => void;
  onRequestOutsideNotifPermission: () => void;
  onToast?: (msg: string) => void;
}

type ListFilter = 'all' | 'active' | 'repeating' | 'completed';

function createInitialDraft(minutesAhead = 5): SmartReminderDraft {
  const target = new Date(Date.now() + minutesAhead * 60_000);
  return {
    title: '',
    category: 'Dawai',
    date: formatLocalDateInput(target),
    time: formatLocalTimeInput(target),
    repeat: 'daily',
    warningMessage: 'Time ho gaya! Dawai kha lo, der mat karo.',
    alarmEnabled: true,
    notificationEnabled: true,
    voiceAlertEnabled: true,
    enabled: true,
  };
}

export function SmartReminderView({
  reminders,
  prefs,
  notifPermission,
  onSaveReminder,
  onDeleteReminder,
  onToggleReminderEnabled,
  onCompleteReminder,
  onTestReminder,
  onUpdatePrefs,
  onRequestOutsideNotifPermission,
  onToast,
}: SmartReminderViewProps) {
  const [formOpen, setFormOpen] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SmartReminderDraft>(() => createInitialDraft(5));
  const [filter, setFilter] = useState<ListFilter>('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    const active = reminders.filter((r) => r.enabled && !r.completed).length;
    const repeating = reminders.filter((r) => r.repeat !== 'once').length;
    const completed = reminders.filter((r) => r.completed).length;
    return { total: reminders.length, active, repeating, completed };
  }, [reminders]);

  const sortedFilteredReminders = useMemo(() => {
    const list = reminders.filter((item) => {
      if (filter === 'active') return item.enabled && !item.completed;
      if (filter === 'repeating') return item.repeat !== 'once';
      if (filter === 'completed') return item.completed;
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
      return getReminderTriggerMs(a.date, a.time) - getReminderTriggerMs(b.date, b.time);
    });
  }, [reminders, filter]);

  const handleApplyPreset = (category: SmartReminderItem['category']) => {
    const preset = REMINDER_PRESETS.find((p) => p.category === category);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      category: preset.category,
      title: preset.defaultTitle || prev.title,
      warningMessage: preset.defaultWarning || prev.warningMessage,
      repeat: preset.defaultRepeat,
    }));
  };

  const handleQuickTimeOffset = (minutes: number) => {
    const target = new Date(Date.now() + minutes * 60_000);
    setDraft((prev) => ({
      ...prev,
      date: formatLocalDateInput(target),
      time: formatLocalTimeInput(target),
    }));
  };

  const handleStartNew = () => {
    setEditingId(null);
    setDraft(createInitialDraft(5));
    setFormOpen(true);
  };

  const handleStartEdit = (item: SmartReminderItem) => {
    setEditingId(item.id);
    setDraft({
      id: item.id,
      title: item.title,
      category: item.category,
      date: item.date,
      time: item.time,
      repeat: item.repeat,
      warningMessage: item.warningMessage,
      alarmEnabled: item.alarmEnabled,
      notificationEnabled: item.notificationEnabled,
      voiceAlertEnabled: item.voiceAlertEnabled,
      enabled: item.enabled,
    });
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      onToast?.('Pehle kaam ka naam likhein (jaise Dawai, Meeting, Pani peena).');
      return;
    }
    if (!draft.date || !draft.time) {
      onToast?.('Date aur Time dono select karein.');
      return;
    }
    const cleanWarning =
      draft.warningMessage.trim() || `Time ho gaya! ${cleanTitle} ka samay ho chuka hai.`;

    onSaveReminder({
      ...draft,
      id: editingId ?? undefined,
      title: cleanTitle,
      warningMessage: cleanWarning,
    });

    setEditingId(null);
    setDraft(createInitialDraft(10));
    setFormOpen(false);
  };

  const handleTriggerDemoAlert = () => {
    const sample: SmartReminderItem = reminders.find((r) => r.enabled && !r.completed) ?? {
      id: 'rem-test-preview',
      title: draft.title.trim() || 'Dawai Khane ka Samay',
      category: draft.category,
      date: draft.date,
      time: draft.time,
      repeat: draft.repeat,
      warningMessage: draft.warningMessage.trim() || 'Time ho gaya! Dawai kha lo.',
      alarmEnabled: true,
      notificationEnabled: true,
      voiceAlertEnabled: true,
      enabled: true,
      completed: false,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
    onTestReminder(sample);
  };

  const outsideNotifReady = notifPermission === 'granted' && prefs.masterNotificationOn;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4 pb-8 text-white">
      {/* Header & Master ON/OFF Control Panel */}
      <section className="rounded-2xl bg-[#111521] border border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <AlarmClock className="w-5 h-5 text-amber-400 shrink-0" />
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                Smart Reminder
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Bina kisi API key ke apna kaam, date aur time set karein — samay hone par Warning Alarm, Hindi Voice aur App ke bahar Notification aayega.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTriggerDemoAlert}
              className="min-h-[42px] px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Test Warning</span>
            </button>
            <button
              type="button"
              onClick={() => (formOpen && !editingId ? setFormOpen(false) : handleStartNew())}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Naya Reminder</span>
            </button>
          </div>
        </div>

        {/* Master ON/OFF Switches Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-white/10">
          {/* Master Notification ON/OFF */}
          <button
            type="button"
            onClick={() => {
              if (!prefs.masterNotificationOn && notifPermission !== 'granted') {
                onRequestOutsideNotifPermission();
              } else if (prefs.masterNotificationOn) {
                onUpdatePrefs({ masterNotificationOn: false });
              } else {
                onUpdatePrefs({ masterNotificationOn: true });
              }
            }}
            className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
              outsideNotifReady
                ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-100'
                : 'bg-[#171C2B] border-white/10 text-slate-300 hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {outsideNotifReady ? (
                <BellRing className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">Notification (Outside App)</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {notifPermission === 'denied'
                    ? 'Browser me blocked'
                    : notifPermission === 'granted'
                      ? prefs.masterNotificationOn
                        ? 'App ke bahar ON'
                        : 'Abhi OFF hai'
                      : 'Allow karne ke liye tap karein'}
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase shrink-0 ${
                outsideNotifReady
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {outsideNotifReady ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Master Warning Alarm ON/OFF */}
          <button
            type="button"
            onClick={() => onUpdatePrefs({ masterAlarmOn: !prefs.masterAlarmOn })}
            className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
              prefs.masterAlarmOn
                ? 'bg-amber-500/12 border-amber-400/35 text-amber-100'
                : 'bg-[#171C2B] border-white/10 text-slate-300 hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlarmClock
                className={`w-4 h-4 shrink-0 ${
                  prefs.masterAlarmOn ? 'text-amber-400' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">Warning Alarm Sound</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {prefs.masterAlarmOn ? 'Beep + Vibration ON' : 'Alarm sound mute hai'}
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase shrink-0 ${
                prefs.masterAlarmOn ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
              }`}
            >
              {prefs.masterAlarmOn ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Master Hindi Voice Warning ON/OFF */}
          <button
            type="button"
            onClick={() => onUpdatePrefs({ masterVoiceOn: !prefs.masterVoiceOn })}
            className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
              prefs.masterVoiceOn
                ? 'bg-rose-500/12 border-rose-400/35 text-rose-100'
                : 'bg-[#171C2B] border-white/10 text-slate-300 hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {prefs.masterVoiceOn ? (
                <Volume2 className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">Bolne Wala Warning</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {prefs.masterVoiceOn ? 'Message bol kar batayega' : 'Voice alert band hai'}
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase shrink-0 ${
                prefs.masterVoiceOn ? 'bg-rose-500 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              {prefs.masterVoiceOn ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Outside-App Permission Hint Bar when permission isn't granted yet */}
        {notifPermission !== 'granted' && (
          <div className="rounded-xl bg-[#1A2033] border border-amber-400/30 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-amber-100/90 leading-snug">
              App se bahar hone ke baad bhi phone screen par Warning Notification pane ke liye permission ON karein.
            </p>
            <button
              type="button"
              onClick={onRequestOutsideNotifPermission}
              className="min-h-[38px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Outside Notification ON Karein
            </button>
          </div>
        )}
      </section>

      {/* Add / Manual Update Reminder Form */}
      {formOpen && (
        <section className="rounded-2xl bg-[#111521] border border-white/10 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
              {editingId ? 'Reminder Manual Update Karein' : 'Naya Smart Reminder Set Karein'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              aria-label="Close form"
              className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Task Presets */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick Kaam Chunein (Dawai, Meeting, Pani Peena...)
            </label>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {REMINDER_PRESETS.map((preset) => {
                const selected = draft.category === preset.category;
                return (
                  <button
                    key={preset.category}
                    type="button"
                    onClick={() => handleApplyPreset(preset.category)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                      selected
                        ? 'bg-[#E11D48] border-[#FB7185] text-white'
                        : 'bg-[#171C2B] border-white/10 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Task Name */}
              <div className="space-y-1">
                <label
                  htmlFor="rem-title"
                  className="text-xs font-bold text-slate-200 block"
                >
                  Apna Kaam Likhein *
                </label>
                <input
                  id="rem-title"
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Jaise: Dawai khana, Meeting, Pani peena..."
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E17] border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {/* Warning Message */}
              <div className="space-y-1">
                <label
                  htmlFor="rem-warning"
                  className="text-xs font-bold text-slate-200 block"
                >
                  Warning Alert Message
                </label>
                <input
                  id="rem-warning"
                  type="text"
                  value={draft.warningMessage}
                  onChange={(e) => setDraft((p) => ({ ...p, warningMessage: e.target.value }))}
                  placeholder="Jaise: Time ho gaya! Dawai kha lo"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E17] border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* Date & Time + Quick Offset */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="rem-date" className="text-xs font-bold text-slate-200 block">
                  Date (Tarikh) *
                </label>
                <input
                  id="rem-date"
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl bg-[#0B0E17] border border-white/15 focus:border-amber-400 focus:outline-none text-sm font-mono-num text-white [color-scheme:dark]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="rem-time" className="text-xs font-bold text-slate-200 block">
                  Time (Samay) *
                </label>
                <input
                  id="rem-time"
                  type="time"
                  required
                  value={draft.time}
                  onChange={(e) => setDraft((p) => ({ ...p, time: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl bg-[#0B0E17] border border-white/15 focus:border-amber-400 focus:outline-none text-sm font-mono-num text-white [color-scheme:dark]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap mr-1">
                Quick Time:
              </span>
              {[
                { label: '+1 Min (Test)', mins: 1 },
                { label: '+5 Min', mins: 5 },
                { label: '+15 Min', mins: 15 },
                { label: '+30 Min', mins: 30 },
                { label: '+1 Hour', mins: 60 },
              ].map((opt) => (
                <button
                  key={opt.mins}
                  type="button"
                  onClick={() => handleQuickTimeOffset(opt.mins)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#171C2B] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Repeat Options: Ek Baar / Roz / Har Hafte */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-200 block">
                Repeat Option (Dobara Kab Baje)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'once', label: 'Ek Baar', sub: 'Once' },
                    { id: 'daily', label: 'Roz', sub: 'Daily' },
                    { id: 'weekly', label: 'Har Hafte', sub: 'Weekly' },
                  ] as Array<{ id: SmartReminderRepeat; label: string; sub: string }>
                ).map((opt) => {
                  const active = draft.repeat === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, repeat: opt.id }))}
                      className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-center cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-[#0B0E17] border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{opt.label}</div>
                      <div className="text-[10px] opacity-75">{opt.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-Reminder Alert Switches */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, alarmEnabled: !p.alarmEnabled }))}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  draft.alarmEnabled
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                    : 'bg-[#0B0E17] border-white/10 text-slate-400'
                }`}
              >
                <AlarmClock className="w-3.5 h-3.5" />
                <span>Alarm {draft.alarmEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, notificationEnabled: !p.notificationEnabled }))
                }
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  draft.notificationEnabled
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-[#0B0E17] border-white/10 text-slate-400'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Notification {draft.notificationEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, voiceAlertEnabled: !p.voiceAlertEnabled }))
                }
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  draft.voiceAlertEnabled
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    : 'bg-[#0B0E17] border-white/10 text-slate-400'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Voice {draft.voiceAlertEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>{editingId ? 'Manual Update Save Karein' : 'Reminder Save Karein'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setDraft(createInitialDraft(5));
                  }}
                  className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Full Reminders List with Date, Time, Countdown, Warning Message & Manual Update */}
      <section className="rounded-2xl bg-[#111521] border border-white/10 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
              Saare Reminders ({stats.total})
            </h2>
            <p className="text-xs text-slate-400 font-mono-num">
              {stats.active} Active · {stats.repeating} Repeat · {stats.completed} Done
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'active', label: `Active (${stats.active})` },
                { id: 'repeating', label: `Roz / Hafte (${stats.repeating})` },
                { id: 'completed', label: `Done (${stats.completed})` },
              ] as Array<{ id: ListFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  filter === tab.id
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-[#171C2B] text-slate-300 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {sortedFilteredReminders.length === 0 ? (
          <div className="rounded-xl bg-[#0B0E17] border border-white/10 p-6 text-center space-y-2">
            <p className="text-sm font-bold text-slate-200">Koi reminder nahi mila</p>
            <p className="text-xs text-slate-400">
              Upar &ldquo;Naya Reminder&rdquo; button dabakar Dawai, Meeting ya Pani peene ka reminder add karein.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10 border-t border-white/10">
            {sortedFilteredReminders.map((item) => {
              const countdown = item.completed
                ? 'Completed'
                : formatCountdownLabel(item.date, item.time, nowMs);
              const isOverdue =
                !item.completed && item.enabled && getReminderTriggerMs(item.date, item.time) <= nowMs;

              return (
                <article
                  key={item.id}
                  className={`py-3.5 first:pt-3 last:pb-1 space-y-2.5 transition-opacity ${
                    !item.enabled || item.completed ? 'opacity-65' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display text-sm sm:text-base font-extrabold text-white">
                          {item.title}
                        </h3>
                        <span className="text-[11px] font-bold text-slate-400">
                          · {item.category}
                        </span>
                      </div>

                      {/* Warning Message Preview */}
                      <p className="text-xs sm:text-sm text-amber-200/95 leading-snug flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{item.warningMessage}</span>
                      </p>

                      {/* Clean Unboxed Metadata: Date · Time · Repeat · Countdown */}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300 font-mono-num">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {formatDisplayDate(item.date)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 font-bold text-white">
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          {formatDisplayTime12h(item.time)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <Repeat className="w-3.5 h-3.5 text-slate-400" />
                          {formatRepeatLabel(item.repeat)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span
                          className={`font-extrabold ${
                            item.completed
                              ? 'text-emerald-400'
                              : isOverdue
                                ? 'text-rose-400'
                                : 'text-emerald-300'
                          }`}
                        >
                          {countdown}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400">
                        Alarm {item.alarmEnabled ? 'ON' : 'OFF'} · Notification{' '}
                        {item.notificationEnabled ? 'ON' : 'OFF'} · Voice{' '}
                        {item.voiceAlertEnabled ? 'ON' : 'OFF'}
                      </div>
                    </div>

                    {/* Individual ON / OFF Toggle */}
                    <button
                      type="button"
                      onClick={() => onToggleReminderEnabled(item.id)}
                      aria-label={item.enabled ? 'Turn reminder off' : 'Turn reminder on'}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                        item.enabled && !item.completed
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                          : 'bg-[#171C2B] border-white/15 text-slate-400'
                      }`}
                    >
                      {item.enabled && !item.completed ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {/* Action Controls: Update, Test Alert, Done, Delete */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#171C2B] hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Manual Update</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onTestReminder(item)}
                      className="min-h-[38px] px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>Test Alert</span>
                    </button>

                    {!item.completed && (
                      <button
                        type="button"
                        onClick={() => onCompleteReminder(item.id)}
                        className="min-h-[38px] px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-bold text-emerald-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{item.repeat === 'once' ? 'Done ✓' : 'Done (Next Set)'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteReminder(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="min-h-[38px] px-3 rounded-lg bg-rose-500/12 hover:bg-rose-500/25 border border-rose-400/25 text-xs font-bold text-rose-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Global High-Visibility Warning Alert Modal (renders over ANY tab in App)   */
/* -------------------------------------------------------------------------- */

interface ReminderWarningModalProps {
  reminder: SmartReminderItem | null;
  soundMuted: boolean;
  onStopAndDone: (id: string) => void;
  onSnooze: (id: string, minutes: number) => void;
  onMuteSound: () => void;
}

export function ReminderWarningModal({
  reminder,
  soundMuted,
  onStopAndDone,
  onSnooze,
  onMuteSound,
}: ReminderWarningModalProps) {
  if (!reminder) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="reminder-warning-title"
      className="fixed inset-0 z-[9990] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#141724] border-2 border-amber-400/80 shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden text-white">
        {/* Top Warning Header Strip */}
        <div className="bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#D97706] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-white shrink-0" />
            <span className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-white">
              WARNING · TIME HO GAYA!
            </span>
          </div>
          <span className="font-mono-num text-xs font-extrabold text-white/95 bg-black/25 px-2 py-0.5 rounded-md">
            {formatDisplayTime12h(reminder.time)}
          </span>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-amber-300">
              {reminder.category} · {formatRepeatLabel(reminder.repeat)} ·{' '}
              {formatDisplayDate(reminder.date)}
            </div>
            <h2
              id="reminder-warning-title"
              className="font-display text-xl sm:text-2xl font-black text-white leading-tight"
            >
              {reminder.title}
            </h2>
          </div>

          <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-3.5">
            <p className="text-sm sm:text-base font-extrabold text-amber-100 leading-snug">
              {reminder.warningMessage}
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onStopAndDone(reminder.id)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {reminder.repeat === 'once'
                  ? 'Stop Alarm & Done ✓'
                  : 'Stop Alarm & Agla Set Karein ✓'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSnooze(reminder.id, 5)}
                className="min-h-[44px] px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Clock className="w-4 h-4" />
                <span>Snooze 5 Min</span>
              </button>

              <button
                type="button"
                onClick={onMuteSound}
                className="min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{soundMuted ? 'Sound Muted' : 'Mute Alarm'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Compact Home -> All Showcase Strip for Smart Reminders                     */
/* -------------------------------------------------------------------------- */

interface AllSmartRemindersShowcaseProps {
  reminders: SmartReminderItem[];
  onOpenReminders: () => void;
}

export function AllSmartRemindersShowcase({
  reminders,
  onOpenReminders,
}: AllSmartRemindersShowcaseProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const upcoming = useMemo(
    () =>
      [...reminders]
        .filter((r) => r.enabled && !r.completed)
        .sort((a, b) => getReminderTriggerMs(a.date, a.time) - getReminderTriggerMs(b.date, b.time))
        .slice(0, 3),
    [reminders]
  );

  return (
    <section
      aria-label="Smart Reminders Preview"
      className="w-full bg-[#111521] border-y border-white/10 px-3 sm:px-4 py-3.5 text-white space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <AlarmClock className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="font-display text-sm sm:text-base font-extrabold truncate">
            Smart Reminder · Alarm & Warning
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenReminders}
          className="min-h-[34px] px-3 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open All →
        </button>
      </div>

      {upcoming.length === 0 ? (
        <button
          type="button"
          onClick={onOpenReminders}
          className="w-full rounded-xl bg-[#171C2B] hover:bg-white/10 border border-white/10 px-3.5 py-3 text-left flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="text-xs text-slate-300">
            Dawai, Meeting ya Pani peene ka reminder set karein — bina key ke Alarm + Notification.
          </span>
          <span className="text-xs font-extrabold text-amber-300 whitespace-nowrap">+ Set Now</span>
        </button>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {upcoming.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={onOpenReminders}
              className="rounded-xl bg-[#171C2B] hover:bg-white/10 border border-white/10 p-3 text-left space-y-1 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-extrabold text-white truncate">
                  {item.title}
                </span>
                <span className="font-mono-num text-[11px] font-extrabold text-amber-300 shrink-0">
                  {formatDisplayTime12h(item.time)}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">{item.warningMessage}</p>
              <div className="text-[10px] font-mono-num text-slate-400 truncate">
                {formatDisplayDate(item.date)} · {formatRepeatLabel(item.repeat)} ·{' '}
                <span className="text-emerald-300 font-bold">
                  {formatCountdownLabel(item.date, item.time, nowMs)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
