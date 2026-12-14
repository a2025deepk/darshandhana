import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileWarning,
  Image as ImageIcon,
  Megaphone,
  MessageSquareText,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  auditUploadForCopyright,
  BlockedCopyrightLogEntry,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  loadBlockedCopyrightLog,
  ORIGINAL_UPLOAD_WARNING,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';

export type ChannelUpdateStatus = 'pending' | 'approved' | 'rejected';

export interface ChannelUpdateItem {
  id: string;
  channelHandle: string;
  channelName: string;
  authorName: string;
  authorUid: string;
  authorEmail?: string;
  message: string;
  mediaType: 'text' | 'photo' | 'video';
  mediaUrl?: string;
  originalFileName?: string;
  status: ChannelUpdateStatus;
  rejectionReason?: string;
  reactions: {
    heart: number;
    like: number;
    fire: number;
    namaste: number;
  };
  createdAt: string;
  createdAtMs: number;
  moderatedAt?: string;
}

const LOCAL_UPDATES_KEY = 'darshandhana_channel_updates_v1';
const UPDATES_SYNC_EVENT = 'darshandhana:channel-updates-changed';
const ADMIN_REJECT_REASONS = [
  COPYRIGHT_REJECT_BANNER,
  'Copied / WhatsApp ya YouTube Forwarded Content',
  'Not Original Photo / Video',
  'Spam / Policy Violation',
];

function readCachedUpdates(): ChannelUpdateItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_UPDATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChannelUpdateItem[]) : [];
  } catch {
    return [];
  }
}

function writeCachedUpdates(items: ChannelUpdateItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const compact = items.slice(0, 120).map((u) => ({
      ...u,
      mediaUrl: u.mediaUrl?.startsWith('blob:') ? '' : u.mediaUrl,
    }));
    window.localStorage.setItem(LOCAL_UPDATES_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota issues
  }
}

function broadcastUpdatesChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(UPDATES_SYNC_EVENT));
  }
}

async function fetchUpdatesFromServer(channelHandle?: string): Promise<ChannelUpdateItem[]> {
  try {
    const qs = channelHandle ? `?channelHandle=${encodeURIComponent(channelHandle)}` : '';
    const res = await fetch(`/api/channel-updates${qs}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('fetch failed');
    const data = (await res.json()) as { updates?: ChannelUpdateItem[] };
    const serverItems = Array.isArray(data.updates) ? data.updates : [];
    if (!channelHandle) {
      writeCachedUpdates(serverItems);
    } else {
      const cached = readCachedUpdates();
      const others = cached.filter(
        (c) => c.channelHandle.toLowerCase() !== channelHandle.toLowerCase()
      );
      writeCachedUpdates([...serverItems, ...others]);
    }
    return serverItems;
  } catch {
    const cached = readCachedUpdates();
    if (!channelHandle) return cached;
    return cached.filter(
      (c) => c.channelHandle.toLowerCase() === channelHandle.toLowerCase()
    );
  }
}

function compressOriginalPhoto(file: File): Promise<string> {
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
      img.onerror = () => reject(new Error('Invalid photo file'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Could not read photo file'));
    reader.readAsDataURL(file);
  });
}

async function uploadOriginalVideoToServer(updateId: string, file: File): Promise<string> {
  const mime =
    file.type && file.type.startsWith('video/')
      ? file.type
      : /\.webm$/i.test(file.name)
        ? 'video/webm'
        : /\.mov$/i.test(file.name)
          ? 'video/quicktime'
          : 'video/mp4';

  const res = await fetch(`/api/published-media/${encodeURIComponent(updateId)}`, {
    method: 'POST',
    headers: { 'Content-Type': mime },
    body: file,
  });
  if (!res.ok) {
    throw new Error('Video upload failed');
  }
  const data = (await res.json()) as { videoUrl?: string };
  if (!data.videoUrl) throw new Error('Missing uploaded video URL');
  return data.videoUrl;
}

interface ChannelUpdatesSectionProps {
  channelHandle: string;
  channelName: string;
  channelAvatarBg: string;
  channelAvatarInitials: string;
  authUser: {
    uid: string;
    displayName: string | null;
    email: string | null;
  } | null;
  isOwnerAuthenticated: boolean;
  onToast?: (msg: string) => void;
}

export function ChannelUpdatesSection({
  channelHandle,
  channelName,
  channelAvatarBg,
  channelAvatarInitials,
  authUser,
  isOwnerAuthenticated,
  onToast,
}: ChannelUpdatesSectionProps) {
  const [updates, setUpdates] = useState<ChannelUpdateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(true);

  const [mediaType, setMediaType] = useState<'text' | 'photo' | 'video'>('text');
  const [message, setMessage] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('');
  const [pickedFileName, setPickedFileName] = useState<string>('');
  const [originalConfirmed, setOriginalConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [scanningFile, setScanningFile] = useState(false);
  const [copyrightRejectError, setCopyrightRejectError] = useState<{
    banner: string;
    reason: string;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingSuccessMsg, setPendingSuccessMsg] = useState<string | null>(null);

  const [adminRejectReason, setAdminRejectReason] = useState(ADMIN_REJECT_REASONS[0]);
  const [blockedLog, setBlockedLog] = useState<BlockedCopyrightLogEntry[]>([]);
  const [showBlockedLog, setShowBlockedLog] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const loadUpdates = useCallback(async () => {
    const list = await fetchUpdatesFromServer(channelHandle);
    setUpdates(list);
    setBlockedLog(loadBlockedCopyrightLog());
    setLoading(false);
  }, [channelHandle]);

  useEffect(() => {
    setLoading(true);
    void loadUpdates();
  }, [loadUpdates]);

  useEffect(() => {
    const onSync = () => {
      void loadUpdates();
    };
    window.addEventListener(UPDATES_SYNC_EVENT, onSync);
    return () => window.removeEventListener(UPDATES_SYNC_EVENT, onSync);
  }, [loadUpdates]);

  const clearMediaSelection = () => {
    if (videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setPhotoPreviewUrl('');
    setVideoFile(null);
    setVideoPreviewUrl('');
    setPickedFileName('');
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCopyrightRejectError(null);
    setFormError(null);
    setPendingSuccessMsg(null);

    if (!file.type.startsWith('image/')) {
      setFormError('Sirf Original Photo (JPG, PNG, WebP) chunein.');
      e.target.value = '';
      return;
    }

    setScanningFile(true);
    const audit = await inspectFileForCopyright(file);
    setScanningFile(false);

    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle,
        fileName: file.name,
        snippet: message.slice(0, 80) || file.name,
        reason: audit.reason,
      });
      setBlockedLog(loadBlockedCopyrightLog());
      setCopyrightRejectError({ banner: audit.banner, reason: audit.reason });
      clearMediaSelection();
      onToast?.(COPYRIGHT_REJECT_BANNER);
      return;
    }

    try {
      const compressed = await compressOriginalPhoto(file);
      clearMediaSelection();
      setMediaType('photo');
      setPhotoPreviewUrl(compressed);
      setPickedFileName(file.name);
    } catch {
      setFormError('Photo load nahi ho paya. Dusri original photo chunein.');
    }
    e.target.value = '';
  };

  const handlePickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCopyrightRejectError(null);
    setFormError(null);
    setPendingSuccessMsg(null);

    const isVid =
      file.type.startsWith('video/') ||
      /\.(mp4|webm|mov|m4v|3gp|mkv)$/i.test(file.name);
    if (!isVid) {
      setFormError('Sirf Original Video file (MP4, WebM, MOV) chunein.');
      e.target.value = '';
      return;
    }

    if (file.size > 120 * 1024 * 1024) {
      setFormError('Channel Update video 120 MB se chhota hona chahiye.');
      e.target.value = '';
      return;
    }

    setScanningFile(true);
    const audit = await inspectFileForCopyright(file);
    setScanningFile(false);

    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle,
        fileName: file.name,
        snippet: message.slice(0, 80) || file.name,
        reason: audit.reason,
      });
      setBlockedLog(loadBlockedCopyrightLog());
      setCopyrightRejectError({ banner: audit.banner, reason: audit.reason });
      clearMediaSelection();
      onToast?.(COPYRIGHT_REJECT_BANNER);
      return;
    }

    clearMediaSelection();
    setMediaType('video');
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setPickedFileName(file.name);
    e.target.value = '';
  };

  const handleSubmitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCopyrightRejectError(null);
    setFormError(null);
    setPendingSuccessMsg(null);

    const cleanMessage = message.trim();
    if (!cleanMessage && !photoPreviewUrl && !videoFile) {
      setFormError('Apna Original Message likhein ya Original Photo / Video chunein.');
      return;
    }

    if (!originalConfirmed) {
      setFormError(
        'Pehle confirm karein ki yeh 100% aapka apna Original content hai (copy kiya hua nahi hai).'
      );
      return;
    }

    // 1. Client-side Auto Copyright Check on message + filename
    const textAudit = auditUploadForCopyright({
      textParts: [cleanMessage],
      fileName: pickedFileName,
    });
    if (!textAudit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle,
        fileName: pickedFileName || undefined,
        snippet: cleanMessage.slice(0, 100) || pickedFileName,
        reason: textAudit.reason,
      });
      setBlockedLog(loadBlockedCopyrightLog());
      setCopyrightRejectError({ banner: textAudit.banner, reason: textAudit.reason });
      onToast?.(COPYRIGHT_REJECT_BANNER);
      return;
    }

    // 2. Re-verify attached video file bytes before upload
    if (videoFile) {
      const fileAudit = await inspectFileForCopyright(videoFile);
      if (!fileAudit.allowed) {
        recordBlockedCopyrightAttempt({
          source: 'channel_update',
          channelHandle,
          fileName: videoFile.name,
          snippet: cleanMessage.slice(0, 100) || videoFile.name,
          reason: fileAudit.reason,
        });
        setBlockedLog(loadBlockedCopyrightLog());
        setCopyrightRejectError({ banner: fileAudit.banner, reason: fileAudit.reason });
        clearMediaSelection();
        onToast?.(COPYRIGHT_REJECT_BANNER);
        return;
      }
    }

    setSubmitting(true);
    try {
      const updateId = `upd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let finalMediaType: 'text' | 'photo' | 'video' = 'text';
      let finalMediaUrl = '';

      if (photoPreviewUrl) {
        finalMediaType = 'photo';
        finalMediaUrl = photoPreviewUrl;
      } else if (videoFile) {
        finalMediaType = 'video';
        finalMediaUrl = await uploadOriginalVideoToServer(updateId, videoFile);
      }

      const payload = {
        id: updateId,
        channelHandle,
        channelName,
        authorName: authUser?.displayName || channelName || 'Channel Creator',
        authorUid: authUser?.uid || 'guest_uploader',
        authorEmail: authUser?.email || '',
        message: cleanMessage,
        mediaType: finalMediaType,
        mediaUrl: finalMediaUrl,
        originalFileName: pickedFileName,
      };

      const res = await fetch('/api/channel-updates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        update?: ChannelUpdateItem;
        error?: string;
        reason?: string;
      };

      if (!res.ok || !data.ok || !data.update) {
        if (data.error === COPYRIGHT_REJECT_BANNER) {
          recordBlockedCopyrightAttempt({
            source: 'channel_update',
            channelHandle,
            fileName: pickedFileName || undefined,
            snippet: cleanMessage.slice(0, 100) || pickedFileName,
            reason: data.reason || ORIGINAL_UPLOAD_WARNING,
          });
          setBlockedLog(loadBlockedCopyrightLog());
          setCopyrightRejectError({
            banner: COPYRIGHT_REJECT_BANNER,
            reason: data.reason || ORIGINAL_UPLOAD_WARNING,
          });
          onToast?.(COPYRIGHT_REJECT_BANNER);
        } else {
          setFormError(data.error || 'Upload submit nahi ho paya. Dobara koshish karein.');
        }
        return;
      }

      setUpdates((prev) => [data.update!, ...prev.filter((u) => u.id !== data.update!.id)]);
      const allCached = readCachedUpdates();
      writeCachedUpdates([data.update, ...allCached.filter((u) => u.id !== data.update!.id)]);
      broadcastUpdatesChanged();

      setMessage('');
      clearMediaSelection();
      setMediaType('text');
      setOriginalConfirmed(false);
      setPendingSuccessMsg(
        'Aapka Original Update Admin Approval ke liye bhej diya gaya hai! Seedha public ko nahi dikhega — Admin Approve karega tabhi Channel me live hoga.'
      );
      onToast?.('Admin Approval ke liye bhej diya gaya!');
    } catch {
      setFormError('Network error: Upload bheja nahi ja saka.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleModerate = async (
    id: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) => {
    try {
      const res = await fetch(`/api/channel-updates/${encodeURIComponent(id)}/moderate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, rejectionReason: reason }),
      });
      const data = (await res.json()) as { ok?: boolean; update?: ChannelUpdateItem };
      if (res.ok && data.update) {
        setUpdates((prev) => prev.map((u) => (u.id === id ? data.update! : u)));
        const allCached = readCachedUpdates();
        writeCachedUpdates(allCached.map((u) => (u.id === id ? data.update! : u)));
        broadcastUpdatesChanged();
        onToast?.(
          status === 'approved'
            ? 'Channel Update Approved! Ab yeh Public ko dikhega.'
            : 'Channel Update Rejected!'
        );
      }
    } catch {
      onToast?.('Moderation update fail ho gaya.');
    }
  };

  const handleDeleteUpdate = async (id: string) => {
    try {
      await fetch(`/api/channel-updates/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setUpdates((prev) => prev.filter((u) => u.id !== id));
      writeCachedUpdates(readCachedUpdates().filter((u) => u.id !== id));
      broadcastUpdatesChanged();
      onToast?.('Channel Update delete kar diya gaya.');
    } catch {
      onToast?.('Delete nahi ho paya.');
    }
  };

  const handleReact = async (
    id: string,
    reaction: 'heart' | 'like' | 'fire' | 'namaste'
  ) => {
    setUpdates((prev) =>
      prev.map((u) =>
        u.id === id
          ? {
              ...u,
              reactions: {
                ...u.reactions,
                [reaction]: (u.reactions?.[reaction] ?? 0) + 1,
              },
            }
          : u
      )
    );
    try {
      const res = await fetch(`/api/channel-updates/${encodeURIComponent(id)}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction }),
      });
      const data = (await res.json()) as { ok?: boolean; update?: ChannelUpdateItem };
      if (res.ok && data.update) {
        setUpdates((prev) => prev.map((u) => (u.id === id ? data.update! : u)));
      }
    } catch {
      // Optimistic count already updated
    }
  };

  const approvedUpdates = updates.filter((u) => u.status === 'approved');
  const pendingUpdates = updates.filter((u) => u.status === 'pending');
  const currentUid = authUser?.uid || 'guest_uploader';
  const myNonPublicUpdates = updates.filter(
    (u) => u.status !== 'approved' && (u.authorUid === currentUid || isOwnerAuthenticated)
  );

  return (
    <section className="rounded-3xl bg-[#FFF5F7]/95 border-2 border-[#FDA4AF] p-4 sm:p-5 shadow-sm space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E11D48] to-[#9F1239] text-white flex items-center justify-center shadow-sm shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519]">
                Channel Updates
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold">
                <ShieldCheck className="w-3 h-3" />
                Auto Copyright Shield
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[#881337]">
              Original Photo, Video aur Message · Pehle Admin Approval, phir Public Channel me Live
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
        >
          {composerOpen ? 'Hide Upload Box' : '+ Upload Original Update'}
        </button>
      </div>

      {/* Upload Composer with Mandatory Original Content Warning & Auto Copyright Shield */}
      {composerOpen && (
        <form
          onSubmit={handleSubmitUpdate}
          className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-3.5 shadow-sm"
        >
          {/* Mandatory Warning Notice on Every Upload */}
          <div className="rounded-xl bg-amber-50 border-2 border-amber-400 px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-display text-xs sm:text-sm font-extrabold text-amber-950">
                {ORIGINAL_UPLOAD_WARNING}
              </div>
              <p className="text-[11px] text-amber-900 mt-0.5">
                WhatsApp, YouTube, Instagram, Movie, Song ya kisi aur ka copy kiya hua Photo/Video system khud se Reject kar dega. Har clean upload pehle Admin ke paas jayega.
              </p>
            </div>
          </div>

          {/* Media Type Picker: Message | Original Photo | Original Video */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                clearMediaSelection();
                setMediaType('text');
              }}
              className={`py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                mediaType === 'text'
                  ? 'bg-[#4C0519] text-white border-[#4C0519]'
                  : 'bg-[#FFF5F7] text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span>Original Message</span>
            </button>

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className={`py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                mediaType === 'photo' && photoPreviewUrl
                  ? 'bg-[#E11D48] text-white border-[#E11D48]'
                  : 'bg-[#FFF5F7] text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Original Photo</span>
            </button>

            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className={`py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                mediaType === 'video' && videoFile
                  ? 'bg-[#E11D48] text-white border-[#E11D48]'
                  : 'bg-[#FFF5F7] text-[#881337] border-[#FECDD3] hover:bg-[#FFE4E8]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Original Video</span>
            </button>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePickPhoto(e)}
            className="hidden"
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            onChange={(e) => void handlePickVideo(e)}
            className="hidden"
          />

          {scanningFile && (
            <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs font-bold text-sky-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 animate-pulse text-sky-700" />
              <span>Auto Copyright Protection file scan kar raha hai...</span>
            </div>
          )}

          {/* Selected Original Photo / Video Preview */}
          {photoPreviewUrl && (
            <div className="relative rounded-2xl overflow-hidden border border-[#FECDD3] bg-[#FFF5F7]">
              <img
                src={photoPreviewUrl}
                alt="Original upload preview"
                className="w-full max-h-60 object-contain bg-black/5"
              />
              <button
                type="button"
                onClick={clearMediaSelection}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                aria-label="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="px-3 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 border-t border-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="truncate">Original Photo Scan Passed: {pickedFileName}</span>
              </div>
            </div>
          )}

          {videoPreviewUrl && videoFile && (
            <div className="relative rounded-2xl overflow-hidden border border-[#FECDD3] bg-black">
              <video
                src={videoPreviewUrl}
                controls
                playsInline
                className="w-full max-h-60 object-contain"
              />
              <button
                type="button"
                onClick={clearMediaSelection}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                aria-label="Remove video"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="px-3 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="truncate">Original Video Scan Passed: {pickedFileName}</span>
              </div>
            </div>
          )}

          {/* Message / Caption Input */}
          <div>
            <label className="block text-xs font-bold text-[#881337] mb-1">
              Original Message / Update Caption
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (copyrightRejectError) setCopyrightRejectError(null);
              }}
              placeholder="Apna original update, announcement ya photo/video ka caption likhein..."
              className="w-full p-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
            />
          </div>

          {/* Mandatory 100% Original Content Declaration Checkbox */}
          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] cursor-pointer">
            <input
              type="checkbox"
              checked={originalConfirmed}
              onChange={(e) => setOriginalConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#E11D48] shrink-0"
            />
            <span className="text-[11px] sm:text-xs font-semibold text-[#4C0519]">
              Main confirm karta/karti hoon ki yeh mera apna 100% Original Photo, Video ya Message hai. Maine ise WhatsApp, YouTube, Song, Movie ya kisi dusre se copy nahi kiya hai.
            </span>
          </label>

          {/* AUTO COPYRIGHT REJECTION ALERT (Exact Required Banner!) */}
          {copyrightRejectError && (
            <div className="rounded-2xl bg-red-700 text-white p-3.5 shadow-md space-y-1 border-2 border-red-900">
              <div className="font-display text-sm sm:text-base font-extrabold flex items-center gap-2">
                <Ban className="w-5 h-5 shrink-0" />
                <span>{copyrightRejectError.banner}</span>
              </div>
              <p className="text-xs text-red-100">{copyrightRejectError.reason}</p>
            </div>
          )}

          {formError && (
            <div className="rounded-xl bg-rose-100 border border-rose-300 px-3 py-2 text-xs font-bold text-rose-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-700" />
              <span>{formError}</span>
            </div>
          )}

          {pendingSuccessMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-3.5 py-2.5 text-xs font-bold text-emerald-900 flex items-start gap-2">
              <Clock className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
              <span>{pendingSuccessMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-bold text-[#881337] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>Pehle Admin Review · Approve hone par Public dikhega</span>
            </span>
            <button
              type="submit"
              disabled={submitting || scanningFile}
              className="px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Scanning & Sending...' : 'Send to Admin for Approval'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ADMIN APPROVAL PANEL (Approve / Reject Buttons — Visible to Admin) */}
      {isOwnerAuthenticated && (
        <div className="rounded-2xl bg-gradient-to-br from-[#4C0519] to-[#881337] text-white p-4 space-y-3 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Moderation Queue · Approve / Reject</span>
              </div>
              <p className="text-[11px] text-rose-100 mt-0.5">
                Pending Updates ({pendingUpdates.length}) · Jab tak aap Approve nahi karenge, Public ko kuch nahi dikhega.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={adminRejectReason}
                onChange={(e) => setAdminRejectReason(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-white text-[#4C0519] text-[11px] font-bold max-w-[200px]"
              >
                {ADMIN_REJECT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              {blockedLog.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowBlockedLog((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <FileWarning className="w-3.5 h-3.5 text-amber-300" />
                  <span>Auto-Blocked ({blockedLog.length})</span>
                </button>
              )}
            </div>
          </div>

          {pendingUpdates.length === 0 ? (
            <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 text-xs text-rose-100">
              Is channel me abhi koi Pending upload nahi hai. Naya upload aate hi yahan Approve / Reject buttons dikhenge.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingUpdates.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-white text-[#4C0519] p-3 space-y-2.5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-extrabold text-[#881337]">
                      {item.authorName} · {item.createdAt} ·{' '}
                      <span className="uppercase text-amber-700">Pending Review</span>
                    </span>
                    {item.originalFileName && (
                      <span className="font-mono-num text-[10px] text-[#6B122B] bg-[#FFF5F7] px-2 py-0.5 rounded-md border border-[#FECDD3]">
                        File: {item.originalFileName}
                      </span>
                    )}
                  </div>

                  {item.message && (
                    <p className="text-xs sm:text-sm font-medium text-[#4C0519] whitespace-pre-wrap">
                      {item.message}
                    </p>
                  )}

                  {item.mediaType === 'photo' && item.mediaUrl && (
                    <img
                      src={item.mediaUrl}
                      alt="Pending channel photo"
                      className="w-full max-h-56 object-contain rounded-xl bg-black/5 border border-[#FECDD3]"
                    />
                  )}

                  {item.mediaType === 'video' && item.mediaUrl && (
                    <video
                      src={item.mediaUrl}
                      controls
                      playsInline
                      className="w-full max-h-56 rounded-xl bg-black"
                    />
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleModerate(item.id, 'approved')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve (Public Karein)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleModerate(item.id, 'rejected', adminRejectReason)
                      }
                      className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteUpdate(item.id)}
                      className="ml-auto px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-red-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {showBlockedLog && blockedLog.length > 0 && (
            <div className="rounded-xl bg-black/25 border border-white/15 p-3 space-y-1.5">
              <div className="text-[11px] font-extrabold text-amber-300">
                System Auto-Rejected Copyright Attempts (Recent)
              </div>
              {blockedLog.slice(0, 6).map((b) => (
                <div
                  key={b.id}
                  className="text-[11px] text-rose-100 border-t border-white/10 pt-1.5 flex flex-wrap justify-between gap-1"
                >
                  <span className="font-bold">
                    {b.channelHandle} · {b.fileName || b.snippet}
                  </span>
                  <span className="text-amber-200">{b.timestamp}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Uploader's Own Pending / Rejected Status (Private — Not visible to public) */}
      {!isOwnerAuthenticated && myNonPublicUpdates.length > 0 && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-300 p-3.5 space-y-2">
          <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-700" />
            <span>Aapke Pending / Rejected Uploads (Sirf Aapko dikh raha hai)</span>
          </div>
          {myNonPublicUpdates.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-white border border-amber-200 p-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-bold text-[#4C0519] truncate">
                  {item.message || item.originalFileName || 'Original Media Update'}
                </div>
                <div className="text-[11px] text-[#881337] mt-0.5">
                  {item.status === 'pending'
                    ? 'Admin Review me hai — Approve hone ke baad Channel me sabko dikhega.'
                    : `Rejected: ${item.rejectionReason || COPYRIGHT_REJECT_BANNER}`}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase shrink-0 ${
                  item.status === 'pending'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* PUBLIC APPROVED CHANNEL UPDATES FEED (Strictly Admin-Approved Only!) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-extrabold text-[#4C0519]">
            Approved Channel Updates ({approvedUpdates.length})
          </h3>
          <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>100% Original · Admin Verified</span>
          </span>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs font-semibold text-[#881337]">
            Channel Updates load ho rahe hain...
          </div>
        ) : approvedUpdates.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs sm:text-sm text-[#881337]">
            Abhi is channel me koi Approved Update live nahi hai. Upar apna Original Photo, Video ya Message upload karein — Admin Approve karte hi yahan sabhi followers ko dikhega!
          </div>
        ) : (
          <div className="space-y-3">
            {approvedUpdates.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 sm:p-4 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: channelAvatarBg }}
                    >
                      {channelAvatarInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate flex items-center gap-1.5">
                        <span>{channelName}</span>
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Verified Original
                        </span>
                      </div>
                      <div className="text-[11px] text-[#881337]">
                        {item.channelHandle} · {item.createdAt}
                      </div>
                    </div>
                  </div>

                  {isOwnerAuthenticated && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteUpdate(item.id)}
                      className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                      aria-label="Delete update"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {item.message && (
                  <p className="text-xs sm:text-sm text-[#4C0519] leading-relaxed whitespace-pre-wrap">
                    {item.message}
                  </p>
                )}

                {item.mediaType === 'photo' && item.mediaUrl && (
                  <img
                    src={item.mediaUrl}
                    alt="Channel update photo"
                    className="w-full max-h-80 object-contain rounded-2xl bg-[#FFF5F7] border border-[#FECDD3]"
                  />
                )}

                {item.mediaType === 'video' && item.mediaUrl && (
                  <video
                    src={item.mediaUrl}
                    controls
                    playsInline
                    className="w-full max-h-80 rounded-2xl bg-black"
                  />
                )}

                {/* Broadcast Emoji Reactions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#FFE4E8]">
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
                      onClick={() => void handleReact(item.id, r.key)}
                      className="px-2.5 py-1 rounded-xl bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FECDD3] text-xs font-extrabold text-[#4C0519] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>{r.emoji}</span>
                      <span className="font-mono-num">{item.reactions?.[r.key] ?? 0}</span>
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Global Admin Moderation Queue for OwnerPanel — lets Admin Approve / Reject
 * Channel Updates from ALL channels in one place, plus view Auto-Blocked Copyright Logs.
 */
export function AdminChannelUpdatesModerationCard({
  onToast,
}: {
  onToast?: (msg: string) => void;
}) {
  const [updates, setUpdates] = useState<ChannelUpdateItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>(
    'pending'
  );
  const [rejectReason, setRejectReason] = useState(ADMIN_REJECT_REASONS[0]);
  const [blockedLog, setBlockedLog] = useState<BlockedCopyrightLogEntry[]>([]);

  const reload = useCallback(async () => {
    const list = await fetchUpdatesFromServer();
    setUpdates(list);
    setBlockedLog(loadBlockedCopyrightLog());
  }, []);

  useEffect(() => {
    void reload();
    const onSync = () => void reload();
    window.addEventListener(UPDATES_SYNC_EVENT, onSync);
    return () => window.removeEventListener(UPDATES_SYNC_EVENT, onSync);
  }, [reload]);

  const handleModerate = async (
    id: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) => {
    try {
      const res = await fetch(`/api/channel-updates/${encodeURIComponent(id)}/moderate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, rejectionReason: reason }),
      });
      const data = (await res.json()) as { ok?: boolean; update?: ChannelUpdateItem };
      if (res.ok && data.update) {
        setUpdates((prev) => prev.map((u) => (u.id === id ? data.update! : u)));
        broadcastUpdatesChanged();
        onToast?.(
          status === 'approved'
            ? 'Channel Update Approved — Ab Channel me Public ko dikhega!'
            : 'Channel Update Rejected!'
        );
      }
    } catch {
      onToast?.('Moderation update fail ho gaya.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/channel-updates/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setUpdates((prev) => prev.filter((u) => u.id !== id));
      broadcastUpdatesChanged();
      onToast?.('Channel Update delete kar diya gaya.');
    } catch {
      onToast?.('Delete fail ho gaya.');
    }
  };

  const pendingCount = updates.filter((u) => u.status === 'pending').length;
  const approvedCount = updates.filter((u) => u.status === 'approved').length;
  const rejectedCount = updates.filter((u) => u.status === 'rejected').length;

  const visible = updates.filter((u) =>
    statusFilter === 'all' ? true : u.status === statusFilter
  );

  return (
    <section className="rounded-3xl bg-[#FFF5F7]/95 border-2 border-[#FDA4AF] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#BE123C]">
            <ShieldCheck className="w-4 h-4" />
            <span>Channel Updates · Auto Copyright Protection &amp; Admin Approval</span>
          </div>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
            Pending Approval ({pendingCount}) · Approved ({approvedCount}) · Rejected ({rejectedCount})
          </h2>
          <p className="text-xs text-[#881337] mt-0.5">
            Koi bhi user Channel Update dalega to pehle yahan aayega. Aap Approve karenge tabhi Channel me Public ko dikhega.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#881337]">Reject Reason:</span>
          <select
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
          >
            {ADMIN_REJECT_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'approved', label: `Approved (${approvedCount})` },
            { id: 'rejected', label: `Rejected (${rejectedCount})` },
            { id: 'all', label: `All (${updates.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
              statusFilter === tab.id
                ? 'bg-[#4C0519] text-white'
                : 'bg-white border border-[#FECDD3] text-[#881337]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 text-xs text-[#881337]">
          Is filter me koi Channel Update nahi hai.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 space-y-2.5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase ${
                      item.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : item.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {item.status}
                  </span>
                  <span className="font-extrabold text-[#4C0519]">{item.channelName}</span>
                  <span className="text-[#881337]">({item.channelHandle})</span>
                  <span className="text-[#881337]">· by {item.authorName}</span>
                </div>
                <span className="text-[11px] font-mono-num text-[#881337]">{item.createdAt}</span>
              </div>

              {item.message && (
                <p className="text-xs sm:text-sm text-[#4C0519] whitespace-pre-wrap">
                  {item.message}
                </p>
              )}

              {item.mediaType === 'photo' && item.mediaUrl && (
                <img
                  src={item.mediaUrl}
                  alt="Submitted channel photo"
                  className="w-full max-h-60 object-contain rounded-xl bg-[#FFF5F7] border border-[#FECDD3]"
                />
              )}

              {item.mediaType === 'video' && item.mediaUrl && (
                <video
                  src={item.mediaUrl}
                  controls
                  playsInline
                  className="w-full max-h-60 rounded-xl bg-black"
                />
              )}

              {item.rejectionReason && item.status === 'rejected' && (
                <div className="text-xs font-bold text-red-700">
                  Rejection Reason: {item.rejectionReason}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleModerate(item.id, 'approved')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleModerate(item.id, 'rejected', rejectReason)}
                  className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Ban className="w-4 h-4" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  className="ml-auto px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-red-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* System Auto-Blocked Copyright Log */}
      {blockedLog.length > 0 && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 space-y-2">
          <div className="text-xs font-extrabold text-red-900 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-red-700" />
            <span>Auto-Rejected Copyright Upload Attempts ({blockedLog.length})</span>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {blockedLog.slice(0, 10).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl bg-white border border-red-200 px-3 py-2 text-[11px] flex flex-wrap justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="font-extrabold text-red-800">{entry.channelHandle}</span>{' '}
                  <span className="text-[#4C0519]">· {entry.fileName || entry.snippet}</span>
                  <div className="text-red-700 mt-0.5">{entry.reason}</div>
                </div>
                <span className="font-mono-num text-[#881337] shrink-0">{entry.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
