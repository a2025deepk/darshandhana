import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BarChart3,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Gift,
  Image as ImageIcon,
  IndianRupee,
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
  shagunCoins: number;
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
  shagunCoins: number;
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

const SAMVAD_SYNC_EVENT = 'darshandhana:samvad-state-changed';
const JOINED_CODES_KEY = 'darshandhana_samvad_joined_codes_v1';
const DAILY_CHECKIN_KEY = 'darshandhana_samvad_daily_checkin_v1';
const VOTED_POLLS_KEY = 'darshandhana_samvad_voted_polls_v1';
const HANDLE_KEY = 'darshandhana_samvad_handle_v1';

const MOMENT_GRADIENTS = [
  { label: 'Crimson Gold', css: 'linear-gradient(135deg, #BE123C 0%, #E11D48 52%, #F59E0B 100%)' },
  { label: 'Emerald Dawn', css: 'linear-gradient(135deg, #065F46 0%, #059669 55%, #10B981 100%)' },
  { label: 'Royal Indigo', css: 'linear-gradient(135deg, #312E81 0%, #4F46E5 55%, #0284C7 100%)' },
  { label: 'Saffron Glow', css: 'linear-gradient(135deg, #9A3412 0%, #EA580C 55%, #F59E0B 100%)' },
  { label: 'Deep Velvet', css: 'linear-gradient(135deg, #4C0519 0%, #881337 55%, #7C3AED 100%)' },
];

const CIRCLE_TOPICS = [
  'Career & Jobs',
  'Farming & Village',
  'Original Recipes',
  'Education',
  'Business & Earning',
  'Family & Friends',
  'Health & Yoga',
  'Local News & Help',
];

function emitSamvadSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SAMVAD_SYNC_EVENT));
  }
}

async function fetchSamvadState(): Promise<SamvadState> {
  const res = await fetch('/api/samvad/state', { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load Samvad');
  return (await res.json()) as SamvadState;
}

function getOrCreatePrivateHandle(displayName?: string | null): string {
  if (typeof window === 'undefined') return '@samvad_user';
  const saved = window.localStorage.getItem(HANDLE_KEY);
  if (saved) return saved;
  const base = (displayName || 'mitra')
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
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 1080;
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
            resolve(String(reader.result || ''));
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch {
          resolve(String(reader.result || ''));
        }
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

async function uploadVoiceBlobToServer(msgId: string, blob: Blob): Promise<string> {
  const res = await fetch(`/api/published-media/${encodeURIComponent(msgId)}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    body: blob,
  });
  if (!res.ok) throw new Error('Voice upload failed');
  const data = (await res.json()) as { videoUrl?: string };
  if (!data.videoUrl) throw new Error('Missing audio url');
  return data.videoUrl;
}

function speakHindiMessage(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'hi-IN';
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

interface DarshanSamvadViewProps {
  coins: number;
  onAdjustCoins: (delta: number) => void;
  authUser: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  isOwnerAuthenticated: boolean;
  onSignIn: () => void;
  onToast: (msg: string) => void;
}

export function DarshanSamvadView({
  coins,
  onAdjustCoins,
  authUser,
  isOwnerAuthenticated,
  onSignIn,
  onToast,
}: DarshanSamvadViewProps) {
  const [state, setState] = useState<SamvadState>({ circles: [], messages: [], moments: [] });
  const [loading, setLoading] = useState(true);
  const [subView, setSubView] = useState<'chat' | 'moments' | 'earning'>('chat');
  const [activeCircleId, setActiveCircleId] = useState<string>('circle-jharkhand-jobs');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Privacy-first user identity (never exposes phone number)
  const myHandle = useMemo(
    () => getOrCreatePrivateHandle(authUser?.displayName),
    [authUser?.displayName]
  );
  const myUid = authUser?.uid || 'guest_samvad';
  const myName = authUser?.displayName || 'Darshan Mitra';

  // Private Secret Room join codes saved locally
  const [joinedCodes, setJoinedCodes] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(JOINED_CODES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [joinCodeInput, setJoinCodeInput] = useState('');

  // Create Circle / Secret Room Modal
  const [createCircleOpen, setCreateCircleOpen] = useState(false);
  const [newCircleName, setNewCircleName] = useState('');
  const [newCircleTopic, setNewCircleTopic] = useState(CIRCLE_TOPICS[0]);
  const [newCircleDesc, setNewCircleDesc] = useState('');
  const [newCirclePrivate, setNewCirclePrivate] = useState(false);
  const [circleError, setCircleError] = useState<string | null>(null);

  // Chat Composer State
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

  // Poll Composer State
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [pollOpt3, setPollOpt3] = useState('');

  // Alerts
  const [sendingMsg, setSendingMsg] = useState(false);
  const [copyrightReject, setCopyrightReject] = useState<{ banner: string; reason: string } | null>(
    null
  );
  const [msgNotice, setMsgNotice] = useState<string | null>(null);

  // Voted polls tracker
  const [votedPolls, setVotedPolls] = useState<Record<string, string>>(() => {
    try {
      const raw = window.localStorage.getItem(VOTED_POLLS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  // 24-Hr Moments Composer & Viewer
  const [momentModalOpen, setMomentModalOpen] = useState(false);
  const [momentCaption, setMomentCaption] = useState('');
  const [momentGradientIdx, setMomentGradientIdx] = useState(0);
  const [momentPhotoUrl, setMomentPhotoUrl] = useState('');
  const [momentPhotoName, setMomentPhotoName] = useState('');
  const [momentReject, setMomentReject] = useState<{ banner: string; reason: string } | null>(null);
  const [momentSaving, setMomentSaving] = useState(false);
  const [viewingMoment, setViewingMoment] = useState<SamvadMoment | null>(null);

  // Daily Check-in Bonus
  const todayKey = new Date().toISOString().slice(0, 10);
  const [checkedInToday, setCheckedInToday] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DAILY_CHECKIN_KEY) === todayKey;
    } catch {
      return false;
    }
  });

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const momentPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);

  const reloadState = useCallback(async () => {
    try {
      const data = await fetchSamvadState();
      setState(data);
      setActiveCircleId((prev) =>
        data.circles.some((c) => c.id === prev) ? prev : data.circles[0]?.id || ''
      );
    } catch {
      // keep existing state on transient error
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

  // Visible circles: all public circles + private rooms the user created or joined with code (+ all for Admin)
  const visibleCircles = useMemo(() => {
    return state.circles.filter((c) => {
      if (!c.isPrivate) return true;
      if (isOwnerAuthenticated) return true;
      if (c.hostHandle === myHandle) return true;
      if (c.joinCode && joinedCodes.includes(c.joinCode)) return true;
      return false;
    });
  }, [state.circles, isOwnerAuthenticated, myHandle, joinedCodes]);

  const activeCircle = useMemo(
    () => visibleCircles.find((c) => c.id === activeCircleId) ?? visibleCircles[0] ?? null,
    [visibleCircles, activeCircleId]
  );

  // Messages for active circle: public only sees approved; author sees own pending/rejected; Admin sees all
  const activeCircleMessages = useMemo(() => {
    if (!activeCircle) return [];
    return state.messages.filter((m) => {
      if (m.circleId !== activeCircle.id) return false;
      if (m.status === 'approved') return true;
      if (isOwnerAuthenticated) return true;
      return m.authorUid === myUid || m.authorHandle === myHandle;
    });
  }, [state.messages, activeCircle, isOwnerAuthenticated, myUid, myHandle]);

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

  // Earning Calculations (80% Creator Share on Shagun Tips + 25 Coins per Approved Post/Moment)
  const earningStats = useMemo(() => {
    const myApprovedMsgs = state.messages.filter(
      (m) => m.status === 'approved' && (m.authorUid === myUid || m.authorHandle === myHandle)
    );
    const myApprovedMoments = state.moments.filter(
      (m) => m.status === 'approved' && (m.authorUid === myUid || m.authorHandle === myHandle)
    );
    const tipsFromMsgs = myApprovedMsgs.reduce((acc, m) => acc + (m.shagunCoins || 0), 0);
    const tipsFromMoments = myApprovedMoments.reduce((acc, m) => acc + (m.shagunCoins || 0), 0);
    const totalTipsReceived = tipsFromMsgs + tipsFromMoments;
    const creatorTipShare = Math.round(totalTipsReceived * 0.8);
    const approvalBonus = (myApprovedMsgs.length + myApprovedMoments.length) * 25;
    const totalSamvadCoins = creatorTipShare + approvalBonus;
    const estimatedInr = Number(((coins + totalSamvadCoins) / 10).toFixed(2));
    return {
      approvedCount: myApprovedMsgs.length + myApprovedMoments.length,
      totalTipsReceived,
      creatorTipShare,
      approvalBonus,
      totalSamvadCoins,
      estimatedInr,
    };
  }, [state.messages, state.moments, myUid, myHandle, coins]);

  const handleDailyCheckIn = () => {
    if (checkedInToday) return;
    try {
      window.localStorage.setItem(DAILY_CHECKIN_KEY, todayKey);
    } catch {
      // ignore
    }
    setCheckedInToday(true);
    onAdjustCoins(15);
    onToast('Daily DarshanSamvad Check-in: +15 Coins aapke Wallet me jud gaye!');
  };

  const handleJoinSecretRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCodeInput.trim();
    if (!/^\d{6}$/.test(code)) {
      onToast('Sahi 6-digit Secret Room Code daalein.');
      return;
    }
    const found = state.circles.find((c) => c.isPrivate && c.joinCode === code);
    if (!found) {
      onToast('Is 6-digit code ka koi Secret Room nahi mila.');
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
    onToast(`Secret Room "${found.name}" me safe entry mil gayi!`);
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
        setCircleError(data.error || 'Circle create nahi ho paya.');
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
      setState((prev) => ({ ...prev, circles: [data.circle!, ...prev.circles] }));
      setActiveCircleId(data.circle.id);
      setMobileChatOpen(true);
      setCreateCircleOpen(false);
      setNewCircleName('');
      setNewCircleDesc('');
      setNewCirclePrivate(false);
      emitSamvadSync();
      onToast(
        data.circle.isPrivate
          ? `Private Secret Room ban gaya! Code: ${data.circle.joinCode}`
          : `Naya Circle "${data.circle.name}" ban gaya!`
      );
    } catch {
      setCircleError('Network error: Circle create nahi hua.');
    }
  };

  // Voice Note Live Recording (Original Microphone Audio Only)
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
      onToast('Is browser me live Voice Note recording uplabdh nahi hai.');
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
        stream.getTracks().forEach((t) => t.stop());
        if (blob.size > 0) {
          if (draftAudioPreview.startsWith('blob:')) URL.revokeObjectURL(draftAudioPreview);
          setDraftAudioBlob(blob);
          setDraftAudioPreview(URL.createObjectURL(blob));
          onToast('Original Voice Note record ho gaya! Ab Send dabayein.');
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
      onToast('Voice Note ke liye Microphone permission allow karein.');
    }
  };

  const handlePickChatPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCopyrightReject(null);
    if (!file.type.startsWith('image/')) {
      onToast('Sirf Original Photo (JPG/PNG/WebP) chunein.');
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
      onToast('Photo read nahi ho payi.');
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
        setMsgNotice('Poll ka sawal aur kam se kam 2 options likhein.');
        return;
      }
    } else if (!cleanText && !draftPhotoUrl && !draftAudioBlob) {
      setMsgNotice('Apna original message likhein, voice note record karein ya original photo chunein.');
      return;
    }

    // 1. Safety & Anti-Scam Check
    const safety = checkContentSafety(
      isPoll ? `${pollQuestion} ${pollOpts.map((o) => o.label).join(' ')}` : cleanText
    );
    if (!safety.safe) {
      setMsgNotice(safety.reason || 'Adult ya bharamak message allowed nahi hai.');
      return;
    }

    // 2. Auto Copyright Protection Check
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
          text: isPoll ? pollQuestion.trim() : cleanText,
          mediaType,
          mediaUrl,
          originalFileName: draftPhotoName,
          pollQuestion: isPoll ? pollQuestion.trim() : undefined,
          pollOptions: isPoll ? pollOpts : undefined,
          replyToId: replyingTo?.id,
          replyToPreview: replyingTo
            ? `${replyingTo.authorName}: ${replyingTo.text.slice(0, 65)}`
            : undefined,
          expiresInHours,
          isAdmin: isOwnerAuthenticated,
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
          setMsgNotice(data.error || 'Message send nahi ho paya.');
        }
        return;
      }

      setState((prev) => ({ ...prev, messages: [...prev.messages, data.message!] }));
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
          'Aapka original message Admin Approval ke liye bhej diya gaya hai — Approve hote hi Circle me sabko dikhega aur +25 Coins reward milega!'
        );
        onToast('Admin Approval ke liye bhej diya gaya!');
      } else {
        onToast(
          activeCircle.isPrivate
            ? 'Private Room me message send ho gaya!'
            : 'Message live ho gaya!'
        );
      }
    } catch {
      setMsgNotice('Network error: Message bheja nahi ja saka.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleVotePoll = async (msgId: string, optionId: string) => {
    if (votedPolls[msgId]) {
      onToast('Aap is poll par apna vote de chuke hain.');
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

  const handleSendShagunTip = async (
    targetType: 'message' | 'moment',
    targetId: string,
    amount: number,
    creatorName: string
  ) => {
    if (coins < amount) {
      onToast(`Shagun bhejne ke liye ${amount} Coins chahiye (Aapke paas ${coins} Coins hain).`);
      return;
    }
    onAdjustCoins(-amount);
    try {
      const endpoint =
        targetType === 'message'
          ? `/api/samvad/messages/${encodeURIComponent(targetId)}/tip`
          : `/api/samvad/moments/${encodeURIComponent(targetId)}/tip`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: SamvadMessage;
        moment?: SamvadMoment;
      };
      if (res.ok) {
        if (targetType === 'message' && data.message) {
          setState((prev) => ({
            ...prev,
            messages: prev.messages.map((m) => (m.id === targetId ? data.message! : m)),
          }));
        } else if (targetType === 'moment' && data.moment) {
          setState((prev) => ({
            ...prev,
            moments: prev.moments.map((m) => (m.id === targetId ? data.moment! : m)),
          }));
          setViewingMoment((cur) => (cur && cur.id === targetId ? data.moment! : cur));
        }
        onToast(`${creatorName} ko +${amount} Shagun Coins bhej diye gaye! (80% Creator Earning)`);
      }
    } catch {
      onToast('Shagun tip send nahi ho paya.');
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
            ? 'Samvad Post Approved! Public ko live dikhega.'
            : 'Samvad Post Rejected!'
        );
      }
    } catch {
      onToast('Moderation fail hua.');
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
      setState((prev) => ({ ...prev, messages: prev.messages.filter((m) => m.id !== id) }));
      emitSamvadSync();
      onToast('Message delete kar diya gaya.');
    } catch {
      onToast('Delete fail hua.');
    }
  };

  // 24-Hr Original Moment Photo Pick + Submit
  const handlePickMomentPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMomentReject(null);
    if (!file.type.startsWith('image/')) {
      onToast('Sirf Original Photo chunein.');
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
      onToast('Photo load nahi ho payi.');
    }
    e.target.value = '';
  };

  const handleCreateMoment = async (e: React.FormEvent) => {
    e.preventDefault();
    setMomentReject(null);
    const cleanCaption = momentCaption.trim();
    if (!cleanCaption && !momentPhotoUrl) {
      onToast('Apna original vichar likhein ya original photo chunein.');
      return;
    }
    const safety = checkContentSafety(cleanCaption);
    if (!safety.safe) {
      setMomentReject({
        banner: 'Policy Violation',
        reason: safety.reason || 'Unsafe content allowed nahi hai.',
      });
      return;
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
    setMomentSaving(true);
    try {
      const res = await fetch('/api/samvad/moments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: myName,
          authorHandle: myHandle,
          authorUid: myUid,
          caption: cleanCaption,
          mediaType: momentPhotoUrl ? 'photo' : 'text_card',
          mediaUrl: momentPhotoUrl,
          bgGradient: MOMENT_GRADIENTS[momentGradientIdx].css,
          originalFileName: momentPhotoName,
          isAdmin: isOwnerAuthenticated,
        }),
      });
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
        } else {
          onToast(data.error || 'Moment post nahi ho paya.');
        }
        return;
      }
      setState((prev) => ({ ...prev, moments: [data.moment!, ...prev.moments] }));
      setMomentCaption('');
      setMomentPhotoUrl('');
      setMomentPhotoName('');
      setMomentModalOpen(false);
      emitSamvadSync();
      onToast(
        data.moment.status === 'pending'
          ? '24-Hr Moment Admin Approval ke liye bhej diya gaya! Approve hone par sabko dikhega.'
          : '24-Hr Moment live ho gaya!'
      );
    } catch {
      onToast('Moment post karne me error aaya.');
    } finally {
      setMomentSaving(false);
    }
  };

  const handleOpenMoment = (m: SamvadMoment) => {
    setViewingMoment(m);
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

  return (
    <div className="space-y-5">
      {/* Top DarshanSamvad Workspace Header */}
      <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-xs font-bold text-[#BE123C] flex items-center gap-1.5">
              <MessageCircleHeart className="w-4 h-4 shrink-0" />
              <span>DarshanSamvad · 100% Original &amp; Phone-Number-Free</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#4C0519] text-balance">
              Safe Community Chat, 24-Hr Moments &amp; Creator Shagun Earning
            </h1>
            <p className="text-xs sm:text-sm text-[#6B122B]">
              Aapki Private ID: <strong className="font-mono-num text-[#4C0519]">{myHandle}</strong>{' '}
              <span aria-hidden="true">·</span> Phone Number Kabhi Public Nahi Hoga{' '}
              <span aria-hidden="true">·</span> Auto Copyright Shield Active
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDailyCheckIn}
              disabled={checkedInToday}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                checkedInToday
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                  : 'bg-amber-400 hover:bg-amber-300 text-[#4C0519] shadow-sm'
              }`}
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>{checkedInToday ? 'Daily +15 Claimed' : 'Claim Daily +15 Coins'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMomentModalOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Post 24-Hr Moment</span>
            </button>
          </div>
        </div>

        {/* Segmented Workspace Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#FECDD3]">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FFE4E8] border border-[#FECDD3]">
            {(
              [
                { id: 'chat', label: 'Circles & Secret Rooms', icon: Users },
                { id: 'moments', label: `24-Hr Moments (${approvedMoments.length})`, icon: Sparkles },
                { id: 'earning', label: 'Earning & Shagun Wallet', icon: IndianRupee },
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

          <div className="flex items-center gap-3 text-xs font-bold text-[#4C0519] font-mono-num">
            <span className="inline-flex items-center gap-1">
              <Coins className="w-4 h-4 text-amber-600" />
              {coins} Wallet Coins
            </span>
            <span aria-hidden="true" className="text-[#FDA4AF]">
              ·
            </span>
            <span className="text-emerald-800">
              Samvad Earned: ₹{earningStats.estimatedInr.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </section>

      {/* 24-Hr Original Moments Strip (Always accessible on Chat & Moments views) */}
      {subView !== 'earning' && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
              24-Hr Original Moments — Dekhein &amp; Shagun Coins Bhejein
            </h2>
            <span className="text-xs text-[#881337]">Auto-Expires in 24h</span>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
            {/* Add Your Moment Card */}
            <button
              type="button"
              onClick={() => setMomentModalOpen(true)}
              className="w-36 sm:w-40 shrink-0 rounded-2xl bg-[#FFF5F7] border-2 border-dashed border-[#FDA4AF] hover:border-[#E11D48] p-3.5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors"
            >
              <span className="w-11 h-11 rounded-2xl bg-[#E11D48] text-white flex items-center justify-center shadow-sm">
                <Plus className="w-5 h-5" />
              </span>
              <span className="font-display text-xs font-extrabold text-[#4C0519]">
                Apna Moment Dalein
              </span>
              <span className="text-[11px] text-[#881337]">Original Photo / Text</span>
            </button>

            {approvedMoments.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleOpenMoment(m)}
                style={{ background: m.bgGradient }}
                className="relative w-44 sm:w-48 h-40 shrink-0 rounded-2xl overflow-hidden text-left text-white shadow-sm hover:scale-[1.01] transition-transform cursor-pointer flex flex-col justify-between p-3"
              >
                {m.mediaType === 'photo' && m.mediaUrl && (
                  <img
                    src={m.mediaUrl}
                    alt={m.caption || m.authorName}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/25" />

                <div className="relative z-10 flex items-center justify-between gap-1 text-[11px] font-bold text-white/95">
                  <span className="truncate">{m.authorName}</span>
                  <span className="font-mono-num shrink-0 text-amber-300">
                    +{m.shagunCoins}c
                  </span>
                </div>

                <div className="relative z-10 space-y-1">
                  <p className="text-xs font-semibold leading-snug line-clamp-3 text-white">
                    {m.caption || 'Original Photo Moment'}
                  </p>
                  <div className="text-[10px] text-white/80 font-mono-num">
                    {m.views} views · {m.createdAt}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {myPendingMoments.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                Aapke {myPendingMoments.length} Moment Admin Approval queue me hain (Approve hote hi 24-Hr Moments me sabko dikhenge).
              </span>
            </div>
          )}
        </section>
      )}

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
                Circles &amp; Rooms ({visibleCircles.length})
              </h2>
              <button
                type="button"
                onClick={() => setCreateCircleOpen((v) => !v)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Circle</span>
              </button>
            </div>

            {/* Join Private 6-Digit Secret Room (No Phone Number Needed!) */}
            <form onSubmit={handleJoinSecretRoom} className="flex items-center gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-[#9F1239] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-Digit Secret Room Code"
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-mono-num text-[#4C0519]"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-3.5 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                Join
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
                    Naya Circle ya Private Secret Room Banayein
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
                  placeholder="Circle / Room ka naam (e.g. Ranchi Parivar)"
                  className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs text-[#4C0519]"
                />

                <select
                  value={newCircleTopic}
                  onChange={(e) => setNewCircleTopic(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                >
                  {CIRCLE_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={newCircleDesc}
                  onChange={(e) => setNewCircleDesc(e.target.value)}
                  placeholder="Chhota description likhein..."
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
                    Private Secret Room banayein (6-digit Code milega — sirf parivar/dost join kar payenge)
                  </span>
                </label>

                {circleError && <p className="text-xs font-bold text-red-700">{circleError}</p>}

                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
                >
                  {newCirclePrivate ? 'Create Private Secret Room' : 'Create Public Circle'}
                </button>
              </form>
            )}

            {/* Circle List */}
            <div className="divide-y divide-[#FFE4E8] rounded-2xl bg-white border border-[#FECDD3] overflow-hidden">
              {loading ? (
                <div className="p-4 text-xs text-[#881337]">Circles load ho rahe hain...</div>
              ) : (
                visibleCircles.map((circle) => {
                  const selected = activeCircle?.id === circle.id;
                  const count = state.messages.filter(
                    (m) => m.circleId === circle.id && m.status === 'approved'
                  ).length;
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
                          {circle.name}
                        </div>
                        <div className="text-[11px] text-[#881337] mt-0.5 truncate">
                          {circle.isPrivate
                            ? `Private Code: ${circle.joinCode}`
                            : `${circle.topic} · ${circle.memberCount.toLocaleString('en-IN')} members`}
                        </div>
                        <div className="text-[11px] text-[#6B122B] font-mono-num mt-0.5">
                          {count} live posts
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
                {/* Active Circle Header */}
                <div className="p-4 bg-white border-b border-[#FECDD3] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
                      aria-label="Back to circles"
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
                        {activeCircle.name}
                      </h2>
                      <p className="text-xs text-[#881337] truncate">
                        {activeCircle.isPrivate
                          ? `Private Secret Room · Code ${activeCircle.joinCode}`
                          : `${activeCircle.topic} · ${activeCircle.memberCount.toLocaleString('en-IN')} members · Admin Moderated`}
                      </p>
                    </div>
                  </div>

                  {activeCircle.isPrivate && activeCircle.joinCode && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeCircle.joinCode!).catch(() => {});
                        onToast(`Secret Room Code ${activeCircle.joinCode} copy ho gaya!`);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="font-mono-num">Code: {activeCircle.joinCode}</span>
                    </button>
                  )}
                </div>

                {/* Pinned Important Notice Bar */}
                {pinnedMessages.length > 0 && (
                  <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-xs text-amber-950">
                    <Pin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span className="truncate font-semibold">
                      Pinned: {pinnedMessages[0].text}
                    </span>
                  </div>
                )}

                {/* Chat Message List */}
                <div className="p-4 space-y-3.5 max-h-[540px] overflow-y-auto">
                  {activeCircleMessages.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-[#FECDD3] p-5 text-center text-xs sm:text-sm text-[#881337]">
                      Is Circle me pehla Original Message, Voice Note, Photo ya Poll share karein!
                    </div>
                  ) : (
                    activeCircleMessages.map((msg) => {
                      const isMine = msg.authorUid === myUid || msg.authorHandle === myHandle;
                      const totalPollVotes = (msg.pollOptions || []).reduce(
                        (acc, o) => acc + o.votes,
                        0
                      );
                      const myVote = votedPolls[msg.id];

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
                          {/* Clean Unboxed Header Metadata */}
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
                                    Auto-Delete {msg.expiresInHours}h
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
                                      ? 'Waiting Admin Approval'
                                      : `Rejected (${msg.rejectionReason || 'Policy'})`}
                                  </span>
                                </>
                              )}
                            </div>

                            {msg.shagunCoins > 0 && (
                              <span className="text-xs font-extrabold text-emerald-800 font-mono-num">
                                Shagun Earned: +{msg.shagunCoins} Coins
                              </span>
                            )}
                          </div>

                          {/* Quoted Reply Reference */}
                          {msg.replyToPreview && (
                            <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] px-3 py-1.5 text-[11px] text-[#6B122B] truncate">
                              Replying to {msg.replyToPreview}
                            </div>
                          )}

                          {/* Main Message Text */}
                          {msg.mediaType !== 'poll' && msg.text && (
                            <p className="text-sm text-[#4C0519] leading-relaxed whitespace-pre-wrap">
                              {msg.text}
                            </p>
                          )}

                          {/* Original Photo */}
                          {msg.mediaType === 'photo' && msg.mediaUrl && (
                            <img
                              src={msg.mediaUrl}
                              alt="Original Samvad photo"
                              referrerPolicy="no-referrer"
                              className="w-full max-h-72 object-contain rounded-xl bg-black/5 border border-[#FECDD3]"
                            />
                          )}

                          {/* Original Voice Note */}
                          {msg.mediaType === 'audio' && msg.mediaUrl && (
                            <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-2.5">
                              <div className="text-[11px] font-bold text-[#881337] mb-1">
                                Original Voice Note
                              </div>
                              <audio src={msg.mediaUrl} controls className="w-full h-9" />
                            </div>
                          )}

                          {/* Interactive Poll */}
                          {msg.mediaType === 'poll' && msg.pollOptions && (
                            <div className="space-y-2">
                              <div className="font-display text-sm font-extrabold text-[#4C0519]">
                                {msg.pollQuestion || msg.text}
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
                                        <span>{opt.label}</span>
                                        <span className="font-mono-num text-[#881337]">
                                          {pct}% ({opt.votes})
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="text-[11px] text-[#881337] font-mono-num">
                                Total Votes: {totalPollVotes}
                              </div>
                            </div>
                          )}

                          {/* Interactive Action Bar: Reactions, Hindi Suno, Reply, Shagun Tip & Admin Approve/Reject */}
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

                              {msg.text && (
                                <button
                                  type="button"
                                  onClick={() => speakHindiMessage(msg.text)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#FFE4E8] border border-[#FECDD3] text-xs font-bold text-[#881337] flex items-center gap-1 cursor-pointer"
                                  title="Hindi me sunein"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>Suno</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setReplyingTo(msg)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#FFE4E8] border border-[#FECDD3] text-xs font-bold text-[#881337] flex items-center gap-1 cursor-pointer"
                              >
                                <Reply className="w-3.5 h-3.5" />
                                <span>Reply</span>
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {msg.status === 'approved' && !isMine && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleSendShagunTip('message', msg.id, 5, msg.authorName)
                                  }
                                  className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                                >
                                  <Coins className="w-3.5 h-3.5" />
                                  <span>Shagun +5</span>
                                </button>
                              )}

                              {isOwnerAuthenticated && msg.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleModerateMsg(msg.id, 'approved')}
                                    className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleModerateMsg(msg.id, 'rejected')}
                                    className="min-h-[34px] px-3 py-1 rounded-lg bg-red-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                </>
                              )}

                              {isOwnerAuthenticated && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePin(msg.id)}
                                    className="min-h-[34px] px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
                                    title="Pin message"
                                  >
                                    <Pin className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteMsg(msg.id)}
                                    className="min-h-[34px] px-2 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                                    title="Delete message"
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
                  {/* Mandatory Original Content Warning */}
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] font-bold text-amber-950 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{ORIGINAL_UPLOAD_WARNING}</span>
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
                        Replying to <strong>{replyingTo.authorName}</strong>: {replyingTo.text}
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

                  {/* Tool Bar: Voice Note, Original Photo, Poll, Auto-Delete Timer */}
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
                          <span className="font-mono-num">Stop ({voiceSec}s)</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5 text-[#E11D48]" />
                          <span>Voice Note</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] hover:bg-[#FFE4E8] text-xs font-extrabold text-[#4C0519] flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#E11D48]" />
                      <span>Original Photo</span>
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
                      onClick={() =>
                        setComposerMode((m) => (m === 'poll' ? 'text' : 'poll'))
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                        composerMode === 'poll'
                          ? 'bg-[#4C0519] text-white'
                          : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#4C0519] hover:bg-[#FFE4E8]'
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Poll</span>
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
                          ? 'Timer: Off'
                          : `Disappear: ${expiresInHours}h`}
                      </span>
                    </button>
                  </div>

                  {/* Preview of Attached Original Photo / Voice Note */}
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
                        placeholder="Poll ka sawal likhein..."
                        className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519]"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={pollOpt1}
                          onChange={(e) => setPollOpt1(e.target.value)}
                          placeholder="Option 1 *"
                          className="h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                        />
                        <input
                          type="text"
                          value={pollOpt2}
                          onChange={(e) => setPollOpt2(e.target.value)}
                          placeholder="Option 2 *"
                          className="h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519]"
                        />
                        <input
                          type="text"
                          value={pollOpt3}
                          onChange={(e) => setPollOpt3(e.target.value)}
                          placeholder="Option 3 (Optional)"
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
                        placeholder="Apna Original message likhein (bina phone number share kiye)..."
                        className="flex-1 h-11 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      />
                      <button
                        type="submit"
                        disabled={sendingMsg}
                        className="h-11 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{sendingMsg ? 'Sending...' : 'Send'}</span>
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
                        <span>Post Poll</span>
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
                24-Hr Original Moments Gallery
              </h2>
              <p className="text-xs text-[#881337]">
                Status se advance: Apna original vichar ya photo share karein, Admin Approve hote hi public dekh sakegi aur Shagun Coins gift karegi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMomentModalOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Original Moment</span>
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
                      alt={m.caption || m.authorName}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                  <p className="relative z-10 text-sm font-bold leading-snug line-clamp-4">
                    {m.caption}
                  </p>
                </button>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-xs font-extrabold text-[#4C0519] truncate">
                      {m.authorName}
                    </div>
                    <div className="text-[11px] text-[#881337] font-mono-num">
                      {m.views} views · +{m.shagunCoins} Shagun Coins
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleSendShagunTip('moment', m.id, 10, m.authorName)
                    }
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>+10</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VIEW 3: CREATOR & PUBLIC EARNING HUB */}
      {subView === 'earning' && (
        <section className="space-y-4">
          <div className="rounded-3xl bg-gradient-to-br from-[#4C0519] via-[#881337] to-[#BE123C] text-white p-5 sm:p-6 shadow-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Private Earning Wallet (Sirf Aapko aur Owner ko dikhega)</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold mt-1">
                  Estimated Balance: ₹{earningStats.estimatedInr.toLocaleString('en-IN')}
                </h2>
                <p className="text-xs text-rose-100 mt-0.5">
                  100 Coins = ₹10 · Shagun Appreciation ka 80% seedha Creator ko aur 20% App Safety Pool ko jata hai.
                </p>
              </div>
              {!authUser && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#881337] text-xs font-extrabold cursor-pointer"
                >
                  Google Login se Wallet Save Karein
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/15">
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-[11px] text-rose-200">Wallet Coins</div>
                <div className="font-mono-num text-xl font-extrabold mt-0.5">{coins}</div>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-[11px] text-rose-200">Approved Original Posts</div>
                <div className="font-mono-num text-xl font-extrabold mt-0.5">
                  {earningStats.approvedCount}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-[11px] text-rose-200">Approval Bonus</div>
                <div className="font-mono-num text-xl font-extrabold mt-0.5">
                  +{earningStats.approvalBonus}c
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-[11px] text-rose-200">Shagun Received (80%)</div>
                <div className="font-mono-num text-xl font-extrabold mt-0.5">
                  +{earningStats.creatorTipShare}c
                </div>
              </div>
            </div>
          </div>

          {/* 4 Safe, Copyright-Free Ways Public & App Owner Earn */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                num: '01.',
                title: 'Original Posts & 24-Hr Moments (+25 Coins)',
                desc: 'Har approved original post, recipe, padhai notes ya 24-Hr Moment par Creator ko +25 Coins reward milta hai. Copied content auto-reject hota hai.',
              },
              {
                num: '02.',
                title: 'Shagun Coin Appreciation (80% Creator / 20% App)',
                desc: 'Public ko aapki jankari ya post pasand aaye to wo +5 ya +10 Shagun Coins bhej sakte hain — isse Creator aur App Owner dono ki safe earning hoti hai.',
              },
              {
                num: '03.',
                title: 'Private Secret Rooms (Zero Phone Number Leak)',
                desc: 'Parivar, doston ya coaching students ke liye 6-digit code wala Secret Room banayein — WhatsApp se zyada surakshit, bina personal mobile number dikhaye.',
              },
              {
                num: '04.',
                title: 'Verified Circle Host & Local Vyapar Tie-In',
                desc: 'Apna active Topic Circle banayein aur grow karein — 1,000+ views & regular helpful posts par Direct Earning aur Monthly Giveaway me shamil hon.',
              },
            ].map((card) => (
              <div
                key={card.num}
                className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 space-y-1.5"
              >
                <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
                  {card.num} {card.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#6B122B] leading-relaxed">{card.desc}</p>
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
            className="w-full max-w-md rounded-3xl bg-white border border-[#FECDD3] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#4C0519]">
                Post 24-Hr Original Moment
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
              {ORIGINAL_UPLOAD_WARNING}
            </div>

            {/* Live Preview Card */}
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
              <p className="relative z-10 text-sm font-bold leading-snug">
                {momentCaption.trim() || 'Aapka original vichar ya photo caption yahan dikhega...'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2">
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
                <span>{momentPhotoUrl ? 'Change Photo' : 'Original Photo'}</span>
              </button>
              <input
                ref={momentPhotoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickMomentPhoto(e)}
                className="hidden"
              />
            </div>

            <textarea
              rows={3}
              value={momentCaption}
              onChange={(e) => {
                setMomentCaption(e.target.value);
                if (momentReject) setMomentReject(null);
              }}
              placeholder="Apna original suvichar, update ya photo caption likhein..."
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
              className="w-full h-12 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm font-extrabold cursor-pointer"
            >
              {momentSaving
                ? 'Scanning & Sending...'
                : isOwnerAuthenticated
                  ? 'Publish 24-Hr Moment'
                  : 'Send Moment for Admin Approval'}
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
                alt={viewingMoment.caption || viewingMoment.authorName}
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
                aria-label="Close moment"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative z-10 space-y-4">
              <p className="font-display text-lg sm:text-xl font-extrabold leading-snug">
                {viewingMoment.caption}
              </p>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/20">
                <div className="text-xs font-mono-num text-white/90">
                  {viewingMoment.views} views · +{viewingMoment.shagunCoins} Coins
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleSendShagunTip(
                        'moment',
                        viewingMoment.id,
                        5,
                        viewingMoment.authorName
                      )
                    }
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#4C0519] text-xs font-extrabold cursor-pointer"
                  >
                    Shagun +5
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleSendShagunTip(
                        'moment',
                        viewingMoment.id,
                        10,
                        viewingMoment.authorName
                      )
                    }
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    +10 Coins
                  </button>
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
 * Allows Admin to Approve / Reject Pending Public Messages and 24-Hr Moments.
 */
export function AdminSamvadModerationCard({ onToast }: { onToast?: (msg: string) => void }) {
  const [state, setState] = useState<SamvadState>({ circles: [], messages: [], moments: [] });

  const reload = useCallback(async () => {
    try {
      setState(await fetchSamvadState());
    } catch {
      // ignore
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
      onToast?.(status === 'approved' ? 'Samvad Message Approved!' : 'Samvad Message Rejected!');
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
      onToast?.(status === 'approved' ? '24-Hr Moment Approved!' : '24-Hr Moment Rejected!');
    }
  };

  return (
    <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 sm:p-5 space-y-4">
      <div>
        <div className="text-xs font-bold text-[#BE123C] flex items-center gap-1.5">
          <MessageCircleHeart className="w-4 h-4" />
          <span>DarshanSamvad Moderation Queue</span>
        </div>
        <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
          Pending Public Posts ({pendingMessages.length}) · Pending 24-Hr Moments ({pendingMoments.length})
        </h2>
      </div>

      {pendingMessages.length === 0 && pendingMoments.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
          Abhi DarshanSamvad me koi pending post ya moment nahi hai.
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
                {m.createdAt} · Circle Post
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
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  onClick={() => void moderateMessage(m.id, 'rejected')}
                  className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Reject</span>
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
                {m.createdAt} · 24-Hr Moment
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
                  <span>Approve Moment</span>
                </button>
                <button
                  type="button"
                  onClick={() => void moderateMoment(m.id, 'rejected')}
                  className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
