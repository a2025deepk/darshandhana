import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BarChart3,
  Bell,
  BellOff,
  BookmarkCheck,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  Crown,
  Flag,
  FolderOpen,
  Forward,
  Globe,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogIn,
  Megaphone,
  MessageCircleHeart,
  MessageSquarePlus,
  Mic,
  Phone,
  Pin,
  Plus,
  Reply,
  ScrollText,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Timer,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  UserX,
  Users,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SAMVAD_CIRCLE_I18N,
  SAMVAD_MESSAGE_I18N,
  SAMVAD_MOMENT_I18N,
  useAppLanguage,
} from '../context/LanguageContext';
import { checkContentSafety } from '../data/initialData';
import { auth } from '../firebase';
import { extractGradientPair, renderMomentCardDataUrl } from '../utils/momentCardRenderer';
import {
  isSystemNotificationPrefEnabled,
  sendSystemNotification,
  UNIFIED_NOTIF_CHANGE_EVENT,
} from '../services/pushNotifications';
import { SamvadSectionId } from '../types';
import { RealTimeEngagementBar } from './RealTimeEngagementBar';
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  ORIGINAL_UPLOAD_WARNING,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';
import { auditSamvadSafety, SAMVAD_REPORT_REASONS } from '../utils/safetyGuard';
import {
  appendLocalSafetyAudit,
  findLocalBan,
  formatSamvadTimestamp,
  generateSecureSixDigitCode,
  isBackendRouteMissing,
  loadLocalSafetyVault,
  recordTargetAuthorEmail,
  saveLocalSafetyVault,
  submitLocalSafetyReport,
} from '../utils/samvadStaticFallback';
const darshanDualAppLogo = '/assets/darshandhana-logo-512.png?v=2';
import { SamvadRoyalCardsGallery } from './SamvadRoyalCardsGallery';

interface SamvadForwardPayload {
  sourceLabel: string;
  text: string;
  mediaType: 'text' | 'photo' | 'video';
  mediaUrl?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
}

const SAMVAD_NOTIF_PREF_KEY = 'darshandhana_samvad_notifications_on_v1';
const SAMVAD_FAV_CHATS_KEY = 'darshandhana_samvad_fav_chats_v1';
const SAMVAD_LOCKED_CHATS_KEY = 'darshandhana_samvad_locked_chats_v1';
const SAMVAD_LOCK_PIN_KEY = 'darshandhana_samvad_lock_pin_v1';
const SAMVAD_LAST_READ_KEY = 'darshandhana_samvad_last_read_v1';
const PERSONAL_NOTES_CIRCLE_ID = '__personal_saved_notes__';

interface PersonalNoteItem {
  id: string;
  text: string;
  createdAt: string;
  createdAtMs: number;
}

function playSamvadNotifChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
    setTimeout(() => {
      try {
        void ctx.close();
      } catch {
        // ignore
      }
    }, 360);
  } catch {
    // ignore autoplay restriction
  }
}

export interface SamvadCircle {
  id: string;
  name: string;
  topic: string;
  description: string;
  hostName: string;
  hostHandle: string;
  hostUid?: string;
  isPrivate: boolean;
  isDirect?: boolean;
  participantUids?: string[];
  participantPhones?: string[];
  participantNames?: Record<string, string>;
  joinCode?: string;
  memberCount: number;
  accentColor: string;
  createdAtMs: number;
}

export interface SamvadContact {
  id: string;
  ownerUid: string;
  name: string;
  phone: string;
  phoneDigits: string;
  about?: string;
  avatarColor: string;
  linkedUid?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SamvadPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface SamvadMessage {
  id: string;
  circleId: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  authorEmail?: string;
  text: string;
  mediaType: 'text' | 'photo' | 'audio' | 'video' | 'poll';
  mediaUrl?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
  pollQuestion?: string;
  pollOptions?: SamvadPollOption[];
  replyToId?: string;
  replyToPreview?: string;
  forwardedFrom?: string;
  expiresInHours?: 0 | 1 | 24;
  expiresAtMs?: number;
  pinned?: boolean;
  reportCount?: number;
  reactions: { heart: number; like: number; fire: number; namaste: number };
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
  createdAtMs: number;
}

export interface SamvadMoment {
  id: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  authorEmail?: string;
  caption: string;
  mediaType: 'text_card' | 'photo';
  mediaUrl?: string;
  bgGradient: string;
  originalFileName?: string;
  views: number;
  likes?: number;
  reportCount?: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
  createdAtMs: number;
  expiresAtMs: number;
}

interface SamvadState {
  circles: SamvadCircle[];
  messages: SamvadMessage[];
  moments: SamvadMoment[];
  currentUserBan?: { reason: string; bannedAt: string } | null;
}

interface SamvadReportItem {
  id: string;
  targetType: 'message' | 'moment';
  targetId: string;
  targetAuthorUid: string;
  targetAuthorName: string;
  targetAuthorHandle: string;
  targetAuthorEmail?: string;
  targetSnippet: string;
  reason: 'illegal_scam' | 'harassment_abuse' | 'adult_unsafe' | 'copyright_copied' | 'spam_fake';
  details: string;
  reporterUid: string;
  reporterEmail: string;
  reporterName: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
  createdAtMs: number;
}

interface SamvadBannedUserItem {
  uid: string;
  email: string;
  name: string;
  handle: string;
  reason: string;
  bannedAt: string;
  bannedAtMs: number;
}

interface SamvadAuditEntryItem {
  id: string;
  action:
    | 'blocked_illegal'
    | 'blocked_copyright'
    | 'user_reported'
    | 'auto_hidden_by_reports'
    | 'user_banned'
    | 'user_unbanned'
    | 'admin_deleted';
  actorUid: string;
  actorEmail: string;
  actorHandle: string;
  targetId?: string;
  reason: string;
  snippet: string;
  createdAt: string;
  createdAtMs: number;
}

const OWNER_ADMIN_EMAIL = 'dgope645@gmail.com';
const SAMVAD_SYNC_EVENT = 'darshandhana:samvad-state-changed';
const SAMVAD_CACHE_KEY = 'darshandhana_samvad_state_cache_v3';
const JOINED_CODES_KEY = 'darshandhana_samvad_joined_codes_v1';
const VOTED_POLLS_KEY = 'darshandhana_samvad_voted_polls_v1';
const HANDLE_KEY = 'darshandhana_samvad_handle_v1';
const TERMS_KEY_PREFIX = 'darshandhana_samvad_terms_accepted_v1_';

const MOMENT_GRADIENTS = [
  { label: 'Crimson Gold', css: 'linear-gradient(135deg, #BE123C 0%, #E11D48 52%, #F59E0B 100%)' },
  { label: 'Emerald Dawn', css: 'linear-gradient(135deg, #065F46 0%, #059669 55%, #10B981 100%)' },
  { label: 'Royal Indigo', css: 'linear-gradient(135deg, #312E81 0%, #4F46E5 55%, #0284C7 100%)' },
  { label: 'Saffron Glow', css: 'linear-gradient(135deg, #9A3412 0%, #EA580C 55%, #F59E0B 100%)' },
  { label: 'Deep Velvet', css: 'linear-gradient(135deg, #4C0519 0%, #881337 55%, #7C3AED 100%)' },
];

const CIRCLE_TOPICS: Array<{ value: string; hi: string; en: string }> = [
  { value: 'Career & Jobs', hi: 'करियर और नौकरी', en: 'Career & Jobs' },
  { value: 'Farming & Village', hi: 'खेती और गाँव', en: 'Farming & Village' },
  { value: 'Original Recipes', hi: 'ओरिजिनल रेसिपी', en: 'Original Recipes' },
  { value: 'Education', hi: 'शिक्षा और पढ़ाई', en: 'Education' },
  { value: 'Local Business', hi: 'लोकल व्यापार', en: 'Local Business' },
  { value: 'Family & Friends', hi: 'परिवार और दोस्त', en: 'Family & Friends' },
  { value: 'Health & Yoga', hi: 'सेहत और योग', en: 'Health & Yoga' },
  { value: 'Local News & Help', hi: 'लोकल समाचार व मदद', en: 'Local News & Help' },
];

const SAMVAD_CONTACTS_KEY_PREFIX = 'darshandhana_samvad_contacts_v1_';
const COMPLETED_AUTH_STORAGE_KEY = 'darshandhana_completed_auth_v1';

function normalizeSamvadPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(-10);
  if (digits.length > 10 && digits.startsWith('0')) return digits.slice(-10);
  return digits;
}

function formatChatTimeShort(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) {
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYesterday) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'numeric', year: '2-digit' });
}

function formatFileSizeShort(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function loadCachedSamvadContacts(uid: string): SamvadContact[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${SAMVAD_CONTACTS_KEY_PREFIX}${uid}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as SamvadContact[]) : [];
  } catch {
    return [];
  }
}

function saveCachedSamvadContacts(uid: string, list: SamvadContact[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`${SAMVAD_CONTACTS_KEY_PREFIX}${uid}`, JSON.stringify(list));
  } catch {
    // ignore
  }
}

async function getFirebaseAuthHeaders(
  extra?: Record<string, string>,
  forceRefresh = false
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...(extra || {}) };
  try {
    const user = auth.currentUser;
    if (user && !user.isAnonymous) {
      const token = await user.getIdToken(forceRefresh);
      if (token) {
        // Use X-Firebase-Auth so Cloud Run / hosting front-ends never intercept Authorization: Bearer
        headers['X-Firebase-Auth'] = token;
      }
    }
  } catch {
    // Token retrieval failed; server checks app-account UID header/cookie as fallback
  }
  try {
    const rawAcc = window.localStorage.getItem(COMPLETED_AUTH_STORAGE_KEY);
    if (rawAcc) {
      const parsed = JSON.parse(rawAcc) as { uid?: string };
      if (parsed?.uid) headers['X-App-Account-Uid'] = parsed.uid;
    }
  } catch {
    // ignore
  }
  return headers;
}

function createFallbackSamvadState(): SamvadState {
  const now = Date.now();
  return {
    circles: [
      {
        id: 'circle-jharkhand-jobs',
        name: 'Jharkhand & Bihar Rozgar Help',
        topic: 'Career & Jobs',
        description:
          'Sarkari & private naukri tips, exam form updates aur local skill training — bina phone number share kiye safe samvad.',
        hostName: 'DarshanDhana Official',
        hostHandle: '@darshandhana_official',
        isPrivate: false,
        memberCount: 1240,
        accentColor: '#E11D48',
        createdAtMs: now - 86400000 * 5,
      },
      {
        id: 'circle-gaon-kisan',
        name: 'Gaon, Kisan & Mausam Mitra',
        topic: 'Farming & Village',
        description:
          'Kheti ke naye tarike, mausam ki jankari, beej-khad salah aur gaon ke vikas ki charcha.',
        hostName: 'Kisan Samvad Desk',
        hostHandle: '@kisan_mitra_dd',
        isPrivate: false,
        memberCount: 890,
        accentColor: '#059669',
        createdAtMs: now - 86400000 * 4,
      },
      {
        id: 'circle-desi-rasoi',
        name: 'Desi Rasoi & Ghar Ka Swad',
        topic: 'Original Recipes',
        description:
          'Apni khud ki banayi recipes, litti-chokha, dhuska, pitha aur ghar ke khane ki original photo share karein.',
        hostName: 'Apni Rasoi Circle',
        hostHandle: '@desi_rasoi_dd',
        isPrivate: false,
        memberCount: 760,
        accentColor: '#D97706',
        createdAtMs: now - 86400000 * 3,
      },
      {
        id: 'circle-student-study',
        name: 'Student Padhai & Exam Notes',
        topic: 'Education',
        description:
          'Board exams, SSC, Railway, Banking ke handwritten original notes, daily GK quiz aur doubt solving.',
        hostName: 'Shiksha Samvad',
        hostHandle: '@shiksha_circle_dd',
        isPrivate: false,
        memberCount: 1520,
        accentColor: '#2563EB',
        createdAtMs: now - 86400000 * 2,
      },
      {
        id: 'circle-local-vyapar',
        name: 'Local Vyapar & Community Hub',
        topic: 'Local Business',
        description:
          'Dukandaron aur local logon ke liye original updates, useful tips aur safe community network.',
        hostName: 'Vyapar & Samvad Hub',
        hostHandle: '@vyapar_hub_dd',
        isPrivate: false,
        memberCount: 640,
        accentColor: '#7C3AED',
        createdAtMs: now - 86400000,
      },
    ],
    messages: [
      {
        id: 'sm-welcome-1',
        circleId: 'circle-jharkhand-jobs',
        authorName: 'DarshanDhana Official',
        authorHandle: '@darshandhana_official',
        authorUid: 'official_host',
        text: 'DarshanSamvad me swagat hai! Yahan aap bina apna phone number dikhaye safe chat, voice note, poll aur 24-Hr Moments share kar sakte hain. Sirf apna original content post karein.',
        mediaType: 'text',
        pinned: true,
        reactions: { heart: 28, like: 34, fire: 16, namaste: 42 },
        status: 'approved',
        createdAt: 'Official',
        createdAtMs: now - 3600000 * 5,
      },
      {
        id: 'sm-poll-1',
        circleId: 'circle-jharkhand-jobs',
        authorName: 'DarshanDhana Official',
        authorHandle: '@darshandhana_official',
        authorUid: 'official_host',
        text: 'Aap kis topic par roz original tips aur updates chahte hain?',
        mediaType: 'poll',
        pollQuestion: 'Aap kis topic par roz original tips chahte hain?',
        pollOptions: [
          { id: 'opt-1', label: 'Sarkari Naukri & Exam Dates', votes: 64 },
          { id: 'opt-2', label: 'Local Business & Shop Growth', votes: 41 },
          { id: 'opt-3', label: 'Original Village & Study Updates', votes: 53 },
        ],
        reactions: { heart: 14, like: 22, fire: 11, namaste: 9 },
        status: 'approved',
        createdAt: 'Official',
        createdAtMs: now - 3600000 * 2,
      },
    ],
    moments: [
      {
        id: 'mom-welcome-1',
        authorName: 'DarshanDhana Official',
        authorHandle: '@darshandhana_official',
        authorUid: 'official_host',
        caption:
          'DarshanSamvad 24-Hr Moments me swagat hai! Apna Original vichar ya photo dalein aur community ke sath surakshit tarike se judein.',
        mediaType: 'text_card',
        bgGradient: 'linear-gradient(135deg, #BE123C 0%, #E11D48 50%, #F59E0B 100%)',
        views: 0,
        likes: 0,
        status: 'approved',
        createdAt: 'Today',
        createdAtMs: now - 3600000 * 2,
        expiresAtMs: now + 86400000 * 365,
      },
      {
        id: 'mom-tip-2',
        authorName: 'Shiksha Samvad',
        authorHandle: '@shiksha_circle_dd',
        authorUid: 'official_host',
        caption:
          'Aaj ka Suvichar: "Kisi ki copy karne se pehchan nahi banti, apni original mehnat aur sachai hi asli safalta dilati hai."',
        mediaType: 'text_card',
        bgGradient: 'linear-gradient(135deg, #0F766E 0%, #059669 55%, #10B981 100%)',
        views: 0,
        likes: 0,
        status: 'approved',
        createdAt: 'Today',
        createdAtMs: now - 3600000,
        expiresAtMs: now + 86400000 * 365,
      },
      {
        id: 'mom-earn-3',
        authorName: 'Vyapar & Samvad Hub',
        authorHandle: '@vyapar_hub_dd',
        authorUid: 'official_host',
        caption:
          'Private Secret Room banaye sirf 1 click me! 6-digit code apne parivar ya doston ko bhejein — 100% bina phone number leak kiye safe baatcheet.',
        mediaType: 'text_card',
        bgGradient: 'linear-gradient(135deg, #4C0519 0%, #7C3AED 55%, #2563EB 100%)',
        views: 0,
        likes: 0,
        status: 'approved',
        createdAt: 'Today',
        createdAtMs: now - 1800000,
        expiresAtMs: now + 86400000 * 365,
      },
    ],
    currentUserBan: null,
  };
}

function loadCachedSamvadState(): SamvadState {
  if (typeof window === 'undefined') return createFallbackSamvadState();
  try {
    const raw = window.localStorage.getItem(SAMVAD_CACHE_KEY);
    if (!raw) return createFallbackSamvadState();
    const parsed = JSON.parse(raw) as Partial<SamvadState>;
    const fallback = createFallbackSamvadState();
    const now = Date.now();
    return {
      circles:
        Array.isArray(parsed.circles) && parsed.circles.length > 0
          ? parsed.circles
          : fallback.circles,
      messages: Array.isArray(parsed.messages)
        ? parsed.messages.filter((m) => !m.expiresAtMs || m.expiresAtMs > now)
        : fallback.messages,
      moments:
        Array.isArray(parsed.moments) && parsed.moments.length > 0
          ? parsed.moments.filter((m) => !m.expiresAtMs || m.expiresAtMs > now)
          : fallback.moments,
      currentUserBan: null,
    };
  } catch {
    return createFallbackSamvadState();
  }
}

function saveCachedSamvadState(state: SamvadState): void {
  if (typeof window === 'undefined') return;
  const payload = {
    circles: state.circles,
    messages: state.messages.slice(-150),
    moments: state.moments.slice(0, 40),
  };
  try {
    window.localStorage.setItem(SAMVAD_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // If localStorage quota is tight because of older photo moments, keep the newest moments
    try {
      window.localStorage.setItem(
        SAMVAD_CACHE_KEY,
        JSON.stringify({
          circles: state.circles,
          messages: state.messages.slice(-60),
          moments: state.moments.slice(0, 10),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}

function emitSamvadSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SAMVAD_SYNC_EVENT));
  }
}

async function fetchSamvadState(joinedCodes: string[]): Promise<SamvadState> {
  const headers = await getFirebaseAuthHeaders(
    joinedCodes.length > 0 ? { 'X-Samvad-Codes': joinedCodes.join(',') } : undefined
  );
  const res = await fetch('/api/samvad/state', { cache: 'no-store', headers });
  if (!res.ok) throw new Error('Failed to load Samvad');
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error('Invalid Samvad response');
  return (await res.json()) as SamvadState;
}

function getOrCreatePrivateHandle(displayName?: string | null): string {
  if (typeof window === 'undefined') return '@samvad_user';
  const saved = window.localStorage.getItem(HANDLE_KEY);
  if (saved) return saved;
  const base =
    (displayName || 'mitra')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 10) || 'mitra';
  const suffix = Math.floor(100 + Math.random() * 899);
  const handle = `@${base}_${suffix}`;
  try {
    window.localStorage.setItem(HANDLE_KEY, handle);
  } catch {
    // ignore
  }
  return handle;
}

function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 900;
          const scale =
            Math.max(img.width, img.height) > maxSide
              ? maxSide / Math.max(img.width, img.height)
              : 1;
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          let encoded = canvas.toDataURL('image/jpeg', 0.78);
          if (encoded.length > 480_000) {
            encoded = canvas.toDataURL('image/jpeg', 0.62);
          }
          resolve(encoded);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => {
        if (rawDataUrl.startsWith('data:image/')) {
          resolve(rawDataUrl);
        } else {
          reject(new Error('Invalid image'));
        }
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

async function uploadSamvadMediaToServer(
  msgId: string,
  blob: Blob,
  fileName?: string
): Promise<string> {
  const headers = await getFirebaseAuthHeaders({
    'Content-Type': blob.type || 'application/octet-stream',
    ...(fileName ? { 'X-File-Name': encodeURIComponent(fileName) } : {}),
  });
  const res = await fetch(`/api/samvad/media/${encodeURIComponent(msgId)}`, {
    method: 'POST',
    headers,
    body: blob,
  });
  if (isBackendRouteMissing(res)) {
    throw new Error('BACKEND_ROUTE_MISSING');
  }
  const data = (await res.json()) as { ok?: boolean; mediaUrl?: string; error?: string; reason?: string };
  if (!res.ok || !data.mediaUrl) {
    throw new Error(data.reason || data.error || 'Media upload failed');
  }
  return data.mediaUrl;
}

async function uploadVoiceBlobToServer(msgId: string, blob: Blob): Promise<string> {
  return uploadSamvadMediaToServer(msgId, blob, 'voice-note.webm');
}

function speakMessage(text: string, lang: 'dual' | 'hi' | 'en'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'en' ? 'en-IN' : 'hi-IN';
    u.volume = 1;
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

interface DarshanSamvadViewProps {
  authUser: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    isAnonymous?: boolean;
  } | null;
  isOwnerAuthenticated: boolean;
  ownerApiToken?: string | null;
  onSignIn: () => void;
  onToast: (msg: string) => void;
  onSwitchToDarshanDhana?: () => void;
  onPostCardToFeed?: (card: {
    title: string;
    caption: string;
    imageUrl: string;
    language?: string;
  }) => void;
  onPostMomentToFeed?: (moment: {
    title: string;
    caption: string;
    imageUrl: string;
    language?: string;
  }) => void;
  activeSection?: SamvadSectionId;
  onSectionChange?: (section: SamvadSectionId) => void;
}

export function DarshanSamvadView({
  authUser,
  isOwnerAuthenticated,
  ownerApiToken,
  onSignIn,
  onToast,
  onSwitchToDarshanDhana,
  onPostCardToFeed,
  onPostMomentToFeed,
  activeSection,
  onSectionChange,
}: DarshanSamvadViewProps) {
  const { lang, setLang, t } = useAppLanguage();

  // Verified Google / Email account (guests & anonymous sessions are strictly read-only)
  const isVerifiedMember = Boolean(authUser && authUser.email && !authUser.isAnonymous);
  const isAdminUser = Boolean(
    isOwnerAuthenticated ||
      (isVerifiedMember &&
        authUser?.email?.trim().toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase())
  );

  const [state, setState] = useState<SamvadState>(() => loadCachedSamvadState());
  const [loading, setLoading] = useState(true);
  const [internalSection, setInternalSection] = useState<SamvadSectionId>('chats');
  const currentSection: SamvadSectionId = activeSection ?? internalSection;
  const [activeCircleId, setActiveCircleId] = useState<string>('circle-jharkhand-jobs');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Chats Tab Search, Filters, Contacts, Favorites, Unread, Locked Chats (PIN) & Personal Saved Notes
  const [chatSearch, setChatSearch] = useState('');
  const [chatFilter, setChatFilter] = useState<
    'all' | 'unread' | 'contacts' | 'favorites' | 'groups' | 'media' | 'locked'
  >('all');
  const [forwardPayload, setForwardPayload] = useState<SamvadForwardPayload | null>(null);
  const [forwardingDestId, setForwardingDestId] = useState<string | null>(null);
  const [favoriteChatIds, setFavoriteChatIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(SAMVAD_FAV_CHATS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [lockedChatIds, setLockedChatIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(SAMVAD_LOCKED_CHATS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [chatLockPin, setChatLockPin] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(SAMVAD_LOCK_PIN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [lockedChatsUnlocked, setLockedChatsUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pendingLockCircleId, setPendingLockCircleId] = useState<string | null>(null);

  const [lastReadMap, setLastReadMap] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const parsed = JSON.parse(window.localStorage.getItem(SAMVAD_LAST_READ_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [personalNotes, setPersonalNotes] = useState<PersonalNoteItem[]>([]);
  const [personalNoteDraft, setPersonalNoteDraft] = useState('');

  useEffect(() => {
    const uidKey = authUser?.uid || 'guest';
    try {
      const raw = window.localStorage.getItem(`darshandhana_samvad_personal_notes_${uidKey}`);
      const parsed = raw ? JSON.parse(raw) : [];
      setPersonalNotes(Array.isArray(parsed) ? (parsed as PersonalNoteItem[]) : []);
    } catch {
      setPersonalNotes([]);
    }
  }, [authUser?.uid]);

  const markCircleRead = useCallback((circleId: string) => {
    const now = Date.now();
    setLastReadMap((prev) => {
      const next = { ...prev, [circleId]: now };
      try {
        window.localStorage.setItem(SAMVAD_LAST_READ_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleFavoriteChat = useCallback(
    (circleId: string) => {
      setFavoriteChatIds((prev) => {
        const exists = prev.includes(circleId);
        const next = exists ? prev.filter((id) => id !== circleId) : [...prev, circleId];
        try {
          window.localStorage.setItem(SAMVAD_FAV_CHATS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        onToast(
          exists
            ? t('पसंदीदा से हटाया गया।', 'Removed from Favorites.')
            : t('पसंदीदा चैट में जोड़ा गया ★', 'Added to Favorite Chats ★')
        );
        return next;
      });
    },
    [onToast, t]
  );

  const handleToggleLockChat = useCallback(
    (circleId: string) => {
      const isLocked = lockedChatIds.includes(circleId);
      if (isLocked) {
        const next = lockedChatIds.filter((id) => id !== circleId);
        setLockedChatIds(next);
        try {
          window.localStorage.setItem(SAMVAD_LOCKED_CHATS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        onToast(t('चैट अनलॉक हो गई।', 'Chat unlocked.'));
        return;
      }
      if (!chatLockPin) {
        setPendingLockCircleId(circleId);
        setPinInput('');
        setPinError('');
        setPinModalOpen(true);
        return;
      }
      const next = [...lockedChatIds, circleId];
      setLockedChatIds(next);
      try {
        window.localStorage.setItem(SAMVAD_LOCKED_CHATS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      onToast(t('चैट लॉक्ड चैट्स में सुरक्षित कर दी गई 🔒', 'Chat moved to Locked Chats 🔒'));
    },
    [lockedChatIds, chatLockPin, onToast, t]
  );

  const handleSubmitPinModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pinInput.replace(/\D/g, '');
    if (cleanPin.length !== 4) {
      setPinError(t('कृपया 4 अंकों का PIN दर्ज करें।', 'Please enter a 4-digit PIN.'));
      return;
    }
    if (!chatLockPin) {
      setChatLockPin(cleanPin);
      setLockedChatsUnlocked(true);
      try {
        window.localStorage.setItem(SAMVAD_LOCK_PIN_KEY, cleanPin);
      } catch {
        // ignore
      }
      if (pendingLockCircleId) {
        const next = lockedChatIds.includes(pendingLockCircleId)
          ? lockedChatIds
          : [...lockedChatIds, pendingLockCircleId];
        setLockedChatIds(next);
        try {
          window.localStorage.setItem(SAMVAD_LOCKED_CHATS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        setPendingLockCircleId(null);
      }
      setPinModalOpen(false);
      setPinInput('');
      setPinError('');
      onToast(t('लॉक्ड चैट PIN सेट हो गया 🔒', 'Locked Chats PIN set 🔒'));
      return;
    }
    if (cleanPin !== chatLockPin) {
      setPinError(t('गलत PIN — कृपया फिर से प्रयास करें।', 'Incorrect PIN — please try again.'));
      return;
    }
    setLockedChatsUnlocked(true);
    setChatFilter('locked');
    setPinModalOpen(false);
    setPinInput('');
    setPinError('');
    onToast(t('लॉक्ड चैट्स अनलॉक हो गईं।', 'Locked Chats unlocked.'));
  };

  const selectSection = useCallback(
    (next: SamvadSectionId) => {
      setInternalSection(next);
      onSectionChange?.(next);
    },
    [onSectionChange]
  );

  // Keep Chats/Notes/Locked sub-states aligned whenever user switches Samvad category from bottom bar or top tabs
  useEffect(() => {
    if (currentSection === 'notes') {
      setActiveCircleId(PERSONAL_NOTES_CIRCLE_ID);
      setMobileChatOpen(true);
      return;
    }
    if (currentSection === 'locked') {
      setMobileChatOpen(false);
      if (chatLockPin && !lockedChatsUnlocked) {
        setPendingLockCircleId(null);
        setPinInput('');
        setPinError('');
        setPinModalOpen(true);
      } else {
        setChatFilter('locked');
      }
      return;
    }
    if (currentSection === 'chats') {
      setChatFilter((prev) => (prev === 'locked' ? 'all' : prev));
      setActiveCircleId((prev) =>
        prev === PERSONAL_NOTES_CIRCLE_ID ? 'circle-jharkhand-jobs' : prev
      );
      setMobileChatOpen(false);
    }
  }, [currentSection, chatLockPin, lockedChatsUnlocked]);

  const handleAddPersonalNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = personalNoteDraft.trim();
    if (!clean) return;
    if (!isVerifiedMember) {
      onSignIn();
      return;
    }
    const now = Date.now();
    const item: PersonalNoteItem = {
      id: `note-${now}`,
      text: clean,
      createdAt: formatSamvadTimestamp(now),
      createdAtMs: now,
    };
    const next = [...personalNotes, item];
    setPersonalNotes(next);
    setPersonalNoteDraft('');
    try {
      window.localStorage.setItem(
        `darshandhana_samvad_personal_notes_${authUser?.uid || 'guest'}`,
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };

  const handleDeletePersonalNote = (noteId: string) => {
    const next = personalNotes.filter((n) => n.id !== noteId);
    setPersonalNotes(next);
    try {
      window.localStorage.setItem(
        `darshandhana_samvad_personal_notes_${authUser?.uid || 'guest'}`,
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };

  // Unified Notification ON / OFF preference synced with the App Sidebar for BOTH apps
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() =>
    isSystemNotificationPrefEnabled()
  );

  useEffect(() => {
    const onUnifiedChange = (ev: Event) => {
      const customEv = ev as CustomEvent<{ enabled?: boolean }>;
      if (typeof customEv.detail?.enabled === 'boolean') {
        setNotificationsEnabled(customEv.detail.enabled);
      } else {
        setNotificationsEnabled(isSystemNotificationPrefEnabled());
      }
    };
    window.addEventListener(UNIFIED_NOTIF_CHANGE_EVENT, onUnifiedChange);
    return () => window.removeEventListener(UNIFIED_NOTIF_CHANGE_EVENT, onUnifiedChange);
  }, []);

  const notifBootstrappedRef = useRef(false);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const seenMomentIdsRef = useRef<Set<string>>(new Set());

  const myHandle = useMemo(
    () => getOrCreatePrivateHandle(authUser?.displayName),
    [authUser?.displayName]
  );
  const myUid = authUser?.uid || '';
  const myName = authUser?.displayName || (isAdminUser ? 'Admin' : t('दर्शन मित्र', 'Darshan Mitra'));

  // Mandatory User Responsibility & Safety Rules agreement (persisted per verified UID)
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  useEffect(() => {
    if (isAdminUser) {
      setAcceptedTerms(true);
      return;
    }
    if (!myUid || !isVerifiedMember) {
      setAcceptedTerms(false);
      return;
    }
    try {
      setAcceptedTerms(window.localStorage.getItem(`${TERMS_KEY_PREFIX}${myUid}`) === 'accepted');
    } catch {
      setAcceptedTerms(false);
    }
  }, [myUid, isVerifiedMember, isAdminUser]);

  const handleToggleAcceptTerms = (checked: boolean) => {
    setAcceptedTerms(checked);
    if (myUid) {
      try {
        if (checked) {
          window.localStorage.setItem(`${TERMS_KEY_PREFIX}${myUid}`, 'accepted');
        } else {
          window.localStorage.removeItem(`${TERMS_KEY_PREFIX}${myUid}`);
        }
      } catch {
        // ignore
      }
    }
  };

  const [safetyRulesModalOpen, setSafetyRulesModalOpen] = useState(false);

  const [joinedCodes, setJoinedCodes] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(JOINED_CODES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [joinCodeInput, setJoinCodeInput] = useState('');

  const [createCircleOpen, setCreateCircleOpen] = useState(false);
  const [newCircleName, setNewCircleName] = useState('');
  const [newCircleTopic, setNewCircleTopic] = useState(CIRCLE_TOPICS[0].value);
  const [newCircleDesc, setNewCircleDesc] = useState('');
  const [newCirclePrivate, setNewCirclePrivate] = useState(false);
  const [circleError, setCircleError] = useState<string | null>(null);

  const [composerMode, setComposerMode] = useState<'text' | 'poll'>('text');
  const [draftText, setDraftText] = useState('');
  const [draftPhotoUrl, setDraftPhotoUrl] = useState('');
  const [draftPhotoName, setDraftPhotoName] = useState('');
  const [draftAudioBlob, setDraftAudioBlob] = useState<Blob | null>(null);
  const [draftAudioPreview, setDraftAudioPreview] = useState('');
  const [draftVideoFile, setDraftVideoFile] = useState<File | null>(null);
  const [draftVideoPreview, setDraftVideoPreview] = useState('');
  const [draftVideoName, setDraftVideoName] = useState('');
  const [draftVideoSize, setDraftVideoSize] = useState(0);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSec, setVoiceSec] = useState(0);
  const [expiresInHours, setExpiresInHours] = useState<0 | 1 | 24>(0);
  const [replyingTo, setReplyingTo] = useState<SamvadMessage | null>(null);

  // Saved Normal Contacts & 1-on-1 Direct Contact Chat Modal State
  const [contacts, setContacts] = useState<SamvadContact[]>([]);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactNameDraft, setContactNameDraft] = useState('');
  const [contactPhoneDraft, setContactPhoneDraft] = useState('');
  const [contactAboutDraft, setContactAboutDraft] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [savingContact, setSavingContact] = useState(false);

  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [pollOpt3, setPollOpt3] = useState('');

  const [sendingMsg, setSendingMsg] = useState(false);
  const [copyrightReject, setCopyrightReject] = useState<{ banner: string; reason: string } | null>(
    null
  );
  const [msgNotice, setMsgNotice] = useState<string | null>(null);

  const [votedPolls, setVotedPolls] = useState<Record<string, string>>(() => {
    try {
      const raw = window.localStorage.getItem(VOTED_POLLS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const [momentModalOpen, setMomentModalOpen] = useState(false);
  const [momentCaption, setMomentCaption] = useState('');
  const [momentGradientIdx, setMomentGradientIdx] = useState(0);
  const [momentPhotoUrl, setMomentPhotoUrl] = useState('');
  const [momentPhotoName, setMomentPhotoName] = useState('');
  const [momentReject, setMomentReject] = useState<{ banner: string; reason: string } | null>(null);
  const [momentSaving, setMomentSaving] = useState(false);
  const [viewingMoment, setViewingMoment] = useState<SamvadMoment | null>(null);

  // Report Content Modal State
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'message' | 'moment';
    targetId: string;
    authorName: string;
    snippet: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<
    'illegal_scam' | 'harassment_abuse' | 'adult_unsafe' | 'copyright_copied' | 'spam_fake'
  >('illegal_scam');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const momentPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);

  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    type: 'message' | 'moment';
    id: string;
  } | null>(null);

  const canDeleteByAuthorUid = useCallback(
    (authorUid?: string | null): boolean => {
      if (isAdminUser) return true;
      return Boolean(isVerifiedMember && myUid && authorUid && authorUid === myUid);
    },
    [isAdminUser, isVerifiedMember, myUid]
  );

  const localBanRecord = useMemo(
    () => findLocalBan(myUid, authUser?.email),
    [myUid, authUser?.email, state]
  );
  const activeBanBanner = state.currentUserBan || (localBanRecord ? { reason: localBanRecord.reason, bannedAt: localBanRecord.bannedAt } : null);
  const isBannedUser = Boolean(activeBanBanner);

  const getCircleName = useCallback(
    (c: SamvadCircle) => {
      if (c.isDirect) {
        if (c.participantNames) {
          const otherEntry = Object.entries(c.participantNames).find(([k]) => k !== myUid);
          if (c.hostUid !== myUid) {
            const hostNameEntry = c.hostUid ? c.participantNames[c.hostUid] : c.hostName;
            return hostNameEntry || otherEntry?.[1] || c.hostName || c.name;
          }
          if (otherEntry?.[1]) {
            return c.name || otherEntry[1];
          }
        }
        return c.hostUid !== myUid ? c.hostName || c.name : c.name;
      }
      return SAMVAD_CIRCLE_I18N[c.id]?.name[lang] ?? c.name;
    },
    [lang, myUid]
  );
  const getCircleTopic = useCallback(
    (c: SamvadCircle) => SAMVAD_CIRCLE_I18N[c.id]?.topic[lang] ?? c.topic,
    [lang]
  );
  const getCircleDesc = useCallback(
    (c: SamvadCircle) => SAMVAD_CIRCLE_I18N[c.id]?.description[lang] ?? c.description,
    [lang]
  );
  const getMsgText = useCallback(
    (m: SamvadMessage) => SAMVAD_MESSAGE_I18N[m.id]?.text[lang] ?? m.text,
    [lang]
  );
  const getPollQuestionText = useCallback(
    (m: SamvadMessage) =>
      SAMVAD_MESSAGE_I18N[m.id]?.pollQuestion?.[lang] ?? m.pollQuestion ?? m.text,
    [lang]
  );
  const getPollOptionLabel = useCallback(
    (m: SamvadMessage, opt: SamvadPollOption) =>
      SAMVAD_MESSAGE_I18N[m.id]?.pollOptions?.[opt.id]?.[lang] ?? opt.label,
    [lang]
  );
  const getMomentCaption = useCallback(
    (m: SamvadMoment) => SAMVAD_MOMENT_I18N[m.id]?.[lang] ?? m.caption,
    [lang]
  );

  const reloadContacts = useCallback(async () => {
    if (!myUid) {
      setContacts([]);
      return;
    }
    const localList = loadCachedSamvadContacts(myUid);
    if (localList.length > 0) setContacts(localList);
    try {
      const headers = await getFirebaseAuthHeaders();
      const res = await fetch('/api/samvad/contacts', { cache: 'no-store', headers });
      if (isBackendRouteMissing(res)) return;
      if (!res.ok) return;
      const data = (await res.json()) as { contacts?: SamvadContact[] };
      if (Array.isArray(data.contacts)) {
        const merged = [...data.contacts];
        localList.forEach((lc) => {
          if (!merged.some((sc) => sc.phoneDigits === lc.phoneDigits)) merged.push(lc);
        });
        setContacts(merged);
        saveCachedSamvadContacts(myUid, merged);
      }
    } catch {
      // keep cached contacts
    }
  }, [myUid]);

  const reloadState = useCallback(async () => {
    try {
      const serverData = await fetchSamvadState(joinedCodes);
      setState(serverData);
      saveCachedSamvadState(serverData);
      setActiveCircleId((prev) =>
        serverData.circles.some((c) => c.id === prev) ? prev : serverData.circles[0]?.id || prev
      );
    } catch {
      const cached = loadCachedSamvadState();
      setState(cached);
      setActiveCircleId((prev) =>
        cached.circles.some((c) => c.id === prev) ? prev : cached.circles[0]?.id || prev
      );
    } finally {
      setLoading(false);
    }
  }, [joinedCodes]);

  useEffect(() => {
    void reloadState();
    void reloadContacts();
    const onSync = () => {
      void reloadState();
      void reloadContacts();
    };
    window.addEventListener(SAMVAD_SYNC_EVENT, onSync);
    return () => window.removeEventListener(SAMVAD_SYNC_EVENT, onSync);
  }, [reloadState, reloadContacts, authUser?.uid]);

  // Real-time WebSocket subscription for instant multi-user chat & video delivery
  useEffect(() => {
    if (typeof window === 'undefined' || !('WebSocket' in window)) return;
    let ws: WebSocket | null = null;
    let closedByCleanup = false;
    let retryTimer: number | null = null;
    let retryDelay = 2000;

    const connect = () => {
      if (closedByCleanup) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        ws = new WebSocket(`${proto}//${window.location.host}/ws/samvad-chat`);
        ws.onopen = () => {
          retryDelay = 2000;
        };
        ws.onmessage = () => {
          void reloadState();
        };
        ws.onerror = () => {
          // handled on close
        };
        ws.onclose = () => {
          if (closedByCleanup) return;
          retryTimer = window.setTimeout(() => {
            retryDelay = Math.min(30000, retryDelay * 1.6);
            connect();
          }, retryDelay);
        };
      } catch {
        // ignore static environment without WebSocket server
      }
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [reloadState]);

  useEffect(() => {
    if (loading) return;
    const currentMsgs = state.messages;
    const currentMoments = state.moments.filter((m) => !m.status || m.status === 'approved');

    if (!notifBootstrappedRef.current) {
      currentMsgs.forEach((m) => seenMsgIdsRef.current.add(m.id));
      currentMoments.forEach((m) => seenMomentIdsRef.current.add(m.id));
      notifBootstrappedRef.current = true;
      return;
    }

    const freshMsgs = currentMsgs.filter(
      (m) => !seenMsgIdsRef.current.has(m.id) && (!myUid || m.authorUid !== myUid)
    );
    const freshMoments = currentMoments.filter(
      (m) => !seenMomentIdsRef.current.has(m.id) && (!myUid || m.authorUid !== myUid)
    );

    currentMsgs.forEach((m) => seenMsgIdsRef.current.add(m.id));
    currentMoments.forEach((m) => seenMomentIdsRef.current.add(m.id));

    if (!notificationsEnabled) return;

    const latestMsg = freshMsgs[freshMsgs.length - 1];
    const latestMoment = freshMoments[0];

    if (latestMsg) {
      const preview = (latestMsg.text || latestMsg.pollQuestion || t('नई फोटो/वॉइस नोट', 'New photo/voice note')).slice(0, 70);
      const alertText = `${latestMsg.authorName}: ${preview}`;
      void sendSystemNotification({
        title: t('DarshanSamvad नया संदेश', 'New DarshanSamvad Message'),
        body: alertText,
        tag: `samvad-msg-${latestMsg.id}`,
        source: 'samvad',
      });
    } else if (latestMoment) {
      const caption = (latestMoment.caption || t('नया 24-घंटे मोमेंट', 'New 24-Hr Moment')).slice(0, 70);
      const alertText = `${latestMoment.authorName}: ${caption}`;
      void sendSystemNotification({
        title: t('DarshanSamvad नया मोमेंट', 'New DarshanSamvad Moment'),
        body: alertText,
        tag: `samvad-moment-${latestMoment.id}`,
        source: 'samvad',
      });
    }
  }, [loading, state.messages, state.moments, notificationsEnabled, myUid, t]);

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      if (draftAudioPreview.startsWith('blob:')) URL.revokeObjectURL(draftAudioPreview);
      if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
    };
  }, [draftAudioPreview, draftVideoPreview]);

  const visibleCircles = state.circles;

  const activeCircle = useMemo(
    () => visibleCircles.find((c) => c.id === activeCircleId) ?? visibleCircles[0] ?? null,
    [visibleCircles, activeCircleId]
  );

  const activeCircleMessages = useMemo(() => {
    if (!activeCircle) return [];
    return state.messages.filter((m) => m.circleId === activeCircle.id);
  }, [state.messages, activeCircle]);

  const pinnedMessages = useMemo(
    () => activeCircleMessages.filter((m) => m.pinned && m.status === 'approved'),
    [activeCircleMessages]
  );

  const approvedMoments = useMemo(
    () => state.moments.filter((m) => m.status === 'approved'),
    [state.moments]
  );

  const myPendingMoments = useMemo(
    () =>
      state.moments.filter(
        (m) => m.status !== 'approved' && Boolean(myUid) && m.authorUid === myUid
      ),
    [state.moments, myUid]
  );

  const requireVerifiedAccount = useCallback((): boolean => {
    if (!isVerifiedMember) {
      onToast(
        t(
          'सुरक्षा नियम: पोस्ट करने या जुड़ने के लिए पहले Google से Login / Sign Up करें।',
          'Safety Rule: Please Login / Sign Up with Google first.'
        )
      );
      return false;
    }
    if (isBannedUser) {
      onToast(
        t(
          'आपका खाता सुरक्षा नियमों के उल्लंघन के कारण स्थायी रूप से बंद है।',
          'Your account is permanently banned for safety policy violation.'
        )
      );
      return false;
    }
    return true;
  }, [isVerifiedMember, isBannedUser, onToast, t]);

  const handleJoinSecretRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireVerifiedAccount()) return;
    const code = joinCodeInput.trim();
    if (!/^\d{6}$/.test(code)) {
      onToast(t('सही 6-अंकों का सीक्रेट रूम कोड डालें।', 'Enter a valid 6-digit Secret Room code.'));
      return;
    }
    try {
      const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/samvad/circles/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({ joinCode: code }),
      });

      let matchedCircle: SamvadCircle | undefined;
      if (isBackendRouteMissing(res)) {
        const cached = loadCachedSamvadState();
        matchedCircle = [...state.circles, ...cached.circles].find(
          (c) => c.isPrivate && c.joinCode === code
        );
        if (!matchedCircle) {
          onToast(
            t('इस 6-अंकों के कोड का कोई सीक्रेट रूम नहीं मिला।', 'No Secret Room found for this 6-digit code.')
          );
          return;
        }
      } else {
        const data = (await res.json()) as { ok?: boolean; circle?: SamvadCircle; error?: string };
        if (!res.ok || !data.ok || !data.circle) {
          onToast(
            data.error ||
              t('इस 6-अंकों के कोड का कोई सीक्रेट रूम नहीं मिला।', 'No Secret Room found for this 6-digit code.')
          );
          return;
        }
        matchedCircle = data.circle;
      }

      const nextCodes = Array.from(new Set([...joinedCodes, code]));
      setJoinedCodes(nextCodes);
      try {
        window.localStorage.setItem(JOINED_CODES_KEY, JSON.stringify(nextCodes));
      } catch {
        // ignore
      }
      setState((prev) => ({
        ...prev,
        circles: [matchedCircle!, ...prev.circles.filter((c) => c.id !== matchedCircle!.id)],
      }));
      setActiveCircleId(matchedCircle.id);
      setMobileChatOpen(true);
      setJoinCodeInput('');
      emitSamvadSync();
      onToast(
        t(
          `सीक्रेट रूम "${matchedCircle.name}" में सुरक्षित एंट्री मिल गई!`,
          `Joined Secret Room "${matchedCircle.name}" safely!`
        )
      );
    } catch {
      onToast(t('सीक्रेट रूम जॉइन करने में त्रुटि आई।', 'Could not join Secret Room.'));
    }
  };

  const handleCreateCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    setCircleError(null);
    if (!requireVerifiedAccount()) return;
    if (!isAdminUser && !acceptedTerms) {
      setCircleError(
        t(
          'कृपया पहले नीचे दिए गए सुरक्षा और कानूनी ज़िम्मेदारी नियम स्वीकार (Tick) करें।',
          'Please accept the Safety & Legal Responsibility Rules first.'
        )
      );
      return;
    }

    const illegalAudit = auditSamvadSafety([newCircleName, newCircleTopic, newCircleDesc]);
    if (!illegalAudit.safe) {
      setCircleError(`${illegalAudit.banner} — ${illegalAudit.reason}`);
      return;
    }
    const audit = auditUploadForCopyright({
      textParts: [newCircleName, newCircleTopic, newCircleDesc],
    });
    if (!audit.allowed) {
      setCircleError(`${COPYRIGHT_REJECT_BANNER} — ${audit.reason}`);
      return;
    }

    try {
      const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/samvad/circles', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: newCircleName,
          topic: newCircleTopic,
          description: newCircleDesc,
          isPrivate: newCirclePrivate,
          hostHandle: myHandle,
          accentColor: newCirclePrivate ? '#7C3AED' : '#E11D48',
          acceptedTerms: true,
        }),
      });

      let createdCircle: SamvadCircle | undefined;
      if (isBackendRouteMissing(res)) {
        const cleanName = newCircleName.trim().slice(0, 80);
        if (!cleanName) {
          setCircleError(t('सर्किल का नाम लिखें।', 'Please enter a circle name.'));
          return;
        }
        const circleId = `circle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        createdCircle = {
          id: circleId,
          name: cleanName,
          topic: newCircleTopic,
          description: newCircleDesc.trim().slice(0, 260) || cleanName,
          hostName: myName,
          hostHandle: myHandle,
          hostUid: myUid,
          isPrivate: newCirclePrivate,
          joinCode: newCirclePrivate ? generateSecureSixDigitCode() : undefined,
          memberCount: 1,
          accentColor: newCirclePrivate ? '#7C3AED' : '#E11D48',
          createdAtMs: Date.now(),
        };
        if (authUser?.email) recordTargetAuthorEmail(circleId, authUser.email);
      } else {
        const data = (await res.json()) as {
          ok?: boolean;
          circle?: SamvadCircle;
          error?: string;
          reason?: string;
        };
        if (!res.ok || !data.ok || !data.circle) {
          setCircleError(
            data.reason
              ? `${data.error}: ${data.reason}`
              : data.error || t('सर्किल बन नहीं पाया।', 'Could not create circle.')
          );
          return;
        }
        createdCircle = data.circle;
      }

      if (createdCircle.joinCode) {
        const nextCodes = Array.from(new Set([...joinedCodes, createdCircle.joinCode]));
        setJoinedCodes(nextCodes);
        try {
          window.localStorage.setItem(JOINED_CODES_KEY, JSON.stringify(nextCodes));
        } catch {
          // ignore
        }
      }
      setState((prev) => {
        const next = { ...prev, circles: [createdCircle!, ...prev.circles] };
        saveCachedSamvadState(next);
        return next;
      });
      setActiveCircleId(createdCircle.id);
      setMobileChatOpen(true);
      setCreateCircleOpen(false);
      setNewCircleName('');
      setNewCircleDesc('');
      setNewCirclePrivate(false);
      emitSamvadSync();
      onToast(
        createdCircle.isPrivate
          ? t(
              `प्राइवेट सीक्रेट रूम बन गया! कोड: ${createdCircle.joinCode}`,
              `Private Secret Room created! Code: ${createdCircle.joinCode}`
            )
          : t(`नया सर्किल "${createdCircle.name}" बन गया!`, `New Circle "${createdCircle.name}" created!`)
      );
    } catch {
      setCircleError(t('नेटवर्क त्रुटि: सर्किल बन नहीं पाया।', 'Network error: could not create circle.'));
    }
  };

  const toggleVoiceRecording = async () => {
    if (!requireVerifiedAccount()) return;
    if (isRecordingVoice) {
      mediaRecorderRef.current?.stop();
      if (voiceTimerRef.current) {
        window.clearInterval(voiceTimerRef.current);
        voiceTimerRef.current = null;
      }
      setIsRecordingVoice(false);
      return;
    }
    setCopyrightReject(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      onToast(
        t('इस ब्राउज़र में लाइव वॉइस नोट उपलब्ध नहीं है।', 'Live voice recording is unavailable in this browser.')
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      voiceChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(voiceChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((tr) => tr.stop());
        if (blob.size > 0) {
          if (draftAudioPreview.startsWith('blob:')) URL.revokeObjectURL(draftAudioPreview);
          setDraftAudioBlob(blob);
          setDraftAudioPreview(URL.createObjectURL(blob));
          onToast(
            t('ओरिजिनल वॉइस नोट रिकॉर्ड हो गया! अब भेजें दबाएं।', 'Original Voice Note recorded! Tap Send.')
          );
        }
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setVoiceSec(0);
      setIsRecordingVoice(true);
      voiceTimerRef.current = window.setInterval(() => {
        setVoiceSec((s) => {
          if (s >= 59) {
            rec.stop();
            setIsRecordingVoice(false);
            if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
            return 60;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      onToast(
        t('वॉइस नोट के लिए माइक्रोफोन अनुमति दें।', 'Please allow microphone permission for voice notes.')
      );
    }
  };

  const handlePickChatPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!requireVerifiedAccount()) {
      e.target.value = '';
      return;
    }
    setCopyrightReject(null);
    if (!file.type.startsWith('image/')) {
      onToast(t('सिर्फ ओरिजिनल फोटो (JPG/PNG/WebP) चुनें।', 'Please select a valid photo (JPG/PNG/WebP).'));
      e.target.value = '';
      return;
    }
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: activeCircle?.name || 'DarshanSamvad',
        fileName: file.name,
        snippet: file.name,
        reason: audit.reason,
      });
      setCopyrightReject({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    try {
      const compressed = await compressPhotoFile(file);
      if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
      setDraftVideoFile(null);
      setDraftVideoPreview('');
      setDraftVideoName('');
      setDraftVideoSize(0);
      setDraftPhotoUrl(compressed);
      setDraftPhotoName(file.name);
      setComposerMode('text');
    } catch {
      onToast(t('फोटो लोड नहीं हो पाई।', 'Could not read photo file.'));
    }
    e.target.value = '';
  };

  const handlePickChatVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!requireVerifiedAccount()) {
      e.target.value = '';
      return;
    }
    setCopyrightReject(null);
    if (!file.type.startsWith('video/')) {
      onToast(
        t('सिर्फ ओरिजिनल वीडियो फाइल (MP4/WebM/MOV) चुनें।', 'Please select a valid video file (MP4/WebM/MOV).')
      );
      e.target.value = '';
      return;
    }
    if (file.size > 90 * 1024 * 1024) {
      onToast(
        t('वीडियो साइज 90 MB से कम रखें ताकि तेजी से भेजा जा सके।', 'Keep video size under 90 MB for fast sending.')
      );
      e.target.value = '';
      return;
    }
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: activeCircle?.name || 'DarshanSamvad',
        fileName: file.name,
        snippet: file.name,
        reason: audit.reason,
      });
      setCopyrightReject({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
    setDraftPhotoUrl('');
    setDraftPhotoName('');
    setDraftAudioBlob(null);
    if (draftAudioPreview.startsWith('blob:')) URL.revokeObjectURL(draftAudioPreview);
    setDraftAudioPreview('');
    setDraftVideoFile(file);
    setDraftVideoPreview(URL.createObjectURL(file));
    setDraftVideoName(file.name);
    setDraftVideoSize(file.size);
    setComposerMode('text');
    e.target.value = '';
  };

  const handleOpenDirectContactChat = async (contact: SamvadContact) => {
    if (!requireVerifiedAccount()) {
      onSignIn();
      return;
    }
    const digits = contact.phoneDigits || normalizeSamvadPhone(contact.phone);
    const localExisting = state.circles.find(
      (c) =>
        c.isDirect &&
        (c.participantPhones?.includes(digits) || c.topic === contact.phone)
    );
    if (localExisting) {
      setActiveCircleId(localExisting.id);
      markCircleRead(localExisting.id);
      setMobileChatOpen(true);
      return;
    }

    try {
      const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/samvad/direct-chats/open', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contactId: contact.id,
          contactName: contact.name,
          contactPhone: contact.phone,
        }),
      });
      let dmCircle: SamvadCircle | undefined;
      if (isBackendRouteMissing(res)) {
        dmCircle = {
          id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: contact.name,
          topic: contact.phone,
          description: `Direct Chat · ${contact.phone}`,
          hostName: myName,
          hostHandle: myHandle,
          hostUid: myUid,
          isPrivate: true,
          isDirect: true,
          participantUids: [myUid, ...(contact.linkedUid ? [contact.linkedUid] : [])],
          participantPhones: [digits],
          participantNames: { [myUid]: myName, [digits]: contact.name },
          memberCount: 2,
          accentColor: contact.avatarColor || '#059669',
          createdAtMs: Date.now(),
        };
      } else {
        const data = (await res.json()) as { ok?: boolean; circle?: SamvadCircle; error?: string };
        if (!res.ok || !data.ok || !data.circle) {
          onToast(data.error || t('चैट खुल नहीं पाई।', 'Could not open contact chat.'));
          return;
        }
        dmCircle = data.circle;
      }

      setState((prev) => {
        const next = {
          ...prev,
          circles: [dmCircle!, ...prev.circles.filter((c) => c.id !== dmCircle!.id)],
        };
        saveCachedSamvadState(next);
        return next;
      });
      setActiveCircleId(dmCircle.id);
      markCircleRead(dmCircle.id);
      setMobileChatOpen(true);
      emitSamvadSync();
    } catch {
      onToast(t('नेटवर्क त्रुटि: चैट खुल नहीं पाई।', 'Network error opening chat.'));
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (!requireVerifiedAccount()) {
      onSignIn();
      return;
    }
    const name = contactNameDraft.trim().slice(0, 60);
    const phone = contactPhoneDraft.trim().slice(0, 24);
    const about = contactAboutDraft.trim().slice(0, 120);
    const digits = normalizeSamvadPhone(phone);

    if (!name) {
      setContactError(t('कॉन्टैक्ट का नाम लिखें।', 'Please enter contact name.'));
      return;
    }
    if (digits.length < 6) {
      setContactError(t('सही मोबाइल नंबर डालें (6–10 अंक)।', 'Enter a valid mobile number (6–10 digits).'));
      return;
    }

    const illegalAudit = auditSamvadSafety([name, about]);
    if (!illegalAudit.safe) {
      setContactError(illegalAudit.reason);
      return;
    }
    const copyAudit = auditUploadForCopyright({ textParts: [name, about] });
    if (!copyAudit.allowed) {
      setContactError(copyAudit.reason);
      return;
    }

    setSavingContact(true);
    try {
      const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/samvad/contacts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name, phone, about }),
      });

      let savedContact: SamvadContact | undefined;
      if (isBackendRouteMissing(res)) {
        const now = Date.now();
        const palette = ['#059669', '#0F766E', '#BE123C', '#2563EB', '#7C3AED', '#D97706'];
        savedContact = {
          id: `ct-${now}-${Math.random().toString(36).slice(2, 6)}`,
          ownerUid: myUid,
          name,
          phone,
          phoneDigits: digits,
          about: about || undefined,
          avatarColor: palette[contacts.length % palette.length],
          createdAtMs: now,
          updatedAtMs: now,
        };
      } else {
        const data = (await res.json()) as { ok?: boolean; contact?: SamvadContact; error?: string };
        if (!res.ok || !data.ok || !data.contact) {
          setContactError(data.error || t('कॉन्टैक्ट सेव नहीं हो पाया।', 'Could not save contact.'));
          return;
        }
        savedContact = data.contact;
      }

      const nextContacts = [
        savedContact,
        ...contacts.filter((c) => c.phoneDigits !== savedContact!.phoneDigits && c.id !== savedContact!.id),
      ];
      setContacts(nextContacts);
      saveCachedSamvadContacts(myUid, nextContacts);
      setContactModalOpen(false);
      setContactNameDraft('');
      setContactPhoneDraft('');
      setContactAboutDraft('');
      onToast(t(`"${savedContact.name}" कॉन्टैक्ट सेव हो गया!`, `Contact "${savedContact.name}" saved!`));
      await handleOpenDirectContactChat(savedContact);
    } catch {
      setContactError(t('नेटवर्क त्रुटि: कॉन्टैक्ट सेव नहीं हो पाया।', 'Network error saving contact.'));
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (contact: SamvadContact) => {
    const next = contacts.filter((c) => c.id !== contact.id);
    setContacts(next);
    if (myUid) saveCachedSamvadContacts(myUid, next);
    try {
      const headers = await getFirebaseAuthHeaders();
      await fetch(`/api/samvad/contacts/${encodeURIComponent(contact.id)}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // keep optimistic deletion
    }
    onToast(t('कॉन्टैक्ट डिलीट कर दिया गया।', 'Contact removed.'));
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCircle) return;
    setCopyrightReject(null);
    setMsgNotice(null);

    if (!requireVerifiedAccount()) return;
    if (!isAdminUser && !acceptedTerms) {
      setMsgNotice(
        t(
          'मैसेज भेजने से पहले कृपया नीचे दिए गए सुरक्षा और कानूनी ज़िम्मेदारी नियम पर टिक (✓) करें।',
          'Please check the Safety & Legal Responsibility Rules box before posting.'
        )
      );
      return;
    }

    const cleanText = draftText.trim();
    const isPoll = composerMode === 'poll';
    const pollOpts = [pollOpt1, pollOpt2, pollOpt3]
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label) => ({ label }));

    if (isPoll) {
      if (!pollQuestion.trim() || pollOpts.length < 2) {
        setMsgNotice(
          t('पोल का सवाल और कम से कम 2 विकल्प लिखें।', 'Enter a poll question and at least 2 options.')
        );
        return;
      }
    } else if (!cleanText && !draftPhotoUrl && !draftAudioBlob && !draftVideoFile) {
      setMsgNotice(
        t(
          'अपना ओरिजिनल मैसेज लिखें, वीडियो चुनें, वॉइस नोट रिकॉर्ड करें या फोटो चुनें।',
          'Type an original message, attach a video, record a voice note, or attach a photo.'
        )
      );
      return;
    }

    const combinedText = isPoll
      ? `${pollQuestion} ${pollOpts.map((o) => o.label).join(' ')}`
      : cleanText;

    const illegalCheck = auditSamvadSafety([combinedText, draftPhotoName, draftVideoName]);
    if (!illegalCheck.safe) {
      setCopyrightReject({ banner: illegalCheck.banner, reason: illegalCheck.reason });
      onToast(illegalCheck.banner);
      return;
    }

    const safety = checkContentSafety(combinedText);
    if (!safety.safe) {
      setCopyrightReject({
        banner: t('सुरक्षा नियम उल्लंघन', 'Safety Policy Violation'),
        reason:
          safety.reason ||
          t('असुरक्षित या भ्रामक संदेश की अनुमति नहीं है।', 'Unsafe or misleading content is not allowed.'),
      });
      return;
    }

    const audit = auditUploadForCopyright({
      textParts: isPoll ? [pollQuestion, ...pollOpts.map((o) => o.label)] : [cleanText],
      fileName: draftVideoName || draftPhotoName,
    });
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: activeCircle.name,
        fileName: draftVideoName || draftPhotoName || undefined,
        snippet: (isPoll ? pollQuestion : cleanText).slice(0, 90),
        reason: audit.reason,
      });
      setCopyrightReject({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      return;
    }

    setSendingMsg(true);
    try {
      const msgId = `sm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      let mediaType: SamvadMessage['mediaType'] = isPoll ? 'poll' : 'text';
      let mediaUrl = '';
      let attachedFileName = draftPhotoName;
      let attachedFileSize: number | undefined;

      if (!isPoll && draftVideoFile) {
        mediaType = 'video';
        attachedFileName = draftVideoName || draftVideoFile.name;
        attachedFileSize = draftVideoSize || draftVideoFile.size;
        try {
          mediaUrl = await uploadSamvadMediaToServer(msgId, draftVideoFile, attachedFileName);
        } catch (uploadErr) {
          if (
            uploadErr instanceof Error &&
            uploadErr.message !== 'BACKEND_ROUTE_MISSING' &&
            !uploadErr.message.includes('Failed to fetch')
          ) {
            setCopyrightReject({
              banner: COPYRIGHT_REJECT_BANNER,
              reason: uploadErr.message,
            });
            setSendingMsg(false);
            return;
          }
          if (draftVideoFile.size <= 3 * 1024 * 1024) {
            mediaUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ''));
              reader.onerror = () => resolve('');
              reader.readAsDataURL(draftVideoFile);
            });
          } else {
            mediaUrl = draftVideoPreview;
          }
        }
      } else if (!isPoll && draftPhotoUrl) {
        mediaType = 'photo';
        mediaUrl = draftPhotoUrl;
      } else if (!isPoll && draftAudioBlob) {
        mediaType = 'audio';
        attachedFileSize = draftAudioBlob.size;
        try {
          mediaUrl = await uploadVoiceBlobToServer(msgId, draftAudioBlob);
        } catch {
          mediaUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => resolve('');
            reader.readAsDataURL(draftAudioBlob);
          });
        }
      }

      const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/samvad/messages', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: msgId,
          circleId: activeCircle.id,
          authorHandle: myHandle,
          text: isPoll ? pollQuestion.trim() : cleanText,
          mediaType,
          mediaUrl,
          originalFileName: attachedFileName,
          fileSizeBytes: attachedFileSize,
          pollQuestion: isPoll ? pollQuestion.trim() : undefined,
          pollOptions: isPoll ? pollOpts : undefined,
          replyToId: replyingTo?.id,
          replyToPreview: replyingTo
            ? `${replyingTo.authorName}: ${getMsgText(replyingTo).slice(0, 65)}`
            : undefined,
          expiresInHours,
          acceptedTerms: true,
        }),
      });

      let savedMessage: SamvadMessage | undefined;
      if (isBackendRouteMissing(res)) {
        const now = Date.now();
        savedMessage = {
          id: msgId,
          circleId: activeCircle.id,
          authorName: myName,
          authorHandle: myHandle,
          authorUid: myUid,
          text: isPoll ? pollQuestion.trim() : cleanText,
          mediaType,
          mediaUrl: mediaUrl || undefined,
          originalFileName: attachedFileName || undefined,
          fileSizeBytes: attachedFileSize,
          pollQuestion: isPoll ? pollQuestion.trim() : undefined,
          pollOptions: isPoll
            ? pollOpts.map((o, idx) => ({ id: `opt-${idx + 1}`, label: o.label, votes: 0 }))
            : undefined,
          replyToId: replyingTo?.id,
          replyToPreview: replyingTo
            ? `${replyingTo.authorName}: ${getMsgText(replyingTo).slice(0, 65)}`
            : undefined,
          expiresInHours,
          expiresAtMs: expiresInHours > 0 ? now + expiresInHours * 3600000 : undefined,
          pinned: false,
          reportCount: 0,
          reactions: { heart: 0, like: 0, fire: 0, namaste: 0 },
          status:
            activeCircle.isDirect || activeCircle.isPrivate || isAdminUser
              ? 'approved'
              : 'pending',
          createdAt: formatSamvadTimestamp(now),
          createdAtMs: now,
        };
        if (authUser?.email) recordTargetAuthorEmail(msgId, authUser.email);
      } else {
        const data = (await res.json()) as {
          ok?: boolean;
          message?: SamvadMessage;
          error?: string;
          reason?: string;
        };
        if (!res.ok || !data.ok || !data.message) {
          if (
            data.error === COPYRIGHT_REJECT_BANNER ||
            data.error === 'Illegal / Unsafe Content Blocked'
          ) {
            setCopyrightReject({
              banner: data.error,
              reason: data.reason || ORIGINAL_UPLOAD_WARNING,
            });
            onToast(data.error);
          } else {
            setMsgNotice(data.error || t('मैसेज भेजा नहीं जा सका।', 'Could not send message.'));
          }
          return;
        }
        savedMessage = data.message;
      }

      setState((prev) => {
        const next = {
          ...prev,
          messages: [
            ...prev.messages.filter((m) => m.id !== savedMessage!.id),
            savedMessage!,
          ],
        };
        saveCachedSamvadState(next);
        return next;
      });
      setDraftText('');
      setDraftPhotoUrl('');
      setDraftPhotoName('');
      setDraftVideoFile(null);
      if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
      setDraftVideoPreview('');
      setDraftVideoName('');
      setDraftVideoSize(0);
      setDraftAudioBlob(null);
      if (draftAudioPreview.startsWith('blob:')) URL.revokeObjectURL(draftAudioPreview);
      setDraftAudioPreview('');
      setPollQuestion('');
      setPollOpt1('');
      setPollOpt2('');
      setPollOpt3('');
      setComposerMode('text');
      setReplyingTo(null);
      emitSamvadSync();

      if (savedMessage.status === 'pending') {
        setMsgNotice(
          t(
            'आपका ओरिजिनल मैसेज एडमिन अप्रूवल के लिए भेज दिया गया है — अप्रूव होते ही सर्किल में सबको दिखेगा।',
            'Your original message has been sent for Admin approval — once approved, it will go live in the circle.'
          )
        );
        onToast(t('एडमिन अप्रूवल के लिए भेज दिया गया!', 'Sent for Admin approval!'));
      } else {
        onToast(
          activeCircle.isDirect
            ? t('मैसेज भेज दिया गया ✓✓', 'Message sent ✓✓')
            : activeCircle.isPrivate
              ? t('प्राइवेट रूम में मैसेज भेज दिया गया!', 'Message sent to Private Room!')
              : t('मैसेज लाइव हो गया!', 'Message is now live!')
        );
      }
    } catch {
      setMsgNotice(t('नेटवर्क त्रुटि: मैसेज भेजा नहीं जा सका।', 'Network error: failed to send message.'));
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSaveToCloudVault = useCallback(
    (label: string, text: string, mediaUrl?: string) => {
      const uidKey = authUser?.uid || 'guest';
      const noteText = [
        label ? `[Saved · ${label}]` : '',
        text || '',
        mediaUrl && !mediaUrl.startsWith('data:') ? mediaUrl : '',
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 800);
      if (!noteText) return;
      const now = Date.now();
      const note: PersonalNoteItem = {
        id: `note-${now}-${Math.random().toString(36).slice(2, 5)}`,
        text: noteText,
        createdAt: formatSamvadTimestamp(now),
        createdAtMs: now,
      };
      setPersonalNotes((prev) => {
        const next = [...prev, note].slice(-100);
        try {
          window.localStorage.setItem(
            `darshandhana_samvad_personal_notes_${uidKey}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
      onToast(t('क्लाउड वॉल्ट (Saved Notes) में सेव हो गया ✓', 'Saved to Cloud Vault ✓'));
    },
    [authUser?.uid, onToast, t]
  );

  const handleForwardToCircle = async (targetCircleId: string) => {
    if (!forwardPayload) return;
    if (targetCircleId === PERSONAL_NOTES_CIRCLE_ID) {
      handleSaveToCloudVault(
        forwardPayload.sourceLabel,
        forwardPayload.text,
        forwardPayload.mediaUrl
      );
      setForwardPayload(null);
      return;
    }
    if (!isVerifiedMember) {
      onSignIn();
      return;
    }
    const targetCircle = state.circles.find((c) => c.id === targetCircleId);
    if (!targetCircle) return;

    setForwardingDestId(targetCircleId);
    try {
      const authHeaders = await getFirebaseAuthHeaders();
      const msgId = `fwd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const res = await fetch('/api/samvad/messages', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          id: msgId,
          circleId: targetCircleId,
          text: forwardPayload.text,
          mediaType: forwardPayload.mediaType,
          mediaUrl: forwardPayload.mediaUrl || undefined,
          originalFileName: forwardPayload.originalFileName || undefined,
          fileSizeBytes: forwardPayload.fileSizeBytes,
          forwardedFrom: forwardPayload.sourceLabel,
          acceptedTerms: true,
          authorHandle: myHandle,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message?: SamvadMessage };
        if (data.message) {
          setState((prev) => {
            const next = {
              ...prev,
              messages: [...prev.messages, data.message!],
            };
            saveCachedSamvadState(next);
            return next;
          });
        }
        emitSamvadSync();
      }
      setForwardPayload(null);
      setActiveCircleId(targetCircleId);
      selectSection('chats');
      setMobileChatOpen(true);
      onToast(
        t(
          `"${getCircleName(targetCircle)}" में फॉरवर्ड किया गया ✓`,
          `Forwarded to "${getCircleName(targetCircle)}" ✓`
        )
      );
    } catch {
      onToast(t('फॉरवर्ड करने में त्रुटि आई।', 'Could not forward message.'));
    } finally {
      setForwardingDestId(null);
    }
  };

  const handleVotePoll = async (msgId: string, optionId: string) => {
    if (votedPolls[msgId]) {
      onToast(t('आप इस पोल पर वोट दे चुके हैं।', 'You have already voted on this poll.'));
      return;
    }
    const nextVotes = { ...votedPolls, [msgId]: optionId };
    setVotedPolls(nextVotes);
    try {
      window.localStorage.setItem(VOTED_POLLS_KEY, JSON.stringify(nextVotes));
    } catch {
      // ignore
    }
    try {
      const res = await fetch(`/api/samvad/messages/${encodeURIComponent(msgId)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: SamvadMessage };
      if (res.ok && data.message) {
        setState((prev) => ({
          ...prev,
          messages: prev.messages.map((m) => (m.id === msgId ? data.message! : m)),
        }));
      }
    } catch {
      // ignore
    }
  };

  const [subscribedCircleIds, setSubscribedCircleIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return ['circle-jharkhand-jobs'];
    try {
      const parsed = JSON.parse(window.localStorage.getItem('samvad_subscribed_circles_v1') || '[]');
      return Array.isArray(parsed) ? parsed : ['circle-jharkhand-jobs'];
    } catch {
      return ['circle-jharkhand-jobs'];
    }
  });

  const handleToggleSubscribeCircle = async (circle: { id: string; name: string; hostHandle: string }) => {
    const exists = subscribedCircleIds.includes(circle.id);
    const next = exists
      ? subscribedCircleIds.filter((id) => id !== circle.id)
      : [...subscribedCircleIds, circle.id];
    setSubscribedCircleIds(next);
    try {
      window.localStorage.setItem('samvad_subscribed_circles_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
    if (!exists) {
      onToast(t(`"${circle.name}" सब्सक्राइब हो गया!`, `Subscribed to "${circle.name}"!`));
      try {
        const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
        await fetch('/api/telemetry/event', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            app: 'samvad',
            actionType: 'subscribed_circle',
            summary: `Subscribed to Samvad Circle "${circle.name}" (${circle.hostHandle})`,
            channelId: circle.id,
            channelName: circle.name,
            channelHandle: circle.hostHandle,
          }),
        });
      } catch {
        // ignore
      }
    } else {
      onToast(t(`"${circle.name}" अनसब्सक्राइब किया गया।`, `Unsubscribed from "${circle.name}".`));
    }
  };

  const handleReactMessage = async (
    msgId: string,
    reaction: 'heart' | 'like' | 'fire' | 'namaste'
  ) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === msgId
          ? { ...m, reactions: { ...m.reactions, [reaction]: (m.reactions?.[reaction] ?? 0) + 1 } }
          : m
      ),
    }));
    try {
      const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
      await fetch(`/api/samvad/messages/${encodeURIComponent(msgId)}/react`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ reaction }),
      });
    } catch {
      // optimistic
    }
  };

  const handleModerateMsg = async (id: string, status: 'approved' | 'rejected') => {
    try {
      const headers = await getFirebaseAuthHeaders({
        'Content-Type': 'application/json',
        ...(ownerApiToken ? { 'X-Owner-Token': ownerApiToken } : {}),
      });
      const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}/moderate`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          status,
          rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined,
        }),
      });
      if (isBackendRouteMissing(res)) {
        if (!isAdminUser) {
          onToast(t('सिर्फ वेरिफाइड एडमिन अप्रूव कर सकता है।', 'Verified Admin login required.'));
          return;
        }
        setState((prev) => {
          const next = {
            ...prev,
            messages: prev.messages.map((m) =>
              m.id === id
                ? {
                    ...m,
                    status,
                    rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined,
                  }
                : m
            ),
          };
          saveCachedSamvadState(next);
          return next;
        });
        emitSamvadSync();
        onToast(
          status === 'approved'
            ? t('संवाद पोस्ट अप्रूव हो गई! पब्लिक को लाइव दिखेगी।', 'Samvad post approved! Now live for public.')
            : t('संवाद पोस्ट रिजेक्ट कर दी गई!', 'Samvad post rejected!')
        );
        return;
      }
      const data = (await res.json()) as { ok?: boolean; message?: SamvadMessage; error?: string };
      if (res.ok && data.message) {
        setState((prev) => {
          const next = {
            ...prev,
            messages: prev.messages.map((m) => (m.id === id ? data.message! : m)),
          };
          saveCachedSamvadState(next);
          return next;
        });
        emitSamvadSync();
        onToast(
          status === 'approved'
            ? t('संवाद पोस्ट अप्रूव हो गई! पब्लिक को लाइव दिखेगी।', 'Samvad post approved! Now live for public.')
            : t('संवाद पोस्ट रिजेक्ट कर दी गई!', 'Samvad post rejected!')
        );
      } else {
        onToast(data.error || t('मॉडरेशन विफल रहा।', 'Moderation failed.'));
      }
    } catch {
      onToast(t('मॉडरेशन विफल रहा।', 'Moderation failed.'));
    }
  };

  const handleTogglePin = async (id: string) => {
    try {
      const headers = await getFirebaseAuthHeaders(
        ownerApiToken ? { 'X-Owner-Token': ownerApiToken } : undefined
      );
      const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}/pin`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
      });
      if (isBackendRouteMissing(res)) {
        if (!isAdminUser) return;
        setState((prev) => {
          const next = {
            ...prev,
            messages: prev.messages.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)),
          };
          saveCachedSamvadState(next);
          return next;
        });
        return;
      }
      const data = (await res.json()) as { ok?: boolean; message?: SamvadMessage };
      if (res.ok && data.message) {
        setState((prev) => ({
          ...prev,
          messages: prev.messages.map((m) => (m.id === id ? data.message! : m)),
        }));
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteMsg = async (id: string) => {
    const target = state.messages.find((m) => m.id === id);
    if (!target || !canDeleteByAuthorUid(target.authorUid)) {
      onToast(
        t(
          'सिर्फ ऐप ओनर या जिसने मैसेज पोस्ट किया है वही डिलीट कर सकता है (तीसरा व्यक्ति नहीं)।',
          'Only the App Owner or original author can delete this message (no 3rd person).'
        )
      );
      setConfirmDeleteTarget(null);
      return;
    }
    try {
      const headers = await getFirebaseAuthHeaders(
        ownerApiToken ? { 'X-Owner-Token': ownerApiToken } : undefined
      );
      const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      if (isBackendRouteMissing(res)) {
        setState((prev) => {
          const next = { ...prev, messages: prev.messages.filter((m) => m.id !== id) };
          saveCachedSamvadState(next);
          return next;
        });
        if (authUser?.email) {
          appendLocalSafetyAudit({
            action: 'admin_deleted',
            actorUid: myUid,
            actorEmail: authUser.email,
            actorHandle: isAdminUser ? '@admin' : myHandle,
            targetId: id,
            reason: isAdminUser
              ? `Owner deleted message by ${target.authorHandle}`
              : `Author deleted own message (${target.authorHandle})`,
            snippet: target.text.slice(0, 120),
          });
        }
        setConfirmDeleteTarget(null);
        emitSamvadSync();
        onToast(t('मैसेज डिलीट कर दिया गया।', 'Message deleted.'));
        return;
      }
      if (!res.ok) {
        onToast(
          t(
            'सिर्फ ऐप ओनर या जिसने मैसेज पोस्ट किया है वही डिलीट कर सकता है।',
            'Only the App Owner or original author can delete this message.'
          )
        );
        setConfirmDeleteTarget(null);
        return;
      }
      setState((prev) => {
        const next = { ...prev, messages: prev.messages.filter((m) => m.id !== id) };
        saveCachedSamvadState(next);
        return next;
      });
      setConfirmDeleteTarget(null);
      emitSamvadSync();
      onToast(t('मैसेज डिलीट कर दिया गया।', 'Message deleted.'));
    } catch {
      onToast(t('डिलीट विफल रहा।', 'Delete failed.'));
    }
  };

  const handlePickMomentPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!requireVerifiedAccount()) {
      e.target.value = '';
      return;
    }
    setMomentReject(null);
    if (!file.type.startsWith('image/')) {
      onToast(t('सिर्फ ओरिजिनल फोटो चुनें।', 'Please select a valid original photo.'));
      e.target.value = '';
      return;
    }
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: myHandle,
        fileName: file.name,
        snippet: file.name,
        reason: audit.reason,
      });
      setMomentReject({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    try {
      const compressed = await compressPhotoFile(file);
      setMomentPhotoUrl(compressed);
      setMomentPhotoName(file.name);
    } catch {
      onToast(t('फोटो लोड नहीं हो पाई।', 'Could not load photo.'));
    }
    e.target.value = '';
  };

  const handleCreateMoment = async (e: React.FormEvent) => {
    e.preventDefault();
    setMomentReject(null);
    if (!requireVerifiedAccount()) return;
    if (!isAdminUser && !acceptedTerms) {
      setMomentReject({
        banner: t('सुरक्षा नियम स्वीकार करें', 'Accept Safety Rules'),
        reason: t(
          'मोमेंट पोस्ट करने से पहले कृपया सुरक्षा और कानूनी ज़िम्मेदारी नियम पर टिक (✓) करें।',
          'Please check the Safety & Legal Responsibility Rules box before posting.'
        ),
      });
      return;
    }

    const cleanCaption = momentCaption.trim();
    const hasPhoto = Boolean(momentPhotoUrl);

    if (!cleanCaption && !hasPhoto) {
      setMomentReject({
        banner: t('टेक्स्ट या फोटो डालें', 'Add Text or Photo'),
        reason: t(
          'कम से कम अपना ओरिजिनल टेक्स्ट लिखें या ओरिजिनल फोटो चुनें (बिना फोटो के सिर्फ टेक्स्ट भी पोस्ट होगा)।',
          'Write your original text or select an original photo (Text-only Moments work without a photo too).'
        ),
      });
      return;
    }

    const illegalAudit = auditSamvadSafety([cleanCaption, momentPhotoName]);
    if (!illegalAudit.safe) {
      setMomentReject({ banner: illegalAudit.banner, reason: illegalAudit.reason });
      onToast(illegalAudit.banner);
      return;
    }

    if (cleanCaption) {
      const safety = checkContentSafety(cleanCaption);
      if (!safety.safe) {
        setMomentReject({
          banner: t('सुरक्षा नियम उल्लंघन', 'Safety Policy Violation'),
          reason: safety.reason || t('असुरक्षित कंटेंट की अनुमति नहीं है।', 'Unsafe content is not allowed.'),
        });
        return;
      }
    }

    const audit = auditUploadForCopyright({
      textParts: [cleanCaption],
      fileName: momentPhotoName,
    });
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: myHandle,
        fileName: momentPhotoName || undefined,
        snippet: cleanCaption.slice(0, 90),
        reason: audit.reason,
      });
      setMomentReject({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      return;
    }

    const selectedGradient = MOMENT_GRADIENTS[momentGradientIdx].css;
    setMomentSaving(true);

    try {
      const payloadJson = JSON.stringify({
        authorHandle: myHandle,
        caption: cleanCaption,
        mediaType: hasPhoto ? 'photo' : 'text_card',
        mediaUrl: hasPhoto ? momentPhotoUrl : '',
        bgGradient: selectedGradient,
        originalFileName: momentPhotoName,
        acceptedTerms: true,
      });

      const sendMomentReq = async (forceRefresh: boolean) => {
        const headers = await getFirebaseAuthHeaders(
          { 'Content-Type': 'application/json' },
          forceRefresh
        );
        return fetch('/api/samvad/moments', {
          method: 'POST',
          headers,
          body: payloadJson,
        });
      };

      let res = await sendMomentReq(false);
      if (res.status === 401 && auth.currentUser && !auth.currentUser.isAnonymous) {
        res = await sendMomentReq(true);
      }

      let savedMoment: SamvadMoment | undefined;
      if (isBackendRouteMissing(res)) {
        // Static/SPA hosting mode (no Express /api/samvad/* server): all 4 safety rules were already enforced above
        const now = Date.now();
        const momentId = `mom-${now}-${Math.random().toString(36).slice(2, 5)}`;
        savedMoment = {
          id: momentId,
          authorName: myName,
          authorHandle: myHandle,
          authorUid: myUid,
          caption: cleanCaption,
          mediaType: hasPhoto ? 'photo' : 'text_card',
          mediaUrl: hasPhoto ? momentPhotoUrl : undefined,
          bgGradient: selectedGradient,
          originalFileName: momentPhotoName || undefined,
          views: 0,
          likes: 0,
          reportCount: 0,
          status: isAdminUser ? 'approved' : 'pending',
          createdAt: formatSamvadTimestamp(now),
          createdAtMs: now,
          expiresAtMs: now + 86400000,
        };
        if (authUser?.email) recordTargetAuthorEmail(momentId, authUser.email);
      } else {
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as {
          ok?: boolean;
          moment?: SamvadMoment;
          error?: string;
          reason?: string;
        };

        if (!res.ok || !data.ok || !data.moment) {
          setMomentReject({
            banner: data.error || t('मोमेंट पोस्ट नहीं हुआ', 'Could Not Post Moment'),
            reason: data.reason || data.error || t('कृपया दोबारा प्रयास करें।', 'Please try again.'),
          });
          onToast(data.error || t('मोमेंट पोस्ट नहीं हुआ।', 'Could not post moment.'));
          return;
        }
        savedMoment = data.moment;
      }

      setState((prev) => {
        const next = {
          ...prev,
          moments: [savedMoment!, ...prev.moments.filter((x) => x.id !== savedMoment!.id)],
        };
        saveCachedSamvadState(next);
        return next;
      });
      setMomentCaption('');
      setMomentPhotoUrl('');
      setMomentPhotoName('');
      setMomentModalOpen(false);
      selectSection('moments');
      emitSamvadSync();
      onToast(
        savedMoment.status === 'pending'
          ? t(
              '24-घंटे का मोमेंट एडमिन अप्रूवल के लिए भेज दिया गया! अप्रूव होते ही सबको दिखेगा।',
              '24-Hr Moment sent for Admin approval! Once approved, it will be visible to everyone.'
            )
          : t('24-घंटे का मोमेंट तुरंत लाइव हो गया!', '24-Hr Moment is now live!')
      );
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setMomentReject({
        banner: t('नेटवर्क त्रुटि', 'Network Error'),
        reason: t(
          `सर्वर से कनेक्ट नहीं हो पाया${detail}। कृपया एक बार पेज रिफ्रेश करके दोबारा प्रयास करें।`,
          `Could not reach server${detail}. Please refresh once and try again.`
        ),
      });
    } finally {
      setMomentSaving(false);
    }
  };

  const handleOpenMoment = (m: SamvadMoment) => {
    setViewingMoment(m);
    setState((prev) => ({
      ...prev,
      moments: prev.moments.map((x) => (x.id === m.id ? { ...x, views: (x.views || 0) + 1 } : x)),
    }));
    void fetch(`/api/samvad/moments/${encodeURIComponent(m.id)}/view`, { method: 'POST' })
      .then((r) => r.json())
      .then((d: { ok?: boolean; moment?: SamvadMoment }) => {
        if (d.ok && d.moment) {
          setState((prev) => ({
            ...prev,
            moments: prev.moments.map((x) => (x.id === m.id ? d.moment! : x)),
          }));
        }
      })
      .catch(() => {});
  };

  const handleLikeMoment = async (m: SamvadMoment) => {
    const bumpLikes = (item: SamvadMoment) => ({ ...item, likes: (item.likes || 0) + 1 });
    setState((prev) => {
      const next = {
        ...prev,
        moments: prev.moments.map((x) => (x.id === m.id ? bumpLikes(x) : x)),
      };
      saveCachedSamvadState(next);
      return next;
    });
    setViewingMoment((cur) => (cur && cur.id === m.id ? bumpLikes(cur) : cur));

    try {
      const res = await fetch(`/api/samvad/moments/${encodeURIComponent(m.id)}/like`, {
        method: 'POST',
      });
      const d = (await res.json()) as { ok?: boolean; moment?: SamvadMoment };
      if (res.ok && d.moment) {
        setState((prev) => ({
          ...prev,
          moments: prev.moments.map((x) => (x.id === m.id ? d.moment! : x)),
        }));
        setViewingMoment((cur) => (cur && cur.id === m.id ? d.moment! : cur));
      }
    } catch {
      // optimistic
    }
  };

  const handleDeleteMoment = async (id: string) => {
    const target = state.moments.find((x) => x.id === id);
    if (!target || !canDeleteByAuthorUid(target.authorUid)) {
      onToast(
        t(
          'सिर्फ ऐप ओनर या जिसने फोटो/मोमेंट पोस्ट किया है वही डिलीट कर सकता है (तीसरा व्यक्ति नहीं)।',
          'Only the App Owner or original author can delete this moment (no 3rd person).'
        )
      );
      setConfirmDeleteTarget(null);
      return;
    }
    try {
      const headers = await getFirebaseAuthHeaders();
      const res = await fetch(`/api/samvad/moments/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (isBackendRouteMissing(res)) {
        setState((prev) => {
          const next = { ...prev, moments: prev.moments.filter((x) => x.id !== id) };
          saveCachedSamvadState(next);
          return next;
        });
        if (authUser?.email) {
          appendLocalSafetyAudit({
            action: 'admin_deleted',
            actorUid: myUid,
            actorEmail: authUser.email,
            actorHandle: isAdminUser ? '@admin' : myHandle,
            targetId: id,
            reason: isAdminUser
              ? `Owner deleted moment by ${target.authorHandle}`
              : `Author deleted own moment (${target.authorHandle})`,
            snippet: (target.caption || target.originalFileName || 'Photo Moment').slice(0, 120),
          });
        }
        if (viewingMoment?.id === id) setViewingMoment(null);
        setConfirmDeleteTarget(null);
        emitSamvadSync();
        onToast(t('मोमेंट डिलीट कर दिया गया।', 'Moment deleted.'));
        return;
      }
      if (!res.ok) {
        onToast(
          t(
            'सिर्फ ऐप ओनर या जिसने फोटो/मोमेंट पोस्ट किया है वही डिलीट कर सकता है।',
            'Only the App Owner or original author can delete this moment.'
          )
        );
        setConfirmDeleteTarget(null);
        return;
      }
      setState((prev) => {
        const next = { ...prev, moments: prev.moments.filter((x) => x.id !== id) };
        saveCachedSamvadState(next);
        return next;
      });
      if (viewingMoment?.id === id) setViewingMoment(null);
      setConfirmDeleteTarget(null);
      emitSamvadSync();
      onToast(t('मोमेंट डिलीट कर दिया गया।', 'Moment deleted.'));
    } catch {
      onToast(t('डिलीट विफल रहा।', 'Delete failed.'));
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    if (!requireVerifiedAccount()) return;

    setReportSubmitting(true);
    try {
      const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/samvad/report', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          targetType: reportTarget.targetType,
          targetId: reportTarget.targetId,
          reason: reportReason,
          details: reportDetails.trim(),
        }),
      });

      let alreadyReported = false;
      let autoHidden = false;

      if (isBackendRouteMissing(res)) {
        const targetMsg =
          reportTarget.targetType === 'message'
            ? state.messages.find((m) => m.id === reportTarget.targetId)
            : undefined;
        const targetMom =
          reportTarget.targetType === 'moment'
            ? state.moments.find((m) => m.id === reportTarget.targetId)
            : undefined;
        const result = submitLocalSafetyReport({
          targetType: reportTarget.targetType,
          targetId: reportTarget.targetId,
          targetAuthorUid: targetMsg?.authorUid || targetMom?.authorUid || 'unknown',
          targetAuthorName: reportTarget.authorName,
          targetAuthorHandle: targetMsg?.authorHandle || targetMom?.authorHandle || '@member',
          targetSnippet: reportTarget.snippet,
          reason: reportReason,
          details: reportDetails.trim(),
          reporterUid: myUid,
          reporterEmail: authUser?.email || '',
          reporterName: myName,
        });
        alreadyReported = result.alreadyReported;
        autoHidden = result.autoHidden;
        if (!alreadyReported) {
          setState((prev) => {
            const next: SamvadState = {
              ...prev,
              messages:
                reportTarget.targetType === 'message'
                  ? prev.messages.map((m) =>
                      m.id === reportTarget.targetId
                        ? {
                            ...m,
                            reportCount: result.reportCount,
                            status: result.autoHidden ? 'rejected' : m.status,
                          }
                        : m
                    )
                  : prev.messages,
              moments:
                reportTarget.targetType === 'moment'
                  ? prev.moments.map((m) =>
                      m.id === reportTarget.targetId
                        ? {
                            ...m,
                            reportCount: result.reportCount,
                            status: result.autoHidden ? 'rejected' : m.status,
                          }
                        : m
                    )
                  : prev.moments,
            };
            saveCachedSamvadState(next);
            return next;
          });
        }
      } else {
        const data = (await res.json()) as {
          ok?: boolean;
          alreadyReported?: boolean;
          autoHidden?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          onToast(data.error || t('रिपोर्ट सबमिट नहीं हो पाई।', 'Could not submit report.'));
          return;
        }
        alreadyReported = Boolean(data.alreadyReported);
        autoHidden = Boolean(data.autoHidden);
      }

      setReportTarget(null);
      setReportDetails('');
      emitSamvadSync();
      if (autoHidden) {
        onToast(
          t(
            'रिपोर्ट दर्ज हो गई! 3+ रिपोर्ट होने के कारण यह पोस्ट ऑटो-हाइड कर दी गई है।',
            'Report submitted! This post was automatically hidden after 3+ reports.'
          )
        );
      } else if (alreadyReported) {
        onToast(t('आप पहले ही इस पोस्ट को रिपोर्ट कर चुके हैं।', 'You already reported this post.'));
      } else {
        onToast(
          t(
            'रिपोर्ट एडमिन सेफ्टी वॉल्ट में भेज दी गई है। धन्यवाद!',
            'Report sent to Admin Safety Vault. Thank you!'
          )
        );
      }
    } catch {
      onToast(t('नेटवर्क त्रुटि: रिपोर्ट नहीं भेजी जा सकी।', 'Network error submitting report.'));
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Permanent Ban Warning Banner */}
      {isBannedUser && activeBanBanner && (
        <section className="rounded-2xl bg-red-700 text-white p-4 shadow-md flex items-start gap-3">
          <UserX className="w-6 h-6 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-sm sm:text-base font-extrabold">
              {t(
                'आपका संवाद खाता स्थायी रूप से बंद (Permanently Banned) कर दिया गया है',
                'Your Samvad Account is Permanently Banned'
              )}
            </h2>
            <p className="text-xs text-red-100">
              {t('कारण:', 'Reason:')} {activeBanBanner.reason} · {activeBanBanner.bannedAt}
            </p>
          </div>
        </section>
      )}

      {/* Top DarshanSamvad Workspace Header with Language Toggle, Safety Rules & Verified Login */}
      <section className="rounded-3xl bg-gradient-to-br from-[#23030D] via-[#4C0519] to-[#064E3B] border border-[#D4A13E]/40 p-4 sm:p-6 shadow-md space-y-4 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ring-2 ring-white/90 shadow-md shrink-0 bg-white p-[1px]">
              <div className="w-full h-full rounded-[14px] overflow-hidden bg-white">
                <img
                  src={darshanDualAppLogo}
                  alt="DarshanSamvad App Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-[#23030D] shadow-sm">
                2
              </span>
            </div>
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-extrabold text-[#F5D37A] flex flex-wrap items-center gap-1.5">
                <MessageCircleHeart className="w-4 h-4 shrink-0" />
                <span>
                  {t(
                    '2 · दर्शनसंवाद (DarshanSamvad)',
                    '2 · DarshanSamvad · Safe Community Chats & Moments'
                  )}
                </span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white text-balance">
                {t(
                  'दर्शनसंवाद: सुरक्षित चैट, कॉन्टैक्ट्स, मोमेंट्स व क्लाउड वॉल्ट',
                  'DarshanSamvad: Safe Chats, Contacts, Moments & Cloud Vault'
                )}
              </h1>
              <p className="text-xs sm:text-sm text-rose-100/90">
                {isVerifiedMember ? (
                  <>
                    <strong className="text-emerald-300">
                      {t('✓ सत्यापित खाता:', '✓ Verified Account:')}
                    </strong>{' '}
                    <strong className="font-mono-num text-[#F5D37A]">{myHandle}</strong>{' '}
                    <span aria-hidden="true">·</span>{' '}
                    {t('100% कॉपीराइट-फ्री व सुरक्षित', '100% Copyright-Free & Safe')}
                  </>
                ) : (
                  <>
                    <strong className="text-amber-300">
                      {t('गेस्ट व्यू (सिर्फ पढ़ने के लिए):', 'Guest View (Read-Only):')}
                    </strong>{' '}
                    {t(
                      'चैट, चैनल, मोमेंट या रूम बनाने के लिए Login / Sign Up करें',
                      'Login / Sign up to post Chats, Channels, Moments or Rooms'
                    )}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onSwitchToDarshanDhana && (
              <button
                type="button"
                onClick={onSwitchToDarshanDhana}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-[#F5D37A] text-xs font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
                title={t('ऐप 1: DarshanDhana पर वापस जाएं', 'Switch to App 1: DarshanDhana')}
              >
                <span className="w-5 h-5 rounded-md overflow-hidden ring-1 ring-[#FF7A00]/60 bg-white shrink-0">
                  <img
                    src={darshanDualAppLogo}
                    alt=""
                    className="w-full h-full object-contain"
                  />
                </span>
                <span>1 · DarshanDhana</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSafetyRulesModalOpen(true)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-[#F5D37A] shrink-0" />
              <span>{t('सुरक्षा नियम', 'Safety Rules')}</span>
            </button>

            {!isVerifiedMember ? (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F5D37A] hover:bg-amber-300 text-[#23030D] text-xs font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{t('Login / Sign Up', 'Login / Sign Up')}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isBannedUser}
                onClick={() => {
                  setMomentReject(null);
                  setMomentModalOpen(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{t('24-घंटे मोमेंट डालें', 'Post 24-Hr Moment')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Segmented Samvad Category Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-white/15">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/25 border border-white/15 overflow-x-auto no-scrollbar">
            {(
              [
                {
                  id: 'chats',
                  label: t('चैट्स', 'Chats'),
                  icon: MessageCircleHeart,
                },
                {
                  id: 'moments',
                  label: t(`मोमेंट्स (${approvedMoments.length})`, `Moments (${approvedMoments.length})`),
                  icon: Sparkles,
                },
                {
                  id: 'cards',
                  label: t('रॉयल कार्ड्स (60)', 'Royal Cards (60)'),
                  icon: Crown,
                },
                {
                  id: 'rooms',
                  label: t('सीक्रेट रूम', 'Secret Rooms'),
                  icon: KeyRound,
                },
                {
                  id: 'notes',
                  label: t('सेव्ड क्लाउड', 'Saved Cloud'),
                  icon: BookmarkCheck,
                },
                {
                  id: 'locked',
                  label:
                    lockedChatIds.length > 0
                      ? `${t('लॉक्ड', 'Locked')} (${lockedChatIds.length})`
                      : t('लॉक्ड चैट्स', 'Locked'),
                  icon: Lock,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = currentSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectSection(tab.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#F5D37A] text-[#23030D] shadow-sm'
                      : 'text-rose-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-emerald-200 shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {isAdminUser
                ? t(
                    'एडमिन वेरिफाइड: तुरंत लाइव ब्रॉडकास्ट',
                    'Admin Verified: Instant Live Broadcasts'
                  )
                : t(
                    'वेरिफाइड लॉगिन + ऑटो इलीगल/कॉपीराइट शील्ड',
                    'Verified Login + Auto Illegal/Copyright Shield'
                  )}
            </span>
          </div>
        </div>
      </section>

      {/* 24-Hr Original Moments Quick Strip (shown only in Chats view so every category stays clean!) */}
      {currentSection === 'chats' && (
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
            {t(
              `24-घंटे के ओरिजिनल मोमेंट्स (${approvedMoments.length})`,
              `24-Hr Original Moments (${approvedMoments.length})`
            )}
          </h2>
          <span className="text-xs text-[#881337]">
            {t('24 घंटे में ऑटो-एक्सपायर', 'Auto-Expires in 24h')}
          </span>
        </div>

        <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            disabled={isBannedUser}
            onClick={() => {
              if (!isVerifiedMember) {
                onSignIn();
                return;
              }
              setMomentReject(null);
              setMomentModalOpen(true);
            }}
            className="w-36 sm:w-40 shrink-0 rounded-2xl bg-[#FFF5F7] border-2 border-dashed border-[#FDA4AF] hover:border-[#E11D48] disabled:opacity-50 p-3.5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors"
          >
            <span className="w-11 h-11 rounded-2xl bg-[#E11D48] text-white flex items-center justify-center shadow-sm">
              {isVerifiedMember ? <Plus className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
            </span>
            <span className="font-display text-xs font-extrabold text-[#4C0519]">
              {isVerifiedMember
                ? t('अपना मोमेंट डालें', 'Add Your Moment')
                : t('लॉगिन कर मोमेंट डालें', 'Login to Post')}
            </span>
            <span className="text-[11px] text-[#881337]">
              {t('टेक्स्ट या फोटो मोमेंट', 'Text or Photo Moment')}
            </span>
          </button>

          {approvedMoments.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleOpenMoment(m)}
              style={{ background: m.bgGradient }}
              className="relative w-44 sm:w-52 h-40 shrink-0 rounded-2xl overflow-hidden text-left text-white shadow-sm hover:scale-[1.01] transition-transform cursor-pointer flex flex-col justify-between p-3"
            >
              {m.mediaType === 'photo' && m.mediaUrl && (
                <img
                  src={m.mediaUrl}
                  alt={getMomentCaption(m) || m.authorName}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/25" />

              <div className="relative z-10 flex items-center justify-between gap-1 text-[11px] font-bold text-white/95">
                <span className="truncate">{m.authorName}</span>
                <span className="font-mono-num shrink-0 text-rose-200 inline-flex items-center gap-0.5">
                  <Heart className="w-3 h-3 fill-current" /> {m.likes ?? 0}
                </span>
              </div>

              <div className="relative z-10 space-y-1">
                <p className="text-xs font-semibold leading-snug line-clamp-3 text-white">
                  {getMomentCaption(m) || t('ओरिजिनल फोटो मोमेंट', 'Original Photo Moment')}
                </p>
                <div className="text-[10px] text-white/80 font-mono-num">
                  {m.views} {t('व्यूज़', 'views')} · {m.createdAt}
                </div>
              </div>
            </button>
          ))}
        </div>

        {myPendingMoments.length > 0 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs text-amber-950 font-bold">
            {t(
              `आपके ${myPendingMoments.length} मोमेंट एडमिन अप्रूवल क्यू में हैं (अप्रूव होते ही सबको दिखेंगे)।`,
              `You have ${myPendingMoments.length} Moment(s) awaiting Admin approval (visible to everyone once approved).`
            )}
          </div>
        )}
      </section>
      )}

      {/* VIEW 1: CHATS, PERSONAL SAVED NOTES & PIN-LOCKED CHATS */}
      {(currentSection === 'chats' ||
        currentSection === 'notes' ||
        currentSection === 'locked') &&
        (currentSection === 'locked' && chatLockPin && !lockedChatsUnlocked ? (
          <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-8 text-center space-y-4 max-w-lg mx-auto">
            <span className="w-14 h-14 mx-auto rounded-2xl bg-[#4C0519] text-[#FDE047] flex items-center justify-center shadow-md">
              <Lock className="w-7 h-7" />
            </span>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
                {t('लॉक्ड चैट्स PIN से सुरक्षित हैं', 'Locked Chats are PIN Protected')}
              </h2>
              <p className="text-xs text-[#881337]">
                {t(
                  'अपनी प्राइवेट लॉक्ड चैट्स देखने के लिए अपना 4-अंकों का PIN दर्ज करें।',
                  'Enter your 4-digit private PIN to view your locked chats.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingLockCircleId(null);
                setPinInput('');
                setPinError('');
                setPinModalOpen(true);
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Unlock className="w-4 h-4" />
              <span>{t('4-अंकों का PIN डालकर अनलॉक करें', 'Enter 4-Digit PIN to Unlock')}</span>
            </button>
          </section>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN: WhatsApp-style Copyright-Free Chats & Contacts Directory */}
          <aside
            className={`relative lg:col-span-4 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 pb-20 space-y-3.5 ${
              mobileChatOpen ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
                {t('चैट्स और कॉन्टैक्ट्स', 'Chats')}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isBannedUser}
                  onClick={() => {
                    if (!isVerifiedMember) {
                      onSignIn();
                      return;
                    }
                    setContactError(null);
                    setContactModalOpen(true);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t('कॉन्टैक्ट सेव', 'Save Contact')}</span>
                </button>
                <button
                  type="button"
                  disabled={isBannedUser}
                  onClick={() => {
                    if (!isVerifiedMember) {
                      onSignIn();
                      return;
                    }
                    setCreateCircleOpen((v) => !v);
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  title={t('नया ग्रुप या सीक्रेट रूम बनाएं', 'Create Group or Secret Room')}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('ग्रुप', 'Group')}</span>
                </button>
              </div>
            </div>

            {/* Join Private 6-Digit Secret Room */}
            <form onSubmit={handleJoinSecretRoom} className="flex items-center gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-[#9F1239] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={t('6-अंकों का सीक्रेट रूम कोड', '6-Digit Secret Room Code')}
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-mono-num text-[#4C0519]"
                />
              </div>
              <button
                type="submit"
                disabled={isBannedUser}
                className="h-10 px-3.5 rounded-xl bg-[#4C0519] hover:bg-[#881337] disabled:opacity-50 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                {t('जुड़ें', 'Join')}
              </button>
            </form>

            {/* Create Circle / Private Secret Room Form */}
            {createCircleOpen && isVerifiedMember && !isBannedUser && (
              <form
                onSubmit={handleCreateCircle}
                className="rounded-2xl bg-white border border-[#FDA4AF] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-extrabold text-[#4C0519]">
                    {t('नया ग्रुप या प्राइवेट सीक्रेट रूम बनाएं', 'Create New Group or Secret Room')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCreateCircleOpen(false)}
                    className="w-7 h-7 rounded-lg bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  required
                  value={newCircleName}
                  onChange={(e) => setNewCircleName(e.target.value)}
                  placeholder={t('ग्रुप / रूम का नाम (जैसे राँची परिवार)', 'Group / Room name (e.g. Ranchi Family)')}
                  className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs text-[#4C0519]"
                />

                <select
                  value={newCircleTopic}
                  onChange={(e) => setNewCircleTopic(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                >
                  {CIRCLE_TOPICS.map((tp) => (
                    <option key={tp.value} value={tp.value}>
                      {lang === 'hi' ? tp.hi : tp.en}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={newCircleDesc}
                  onChange={(e) => setNewCircleDesc(e.target.value)}
                  placeholder={t('छोटा विवरण लिखें...', 'Short description...')}
                  className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs text-[#4C0519]"
                />

                <label className="flex items-start gap-2 text-xs font-semibold text-[#4C0519] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCirclePrivate}
                    onChange={(e) => setNewCirclePrivate(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#7C3AED]"
                  />
                  <span>
                    {t(
                      'प्राइवेट सीक्रेट रूम बनाएं (6-अंकों का कोड मिलेगा — सिर्फ परिवार/दोस्त जुड़ सकेंगे)',
                      'Create as Private Secret Room (6-digit invite code for family/friends only)'
                    )}
                  </span>
                </label>

                {!isAdminUser && (
                  <label className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-300 p-2.5 text-[11px] font-semibold text-amber-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => handleToggleAcceptTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#BE123C] shrink-0"
                    />
                    <span>
                      {t(
                        'मैं मानता हूँ कि इस रूम और मेरी पोस्ट की पूरी कानूनी ज़िम्मेदारी मेरी अपनी है (गैर-कानूनी/अश्लील/स्कैम पर अकाउंट बैन होगा)।',
                        'I accept full legal responsibility for this room & my posts (illegal, scam, or abusive content leads to permanent ban).'
                      )}
                    </span>
                  </label>
                )}

                {circleError && <p className="text-xs font-bold text-red-700">{circleError}</p>}

                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
                >
                  {newCirclePrivate
                    ? t('प्राइवेट सीक्रेट रूम बनाएं', 'Create Private Secret Room')
                    : t('ग्रुप बनाएं', 'Create Group')}
                </button>
              </form>
            )}

            {/* Search Chats & Contacts Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#9F1239] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder={t('नाम, नंबर या चैट खोजें...', 'Search contacts, chats or messages...')}
                className="w-full h-11 pl-10 pr-8 rounded-full bg-white border border-[#FDA4AF] text-xs text-[#4C0519] focus:outline-none focus:border-emerald-600"
              />
              {chatSearch && (
                <button
                  type="button"
                  onClick={() => setChatSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[#881337] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Clean Messenger Filter Chips */}
            {(() => {
              const getUnreadCount = (circleId: string) => {
                const lastRead = lastReadMap[circleId] || 0;
                return state.messages.filter(
                  (m) =>
                    m.circleId === circleId &&
                    m.status === 'approved' &&
                    m.createdAtMs > lastRead &&
                    (!myUid || m.authorUid !== myUid)
                ).length;
              };
              const totalUnreadChats = visibleCircles.filter(
                (c) => !lockedChatIds.includes(c.id) && getUnreadCount(c.id) > 0
              ).length;
              const groupCirclesCount = visibleCircles.filter((c) => !c.isDirect).length;

              const mediaItemsCount = state.messages.filter(
                (m) =>
                  visibleCircles.some((c) => c.id === m.circleId) &&
                  m.status === 'approved' &&
                  (m.mediaType === 'video' || m.mediaType === 'photo' || m.mediaType === 'audio') &&
                  Boolean(m.mediaUrl)
              ).length;

              const filterOptions: {
                id: 'all' | 'unread' | 'contacts' | 'favorites' | 'groups' | 'media' | 'locked';
                label: string;
              }[] = [
                { id: 'all', label: t('सभी', 'All') },
                {
                  id: 'unread',
                  label:
                    totalUnreadChats > 0
                      ? `${t('अनपढ़े', 'Unread')} ${totalUnreadChats}`
                      : t('अनपढ़े', 'Unread'),
                },
                {
                  id: 'contacts',
                  label:
                    contacts.length > 0
                      ? `${t('कॉन्टैक्ट्स', 'Contacts')} ${contacts.length}`
                      : t('कॉन्टैक्ट्स', 'Contacts'),
                },
                {
                  id: 'favorites',
                  label:
                    favoriteChatIds.length > 0
                      ? `${t('पसंदीदा', 'Favorites')} ${favoriteChatIds.length}`
                      : t('पसंदीदा', 'Favorites'),
                },
                { id: 'groups', label: `${t('ग्रुप्स', 'Groups')} ${groupCirclesCount}` },
                {
                  id: 'media',
                  label:
                    mediaItemsCount > 0
                      ? `${t('मीडिया वॉल्ट', 'Media Vault')} ${mediaItemsCount}`
                      : t('मीडिया वॉल्ट', 'Media Vault'),
                },
                {
                  id: 'locked',
                  label:
                    lockedChatIds.length > 0
                      ? `${t('लॉक्ड', 'Locked')} ${lockedChatIds.length}`
                      : t('लॉक्ड', 'Locked'),
                },
              ];

              const q = chatSearch.trim().toLowerCase();

              // Saved contacts that don't yet appear as an active DM thread (or shown cleanly under Contacts)
              const filteredContacts = contacts.filter((ct) => {
                if (
                  chatFilter === 'groups' ||
                  chatFilter === 'locked' ||
                  chatFilter === 'unread' ||
                  chatFilter === 'favorites' ||
                  chatFilter === 'media'
                ) {
                  return false;
                }
                const hasExistingDm = visibleCircles.some(
                  (c) => c.isDirect && c.participantPhones?.includes(ct.phoneDigits)
                );
                if (chatFilter === 'all' && hasExistingDm && !q) return false;
                if (!q) return true;
                return (
                  ct.name.toLowerCase().includes(q) ||
                  ct.phone.toLowerCase().includes(q) ||
                  ct.phoneDigits.includes(q)
                );
              });

              const sortedCircles = [...visibleCircles].sort((a, b) => {
                const aLast = state.messages
                  .filter((m) => m.circleId === a.id && m.status === 'approved')
                  .slice(-1)[0]?.createdAtMs ?? a.createdAtMs;
                const bLast = state.messages
                  .filter((m) => m.circleId === b.id && m.status === 'approved')
                  .slice(-1)[0]?.createdAtMs ?? b.createdAtMs;
                return bLast - aLast;
              });

              const filteredList = sortedCircles.filter((circle) => {
                const isLocked = lockedChatIds.includes(circle.id);
                if (chatFilter === 'locked') {
                  if (!isLocked) return false;
                } else {
                  if (isLocked) return false;
                }
                if (chatFilter === 'unread' && getUnreadCount(circle.id) === 0) return false;
                if (chatFilter === 'favorites' && !favoriteChatIds.includes(circle.id)) return false;
                if (chatFilter === 'groups' && circle.isDirect) return false;
                if (chatFilter === 'contacts' && !circle.isDirect) return false;

                if (!q) return true;
                const cName = getCircleName(circle).toLowerCase();
                const cTopic = getCircleTopic(circle).toLowerCase();
                const lastMsg = state.messages
                  .filter((m) => m.circleId === circle.id && m.status === 'approved')
                  .slice(-1)[0];
                const lastText = (lastMsg ? getMsgText(lastMsg) : '').toLowerCase();
                return cName.includes(q) || cTopic.includes(q) || lastText.includes(q);
              });

              return (
                <>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {filterOptions.map((opt) => {
                      const active = chatFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (opt.id === 'locked' && chatLockPin && !lockedChatsUnlocked) {
                              setPendingLockCircleId(null);
                              setPinInput('');
                              setPinError('');
                              setPinModalOpen(true);
                              return;
                            }
                            setChatFilter(opt.id);
                          }}
                          className={`min-h-[34px] px-3 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'bg-white border border-[#FECDD3] text-[#881337] hover:bg-[#FFE4E8]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Unified Chat Rows OR Media Vault Gallery */}
                  {chatFilter === 'media' ? (
                    <div className="rounded-2xl bg-white border border-[#FECDD3] p-3 space-y-2.5 max-h-[460px] overflow-y-auto">
                      <div className="flex items-center justify-between text-xs font-extrabold text-[#4C0519]">
                        <span className="flex items-center gap-1.5">
                          <FolderOpen className="w-4 h-4 text-emerald-700" />
                          <span>{t('संवाद मीडिया वॉल्ट', 'Samvad Media Vault')}</span>
                        </span>
                        <span className="text-[11px] text-[#881337] font-mono-num">
                          {mediaItemsCount} {t('फाइलें', 'files')}
                        </span>
                      </div>
                      {(() => {
                        const vaultItems = state.messages
                          .filter(
                            (m) =>
                              visibleCircles.some((c) => c.id === m.circleId) &&
                              m.status === 'approved' &&
                              (m.mediaType === 'video' || m.mediaType === 'photo' || m.mediaType === 'audio') &&
                              Boolean(m.mediaUrl)
                          )
                          .slice()
                          .reverse();
                        if (vaultItems.length === 0) {
                          return (
                            <p className="py-6 text-center text-xs text-[#881337]">
                              {t(
                                'अभी किसी चैट में वीडियो, फोटो या वॉइस नोट शेयर नहीं हुआ है।',
                                'No shared videos, photos or voice notes in your chats yet.'
                              )}
                            </p>
                          );
                        }
                        return (
                          <div className="space-y-2">
                            {vaultItems.map((vm) => (
                              <button
                                key={vm.id}
                                type="button"
                                onClick={() => {
                                  setActiveCircleId(vm.circleId);
                                  markCircleRead(vm.circleId);
                                  setMobileChatOpen(true);
                                }}
                                className="w-full p-2.5 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FECDD3] text-left flex items-center gap-2.5 cursor-pointer"
                              >
                                <span className="w-9 h-9 rounded-lg bg-[#4C0519] text-[#F5D37A] flex items-center justify-center shrink-0">
                                  {vm.mediaType === 'video' ? (
                                    <Video className="w-4 h-4" />
                                  ) : vm.mediaType === 'photo' ? (
                                    <ImageIcon className="w-4 h-4" />
                                  ) : (
                                    <Mic className="w-4 h-4" />
                                  )}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-extrabold text-[#4C0519] truncate">
                                    {vm.originalFileName || vm.text || vm.mediaType.toUpperCase()}
                                  </div>
                                  <div className="text-[11px] text-[#881337] font-mono-num truncate">
                                    {vm.authorName} · {formatChatTimeShort(vm.createdAtMs) || vm.createdAt}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                  <div className="divide-y divide-[#FFE4E8] rounded-2xl bg-white border border-[#FECDD3] overflow-hidden">
                    {/* Quick Locked Chats Entry Row */}
                    {chatFilter !== 'locked' && !q && (
                      <button
                        type="button"
                        onClick={() => {
                          if (chatLockPin && !lockedChatsUnlocked) {
                            setPendingLockCircleId(null);
                            setPinInput('');
                            setPinError('');
                            setPinModalOpen(true);
                            return;
                          }
                          setChatFilter('locked');
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#FFF5F7] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center shrink-0">
                            <Lock className="w-4 h-4" />
                          </span>
                          <span className="font-display text-xs font-extrabold text-[#4C0519]">
                            {t('लॉक्ड चैट्स', 'Locked chats')}
                          </span>
                        </div>
                        {lockedChatIds.length > 0 && (
                          <span className="text-xs font-mono-num font-bold text-emerald-700">
                            {lockedChatIds.length}
                          </span>
                        )}
                      </button>
                    )}

                    {/* Personal Saved Notes ("You") Row */}
                    {(chatFilter === 'all' || chatFilter === 'favorites') && !q && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCircleId(PERSONAL_NOTES_CIRCLE_ID);
                          setMobileChatOpen(true);
                        }}
                        className={`w-full p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3 ${
                          activeCircleId === PERSONAL_NOTES_CIRCLE_ID
                            ? 'bg-emerald-50'
                            : 'hover:bg-[#FFF5F7]'
                        }`}
                      >
                        <span className="w-11 h-11 rounded-full bg-gradient-to-br from-[#4C0519] to-[#BE123C] text-[#F5D37A] flex items-center justify-center shrink-0 shadow-xs">
                          <BookmarkCheck className="w-5 h-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                              {isVerifiedMember
                                ? `${myName} (${t('आप', 'You')})`
                                : t('सेव्ड नोट्स (आप)', 'Saved Notes (You)')}
                            </span>
                            <span className="text-[11px] font-bold text-emerald-700 shrink-0">
                              {personalNotes.length} {t('नोट्स', 'notes')}
                            </span>
                          </div>
                          <p className="text-xs text-[#6B122B] mt-0.5 truncate">
                            {personalNotes[personalNotes.length - 1]?.text ||
                              t(
                                'अपने निजी नोट्स, लिंक और यादें यहाँ सुरक्षित रखें',
                                'Save your private notes, videos & links here'
                              )}
                          </p>
                        </div>
                      </button>
                    )}

                    {/* Saved Contacts Rows (1-Tap Direct Chat) */}
                    {filteredContacts.map((ct) => (
                      <div
                        key={ct.id}
                        className="flex items-center gap-1 pr-2 hover:bg-emerald-50/40 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => void handleOpenDirectContactChat(ct)}
                          className="flex-1 min-w-0 p-3.5 text-left cursor-pointer flex items-center gap-3"
                        >
                          <span
                            className="w-11 h-11 rounded-full text-white font-display text-sm font-extrabold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: ct.avatarColor || '#059669' }}
                          >
                            {ct.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                                {ct.name}
                              </span>
                              <span className="text-[11px] font-bold text-emerald-700 shrink-0">
                                {ct.linkedUid ? t('ऐप पर', 'On Samvad') : t('कॉन्टैक्ट', 'Contact')}
                              </span>
                            </div>
                            <p className="text-xs text-[#6B122B] mt-0.5 truncate font-mono-num">
                              {ct.phone} · {t('चैट करने के लिए टैप करें', 'Tap to message')}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteContact(ct)}
                          aria-label={t('कॉन्टैक्ट हटाएं', 'Delete contact')}
                          className="w-9 h-9 rounded-full text-[#9F1239]/60 hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}

                    {loading && visibleCircles.length === 0 ? (
                      <div className="p-4 text-xs text-[#881337]">
                        {t('चैट्स लोड हो रही हैं...', 'Loading chats...')}
                      </div>
                    ) : filteredList.length === 0 && filteredContacts.length === 0 ? (
                      <div className="p-6 text-center space-y-2.5">
                        <p className="text-xs font-bold text-[#881337]">
                          {chatFilter === 'contacts'
                            ? t(
                                'अभी कोई कॉन्टैक्ट सेव नहीं है। नीचे हरे + बटन से नंबर और नाम सेव करें।',
                                'No saved contacts yet. Tap + below to save a contact and start chatting.'
                              )
                            : chatFilter === 'locked'
                              ? t(
                                  'अभी कोई लॉक्ड चैट नहीं है। किसी भी चैट के 🔒 पर टैप करके लॉक करें।',
                                  'No locked chats yet. Tap 🔒 on any chat to lock it.'
                                )
                              : chatFilter === 'favorites'
                                ? t(
                                    'अभी कोई पसंदीदा चैट नहीं है। किसी भी चैट के ★ पर टैप करें।',
                                    'No favorite chats yet. Tap ★ on any chat.'
                                  )
                                : chatFilter === 'unread'
                                  ? t('सभी चैट्स पढ़ी जा चुकी हैं ✓', 'All chats are caught up ✓')
                                  : t('कोई चैट नहीं मिली।', 'No chats matched your search.')}
                        </p>
                        {chatFilter === 'contacts' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isVerifiedMember) {
                                onSignIn();
                                return;
                              }
                              setContactError(null);
                              setContactModalOpen(true);
                            }}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span>{t('नया कॉन्टैक्ट सेव करें', 'Save New Contact')}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      filteredList.map((circle) => {
                        const selected = activeCircleId === circle.id;
                        const approvedMsgs = state.messages.filter(
                          (m) => m.circleId === circle.id && m.status === 'approved'
                        );
                        const lastMsg = approvedMsgs[approvedMsgs.length - 1];
                        const isLastMine = Boolean(lastMsg && myUid && lastMsg.authorUid === myUid);
                        const unread = getUnreadCount(circle.id);
                        const isFav = favoriteChatIds.includes(circle.id);
                        const isLocked = lockedChatIds.includes(circle.id);
                        const cName = getCircleName(circle);
                        const cTopic = getCircleTopic(circle);
                        const lastTime = lastMsg ? formatChatTimeShort(lastMsg.createdAtMs) : '';

                        return (
                          <div
                            key={circle.id}
                            className={`flex items-center gap-1 pr-2 transition-colors ${
                              selected ? 'bg-emerald-50/90' : 'hover:bg-[#FFF5F7]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCircleId(circle.id);
                                markCircleRead(circle.id);
                                setMobileChatOpen(true);
                              }}
                              className="flex-1 min-w-0 p-3.5 text-left cursor-pointer flex items-center gap-3"
                            >
                              <span
                                className="w-11 h-11 rounded-full text-white font-display text-sm font-extrabold flex items-center justify-center shrink-0"
                                style={{ backgroundColor: circle.accentColor }}
                              >
                                {circle.isPrivate && !circle.isDirect ? (
                                  <Lock className="w-4 h-4" />
                                ) : (
                                  cName.slice(0, 2).toUpperCase()
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                                    {cName}
                                  </span>
                                  {lastTime && (
                                    <span
                                      className={`text-[11px] font-mono-num shrink-0 ${
                                        unread > 0 ? 'text-emerald-700 font-extrabold' : 'text-[#881337]'
                                      }`}
                                    >
                                      {lastTime}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                  <div className="flex items-center gap-1 min-w-0 text-xs text-[#6B122B]">
                                    {isLastMine && (
                                      <CheckCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                    )}
                                    {lastMsg?.mediaType === 'video' && (
                                      <Video className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                    )}
                                    {lastMsg?.mediaType === 'photo' && (
                                      <ImageIcon className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
                                    )}
                                    {lastMsg?.mediaType === 'audio' && (
                                      <Mic className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                    )}
                                    <span className="truncate">
                                      {lastMsg
                                        ? circle.isDirect
                                          ? getMsgText(lastMsg) ||
                                            (lastMsg.mediaType === 'video'
                                              ? t('वीडियो मैसेज', 'Video')
                                              : lastMsg.mediaType === 'photo'
                                                ? t('फोटो', 'Photo')
                                                : lastMsg.mediaType === 'audio'
                                                  ? t('वॉइस नोट', 'Voice note')
                                                  : t('मैसेज', 'Message'))
                                          : `${lastMsg.authorName}: ${
                                              getMsgText(lastMsg) ||
                                              (lastMsg.mediaType === 'video'
                                                ? t('वीडियो', 'Video')
                                                : lastMsg.mediaType === 'photo'
                                                  ? t('फोटो', 'Photo')
                                                  : t('वॉइस', 'Voice'))
                                            }`
                                        : circle.isDirect
                                          ? `${circle.topic} · ${t('मैसेज भेजें', 'Tap to send message')}`
                                          : circle.isPrivate
                                            ? `${t('प्राइवेट कोड:', 'Private Code:')} ${circle.joinCode}`
                                            : `${cTopic} · ${circle.memberCount.toLocaleString('en-IN')} ${t('सदस्य', 'members')}`}
                                    </span>
                                  </div>

                                  {unread > 0 && (
                                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                                      {unread > 99 ? '99+' : unread}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>

                            <div className="flex flex-col items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleFavoriteChat(circle.id)}
                                aria-label={t('पसंदीदा टॉगल', 'Toggle favorite')}
                                title={isFav ? t('पसंदीदा से हटाएं', 'Unfavorite') : t('पसंदीदा बनाएं', 'Favorite')}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                  isFav
                                    ? 'text-amber-500 bg-amber-50'
                                    : 'text-[#9F1239]/50 hover:text-amber-600 hover:bg-[#FFE4E8]'
                                }`}
                              >
                                <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleLockChat(circle.id)}
                                aria-label={isLocked ? t('अनलॉक करें', 'Unlock chat') : t('चैट लॉक करें', 'Lock chat')}
                                title={isLocked ? t('लॉक्ड से हटाएं', 'Unlock chat') : t('लॉक्ड चैट्स में भेजें', 'Move to Locked Chats')}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                  isLocked
                                    ? 'text-emerald-700 bg-emerald-50'
                                    : 'text-[#9F1239]/50 hover:text-[#4C0519] hover:bg-[#FFE4E8]'
                                }`}
                              >
                                {isLocked ? (
                                  <Unlock className="w-3.5 h-3.5" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  )}
                </>
              );
            })()}

            {/* Floating Green New Chat / Save Contact Button (Copyright-Free Original Icon) */}
            <button
              type="button"
              disabled={isBannedUser}
              onClick={() => {
                if (!isVerifiedMember) {
                  onSignIn();
                  return;
                }
                setContactError(null);
                setContactModalOpen(true);
              }}
              aria-label={t('नया कॉन्टैक्ट सेव कर चैट शुरू करें', 'Save Contact & Start New Chat')}
              title={t('नया कॉन्टैक्ट सेव कर चैट शुरू करें', 'Save Contact & Start New Chat')}
              className="absolute bottom-4 right-4 w-13 h-13 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-lg flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            >
              <MessageSquarePlus className="w-6 h-6" />
            </button>
          </aside>

          {/* RIGHT COLUMN: Active Circle Chat Stream + Safety-Gated Composer */}
          <section
            className={`lg:col-span-8 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] overflow-hidden flex flex-col ${
              mobileChatOpen ? 'block' : 'hidden lg:flex'
            }`}
          >
            {activeCircleId === PERSONAL_NOTES_CIRCLE_ID ? (
              <>
                <div className="p-4 bg-white border-b border-[#FECDD3] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
                      aria-label={t('चैट्स पर वापस जाएं', 'Back to chats')}
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#4C0519] to-[#BE123C] text-[#F5D37A] flex items-center justify-center shrink-0">
                      <BookmarkCheck className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-extrabold text-[#4C0519] truncate">
                        {isVerifiedMember
                          ? `${myName} (${t('आप · पर्सनल नोट्स', 'You · Saved Notes')})`
                          : t('पर्सनल सेव्ड नोट्स', 'Personal Saved Notes')}
                      </h2>
                      <p className="text-xs text-[#881337] truncate">
                        {t(
                          'सिर्फ आपको दिखने वाला निजी नोटपैड — लिंक, ज़रूरी बातें और यादें सेव करें',
                          'Private notepad visible only to you — save links, notes & thoughts'
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex-1 p-4 space-y-2.5 min-h-[320px] max-h-[520px] overflow-y-auto">
                  {personalNotes.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-[#FECDD3] p-6 text-center text-xs text-[#881337]">
                      {t(
                        'आपका पहला पर्सनल नोट नीचे लिखकर सेव करें।',
                        'Write your first personal note below to save it privately.'
                      )}
                    </div>
                  ) : (
                    personalNotes.map((n) => (
                      <div
                        key={n.id}
                        className="ml-auto max-w-[85%] rounded-2xl bg-[#4C0519] text-white p-3.5 shadow-xs space-y-1.5"
                      >
                        <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {n.text}
                        </p>
                        <div className="flex items-center justify-between gap-2 text-[10px] text-rose-200">
                          <span>{n.createdAt}</span>
                          <button
                            type="button"
                            onClick={() => handleDeletePersonalNote(n.id)}
                            className="text-rose-200 hover:text-white cursor-pointer"
                            aria-label={t('नोट हटाएं', 'Delete note')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleAddPersonalNote}
                  className="p-3.5 bg-white border-t border-[#FECDD3] flex items-center gap-2"
                >
                  {!isVerifiedMember ? (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="w-full min-h-[44px] rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{t('नोट्स सेव करने के लिए Google Login करें', 'Sign in with Google to save private notes')}</span>
                    </button>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={personalNoteDraft}
                        onChange={(e) => setPersonalNoteDraft(e.target.value)}
                        placeholder={t('अपना निजी नोट या लिंक लिखें...', 'Write a private note or link...')}
                        className="flex-1 h-11 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      />
                      <button
                        type="submit"
                        className="h-11 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{t('सेव करें', 'Save')}</span>
                      </button>
                    </>
                  )}
                </form>
              </>
            ) : activeCircle ? (
              <>
                <div className="p-4 bg-white border-b border-[#FECDD3] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
                      aria-label={t('चैट्स पर वापस जाएं', 'Back to chats')}
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div
                      className="w-11 h-11 rounded-full text-white font-display text-sm font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: activeCircle.accentColor }}
                    >
                      {activeCircle.isPrivate && !activeCircle.isDirect ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        getCircleName(activeCircle).slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-extrabold text-[#4C0519] truncate">
                        {getCircleName(activeCircle)}
                      </h2>
                      <p className="text-xs text-[#6B122B] truncate font-mono-num">
                        {activeCircle.isDirect
                          ? `${activeCircle.topic} · ${t('सुरक्षित डायरेक्ट चैट', 'Safe Direct Chat')}`
                          : activeCircle.isPrivate
                            ? `${t('प्राइवेट सीक्रेट रूम · कोड', 'Private Secret Room · Code')} ${activeCircle.joinCode}`
                            : `${getCircleTopic(activeCircle)} · ${activeCircle.memberCount.toLocaleString('en-IN')} ${t('सदस्य', 'members')}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => void handleToggleSubscribeCircle(activeCircle)}
                      className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer border transition-colors ${
                        subscribedCircleIds.includes(activeCircle.id)
                          ? 'bg-emerald-700 border-emerald-700 text-white'
                          : 'bg-[#FFF5F7] border-[#FDA4AF] text-[#4C0519] hover:bg-[#FFE4E8]'
                      }`}
                    >
                      <span>
                        {subscribedCircleIds.includes(activeCircle.id)
                          ? t('सब्सक्राइब्ड ✓', 'Subscribed ✓')
                          : t('सब्सक्राइब', 'Subscribe')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteChat(activeCircle.id)}
                      aria-label={t('पसंदीदा टॉगल', 'Toggle favorite')}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center border cursor-pointer ${
                        favoriteChatIds.includes(activeCircle.id)
                          ? 'bg-amber-50 border-amber-300 text-amber-600'
                          : 'bg-white border-[#FECDD3] text-[#881337]'
                      }`}
                    >
                      <Star
                        className={`w-4 h-4 ${favoriteChatIds.includes(activeCircle.id) ? 'fill-current' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleLockChat(activeCircle.id)}
                      aria-label={t('चैट लॉक टॉगल', 'Toggle chat lock')}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center border cursor-pointer ${
                        lockedChatIds.includes(activeCircle.id)
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                          : 'bg-white border-[#FECDD3] text-[#881337]'
                      }`}
                    >
                      {lockedChatIds.includes(activeCircle.id) ? (
                        <Unlock className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </button>
                    {activeCircle.isPrivate && !activeCircle.isDirect && activeCircle.joinCode && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(activeCircle.joinCode!).catch(() => {});
                          onToast(
                            t(
                              `सीक्रेट रूम कोड ${activeCircle.joinCode} कॉपी हो गया!`,
                              `Secret Room Code ${activeCircle.joinCode} copied!`
                            )
                          );
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span className="font-mono-num">
                          {t('कोड:', 'Code:')} {activeCircle.joinCode}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {pinnedMessages.length > 0 && (
                  <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-xs text-amber-950">
                    <Pin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span className="truncate font-semibold">
                      {t('पिन किया गया:', 'Pinned:')} {getMsgText(pinnedMessages[0])}
                    </span>
                  </div>
                )}

                {/* Chat Message Bubbles (WhatsApp-style Left/Right Layout, 100% Copyright-Free) */}
                <div className="p-3.5 sm:p-4 space-y-3 min-h-[340px] max-h-[560px] overflow-y-auto bg-[#FBF6F3]">
                  {activeCircleMessages.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-[#FECDD3] p-6 text-center text-xs sm:text-sm text-[#881337] max-w-md mx-auto my-6">
                      {activeCircle.isDirect
                        ? t(
                            `नमस्ते! ${getCircleName(activeCircle)} को पहला मैसेज, वीडियो, फोटो या वॉइस नोट भेजें।`,
                            `Say hello! Send your first message, video, photo or voice note to ${getCircleName(activeCircle)}.`
                          )
                        : t(
                            'इस ग्रुप में पहला ओरिजिनल मैसेज, वीडियो, वॉइस नोट, फोटो या पोल शेयर करें!',
                            'Share the first original message, video, voice note, photo, or poll in this group!'
                          )}
                    </div>
                  ) : (
                    activeCircleMessages.map((msg) => {
                      const isMine = Boolean(myUid) && msg.authorUid === myUid;
                      const totalPollVotes = (msg.pollOptions || []).reduce(
                        (acc, o) => acc + o.votes,
                        0
                      );
                      const myVote = votedPolls[msg.id];
                      const localizedMsgText = getMsgText(msg);

                      return (
                        <article
                          key={msg.id}
                          className={`rounded-2xl p-3 sm:p-3.5 border space-y-2 shadow-2xs ${
                            activeCircle.isDirect
                              ? 'max-w-[88%] sm:max-w-[78%]'
                              : 'w-full'
                          } ${
                            msg.status === 'pending'
                              ? 'bg-amber-50/95 border-amber-300 ml-auto'
                              : msg.status === 'rejected'
                                ? 'bg-red-50 border-red-200 ml-auto'
                                : isMine
                                  ? 'bg-[#DCFCE7] border-emerald-300 ml-auto rounded-tr-xs'
                                  : 'bg-white border-[#FECDD3] mr-auto rounded-tl-xs'
                          }`}
                        >
                          {(!activeCircle.isDirect || !isMine || msg.status !== 'approved') && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="font-display font-extrabold text-[#4C0519]">
                                  {msg.authorName}
                                </span>
                                {!activeCircle.isDirect && (
                                  <span className="text-[#881337] font-mono-num">
                                    {msg.authorHandle}
                                  </span>
                                )}
                                {msg.expiresInHours ? (
                                  <>
                                    <span aria-hidden="true" className="text-[#FDA4AF]">
                                      ·
                                    </span>
                                    <span className="text-[#BE123C] font-bold">
                                      {t(`ऑटो-डिलीट ${msg.expiresInHours}घं`, `Auto-Delete ${msg.expiresInHours}h`)}
                                    </span>
                                  </>
                                ) : null}
                                {msg.status !== 'approved' && (
                                  <>
                                    <span aria-hidden="true" className="text-[#FDA4AF]">
                                      ·
                                    </span>
                                    <span
                                      className={`font-extrabold ${
                                        msg.status === 'pending'
                                          ? 'text-amber-800'
                                          : 'text-red-700'
                                      }`}
                                    >
                                      {msg.status === 'pending'
                                        ? t('एडमिन अप्रूवल की प्रतीक्षा', 'Waiting Admin Approval')
                                        : `${t('रिजेक्टेड', 'Rejected')} (${msg.rejectionReason || 'Policy'})`}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          {msg.forwardedFrom && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                              <Forward className="w-3 h-3 shrink-0" />
                              <span>
                                {t('फॉरवर्ड किया गया:', 'Forwarded from')} {msg.forwardedFrom}
                              </span>
                            </div>
                          )}

                          {msg.replyToPreview && (
                            <div className="rounded-xl bg-black/5 border-l-4 border-emerald-600 px-3 py-1.5 text-[11px] text-[#4C0519] truncate">
                              {t('जवाब:', 'Replying to')} {msg.replyToPreview}
                            </div>
                          )}

                          {msg.mediaType === 'video' && msg.mediaUrl && (
                            <div className="rounded-xl overflow-hidden bg-black border border-black/10 space-y-1">
                              <video
                                src={msg.mediaUrl}
                                controls
                                playsInline
                                preload="metadata"
                                className="w-full max-h-72 object-contain bg-black"
                              />
                              {(msg.originalFileName || msg.fileSizeBytes) && (
                                <div className="px-2.5 py-1 bg-black/80 text-[10px] text-white/85 flex items-center justify-between gap-2 font-mono-num">
                                  <span className="truncate">{msg.originalFileName || 'Original Video'}</span>
                                  {msg.fileSizeBytes ? (
                                    <span className="shrink-0">{formatFileSizeShort(msg.fileSizeBytes)}</span>
                                  ) : null}
                                </div>
                              )}
                            </div>
                          )}

                          {msg.mediaType === 'photo' && msg.mediaUrl && (
                            <img
                              src={msg.mediaUrl}
                              alt={t('ओरिजिनल संवाद फोटो', 'Original Samvad photo')}
                              referrerPolicy="no-referrer"
                              className="w-full max-h-72 object-contain rounded-xl bg-black/5 border border-[#FECDD3]"
                            />
                          )}

                          {msg.mediaType === 'audio' && msg.mediaUrl && (
                            <div className="rounded-xl bg-white/80 border border-emerald-200 p-2">
                              <div className="text-[11px] font-bold text-emerald-900 mb-1 flex items-center gap-1">
                                <Mic className="w-3.5 h-3.5" />
                                <span>{t('ओरिजिनल वॉइस नोट', 'Original Voice Note')}</span>
                              </div>
                              <audio src={msg.mediaUrl} controls className="w-full h-9" />
                            </div>
                          )}

                          {msg.mediaType !== 'poll' && localizedMsgText && (
                            <p className="text-sm text-[#1F2937] leading-relaxed whitespace-pre-wrap break-words">
                              {localizedMsgText}
                            </p>
                          )}

                          {msg.mediaType === 'poll' && msg.pollOptions && (
                            <div className="space-y-2">
                              <div className="font-display text-sm font-extrabold text-[#4C0519]">
                                {getPollQuestionText(msg)}
                              </div>
                              <div className="space-y-1.5">
                                {msg.pollOptions.map((opt) => {
                                  const pct =
                                    totalPollVotes > 0
                                      ? Math.round((opt.votes / totalPollVotes) * 100)
                                      : 0;
                                  const picked = myVote === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => void handleVotePoll(msg.id, opt.id)}
                                      className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl border text-left overflow-hidden cursor-pointer transition-colors ${
                                        picked
                                          ? 'border-emerald-600 bg-emerald-50'
                                          : 'border-[#FECDD3] bg-white hover:bg-[#FFF5F7]'
                                      }`}
                                    >
                                      <div
                                        className="absolute inset-y-0 left-0 bg-emerald-100/70 transition-all"
                                        style={{ width: `${pct}%` }}
                                      />
                                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-[#4C0519]">
                                        <span>{getPollOptionLabel(msg, opt)}</span>
                                        <span className="font-mono-num text-[#881337]">
                                          {pct}% ({opt.votes})
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="text-[11px] text-[#881337] font-mono-num">
                                {t('कुल वोट:', 'Total Votes:')} {totalPollVotes}
                              </div>
                            </div>
                          )}

                          {/* Bubble Footer: Reactions + Timestamp + Double Tick */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-black/5">
                            <div className="flex flex-wrap items-center gap-1">
                              {(
                                [
                                  { key: 'heart', emoji: '❤️' },
                                  { key: 'like', emoji: '👍' },
                                  { key: 'fire', emoji: '🔥' },
                                  { key: 'namaste', emoji: '🙏' },
                                ] as const
                              ).map((r) => (
                                <button
                                  key={r.key}
                                  type="button"
                                  onClick={() => void handleReactMessage(msg.id, r.key)}
                                  className="min-h-[30px] px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white border border-black/10 text-[11px] font-bold text-[#4C0519] flex items-center gap-1 cursor-pointer"
                                >
                                  <span>{r.emoji}</span>
                                  <span className="font-mono-num">
                                    {msg.reactions?.[r.key] ?? 0}
                                  </span>
                                </button>
                              ))}

                              {localizedMsgText && (
                                <button
                                  type="button"
                                  onClick={() => speakMessage(localizedMsgText, lang)}
                                  className="min-h-[30px] px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white border border-black/10 text-[11px] font-bold text-[#881337] flex items-center gap-1 cursor-pointer"
                                  aria-label={t('सुनें', 'Listen')}
                                >
                                  <Volume2 className="w-3 h-3" />
                                </button>
                              )}

                              {isVerifiedMember && !isBannedUser && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setReplyingTo(msg)}
                                    className="min-h-[30px] px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white border border-black/10 text-[11px] font-bold text-[#881337] flex items-center gap-1 cursor-pointer"
                                    aria-label={t('जवाब', 'Reply')}
                                  >
                                    <Reply className="w-3 h-3" />
                                  </button>
                                  {msg.mediaType !== 'poll' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setForwardPayload({
                                          sourceLabel: msg.authorName,
                                          text: localizedMsgText,
                                          mediaType:
                                            msg.mediaType === 'video'
                                              ? 'video'
                                              : msg.mediaType === 'photo'
                                                ? 'photo'
                                                : 'text',
                                          mediaUrl:
                                            msg.mediaType === 'video' || msg.mediaType === 'photo'
                                              ? msg.mediaUrl
                                              : undefined,
                                          originalFileName: msg.originalFileName,
                                          fileSizeBytes: msg.fileSizeBytes,
                                        })
                                      }
                                      className="min-h-[30px] px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white border border-black/10 text-[11px] font-bold text-emerald-800 flex items-center gap-1 cursor-pointer"
                                      title={t('अन्य चैट में फॉरवर्ड करें', 'Forward message')}
                                    >
                                      <Forward className="w-3 h-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveToCloudVault(
                                        msg.authorName,
                                        localizedMsgText,
                                        msg.mediaUrl
                                      )
                                    }
                                    className="min-h-[30px] px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white border border-black/10 text-[11px] font-bold text-[#4C0519] flex items-center gap-1 cursor-pointer"
                                    title={t('क्लाउड में सेव करें', 'Save to Cloud Vault')}
                                  >
                                    <BookmarkCheck className="w-3 h-3" />
                                  </button>
                                </>
                              )}

                              {!isMine && msg.authorUid !== 'official_host' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!isVerifiedMember) {
                                      onSignIn();
                                      return;
                                    }
                                    setReportTarget({
                                      targetType: 'message',
                                      targetId: msg.id,
                                      authorName: msg.authorName,
                                      snippet: localizedMsgText || '[Media Post]',
                                    });
                                    setReportReason('illegal_scam');
                                    setReportDetails('');
                                  }}
                                  className="min-h-[30px] px-2 py-0.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-[11px] font-bold text-red-700 flex items-center gap-1 cursor-pointer"
                                  title={t('गलत या गैर-कानूनी पोस्ट रिपोर्ट करें', 'Report illegal or unsafe post')}
                                >
                                  <Flag className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                              {isAdminUser && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleModerateMsg(msg.id, 'approved')}
                                    className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>{t('अप्रूव', 'Approve')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleModerateMsg(msg.id, 'rejected')}
                                    className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>{t('रिजेक्ट', 'Reject')}</span>
                                  </button>
                                </>
                              )}

                              {isAdminUser && !activeCircle.isDirect && (
                                <button
                                  type="button"
                                  onClick={() => void handleTogglePin(msg.id)}
                                  className="min-h-[30px] px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold cursor-pointer"
                                  title={t('पिन करें', 'Pin message')}
                                >
                                  <Pin className="w-3 h-3" />
                                </button>
                              )}

                              {canDeleteByAuthorUid(msg.authorUid) &&
                                (confirmDeleteTarget?.type === 'message' &&
                                confirmDeleteTarget.id === msg.id ? (
                                  <div className="inline-flex items-center gap-1 rounded-lg bg-red-50 border border-red-200 px-1.5 py-0.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteMsg(msg.id)}
                                      className="min-h-[26px] px-2 py-0.5 rounded bg-red-700 text-white text-[10px] font-extrabold cursor-pointer"
                                    >
                                      {t('हाँ', 'Confirm')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteTarget(null)}
                                      className="min-h-[26px] px-2 py-0.5 rounded bg-white text-[#4C0519] text-[10px] font-bold border border-[#FECDD3] cursor-pointer"
                                    >
                                      {t('रद्द', 'Cancel')}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteTarget({ type: 'message', id: msg.id })
                                    }
                                    className="min-h-[30px] px-1.5 py-0.5 rounded-lg text-red-700 hover:bg-red-50 text-xs font-bold cursor-pointer"
                                    title={t(
                                      'डिलीट करें',
                                      'Delete message'
                                    )}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}

                              <span className="inline-flex items-center gap-1 text-[10px] font-mono-num text-[#6B7280] pl-1">
                                <span>{formatChatTimeShort(msg.createdAtMs) || msg.createdAt}</span>
                                {isMine &&
                                  (msg.status === 'approved' ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-sky-600" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5 text-amber-700" />
                                  ))}
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>

                {/* Safety-Gated Messenger Composer (Video, Photo, Voice Note, Text, Poll) */}
                {!isVerifiedMember ? (
                  <div className="p-4 sm:p-5 bg-white border-t border-[#FECDD3] flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5 max-w-lg">
                      <div className="font-display text-sm font-extrabold text-[#4C0519] flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-[#BE123C]" />
                        <span>
                          {t(
                            'चैट व वीडियो मैसेज के लिए Login / Sign Up ज़रूरी है',
                            'Login / Sign Up Required to Send Messages & Videos'
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-[#6B122B]">
                        {t(
                          'अवैध गतिविधि, स्कैम और कॉपीराइट से बचाव के लिए सिर्फ सत्यापित यूज़र ही मैसेज, वीडियो, फोटो और वॉइस नोट भेज सकते हैं।',
                          'Only verified accounts can send messages, video messages, photos, or voice notes.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{t('Login / Sign Up करें', 'Login / Sign Up')}</span>
                    </button>
                  </div>
                ) : isBannedUser ? (
                  <div className="p-4 bg-red-50 border-t border-red-200 text-xs font-extrabold text-red-800">
                    {t(
                      'यह खाता स्थायी रूप से प्रतिबंधित है — आप संवाद में पोस्ट नहीं कर सकते।',
                      'This account is permanently banned — posting is disabled.'
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendMessage}
                    className="p-3.5 sm:p-4 bg-white border-t border-[#FECDD3] space-y-2.5"
                  >
                    {!isAdminUser && !acceptedTerms && (
                      <label className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-300 p-3 text-xs font-semibold text-[#4C0519] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => handleToggleAcceptTerms(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-[#BE123C] shrink-0"
                        />
                        <span>
                          {t(
                            'सुरक्षा और कानूनी ज़िम्मेदारी नियम: मेरी हर चैट, वीडियो, फोटो व वॉइस की ज़िम्मेदारी मेरी होगी। कॉपीराइट या गैर-कानूनी सामग्री पर अकाउंट बंद होगा।',
                            'Safety & Legal Rule: I take full responsibility for my messages, videos, photos & voice notes. Copied/illegal content will block my account.'
                          )}
                        </span>
                      </label>
                    )}

                    {copyrightReject && (
                      <div className="rounded-xl bg-red-700 text-white p-3 space-y-0.5">
                        <div className="font-display text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
                          <Ban className="w-4 h-4 shrink-0" />
                          <span>{copyrightReject.banner}</span>
                        </div>
                        <p className="text-[11px] text-red-100">{copyrightReject.reason}</p>
                      </div>
                    )}

                    {msgNotice && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900">
                        {msgNotice}
                      </div>
                    )}

                    {replyingTo && (
                      <div className="rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-[#4C0519]">
                        <span className="truncate">
                          {t('जवाब दे रहे हैं', 'Replying to')}{' '}
                          <strong>{replyingTo.authorName}</strong>: {getMsgText(replyingTo)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          className="text-[#881337] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-xs font-extrabold text-emerald-900 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{t('वीडियो मैसेज', 'Video')}</span>
                      </button>
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/*"
                        onChange={(e) => void handlePickChatVideo(e)}
                        className="hidden"
                      />

                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] hover:bg-[#FFE4E8] text-xs font-extrabold text-[#4C0519] flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#E11D48]" />
                        <span>{t('फोटो', 'Photo')}</span>
                      </button>
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handlePickChatPhoto(e)}
                        className="hidden"
                      />

                      <button
                        type="button"
                        onClick={() => void toggleVoiceRecording()}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                          isRecordingVoice
                            ? 'bg-red-700 text-white'
                            : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#4C0519] hover:bg-[#FFE4E8]'
                        }`}
                      >
                        {isRecordingVoice ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current" />
                            <span className="font-mono-num">
                              {t('रोकें', 'Stop')} ({voiceSec}s)
                            </span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5 text-[#E11D48]" />
                            <span>{t('वॉइस', 'Voice')}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setComposerMode((m) => (m === 'poll' ? 'text' : 'poll'))}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                          composerMode === 'poll'
                            ? 'bg-[#4C0519] text-white'
                            : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#4C0519] hover:bg-[#FFE4E8]'
                        }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>{t('पोल', 'Poll')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpiresInHours((h) => (h === 0 ? 24 : h === 24 ? 1 : 0))
                        }
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer ml-auto ${
                          expiresInHours > 0
                            ? 'bg-amber-100 border border-amber-300 text-amber-950'
                            : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#881337]'
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        <span>
                          {expiresInHours === 0
                            ? t('टाइमर: बंद', 'Timer: Off')
                            : `${expiresInHours}h`}
                        </span>
                      </button>
                    </div>

                    {draftVideoPreview && (
                      <div className="relative rounded-xl overflow-hidden border border-emerald-300 bg-black max-w-xs">
                        <video
                          src={draftVideoPreview}
                          controls
                          playsInline
                          className="w-full max-h-40 object-contain"
                        />
                        <div className="px-2.5 py-1 bg-black/80 text-[10px] text-white flex items-center justify-between gap-2 font-mono-num">
                          <span className="truncate">{draftVideoName}</span>
                          <span>{formatFileSizeShort(draftVideoSize)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
                            setDraftVideoFile(null);
                            setDraftVideoPreview('');
                            setDraftVideoName('');
                            setDraftVideoSize(0);
                          }}
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {draftPhotoUrl && (
                      <div className="relative inline-block rounded-xl overflow-hidden border border-[#FDA4AF]">
                        <img
                          src={draftPhotoUrl}
                          alt="Original photo preview"
                          className="h-24 w-auto object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setDraftPhotoUrl('');
                            setDraftPhotoName('');
                          }}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {draftAudioPreview && (
                      <div className="flex items-center gap-2 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-2">
                        <audio src={draftAudioPreview} controls className="h-9 flex-1" />
                        <button
                          type="button"
                          onClick={() => {
                            setDraftAudioBlob(null);
                            setDraftAudioPreview('');
                          }}
                          className="p-2 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {composerMode === 'poll' ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={pollQuestion}
                          onChange={(e) => setPollQuestion(e.target.value)}
                          placeholder={t('पोल का सवाल लिखें...', 'Write your poll question...')}
                          className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519]"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={pollOpt1}
                            onChange={(e) => setPollOpt1(e.target.value)}
                            placeholder={t('विकल्प 1 *', 'Option 1 *')}
                            className="h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                          />
                          <input
                            type="text"
                            value={pollOpt2}
                            onChange={(e) => setPollOpt2(e.target.value)}
                            placeholder={t('विकल्प 2 *', 'Option 2 *')}
                            className="h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                          />
                          <input
                            type="text"
                            value={pollOpt3}
                            onChange={(e) => setPollOpt3(e.target.value)}
                            placeholder={t('विकल्प 3 (वैकल्पिक)', 'Option 3 (Optional)')}
                            className="h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={draftText}
                          onChange={(e) => {
                            setDraftText(e.target.value);
                            if (copyrightReject) setCopyrightReject(null);
                          }}
                          placeholder={t(
                            'मैसेज या वीडियो कैप्शन लिखें (100% कॉपीराइट-फ्री)...',
                            'Message or video caption (100% Copyright-Free)...'
                          )}
                          className="flex-1 h-11 px-4 rounded-full bg-[#FFF5F7] border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <button
                          type="submit"
                          disabled={sendingMsg}
                          aria-label={t('भेजें', 'Send')}
                          className="h-11 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                          <span>{sendingMsg ? t('भेज रहे...', 'Sending...') : t('भेजें', 'Send')}</span>
                        </button>
                      </div>
                    )}

                    {composerMode === 'poll' && (
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={sendingMsg}
                          className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                          <span>{t('पोल पोस्ट करें', 'Post Poll')}</span>
                        </button>
                      </div>
                    )}

                    <div className="text-[11px] text-[#881337] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>
                        {t(
                          '100% कॉपीराइट-फ्री · सिर्फ अपना ओरिजिनल वीडियो, फोटो व मैसेज भेजें',
                          '100% Copyright-Free · Send only your own original videos, photos & messages'
                        )}
                      </span>
                    </div>
                  </form>
                )}
              </>
            ) : null}
          </section>
        </div>
        ))}

      {/* VIEW 2: DEDICATED SECRET ROOMS & CREATE CIRCLE HUB */}
      {currentSection === 'rooms' && (
        <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#4C0519] flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-emerald-700" />
                <span>{t('प्राइवेट सीक्रेट रूम्स व सर्किल्स', 'Private Secret Rooms & Circles')}</span>
              </h2>
              <p className="text-xs text-[#881337] mt-0.5">
                {t(
                  '6-अंकों के कोड से किसी प्राइवेट रूम में जुड़ें या अपना नया प्राइवेट / पब्लिक चैट सर्किल बनाएं।',
                  'Join a private secret room with a 6-digit code or create your own private secret room / public circle.'
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={isBannedUser}
              onClick={() => {
                if (!isVerifiedMember) {
                  onSignIn();
                  return;
                }
                setCreateCircleOpen((v) => !v);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('नया रूम / सर्किल बनाएं', 'Create Room / Circle')}</span>
            </button>
          </div>

          {/* Join by 6-Digit Secret Code */}
          <form onSubmit={handleJoinSecretRoom} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 text-[#9F1239] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ''))}
                placeholder={t('6-अंकों का प्राइवेट सीक्रेट रूम कोड डालें...', 'Enter 6-digit private secret room code...')}
                className="w-full h-11 pl-10 pr-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-mono-num text-[#4C0519]"
              />
            </div>
            <button
              type="submit"
              disabled={isBannedUser}
              className="h-11 px-5 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] disabled:opacity-50 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
            >
              {t('सीक्रेट रूम में जुड़ें', 'Join Secret Room')}
            </button>
          </form>

          {/* Create Circle / Private Secret Room Form */}
          {createCircleOpen && isVerifiedMember && !isBannedUser && (
            <form
              onSubmit={handleCreateCircle}
              className="rounded-2xl bg-white border border-[#FDA4AF] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519]">
                  {t('नया सर्किल या प्राइवेट सीक्रेट रूम बनाएं', 'Create New Circle or Private Secret Room')}
                </span>
                <button
                  type="button"
                  onClick={() => setCreateCircleOpen(false)}
                  className="w-7 h-7 rounded-lg bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newCircleName}
                  onChange={(e) => setNewCircleName(e.target.value)}
                  placeholder={t('रूम या सर्किल का नाम...', 'Room or Circle name...')}
                  className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                />
                <input
                  type="text"
                  value={newCircleTopic}
                  onChange={(e) => setNewCircleTopic(e.target.value)}
                  placeholder={t('विषय (जैसे: परिवार, दोस्त, लोकल ग्रुप)...', 'Topic (e.g. Family, Friends, Local Group)...')}
                  className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewCirclePrivate(true)}
                  className={`flex-1 h-9 rounded-xl text-xs font-extrabold cursor-pointer border ${
                    newCirclePrivate
                      ? 'bg-[#4C0519] text-white border-[#4C0519]'
                      : 'bg-white text-[#881337] border-[#FECDD3]'
                  }`}
                >
                  {t('🔒 प्राइवेट सीक्रेट रूम (6-डिजिट कोड)', '🔒 Private Secret Room (6-Digit Code)')}
                </button>
                <button
                  type="button"
                  onClick={() => setNewCirclePrivate(false)}
                  className={`flex-1 h-9 rounded-xl text-xs font-extrabold cursor-pointer border ${
                    !newCirclePrivate
                      ? 'bg-[#4C0519] text-white border-[#4C0519]'
                      : 'bg-white text-[#881337] border-[#FECDD3]'
                  }`}
                >
                  {t('🌐 पब्लिक सर्किल', '🌐 Public Circle')}
                </button>
              </div>
              {!acceptedTerms && (
                <label className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-300 p-2.5 text-[11px] font-bold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => handleToggleAcceptTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#BE123C] shrink-0"
                  />
                  <span>
                    {t(
                      'मैं मानता हूँ कि इस रूम और मेरी पोस्ट की पूरी कानूनी ज़िम्मेदारी मेरी अपनी है।',
                      'I accept full legal responsibility for this room & my posts.'
                    )}
                  </span>
                </label>
              )}
              {circleError && <p className="text-xs font-bold text-red-700">{circleError}</p>}
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
              >
                {newCirclePrivate
                  ? t('प्राइवेट सीक्रेट रूम बनाएं', 'Create Private Secret Room')
                  : t('पब्लिक सर्किल बनाएं', 'Create Public Circle')}
              </button>
            </form>
          )}

          {/* Grid of Active Secret Rooms & Public Circles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleCircles.map((circle) => (
              <button
                key={circle.id}
                type="button"
                onClick={() => {
                  setActiveCircleId(circle.id);
                  markCircleRead(circle.id);
                  setMobileChatOpen(true);
                  selectSection('chats');
                }}
                className="rounded-2xl bg-white border border-[#FECDD3] hover:border-emerald-500 p-4 text-left transition-all shadow-xs cursor-pointer flex items-start gap-3"
              >
                <span
                  className="w-11 h-11 rounded-xl text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: circle.accentColor }}
                >
                  {circle.isPrivate ? <Lock className="w-4 h-4" /> : circle.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                    {getCircleName(circle)}
                  </div>
                  <p className="text-[11px] text-[#881337] line-clamp-2">{getCircleTopic(circle)}</p>
                  <div className="flex items-center gap-2 text-[10px] font-bold">
                    {circle.isPrivate ? (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-mono-num">
                        {t('कोड:', 'Code:')} {circle.joinCode}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800">
                        {circle.memberCount.toLocaleString('en-IN')} {t('सदस्य', 'members')}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* VIEW 3: DEDICATED 24-HR ORIGINAL MOMENTS GALLERY */}
      {currentSection === 'moments' && (
        <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
                {t('24-घंटे के ओरिजिनल मोमेंट्स गैलरी', '24-Hr Original Moments Gallery')}
              </h2>
              <p className="text-xs text-[#881337]">
                {t(
                  'अपना ओरिजिनल टेक्स्ट विचार या फोटो शेयर करें — बिना फोटो के सिर्फ टेक्स्ट मोमेंट भी तुरंत पोस्ट कर सकते हैं।',
                  'Share your original text thought or photo — you can also post a clean Text-only Moment without any photo.'
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={isBannedUser}
              onClick={() => {
                if (!isVerifiedMember) {
                  onSignIn();
                  return;
                }
                setMomentReject(null);
                setMomentModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              {isVerifiedMember ? <Plus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>
                {isVerifiedMember
                  ? t('ओरिजिनल मोमेंट बनाएं', 'Create Original Moment')
                  : t('लॉगिन कर मोमेंट डालें', 'Login to Post Moment')}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {approvedMoments.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl overflow-hidden border border-[#FECDD3] bg-white shadow-sm flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => handleOpenMoment(m)}
                  style={{ background: m.bgGradient }}
                  className="relative h-48 w-full p-4 text-left text-white flex flex-col justify-end cursor-pointer"
                >
                  {m.mediaType === 'photo' && m.mediaUrl && (
                    <img
                      src={m.mediaUrl}
                      alt={getMomentCaption(m) || m.authorName}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                  <p className="relative z-10 text-sm font-bold leading-snug line-clamp-4">
                    {getMomentCaption(m) || t('ओरिजिनल फोटो मोमेंट', 'Original Photo Moment')}
                  </p>
                </button>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-xs font-extrabold text-[#4C0519] truncate">
                      {m.authorName}
                    </div>
                    <div className="text-[11px] text-[#881337] font-mono-num">
                      {m.views} {t('व्यूज़', 'views')} · {m.createdAt}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onPostMomentToFeed && (
                      <button
                        type="button"
                        onClick={() => {
                          const caption = getMomentCaption(m) || 'Original DarshanSamvad Moment';
                          const imageUrl =
                            m.mediaType === 'photo' && m.mediaUrl
                              ? m.mediaUrl
                              : renderMomentCardDataUrl({
                                  title: caption.slice(0, 72),
                                  caption,
                                  authorName: m.authorName,
                                  gradientColors: extractGradientPair(m.bgGradient),
                                  badge: 'DARSHANDHANA MOMENT',
                                });
                          onPostMomentToFeed({
                            title: caption.slice(0, 72),
                            caption,
                            imageUrl,
                            language: lang === 'hi' ? 'Hindi' : 'English',
                          });
                        }}
                        title={t('दर्शनधना फीड में अपलोड करें', 'Upload to DarshanDhana Feed')}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#9333EA] hover:brightness-105 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">{t('अपलोड', 'Upload')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleLikeMoment(m)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#BE123C] text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      <span className="font-mono-num">{m.likes ?? 0}</span>
                    </button>
                    {m.authorUid !== myUid && m.authorUid !== 'official_host' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isVerifiedMember) {
                            onSignIn();
                            return;
                          }
                          setReportTarget({
                            targetType: 'moment',
                            targetId: m.id,
                            authorName: m.authorName,
                            snippet: getMomentCaption(m) || '[Photo Moment]',
                          });
                          setReportReason('illegal_scam');
                          setReportDetails('');
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                        title={t('मोमेंट रिपोर्ट करें', 'Report moment')}
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDeleteByAuthorUid(m.authorUid) &&
                      (confirmDeleteTarget?.type === 'moment' &&
                      confirmDeleteTarget.id === m.id ? (
                        <div className="inline-flex items-center gap-1 rounded-xl bg-red-50 border border-red-200 px-2 py-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteMoment(m.id)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-red-700 text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            {t('हाँ, डिलीट', 'Confirm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTarget(null)}
                            className="min-h-[32px] px-2 py-1 rounded-lg bg-white text-[#4C0519] text-[11px] font-bold border border-[#FECDD3] cursor-pointer"
                          >
                            {t('रद्द', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTarget({ type: 'moment', id: m.id })}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                          title={t(
                            'केवल ओनर और पोस्ट करने वाला ही डिलीट कर सकता है',
                            'Only Owner & Post Author can delete'
                          )}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
                <div className="px-3.5 pb-3 pt-2 bg-[#FFF8F9] border-t border-[#FFE4E8]">
                  <RealTimeEngagementBar
                    contentId={`moment:${m.id}`}
                    channelHandle={
                      m.authorHandle ||
                      `@${(m.authorName || 'member')
                        .toLowerCase()
                        .replace(/[^a-z0-9]/g, '')
                        .slice(0, 18) || 'member'}`
                    }
                    channelName={m.authorName || 'DarshanSamvad Member'}
                    contentTitle={getMomentCaption(m) || 'Original Moment'}
                    voterId={myUid}
                    currentUserName={authUser?.displayName || undefined}
                    currentUserEmail={authUser?.email || undefined}
                    compact
                    onToast={onToast}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VIEW 5: PUBLIC ROYAL CARDS GALLERY (60 CARDS) */}
      {currentSection === 'cards' && (
        <SamvadRoyalCardsGallery
          onToast={onToast}
          onPostCardToFeed={onPostCardToFeed}
          onShareCardToMoment={(cardDataUrl, caption) => {
            if (isBannedUser) {
              onToast(
                t(
                  'आपका अकाउंट प्रतिबंधित है — आप मोमेंट पोस्ट नहीं कर सकते।',
                  'Your account is suspended from posting Moments.'
                )
              );
              return;
            }
            if (!isVerifiedMember) {
              onToast(
                t(
                  '24-घंटे मोमेंट में कार्ड पोस्ट करने के लिए Google लॉगिन करें।',
                  'Please sign in with Google to post your Royal Card to 24-Hr Moments.'
                )
              );
              onSignIn();
              return;
            }
            setMomentPhotoUrl(cardDataUrl);
            setMomentPhotoName('darshandhana-royal-card.jpg');
            setMomentCaption(caption);
            setMomentReject(null);
            setMomentModalOpen(true);
          }}
        />
      )}

      {/* Bottom Matching Dual-App Logo Bar (1 DarshanDhana & 2 DarshanSamvad) */}
      <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] px-4 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-10 h-10 rounded-xl ring-2 ring-white/90 bg-white shrink-0 p-[1px]">
            <div className="w-full h-full rounded-[10px] overflow-hidden bg-white">
              <img
                src={darshanDualAppLogo}
                alt="DarshanDhana & DarshanSamvad 2-in-1 Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-700 text-white text-[9px] font-black flex items-center justify-center border border-white">
              2
            </span>
          </div>
          <div className="min-w-0">
            <div className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
              1 · DarshanDhana &middot; 2 · DarshanSamvad
            </div>
            <div className="text-[10px] font-bold text-[#881337] truncate">
              {t('एक ही ऐप में 2 पावरफुल रॉयल ऐप्स · 100% कॉपीराइट-फ्री', '2 Powerful Royal Apps in 1 Platform · 100% Copyright-Free')}
            </div>
          </div>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#FFE4E8] border border-[#FDA4AF]">
          {onSwitchToDarshanDhana && (
            <button
              type="button"
              onClick={onSwitchToDarshanDhana}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#FFF5F7] text-[#4C0519] text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>1 · DarshanDhana</span>
            </button>
          )}
          <span className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs">
            <MessageCircleHeart className="w-3.5 h-3.5 shrink-0" />
            <span>2 · DarshanSamvad</span>
          </span>
        </div>
      </section>

      {/* CREATE 24-HR ORIGINAL MOMENT MODAL */}
      {momentModalOpen && (
        <div className="fixed inset-0 z-[9990] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateMoment}
            className="w-full max-w-md rounded-3xl bg-white border border-[#FECDD3] p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#4C0519]">
                {t('24-घंटे का ओरिजिनल मोमेंट पोस्ट करें', 'Post 24-Hr Original Moment')}
              </h2>
              <button
                type="button"
                onClick={() => setMomentModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] font-bold text-amber-950">
              {t(
                ORIGINAL_UPLOAD_WARNING,
                'Upload only your own Original content — copied or illegal content will be automatically rejected'
              )}
            </div>

            <div
              style={{ background: MOMENT_GRADIENTS[momentGradientIdx].css }}
              className="relative h-44 rounded-2xl overflow-hidden p-4 flex items-end text-white"
            >
              {momentPhotoUrl && (
                <img
                  src={momentPhotoUrl}
                  alt="Moment preview"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              {momentPhotoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setMomentPhotoUrl('');
                    setMomentPhotoName('');
                  }}
                  className="absolute top-2.5 right-2.5 z-20 px-2.5 py-1 rounded-lg bg-black/70 hover:bg-black/85 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t('फोटो हटाएं', 'Remove Photo')}</span>
                </button>
              )}
              <p className="relative z-10 text-sm font-bold leading-snug">
                {momentCaption.trim() ||
                  t(
                    'आपका ओरिजिनल टेक्स्ट विचार या फोटो कैप्शन यहाँ दिखेगा...',
                    'Your original text thought or photo caption will appear here...'
                  )}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {MOMENT_GRADIENTS.map((g, idx) => (
                  <button
                    key={g.label}
                    type="button"
                    onClick={() => setMomentGradientIdx(idx)}
                    style={{ background: g.css }}
                    aria-label={g.label}
                    className={`w-7 h-7 rounded-full cursor-pointer ${
                      momentGradientIdx === idx ? 'ring-2 ring-offset-2 ring-[#4C0519]' : ''
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => momentPhotoInputRef.current?.click()}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-extrabold text-[#4C0519] flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>
                  {momentPhotoUrl
                    ? t('फोटो बदलें', 'Change Photo')
                    : t('ओरिजिनल फोटो (वैकल्पिक)', 'Original Photo (Optional)')}
                </span>
              </button>
              <input
                ref={momentPhotoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickMomentPhoto(e)}
                className="hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { label: 'Happy Birthday', text: 'Happy Birthday! May your day be filled with joy, health and blessings!', gIdx: 0 },
                  { label: 'Happy Anniversary', text: 'Happy Anniversary! Wishing you a lifetime of love and togetherness!', gIdx: 1 },
                  { label: 'Happy New Year', text: 'Happy New Year! Wishing peace, prosperity and success to everyone!', gIdx: 2 % MOMENT_GRADIENTS.length },
                  { label: 'Happy Marriage', text: 'Happy Marriage! Congratulations on starting your beautiful new journey together!', gIdx: 3 % MOMENT_GRADIENTS.length },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setMomentCaption(preset.text);
                    setMomentGradientIdx(preset.gIdx);
                    if (momentReject) setMomentReject(null);
                  }}
                  className="min-h-[30px] px-2.5 py-1 rounded-xl bg-[#FFF1F5] hover:bg-[#FFE4E8] border border-[#FDA4AF] text-[11px] font-extrabold text-[#881337] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#881337] font-semibold">
                {t(
                  'गैलरी से फोटो लगाएं, बोलकर लिखें या सीधा टेक्स्ट मोमेंट डालें:',
                  'Add a gallery photo, tap Speak, or post a styled text card:'
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  const SpeechRec =
                    (window as unknown as { SpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onerror: () => void; start: () => void }; webkitSpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onerror: () => void; start: () => void } }).SpeechRecognition ||
                    (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onerror: () => void; start: () => void } }).webkitSpeechRecognition;
                  if (!SpeechRec) {
                    onToast(t('इस ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है।', 'Voice typing is not supported in this browser.'));
                    return;
                  }
                  try {
                    const rec = new SpeechRec();
                    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
                    rec.interimResults = false;
                    rec.onresult = (ev) => {
                      const spoken = ev.results?.[0]?.[0]?.transcript || '';
                      if (spoken) {
                        setMomentCaption((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
                        onToast(t('आवाज़ से टेक्स्ट जुड़ गया!', 'Voice message added!'));
                      }
                    };
                    rec.onerror = () => {
                      onToast(t('माइक अनुमति दें और फिर बोलें।', 'Please allow mic access and try speaking again.'));
                    };
                    rec.start();
                    onToast(t('अब बोलिए... सुन रहे हैं', 'Listening... speak your Moment message'));
                  } catch {
                    onToast(t('माइक शुरू नहीं हो पाया।', 'Could not start voice input.'));
                  }
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{t('बोलकर लिखें', 'Speak')}</span>
              </button>
            </div>

            <textarea
              rows={3}
              value={momentCaption}
              onChange={(e) => {
                setMomentCaption(e.target.value);
                if (momentReject) setMomentReject(null);
              }}
              placeholder={t(
                'अपना संदेश लिखें (Happy Birthday, Anniversary, New Year, Marriage)...',
                'Write your wish or update (Happy Birthday, Anniversary, New Year, Marriage)...'
              )}
              className="w-full p-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519]"
            />

            {!isAdminUser && (
              <label className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-300 p-2.5 text-[11px] font-semibold text-[#4C0519] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => handleToggleAcceptTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#BE123C] shrink-0"
                />
                <span>
                  {t(
                    'मैं स्वीकार करता/करती हूँ कि इस मोमेंट की पूरी कानूनी ज़िम्मेदारी मेरी है और गैर-कानूनी या कॉपी कंटेंट पर मेरा खाता बैन होगा।',
                    'I accept full legal responsibility for this Moment and agree that illegal or copied content results in account ban.'
                  )}
                </span>
              </label>
            )}

            {momentReject && (
              <div className="rounded-xl bg-red-700 text-white p-3 space-y-0.5">
                <div className="font-display text-xs font-extrabold">{momentReject.banner}</div>
                <p className="text-[11px] text-red-100">{momentReject.reason}</p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2">
              {onPostMomentToFeed && (
                <button
                  type="button"
                  disabled={momentSaving}
                  onClick={() => {
                    const cleanCap = momentCaption.trim();
                    if (!cleanCap && !momentPhotoUrl) {
                      onToast(t('पहले फोटो चुनें या संदेश लिखें/बोलें।', 'Add an image or write/speak a message first.'));
                      return;
                    }
                    const cardImg =
                      momentPhotoUrl ||
                      renderMomentCardDataUrl({
                        title: (cleanCap || 'Original Moment').slice(0, 72),
                        caption: cleanCap || 'Best Wishes from DarshanDhana',
                        authorName: myName,
                        gradientColors: extractGradientPair(MOMENT_GRADIENTS[momentGradientIdx].css),
                        badge: 'DARSHANDHANA MOMENT',
                      });
                    onPostMomentToFeed({
                      title: (cleanCap || 'Original Moment').slice(0, 72),
                      caption: cleanCap || 'Original Moment',
                      imageUrl: cardImg,
                      language: lang === 'hi' ? 'Hindi' : 'English',
                    });
                    setMomentModalOpen(false);
                  }}
                  className="w-full h-11 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#9333EA] hover:brightness-105 text-white font-display text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 shadow cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>{t('दर्शनधना में तुरंत अपलोड करें', 'Now Upload to DarshanDhana')}</span>
                </button>
              )}

              <button
                type="submit"
                disabled={momentSaving}
                className="w-full h-11 rounded-xl bg-[#4C0519] hover:bg-[#881337] disabled:opacity-60 text-white font-display text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                {momentSaving
                  ? t('पोस्ट हो रहा है...', 'Posting Moment...')
                  : t('24-घंटे मोमेंट में पोस्ट करें', 'Post to 24-Hr Moments')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FULL-SCREEN 24-HR MOMENT VIEWER MODAL */}
      {viewingMoment && (
        <div
          className="fixed inset-0 z-[9995] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setViewingMoment(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: viewingMoment.bgGradient }}
            className="relative w-full max-w-sm h-[78vh] max-h-[640px] rounded-3xl overflow-hidden shadow-2xl text-white flex flex-col justify-between p-5"
          >
            {viewingMoment.mediaType === 'photo' && viewingMoment.mediaUrl && (
              <img
                src={viewingMoment.mediaUrl}
                alt={getMomentCaption(viewingMoment) || viewingMoment.authorName}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/25 to-black/85" />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold truncate">
                  {viewingMoment.authorName}
                </div>
                <div className="text-xs text-white/80 font-mono-num">
                  {viewingMoment.authorHandle} · {viewingMoment.createdAt}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingMoment(null)}
                className="w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
                aria-label={t('मोमेंट बंद करें', 'Close moment')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative z-10 space-y-4">
              <p className="font-display text-lg sm:text-xl font-extrabold leading-snug">
                {getMomentCaption(viewingMoment)}
              </p>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/20">
                <div className="text-xs font-mono-num text-white/90">
                  {viewingMoment.views} {t('व्यूज़', 'views')}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleLikeMoment(viewingMoment)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-rose-400 text-rose-400" />
                    <span className="font-mono-num">
                      {t('पसंद', 'Like')} ({viewingMoment.likes ?? 0})
                    </span>
                  </button>
                  {viewingMoment.authorUid !== myUid &&
                    viewingMoment.authorUid !== 'official_host' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isVerifiedMember) {
                            onSignIn();
                            return;
                          }
                          setReportTarget({
                            targetType: 'moment',
                            targetId: viewingMoment.id,
                            authorName: viewingMoment.authorName,
                            snippet: getMomentCaption(viewingMoment) || '[Photo Moment]',
                          });
                          setReportReason('illegal_scam');
                          setReportDetails('');
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-red-600/85 hover:bg-red-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Flag className="w-4 h-4" />
                        <span>{t('रिपोर्ट', 'Report')}</span>
                      </button>
                    )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPORT CONTENT MODAL */}
      {reportTarget && (
        <div className="fixed inset-0 z-[9998] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md rounded-3xl bg-white border border-red-200 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-red-800 flex items-center gap-1.5">
                <Flag className="w-4 h-4" />
                <span>{t('गलत या गैर-कानूनी पोस्ट रिपोर्ट करें', 'Report Illegal or Unsafe Content')}</span>
              </h2>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="w-9 h-9 rounded-xl bg-red-50 text-red-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3 text-xs text-[#4C0519]">
              <div className="font-bold">{reportTarget.authorName}</div>
              <p className="text-[#881337] line-clamp-2 mt-0.5">{reportTarget.snippet}</p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[#4C0519]">
                {t('रिपोर्ट का कारण चुनें:', 'Select Reason:')}
              </div>
              {SAMVAD_REPORT_REASONS.map((r) => (
                <label
                  key={r.id}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    reportReason === r.id
                      ? 'border-red-600 bg-red-50 text-red-900'
                      : 'border-[#FECDD3] bg-white text-[#4C0519]'
                  }`}
                >
                  <input
                    type="radio"
                    name="samvadReportReason"
                    checked={reportReason === r.id}
                    onChange={() => setReportReason(r.id)}
                    className="accent-red-700"
                  />
                  <span>{lang === 'hi' ? r.hi : r.en}</span>
                </label>
              ))}
            </div>

            <textarea
              rows={2}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder={t('अतिरिक्त जानकारी (वैकल्पिक)...', 'Additional details (optional)...')}
              className="w-full p-2.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs text-[#4C0519]"
            />

            <p className="text-[11px] text-[#881337]">
              {t(
                '3 या अधिक रिपोर्ट मिलते ही पोस्ट ऑटो-हाइड हो जाएगी और एडमिन उस यूज़र को स्थायी रूप से बैन कर सकता है।',
                'Posts with 3+ reports are auto-hidden immediately and reviewed by Admin for permanent ban.'
              )}
            </p>

            <button
              type="submit"
              disabled={reportSubmitting}
              className="w-full h-11 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              {reportSubmitting
                ? t('रिपोर्ट भेजी जा रही है...', 'Submitting Report...')
                : t('रिपोर्ट सबमिट करें', 'Submit Report')}
            </button>
          </form>
        </div>
      )}

      {/* SAMVAD SAFETY & LEGAL COMPLIANCE RULES MODAL */}
      {safetyRulesModalOpen && (
        <div
          className="fixed inset-0 z-[9998] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSafetyRulesModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white border border-[#FECDD3] p-5 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-700" />
                <span>
                  {t(
                    'दर्शनसंवाद सुरक्षा और कानूनी नियम',
                    'DarshanSamvad Safety & Legal Rules'
                  )}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setSafetyRulesModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-[#4C0519]">
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
                <strong className="text-[#BE123C]">
                  1. {t('सत्यापित लॉगिन अनिवार्य (Verified Account)', 'Mandatory Verified Login')}
                </strong>
                <p className="text-xs text-[#6B122B] mt-1">
                  {t(
                    'कोई भी अज्ञात (Guest) व्यक्ति पोस्ट नहीं कर सकता। पोस्ट, मोमेंट या सीक्रेट रूम बनाने के लिए Google अकाउंट से लॉगिन ज़रूरी है ताकि हर पोस्ट की जवाबदेही तय रहे।',
                    'Guests are strictly read-only. Verified Google sign-in is required to post messages, moments, or create/join Secret Rooms for full accountability.'
                  )}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
                <strong className="text-[#BE123C]">
                  2. {t('गैर-कानूनी, स्कैम और अश्लीलता पर सख्त ऑटो-ब्लॉक', 'Strict Auto-Block on Illegal, Scam & Adult Content')}
                </strong>
                <p className="text-xs text-[#6B122B] mt-1">
                  {t(
                    'धोखाधड़ी/OTP स्कैम, सट्टा/जुआ, हिंसा, धमकी, ड्रग्स, नकली दस्तावेज़, अश्लीलता और कॉपीराइट सामग्री (WhatsApp/YouTube कॉपी) पब्लिक और प्राइवेट दोनों रूम में अपने-आप ब्लॉक होकर सेफ्टी ऑडिट लॉग में दर्ज होती है।',
                    'Scams/OTP fraud, gambling, violence, threats, drugs, fake documents, adult abuse, and copyrighted uploads are automatically blocked in BOTH public and private rooms and logged for Admin review.'
                  )}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
                <strong className="text-[#BE123C]">
                  3. {t('एडमिन अप्रूवल + रिपोर्ट ऑटो-हाइड + स्थायी बैन', 'Admin Approval + Report Auto-Hide + Permanent Ban')}
                </strong>
                <p className="text-xs text-[#6B122B] mt-1">
                  {t(
                    'पब्लिक सर्किल की हर पोस्ट एडमिन अप्रूव करने के बाद दिखती है। 3+ रिपोर्ट आने पर कोई भी पोस्ट तुरंत छुप जाती है और नियम तोड़ने वाले का अकाउंट हमेशा के लिए बैन कर दिया जाता है।',
                    'Public posts require Admin approval before going live. Any post reaching 3+ reports is auto-hidden immediately, and violators face permanent account bans.'
                  )}
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3">
                <strong className="text-amber-950">
                  4. {t('यूज़र की व्यक्तिगत कानूनी ज़िम्मेदारी', 'User Legal Responsibility')}
                </strong>
                <p className="text-xs text-amber-950 mt-1">
                  {t(
                    'हर यूज़र अपनी पोस्ट, फोटो, ऑडियो और संदेश के लिए स्वयं पूरी तरह ज़िम्मेदार है। किसी भी गैर-कानूनी गतिविधि की स्थिति में सेफ्टी ऑडिट रिकॉर्ड कानूनी एजेंसियों के साथ साझा किया जा सकता है।',
                    'Each user is solely legally responsible for all messages, photos, audio, and moments they upload. Safety audit records are preserved for legal compliance if required.'
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSafetyRulesModalOpen(false)}
              className="w-full h-11 rounded-xl bg-[#4C0519] text-white text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              {t('समझ गया', 'Got It')}
            </button>
          </div>
        </div>
      )}

      {/* LOCKED CHATS 4-DIGIT PIN MODAL */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-[9992] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitPinModal}
            className="w-full max-w-sm rounded-3xl bg-white border border-[#FECDD3] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#4C0519] text-[#FDE047] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
                    {chatLockPin
                      ? t('लॉक्ड चैट्स अनलॉक करें', 'Unlock Locked Chats')
                      : t('4-अंकों का चैट लॉक PIN बनाएं', 'Create 4-Digit Chat Lock PIN')}
                  </h2>
                  <p className="text-[11px] text-[#881337]">
                    {chatLockPin
                      ? t('अपना 4-अंकों का प्राइवेट PIN दर्ज करें', 'Enter your 4-digit private PIN')
                      : t('लॉक्ड चैट्स सुरक्षित रखने के लिए 4 अंक चुनें', 'Choose 4 digits to protect your locked chats')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPinModalOpen(false);
                  setPinInput('');
                  setPinError('');
                  setPendingLockCircleId(null);
                }}
                aria-label="Close PIN dialog"
                className="w-8 h-8 rounded-xl bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  if (pinError) setPinError('');
                }}
                placeholder="● ● ● ●"
                className="w-full h-12 px-4 rounded-xl bg-[#FFF5F7] border-2 border-[#FDA4AF] text-center font-mono-num text-xl font-black tracking-[0.5em] text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              {pinError && (
                <p className="text-xs font-bold text-red-700 text-center">{pinError}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPinModalOpen(false);
                  setPinInput('');
                  setPinError('');
                  setPendingLockCircleId(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#FFE4E8] text-[#881337] text-xs font-extrabold cursor-pointer"
              >
                {t('रद्द करें', 'Cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>
                  {chatLockPin ? t('अनलॉक करें', 'Unlock') : t('PIN सेव करें', 'Save PIN')}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SAVE NORMAL CONTACT & START CHAT MODAL */}
      {contactModalOpen && (
        <div className="fixed inset-0 z-[9993] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveContact}
            className="w-full max-w-md rounded-3xl bg-white border border-[#FECDD3] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#4C0519]">
                    {t('नया कॉन्टैक्ट सेव करें', 'Save Contact & Start Chat')}
                  </h2>
                  <p className="text-[11px] text-[#881337]">
                    {t(
                      'नाम व मोबाइल नंबर सेव करें और वीडियो, फोटो, वॉइस व मैसेज भेजें',
                      'Save name & mobile number to send messages, videos, photos & voice notes'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setContactModalOpen(false)}
                aria-label={t('बंद करें', 'Close')}
                className="w-9 h-9 rounded-xl bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-extrabold text-[#4C0519] mb-1">
                  {t('नाम *', 'Contact Name *')}
                </label>
                <input
                  type="text"
                  required
                  value={contactNameDraft}
                  onChange={(e) => {
                    setContactNameDraft(e.target.value);
                    if (contactError) setContactError(null);
                  }}
                  placeholder={t('जैसे Kiran / Rahul', 'e.g. Kiran / Rahul')}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#4C0519] mb-1">
                  {t('मोबाइल नंबर *', 'Mobile Number *')}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={contactPhoneDraft}
                    onChange={(e) => {
                      setContactPhoneDraft(e.target.value);
                      if (contactError) setContactError(null);
                    }}
                    placeholder={t('10 अंकों का मोबाइल नंबर', '10-digit mobile number')}
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm font-mono-num text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#4C0519] mb-1">
                  {t('छोटा नोट (वैकल्पिक)', 'Note / About (Optional)')}
                </label>
                <input
                  type="text"
                  value={contactAboutDraft}
                  onChange={(e) => setContactAboutDraft(e.target.value)}
                  placeholder={t('जैसे दोस्त, परिवार या दुकान', 'e.g. Friend, Family or Shop')}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                />
              </div>
            </div>

            {contactError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                {contactError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setContactModalOpen(false)}
                className="min-h-[42px] px-4 rounded-xl bg-[#FFE4E8] text-[#881337] text-xs font-extrabold cursor-pointer"
              >
                {t('रद्द करें', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={savingContact}
                className="min-h-[42px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {savingContact
                    ? t('सेव हो रहा है...', 'Saving...')
                    : t('सेव करें और चैट खोलें', 'Save & Open Chat')}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SAMVAD 1-TAP MESSAGE FORWARD MODAL */}
      {forwardPayload && (
        <div className="fixed inset-0 z-[9995] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#FECDD3] p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
                  <Forward className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
                    {t('मैसेज फॉरवर्ड (1-टैप)', 'Forward Message (1-Tap)')}
                  </h3>
                  <p className="text-[11px] text-[#881337]">
                    {t('स्रोत:', 'Source:')} {forwardPayload.sourceLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setForwardPayload(null)}
                className="w-9 h-9 rounded-xl bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3 text-xs text-[#4C0519] line-clamp-3">
              {forwardPayload.text || `[${forwardPayload.mediaType.toUpperCase()}]`}
            </div>

            <div className="divide-y divide-[#FFE4E8] rounded-2xl border border-[#FECDD3] overflow-hidden">
              <button
                type="button"
                onClick={() => void handleForwardToCircle(PERSONAL_NOTES_CIRCLE_ID)}
                className="w-full p-3 text-left hover:bg-emerald-50 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[#4C0519] to-[#BE123C] text-[#F5D37A] flex items-center justify-center">
                    <BookmarkCheck className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-extrabold text-[#4C0519]">
                    {t('सेव्ड क्लाउड वॉल्ट (You)', 'Saved Cloud Vault (You)')}
                  </span>
                </div>
                <Send className="w-4 h-4 text-emerald-700" />
              </button>

              {visibleCircles.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={forwardingDestId === c.id}
                  onClick={() => void handleForwardToCircle(c.id)}
                  className="w-full p-3 text-left hover:bg-[#FFF5F7] disabled:opacity-60 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: c.accentColor }}
                    >
                      {getCircleName(c).slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#4C0519] truncate">
                        {getCircleName(c)}
                      </div>
                      <div className="text-[10px] text-[#881337] truncate">
                        {c.isDirect ? t('पर्सनल चैट', 'Direct Chat') : getCircleTopic(c)}
                      </div>
                    </div>
                  </div>
                  <Send className="w-4 h-4 text-[#BE123C] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Admin Safety, All Posts Control, Moderation, Reports, Ban & Audit Vault for DarshanSamvad (Mounted in OwnerPanel)
 */
export function AdminSamvadModerationCard({
  onSignIn,
  onToast,
}: {
  onSignIn?: () => void;
  onToast?: (msg: string) => void;
}) {
  const { t } = useAppLanguage();
  const [vaultTab, setVaultTab] = useState<'all_posts' | 'pending' | 'reports' | 'banned' | 'audit'>('all_posts');
  const [postTypeFilter, setPostTypeFilter] = useState<'all' | 'moments' | 'messages'>('all');
  const [postStatusFilter, setPostStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [postSearch, setPostSearch] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const [circles, setCircles] = useState<SamvadCircle[]>([]);
  const [allMessages, setAllMessages] = useState<SamvadMessage[]>([]);
  const [allMoments, setAllMoments] = useState<SamvadMoment[]>([]);
  const [reports, setReports] = useState<SamvadReportItem[]>([]);
  const [bannedUsers, setBannedUsers] = useState<SamvadBannedUserItem[]>([]);
  const [auditLog, setAuditLog] = useState<SamvadAuditEntryItem[]>([]);
  const [authNeeded, setAuthNeeded] = useState(false);

  const isVerifiedLocalAdmin = () => {
    const user = auth.currentUser;
    return Boolean(
      user &&
        !user.isAnonymous &&
        user.email?.trim().toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
    );
  };

  const reloadVault = useCallback(async () => {
    try {
      const headers = await getFirebaseAuthHeaders();
      const res = await fetch('/api/samvad/admin/safety', { cache: 'no-store', headers });
      if (isBackendRouteMissing(res)) {
        const cached = loadCachedSamvadState();
        const vault = loadLocalSafetyVault();
        const sortedMsgs = [...cached.messages]
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
          .map((m) => ({ ...m, authorEmail: vault.authorEmailsByTargetId[m.id] }));
        const sortedMoms = [...cached.moments]
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
          .map((m) => ({ ...m, authorEmail: vault.authorEmailsByTargetId[m.id] }));
        setAuthNeeded(false);
        setCircles(cached.circles);
        setAllMessages(sortedMsgs);
        setAllMoments(sortedMoms);
        setReports(vault.reports);
        setBannedUsers(vault.bannedUsers);
        setAuditLog(vault.safetyAuditLog);
        return;
      }
      if (res.status === 401 || res.status === 403) {
        setAuthNeeded(true);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        circles?: SamvadCircle[];
        allMessages?: SamvadMessage[];
        allMoments?: SamvadMoment[];
        pendingMessages?: SamvadMessage[];
        pendingMoments?: SamvadMoment[];
        reports?: SamvadReportItem[];
        bannedUsers?: SamvadBannedUserItem[];
        safetyAuditLog?: SamvadAuditEntryItem[];
      };
      if (data.ok) {
        setAuthNeeded(false);
        setCircles(data.circles || []);
        setAllMessages(data.allMessages || data.pendingMessages || []);
        setAllMoments(data.allMoments || data.pendingMoments || []);
        setReports(data.reports || []);
        setBannedUsers(data.bannedUsers || []);
        setAuditLog(data.safetyAuditLog || []);
      }
    } catch {
      const cached = loadCachedSamvadState();
      const vault = loadLocalSafetyVault();
      setCircles(cached.circles);
      setAllMessages([...cached.messages].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)));
      setAllMoments([...cached.moments].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)));
      setReports(vault.reports);
      setBannedUsers(vault.bannedUsers);
      setAuditLog(vault.safetyAuditLog);
    }
  }, []);

  useEffect(() => {
    void reloadVault();
    const onSync = () => void reloadVault();
    window.addEventListener(SAMVAD_SYNC_EVENT, onSync);
    const unsubscribeAuth = auth.onAuthStateChanged(() => {
      void reloadVault();
    });
    return () => {
      window.removeEventListener(SAMVAD_SYNC_EVENT, onSync);
      unsubscribeAuth();
    };
  }, [reloadVault]);

  const circleNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of circles) {
      map[c.id] = c.name;
    }
    return map;
  }, [circles]);

  const pendingMessages = useMemo(
    () => allMessages.filter((m) => m.status === 'pending'),
    [allMessages]
  );
  const pendingMoments = useMemo(
    () => allMoments.filter((m) => m.status === 'pending'),
    [allMoments]
  );
  const totalPostsCount = allMessages.length + allMoments.length;
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const normalizedSearch = postSearch.trim().toLowerCase();

  const filteredMessages = useMemo(() => {
    if (postTypeFilter === 'moments') return [];
    return allMessages.filter((m) => {
      if (postStatusFilter !== 'all' && m.status !== postStatusFilter) return false;
      if (!normalizedSearch) return true;
      const circleName = (circleNameMap[m.circleId] || '').toLowerCase();
      return (
        m.text.toLowerCase().includes(normalizedSearch) ||
        m.authorName.toLowerCase().includes(normalizedSearch) ||
        m.authorHandle.toLowerCase().includes(normalizedSearch) ||
        (m.authorEmail || '').toLowerCase().includes(normalizedSearch) ||
        circleName.includes(normalizedSearch)
      );
    });
  }, [allMessages, postTypeFilter, postStatusFilter, normalizedSearch, circleNameMap]);

  const filteredMoments = useMemo(() => {
    if (postTypeFilter === 'messages') return [];
    return allMoments.filter((m) => {
      if (postStatusFilter !== 'all' && m.status !== postStatusFilter) return false;
      if (!normalizedSearch) return true;
      return (
        m.caption.toLowerCase().includes(normalizedSearch) ||
        m.authorName.toLowerCase().includes(normalizedSearch) ||
        m.authorHandle.toLowerCase().includes(normalizedSearch) ||
        (m.authorEmail || '').toLowerCase().includes(normalizedSearch)
      );
    });
  }, [allMoments, postTypeFilter, postStatusFilter, normalizedSearch]);

  const moderateMessage = async (id: string, status: 'approved' | 'rejected') => {
    const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}/moderate`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status,
        rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined,
      }),
    });
    if (isBackendRouteMissing(res)) {
      const cached = loadCachedSamvadState();
      cached.messages = cached.messages.map((m) =>
        m.id === id
          ? { ...m, status, rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined }
          : m
      );
      saveCachedSamvadState(cached);
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        status === 'approved'
          ? t('संवाद पोस्ट अप्रूव हो गई!', 'Samvad post approved!')
          : t('संवाद पोस्ट रिजेक्ट हो गई!', 'Samvad post rejected!')
      );
      return;
    }
    if (res.ok) {
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        status === 'approved'
          ? t('संवाद पोस्ट अप्रूव हो गई!', 'Samvad post approved!')
          : t('संवाद पोस्ट रिजेक्ट हो गई!', 'Samvad post rejected!')
      );
    } else {
      onToast?.(t('अप्रूव/रिजेक्ट करने के लिए Admin Google Login ज़रूरी है।', 'Admin Google Login required.'));
    }
  };

  const deleteMessageByAdmin = async (id: string) => {
    const headers = await getFirebaseAuthHeaders();
    const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    if (isBackendRouteMissing(res)) {
      const cached = loadCachedSamvadState();
      const target = cached.messages.find((m) => m.id === id);
      cached.messages = cached.messages.filter((m) => m.id !== id);
      saveCachedSamvadState(cached);
      if (target) {
        appendLocalSafetyAudit({
          action: 'admin_deleted',
          actorUid: auth.currentUser?.uid || 'admin',
          actorEmail: auth.currentUser?.email || OWNER_ADMIN_EMAIL,
          actorHandle: '@admin',
          targetId: id,
          reason: `Admin deleted message by ${target.authorHandle}`,
          snippet: target.text.slice(0, 120),
        });
      }
      setConfirmDeleteKey(null);
      await reloadVault();
      emitSamvadSync();
      onToast?.(t('संवाद पोस्ट स्थायी रूप से डिलीट कर दी गई!', 'Samvad post permanently deleted!'));
      return;
    }
    if (res.ok) {
      setConfirmDeleteKey(null);
      await reloadVault();
      emitSamvadSync();
      onToast?.(t('संवाद पोस्ट स्थायी रूप से डिलीट कर दी गई!', 'Samvad post permanently deleted!'));
    } else {
      onToast?.(t('डिलीट करने के लिए Admin Google Login ज़रूरी है।', 'Admin Google Login required to delete.'));
    }
  };

  const moderateMoment = async (id: string, status: 'approved' | 'rejected') => {
    const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(`/api/samvad/moments/${encodeURIComponent(id)}/moderate`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status,
        rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined,
      }),
    });
    if (isBackendRouteMissing(res)) {
      const cached = loadCachedSamvadState();
      cached.moments = cached.moments.map((m) =>
        m.id === id
          ? { ...m, status, rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined }
          : m
      );
      saveCachedSamvadState(cached);
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        status === 'approved'
          ? t('24-घंटे का मोमेंट अप्रूव हो गया!', '24-Hr Moment approved!')
          : t('24-घंटे का मोमेंट रिजेक्ट हो गया!', '24-Hr Moment rejected!')
      );
      return;
    }
    if (res.ok) {
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        status === 'approved'
          ? t('24-घंटे का मोमेंट अप्रूव हो गया!', '24-Hr Moment approved!')
          : t('24-घंटे का मोमेंट रिजेक्ट हो गया!', '24-Hr Moment rejected!')
      );
    } else {
      onToast?.(t('अप्रूव/रिजेक्ट करने के लिए Admin Google Login ज़रूरी है।', 'Admin Google Login required.'));
    }
  };

  const deleteMomentByAdmin = async (id: string) => {
    const headers = await getFirebaseAuthHeaders();
    const res = await fetch(`/api/samvad/moments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    if (isBackendRouteMissing(res)) {
      const cached = loadCachedSamvadState();
      const target = cached.moments.find((m) => m.id === id);
      cached.moments = cached.moments.filter((m) => m.id !== id);
      saveCachedSamvadState(cached);
      if (target) {
        appendLocalSafetyAudit({
          action: 'admin_deleted',
          actorUid: auth.currentUser?.uid || 'admin',
          actorEmail: auth.currentUser?.email || OWNER_ADMIN_EMAIL,
          actorHandle: '@admin',
          targetId: id,
          reason: `Admin deleted moment by ${target.authorHandle}`,
          snippet: (target.caption || target.originalFileName || 'Photo Moment').slice(0, 120),
        });
      }
      setConfirmDeleteKey(null);
      await reloadVault();
      emitSamvadSync();
      onToast?.(t('24-घंटे का मोमेंट डिलीट कर दिया गया!', '24-Hr Moment deleted!'));
      return;
    }
    if (res.ok) {
      setConfirmDeleteKey(null);
      await reloadVault();
      emitSamvadSync();
      onToast?.(t('24-घंटे का मोमेंट डिलीट कर दिया गया!', '24-Hr Moment deleted!'));
    } else {
      onToast?.(t('डिलीट करने के लिए Admin Google Login ज़रूरी है।', 'Admin Google Login required to delete.'));
    }
  };

  const banUser = async (params: {
    uid: string;
    email?: string;
    name: string;
    handle: string;
    reason: string;
  }) => {
    const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/samvad/admin/ban', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...params, wipeContent: true }),
    });
    if (isBackendRouteMissing(res)) {
      if (params.email?.trim().toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
        onToast?.(t('एडमिन को बैन नहीं किया जा सकता।', 'Cannot ban Admin account.'));
        return;
      }
      const vault = loadLocalSafetyVault();
      const now = Date.now();
      vault.bannedUsers = [
        {
          uid: params.uid,
          email: (params.email || '').trim().toLowerCase(),
          name: params.name,
          handle: params.handle,
          reason: params.reason,
          bannedAt: formatSamvadTimestamp(now),
          bannedAtMs: now,
        },
        ...vault.bannedUsers.filter((b) => b.uid !== params.uid),
      ];
      vault.reports = vault.reports.map((r) =>
        r.targetAuthorUid === params.uid ? { ...r, status: 'resolved' } : r
      );
      saveLocalSafetyVault(vault);
      appendLocalSafetyAudit({
        action: 'user_banned',
        actorUid: auth.currentUser?.uid || 'admin',
        actorEmail: OWNER_ADMIN_EMAIL,
        actorHandle: '@admin',
        targetId: params.uid,
        reason: params.reason,
        snippet: `Banned ${params.name} (${params.handle})`,
      });
      const cached = loadCachedSamvadState();
      cached.messages = cached.messages.filter((m) => m.authorUid !== params.uid);
      cached.moments = cached.moments.filter((m) => m.authorUid !== params.uid);
      saveCachedSamvadState(cached);
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        t(
          `${params.name} को स्थायी रूप से बैन कर दिया गया और उनकी सभी पोस्ट डिलीट हो गईं!`,
          `${params.name} has been permanently banned and all their posts were wiped!`
        )
      );
      return;
    }
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) {
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        t(
          `${params.name} को स्थायी रूप से बैन कर दिया गया और उनकी सभी पोस्ट डिलीट हो गईं!`,
          `${params.name} has been permanently banned and all their posts were wiped!`
        )
      );
    } else {
      onToast?.(data.error || t('बैन विफल रहा।', 'Could not ban user.'));
    }
  };

  const unbanUser = async (uid: string, email: string) => {
    const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/samvad/admin/unban', {
      method: 'POST',
      headers,
      body: JSON.stringify({ uid, email }),
    });
    if (isBackendRouteMissing(res) && isVerifiedLocalAdmin()) {
      const vault = loadLocalSafetyVault();
      vault.bannedUsers = vault.bannedUsers.filter(
        (b) => b.uid !== uid && (!email || b.email.toLowerCase() !== email.toLowerCase())
      );
      saveLocalSafetyVault(vault);
      appendLocalSafetyAudit({
        action: 'user_unbanned',
        actorUid: auth.currentUser?.uid || 'admin',
        actorEmail: OWNER_ADMIN_EMAIL,
        actorHandle: '@admin',
        targetId: uid,
        reason: 'Admin unbanned account',
        snippet: `Unbanned ${email || uid}`,
      });
      await reloadVault();
      emitSamvadSync();
      onToast?.(t('यूज़र को अनबैन कर दिया गया।', 'User unbanned.'));
      return;
    }
    if (res.ok) {
      await reloadVault();
      emitSamvadSync();
      onToast?.(t('यूज़र को अनबैन कर दिया गया।', 'User unbanned.'));
    }
  };

  const handleReportAction = async (
    reportId: string,
    status: 'resolved' | 'dismissed',
    deleteTarget: boolean
  ) => {
    const headers = await getFirebaseAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(`/api/samvad/admin/reports/${encodeURIComponent(reportId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status, deleteTarget }),
    });
    if (isBackendRouteMissing(res)) {
      const vault = loadLocalSafetyVault();
      const targetReport = vault.reports.find((r) => r.id === reportId);
      vault.reports = vault.reports.map((r) => (r.id === reportId ? { ...r, status } : r));
      saveLocalSafetyVault(vault);
      if (deleteTarget && targetReport) {
        const cached = loadCachedSamvadState();
        if (targetReport.targetType === 'message') {
          cached.messages = cached.messages.filter((m) => m.id !== targetReport.targetId);
        } else {
          cached.moments = cached.moments.filter((m) => m.id !== targetReport.targetId);
        }
        saveCachedSamvadState(cached);
      }
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        deleteTarget
          ? t('रिपोर्टेड पोस्ट डिलीट कर दी गई!', 'Reported post deleted!')
          : t('रिपोर्ट अपडेट हो गई।', 'Report updated.')
      );
      return;
    }
    if (res.ok) {
      await reloadVault();
      emitSamvadSync();
      onToast?.(
        deleteTarget
          ? t('रिपोर्टेड पोस्ट डिलीट कर दी गई!', 'Reported post deleted!')
          : t('रिपोर्ट अपडेट हो गई।', 'Report updated.')
      );
    }
  };

  const renderStatusBadge = (status: 'pending' | 'approved' | 'rejected') => {
    if (status === 'approved') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
          {t('अप्रूव्ड (Live)', 'Approved (Live)')}
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-800 text-[11px] font-extrabold">
          {t('रिजेक्टेड', 'Rejected')}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-extrabold">
        {t('पेंडिंग अप्रूवल', 'Pending Approval')}
      </span>
    );
  };

  const renderMessageAdminCard = (m: SamvadMessage) => {
    const deleteKey = `msg:${m.id}`;
    const isAdminPost =
      m.authorEmail?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase() ||
      m.authorUid === 'official_host';
    return (
      <div
        key={m.id}
        className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 space-y-2.5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#881337]">
            <strong className="text-[#4C0519]">{m.authorName}</strong> ({m.authorHandle})
            {m.authorEmail && (
              <>
                {' '}
                · <span className="font-mono-num text-[#BE123C]">{m.authorEmail}</span>
              </>
            )}{' '}
            · {m.createdAt}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-[#FFE4E8] text-[#881337] text-[11px] font-bold">
              {circleNameMap[m.circleId] || t('सर्किल पोस्ट', 'Circle Post')}
            </span>
            {renderStatusBadge(m.status)}
          </div>
        </div>

        {m.text && <p className="text-xs sm:text-sm text-[#4C0519] whitespace-pre-line">{m.text}</p>}
        {m.mediaType === 'video' && m.mediaUrl && (
          <video
            src={m.mediaUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-56 rounded-xl border border-[#FECDD3] bg-black"
          />
        )}
        {m.mediaType === 'photo' && m.mediaUrl && (
          <img
            src={m.mediaUrl}
            alt="Samvad post photo"
            className="max-h-52 rounded-xl border border-[#FECDD3] object-cover"
          />
        )}
        {m.mediaType === 'audio' && m.mediaUrl && (
          <audio src={m.mediaUrl} controls className="w-full h-9" />
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {m.status !== 'approved' && (
            <button
              type="button"
              onClick={() => void moderateMessage(m.id, 'approved')}
              className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('अप्रूव करें', 'Approve')}</span>
            </button>
          )}
          {m.status !== 'rejected' && (
            <button
              type="button"
              onClick={() => void moderateMessage(m.id, 'rejected')}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>{t('रिजेक्ट करें', 'Reject')}</span>
            </button>
          )}
          {confirmDeleteKey === deleteKey ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 border border-red-300 px-2 py-1">
              <button
                type="button"
                onClick={() => void deleteMessageByAdmin(m.id)}
                className="px-2.5 py-1 rounded-lg bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                {t('हाँ, डिलीट करें', 'Confirm Delete')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteKey(null)}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#FECDD3] text-[#4C0519] text-xs font-bold cursor-pointer"
              >
                {t('रद्द', 'Cancel')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteKey(deleteKey)}
              className="px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('डिलीट करें', 'Delete')}</span>
            </button>
          )}
          {!isAdminPost && (
            <button
              type="button"
              onClick={() =>
                void banUser({
                  uid: m.authorUid,
                  email: m.authorEmail,
                  name: m.authorName,
                  handle: m.authorHandle,
                  reason: 'Admin Banned for Policy Violation',
                })
              }
              className="px-3 py-1.5 rounded-xl bg-[#4C0519] hover:bg-black text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <UserX className="w-3.5 h-3.5" />
              <span>{t('यूज़र बैन', 'Ban User')}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderMomentAdminCard = (m: SamvadMoment) => {
    const deleteKey = `mom:${m.id}`;
    const isAdminPost =
      m.authorEmail?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase() ||
      m.authorUid === 'official_host';
    return (
      <div
        key={m.id}
        className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 space-y-2.5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#881337]">
            <strong className="text-[#4C0519]">{m.authorName}</strong> ({m.authorHandle})
            {m.authorEmail && (
              <>
                {' '}
                · <span className="font-mono-num text-[#BE123C]">{m.authorEmail}</span>
              </>
            )}{' '}
            · {m.createdAt}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-rose-100 text-[#BE123C] text-[11px] font-bold">
              {t('24-घंटे मोमेंट', '24-Hr Moment')}
            </span>
            {renderStatusBadge(m.status)}
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-3">
          {m.mediaType === 'photo' && m.mediaUrl ? (
            <img
              src={m.mediaUrl}
              alt="Samvad 24-Hr Moment"
              className="w-24 h-24 rounded-xl border border-[#FECDD3] object-cover shrink-0"
            />
          ) : (
            <div
              className="w-24 h-24 rounded-xl p-2 flex items-end text-[10px] font-bold text-white shrink-0"
              style={{ background: m.bgGradient }}
            >
              <span className="line-clamp-3">{m.caption || t('टेक्स्ट मोमेंट', 'Text Moment')}</span>
            </div>
          )}
          <div className="flex-1 min-w-[180px] space-y-1">
            <p className="text-xs sm:text-sm text-[#4C0519] whitespace-pre-line">
              {m.caption || t('(केवल फोटो मोमेंट)', '(Photo-only Moment)')}
            </p>
            <div className="text-[11px] text-[#881337] font-mono-num">
              {m.views || 0} views · {m.likes || 0} likes
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {m.status !== 'approved' && (
            <button
              type="button"
              onClick={() => void moderateMoment(m.id, 'approved')}
              className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('अप्रूव करें', 'Approve')}</span>
            </button>
          )}
          {m.status !== 'rejected' && (
            <button
              type="button"
              onClick={() => void moderateMoment(m.id, 'rejected')}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>{t('रिजेक्ट करें', 'Reject')}</span>
            </button>
          )}
          {confirmDeleteKey === deleteKey ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 border border-red-300 px-2 py-1">
              <button
                type="button"
                onClick={() => void deleteMomentByAdmin(m.id)}
                className="px-2.5 py-1 rounded-lg bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                {t('हाँ, डिलीट करें', 'Confirm Delete')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteKey(null)}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#FECDD3] text-[#4C0519] text-xs font-bold cursor-pointer"
              >
                {t('रद्द', 'Cancel')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteKey(deleteKey)}
              className="px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('डिलीट करें', 'Delete')}</span>
            </button>
          )}
          {!isAdminPost && (
            <button
              type="button"
              onClick={() =>
                void banUser({
                  uid: m.authorUid,
                  email: m.authorEmail,
                  name: m.authorName,
                  handle: m.authorHandle,
                  reason: 'Admin Banned for Policy Violation',
                })
              }
              className="px-3 py-1.5 rounded-xl bg-[#4C0519] hover:bg-black text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <UserX className="w-3.5 h-3.5" />
              <span>{t('यूज़र बैन', 'Ban User')}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-3xl bg-[#FFF5F7]/95 border-2 border-[#FDA4AF] p-4 sm:p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#BE123C] flex items-center gap-1.5">
            <MessageCircleHeart className="w-4 h-4" />
            <span>
              {t(
                'दर्शनसंवाद एडमिन कंट्रोल — सभी पोस्ट, अप्रूव / रिजेक्ट, डिलीट और सेफ्टी वॉल्ट',
                'DarshanSamvad Admin Control — All Posts, Approve / Reject, Delete & Safety Vault'
              )}
            </span>
          </div>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
            {t(
              `कुल पोस्ट (${totalPostsCount}) · पेंडिंग (${pendingMessages.length + pendingMoments.length}) · रिपोर्ट्स (${openReportsCount}) · बैन (${bannedUsers.length})`,
              `All Posts (${totalPostsCount}) · Pending (${pendingMessages.length + pendingMoments.length}) · Reports (${openReportsCount}) · Banned (${bannedUsers.length})`
            )}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void reloadVault()}
          className="px-3.5 py-2 rounded-xl bg-white border border-[#FDA4AF] text-xs font-extrabold text-[#4C0519] hover:bg-[#FFE4E8] cursor-pointer"
        >
          {t('रिफ्रेश करें', 'Refresh')}
        </button>
      </div>

      {authNeeded ? (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-amber-950 font-bold max-w-xl">
            {t(
              'संवाद की सभी पोस्ट देखने, अप्रूव/रिजेक्ट और डिलीट करने के लिए Admin Google अकाउंट से साइन-इन वेरिफाई करें।',
              'Verify your Admin Google account to view all Samvad posts, Approve/Reject, Delete, and manage Safety Vault.'
            )}
          </div>
          {onSignIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t('Admin Google Login करें', 'Admin Google Sign-In')}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Admin Vault Sub-Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: 'all_posts',
                  label: t(`सभी संवाद पोस्ट (${totalPostsCount})`, `All Samvad Posts (${totalPostsCount})`),
                },
                {
                  id: 'pending',
                  label: t(
                    `पेंडिंग अप्रूवल (${pendingMessages.length + pendingMoments.length})`,
                    `Pending (${pendingMessages.length + pendingMoments.length})`
                  ),
                },
                {
                  id: 'reports',
                  label: t(`यूज़र रिपोर्ट्स (${openReportsCount})`, `Reports (${openReportsCount})`),
                },
                {
                  id: 'banned',
                  label: t(`बैन यूज़र्स (${bannedUsers.length})`, `Banned (${bannedUsers.length})`),
                },
                {
                  id: 'audit',
                  label: t(`सेफ्टी ऑडिट लॉग (${auditLog.length})`, `Audit Log (${auditLog.length})`),
                },
              ] as const
            ).map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setVaultTab(tb.id)}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  vaultTab === tb.id
                    ? 'bg-[#4C0519] text-white shadow-xs'
                    : 'bg-white border border-[#FECDD3] text-[#881337] hover:bg-[#FFE4E8]'
                }`}
              >
                {tb.label}
              </button>
            ))}
          </div>

          {/* TAB 0: ALL SAMVAD POSTS (Circle Messages + 24-Hr Moments with Approve, Reject, Delete) */}
          {vaultTab === 'all_posts' && (
            <div className="space-y-3">
              {/* Filters + Search */}
              <div className="flex flex-wrap items-center gap-2 bg-white rounded-2xl border border-[#FECDD3] p-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'all', label: t('सभी', 'All') },
                      { id: 'moments', label: t(`24-Hr मोमेंट्स (${allMoments.length})`, `24-Hr Moments (${allMoments.length})`) },
                      { id: 'messages', label: t(`सर्किल पोस्ट (${allMessages.length})`, `Circle Posts (${allMessages.length})`) },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPostTypeFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                        postTypeFilter === f.id
                          ? 'bg-[#E11D48] text-white'
                          : 'bg-[#FFF5F7] text-[#881337] hover:bg-[#FFE4E8]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'all', label: t('सभी स्टेटस', 'All Status') },
                      { id: 'pending', label: t('पेंडिंग', 'Pending') },
                      { id: 'approved', label: t('अप्रूव्ड', 'Approved') },
                      { id: 'rejected', label: t('रिजेक्टेड', 'Rejected') },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPostStatusFilter(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        postStatusFilter === s.id
                          ? 'bg-[#4C0519] text-white'
                          : 'bg-[#FFF5F7] text-[#6B122B] hover:bg-[#FFE4E8]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={postSearch}
                  onChange={(e) => setPostSearch(e.target.value)}
                  placeholder={t('पोस्ट या यूज़र खोजें...', 'Search post or user...')}
                  className="flex-1 min-w-[160px] h-8 px-3 rounded-lg bg-[#FFF5F7] border border-[#FDA4AF] text-xs text-[#4C0519]"
                />
              </div>

              {filteredMoments.length === 0 && filteredMessages.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
                  {t(
                    'इस फ़िल्टर में अभी कोई संवाद पोस्ट नहीं मिली।',
                    'No Samvad posts found for this filter.'
                  )}
                </div>
              ) : (
                <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
                  {filteredMoments.map((m) => renderMomentAdminCard(m))}
                  {filteredMessages.map((m) => renderMessageAdminCard(m))}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: PENDING APPROVALS */}
          {vaultTab === 'pending' && (
            <>
              {pendingMessages.length === 0 && pendingMoments.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
                  {t(
                    'अभी दर्शनसंवाद में कोई पेंडिंग पोस्ट या मोमेंट नहीं है। सभी लाइव/पुरानी पोस्ट देखने के लिए "सभी संवाद पोस्ट" टैब पर क्लिक करें।',
                    'No pending DarshanSamvad posts right now. Switch to "All Samvad Posts" to manage all live posts and moments.'
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingMoments.map((m) => renderMomentAdminCard(m))}
                  {pendingMessages.map((m) => renderMessageAdminCard(m))}
                </div>
              )}
            </>
          )}

          {/* TAB 2: USER REPORTS */}
          {vaultTab === 'reports' && (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
                  {t('अभी कोई यूज़र रिपोर्ट नहीं आई है।', 'No user reports submitted yet.')}
                </div>
              ) : (
                reports.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-2xl p-3.5 border space-y-2 ${
                      r.status === 'open'
                        ? 'bg-red-50/80 border-red-300'
                        : 'bg-white border-[#FECDD3] opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-red-800 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {r.reason} · {r.targetType.toUpperCase()}
                      </span>
                      <span className="font-mono-num text-[#881337]">
                        {r.createdAt} · {r.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-xs text-[#4C0519]">
                      <strong>{t('पोस्ट करने वाला:', 'Posted by:')}</strong> {r.targetAuthorName} (
                      {r.targetAuthorEmail || r.targetAuthorUid})
                    </div>
                    <p className="text-xs bg-white rounded-xl border border-red-200 p-2.5 text-[#4C0519]">
                      “{r.targetSnippet}”
                    </p>
                    {r.details && (
                      <div className="text-[11px] text-[#881337]">
                        <strong>{t('रिपोर्टर नोट:', 'Reporter Note:')}</strong> {r.details} (by{' '}
                        {r.reporterEmail})
                      </div>
                    )}
                    {r.status === 'open' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleReportAction(r.id, 'resolved', true)}
                          className="px-3 py-1.5 rounded-xl bg-red-700 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {t('पोस्ट डिलीट करें', 'Delete Post')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void banUser({
                              uid: r.targetAuthorUid,
                              email: r.targetAuthorEmail,
                              name: r.targetAuthorName,
                              handle: r.targetAuthorHandle,
                              reason: `Reported: ${r.reason}`,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>{t('यूज़र बैन + सब डिलीट', 'Ban User & Wipe All')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReportAction(r.id, 'dismissed', false)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#FDA4AF] text-[#4C0519] text-xs font-extrabold cursor-pointer"
                        >
                          {t('खारिज करें', 'Dismiss')}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: BANNED USERS */}
          {vaultTab === 'banned' && (
            <div className="space-y-2.5">
              {bannedUsers.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
                  {t('अभी कोई यूज़र बैन नहीं है।', 'No banned users right now.')}
                </div>
              ) : (
                bannedUsers.map((b) => (
                  <div
                    key={b.uid}
                    className="rounded-2xl bg-white border border-red-200 p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="text-xs space-y-0.5">
                      <div className="font-extrabold text-[#4C0519]">
                        {b.name} ({b.handle}) ·{' '}
                        <span className="font-mono-num text-red-700">{b.email || b.uid}</span>
                      </div>
                      <div className="text-[#881337]">
                        {t('कारण:', 'Reason:')} {b.reason} · {b.bannedAt}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void unbanUser(b.uid, b.email)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      {t('अनबैन करें', 'Unban')}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: SAFETY AUDIT LOG */}
          {vaultTab === 'audit' && (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {auditLog.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
                  {t('अभी तक कोई सेफ्टी अलर्ट रिकॉर्ड नहीं है।', 'No safety audit events recorded yet.')}
                </div>
              ) : (
                auditLog.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl bg-white border border-[#FECDD3] p-3 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-[#BE123C] flex items-center gap-1">
                        <ScrollText className="w-3.5 h-3.5" />
                        {a.action}
                      </span>
                      <span className="font-mono-num text-[#881337]">{a.createdAt}</span>
                    </div>
                    <div className="text-[#4C0519] font-semibold">
                      {a.actorEmail} ({a.actorHandle}) — {a.reason}
                    </div>
                    {a.snippet && <div className="text-[#881337] truncate">{a.snippet}</div>}
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
