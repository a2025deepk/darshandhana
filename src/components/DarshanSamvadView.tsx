import {
  ArrowLeft,
  Ban,
  BarChart3,
  CheckCircle2,
  Copy,
  Globe,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MessageCircleHeart,
  Mic,
  Pin,
  Plus,
  Reply,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Users,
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
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  ORIGINAL_UPLOAD_WARNING,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';

export interface SamvadCircle {
  id: string;
  name: string;
  topic: string;
  description: string;
  hostName: string;
  hostHandle: string;
  isPrivate: boolean;
  joinCode?: string;
  memberCount: number;
  accentColor: string;
  createdAtMs: number;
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
  text: string;
  mediaType: 'text' | 'photo' | 'audio' | 'poll';
  mediaUrl?: string;
  originalFileName?: string;
  pollQuestion?: string;
  pollOptions?: SamvadPollOption[];
  replyToId?: string;
  replyToPreview?: string;
  expiresInHours?: 0 | 1 | 24;
  expiresAtMs?: number;
  pinned?: boolean;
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
  caption: string;
  mediaType: 'text_card' | 'photo';
  mediaUrl?: string;
  bgGradient: string;
  originalFileName?: string;
  views: number;
  likes?: number;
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
}

const OWNER_ADMIN_EMAIL = 'dgope645@gmail.com';
const SAMVAD_SYNC_EVENT = 'darshandhana:samvad-state-changed';
const SAMVAD_CACHE_KEY = 'darshandhana_samvad_state_cache_v2';
const JOINED_CODES_KEY = 'darshandhana_samvad_joined_codes_v1';
const VOTED_POLLS_KEY = 'darshandhana_samvad_voted_polls_v1';
const HANDLE_KEY = 'darshandhana_samvad_handle_v1';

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
        views: 184,
        likes: 24,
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
        views: 142,
        likes: 19,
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
        views: 118,
        likes: 15,
        status: 'approved',
        createdAt: 'Today',
        createdAtMs: now - 1800000,
        expiresAtMs: now + 86400000 * 365,
      },
    ],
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
    };
  } catch {
    return createFallbackSamvadState();
  }
}

function saveCachedSamvadState(state: SamvadState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAMVAD_CACHE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors (e.g. large base64 photo)
  }
}

function mergeSamvadStates(serverState: SamvadState, localState: SamvadState): SamvadState {
  const now = Date.now();
  const circleMap = new Map<string, SamvadCircle>();
  for (const c of serverState.circles) circleMap.set(c.id, c);
  for (const c of localState.circles) {
    if (!circleMap.has(c.id)) circleMap.set(c.id, c);
  }

  const msgMap = new Map<string, SamvadMessage>();
  for (const m of serverState.messages) msgMap.set(m.id, m);
  for (const m of localState.messages) {
    if (!msgMap.has(m.id) && m.id.startsWith('sm-local-')) {
      msgMap.set(m.id, m);
    }
  }

  const momentMap = new Map<string, SamvadMoment>();
  for (const m of serverState.moments) momentMap.set(m.id, m);
  for (const m of localState.moments) {
    if (!momentMap.has(m.id) && m.id.startsWith('mom-local-')) {
      momentMap.set(m.id, m);
    }
  }

  return {
    circles: Array.from(circleMap.values()),
    messages: Array.from(msgMap.values())
      .filter((m) => !m.expiresAtMs || m.expiresAtMs > now)
      .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0)),
    moments: Array.from(momentMap.values())
      .filter((m) => !m.expiresAtMs || m.expiresAtMs > now)
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)),
  };
}

function emitSamvadSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SAMVAD_SYNC_EVENT));
  }
}

async function fetchSamvadState(): Promise<SamvadState> {
  const res = await fetch('/api/samvad/state', { cache: 'no-store' });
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
          resolve(canvas.toDataURL('image/jpeg', 0.78));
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

async function uploadVoiceBlobToServer(msgId: string, blob: Blob): Promise<string> {
  const res = await fetch(`/api/published-videos/${encodeURIComponent(msgId)}/media`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    body: blob,
  });
  if (!res.ok) throw new Error('Voice upload failed');
  const data = (await res.json()) as { videoUrl?: string };
  if (!data.videoUrl) throw new Error('Missing audio url');
  return data.videoUrl;
}

function speakMessage(text: string, lang: 'hi' | 'en'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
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
  } | null;
  isOwnerAuthenticated: boolean;
  onToast: (msg: string) => void;
}

export function DarshanSamvadView({
  authUser,
  isOwnerAuthenticated,
  onToast,
}: DarshanSamvadViewProps) {
  const { lang, setLang, t } = useAppLanguage();

  // Admin is automatically recognized if Owner Panel is unlocked OR signed in with Owner email
  const isAdminUser = Boolean(
    isOwnerAuthenticated ||
      authUser?.email?.trim().toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
  );

  const [state, setState] = useState<SamvadState>(() => loadCachedSamvadState());
  const [loading, setLoading] = useState(true);
  const [subView, setSubView] = useState<'chat' | 'moments'>('chat');
  const [activeCircleId, setActiveCircleId] = useState<string>('circle-jharkhand-jobs');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const myHandle = useMemo(
    () => getOrCreatePrivateHandle(authUser?.displayName),
    [authUser?.displayName]
  );
  const myUid = authUser?.uid || 'guest_samvad';
  const myEmail = authUser?.email || '';
  const myName = authUser?.displayName || (isAdminUser ? 'Admin' : t('दर्शन मित्र', 'Darshan Mitra'));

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
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSec, setVoiceSec] = useState(0);
  const [expiresInHours, setExpiresInHours] = useState<0 | 1 | 24>(0);
  const [replyingTo, setReplyingTo] = useState<SamvadMessage | null>(null);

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

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const momentPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);

  // Helpers to localize seeded Circle, Message, Poll & Moment cards cleanly
  const getCircleName = useCallback(
    (c: SamvadCircle) => SAMVAD_CIRCLE_I18N[c.id]?.name[lang] ?? c.name,
    [lang]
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

  const reloadState = useCallback(async () => {
    try {
      const serverData = await fetchSamvadState();
      setState((prev) => {
        const merged = mergeSamvadStates(serverData, prev);
        saveCachedSamvadState(merged);
        return merged;
      });
      setActiveCircleId((prev) =>
        serverData.circles.some((c) => c.id === prev) ? prev : serverData.circles[0]?.id || prev
      );
    } catch {
      // Keep cached/default state so Circles & 24-Hr Moments never drop to (0)
      setState((prev) => {
        if (prev.circles.length > 0 && prev.moments.length > 0) return prev;
        return loadCachedSamvadState();
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadState();
    const onSync = () => void reloadState();
    window.addEventListener(SAMVAD_SYNC_EVENT, onSync);
    return () => window.removeEventListener(SAMVAD_SYNC_EVENT, onSync);
  }, [reloadState]);

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      if (draftAudioPreview.startsWith('blob:')) URL.revokeObjectURL(draftAudioPreview);
    };
  }, [draftAudioPreview]);

  const visibleCircles = useMemo(() => {
    return state.circles.filter((c) => {
      if (!c.isPrivate) return true;
      if (isAdminUser) return true;
      if (c.hostHandle === myHandle) return true;
      if (c.joinCode && joinedCodes.includes(c.joinCode)) return true;
      return false;
    });
  }, [state.circles, isAdminUser, myHandle, joinedCodes]);

  const activeCircle = useMemo(
    () => visibleCircles.find((c) => c.id === activeCircleId) ?? visibleCircles[0] ?? null,
    [visibleCircles, activeCircleId]
  );

  const activeCircleMessages = useMemo(() => {
    if (!activeCircle) return [];
    return state.messages.filter((m) => {
      if (m.circleId !== activeCircle.id) return false;
      if (m.status === 'approved') return true;
      if (isAdminUser) return true;
      return m.authorUid === myUid || m.authorHandle === myHandle;
    });
  }, [state.messages, activeCircle, isAdminUser, myUid, myHandle]);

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
        (m) => m.status !== 'approved' && (m.authorUid === myUid || m.authorHandle === myHandle)
      ),
    [state.moments, myUid, myHandle]
  );

  const handleJoinSecretRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCodeInput.trim();
    if (!/^\d{6}$/.test(code)) {
      onToast(t('सही 6-अंकों का सीक्रेट रूम कोड डालें।', 'Enter a valid 6-digit Secret Room code.'));
      return;
    }
    const found = state.circles.find((c) => c.isPrivate && c.joinCode === code);
    if (!found) {
      onToast(
        t('इस 6-अंकों के कोड का कोई सीक्रेट रूम नहीं मिला।', 'No Secret Room found for this 6-digit code.')
      );
      return;
    }
    const nextCodes = Array.from(new Set([...joinedCodes, code]));
    setJoinedCodes(nextCodes);
    try {
      window.localStorage.setItem(JOINED_CODES_KEY, JSON.stringify(nextCodes));
    } catch {
      // ignore
    }
    setActiveCircleId(found.id);
    setMobileChatOpen(true);
    setJoinCodeInput('');
    onToast(
      t(
        `सीक्रेट रूम "${found.name}" में सुरक्षित एंट्री मिल गई!`,
        `Joined Secret Room "${found.name}" safely!`
      )
    );
  };

  const handleCreateCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    setCircleError(null);
    const audit = auditUploadForCopyright({
      textParts: [newCircleName, newCircleTopic, newCircleDesc],
    });
    if (!audit.allowed) {
      setCircleError(`${COPYRIGHT_REJECT_BANNER} — ${audit.reason}`);
      return;
    }
    try {
      const res = await fetch('/api/samvad/circles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCircleName,
          topic: newCircleTopic,
          description: newCircleDesc,
          isPrivate: newCirclePrivate,
          hostName: myName,
          hostHandle: myHandle,
          accentColor: newCirclePrivate ? '#7C3AED' : '#E11D48',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; circle?: SamvadCircle; error?: string };
      if (!res.ok || !data.ok || !data.circle) {
        setCircleError(data.error || t('सर्किल बन नहीं पाया।', 'Could not create circle.'));
        return;
      }
      if (data.circle.joinCode) {
        const nextCodes = Array.from(new Set([...joinedCodes, data.circle.joinCode]));
        setJoinedCodes(nextCodes);
        try {
          window.localStorage.setItem(JOINED_CODES_KEY, JSON.stringify(nextCodes));
        } catch {
          // ignore
        }
      }
      setState((prev) => {
        const next = { ...prev, circles: [data.circle!, ...prev.circles] };
        saveCachedSamvadState(next);
        return next;
      });
      setActiveCircleId(data.circle.id);
      setMobileChatOpen(true);
      setCreateCircleOpen(false);
      setNewCircleName('');
      setNewCircleDesc('');
      setNewCirclePrivate(false);
      emitSamvadSync();
      onToast(
        data.circle.isPrivate
          ? t(
              `प्राइवेट सीक्रेट रूम बन गया! कोड: ${data.circle.joinCode}`,
              `Private Secret Room created! Code: ${data.circle.joinCode}`
            )
          : t(`नया सर्किल "${data.circle.name}" बन गया!`, `New Circle "${data.circle.name}" created!`)
      );
    } catch {
      setCircleError(t('नेटवर्क त्रुटि: सर्किल बन नहीं पाया।', 'Network error: could not create circle.'));
    }
  };

  const toggleVoiceRecording = async () => {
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
      setDraftPhotoUrl(compressed);
      setDraftPhotoName(file.name);
      setComposerMode('text');
    } catch {
      onToast(t('फोटो लोड नहीं हो पाई।', 'Could not read photo file.'));
    }
    e.target.value = '';
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCircle) return;
    setCopyrightReject(null);
    setMsgNotice(null);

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
    } else if (!cleanText && !draftPhotoUrl && !draftAudioBlob) {
      setMsgNotice(
        t(
          'अपना ओरिजिनल मैसेज लिखें, वॉइस नोट रिकॉर्ड करें या ओरिजिनल फोटो चुनें।',
          'Type an original message, record a voice note, or attach an original photo.'
        )
      );
      return;
    }

    const safety = checkContentSafety(
      isPoll ? `${pollQuestion} ${pollOpts.map((o) => o.label).join(' ')}` : cleanText
    );
    if (!safety.safe) {
      setMsgNotice(
        safety.reason || t('असुरक्षित या भ्रामक संदेश की अनुमति नहीं है।', 'Unsafe or misleading content is not allowed.')
      );
      return;
    }

    const audit = auditUploadForCopyright({
      textParts: isPoll ? [pollQuestion, ...pollOpts.map((o) => o.label)] : [cleanText],
      fileName: draftPhotoName,
    });
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: activeCircle.name,
        fileName: draftPhotoName || undefined,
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

      if (!isPoll && draftPhotoUrl) {
        mediaType = 'photo';
        mediaUrl = draftPhotoUrl;
      } else if (!isPoll && draftAudioBlob) {
        mediaType = 'audio';
        mediaUrl = await uploadVoiceBlobToServer(msgId, draftAudioBlob);
      }

      const res = await fetch('/api/samvad/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: msgId,
          circleId: activeCircle.id,
          authorName: myName,
          authorHandle: myHandle,
          authorUid: myUid,
          authorEmail: myEmail,
          text: isPoll ? pollQuestion.trim() : cleanText,
          mediaType,
          mediaUrl,
          originalFileName: draftPhotoName,
          pollQuestion: isPoll ? pollQuestion.trim() : undefined,
          pollOptions: isPoll ? pollOpts : undefined,
          replyToId: replyingTo?.id,
          replyToPreview: replyingTo
            ? `${replyingTo.authorName}: ${getMsgText(replyingTo).slice(0, 65)}`
            : undefined,
          expiresInHours,
          isAdmin: isAdminUser,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: SamvadMessage;
        error?: string;
        reason?: string;
      };
      if (!res.ok || !data.ok || !data.message) {
        if (data.error === COPYRIGHT_REJECT_BANNER) {
          setCopyrightReject({
            banner: COPYRIGHT_REJECT_BANNER,
            reason: data.reason || ORIGINAL_UPLOAD_WARNING,
          });
          onToast(COPYRIGHT_REJECT_BANNER);
        } else {
          setMsgNotice(data.error || t('मैसेज भेजा नहीं जा सका।', 'Could not send message.'));
        }
        return;
      }

      setState((prev) => {
        const next = { ...prev, messages: [...prev.messages, data.message!] };
        saveCachedSamvadState(next);
        return next;
      });
      setDraftText('');
      setDraftPhotoUrl('');
      setDraftPhotoName('');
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

      if (data.message.status === 'pending') {
        setMsgNotice(
          t(
            'आपका ओरिजिनल मैसेज एडमिन अप्रूवल के लिए भेज दिया गया है — अप्रूव होते ही सर्किल में सबको दिखेगा।',
            'Your original message has been sent for Admin approval — once approved, it will go live in the circle.'
          )
        );
        onToast(t('एडमिन अप्रूवल के लिए भेज दिया गया!', 'Sent for Admin approval!'));
      } else {
        onToast(
          activeCircle.isPrivate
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
      await fetch(`/api/samvad/messages/${encodeURIComponent(msgId)}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction }),
      });
    } catch {
      // optimistic
    }
  };

  const handleModerateMsg = async (id: string, status: 'approved' | 'rejected') => {
    try {
      const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}/moderate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: SamvadMessage };
      if (res.ok && data.message) {
        setState((prev) => ({
          ...prev,
          messages: prev.messages.map((m) => (m.id === id ? data.message! : m)),
        }));
        emitSamvadSync();
        onToast(
          status === 'approved'
            ? t('संवाद पोस्ट अप्रूव हो गई! पब्लिक को लाइव दिखेगी।', 'Samvad post approved! Now live for public.')
            : t('संवाद पोस्ट रिजेक्ट कर दी गई!', 'Samvad post rejected!')
        );
      }
    } catch {
      onToast(t('मॉडरेशन विफल रहा।', 'Moderation failed.'));
    }
  };

  const handleTogglePin = async (id: string) => {
    try {
      const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}/pin`, {
        method: 'PATCH',
      });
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
    try {
      await fetch(`/api/samvad/messages/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setState((prev) => {
        const next = { ...prev, messages: prev.messages.filter((m) => m.id !== id) };
        saveCachedSamvadState(next);
        return next;
      });
      emitSamvadSync();
      onToast(t('मैसेज डिलीट कर दिया गया।', 'Message deleted.'));
    } catch {
      onToast(t('डिलीट विफल रहा।', 'Delete failed.'));
    }
  };

  const handlePickMomentPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
    const cleanCaption = momentCaption.trim();
    const hasPhoto = Boolean(momentPhotoUrl);

    // Allow Text-Only (no photo), Photo-Only, OR Photo + Text!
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

    if (cleanCaption) {
      const safety = checkContentSafety(cleanCaption);
      if (!safety.safe) {
        setMomentReject({
          banner: t('पॉलिसी उल्लंघन', 'Policy Violation'),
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

    const applySavedMoment = (saved: SamvadMoment) => {
      setState((prev) => {
        const next = {
          ...prev,
          moments: [saved, ...prev.moments.filter((x) => x.id !== saved.id)],
        };
        saveCachedSamvadState(next);
        return next;
      });
      setMomentCaption('');
      setMomentPhotoUrl('');
      setMomentPhotoName('');
      setMomentModalOpen(false);
      setSubView('moments');
      emitSamvadSync();
      onToast(
        saved.status === 'pending'
          ? t(
              '24-घंटे का मोमेंट एडमिन अप्रूवल के लिए भेज दिया गया! अप्रूव होते ही सबको दिखेगा।',
              '24-Hr Moment sent for Admin approval! Once approved, it will be visible to everyone.'
            )
          : t('24-घंटे का मोमेंट तुरंत लाइव हो गया!', '24-Hr Moment is now live!')
      );
    };

    try {
      const res = await fetch('/api/samvad/moments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: myName,
          authorHandle: myHandle,
          authorUid: myUid,
          authorEmail: myEmail,
          caption: cleanCaption,
          mediaType: hasPhoto ? 'photo' : 'text_card',
          mediaUrl: hasPhoto ? momentPhotoUrl : '',
          bgGradient: selectedGradient,
          originalFileName: momentPhotoName,
          isAdmin: isAdminUser,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Non-JSON server response');
      }

      const data = (await res.json()) as {
        ok?: boolean;
        moment?: SamvadMoment;
        error?: string;
        reason?: string;
      };

      if (!res.ok || !data.ok || !data.moment) {
        if (data.error === COPYRIGHT_REJECT_BANNER) {
          setMomentReject({
            banner: COPYRIGHT_REJECT_BANNER,
            reason: data.reason || ORIGINAL_UPLOAD_WARNING,
          });
          onToast(COPYRIGHT_REJECT_BANNER);
          return;
        }
        if (res.status >= 400 && res.status < 500) {
          setMomentReject({
            banner: t('मोमेंट पोस्ट नहीं हुआ', 'Could Not Post Moment'),
            reason: data.error || t('कृपया दोबारा प्रयास करें।', 'Please try again.'),
          });
          return;
        }
        throw new Error(data.error || 'Server error');
      }

      applySavedMoment(data.moment);
    } catch {
      // Seamless local fallback if server is transiently restarting/unreachable so Moment NEVER fails to post
      const now = Date.now();
      const localMoment: SamvadMoment = {
        id: `mom-local-${now}-${Math.random().toString(36).slice(2, 5)}`,
        authorName: myName,
        authorHandle: myHandle,
        authorUid: myUid,
        caption: cleanCaption,
        mediaType: hasPhoto ? 'photo' : 'text_card',
        mediaUrl: hasPhoto ? momentPhotoUrl : undefined,
        bgGradient: selectedGradient,
        originalFileName: momentPhotoName || undefined,
        views: 1,
        likes: 0,
        status: isAdminUser ? 'approved' : 'pending',
        createdAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: now,
        expiresAtMs: now + 86400000,
      };
      applySavedMoment(localMoment);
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
    if (m.id.startsWith('mom-local-')) return;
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

    if (m.id.startsWith('mom-local-')) return;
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
    setState((prev) => {
      const next = { ...prev, moments: prev.moments.filter((x) => x.id !== id) };
      saveCachedSamvadState(next);
      return next;
    });
    if (viewingMoment?.id === id) setViewingMoment(null);
    if (!id.startsWith('mom-local-')) {
      try {
        await fetch(`/api/samvad/moments/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    emitSamvadSync();
    onToast(t('मोमेंट डिलीट कर दिया गया।', 'Moment deleted.'));
  };

  return (
    <div className="space-y-5">
      {/* Top DarshanSamvad Workspace Header with Prominent Hindi / English Toggle */}
      <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-xs font-bold text-[#BE123C] flex items-center gap-1.5">
              <MessageCircleHeart className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  'दर्शनसंवाद · 100% ओरिजिनल और बिना फोन नंबर सुरक्षित',
                  'DarshanSamvad · 100% Original & Phone-Number-Free'
                )}
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#4C0519] text-balance">
              {t(
                'सुरक्षित कम्युनिटी चैट, सीक्रेट रूम्स और 24-घंटे मोमेंट्स',
                'Safe Community Chat, Secret Rooms & 24-Hr Moments'
              )}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B122B]">
              {t('आपकी प्राइवेट ID:', 'Your Private ID:')}{' '}
              <strong className="font-mono-num text-[#4C0519]">{myHandle}</strong>{' '}
              <span aria-hidden="true">·</span>{' '}
              {t('फोन नंबर कभी पब्लिक नहीं होगा', 'Phone Number Never Exposed')}{' '}
              <span aria-hidden="true">·</span>{' '}
              {t('ऑटो कॉपीराइट शील्ड चालू', 'Auto Copyright Shield Active')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Explicit Hindi / English Language Button right inside Samvad Header */}
            <div
              role="group"
              aria-label="Language switch Hindi or English"
              className="inline-flex items-center p-1 rounded-xl bg-white border border-[#FDA4AF] shadow-xs"
            >
              <Globe className="w-4 h-4 text-[#BE123C] mx-1.5 shrink-0" />
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'hi'
                    ? 'bg-[#E11D48] text-white shadow-sm'
                    : 'text-[#881337] hover:bg-[#FFE4E8]'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#E11D48] text-white shadow-sm'
                    : 'text-[#881337] hover:bg-[#FFE4E8]'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMomentReject(null);
                setMomentModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t('24-घंटे मोमेंट डालें', 'Post 24-Hr Moment')}</span>
            </button>
          </div>
        </div>

        {/* Clean Segmented Workspace Navigation (Circles & 24-Hr Moments — No Coin/Rs tabs) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#FECDD3]">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FFE4E8] border border-[#FECDD3]">
            {(
              [
                {
                  id: 'chat',
                  label: t('सर्किल्स और सीक्रेट रूम्स', 'Circles & Secret Rooms'),
                  icon: Users,
                },
                {
                  id: 'moments',
                  label: t(
                    `24-घंटे मोमेंट्स (${approvedMoments.length})`,
                    `24-Hr Moments (${approvedMoments.length})`
                  ),
                  icon: Sparkles,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubView(tab.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#4C0519] text-white shadow-sm'
                      : 'text-[#881337] hover:text-[#4C0519]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-[#881337]">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              {isAdminUser
                ? t('एडमिन मोड: आपके मोमेंट और पोस्ट तुरंत लाइव होंगे', 'Admin Mode: Your Moments & Posts publish instantly')
                : t('100% कॉपीराइट-सुरक्षित ओरिजिनल कम्युनिटी', '100% Copyright-Safe Original Community')}
            </span>
          </div>
        </div>
      </section>

      {/* 24-Hr Original Moments Strip */}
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
            onClick={() => {
              setMomentReject(null);
              setMomentModalOpen(true);
            }}
            className="w-36 sm:w-40 shrink-0 rounded-2xl bg-[#FFF5F7] border-2 border-dashed border-[#FDA4AF] hover:border-[#E11D48] p-3.5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors"
          >
            <span className="w-11 h-11 rounded-2xl bg-[#E11D48] text-white flex items-center justify-center shadow-sm">
              <Plus className="w-5 h-5" />
            </span>
            <span className="font-display text-xs font-extrabold text-[#4C0519]">
              {t('अपना मोमेंट डालें', 'Add Your Moment')}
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

      {/* VIEW 1: CIRCLES & PRIVATE SECRET ROOMS CHAT WORKSPACE */}
      {subView === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN: Circles Directory & Secret Room Join */}
          <aside
            className={`lg:col-span-4 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 space-y-4 ${
              mobileChatOpen ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#4C0519]">
                {t(`सर्किल्स और रूम्स (${visibleCircles.length})`, `Circles & Rooms (${visibleCircles.length})`)}
              </h2>
              <button
                type="button"
                onClick={() => setCreateCircleOpen((v) => !v)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('नया सर्किल', 'New Circle')}</span>
              </button>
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
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-mono-num text-[#4C0519]"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-3.5 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                {t('जुड़ें', 'Join')}
              </button>
            </form>

            {/* Create Circle / Private Secret Room Form */}
            {createCircleOpen && (
              <form
                onSubmit={handleCreateCircle}
                className="rounded-2xl bg-white border border-[#FDA4AF] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-extrabold text-[#4C0519]">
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

                <input
                  type="text"
                  required
                  value={newCircleName}
                  onChange={(e) => setNewCircleName(e.target.value)}
                  placeholder={t('सर्किल / रूम का नाम (जैसे राँची परिवार)', 'Circle / Room name (e.g. Ranchi Family)')}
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

                {circleError && <p className="text-xs font-bold text-red-700">{circleError}</p>}

                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
                >
                  {newCirclePrivate
                    ? t('प्राइवेट सीक्रेट रूम बनाएं', 'Create Private Secret Room')
                    : t('पब्लिक सर्किल बनाएं', 'Create Public Circle')}
                </button>
              </form>
            )}

            {/* Circle List Cards (Localized in Hindi & English) */}
            <div className="divide-y divide-[#FFE4E8] rounded-2xl bg-white border border-[#FECDD3] overflow-hidden">
              {loading && visibleCircles.length === 0 ? (
                <div className="p-4 text-xs text-[#881337]">
                  {t('सर्किल्स लोड हो रहे हैं...', 'Loading circles...')}
                </div>
              ) : (
                visibleCircles.map((circle) => {
                  const selected = activeCircle?.id === circle.id;
                  const count = state.messages.filter(
                    (m) => m.circleId === circle.id && m.status === 'approved'
                  ).length;
                  const cName = getCircleName(circle);
                  const cTopic = getCircleTopic(circle);
                  return (
                    <button
                      key={circle.id}
                      type="button"
                      onClick={() => {
                        setActiveCircleId(circle.id);
                        setMobileChatOpen(true);
                      }}
                      className={`w-full p-3.5 text-left transition-colors cursor-pointer flex items-start gap-3 ${
                        selected ? 'bg-[#FFE4E8]/85' : 'hover:bg-[#FFF5F7]'
                      }`}
                    >
                      <span
                        className="w-10 h-10 rounded-xl text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: circle.accentColor }}
                      >
                        {circle.isPrivate ? (
                          <Lock className="w-4 h-4" />
                        ) : (
                          circle.name.slice(0, 2).toUpperCase()
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                          {cName}
                        </div>
                        <div className="text-[11px] text-[#881337] mt-0.5 truncate">
                          {circle.isPrivate
                            ? `${t('प्राइवेट कोड:', 'Private Code:')} ${circle.joinCode}`
                            : `${cTopic} · ${circle.memberCount.toLocaleString('en-IN')} ${t('सदस्य', 'members')}`}
                        </div>
                        <div className="text-[11px] text-[#6B122B] font-mono-num mt-0.5">
                          {count} {t('लाइव पोस्ट', 'live posts')}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* RIGHT COLUMN: Active Circle Chat Stream + Advanced Composer */}
          <section
            className={`lg:col-span-8 rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] overflow-hidden flex flex-col ${
              mobileChatOpen ? 'block' : 'hidden lg:flex'
            }`}
          >
            {activeCircle ? (
              <>
                <div className="p-4 bg-white border-b border-[#FECDD3] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
                      aria-label={t('सर्किल्स पर वापस जाएं', 'Back to circles')}
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div
                      className="w-10 h-10 rounded-xl text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: activeCircle.accentColor }}
                    >
                      {activeCircle.isPrivate ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        activeCircle.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-extrabold text-[#4C0519] truncate">
                        {getCircleName(activeCircle)}
                      </h2>
                      <p className="text-xs text-[#881337] truncate">
                        {activeCircle.isPrivate
                          ? `${t('प्राइवेट सीक्रेट रूम · कोड', 'Private Secret Room · Code')} ${activeCircle.joinCode}`
                          : `${getCircleTopic(activeCircle)} · ${activeCircle.memberCount.toLocaleString('en-IN')} ${t('सदस्य · एडमिन मॉडरेटेड', 'members · Admin Moderated')}`}
                      </p>
                      <p className="text-[11px] text-[#6B122B] line-clamp-1 mt-0.5">
                        {getCircleDesc(activeCircle)}
                      </p>
                    </div>
                  </div>

                  {activeCircle.isPrivate && activeCircle.joinCode && (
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
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="font-mono-num">
                        {t('कोड:', 'Code:')} {activeCircle.joinCode}
                      </span>
                    </button>
                  )}
                </div>

                {pinnedMessages.length > 0 && (
                  <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-xs text-amber-950">
                    <Pin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span className="truncate font-semibold">
                      {t('पिन किया गया:', 'Pinned:')} {getMsgText(pinnedMessages[0])}
                    </span>
                  </div>
                )}

                {/* Chat Message Cards */}
                <div className="p-4 space-y-3.5 max-h-[540px] overflow-y-auto">
                  {activeCircleMessages.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-[#FECDD3] p-5 text-center text-xs sm:text-sm text-[#881337]">
                      {t(
                        'इस सर्किल में पहला ओरिजिनल मैसेज, वॉइस नोट, फोटो या पोल शेयर करें!',
                        'Share the first original message, voice note, photo, or poll in this circle!'
                      )}
                    </div>
                  ) : (
                    activeCircleMessages.map((msg) => {
                      const isMine = msg.authorUid === myUid || msg.authorHandle === myHandle;
                      const totalPollVotes = (msg.pollOptions || []).reduce(
                        (acc, o) => acc + o.votes,
                        0
                      );
                      const myVote = votedPolls[msg.id];
                      const localizedMsgText = getMsgText(msg);

                      return (
                        <article
                          key={msg.id}
                          className={`rounded-2xl p-3.5 sm:p-4 border space-y-2.5 ${
                            msg.status === 'pending'
                              ? 'bg-amber-50/90 border-amber-300'
                              : msg.status === 'rejected'
                                ? 'bg-red-50 border-red-200'
                                : isMine
                                  ? 'bg-[#FFE4E8]/70 border-[#FDA4AF]'
                                  : 'bg-white border-[#FECDD3]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="font-display font-extrabold text-[#4C0519]">
                                {msg.authorName}
                              </span>
                              <span className="text-[#881337] font-mono-num">
                                {msg.authorHandle}
                              </span>
                              <span aria-hidden="true" className="text-[#FDA4AF]">
                                ·
                              </span>
                              <span className="text-[#881337] font-mono-num">{msg.createdAt}</span>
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

                          {msg.replyToPreview && (
                            <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] px-3 py-1.5 text-[11px] text-[#6B122B] truncate">
                              {t('जवाब:', 'Replying to')} {msg.replyToPreview}
                            </div>
                          )}

                          {msg.mediaType !== 'poll' && localizedMsgText && (
                            <p className="text-sm text-[#4C0519] leading-relaxed whitespace-pre-wrap">
                              {localizedMsgText}
                            </p>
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
                            <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-2.5">
                              <div className="text-[11px] font-bold text-[#881337] mb-1">
                                {t('ओरिजिनल वॉइस नोट', 'Original Voice Note')}
                              </div>
                              <audio src={msg.mediaUrl} controls className="w-full h-9" />
                            </div>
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
                                          ? 'border-[#E11D48] bg-[#FFF5F7]'
                                          : 'border-[#FECDD3] bg-white hover:bg-[#FFF5F7]'
                                      }`}
                                    >
                                      <div
                                        className="absolute inset-y-0 left-0 bg-[#FFE4E8] transition-all"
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

                          {/* Action Bar (Clean Reactions, Listen, Reply & Admin Controls — No Coins/Rs) */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#FFE4E8]">
                            <div className="flex flex-wrap items-center gap-1.5">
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
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FECDD3] text-xs font-bold text-[#4C0519] flex items-center gap-1 cursor-pointer"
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
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#FFE4E8] border border-[#FECDD3] text-xs font-bold text-[#881337] flex items-center gap-1 cursor-pointer"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>{t('सुनें', 'Listen')}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setReplyingTo(msg)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#FFE4E8] border border-[#FECDD3] text-xs font-bold text-[#881337] flex items-center gap-1 cursor-pointer"
                              >
                                <Reply className="w-3.5 h-3.5" />
                                <span>{t('जवाब', 'Reply')}</span>
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {isAdminUser && msg.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleModerateMsg(msg.id, 'approved')}
                                    className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{t('अप्रूव', 'Approve')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleModerateMsg(msg.id, 'rejected')}
                                    className="min-h-[34px] px-3 py-1 rounded-lg bg-red-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>{t('रिजेक्ट', 'Reject')}</span>
                                  </button>
                                </>
                              )}

                              {isAdminUser && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePin(msg.id)}
                                    className="min-h-[34px] px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
                                    title={t('पिन करें', 'Pin message')}
                                  >
                                    <Pin className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteMsg(msg.id)}
                                    className="min-h-[34px] px-2 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                                    title={t('डिलीट करें', 'Delete message')}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>

                {/* Advanced Copyright-Protected Composer */}
                <form
                  onSubmit={handleSendMessage}
                  className="p-4 bg-white border-t border-[#FECDD3] space-y-3"
                >
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] font-bold text-amber-950 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      {t(
                        ORIGINAL_UPLOAD_WARNING,
                        'Upload only your own Original content — copied content will be automatically rejected'
                      )}
                    </span>
                  </div>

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

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleVoiceRecording()}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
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
                          <span>{t('वॉइस नोट', 'Voice Note')}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] hover:bg-[#FFE4E8] text-xs font-extrabold text-[#4C0519] flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#E11D48]" />
                      <span>{t('ओरिजिनल फोटो', 'Original Photo')}</span>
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
                      onClick={() => setComposerMode((m) => (m === 'poll' ? 'text' : 'poll'))}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                        composerMode === 'poll'
                          ? 'bg-[#4C0519] text-white'
                          : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#4C0519] hover:bg-[#FFE4E8]'
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>{t('पोल बनाएं', 'Poll')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpiresInHours((h) => (h === 0 ? 24 : h === 24 ? 1 : 0))
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ml-auto ${
                        expiresInHours > 0
                          ? 'bg-amber-100 border border-amber-300 text-amber-950'
                          : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#881337]'
                      }`}
                    >
                      <Timer className="w-3.5 h-3.5" />
                      <span>
                        {expiresInHours === 0
                          ? t('टाइमर: बंद', 'Timer: Off')
                          : t(`ऑटो-डिलीट: ${expiresInHours}घं`, `Disappear: ${expiresInHours}h`)}
                      </span>
                    </button>
                  </div>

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
                          'अपना ओरिजिनल मैसेज लिखें (बिना फोन नंबर शेयर किए)...',
                          'Write your original message (without sharing your phone number)...'
                        )}
                        className="flex-1 h-11 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      />
                      <button
                        type="submit"
                        disabled={sendingMsg}
                        className="h-11 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{sendingMsg ? t('भेज रहे हैं...', 'Sending...') : t('भेजें', 'Send')}</span>
                      </button>
                    </div>
                  )}

                  {composerMode === 'poll' && (
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={sendingMsg}
                        className="h-11 px-5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{t('पोल पोस्ट करें', 'Post Poll')}</span>
                      </button>
                    </div>
                  )}
                </form>
              </>
            ) : null}
          </section>
        </div>
      )}

      {/* VIEW 2: 24-HR MOMENTS GALLERY */}
      {subView === 'moments' && (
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
              onClick={() => {
                setMomentReject(null);
                setMomentModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('ओरिजिनल मोमेंट बनाएं', 'Create Original Moment')}</span>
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
                    <button
                      type="button"
                      onClick={() => void handleLikeMoment(m)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#BE123C] text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      <span className="font-mono-num">{m.likes ?? 0}</span>
                    </button>
                    {isAdminUser && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteMoment(m.id)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                        title={t('मोमेंट डिलीट करें', 'Delete moment')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
                'Upload only your own Original content — copied content will be automatically rejected'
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

            <p className="text-[11px] text-[#881337] font-semibold">
              {t(
                'फोटो वैकल्पिक है — आप बिना फोटो के सिर्फ टेक्स्ट वाला मोमेंट भी पोस्ट कर सकते हैं।',
                'Photo is optional — you can also post a Text-only Moment without attaching any photo.'
              )}
            </p>

            <textarea
              rows={3}
              value={momentCaption}
              onChange={(e) => {
                setMomentCaption(e.target.value);
                if (momentReject) setMomentReject(null);
              }}
              placeholder={t(
                'अपना ओरिजिनल सुविचार, अपडेट या फोटो कैप्शन लिखें...',
                'Write your original quote, update, or photo caption...'
              )}
              className="w-full p-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519]"
            />

            {momentReject && (
              <div className="rounded-xl bg-red-700 text-white p-3 space-y-0.5">
                <div className="font-display text-xs font-extrabold">{momentReject.banner}</div>
                <p className="text-[11px] text-red-100">{momentReject.reason}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={momentSaving}
              className="w-full h-12 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-white font-display text-sm font-extrabold cursor-pointer"
            >
              {momentSaving
                ? t('पोस्ट हो रहा है...', 'Posting Moment...')
                : isAdminUser
                  ? t('24-घंटे मोमेंट तुरंत पब्लिश करें', 'Publish 24-Hr Moment Now')
                  : t('एडमिन अप्रूवल के लिए भेजें', 'Send Moment for Admin Approval')}
            </button>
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
                  {isAdminUser && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteMoment(viewingMoment.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-red-600/90 hover:bg-red-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Admin Moderation Queue for DarshanSamvad (Mounted in OwnerPanel)
 */
export function AdminSamvadModerationCard({ onToast }: { onToast?: (msg: string) => void }) {
  const { t } = useAppLanguage();
  const [state, setState] = useState<SamvadState>(() => loadCachedSamvadState());

  const reload = useCallback(async () => {
    try {
      const data = await fetchSamvadState();
      setState(data);
    } catch {
      // keep cached
    }
  }, []);

  useEffect(() => {
    void reload();
    const onSync = () => void reload();
    window.addEventListener(SAMVAD_SYNC_EVENT, onSync);
    return () => window.removeEventListener(SAMVAD_SYNC_EVENT, onSync);
  }, [reload]);

  const pendingMessages = state.messages.filter((m) => m.status === 'pending');
  const pendingMoments = state.moments.filter((m) => m.status === 'pending');

  const moderateMessage = async (id: string, status: 'approved' | 'rejected') => {
    const res = await fetch(`/api/samvad/messages/${encodeURIComponent(id)}/moderate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined,
      }),
    });
    if (res.ok) {
      await reload();
      emitSamvadSync();
      onToast?.(
        status === 'approved'
          ? t('संवाद मैसेज अप्रूव हो गया!', 'Samvad message approved!')
          : t('संवाद मैसेज रिजेक्ट हो गया!', 'Samvad message rejected!')
      );
    }
  };

  const moderateMoment = async (id: string, status: 'approved' | 'rejected') => {
    const res = await fetch(`/api/samvad/moments/${encodeURIComponent(id)}/moderate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        rejectionReason: status === 'rejected' ? COPYRIGHT_REJECT_BANNER : undefined,
      }),
    });
    if (res.ok) {
      await reload();
      emitSamvadSync();
      onToast?.(
        status === 'approved'
          ? t('24-घंटे का मोमेंट अप्रूव हो गया!', '24-Hr Moment approved!')
          : t('24-घंटे का मोमेंट रिजेक्ट हो गया!', '24-Hr Moment rejected!')
      );
    }
  };

  return (
    <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 sm:p-5 space-y-4">
      <div>
        <div className="text-xs font-bold text-[#BE123C] flex items-center gap-1.5">
          <MessageCircleHeart className="w-4 h-4" />
          <span>{t('दर्शनसंवाद मॉडरेशन क्यू', 'DarshanSamvad Moderation Queue')}</span>
        </div>
        <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
          {t(
            `पेंडिंग पब्लिक पोस्ट (${pendingMessages.length}) · पेंडिंग 24-घंटे मोमेंट्स (${pendingMoments.length})`,
            `Pending Public Posts (${pendingMessages.length}) · Pending 24-Hr Moments (${pendingMoments.length})`
          )}
        </h2>
      </div>

      {pendingMessages.length === 0 && pendingMoments.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
          {t(
            'अभी दर्शनसंवाद में कोई पेंडिंग पोस्ट या मोमेंट नहीं है।',
            'No pending DarshanSamvad posts or moments right now.'
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {pendingMessages.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 space-y-2"
            >
              <div className="text-xs text-[#881337]">
                <strong className="text-[#4C0519]">{m.authorName}</strong> ({m.authorHandle}) ·{' '}
                {m.createdAt} · {t('सर्किल पोस्ट', 'Circle Post')}
              </div>
              <p className="text-xs sm:text-sm text-[#4C0519]">{m.text}</p>
              {m.mediaType === 'photo' && m.mediaUrl && (
                <img
                  src={m.mediaUrl}
                  alt="Pending Samvad photo"
                  className="max-h-48 rounded-xl border border-[#FECDD3]"
                />
              )}
              {m.mediaType === 'audio' && m.mediaUrl && (
                <audio src={m.mediaUrl} controls className="w-full h-9" />
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void moderateMessage(m.id, 'approved')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t('अप्रूव करें', 'Approve')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void moderateMessage(m.id, 'rejected')}
                  className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{t('रिजेक्ट करें', 'Reject')}</span>
                </button>
              </div>
            </div>
          ))}

          {pendingMoments.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 space-y-2"
            >
              <div className="text-xs text-[#881337]">
                <strong className="text-[#4C0519]">{m.authorName}</strong> ({m.authorHandle}) ·{' '}
                {m.createdAt} · {t('24-घंटे मोमेंट', '24-Hr Moment')}
              </div>
              <p className="text-xs sm:text-sm text-[#4C0519]">{m.caption}</p>
              {m.mediaType === 'photo' && m.mediaUrl && (
                <img
                  src={m.mediaUrl}
                  alt="Pending Moment photo"
                  className="max-h-48 rounded-xl border border-[#FECDD3]"
                />
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void moderateMoment(m.id, 'approved')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t('मोमेंट अप्रूव करें', 'Approve Moment')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void moderateMoment(m.id, 'rejected')}
                  className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{t('रिजेक्ट करें', 'Reject')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
