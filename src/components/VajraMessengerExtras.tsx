import {
  Bell,
  Briefcase,
  Camera,
  ChevronRight,
  Copy,
  Database,
  Download,
  Edit3,
  Folder,
  Gift,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Laptop,
  Lightbulb,
  LogOut,
  MessageCircle,
  MessageSquarePlus,
  MoreVertical,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsUp,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import vajraSetuLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
} from '../utils/copyrightGuard';
import { auditSamvadSafety } from '../utils/safetyGuard';

export interface VajraProfileData {
  displayName: string;
  handle: string;
  phone: string;
  bio: string;
  birthday: string;
  photoUrl: string;
  phoneConfirmed: boolean;
}

export interface VajraProfilePost {
  id: string;
  text: string;
  mediaType: 'text' | 'photo' | 'video';
  mediaUrl?: string;
  archived: boolean;
  status: 'approved' | 'rejected';
  likes: number;
  createdAtLabel: string;
  createdAtMs: number;
}

export type VajraThemeMode = 'navy' | 'obsidian' | 'light';

export interface VajraSettingsPrefs {
  theme: VajraThemeMode;
  autoDownloadMedia: boolean;
  lastSeenVisible: boolean;
  notifSound: boolean;
  notifBadges: boolean;
  powerSaving: boolean;
  folders: {
    all: boolean;
    channels: boolean;
    unread: boolean;
    subscribed: boolean;
  };
}

export interface VajraContactItem {
  id: string;
  name: string;
  phone: string;
  about?: string;
  avatarColor?: string;
  linkedUid?: string;
  updatedAtMs?: number;
}

const VAJRA_PROFILE_KEY = 'vajrasetu_profile_data_v1';
const VAJRA_PROFILE_POSTS_KEY = 'vajrasetu_profile_posts_v1';
const VAJRA_SETTINGS_KEY = 'vajrasetu_settings_prefs_v1';

export const DEFAULT_VAJRA_SETTINGS: VajraSettingsPrefs = {
  theme: 'navy',
  autoDownloadMedia: true,
  lastSeenVisible: true,
  notifSound: true,
  notifBadges: true,
  powerSaving: false,
  folders: {
    all: true,
    channels: true,
    unread: true,
    subscribed: true,
  },
};

export function loadVajraSettings(): VajraSettingsPrefs {
  try {
    const raw = window.localStorage.getItem(VAJRA_SETTINGS_KEY);
    if (!raw) return DEFAULT_VAJRA_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VajraSettingsPrefs>;
    return {
      ...DEFAULT_VAJRA_SETTINGS,
      ...parsed,
      folders: {
        ...DEFAULT_VAJRA_SETTINGS.folders,
        ...(parsed.folders || {}),
      },
    };
  } catch {
    return DEFAULT_VAJRA_SETTINGS;
  }
}

export function saveVajraSettings(prefs: VajraSettingsPrefs): void {
  try {
    window.localStorage.setItem(VAJRA_SETTINGS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota
  }
}

export function loadVajraProfile(fallbackName: string, fallbackHandle: string): VajraProfileData {
  const defaults: VajraProfileData = {
    displayName: fallbackName || 'VajraSetu Member',
    handle: fallbackHandle || '@vajramember',
    phone: '',
    bio: '100% Copyright-Free Indian Broadcast Network',
    birthday: '',
    photoUrl: '',
    phoneConfirmed: false,
  };
  try {
    const raw = window.localStorage.getItem(VAJRA_PROFILE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<VajraProfileData>;
    return {
      ...defaults,
      ...parsed,
      displayName: parsed.displayName?.trim() || defaults.displayName,
      handle: parsed.handle?.trim() || defaults.handle,
    };
  } catch {
    return defaults;
  }
}

export function saveVajraProfile(profile: VajraProfileData): void {
  try {
    window.localStorage.setItem(VAJRA_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota
  }
}

export function loadVajraProfilePosts(): VajraProfilePost[] {
  try {
    const raw = window.localStorage.getItem(VAJRA_PROFILE_POSTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as VajraProfilePost[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVajraProfilePosts(posts: VajraProfilePost[]): void {
  try {
    window.localStorage.setItem(VAJRA_PROFILE_POSTS_KEY, JSON.stringify(posts.slice(0, 60)));
  } catch {
    // ignore quota
  }
}

async function compressProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return reject(new Error('Empty file'));
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(raw);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85) || raw);
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = () => reject(new Error('Failed to read'));
    reader.readAsDataURL(file);
  });
}

function formatBirthdayWithAge(rawDate: string): string {
  if (!rawDate) return '';
  const dt = new Date(rawDate);
  if (Number.isNaN(dt.getTime())) return rawDate;
  const now = new Date();
  let age = now.getFullYear() - dt.getFullYear();
  const mDiff = now.getMonth() - dt.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < dt.getDate())) age -= 1;
  const label = dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return age >= 5 && age <= 120 ? `${label} (${age} years old)` : label;
}

/** Deterministic 25x25 stylized finder+data QR matrix from handle string */
function buildQrMatrix(seedStr: string): boolean[][] {
  const size = 25;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCore;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      const inCenterBadge = r >= 9 && r <= 15 && c >= 9 && c <= 15;
      if (inTopLeft || inTopRight || inBottomLeft || inCenterBadge) continue;
      hash ^= (r * 31 + c * 17) | 0;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> 3) & 1) === 1;
    }
  }
  return grid;
}

/* =========================================================================
   1. QR CODE MODAL (Copyright-Free VajraSetu Crest QR Card)
   ========================================================================= */
export function VajraQrCodeModal({
  open,
  handle,
  displayName,
  onClose,
  onToast,
}: {
  open: boolean;
  handle: string;
  displayName: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const { t } = useAppLanguage();
  const [cardTheme, setCardTheme] = useState<'gold' | 'emerald' | 'azure' | 'crimson'>('azure');
  if (!open) return null;

  const cleanHandle = (handle.startsWith('@') ? handle : `@${handle}`).toUpperCase();
  const internalDarshanId = `DarshanDhana · 3 · VajraSetu (${cleanHandle})`;
  const matrix = buildQrMatrix(cleanHandle);

  const palettes = {
    azure: { bg: '#0F172A', accent: '#0EA5E9', text: '#0284C7' },
    gold: { bg: '#1A040B', accent: '#D97706', text: '#B45309' },
    emerald: { bg: '#022C22', accent: '#059669', text: '#047857' },
    crimson: { bg: '#2D0312', accent: '#BE123C', text: '#9F1239' },
  }[cardTheme];

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${displayName} · ${internalDarshanId}`);
      onToast(
        t(
          `DarshanDhana ID कॉपी हो गया (${cleanHandle}) — केवल इसी ऐप में जुड़ेगा!`,
          `DarshanDhana VajraSetu ID copied (${cleanHandle}) — internal to DarshanDhana only!`
        )
      );
    } catch {
      onToast(internalDarshanId);
    }
  };

  const handleDownloadCard = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 760;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = palettes.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(70, 80, 500, 580, 40);
      ctx.fill();

      const cell = 15;
      const startX = 70 + (500 - 25 * cell) / 2;
      const startY = 125;
      ctx.fillStyle = palettes.accent;
      matrix.forEach((row, r) => {
        row.forEach((on, c) => {
          if (on) {
            ctx.beginPath();
            ctx.roundRect(startX + c * cell, startY + r * cell, cell - 2, cell - 2, 3);
            ctx.fill();
          }
        });
      });

      ctx.fillStyle = palettes.text;
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cleanHandle, 320, 570);

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('VajraSetu Royal Broadcast ID', 320, 610);

      const link = document.createElement('a');
      link.download = `vajrasetu-${cleanHandle.replace(/[^a-z0-9]/gi, '').toLowerCase()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      onToast(t('QR कार्ड डाउनलोड हो गया!', 'QR ID Card downloaded!'));
    } catch {
      onToast(t('QR डाउनलोड उपलब्ध नहीं है।', 'Could not export QR image.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9985] bg-black/80 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="VajraSetu QR Code"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close QR"
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => void handleCopyInvite()}
          className="min-h-[42px] px-4 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
        >
          <QrCode className="w-4 h-4 text-sky-300" />
          <span>{t('लिंक कॉपी / स्कैन', 'Copy / Share ID')}</span>
        </button>
      </div>

      {/* Center White QR Card */}
      <div className="max-w-xs w-full mx-auto rounded-3xl bg-white p-6 shadow-2xl text-center space-y-4">
        <div className="relative mx-auto w-56 h-56 flex items-center justify-center">
          <svg viewBox="0 0 250 250" className="w-full h-full">
            {matrix.map((row, r) =>
              row.map((on, c) =>
                on ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c * 10 + 1}
                    y={r * 10 + 1}
                    width={8}
                    height={8}
                    rx={2.5}
                    fill={palettes.accent}
                  />
                ) : null
              )
            )}
          </svg>
          <div className="absolute w-14 h-14 rounded-full bg-white p-1 shadow-md ring-2 ring-slate-100">
            <img
              src={vajraSetuLogo}
              alt="VajraSetu Crest"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        </div>

        <div className="space-y-0.5">
          <p
            style={{ color: palettes.text }}
            className="font-display text-lg font-black tracking-wide break-all"
          >
            {cleanHandle}
          </p>
          <p className="text-[11px] font-semibold text-slate-500">
            {t('केवल DarshanDhana ऐप से जुड़ा · 3 · VajraSetu QR', 'DarshanDhana Ecosystem Only · VajraSetu QR')}
          </p>
        </div>
      </div>

      {/* Bottom Theme & Action Bar */}
      <div className="flex items-center justify-between max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={() => void handleCopyInvite()}
          aria-label="Copy DarshanDhana VajraSetu ID"
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
        >
          <Copy className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15">
          {(
            [
              { id: 'azure', color: '#0EA5E9' },
              { id: 'gold', color: '#D97706' },
              { id: 'emerald', color: '#059669' },
              { id: 'crimson', color: '#BE123C' },
            ] as const
          ).map((sw) => (
            <button
              key={sw.id}
              type="button"
              onClick={() => setCardTheme(sw.id)}
              style={{ backgroundColor: sw.color }}
              aria-label={`QR theme ${sw.id}`}
              className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                cardTheme === sw.id ? 'ring-2 ring-white scale-110' : 'opacity-70'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleDownloadCard}
          aria-label="Download QR Card"
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
        >
          <Download className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
   2. CONTACTS VIEW (No Calls! Alphabetical Sorted Contacts + Invite Friends)
   ========================================================================= */
export function VajraContactsTab({
  isLight,
  contacts,
  currentUserName,
  currentUserHandle,
  isVerifiedMember,
  onSignIn,
  onAddContact,
  onDeleteContact,
  onMessageContact,
  onToast,
}: {
  isLight: boolean;
  contacts: VajraContactItem[];
  currentUserName: string;
  currentUserHandle: string;
  isVerifiedMember: boolean;
  onSignIn: () => void;
  onAddContact: (name: string, phone: string, about: string) => Promise<boolean>;
  onDeleteContact: (id: string) => void;
  onMessageContact: (contact: VajraContactItem) => void;
  onToast: (msg: string) => void;
}) {
  const { t } = useAppLanguage();
  const [searchQ, setSearchQ] = useState('');
  const [sortMode, setSortMode] = useState<'name' | 'recent'>('name');
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAbout, setNewAbout] = useState('');
  const [saving, setSaving] = useState(false);

  const surface = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#172230] border-white/10 text-slate-100';
  const muted = isLight ? 'text-slate-500' : 'text-slate-400';

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const list = contacts.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.about || '').toLowerCase().includes(q)
    );
    return [...list].sort((a, b) =>
      sortMode === 'name'
        ? a.name.localeCompare(b.name)
        : (b.updatedAtMs || 0) - (a.updatedAtMs || 0)
    );
  }, [contacts, searchQ, sortMode]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerifiedMember) {
      onSignIn();
      return;
    }
    setSaving(true);
    const ok = await onAddContact(newName, newPhone, newAbout);
    setSaving(false);
    if (ok) {
      setNewName('');
      setNewPhone('');
      setNewAbout('');
      setAddOpen(false);
    }
  };

  const handleInviteFriends = async () => {
    const internalText = t(
      `DarshanDhana · VajraSetu ID: ${currentUserHandle} (केवल DarshanDhana & Samvad के अंदर जुड़ें)`,
      `DarshanDhana · VajraSetu ID: ${currentUserHandle} (Connect strictly inside DarshanDhana & Samvad)`
    );
    try {
      await navigator.clipboard?.writeText(internalText);
      onToast(
        t(
          'आपका DarshanDhana ID कॉपी हो गया — VajraSetu केवल आपके DarshanDhana ऐप से जुड़ा है!',
          'DarshanDhana ID copied — VajraSetu connects only inside DarshanDhana!'
        )
      );
    } catch {
      onToast(internalText);
    }
  };

  return (
    <div className="space-y-3 pb-24">
      {/* Header Row */}
      <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${surface}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold">
            {t('कॉन्टैक्ट्स (Contacts)', 'Contacts')}
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSortMode((m) => (m === 'name' ? 'recent' : 'name'))}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              {sortMode === 'name' ? t('नाम के अनुसार (A-Z)', 'Sorted by name') : t('हालिया सक्रिय', 'By recent')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isVerifiedMember) {
                  onSignIn();
                  return;
                }
                setAddOpen((v) => !v);
              }}
              className="min-h-[38px] px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('नया जोड़ें', 'Add')}</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
          <input
            type="search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder={t('नाम या मोबाइल नंबर से खोजें...', 'Search contacts by name or phone...')}
            className={`w-full h-10 pl-9 pr-3 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
              isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#0F1722] text-white border border-white/10'
            }`}
          />
        </div>
      </div>

      {/* Add Contact Inline Drawer */}
      {addOpen && (
        <form onSubmit={(e) => void handleCreate(e)} className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-sky-400">
              {t('नया VajraSetu कॉन्टैक्ट सेव करें', 'Save New VajraSetu Contact')}
            </span>
            <button type="button" onClick={() => setAddOpen(false)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('पूरा नाम *', 'Full Name *')}
              className={`h-10 px-3 rounded-xl text-xs border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
              }`}
            />
            <input
              type="tel"
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder={t('मोबाइल नंबर *', 'Phone Number *')}
              className={`h-10 px-3 rounded-xl text-xs border font-mono-num ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
              }`}
            />
            <input
              type="text"
              value={newAbout}
              onChange={(e) => setNewAbout(e.target.value)}
              placeholder={t('नोट / शहर (वैकल्पिक)', 'Note / City (optional)')}
              className={`h-10 px-3 rounded-xl text-xs border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
              }`}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
          >
            {saving ? t('सेव हो रहा है...', 'Saving...') : t('कॉन्टैक्ट सेव करें', 'Save Contact')}
          </button>
        </form>
      )}

      {/* Quick Actions Card (Invite Friends + Channel Directory — NO Calling!) */}
      <div className={`rounded-2xl border divide-y ${isLight ? 'divide-slate-100' : 'divide-white/5'} ${surface}`}>
        <button
          type="button"
          onClick={() => void handleInviteFriends()}
          className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5 transition-colors cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold">{t('DarshanDhana में कॉपी / जोड़ें', 'Copy DarshanDhana Connect ID')}</div>
            <div className={`text-[11px] ${muted}`}>
              {t('केवल DarshanDhana & Samvad से जुड़ा (कोई बाहरी ऐप नहीं)', 'Internal to DarshanDhana & Samvad only (no external apps)')}
            </div>
          </div>
          <ChevronRight className={`w-4 h-4 ${muted}`} />
        </button>

        <div className="px-4 py-3 flex items-center gap-3.5">
          <span className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 font-bold text-xs">
            {currentUserName.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold truncate">{currentUserName}</div>
            <div className="text-[11px] font-semibold text-sky-400">
              {t('ऑनलाइन · ', 'online · ')}{currentUserHandle}
            </div>
          </div>
        </div>
      </div>

      {/* Contacts List */}
      <div className={`rounded-2xl border overflow-hidden ${surface}`}>
        <div className="px-4 py-2.5 text-xs font-bold text-sky-400 border-b border-white/10">
          {sortMode === 'name'
            ? t(`नाम के अनुसार (${filtered.length})`, `Sorted by name (${filtered.length})`)
            : t(`हाल के कॉन्टैक्ट्स (${filtered.length})`, `Recently added (${filtered.length})`)}
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-sky-400 mx-auto" />
            <p className="text-xs font-bold">
              {isVerifiedMember
                ? t('कोई सेव कॉन्टैक्ट नहीं मिला — ऊपर + Add से जोड़ें।', 'No saved contacts yet — tap Add above.')
                : t('सेव किए गए कॉन्टैक्ट्स देखने के लिए लॉगिन करें।', 'Sign in to view & sync your saved contacts.')}
            </p>
          </div>
        ) : (
          <div className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-white/5'}`}>
            {filtered.map((contact) => {
              const letter = contact.name.trim().charAt(0).toUpperCase() || '#';
              return (
                <div
                  key={contact.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className={`w-5 text-[11px] font-bold shrink-0 ${muted}`}>{letter}</span>
                    <span
                      style={{ backgroundColor: contact.avatarColor || '#0284C7' }}
                      className="w-10 h-10 rounded-full text-white font-display font-black text-xs flex items-center justify-center shrink-0"
                    >
                      {contact.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{contact.name}</div>
                      <div className={`text-[11px] truncate font-mono-num ${muted}`}>
                        {contact.phone}
                        {contact.about ? ` · ${contact.about}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMessageContact(contact)}
                      className="min-h-[36px] px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('चैट', 'Chat')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(contact.id)}
                      aria-label={`Delete ${contact.name}`}
                      className="w-9 h-9 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
   3. SETTINGS VIEW (Screenshots 1–4, 6–7 Adapted 100% Copyright-Free)
   ========================================================================= */
export function VajraSettingsTab({
  isLight,
  profile,
  settings,
  userEmail,
  onUpdateSettings,
  onUpdateProfile,
  onOpenQr,
  onOpenEditProfile,
  onOpenNotifications,
  onOpenGuide,
  onOpenRoyalCards,
  onSignOut,
  onToast,
}: {
  isLight: boolean;
  profile: VajraProfileData;
  settings: VajraSettingsPrefs;
  userEmail: string;
  onUpdateSettings: (next: VajraSettingsPrefs) => void;
  onUpdateProfile: (next: VajraProfileData) => void;
  onOpenQr: () => void;
  onOpenEditProfile: () => void;
  onOpenNotifications: () => void;
  onOpenGuide: () => void;
  onOpenRoyalCards: () => void;
  onSignOut?: () => void;
  onToast: (msg: string) => void;
}) {
  const { lang, setLang, t } = useAppLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [activeSheet, setActiveSheet] = useState<
    null | 'chat' | 'privacy' | 'data' | 'folders' | 'devices' | 'faq' | 'features'
  >(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const surface = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#172230] border-white/10 text-slate-100';
  const muted = isLight ? 'text-slate-500' : 'text-slate-400';
  const divider = isLight ? 'divide-slate-100' : 'divide-white/5';

  const handlePickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    const url = await compressProfilePhoto(file);
    onUpdateProfile({ ...profile, photoUrl: url });
    onToast(t('प्रोफ़ाइल फोटो अपडेट हो गई!', 'Profile photo updated!'));
    e.target.value = '';
  };

  const rowsGroup1 = [
    {
      id: 'account',
      icon: Users,
      iconBg: 'bg-sky-500',
      title: t('अकाउंट (Account)', 'Account'),
      subtitle: t('नंबर, @यूज़रनेम, बायो', 'Number, Username, Bio'),
      onClick: onOpenEditProfile,
    },
    {
      id: 'chat',
      icon: MessageCircle,
      iconBg: 'bg-amber-500',
      title: t('चैट व थीम सेटिंग्स (Chat Settings)', 'Chat Settings'),
      subtitle: t('वॉलपेपर, डार्क/लाइट मोड, थीम', 'Wallpaper, Dark/Navy/Light Mode'),
      onClick: () => setActiveSheet('chat'),
    },
    {
      id: 'privacy',
      icon: KeyRound,
      iconBg: 'bg-emerald-500',
      title: t('प्राइवेसी व सुरक्षा (Privacy & Security)', 'Privacy & Security'),
      subtitle: t('लास्ट सीन, सेफ्टी शील्ड, डिवाइस', 'Last Seen, Safety Shield, Devices'),
      onClick: () => setActiveSheet('privacy'),
    },
    {
      id: 'notifications',
      icon: Bell,
      iconBg: 'bg-rose-500',
      title: t('नोटिफिकेशन्स (Notifications)', 'Notifications'),
      subtitle: t('ध्वनि, चैनल अलर्ट्स, बैज', 'Sounds, Channel Alerts, Badges'),
      onClick: onOpenNotifications,
    },
    {
      id: 'data',
      icon: Database,
      iconBg: 'bg-blue-600',
      title: t('डेटा व स्टोरेज (Data and Storage)', 'Data and Storage'),
      subtitle: settings.autoDownloadMedia
        ? t('ऑटो-डाउनलोड चालू', 'Media Auto-Download ON')
        : t('ऑटो-डाउनलोड बंद', 'Wi-Fi / Manual Only'),
      onClick: () => setActiveSheet('data'),
    },
    {
      id: 'folders',
      icon: Folder,
      iconBg: 'bg-cyan-500',
      title: t('चैट फ़ोल्डर्स (Chat Folders)', 'Chat Folders'),
      subtitle: t('चैनल्स को फ़ोल्डर में व्यवस्थित करें', 'Sort channels & chats into folders'),
      onClick: () => setActiveSheet('folders'),
    },
    {
      id: 'devices',
      icon: Laptop,
      iconBg: 'bg-teal-500',
      title: t('डिवाइसेज़ (Devices)', 'Devices'),
      subtitle: t('एक्टिव सेशन व ब्राउज़र देखें', 'Manage connected sessions'),
      onClick: () => setActiveSheet('devices'),
    },
    {
      id: 'power',
      icon: Zap,
      iconBg: 'bg-orange-500',
      title: t('पावर सेविंग (Power Saving)', 'Power Saving'),
      subtitle: settings.powerSaving
        ? t('सक्रिय (कम एनिमेशन)', 'Active (Reduced animations)')
        : t('कम बैटरी उपयोग मोड चुनें', 'Reduce power usage on low battery'),
      onClick: () => {
        const next = { ...settings, powerSaving: !settings.powerSaving };
        onUpdateSettings(next);
        onToast(
          next.powerSaving
            ? t('पावर सेविंग मोड चालू किया गया', 'Power Saving mode enabled')
            : t('पावर सेविंग मोड बंद किया गया', 'Power Saving mode disabled')
        );
      },
    },
    {
      id: 'language',
      icon: Globe,
      iconBg: 'bg-purple-500',
      title: t('भाषा (Language)', 'Language'),
      subtitle: lang === 'dual' ? 'Dual (हिन्दी + English)' : lang === 'hi' ? 'हिन्दी' : 'English',
      onClick: () => {
        const next = lang === 'dual' ? 'hi' : lang === 'hi' ? 'en' : 'dual';
        setLang(next);
        onToast(`Language switched: ${next === 'dual' ? 'Dual (हिन्दी + English)' : next === 'hi' ? 'हिन्दी' : 'English'}`);
      },
    },
  ];

  const rowsGroup2 = [
    {
      id: 'royal',
      icon: Star,
      iconBg: 'bg-indigo-500',
      title: t('वज्रसेतु रॉयल क्राउन (VajraSetu Crown)', 'VajraSetu Royal Pass'),
      subtitle: t('सत्यापित भारतीय क्रिएटर सुविधाएं (निःशुल्क)', 'Verified Indian Creator perks (Free)'),
      onClick: () => onToast(t('वज्रसेतु रॉयल क्राउन सभी सत्यापित सदस्यों के लिए निःशुल्क है!', 'VajraSetu Royal Pass is unlocked free for all verified members!')),
    },
    {
      id: 'stars',
      icon: Sparkles,
      iconBg: 'bg-amber-500',
      title: t('वज्र सितारे व सम्मान (Vajra Stars)', 'Vajra Stars & Karma'),
      subtitle: t('ओरिजिनल पोस्ट्स से कम्युनिटी सम्मान पाएं', 'Earn community appreciation on original posts'),
      onClick: () => onToast(t('ओरिजिनल वीडियो व पोस्ट डालकर वज्र सितारे बढ़ाएं!', 'Earn Vajra Stars by posting original copyright-free content!')),
    },
    {
      id: 'business',
      icon: Briefcase,
      iconBg: 'bg-rose-600',
      title: t('वज्र बिज़नेस चैनल्स (Vajra Business)', 'Vajra Business Studio'),
      subtitle: t('अपना @handle ब्रॉडकास्ट चैनल प्रमोट करें', 'Manage @handle business broadcasts'),
      onClick: onOpenEditProfile,
    },
    {
      id: 'gift',
      icon: Gift,
      iconBg: 'bg-orange-600',
      title: t('रॉयल ग्रीटिंग कार्ड भेजें (Send Royal Card)', 'Send Royal Greeting Card'),
      subtitle: t('2 · संवाद में 60 शाही कार्ड्स खोलें', 'Open 60 Royal Greeting Cards in Samvad'),
      onClick: onOpenRoyalCards,
    },
  ];

  const rowsGroup3 = [
    {
      id: 'ask',
      icon: MessageSquarePlus,
      iconBg: 'bg-amber-500',
      title: t('सवाल पूछें / ऐप गाइड (Ask & Guide)', 'Ask a Question / App Guide'),
      subtitle: '',
      onClick: onOpenGuide,
    },
    {
      id: 'faq',
      icon: HelpCircle,
      iconBg: 'bg-sky-500',
      title: t('वज्रसेतु सामान्य प्रश्न (VajraSetu FAQ)', 'VajraSetu FAQ'),
      subtitle: '',
      onClick: () => setActiveSheet('faq'),
    },
    {
      id: 'features',
      icon: Lightbulb,
      iconBg: 'bg-purple-500',
      title: t('वज्रसेतु विशेषताएँ (VajraSetu Features)', 'VajraSetu Features'),
      subtitle: '',
      onClick: () => setActiveSheet('features'),
    },
    {
      id: 'policy',
      icon: ShieldCheck,
      iconBg: 'bg-emerald-600',
      title: t('गोपनीयता व सुरक्षा नियम (Privacy Policy)', 'Privacy & Safety Policy'),
      subtitle: '',
      onClick: onOpenGuide,
    },
  ];

  const qLower = searchQ.trim().toLowerCase();
  const matchRow = (r: { title: string; subtitle: string }) =>
    !qLower || r.title.toLowerCase().includes(qLower) || r.subtitle.toLowerCase().includes(qLower);

  return (
    <div className="space-y-3 pb-24">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handlePickAvatar(e)}
        className="hidden"
      />

      {/* Top Action Header + Centered Profile Hero */}
      <div className={`rounded-3xl border p-4 sm:p-5 space-y-4 ${surface}`}>
        <div className="flex items-center justify-between gap-2 relative">
          <button
            type="button"
            onClick={onOpenQr}
            aria-label="Open QR Code"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <QrCode className="w-5 h-5" />
          </button>

          <span className="font-display text-sm font-extrabold">
            {t('सेटिंग्स (Settings)', 'Settings')}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search settings"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Settings menu"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>

          {menuOpen && (
            <div
              className={`absolute right-0 top-12 z-20 w-44 rounded-2xl border shadow-xl p-1.5 ${surface}`}
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenEditProfile();
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>{t('जानकारी बदलें', 'Edit Profile')}</span>
              </button>
              {onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-bold text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('लॉग आउट (Log Out)', 'Log Out')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {searchOpen && (
          <input
            type="search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder={t('सेटिंग्स में खोजें...', 'Search settings...')}
            className={`w-full h-10 px-3 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 ${
              isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#0F1722] text-white border border-white/10'
            }`}
          />
        )}

        {/* Centered Avatar with Camera Badge */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="relative">
            <div className="w-24 h-24 rounded-full overflow-hidden bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-display text-2xl font-black flex items-center justify-center ring-2 ring-white/20 shadow-lg">
              {profile.photoUrl ? (
                <img src={profile.photoUrl} alt={profile.displayName} className="w-full h-full object-cover" />
              ) : (
                <span>{profile.displayName.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              aria-label="Change profile photo"
              className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center ring-2 ring-[#172230] cursor-pointer shadow"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          <div>
            <h2 className="font-display text-lg font-extrabold">{profile.displayName}</h2>
            <p className={`text-xs font-mono-num ${muted}`}>
              {profile.phone || userEmail} · {profile.handle}
            </p>
          </div>
        </div>

        {/* Account Confirmation Card (Inspired by screenshot 1, adapted cleanly to VajraSetu) */}
        {!profile.phoneConfirmed && (
          <div
            className={`rounded-2xl p-4 text-center space-y-3 border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0F1722]/90 border-white/10'
            }`}
          >
            <div className="space-y-1">
              <p className="text-sm font-extrabold">
                {t(
                  `क्या ${profile.handle} आपका सक्रिय VajraSetu ID है?`,
                  `Is ${profile.phone || profile.handle} still your active ID?`
                )}
              </p>
              <p className={`text-xs leading-relaxed ${muted}`}>
                {t(
                  'अपनी जानकारी अपडेट रखें ताकि आप हमेशा VajraSetu (100% कॉपीराइट-फ्री) में सुरक्षित लॉगिन कर सकें।',
                  'Keep your contact details up to date so you can always access your VajraSetu channels safely.'
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenEditProfile}
                className="min-h-[40px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 text-xs font-extrabold cursor-pointer"
              >
                {t('बदलें (Update)', 'Update')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateProfile({ ...profile, phoneConfirmed: true });
                  onToast(t('आपका VajraSetu ID सत्यापित हो गया!', 'VajraSetu active account confirmed!'));
                }}
                className="min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>{t('हाँ (Yes)', 'Yes')}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Group 1 Settings Card */}
      <div className={`rounded-3xl border overflow-hidden divide-y ${divider} ${surface}`}>
        {rowsGroup1.filter(matchRow).map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.id}
              type="button"
              onClick={row.onClick}
              className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span className={`w-9 h-9 rounded-full ${row.iconBg} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold truncate">{row.title}</div>
                {row.subtitle && <div className={`text-xs truncate ${muted}`}>{row.subtitle}</div>}
              </div>
              <ChevronRight className={`w-4 h-4 shrink-0 ${muted}`} />
            </button>
          );
        })}
      </div>

      {/* Group 2 VajraSetu Original Features Card */}
      <div className={`rounded-3xl border overflow-hidden divide-y ${divider} ${surface}`}>
        {rowsGroup2.filter(matchRow).map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.id}
              type="button"
              onClick={row.onClick}
              className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span className={`w-9 h-9 rounded-full ${row.iconBg} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold truncate">{row.title}</div>
                {row.subtitle && <div className={`text-xs truncate ${muted}`}>{row.subtitle}</div>}
              </div>
              <ChevronRight className={`w-4 h-4 shrink-0 ${muted}`} />
            </button>
          );
        })}
      </div>

      {/* Group 3 Help & Safety Card */}
      <div className={`rounded-3xl border overflow-hidden divide-y ${divider} ${surface}`}>
        <div className="px-4 pt-3 pb-1 text-xs font-extrabold text-sky-400">
          {t('सहायता (Help)', 'Help')}
        </div>
        {rowsGroup3.filter(matchRow).map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.id}
              type="button"
              onClick={row.onClick}
              className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span className={`w-9 h-9 rounded-full ${row.iconBg} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold truncate">{row.title}</div>
              </div>
              <ChevronRight className={`w-4 h-4 shrink-0 ${muted}`} />
            </button>
          );
        })}
      </div>

      {/* Clean Copyright-Free Footer */}
      <p className={`text-center text-xs py-2 ${muted}`}>
        VajraSetu · Connected Exclusively to DarshanDhana (No External Apps) · 100% Copyright-Free
      </p>

      {/* Interactive Settings Sub-Sheet Modal */}
      {activeSheet && (
        <div
          className="fixed inset-0 z-[9985] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setActiveSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border p-5 space-y-4 shadow-2xl ${surface}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold">
                {activeSheet === 'chat'
                  ? t('चैट व थीम सेटिंग्स', 'Chat & Theme Settings')
                  : activeSheet === 'privacy'
                    ? t('प्राइवेसी व सुरक्षा', 'Privacy & Security')
                    : activeSheet === 'data'
                      ? t('डेटा व स्टोरेज', 'Data & Storage')
                      : activeSheet === 'folders'
                        ? t('चैट फ़ोल्डर्स', 'Chat Folders')
                        : activeSheet === 'devices'
                          ? t('सक्रिय डिवाइस', 'Active Devices')
                          : activeSheet === 'faq'
                            ? t('वज्रसेतु सामान्य प्रश्न (FAQ)', 'VajraSetu FAQ')
                            : t('वज्रसेतु विशेषताएँ', 'VajraSetu Features')}
              </h3>
              <button type="button" onClick={() => setActiveSheet(null)} className="cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeSheet === 'chat' && (
              <div className="space-y-3">
                <p className={`text-xs ${muted}`}>{t('रंग थीम चुनें:', 'Select Messenger Theme:')}</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'navy', label: t('डार्क नेवी', 'Dark Navy') },
                      { id: 'obsidian', label: t('रॉयल गोल्‍ड', 'Royal Gold') },
                      { id: 'light', label: t('लाइट मिस्ट', 'Light Mist') },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, theme: opt.id })}
                      className={`min-h-[42px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                        settings.theme === opt.id
                          ? 'bg-sky-500 text-white border-sky-400'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeSheet === 'privacy' && (
              <div className="space-y-3">
                <label className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span>{t('ऑनलाइन / लास्ट सीन दिखाएं', 'Show Online & Last Seen Status')}</span>
                  <input
                    type="checkbox"
                    checked={settings.lastSeenVisible}
                    onChange={() =>
                      onUpdateSettings({ ...settings, lastSeenVisible: !settings.lastSeenVisible })
                    }
                    className="w-5 h-5 accent-sky-500"
                  />
                </label>
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-300">
                  {t(
                    '✓ 100% कॉपीराइट शील्ड, अश्लीलता/अवैध सामग्री ब्लॉक और सुरक्षित सेशन सक्रिय हैं।',
                    '✓ 100% Copyright Shield, Illegal Content Filter & Verified Account Guard are always active.'
                  )}
                </div>
              </div>
            )}

            {activeSheet === 'data' && (
              <div className="space-y-3">
                <label className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span>{t('चैनल फोटो/वीडियो ऑटो-डाउनलोड', 'Auto-Download Channel Media')}</span>
                  <input
                    type="checkbox"
                    checked={settings.autoDownloadMedia}
                    onChange={() =>
                      onUpdateSettings({
                        ...settings,
                        autoDownloadMedia: !settings.autoDownloadMedia,
                      })
                    }
                    className="w-5 h-5 accent-sky-500"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      window.localStorage.removeItem('vajrasetu_channels_cache_v1');
                    } catch {
                      // ignore
                    }
                    onToast(t('लोकल कैश साफ़ हो गया!', 'Local media cache cleared!'));
                    setActiveSheet(null);
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-extrabold cursor-pointer"
                >
                  {t('कैश डेटा साफ़ करें (Clear Cache)', 'Clear Local Cache')}
                </button>
              </div>
            )}

            {activeSheet === 'folders' && (
              <div className="space-y-2.5 text-xs font-bold">
                {(
                  [
                    { key: 'all', label: t('सभी चैट्स व चैनल्स (All)', 'All Chats & Channels') },
                    { key: 'channels', label: t('ब्रॉडकास्ट चैनल्स (Channels)', 'Broadcast Channels') },
                    { key: 'unread', label: t('अनरीड (Unread)', 'Unread') },
                    { key: 'subscribed', label: t('सब्सक्राइब्ड (Subscribed)', 'Subscribed') },
                  ] as const
                ).map((f) => (
                  <label key={f.key} className="flex items-center justify-between">
                    <span>{f.label}</span>
                    <input
                      type="checkbox"
                      checked={settings.folders[f.key]}
                      onChange={() =>
                        onUpdateSettings({
                          ...settings,
                          folders: { ...settings.folders, [f.key]: !settings.folders[f.key] },
                        })
                      }
                      className="w-5 h-5 accent-sky-500"
                    />
                  </label>
                ))}
              </div>
            )}

            {activeSheet === 'devices' && (
              <div className="space-y-2 text-xs">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                  <div className="font-extrabold text-sky-400">
                    {t('वर्तमान सक्रिय डिवाइस (Current Session)', 'Current Active Device')}
                  </div>
                  <div className={muted}>
                    {typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 90) : 'Web Browser'}
                  </div>
                  <div className="text-emerald-400 font-bold">● Online Now · {profile.handle}</div>
                </div>
              </div>
            )}

            {activeSheet === 'faq' && (
              <div className="space-y-2 text-xs leading-relaxed">
                <p>
                  <strong>Q: {t('क्या VajraSetu कॉपीराइट-मुक्त है?', 'Is VajraSetu copyright-free?')}</strong>
                  <br />
                  {t(
                    'हाँ! यह 100% मौलिक भारतीय ब्रॉडकास्ट नेटवर्क है — केवल आपके अपने वीडियो, फोटो और पोस्ट पब्लिश होते हैं।',
                    'Yes! It is a 100% original Indian broadcast network where only original videos, photos & posts are allowed.'
                  )}
                </p>
                <p>
                  <strong>Q: {t('अपना चैनल कैसे बनाएं?', 'How to launch a channel?')}</strong>
                  <br />
                  {t(
                    'Chats टैब में "+ New Channel" दबाएं और @handle चुनें।',
                    'Tap "+ New Channel" in the Chats tab and choose any unique @handle.'
                  )}
                </p>
              </div>
            )}

            {activeSheet === 'features' && (
              <ul className="space-y-1.5 text-xs list-disc pl-4">
                <li>{t('अनलिमिटेड @handle ब्रॉडकास्ट चैनल्स व लाइव पोल्स', 'Unlimited @handle Broadcast Channels & Live Polls')}</li>
                <li>{t('चैनल QR कोड जनरेटर व PNG कार्ड डाउनलोड', 'Channel & Profile QR Code Generator + PNG Export')}</li>
                <li>{t('फ़ोल्डर फ़िल्टर, मीडिया वॉल्ट व वज्र क्लाउड', 'Folder Filters, Media Vault & Vajra Cloud Notes')}</li>
                <li>{t('लाइक, सब्सक्राइब, कमेंट व ऑनर Approve/Reject/Delete', 'Like, Subscribe, Comment & Owner Approve/Reject/Delete')}</li>
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   4. PROFILE VIEW (Screenshot 9: Avatar, Set Photo, Edit Info, Posts / Archived)
   ========================================================================= */
export function VajraProfileTab({
  isLight,
  profile,
  posts,
  userEmail,
  isAdminUser,
  onUpdateProfile,
  onSavePosts,
  onOpenQr,
  onOpenSettings,
  onSignOut,
  onToast,
}: {
  isLight: boolean;
  profile: VajraProfileData;
  posts: VajraProfilePost[];
  userEmail: string;
  isAdminUser: boolean;
  onUpdateProfile: (next: VajraProfileData) => void;
  onSavePosts: (next: VajraProfilePost[]) => void;
  onOpenQr: () => void;
  onOpenSettings: () => void;
  onSignOut?: () => void;
  onToast: (msg: string) => void;
}) {
  const { t } = useAppLanguage();
  const [postTab, setPostTab] = useState<'posts' | 'archived'>('posts');
  const [editOpen, setEditOpen] = useState(false);
  const [addPostOpen, setAddPostOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Edit form fields
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftHandle, setDraftHandle] = useState(profile.handle);
  const [draftPhone, setDraftPhone] = useState(profile.phone);
  const [draftBirthday, setDraftBirthday] = useState(profile.birthday);
  const [draftBio, setDraftBio] = useState(profile.bio);

  // New Profile Post fields
  const [postText, setPostText] = useState('');
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [postMediaType, setPostMediaType] = useState<'text' | 'photo' | 'video'>('text');

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const postMediaInputRef = useRef<HTMLInputElement | null>(null);

  const surface = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#172230] border-white/10 text-slate-100';
  const tileBg = isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800' : 'bg-white/10 hover:bg-white/15 text-slate-100';
  const muted = isLight ? 'text-slate-500' : 'text-slate-400';

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    const url = await compressProfilePhoto(file);
    onUpdateProfile({ ...profile, photoUrl: url });
    onToast(t('प्रोफ़ाइल फोटो अपडेट हो गई!', 'Profile photo updated!'));
    e.target.value = '';
  };

  const handlePickPostMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    if (file.type.startsWith('image/')) {
      const url = await compressProfilePhoto(file);
      setPostMediaType('photo');
      setPostMediaUrl(url);
    } else if (file.type.startsWith('video/')) {
      setPostMediaType('video');
      setPostMediaUrl(URL.createObjectURL(file));
    }
    e.target.value = '';
  };

  const handleSaveInfo = (e: React.FormEvent) => {
    e.preventDefault();
    const safeHandle = `@${draftHandle.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28) || 'vajrauser'}`;
    const illegal = auditSamvadSafety([draftName, safeHandle, draftBio]);
    if (!illegal.safe) {
      onToast(illegal.reason);
      return;
    }
    const copy = auditUploadForCopyright({ textParts: [draftName, safeHandle, draftBio] });
    if (!copy.allowed) {
      onToast(copy.reason);
      return;
    }
    onUpdateProfile({
      ...profile,
      displayName: draftName.trim() || profile.displayName,
      handle: safeHandle,
      phone: draftPhone.trim(),
      birthday: draftBirthday.trim(),
      bio: draftBio.trim(),
    });
    setEditOpen(false);
    onToast(t('प्रोफ़ाइल जानकारी सेव हो गई!', 'Profile details saved!'));
  };

  const handleAddPost = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = postText.trim();
    if (!clean && !postMediaUrl) {
      onToast(t('टेक्स्ट या फोटो/वीडियो चुनें।', 'Add text, photo, or video.'));
      return;
    }
    const illegal = auditSamvadSafety([clean]);
    if (!illegal.safe) {
      onToast(illegal.reason);
      return;
    }
    const copy = auditUploadForCopyright({ textParts: [clean] });
    if (!copy.allowed) {
      onToast(copy.reason);
      return;
    }
    const now = Date.now();
    const nextPost: VajraProfilePost = {
      id: `vp-${now}-${Math.random().toString(36).slice(2, 5)}`,
      text: clean,
      mediaType: postMediaUrl ? postMediaType : 'text',
      mediaUrl: postMediaUrl || undefined,
      archived: false,
      status: 'approved',
      likes: 0,
      createdAtLabel: new Date(now).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      createdAtMs: now,
    };
    onSavePosts([nextPost, ...posts]);
    setPostText('');
    setPostMediaUrl('');
    setPostMediaType('text');
    setAddPostOpen(false);
    onToast(t('प्रोफ़ाइल पोस्ट पब्लिश हो गई!', 'Profile post published!'));
  };

  const visiblePosts = posts.filter((p) => (postTab === 'archived' ? p.archived : !p.archived));

  return (
    <div className="space-y-3.5 pb-24">
      <input ref={photoInputRef} type="file" accept="image/*" onChange={(e) => void handlePickPhoto(e)} className="hidden" />
      <input ref={postMediaInputRef} type="file" accept="image/*,video/*" onChange={(e) => void handlePickPostMedia(e)} className="hidden" />

      {/* Profile Header Card */}
      <div className={`rounded-3xl border p-4 sm:p-5 space-y-4 ${surface}`}>
        <div className="flex items-center justify-between relative">
          <button
            type="button"
            onClick={onOpenQr}
            aria-label="Open Profile QR"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <QrCode className="w-5 h-5" />
          </button>

          <span className="font-display text-sm font-extrabold">
            {t('मेरी प्रोफ़ाइल (Profile)', 'My Profile')}
          </span>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Profile Menu"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className={`absolute right-0 top-12 z-20 w-44 rounded-2xl border shadow-xl p-1.5 ${surface}`}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setDraftName(profile.displayName);
                  setDraftHandle(profile.handle);
                  setDraftPhone(profile.phone);
                  setDraftBirthday(profile.birthday);
                  setDraftBio(profile.bio);
                  setEditOpen(true);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>{t('जानकारी बदलें', 'Edit Info')}</span>
              </button>
              {onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-bold text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('लॉग आउट', 'Log Out')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Centered Avatar + Online Status */}
        <div className="flex flex-col items-center text-center space-y-1.5">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-display text-2xl font-black flex items-center justify-center ring-2 ring-sky-400/50 shadow-lg">
            {profile.photoUrl ? (
              <img src={profile.photoUrl} alt={profile.displayName} className="w-full h-full object-cover" />
            ) : (
              <span>{profile.displayName.slice(0, 2).toUpperCase()}</span>
            )}
          </div>
          <h2 className="font-display text-xl font-extrabold">{profile.displayName}</h2>
          <p className="text-xs font-semibold text-sky-400">{t('ऑनलाइन (online)', 'online')}</p>
        </div>

        {/* 3 Action Tiles (Set Photo · Edit Info · Settings) */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className={`min-h-[60px] rounded-2xl p-2 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer ${tileBg}`}
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span>{t('फ़ोटो लगाएं', 'Set Photo')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftName(profile.displayName);
              setDraftHandle(profile.handle);
              setDraftPhone(profile.phone);
              setDraftBirthday(profile.birthday);
              setDraftBio(profile.bio);
              setEditOpen((v) => !v);
            }}
            className={`min-h-[60px] rounded-2xl p-2 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer ${tileBg}`}
          >
            <Edit3 className="w-4 h-4 text-amber-400" />
            <span>{t('बदलाव करें', 'Edit Info')}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className={`min-h-[60px] rounded-2xl p-2 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer ${tileBg}`}
          >
            <Settings className="w-4 h-4 text-emerald-400" />
            <span>{t('सेटिंग्स', 'Settings')}</span>
          </button>
        </div>

        {/* Edit Info Drawer */}
        {editOpen && (
          <form onSubmit={handleSaveInfo} className="rounded-2xl bg-black/20 border border-white/10 p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={t('नाम', 'Display Name')}
                className={`h-10 px-3 rounded-xl text-xs border ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
                }`}
              />
              <input
                type="text"
                value={draftHandle}
                onChange={(e) => setDraftHandle(e.target.value)}
                placeholder="@username"
                className={`h-10 px-3 rounded-xl text-xs font-mono-num border ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
                }`}
              />
              <input
                type="tel"
                value={draftPhone}
                onChange={(e) => setDraftPhone(e.target.value)}
                placeholder={t('मोबाइल नंबर (+91 ...)', 'Mobile (+91 ...)')}
                className={`h-10 px-3 rounded-xl text-xs font-mono-num border ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
                }`}
              />
              <input
                type="date"
                value={draftBirthday}
                onChange={(e) => setDraftBirthday(e.target.value)}
                className={`h-10 px-3 rounded-xl text-xs border ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
                }`}
              />
            </div>
            <input
              type="text"
              value={draftBio}
              onChange={(e) => setDraftBio(e.target.value)}
              placeholder={t('अपना परिचय (Bio)', 'Your bio...')}
              maxLength={140}
              className={`w-full h-10 px-3 rounded-xl text-xs border ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
              }`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer"
              >
                {t('रद्द', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
              >
                {t('सेव करें', 'Save Info')}
              </button>
            </div>
          </form>
        )}

        {/* Info Details Card (Mobile/Email · @Username · Birthday · Bio) */}
        <div
          className={`rounded-2xl border divide-y ${isLight ? 'divide-slate-100 border-slate-200' : 'divide-white/5 border-white/10 bg-[#0F1722]/70'}`}
        >
          <div className="px-4 py-2.5">
            <div className="text-sm font-bold font-mono-num">{profile.phone || userEmail || t('नंबर जोड़ें', 'Add Mobile')}</div>
            <div className={`text-[11px] ${muted}`}>{profile.phone ? t('मोबाइल', 'Mobile') : t('ईमेल / संपर्क', 'Verified Contact')}</div>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold font-mono-num text-sky-400">{profile.handle}</div>
              <div className={`text-[11px] ${muted}`}>{t('यूज़रनेम', 'Username')}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(profile.handle);
                onToast(t(`यूज़रनेम कॉपी: ${profile.handle}`, `Copied ${profile.handle}`));
              }}
              className="p-2 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
          {profile.birthday && (
            <div className="px-4 py-2.5">
              <div className="text-sm font-bold">{formatBirthdayWithAge(profile.birthday)}</div>
              <div className={`text-[11px] ${muted}`}>{t('जन्मदिन', 'Birthday')}</div>
            </div>
          )}
          {profile.bio && (
            <div className="px-4 py-2.5">
              <div className="text-xs font-medium">{profile.bio}</div>
              <div className={`text-[11px] ${muted}`}>{t('बायो', 'Bio')}</div>
            </div>
          )}
        </div>
      </div>

      {/* Posts | Archived Posts Switch + Feed */}
      <div className={`rounded-3xl border p-4 sm:p-5 space-y-4 ${surface}`}>
        <div className="flex items-center justify-center">
          <div className={`inline-flex items-center p-1 rounded-full ${isLight ? 'bg-slate-100' : 'bg-[#0F1722]'}`}>
            <button
              type="button"
              onClick={() => setPostTab('posts')}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                postTab === 'posts' ? 'bg-white/15 text-white shadow-xs' : muted
              } ${postTab === 'posts' && isLight ? '!bg-white !text-slate-900 shadow-xs' : ''}`}
            >
              {t('पोस्ट्स (Posts)', 'Posts')}
            </button>
            <button
              type="button"
              onClick={() => setPostTab('archived')}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                postTab === 'archived' ? 'bg-white/15 text-white shadow-xs' : muted
              } ${postTab === 'archived' && isLight ? '!bg-white !text-slate-900 shadow-xs' : ''}`}
            >
              {t('आर्काइव (Archived Posts)', 'Archived Posts')}
            </button>
          </div>
        </div>

        {addPostOpen && (
          <form onSubmit={handleAddPost} className="rounded-2xl bg-black/20 border border-white/10 p-3.5 space-y-2.5">
            <textarea
              rows={2}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder={t('अपना मौलिक फोटो/वीडियो या विचार लिखें...', 'Write your original post caption...')}
              className={`w-full p-2.5 rounded-xl text-xs border ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#0F1722] border-white/10 text-white'
              }`}
            />
            {postMediaUrl && (
              <div className="relative max-w-xs rounded-xl overflow-hidden border border-white/15">
                {postMediaType === 'video' ? (
                  <video src={postMediaUrl} controls className="w-full max-h-44 object-contain bg-black" />
                ) : (
                  <img src={postMediaUrl} alt="Post preview" className="w-full max-h-44 object-cover" />
                )}
                <button
                  type="button"
                  onClick={() => setPostMediaUrl('')}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => postMediaInputRef.current?.click()}
                className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-sky-400" />
                <span>{t('फोटो / वीडियो चुनें', 'Attach Photo / Video')}</span>
              </button>
              <button
                type="submit"
                className="min-h-[36px] px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
              >
                {t('पब्लिश करें', 'Publish Post')}
              </button>
            </div>
          </form>
        )}

        {visiblePosts.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <h3 className="text-base font-extrabold">
              {postTab === 'posts'
                ? t('अभी कोई पोस्ट नहीं है...', 'No posts yet...')
                : t('कोई आर्काइव पोस्ट नहीं है', 'No archived posts')}
            </h3>
            <p className={`text-xs max-w-xs mx-auto ${muted}`}>
              {t(
                'अपने VajraSetu प्रोफ़ाइल पेज पर दिखाने के लिए अपने फ़ोटो और वीडियो पब्लिश करें।',
                'Publish original photos and videos to display on your VajraSetu profile page.'
              )}
            </p>
            <button
              type="button"
              onClick={() => setAddPostOpen(true)}
              className="min-h-[42px] px-5 rounded-full bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow"
            >
              <Camera className="w-4 h-4" />
              <span>{t('पोस्ट जोड़ें (Add a post)', 'Add a post')}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setAddPostOpen((v) => !v)}
                className="min-h-[36px] px-4 rounded-full bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{t('नई पोस्ट', 'Add a post')}</span>
              </button>
            </div>
            {visiblePosts.map((p) => (
              <div key={p.id} className="rounded-2xl border border-white/10 bg-black/15 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-sky-400">
                    {profile.handle} · {p.createdAtLabel}
                    {p.status === 'rejected' ? ' · Rejected' : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    {isAdminUser && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onSavePosts(
                              posts.map((x) => (x.id === p.id ? { ...x, status: 'approved' } : x))
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSavePosts(
                              posts.map((x) => (x.id === p.id ? { ...x, status: 'rejected' } : x))
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onSavePosts(
                          posts.map((x) => (x.id === p.id ? { ...x, archived: !x.archived } : x))
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold cursor-pointer"
                    >
                      {p.archived ? t('अनआर्काइव', 'Restore') : t('आर्काइव', 'Archive')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSavePosts(posts.filter((x) => x.id !== p.id))}
                      className="p-1.5 rounded-lg bg-red-500/20 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {p.mediaType === 'video' && p.mediaUrl && (
                  <video src={p.mediaUrl} controls className="w-full max-h-60 rounded-xl bg-black object-contain" />
                )}
                {p.mediaType === 'photo' && p.mediaUrl && (
                  <img src={p.mediaUrl} alt="Profile post" className="w-full max-h-60 rounded-xl object-cover" />
                )}
                {p.text && <p className="text-xs leading-relaxed">{p.text}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
