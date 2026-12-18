import {
  Ban,
  BarChart3,
  BellRing,
  Check,
  CheckCircle2,
  Eye,
  Flame,
  Forward,
  Heart,
  Image as ImageIcon,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import vajraSetuLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import { checkContentSafety } from '../data/initialData';
import { auth } from '../firebase';
import {
  isAppNotificationEnabled,
  isSystemNotificationPrefEnabled,
  sendSystemNotification,
} from '../services/pushNotifications';
import { VajraPostComment } from '../types';
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  ORIGINAL_UPLOAD_WARNING,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';
import { auditSamvadSafety } from '../utils/safetyGuard';

export interface VajraChannel {
  id: string;
  handle: string;
  nameHi: string;
  nameEn: string;
  descHi: string;
  descEn: string;
  category: string;
  accentColor: string;
  ownerUid: string;
  ownerName: string;
  subscriberUids: string[];
  baseSubscribers: number;
  verified: boolean;
  createdAtMs: number;
}

export interface VajraChannelPostPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface VajraChannelPost {
  id: string;
  channelId: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  textHi: string;
  textEn: string;
  mediaType: 'text' | 'photo' | 'video' | 'poll';
  mediaUrl?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
  pollQuestion?: string;
  pollOptions?: VajraChannelPostPollOption[];
  views: number;
  reactions: { heart: number; like: number; fire: number; bolt: number };
  comments?: VajraPostComment[];
  status?: 'pending' | 'approved' | 'rejected';
  moderationReason?: string;
  pinned?: boolean;
  createdAtLabel: string;
  createdAtMs: number;
  isDefault?: boolean;
}

export interface ForwardBroadcastPayload {
  sourceLabel: string;
  text: string;
  mediaType: 'text' | 'photo' | 'video';
  mediaUrl?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
}

const VAJRA_CHANNELS_CACHE_KEY = 'vajrasetu_channels_cache_v1';
const VAJRA_CHANNEL_SUBS_KEY = 'vajrasetu_channel_subs_v1';

export const VAJRA_CHANNEL_CATEGORIES: Array<{
  id: string;
  labelHi: string;
  labelEn: string;
}> = [
  { id: 'Community', labelHi: 'कम्युनिटी / समाज', labelEn: 'Community' },
  { id: 'Sports', labelHi: 'खेल व क्रिकेट (Sports)', labelEn: 'Sports & Cricket' },
  { id: 'Astrology', labelHi: 'ज्योतिष, राशिफल व वास्तु (Astrology)', labelEn: 'Astrology & Kundli' },
  { id: 'News', labelHi: 'समाचार व लाइव अपडेट्स', labelEn: 'News & Updates' },
  { id: 'Jobs & Alerts', labelHi: 'नौकरी, परीक्षा व शिक्षा', labelEn: 'Jobs & Education' },
  { id: 'Business', labelHi: 'व्यापार, दुकान व फाइनेंस', labelEn: 'Business & Finance' },
  { id: 'Inspiration', labelHi: 'प्रेरणा, सुविचार व भक्ति', labelEn: 'Inspiration & Bhakti' },
  { id: 'Entertainment', labelHi: 'ओरिजिनल मनोरंजन व कॉमेडी', labelEn: 'Entertainment & Comedy' },
  { id: 'Tech & Science', labelHi: 'टेक, AI व विज्ञान', labelEn: 'Tech & Science' },
  { id: 'Health & Yoga', labelHi: 'स्वास्थ्य, योग व आयुर्वेद', labelEn: 'Health & Yoga' },
  { id: 'Food & Cooking', labelHi: 'खान-पान व रेसिपी', labelEn: 'Food & Cooking' },
  { id: 'Farming & Village', labelHi: 'खेती-किसानी व गांव', labelEn: 'Farming & Village' },
  { id: 'Travel & Culture', labelHi: 'यात्रा व भारतीय संस्कृति', labelEn: 'Travel & Culture' },
  { id: 'Festivals', labelHi: 'त्योहार व रॉयल कार्ड्स', labelEn: 'Festivals & Cards' },
];

const FALLBACK_CHANNELS: VajraChannel[] = [
  {
    id: 'ch-vajrasetu-official',
    handle: '@VajraSetuOfficial',
    nameHi: 'वज्रसेतु ऑफिशियल न्यूज़',
    nameEn: 'VajraSetu Official',
    descHi: 'बिना किसी शोर-शराबे के तेज़ ब्रॉडकास्ट, नए अपडेट्स और कम्युनिटी घोषणाएं।',
    descEn: 'Lightning-fast broadcasts, app releases, safety rules & community dispatches.',
    category: 'Official',
    accentColor: '#9F1239',
    ownerUid: 'official_host',
    ownerName: 'VajraSetu Team',
    subscriberUids: [],
    baseSubscribers: 2480,
    verified: true,
    createdAtMs: Date.now() - 86400000 * 5,
  },
  {
    id: 'ch-festivals-royal-cards',
    handle: '@RoyalCardsStudio',
    nameHi: 'त्योहार व रॉयल कार्ड्स गैलरी',
    nameEn: 'Festivals & Royal Cards',
    descHi: 'नववर्ष 2027, शादी, जन्मदिन और त्योहारों के नए कार्ड अपडेट्स व वीडियो ग्रीटिंग्स।',
    descEn: 'New Year 2027, Shaadi, Birthday & festive royal card drops and original greetings.',
    category: 'Festivals',
    accentColor: '#B45309',
    ownerUid: 'official_host',
    ownerName: 'Royal Cards Studio',
    subscriberUids: [],
    baseSubscribers: 1640,
    verified: true,
    createdAtMs: Date.now() - 86400000 * 4,
  },
  {
    id: 'ch-local-bulletin',
    handle: '@BharatRozgarPulse',
    nameHi: 'लोकल समाचार व अवसर बुलेटिन',
    nameEn: 'Jobs & Community Bulletin',
    descHi: 'आस-पास के उपयोगी अवसर, शिक्षा और सकारात्मक समाचार सीधे चैनल पर।',
    descEn: 'Verified local opportunities, exams, skill alerts & community news.',
    category: 'Jobs & Alerts',
    accentColor: '#065F46',
    ownerUid: 'official_host',
    ownerName: 'Rozgar Bulletin',
    subscriberUids: [],
    baseSubscribers: 1390,
    verified: true,
    createdAtMs: Date.now() - 86400000 * 3,
  },
  {
    id: 'ch-daily-suvichar',
    handle: '@SuvicharShakti',
    nameHi: 'प्रातःकालीन सुविचार व प्रेरणा',
    nameEn: 'Daily Suvichar & Motivation',
    descHi: 'हर सुबह के लिए 100% ओरिजिनल सकारात्मक विचार और प्रेरणादायक संदेश।',
    descEn: '100% original uplifting morning thoughts & creative inspiration.',
    category: 'Inspiration',
    accentColor: '#5B21B6',
    ownerUid: 'official_host',
    ownerName: 'VajraSetu Suvichar',
    subscriberUids: [],
    baseSubscribers: 1120,
    verified: true,
    createdAtMs: Date.now() - 86400000 * 2,
  },
  {
    id: 'ch-bvm-fantasy',
    handle: '@bvmfantasy',
    nameHi: 'BVM Fantasy · स्पोर्ट्स ब्रॉडकास्ट',
    nameEn: 'BVM Fantasy',
    descHi: 'क्रिकेट फैंटेसी अपडेट्स, पिच विश्लेषण और लाइव मैच ब्रॉडकास्ट सीधे तीनों ऐप्स पर।',
    descEn: 'Fantasy cricket updates, pitch reports & live match broadcasts across all 3 apps.',
    category: 'Sports',
    accentColor: '#0284C7',
    ownerUid: 'official_host',
    ownerName: 'BVM Fantasy Desk',
    subscriberUids: [],
    baseSubscribers: 540,
    verified: true,
    createdAtMs: Date.now() - 86400000,
  },
];

const FALLBACK_POSTS: VajraChannelPost[] = [
  {
    id: 'vj-post-1',
    channelId: 'ch-vajrasetu-official',
    authorName: 'VajraSetu Team',
    authorHandle: '@VajraSetuOfficial',
    authorUid: 'official_host',
    textHi:
      'VajraSetu में आपका स्वागत है! यहाँ आप अनलिमिटेड ब्रॉडकास्ट चैनल बना सकते हैं, किसी भी कॉन्टैक्ट को वीडियो/फोटो/वॉइस भेज सकते हैं और एक टैप में पोस्ट फॉरवर्ड कर सकते हैं।',
    textEn:
      'Welcome to VajraSetu! Create unlimited Broadcast Channels, share videos, photos & voice notes with saved contacts, organize folders, and forward posts in 1 tap — 100% copyright-free.',
    mediaType: 'text',
    views: 1842,
    reactions: { heart: 142, like: 98, fire: 84, bolt: 116 },
    pinned: true,
    createdAtLabel: 'Official · Pinned',
    createdAtMs: Date.now() - 3600000 * 4,
    isDefault: true,
  },
  {
    id: 'vj-post-2',
    channelId: 'ch-festivals-royal-cards',
    authorName: 'Royal Cards Studio',
    authorHandle: '@RoyalCardsStudio',
    authorUid: 'official_host',
    textHi:
      'हैप्पी न्यू ईयर 2027 के 20 नए कलरफुल और शाही कार्ड्स लाइव हो चुके हैं! Royal Cards (60) टैब में जाकर अपनी फोटो व नाम लिखकर सीधे चैट में शेयर करें।',
    textEn:
      '20 brand-new Royal Happy New Year 2027 cards are live! Customize with your photo & name inside Royal Cards (60) and forward straight to chats.',
    mediaType: 'text',
    views: 1290,
    reactions: { heart: 96, like: 63, fire: 48, bolt: 55 },
    createdAtLabel: 'Today',
    createdAtMs: Date.now() - 3600000 * 2,
    isDefault: true,
  },
];

async function getRequestAuthHeaders(fallbackUid?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  try {
    const token = await auth?.currentUser?.getIdToken?.();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem('darshandhana_completed_auth_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { uid?: string };
        if (parsed?.uid) headers['X-App-Account-Uid'] = parsed.uid;
      }
    } catch {
      // ignore
    }
  }
  if (!headers['X-App-Account-Uid'] && fallbackUid) {
    headers['X-App-Account-Uid'] = fallbackUid;
  }
  return headers;
}

async function recoverMemberSessionIfNeeded(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem('darshandhana_completed_auth_v1');
    if (!raw) return false;
    const parsed = JSON.parse(raw) as {
      uid?: string;
      name?: string;
      email?: string;
      phone?: string;
      role?: string;
      method?: string;
      completedAtMs?: number;
    };
    if (!parsed?.email && !parsed?.phone) return false;
    const res = await fetch('/api/accounts/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: parsed.uid,
        name: parsed.name || 'Member',
        email: parsed.email || '',
        phone: parsed.phone || '',
        role: parsed.role === 'owner' ? 'owner' : 'public',
        method: parsed.method === 'google' ? 'google' : 'signup',
        completedAtMs: parsed.completedAtMs || Date.now(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function compressBroadcastPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return reject(new Error('Empty image'));
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(raw);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84) || raw);
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

async function uploadChannelMedia(id: string, blob: Blob, fileName: string): Promise<string> {
  try {
    const authHeaders = await getRequestAuthHeaders();
    const res = await fetch(`/api/samvad/media/${encodeURIComponent(id)}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders,
        'Content-Type': blob.type || 'video/mp4',
        'X-Original-Filename': encodeURIComponent(fileName || 'vajra-media'),
      },
      body: blob,
    });
    if (res.ok) {
      const data = (await res.json()) as { mediaUrl?: string };
      if (data.mediaUrl) return data.mediaUrl;
    }
  } catch {
    // fallback below
  }
  if (blob.size <= 8 * 1024 * 1024) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  }
  return '';
}

function getDeviceSubKey(): string {
  if (typeof window === 'undefined') return 'device-local';
  const k = 'vajrasetu_device_sub_key_v1';
  let v = window.localStorage.getItem(k);
  if (!v) {
    v = `dev-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(k, v);
  }
  return v;
}

interface SamvadUpdatesChannelsPanelProps {
  isVerifiedMember: boolean;
  isAdminUser: boolean;
  isBannedUser: boolean;
  ownerApiToken?: string | null;
  myUid: string;
  myName: string;
  onSignIn: () => void;
  onToast: (msg: string) => void;
  onForwardPost?: (payload: ForwardBroadcastPayload) => void;
  darkMode?: boolean;
  focusedChannelId?: string | null;
  focusedPostId?: string | null;
  focusedPostNonce?: number;
  onFocusedChannelChange?: (id: string) => void;
  onSendTestNotification?: () => void;
  hideBannerHeader?: boolean;
  hideChannelDirectoryStrip?: boolean;
  externalSearchText?: string;
  externalFollowingOnly?: boolean;
  triggerCreateNonce?: number;
  triggerComposerNonce?: number;
  onDataSync?: (channels: VajraChannel[], posts: VajraChannelPost[]) => void;
}

export function SamvadUpdatesChannelsPanel({
  isVerifiedMember,
  isAdminUser,
  isBannedUser,
  ownerApiToken,
  myUid,
  myName,
  onSignIn,
  onToast,
  onForwardPost,
  darkMode = false,
  focusedChannelId,
  focusedPostId,
  focusedPostNonce = 0,
  onFocusedChannelChange,
  onSendTestNotification,
  hideBannerHeader = false,
  hideChannelDirectoryStrip = false,
  externalSearchText,
  externalFollowingOnly,
  triggerCreateNonce = 0,
  triggerComposerNonce = 0,
  onDataSync,
}: SamvadUpdatesChannelsPanelProps) {
  const { lang, t } = useAppLanguage();
  const [channels, setChannels] = useState<VajraChannel[]>(FALLBACK_CHANNELS);
  const [posts, setPosts] = useState<VajraChannelPost[]>(FALLBACK_POSTS);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const [followedLocal, setFollowedLocal] = useState<string[]>(() => {
    if (typeof window === 'undefined') return ['ch-vajrasetu-official'];
    try {
      const raw = window.localStorage.getItem(VAJRA_CHANNEL_SUBS_KEY);
      const parsed = raw ? JSON.parse(raw) : ['ch-vajrasetu-official'];
      return Array.isArray(parsed) ? parsed : ['ch-vajrasetu-official'];
    } catch {
      return ['ch-vajrasetu-official'];
    }
  });

  const [selectedChannelId, setSelectedChannelId] = useState<string>(focusedChannelId || 'all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [filterFollowingOnly, setFilterFollowingOnly] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Create New Channel modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newChName, setNewChName] = useState('');
  const [newChHandle, setNewChHandle] = useState('');
  const [newChCategory, setNewChCategory] = useState('Community');
  const [newChDesc, setNewChDesc] = useState('');
  const [newChColor, setNewChColor] = useState('#9F1239');
  const [createError, setCreateError] = useState('');
  const [isCreatingCh, setIsCreatingCh] = useState(false);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftChannelId, setDraftChannelId] = useState<string>(FALLBACK_CHANNELS[0].id);
  const [draftText, setDraftText] = useState('');
  const [draftPhotoUrl, setDraftPhotoUrl] = useState('');
  const [draftPhotoName, setDraftPhotoName] = useState('');
  const [draftVideoFile, setDraftVideoFile] = useState<File | null>(null);
  const [draftVideoPreview, setDraftVideoPreview] = useState('');
  const [draftVideoName, setDraftVideoName] = useState('');
  const [draftVideoSize, setDraftVideoSize] = useState(0);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [draftError, setDraftError] = useState<{ banner: string; reason: string } | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const loadChannels = useCallback(async () => {
    let cachedChannels: VajraChannel[] = [];
    let cachedPosts: VajraChannelPost[] = [];
    try {
      const raw = window.localStorage.getItem(VAJRA_CHANNELS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { channels?: VajraChannel[]; posts?: VajraChannelPost[] };
        if (Array.isArray(parsed.channels)) cachedChannels = parsed.channels;
        if (Array.isArray(parsed.posts)) cachedPosts = parsed.posts;
      }
    } catch {
      // ignore
    }

    try {
      let res = await fetch('/api/channels', { cache: 'no-store' });
      if (res.status === 404) {
        res = await fetch('/api/samvad/channels', { cache: 'no-store' });
      }
      if (res.ok) {
        const data = (await res.json()) as {
          channels?: VajraChannel[];
          posts?: VajraChannelPost[];
        };
        const serverChannels = Array.isArray(data.channels) ? data.channels : [];
        const serverPosts = Array.isArray(data.posts) ? data.posts : [];

        const mergedChannelMap = new Map<string, VajraChannel>();
        for (const ch of serverChannels) mergedChannelMap.set(ch.id, ch);
        for (const ch of cachedChannels) {
          if (!mergedChannelMap.has(ch.id)) mergedChannelMap.set(ch.id, ch);
        }
        const mergedChannels = Array.from(mergedChannelMap.values());

        const mergedPostMap = new Map<string, VajraChannelPost>();
        for (const p of serverPosts) mergedPostMap.set(p.id, p);
        for (const p of cachedPosts) {
          if (!mergedPostMap.has(p.id)) mergedPostMap.set(p.id, p);
        }
        const mergedPosts = Array.from(mergedPostMap.values()).sort(
          (a, b) => b.createdAtMs - a.createdAtMs
        );

        if (mergedChannels.length > 0) setChannels(mergedChannels);
        if (mergedPosts.length > 0) setPosts(mergedPosts);
        try {
          window.localStorage.setItem(
            VAJRA_CHANNELS_CACHE_KEY,
            JSON.stringify({ channels: mergedChannels, posts: mergedPosts })
          );
        } catch {
          // ignore
        }
        return;
      }
    } catch {
      // ignore and fall back to cache
    }
    if (cachedChannels.length > 0) setChannels(cachedChannels);
    if (cachedPosts.length > 0) setPosts(cachedPosts);
  }, []);

  useEffect(() => {
    void loadChannels();
  }, [loadChannels]);

  useEffect(() => {
    onDataSync?.(channels, posts);
  }, [channels, posts, onDataSync]);

  useEffect(() => {
    if (focusedChannelId !== undefined && focusedChannelId !== null) {
      setSelectedChannelId(focusedChannelId);
      if (focusedChannelId !== 'all') {
        setDraftChannelId(focusedChannelId);
      }
    }
  }, [focusedChannelId]);

  useEffect(() => {
    if (!focusedPostId) return;
    void loadChannels();
    setHighlightedPostId(focusedPostId);
    const scrollTimer = window.setTimeout(() => {
      const targetEl = document.querySelector<HTMLElement>(
        `[data-vajra-post-id="${CSS.escape(focusedPostId)}"]`
      );
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);
    const clearTimer = window.setTimeout(() => {
      setHighlightedPostId((curr) => (curr === focusedPostId ? null : curr));
    }, 4500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusedPostId, focusedPostNonce, posts.length, loadChannels]);

  useEffect(() => {
    if (triggerCreateNonce > 0) {
      if (!isVerifiedMember) {
        onSignIn();
        return;
      }
      setCreateOpen(true);
    }
  }, [triggerCreateNonce, isVerifiedMember, onSignIn]);

  useEffect(() => {
    if (triggerComposerNonce > 0) {
      if (isBannedUser) return;
      if (!isVerifiedMember) {
        onSignIn();
        return;
      }
      setComposerOpen(true);
    }
  }, [triggerComposerNonce, isVerifiedMember, isBannedUser, onSignIn]);

  useEffect(() => {
    if (!channels.some((c) => c.id === draftChannelId) && channels[0]) {
      setDraftChannelId(channels[0].id);
    }
  }, [channels, draftChannelId]);

  const effectiveSubKey = myUid || getDeviceSubKey();

  const isSubscribed = useCallback(
    (ch: VajraChannel) =>
      ch.subscriberUids?.includes(effectiveSubKey) || followedLocal.includes(ch.id),
    [effectiveSubKey, followedLocal]
  );

  const toggleSubscribe = async (ch: VajraChannel) => {
    const currently = isSubscribed(ch);
    const nextLocal = currently
      ? followedLocal.filter((id) => id !== ch.id)
      : [...followedLocal, ch.id];
    setFollowedLocal(nextLocal);
    try {
      window.localStorage.setItem(VAJRA_CHANNEL_SUBS_KEY, JSON.stringify(nextLocal));
    } catch {
      // ignore
    }

    setChannels((prev) =>
      prev.map((item) => {
        if (item.id !== ch.id) return item;
        const list = item.subscriberUids || [];
        return {
          ...item,
          subscriberUids: currently
            ? list.filter((u) => u !== effectiveSubKey)
            : [...list.filter((u) => u !== effectiveSubKey), effectiveSubKey],
        };
      })
    );

    try {
      const headers = await getRequestAuthHeaders(myUid);
      let subRes = await fetch(`/api/samvad/channels/${encodeURIComponent(ch.id)}/subscribe`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ deviceId: getDeviceSubKey() }),
      });
      if (subRes.status === 404) {
        subRes = await fetch('/api/channels', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ action: 'subscribe', channelId: ch.id, deviceId: getDeviceSubKey() }),
        });
      }
    } catch {
      // local fallback active
    }

    onToast(
      currently
        ? t(`${ch.handle} से अनसब्सक्राइब किया गया।`, `Unsubscribed from ${ch.handle}.`)
        : t(`${ch.handle} सब्सक्राइब किया गया! अब हर ब्रॉडकास्ट दिखेगा।`, `Subscribed to ${ch.handle}!`)
    );
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (!isVerifiedMember) {
      onSignIn();
      return;
    }
    const cleanName = newChName.trim();
    const normalizedInputHandle = newChHandle.trim().replace(/^@+/, '');
    const cleanHandle = (normalizedInputHandle || cleanName)
      .replace(/[^a-zA-Z0-9_]/g, '')
      .slice(0, 28);
    if (cleanName.length < 3) {
      setCreateError(
        t(
          'गलती: Box 1 (Channel Name) में कम से कम 3 अक्षर लिखें। जैसे: BVM Sports Desk',
          'Error: Enter at least 3 characters in Box 1 (Channel Name), e.g. BVM Sports Desk.'
        )
      );
      return;
    }
    if (cleanHandle.length < 3) {
      setCreateError(
        t(
          'गलती: Box 2 (@Handle) में कम से कम 3 English अक्षर या नंबर (a-z, 0-9, _) लिखें — बिना स्पेस के। जैसे: bvmsports',
          'Error: Box 2 (@Handle) needs at least 3 English letters or numbers (a-z, 0-9, _) without spaces, e.g. bvmsports.'
        )
      );
      return;
    }
    const illegal = auditSamvadSafety([cleanName, cleanHandle, newChDesc]);
    if (!illegal.safe) {
      setCreateError(illegal.reason);
      return;
    }
    const copyCheck = auditUploadForCopyright({ textParts: [cleanName, cleanHandle, newChDesc] });
    if (!copyCheck.allowed) {
      setCreateError(copyCheck.reason);
      return;
    }

    setIsCreatingCh(true);
    try {
      const submitCreate = async (endpoint: '/api/channels' | '/api/samvad/channels') => {
        const headers = await getRequestAuthHeaders(myUid);
        return fetch(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            name: cleanName,
            handle: cleanHandle,
            description: newChDesc.trim(),
            category: newChCategory,
            accentColor: newChColor,
          }),
        });
      };

      let res = await submitCreate('/api/channels');
      if (res.status === 404 || res.status >= 500) {
        if (res.status >= 500) {
          await new Promise((r) => window.setTimeout(r, 1200));
          res = await submitCreate('/api/channels');
        }
        if (res.status === 404 || res.status >= 500) {
          res = await submitCreate('/api/samvad/channels');
        }
      }
      if (res.status === 401 && isVerifiedMember) {
        const recovered = await recoverMemberSessionIfNeeded();
        if (recovered) {
          res = await submitCreate('/api/channels');
          if (res.status === 404) {
            res = await submitCreate('/api/samvad/channels');
          }
        }
      }

      const rawText = await res.text().catch(() => '');
      let data: {
        ok?: boolean;
        channel?: VajraChannel;
        welcomePost?: VajraChannelPost;
        error?: string;
        reason?: string;
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          // non-JSON response (e.g. proxy/HTML during restart)
        }
      }

      if (!res.ok || !data.channel) {
        const detail =
          data.reason ||
          data.error ||
          (res.status === 401
            ? t(
                'सेशन एक्सपायर हो गया — कृपया ऊपर Profile से एक बार Re-Login करें या पेज रिफ्रेश करके फिर दबाएं।',
                'Session not recognized on server — please refresh once or sign in again, then retry.'
              )
            : res.status >= 500
              ? t(
                  `सर्वर अभी रीस्टार्ट/व्यस्त है (HTTP ${res.status})। कृपया 5 सेकंड बाद फिर से Launch Channel दबाएं।`,
                  `Server is restarting or busy (HTTP ${res.status}). Please tap Launch Channel again in 5 seconds.`
                )
              : t(
                  `चैनल नहीं बन पाया (HTTP ${res.status})। कृपया सभी बॉक्स सही से भरकर दोबारा कोशिश करें।`,
                  `Could not create channel (HTTP ${res.status}). Please check the fields and try again.`
                ));
        setCreateError(detail);
        setIsCreatingCh(false);
        return;
      }
      const createdChannel = data.channel;
      const welcomePost = data.welcomePost;
      const nextChannels = [createdChannel, ...channels.filter((c) => c.id !== createdChannel.id)];
      const nextPosts = welcomePost
        ? [welcomePost, ...posts.filter((p) => p.id !== welcomePost.id)]
        : posts;
      setChannels(nextChannels);
      if (welcomePost) {
        setPosts(nextPosts);
      }
      try {
        window.localStorage.setItem(
          VAJRA_CHANNELS_CACHE_KEY,
          JSON.stringify({ channels: nextChannels, posts: nextPosts })
        );
      } catch {
        // ignore
      }
      setDraftChannelId(createdChannel.id);
      setSelectedChannelId(createdChannel.id);
      onFocusedChannelChange?.(createdChannel.id);
      setSelectedCategoryFilter('all');
      setFilterFollowingOnly(false);
      setSearchText('');
      setNewChName('');
      setNewChHandle('');
      setNewChDesc('');
      setCreateOpen(false);
      setComposerOpen(true);
      onToast(t(`नया वज्रसेतु चैनल ${createdChannel.handle} तैयार है!`, `Broadcast Channel ${createdChannel.handle} created!`));
    } catch {
      setCreateError(
        t(
          'नेटवर्क कनेक्शन नहीं मिला। इंटरनेट चेक करके दोबारा Launch Channel दबाएं।',
          'Network error reaching server. Please check connection and tap Launch Channel again.'
        )
      );
    } finally {
      setIsCreatingCh(false);
    }
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDraftError(null);
    if (!file.type.startsWith('image/')) {
      onToast(t('कृपया सही फोटो चुनें।', 'Please select a valid image file.'));
      e.target.value = '';
      return;
    }
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: 'VajraSetuChannel',
        fileName: file.name,
        snippet: file.name,
        reason: audit.reason,
      });
      setDraftError({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    try {
      const compressed = await compressBroadcastPhoto(file);
      setDraftPhotoUrl(compressed);
      setDraftPhotoName(file.name);
      if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
      setDraftVideoFile(null);
      setDraftVideoPreview('');
      setDraftVideoName('');
      setDraftVideoSize(0);
    } catch {
      onToast(t('फोटो लोड नहीं हो पाई।', 'Could not load image.'));
    }
    e.target.value = '';
  };

  const handlePickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDraftError(null);
    if (!file.type.startsWith('video/')) {
      onToast(t('कृपया सही वीडियो फाइल चुनें।', 'Please select a valid video file.'));
      e.target.value = '';
      return;
    }
    if (file.size > 95 * 1024 * 1024) {
      onToast(t('95 MB से छोटा वीडियो चुनें।', 'Select a video smaller than 95 MB.'));
      e.target.value = '';
      return;
    }
    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: 'VajraSetuChannel',
        fileName: file.name,
        snippet: file.name,
        reason: audit.reason,
      });
      setDraftError({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }
    if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
    setDraftVideoFile(file);
    setDraftVideoPreview(URL.createObjectURL(file));
    setDraftVideoName(file.name);
    setDraftVideoSize(file.size);
    setDraftPhotoUrl('');
    setDraftPhotoName('');
    e.target.value = '';
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setDraftError(null);
    if (isBannedUser) {
      onToast(t('आपका अकाउंट प्रतिबंधित है।', 'Account suspended.'));
      return;
    }
    if (!isVerifiedMember) {
      onSignIn();
      return;
    }

    const clean = draftText.trim();
    const isPoll = pollOpen && pollQuestion.trim().length > 0;
    if (!clean && !draftPhotoUrl && !draftVideoFile && !isPoll) {
      setDraftError({
        banner: t('ब्रॉडकास्ट खाली है', 'Broadcast Is Empty'),
        reason: t('कृपया टेक्स्ट, वीडियो, फोटो या पोल जोड़ें।', 'Please add text, video, photo or poll.'),
      });
      return;
    }

    const illegal = auditSamvadSafety([clean, pollQuestion, draftPhotoName, draftVideoName]);
    if (!illegal.safe) {
      setDraftError({ banner: illegal.banner, reason: illegal.reason });
      onToast(illegal.banner);
      return;
    }
    const safety = checkContentSafety(clean || pollQuestion);
    if (!safety.safe) {
      setDraftError({
        banner: t('सुरक्षा नियम उल्लंघन', 'Safety Violation'),
        reason: safety.reason || t('असुरक्षित सामग्री की अनुमति नहीं है।', 'Unsafe content blocked.'),
      });
      return;
    }
    const copy = auditUploadForCopyright({
      textParts: [clean, pollQuestion, pollOpt1, pollOpt2],
      fileName: draftVideoName || draftPhotoName || undefined,
    });
    if (!copy.allowed) {
      setDraftError({ banner: copy.banner, reason: copy.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      return;
    }

    setIsPublishing(true);
    const postId = `vj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let mediaType: VajraChannelPost['mediaType'] = isPoll ? 'poll' : 'text';
    let mediaUrl = '';

    try {
      if (draftVideoFile) {
        mediaType = 'video';
        mediaUrl = await uploadChannelMedia(postId, draftVideoFile, draftVideoName);
        if (!mediaUrl) {
          setDraftError({
            banner: t('वीडियो अपलोड नहीं हो पाया', 'Video Upload Failed'),
            reason: t('कृपया छोटा वीडियो चुनें या इंटरनेट जांचें।', 'Please try a smaller video clip.'),
          });
          setIsPublishing(false);
          return;
        }
      } else if (draftPhotoUrl) {
        mediaType = 'photo';
        mediaUrl = draftPhotoUrl;
      }

      const activeChannelObj = channels.find((c) => c.id === draftChannelId);
      const postPayload = {
        id: postId,
        channelId: draftChannelId,
        authorName: myName,
        text: clean,
        mediaType,
        mediaUrl,
        originalFileName: draftVideoName || draftPhotoName || undefined,
        fileSizeBytes: draftVideoFile ? draftVideoSize : undefined,
        pollQuestion: isPoll ? pollQuestion.trim() : undefined,
        pollOptions: isPoll
          ? [pollOpt1.trim(), pollOpt2.trim()]
              .filter(Boolean)
              .map((label, i) => ({ id: `opt-${i + 1}`, label, votes: 0 }))
          : undefined,
        channelMeta: activeChannelObj
          ? {
              id: activeChannelObj.id,
              handle: activeChannelObj.handle,
              nameHi: activeChannelObj.nameHi,
              nameEn: activeChannelObj.nameEn,
              descHi: activeChannelObj.descHi,
              descEn: activeChannelObj.descEn,
              category: activeChannelObj.category,
              accentColor: activeChannelObj.accentColor,
              ownerName: activeChannelObj.ownerName,
            }
          : undefined,
      };

      const submitPost = async () => {
        const headers = await getRequestAuthHeaders(myUid);
        let attempt = await fetch(
          `/api/channels/${encodeURIComponent(draftChannelId)}/posts`,
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify(postPayload),
          }
        );
        if (attempt.status === 404) {
          attempt = await fetch(
            `/api/samvad/channels/${encodeURIComponent(draftChannelId)}/posts`,
            {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json', ...headers },
              body: JSON.stringify(postPayload),
            }
          );
        }
        if (attempt.status === 404) {
          attempt = await fetch('/api/channels', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify({ action: 'publish_post', ...postPayload }),
          });
        }
        return attempt;
      };

      let res = await submitPost();
      if (res.status >= 500) {
        await new Promise((r) => window.setTimeout(r, 1200));
        res = await submitPost();
      }
      if (res.status === 401 && isVerifiedMember) {
        const recovered = await recoverMemberSessionIfNeeded();
        if (recovered) {
          res = await submitPost();
        }
      }

      const rawText = await res.text().catch(() => '');
      let data: {
        ok?: boolean;
        post?: VajraChannelPost;
        fcmPush?: {
          topic?: string;
          title?: string;
          body?: string;
          url?: string;
          channelId?: string;
          channelHandle?: string;
          postId?: string;
          transport?: string;
          hasFirebaseServerKey?: boolean;
          missingKeys?: string[];
        };
        error?: string;
        reason?: string;
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          // non-JSON response
        }
      }
      if (!res.ok || !data.post) {
        setDraftError({
          banner:
            data.error ||
            t(`पब्लिश नहीं हो पाया (HTTP ${res.status})`, `Publish Failed (HTTP ${res.status})`),
          reason:
            data.reason ||
            t(
              'कृपया लॉगिन स्टेटस जांचें या 2 सेकंड बाद दोबारा Publish Broadcast दबाएं।',
              'Please check your sign-in status or tap Publish Broadcast again in 2 seconds.'
            ),
        });
        setIsPublishing(false);
        return;
      }

      const nextPosts = [data.post!, ...posts.filter((p) => p.id !== data.post!.id)];
      setPosts(nextPosts);
      try {
        window.localStorage.setItem(
          VAJRA_CHANNELS_CACHE_KEY,
          JSON.stringify({ channels, posts: nextPosts })
        );
      } catch {
        // ignore
      }
      if (data.fcmPush && data.fcmPush.hasFirebaseServerKey === false) {
        const missing = Array.isArray(data.fcmPush.missingKeys)
          ? data.fcmPush.missingKeys.join(', ')
          : 'FIREBASE_SERVICE_ACCOUNT_JSON, FCM_SERVER_KEY';
        console.error(
          `[FCM Key Missing] External FCM push skipped for broadcast (${missing}). Delivered via Local/Realtime Notification.`
        );
      }
      if (isSystemNotificationPrefEnabled() && isAppNotificationEnabled('vajrasetu')) {
        const targetCh = channels.find((c) => c.id === data.post!.channelId);
        const isBvmCh =
          targetCh?.handle?.toLowerCase() === '@bvmfantasy' ||
          /bvm\s*fantasy/i.test(targetCh?.nameEn || '');
        if (data.fcmPush && isBvmCh) {
          void sendSystemNotification({
            title: data.fcmPush.title || 'BVM Fantasy',
            body: data.fcmPush.body || 'New broadcast published in BVM Fantasy!',
            tag: `fcm-${data.post!.id}`,
            source: 'vajrasetu',
            actionType: 'broadcast',
            channelLabel: data.fcmPush.channelHandle || '@bvmfantasy',
            mediaPreview: data.post!.mediaUrl,
            mediaKind: data.post!.mediaType,
            url:
              data.fcmPush.url ||
              `/?tab=vajrasetu&channelId=${encodeURIComponent(data.post!.channelId)}&postId=${encodeURIComponent(
                data.post!.id
              )}`,
          });
        } else {
          void sendSystemNotification({
            title: data.fcmPush?.title || `3 · VajraSetu · ${targetCh?.nameEn || 'Channel'}`,
            body:
              data.fcmPush?.body ||
              data.post!.textEn ||
              data.post!.textHi ||
              'New broadcast published!',
            tag: `vj-post-${data.post!.id}`,
            source: 'vajrasetu',
            actionType: 'broadcast',
            channelLabel: targetCh?.handle || '@VajraSetu',
            mediaPreview: data.post!.mediaUrl,
            mediaKind: data.post!.mediaType,
            url: `/?tab=vajrasetu&channelId=${encodeURIComponent(data.post!.channelId)}&postId=${encodeURIComponent(
              data.post!.id
            )}`,
          });
        }
      }
      setSelectedChannelId(draftChannelId);
      onFocusedChannelChange?.(draftChannelId);
      setSelectedCategoryFilter('all');
      setFilterFollowingOnly(false);
      setSearchText('');
      setDraftText('');
      setDraftPhotoUrl('');
      setDraftPhotoName('');
      if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
      setDraftVideoFile(null);
      setDraftVideoPreview('');
      setDraftVideoName('');
      setDraftVideoSize(0);
      setPollOpen(false);
      setPollQuestion('');
      setPollOpt1('');
      setPollOpt2('');
      setComposerOpen(false);
      onToast(
        data.fcmPush
          ? t(
              'BVM Fantasy ब्रॉडकास्ट लाइव! तीनों ऐप्स (DarshanDhana, Samvad, VajraSetu) पर FCM नोटिफिकेशन भेजा गया।',
              'BVM Fantasy Broadcast live! FCM push sent across DarshanDhana, Samvad & VajraSetu.'
            )
          : t('वज्रसेतु चैनल ब्रॉडकास्ट लाइव हो गया!', 'VajraSetu Broadcast is now live!')
      );
    } catch {
      onToast(t('ब्रॉडकास्ट पब्लिश करने में त्रुटि।', 'Failed to publish broadcast.'));
    } finally {
      setIsPublishing(false);
    }
  };

  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);

  const handleReact = async (postId: string, key: 'heart' | 'like' | 'fire' | 'bolt') => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              reactions: { ...p.reactions, [key]: (p.reactions?.[key] ?? 0) + 1 },
              views: (p.views ?? 0) + 1,
            }
          : p
      )
    );
    try {
      const headers = await getRequestAuthHeaders(myUid);
      let reactRes = await fetch(`/api/samvad/channels/posts/${encodeURIComponent(postId)}/react`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ reaction: key }),
      });
      if (reactRes.status === 404) {
        reactRes = await fetch('/api/channels', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ action: 'react', postId, reaction: key }),
        });
      }
    } catch {
      // ignore
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!isVerifiedMember) {
      onSignIn();
      return;
    }
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    try {
      const headers = await getRequestAuthHeaders(myUid);
      let res = await fetch(`/api/samvad/channels/posts/${encodeURIComponent(postId)}/comment`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ text }),
      });
      if (res.status === 404) {
        res = await fetch('/api/channels', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ action: 'comment', postId, text, authorName: myName }),
        });
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: VajraChannelPost;
        comment?: VajraPostComment;
        error?: string;
        reason?: string;
      };
      if (!res.ok) {
        onToast(data.reason || data.error || t('कमेंट सेव नहीं हो पाया।', 'Comment failed.'));
        return;
      }
      if (data.post) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? data.post! : p)));
      }
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      onToast(t('कमेंट जुड़ गया!', 'Comment added!'));
    } catch {
      onToast(t('कमेंट भेजने में त्रुटि।', 'Failed to send comment.'));
    }
  };

  const handleModeratePost = async (postId: string, status: 'approved' | 'rejected') => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, status } : p)));
    try {
      const headers = await getRequestAuthHeaders(myUid);
      if (ownerApiToken) headers['X-Owner-Token'] = ownerApiToken;
      const res = await fetch(`/api/samvad/channels/posts/${encodeURIComponent(postId)}/moderate`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        onToast(
          status === 'approved'
            ? t('पोस्ट अप्रूव हो गई!', 'Broadcast post approved!')
            : t('पोस्ट रिजेक्ट की गई!', 'Broadcast post rejected!')
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeletePost = async (postId: string) => {
    const nextPosts = posts.filter((p) => p.id !== postId);
    setPosts(nextPosts);
    try {
      window.localStorage.setItem(
        VAJRA_CHANNELS_CACHE_KEY,
        JSON.stringify({ channels, posts: nextPosts })
      );
    } catch {
      // ignore
    }
    setConfirmDeleteId(null);
    try {
      const headers = await getRequestAuthHeaders(myUid);
      if (ownerApiToken) headers['X-Owner-Token'] = ownerApiToken;
      const delRes = await fetch(`/api/samvad/channels/posts/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      if (delRes.status === 404) {
        await fetch('/api/channels', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ action: 'delete_post', postId }),
        });
      }
    } catch {
      // ignore
    }
    onToast(t('चैनल पोस्ट हटाई गई।', 'Channel post deleted.'));
  };

  const getChannel = (id: string) => channels.find((c) => c.id === id) || channels[0];

  const effectiveSearch = externalSearchText !== undefined ? externalSearchText : searchText;
  const effectiveFollowing =
    externalFollowingOnly !== undefined ? externalFollowingOnly : filterFollowingOnly;

  const filteredChannels = useMemo(() => {
    const q = effectiveSearch.trim().toLowerCase();
    return channels.filter((ch) => {
      if (selectedCategoryFilter !== 'all' && ch.category !== selectedCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ch.nameEn.toLowerCase().includes(q) ||
        ch.nameHi.toLowerCase().includes(q) ||
        ch.handle.toLowerCase().includes(q) ||
        ch.category.toLowerCase().includes(q)
      );
    });
  }, [channels, selectedCategoryFilter, effectiveSearch]);

  const visiblePosts = useMemo(() => {
    const q = effectiveSearch.trim().toLowerCase();
    return posts
      .filter((p) => {
        if (selectedChannelId !== 'all' && p.channelId !== selectedChannelId) return false;
        const ch = channels.find((c) => c.id === p.channelId);
        if (
          selectedChannelId === 'all' &&
          selectedCategoryFilter !== 'all' &&
          ch?.category !== selectedCategoryFilter
        ) {
          return false;
        }
        if (effectiveFollowing && ch && !isSubscribed(ch)) return false;
        if (!q) return true;
        const chName = (lang === 'hi' ? ch?.nameHi : ch?.nameEn) || '';
        const txt = lang === 'hi' ? p.textHi : p.textEn;
        return (
          txt.toLowerCase().includes(q) ||
          chName.toLowerCase().includes(q) ||
          (ch?.handle || '').toLowerCase().includes(q) ||
          (ch?.category || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return b.createdAtMs - a.createdAtMs;
      });
  }, [
    posts,
    selectedChannelId,
    selectedCategoryFilter,
    effectiveFollowing,
    effectiveSearch,
    channels,
    isSubscribed,
    lang,
  ]);

  const cardSurface = darkMode
    ? 'bg-[#172230] border-white/10 text-slate-100'
    : 'bg-white border-[#FECDD3] text-[#4C0519]';
  const inputSurface = darkMode
    ? 'bg-[#0F1722] border-white/15 text-white placeholder:text-slate-400'
    : 'bg-[#FFF5F7] border-[#FDA4AF] text-[#4C0519]';

  return (
    <div className="space-y-4">
      {/* VajraSetu Channels Command Header */}
      {!hideBannerHeader && (
      <div className="rounded-3xl bg-gradient-to-br from-[#23030D] via-[#4C0519] to-[#064E3B] text-white p-4 sm:p-6 shadow-md border border-[#D4A13E]/35 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-12 h-12 rounded-2xl overflow-hidden ring-2 ring-[#F5D37A] bg-[#140208] shrink-0 shadow-sm">
              <img
                src={vajraSetuLogo}
                alt="VajraSetu Channels Crest"
                className="w-full h-full object-cover scale-[1.06]"
              />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#F5D37A] flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span>{t('वज्रसेतु ब्रॉडकास्ट चैनल्स (@Handle)', 'VajraSetu Broadcast Channels (@Handle)')}</span>
              </div>
              <h3 className="font-display text-base sm:text-xl font-extrabold text-white truncate">
                {t('अनलिमिटेड चैनल, वीडियो ब्रॉडकास्ट व 1-टैप फॉरवर्ड', 'Unlimited Channels, Video Broadcasts & 1-Tap Forward')}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!isVerifiedMember) {
                  onSignIn();
                  return;
                }
                setCreateOpen((v) => !v);
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F5D37A] hover:bg-amber-300 text-[#2D0312] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-sm"
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>{t('+ अपना चैनल बनाएं', '+ Create Channel')}</span>
            </button>

            <button
              type="button"
              disabled={isBannedUser}
              onClick={() => {
                if (!isVerifiedMember) {
                  onSignIn();
                  return;
                }
                setComposerOpen((v) => !v);
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t('ब्रॉडकास्ट डालें', 'New Broadcast')}</span>
            </button>

            {onSendTestNotification && (
              <button
                type="button"
                onClick={onSendTestNotification}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-sm"
              >
                <BellRing className="w-4 h-4 shrink-0" />
                <span>{t('टेस्ट नोटिफिकेशन भेजें', 'Send Test Notification')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Search + Quick Folder Filters */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('@चैनल या ब्रॉडकास्ट खोजें...', 'Search @channel handle or broadcasts...')}
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-white/10 border border-white/20 text-xs sm:text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#F5D37A]"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedChannelId('all');
                onFocusedChannelChange?.('all');
                setFilterFollowingOnly(false);
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                selectedChannelId === 'all' && !filterFollowingOnly
                  ? 'bg-[#F5D37A] text-[#2D0312]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {t(`सभी (${posts.length})`, `All (${posts.length})`)}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedChannelId('all');
                onFocusedChannelChange?.('all');
                setFilterFollowingOnly(true);
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                filterFollowingOnly
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {t('सब्सक्राइब्ड', 'Subscribed')}
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Create Broadcast Channel Drawer */}
      {createOpen && isVerifiedMember && (
        <form
          onSubmit={(e) => void handleCreateChannel(e)}
          className={`rounded-3xl border p-4 sm:p-5 shadow-sm space-y-3.5 ${cardSurface}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className={`font-display text-sm sm:text-base font-extrabold flex items-center gap-1.5 ${darkMode ? 'text-sky-300' : 'text-[#4C0519]'}`}>
              <Zap className="w-4 h-4 text-amber-500" />
              <span>{t('नया वज्रसेतु ब्रॉडकास्ट चैनल बनाएं', 'Launch Your Own VajraSetu Broadcast Channel')}</span>
            </h4>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="w-8 h-8 rounded-lg bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Step-by-Step Guide: How to Fill Each Field */}
          <div
            className={`rounded-2xl border p-3 text-[11px] leading-relaxed space-y-1 ${
              darkMode
                ? 'bg-sky-500/10 border-sky-400/25 text-sky-100'
                : 'bg-[#FFF5F7] border-[#FECDD3] text-[#6B122B]'
            }`}
          >
            <p className="font-extrabold text-xs">
              {t('कैसे भरें (आसान गाइड):', 'How to Fill (Quick Guide):')}
            </p>
            <p>
              <strong>1. Channel Name:</strong>{' '}
              {t('चैनल का नाम लिखें (कम से कम 3 अक्षर) — जैसे: BVM Sports Desk', 'Write your channel title (min 3 letters) — e.g. BVM Sports Desk')}
            </p>
            <p>
              <strong>2. @Handle:</strong>{' '}
              {t('सिर्फ English अक्षर (a-z), नंबर (0-9) व _ बिना स्पेस — जैसे: bvmsports', 'English letters (a-z), numbers (0-9) & _ only, no spaces — e.g. bvmsports')}
            </p>
            <p>
              <strong>3. Category:</strong>{' '}
              {t('Sports, Astrology, News, Jobs, Business आदि में से चुनें', 'Pick Sports, Astrology, News, Business, Inspiration, etc.')}
            </p>
            <p>
              <strong>4. Description:</strong>{' '}
              {t('चैनल किस विषय पर है लिखें (100% अपना ओरिजिनल कंटेंट)', 'Short line about your channel (100% original content)')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="vajra-ch-name"
                className={`block text-[11px] font-extrabold ${darkMode ? 'text-sky-200' : 'text-[#881337]'}`}
              >
                {t('1. चैनल का नाम (Channel Name) *', '1. Channel Name *')}
              </label>
              <input
                id="vajra-ch-name"
                type="text"
                required
                value={newChName}
                onChange={(e) => setNewChName(e.target.value)}
                placeholder={t('जैसे: BVM Sports Desk', 'e.g. BVM Sports Desk')}
                maxLength={60}
                className={`w-full h-11 px-3 rounded-xl border text-xs sm:text-sm ${inputSurface}`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="vajra-ch-handle"
                className={`block text-[11px] font-extrabold ${darkMode ? 'text-sky-200' : 'text-[#881337]'}`}
              >
                {t('2. @हैंडल / यूजरनेम (Handle ID) *', '2. @Handle (a-z, 0-9, _) *')}
              </label>
              <input
                id="vajra-ch-handle"
                type="text"
                value={newChHandle}
                onChange={(e) => setNewChHandle(e.target.value)}
                placeholder={t('जैसे: bvmsports (बिना स्पेस)', 'e.g. bvmsports (no spaces)')}
                maxLength={28}
                className={`w-full h-11 px-3 rounded-xl border text-xs sm:text-sm font-mono-num ${inputSurface}`}
              />
              {(newChHandle.trim() || newChName.trim()) && (
                <p className={`text-[10px] font-mono-num ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {t('बनेगा:', 'Final Handle:')} @
                  {(newChHandle.trim().replace(/^@+/, '') || newChName.trim())
                    .replace(/[^a-zA-Z0-9_]/g, '')
                    .slice(0, 28) || '---'}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="vajra-ch-category"
                className={`block text-[11px] font-extrabold ${darkMode ? 'text-sky-200' : 'text-[#881337]'}`}
              >
                {t('3. चैनल कैटेगरी (Category) *', '3. Channel Category *')}
              </label>
              <select
                id="vajra-ch-category"
                value={newChCategory}
                onChange={(e) => setNewChCategory(e.target.value)}
                className={`w-full h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold ${inputSurface}`}
              >
                {VAJRA_CHANNEL_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {lang === 'hi' ? cat.labelHi : cat.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="vajra-ch-desc"
              className={`block text-[11px] font-extrabold ${darkMode ? 'text-sky-200' : 'text-[#881337]'}`}
            >
              {t('4. चैनल विवरण (Channel Description)', '4. Channel Description (What is this channel about?)')}
            </label>
            <input
              id="vajra-ch-desc"
              type="text"
              value={newChDesc}
              onChange={(e) => setNewChDesc(e.target.value)}
              placeholder={t('जैसे: रोज़ाना क्रिकेट मैच स्कोर, पिच रिपोर्ट व स्पोर्ट्स अपडेट्स', 'e.g. Daily original cricket analysis, match updates & sports tips')}
              maxLength={240}
              className={`w-full h-11 px-3 rounded-xl border text-xs sm:text-sm ${inputSurface}`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold ${darkMode ? 'text-slate-300' : 'text-[#881337]'}`}>{t('रंग:', 'Crest:')}</span>
              {['#9F1239', '#065F46', '#B45309', '#5B21B6', '#1D4ED8'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setNewChColor(col)}
                  style={{ backgroundColor: col }}
                  className={`w-7 h-7 rounded-full cursor-pointer ${
                    newChColor === col ? 'ring-2 ring-offset-2 ring-sky-400' : 'opacity-80'
                  }`}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={isCreatingCh}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              {isCreatingCh
                ? t('बनाया जा रहा है...', 'Creating...')
                : t('चैनल लॉन्च करें', 'Launch Channel')}
            </button>
          </div>

          {createError && (
            <div className="rounded-xl bg-red-600 text-white px-3 py-2.5 text-xs font-bold leading-snug">
              {createError}
            </div>
          )}
        </form>
      )}

      {/* Channel Category Browse Bar */}
      {!hideChannelDirectoryStrip && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategoryFilter('all');
              setSelectedChannelId('all');
              onFocusedChannelChange?.('all');
            }}
            className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
              selectedCategoryFilter === 'all'
                ? darkMode
                  ? 'bg-sky-500 text-white'
                  : 'bg-[#4C0519] text-white'
                : darkMode
                  ? 'bg-[#172230] border border-white/10 text-slate-300 hover:bg-white/10'
                  : 'bg-white border border-[#FECDD3] text-[#881337] hover:bg-[#FFF5F7]'
            }`}
          >
            {t(`सभी कैटेगरी (${channels.length})`, `All Categories (${channels.length})`)}
          </button>
          {VAJRA_CHANNEL_CATEGORIES.map((cat) => {
            const count = channels.filter((c) => c.category === cat.id).length;
            const active = selectedCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategoryFilter(active ? 'all' : cat.id);
                  setSelectedChannelId('all');
                  onFocusedChannelChange?.('all');
                }}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? darkMode
                      ? 'bg-sky-500 text-white'
                      : 'bg-[#4C0519] text-white'
                    : darkMode
                      ? 'bg-[#172230] border border-white/10 text-slate-300 hover:bg-white/10'
                      : 'bg-white border border-[#FECDD3] text-[#881337] hover:bg-[#FFF5F7]'
                }`}
              >
                {cat.id}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* Channel Directory Horizontal Strip */}
      {!hideChannelDirectoryStrip && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {filteredChannels.length === 0 ? (
          <div className={`sm:col-span-2 lg:col-span-4 rounded-2xl border p-5 text-center space-y-2 ${cardSurface}`}>
            <p className="text-xs font-bold opacity-85">
              {t(
                `इस कैटेगरी (${selectedCategoryFilter}) में अभी कोई चैनल नहीं है — आप पहला चैनल लॉन्च करें!`,
                `No channels in "${selectedCategoryFilter}" yet — launch the first one!`
              )}
            </p>
            {isVerifiedMember && (
              <button
                type="button"
                onClick={() => {
                  if (selectedCategoryFilter !== 'all') {
                    setNewChCategory(selectedCategoryFilter);
                  }
                  setCreateOpen(true);
                }}
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
              >
                {t(`+ ${selectedCategoryFilter} चैनल बनाएं`, `+ Create ${selectedCategoryFilter} Channel`)}
              </button>
            )}
          </div>
        ) : (
        filteredChannels.map((ch) => {
          const subscribed = isSubscribed(ch);
          const active = selectedChannelId === ch.id;
          const subCount =
            ch.baseSubscribers +
            (ch.subscriberUids?.length || 0) +
            (followedLocal.includes(ch.id) && !ch.subscriberUids?.includes(effectiveSubKey) ? 1 : 0);

          return (
            <div
              key={ch.id}
              className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${cardSurface} ${
                active ? (darkMode ? 'border-sky-400 ring-2 ring-sky-500/30' : 'border-[#E11D48] ring-2 ring-[#FFE4E8]') : ''
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setFilterFollowingOnly(false);
                  const nextId = active ? 'all' : ch.id;
                  setSelectedChannelId(nextId);
                  onFocusedChannelChange?.(nextId);
                }}
                className="text-left space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ backgroundColor: ch.accentColor }}
                    className="w-10 h-10 rounded-full text-white flex items-center justify-center shrink-0 font-display text-sm font-black shadow-xs"
                  >
                    {(lang === 'hi' ? ch.nameHi : ch.nameEn).slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-xs font-extrabold truncate flex items-center gap-1 ${darkMode ? 'text-white' : 'text-[#4C0519]'}`}>
                      <span className="truncate">{lang === 'hi' ? ch.nameHi : ch.nameEn}</span>
                      {ch.verified && <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                    </p>
                    <p className={`text-[11px] font-mono-num truncate ${darkMode ? 'text-slate-400' : 'text-[#881337]'}`}>
                      {ch.handle} · {ch.category} · {subCount.toLocaleString('en-IN')} {t('सदस्य', 'subs')}
                    </p>
                  </div>
                </div>
                <p className={`text-[11px] line-clamp-2 leading-snug ${darkMode ? 'text-slate-300' : 'text-[#6B122B]'}`}>
                  {lang === 'hi' ? ch.descHi : ch.descEn}
                </p>
              </button>

              <button
                type="button"
                onClick={() => void toggleSubscribe(ch)}
                className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  subscribed
                    ? darkMode
                      ? 'bg-emerald-500/20 border border-emerald-500/35 text-emerald-300'
                      : 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                    : darkMode
                      ? 'bg-sky-500 hover:bg-sky-600 text-white'
                      : 'bg-[#4C0519] hover:bg-[#6E0B26] text-white'
                }`}
              >
                {subscribed ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('सब्सक्राइब्ड', 'Subscribed')}</span>
                  </>
                ) : (
                  <>
                    <Users className="w-3.5 h-3.5" />
                    <span>{t('सब्सक्राइब करें', 'Subscribe')}</span>
                  </>
                )}
              </button>
            </div>
          );
        })
        )}
      </div>
      )}

      {/* Broadcast Composer (Supports Video, Photo, Text & Poll) */}
      {composerOpen && isVerifiedMember && !isBannedUser && (
        <form
          onSubmit={(e) => void handlePublishPost(e)}
          className={`rounded-3xl border p-4 sm:p-5 shadow-sm space-y-3 ${cardSurface}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs sm:text-sm font-extrabold ${darkMode ? 'text-sky-300' : 'text-[#4C0519]'}`}>
              {t('नया चैनल ब्रॉडकास्ट पब्लिश करें (वीडियो / फोटो / टेक्स्ट / पोल)', 'Publish Channel Broadcast (Video / Photo / Text / Poll)')}
            </span>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${darkMode ? 'bg-white/10 text-slate-200' : 'bg-[#FFE4E8] text-[#881337]'}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${darkMode ? 'bg-amber-500/15 border-amber-400/30 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-950'}`}>
            {t(ORIGINAL_UPLOAD_WARNING, 'Upload only your own original content — copied/illegal posts are blocked automatically.')}
          </div>

          <select
            value={draftChannelId}
            onChange={(e) => setDraftChannelId(e.target.value)}
            className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold ${inputSurface}`}
          >
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {lang === 'hi' ? ch.nameHi : ch.nameEn} ({ch.handle})
              </option>
            ))}
          </select>

          <textarea
            rows={3}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder={t(
              'अपने चैनल के सब्सक्राइबर्स के लिए अपडेट लिखें...',
              'Write a broadcast message for your channel subscribers...'
            )}
            maxLength={1200}
            className={`w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${inputSurface}`}
          />

          {pollOpen && (
            <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3 space-y-2">
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder={t('पोल का सवाल...', 'Poll question...')}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs text-[#4C0519]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={pollOpt1}
                  onChange={(e) => setPollOpt1(e.target.value)}
                  placeholder={t('विकल्प 1', 'Option 1')}
                  className="h-10 px-3 rounded-xl bg-white border border-[#FECDD3] text-xs text-[#4C0519]"
                />
                <input
                  type="text"
                  value={pollOpt2}
                  onChange={(e) => setPollOpt2(e.target.value)}
                  placeholder={t('विकल्प 2', 'Option 2')}
                  className="h-10 px-3 rounded-xl bg-white border border-[#FECDD3] text-xs text-[#4C0519]"
                />
              </div>
            </div>
          )}

          {draftVideoPreview && (
            <div className="relative rounded-2xl overflow-hidden max-w-sm border border-emerald-300 bg-black">
              <video src={draftVideoPreview} controls playsInline className="w-full max-h-48 object-contain" />
              <button
                type="button"
                onClick={() => {
                  if (draftVideoPreview.startsWith('blob:')) URL.revokeObjectURL(draftVideoPreview);
                  setDraftVideoFile(null);
                  setDraftVideoPreview('');
                  setDraftVideoName('');
                  setDraftVideoSize(0);
                }}
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {draftPhotoUrl && (
            <div className="relative rounded-2xl overflow-hidden max-w-sm border border-[#FECDD3]">
              <img src={draftPhotoUrl} alt="Preview" className="w-full max-h-52 object-cover" />
              <button
                type="button"
                onClick={() => {
                  setDraftPhotoUrl('');
                  setDraftPhotoName('');
                }}
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {draftError && (
            <div className="rounded-xl bg-red-600 text-white px-3.5 py-2.5 text-xs space-y-0.5">
              <p className="font-extrabold">{draftError.banner}</p>
              <p className="text-red-50">{draftError.reason}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input ref={videoInputRef} type="file" accept="video/*" onChange={(e) => void handlePickVideo(e)} className="hidden" />
              <input ref={fileInputRef} type="file" accept="image/*" onChange={(e) => void handlePickPhoto(e)} className="hidden" />

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="min-h-[42px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-4 h-4 text-emerald-700" />
                <span>{t('वीडियो जोड़ें', 'Video')}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-3 py-1.5 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FDA4AF] text-[#4C0519] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-[#BE123C]" />
                <span>{t('फोटो जोड़ें', 'Photo')}</span>
              </button>

              <button
                type="button"
                onClick={() => setPollOpen((v) => !v)}
                className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  pollOpen
                    ? 'bg-[#4C0519] text-white'
                    : 'bg-[#FFF5F7] border border-[#FDA4AF] text-[#4C0519]'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>{t('पोल', 'Poll')}</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={isPublishing}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{isPublishing ? t('भेज रहे हैं...', 'Publishing...') : t('ब्रॉडकास्ट भेजें', 'Publish Broadcast')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Broadcast Feed */}
      {visiblePosts.length === 0 ? (
        <div
          className={`rounded-3xl border p-6 text-center space-y-3 ${
            darkMode
              ? 'bg-[#172230] border-white/10 text-slate-200'
              : 'bg-[#FFF5F7] border-[#FECDD3] text-[#4C0519]'
          }`}
        >
          <Megaphone className="w-7 h-7 mx-auto text-sky-400" />
          <div className="space-y-1">
            <p className="text-sm font-extrabold">
              {t('अभी इस चैनल में कोई ब्रॉडकास्ट नहीं है', 'No broadcasts yet')}
            </p>
            <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-[#881337]'}`}>
              {t(
                'नीचे बटन दबाकर अपना पहला वीडियो, फोटो, पोल या टेक्स्ट ब्रॉडकास्ट भेजें।',
                'Tap below to publish the first Video, Photo, Poll or Text broadcast in this channel.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!isBannedUser && (
              <button
                type="button"
                onClick={() => {
                  if (!isVerifiedMember) {
                    onSignIn();
                    return;
                  }
                  if (selectedChannelId !== 'all') {
                    setDraftChannelId(selectedChannelId);
                  }
                  setComposerOpen(true);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{t('पहला ब्रॉडकास्ट भेजें', 'Publish First Broadcast')}</span>
              </button>
            )}
            {(selectedChannelId !== 'all' || selectedCategoryFilter !== 'all' || effectiveFollowing) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedChannelId('all');
                  setSelectedCategoryFilter('all');
                  setFilterFollowingOnly(false);
                  onFocusedChannelChange?.('all');
                }}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  darkMode
                    ? 'bg-white/10 hover:bg-white/15 text-white'
                    : 'bg-white border border-[#FDA4AF] text-[#881337]'
                }`}
              >
                {t('सभी ब्रॉडकास्ट देखें', 'Show All Broadcasts')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visiblePosts.map((post) => {
            const ch = getChannel(post.channelId);
            const canDelete =
              !post.isDefault &&
              (isAdminUser || (isVerifiedMember && myUid && post.authorUid === myUid));
            const txt = lang === 'hi' ? post.textHi : post.textEn;

            return (
              <article
                key={post.id}
                data-vajra-post-id={post.id}
                className={`rounded-3xl border p-4 sm:p-5 shadow-sm space-y-3 transition-all ${cardSurface} ${
                  highlightedPostId === post.id
                    ? 'ring-2 ring-amber-400 shadow-xl shadow-amber-500/20'
                    : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{ backgroundColor: ch?.accentColor || '#0284C7' }}
                      className="w-10 h-10 rounded-full text-white flex items-center justify-center shrink-0 font-display text-xs font-black"
                    >
                      {((lang === 'hi' ? ch?.nameHi : ch?.nameEn) || 'VS').slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-xs sm:text-sm font-extrabold truncate flex items-center gap-1 ${darkMode ? 'text-white' : 'text-[#4C0519]'}`}>
                        <span className="truncate">{lang === 'hi' ? ch?.nameHi : ch?.nameEn}</span>
                        {ch?.verified && <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                        {post.pinned && <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      </p>
                      <p className={`text-[11px] font-mono-num ${darkMode ? 'text-slate-400' : 'text-[#881337]'}`}>
                        {ch?.handle || post.authorHandle} · {post.createdAtLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isAdminUser && !post.isDefault && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleModeratePost(post.id, 'approved')}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t('अप्रूव', 'Approve')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleModeratePost(post.id, 'rejected')}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>{t('रिजेक्ट', 'Reject')}</span>
                        </button>
                      </>
                    )}
                    {canDelete &&
                      (confirmDeleteId === post.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeletePost(post.id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            {t('हाँ, हटाएं', 'Delete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold cursor-pointer"
                          >
                            {t('रद्द', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(post.id)}
                          className="min-w-[36px] min-h-[34px] px-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-400 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('डिलीट', 'Delete')}</span>
                        </button>
                      ))}
                  </div>
                </div>

                {post.mediaType === 'video' && post.mediaUrl && (
                  <div className="rounded-2xl overflow-hidden bg-black border border-white/15">
                    <video
                      src={post.mediaUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-80 object-contain bg-black"
                    />
                  </div>
                )}

                {post.mediaType === 'photo' && post.mediaUrl && (
                  <div className="rounded-2xl overflow-hidden border border-white/15">
                    <img src={post.mediaUrl} alt={post.authorName} className="w-full max-h-80 object-cover" />
                  </div>
                )}

                {(post.textHi || post.textEn) && (
                  <div className="space-y-1">
                    {lang === 'dual' && post.textHi && post.textEn && post.textHi.trim() !== post.textEn.trim() ? (
                      <>
                        <p className={`text-xs sm:text-sm leading-relaxed whitespace-pre-line font-semibold ${darkMode ? 'text-slate-100' : 'text-[#4C0519]'}`}>
                          {post.textHi}
                        </p>
                        <p className={`text-xs leading-relaxed whitespace-pre-line ${darkMode ? 'text-slate-300' : 'text-[#881337]'}`}>
                          {post.textEn}
                        </p>
                      </>
                    ) : (
                      <p className={`text-xs sm:text-sm leading-relaxed whitespace-pre-line ${darkMode ? 'text-slate-100' : 'text-[#4C0519]'}`}>
                        {txt}
                      </p>
                    )}
                  </div>
                )}

                {post.mediaType === 'poll' && post.pollOptions && post.pollOptions.length > 0 && (
                  <div className={`rounded-2xl border p-3 space-y-1.5 ${darkMode ? 'bg-[#0F1722] border-white/10' : 'bg-[#FFF5F7] border-[#FECDD3]'}`}>
                    {post.pollOptions.map((opt) => (
                      <div
                        key={opt.id}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold ${darkMode ? 'bg-[#172230] border-white/10 text-slate-100' : 'bg-white border-[#FECDD3] text-[#4C0519]'}`}
                      >
                        {opt.label}
                      </div>
                    ))}
                  </div>
                )}

                <div className={`flex flex-wrap items-center justify-between gap-2 pt-2 border-t ${darkMode ? 'border-white/10' : 'border-[#FFE4E8]'}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { key: 'heart', icon: Heart, count: post.reactions?.heart ?? 0 },
                        { key: 'like', icon: ThumbsUp, count: post.reactions?.like ?? 0 },
                        { key: 'fire', icon: Flame, count: post.reactions?.fire ?? 0 },
                        { key: 'bolt', icon: Zap, count: post.reactions?.bolt ?? 0 },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => void handleReact(post.id, item.key)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-extrabold flex items-center gap-1 cursor-pointer font-mono-num ${
                            darkMode
                              ? 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-100'
                              : 'bg-[#FFF5F7] hover:bg-[#FFE4E8] border-[#FECDD3] text-[#4C0519]'
                          }`}
                        >
                          <Icon className={`w-3.5 h-3.5 ${darkMode ? 'text-sky-400' : 'text-[#BE123C]'}`} />
                          <span>{item.count}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsPostId((cur) => (cur === post.id ? null : post.id))
                      }
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                        darkMode
                          ? 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-100'
                          : 'bg-[#FFF5F7] hover:bg-[#FFE4E8] border-[#FECDD3] text-[#4C0519]'
                      }`}
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="font-mono-num">{post.comments?.length ?? 0}</span>
                      <span>{t('कमेंट', 'Comment')}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-mono-num font-bold ${darkMode ? 'text-slate-400' : 'text-[#881337]'}`}>
                      <Eye className="w-3.5 h-3.5" />
                      <span>{(post.views ?? 0).toLocaleString('en-IN')}</span>
                    </span>

                    {onForwardPost && (
                      <button
                        type="button"
                        onClick={() =>
                          onForwardPost({
                            sourceLabel: ch?.handle || post.authorHandle,
                            text: txt,
                            mediaType: post.mediaType === 'video' ? 'video' : post.mediaType === 'photo' ? 'photo' : 'text',
                            mediaUrl: post.mediaUrl,
                            originalFileName: post.originalFileName,
                            fileSizeBytes: post.fileSizeBytes,
                          })
                        }
                        className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                          darkMode
                            ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/30 text-emerald-300'
                            : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900'
                        }`}
                      >
                        <Forward className="w-3.5 h-3.5" />
                        <span>{t('फॉरवर्ड', 'Forward')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Comments & Replies Drawer for VajraSetu Post */}
                {(openCommentsPostId === post.id || (post.comments && post.comments.length > 0)) && (
                  <div className={`rounded-2xl border p-3 space-y-2.5 ${darkMode ? 'bg-[#0F1722] border-white/10' : 'bg-[#FFF5F7] border-[#FECDD3]'}`}>
                    {post.comments && post.comments.length > 0 && (
                      <div className="space-y-1.5 max-h-44 overflow-y-auto">
                        {post.comments.map((cm) => (
                          <div
                            key={cm.id}
                            className={`rounded-xl border px-3 py-2 text-xs ${darkMode ? 'bg-[#172230] border-white/10 text-slate-100' : 'bg-white border-[#FECDD3] text-[#4C0519]'}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold">
                                {cm.authorName}{' '}
                                <span className={`font-mono text-[10px] ${darkMode ? 'text-sky-400' : 'text-[#9F1239]'}`}>
                                  {cm.authorHandle}
                                </span>
                              </span>
                              <span className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-[#881337]'}`}>{cm.createdAtLabel}</span>
                            </div>
                            <p className="mt-0.5">{cm.text}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={300}
                        value={commentDrafts[post.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddComment(post.id);
                          }
                        }}
                        placeholder={t(
                          'अपना ओरिजिनल कमेंट लिखें (Hindi + English)...',
                          'Write your original comment...'
                        )}
                        className={`flex-1 h-9 px-3 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 ${inputSurface}`}
                      />
                      <button
                        type="button"
                        onClick={() => void handleAddComment(post.id)}
                        className="h-9 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t('भेजें', 'Send')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
