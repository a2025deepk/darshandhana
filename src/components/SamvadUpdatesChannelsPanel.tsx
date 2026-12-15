import {
  Check,
  Heart,
  Image as ImageIcon,
  LogIn,
  Megaphone,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useAppLanguage } from '../context/LanguageContext';
import { checkContentSafety } from '../data/initialData';
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  ORIGINAL_UPLOAD_WARNING,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';
import { auditSamvadSafety } from '../utils/safetyGuard';

export interface SamvadUpdateChannel {
  id: string;
  nameHi: string;
  nameEn: string;
  descHi: string;
  descEn: string;
  accentColor: string;
  baseFollowers: number;
  verified: boolean;
}

export interface SamvadChannelUpdatePost {
  id: string;
  channelId: string;
  authorName: string;
  authorUid: string;
  textHi: string;
  textEn: string;
  photoUrl?: string;
  photoName?: string;
  createdAtLabel: string;
  createdAtMs: number;
  likes: number;
  celebrates: number;
  isDefault?: boolean;
}

const FOLLOWED_CHANNELS_KEY = 'darshandhana_samvad_followed_channels_v1';
const CHANNEL_POSTS_KEY = 'darshandhana_samvad_channel_updates_v1';
const CHANNEL_REACTIONS_KEY = 'darshandhana_samvad_channel_reactions_v1';

const OFFICIAL_CHANNELS: SamvadUpdateChannel[] = [
  {
    id: 'ch-darshandhana-official',
    nameHi: 'दर्शनधना ऑफिशियल अपडेट्स',
    nameEn: 'DarshanDhana Official',
    descHi: 'नए ऐप फीचर्स, सुरक्षा नियम और कम्युनिटी घोषणाएं',
    descEn: 'New app features, safety guidelines & community announcements',
    accentColor: '#BE123C',
    baseFollowers: 1840,
    verified: true,
  },
  {
    id: 'ch-festivals-royal-cards',
    nameHi: 'त्योहार व रॉयल कार्ड्स गैलरी',
    nameEn: 'Festivals & Royal Cards',
    descHi: 'नववर्ष 2027, शादी, जन्मदिन और त्योहारों के नए कार्ड अपडेट्स',
    descEn: 'New Year 2027, Shaadi, Birthday & festive royal card drops',
    accentColor: '#B45309',
    baseFollowers: 1420,
    verified: true,
  },
  {
    id: 'ch-local-bulletin',
    nameHi: 'लोकल समाचार व अवसर बुलेटिन',
    nameEn: 'Local Jobs & Community Bulletin',
    descHi: 'आस-पास के उपयोगी अवसर, शिक्षा और सकारात्मक समाचार',
    descEn: 'Helpful local opportunities, education & verified updates',
    accentColor: '#0F766E',
    baseFollowers: 1190,
    verified: true,
  },
  {
    id: 'ch-daily-suvichar',
    nameHi: 'प्रातःकालीन सुविचार व प्रेरणा',
    nameEn: 'Daily Suvichar & Motivation',
    descHi: 'हर सुबह के लिए 100% ओरिजिनल सकारात्मक विचार',
    descEn: '100% original positive daily thoughts for every morning',
    accentColor: '#6D28D9',
    baseFollowers: 960,
    verified: true,
  },
];

const DEFAULT_CHANNEL_POSTS: SamvadChannelUpdatePost[] = [
  {
    id: 'upd-default-1',
    channelId: 'ch-darshandhana-official',
    authorName: 'DarshanDhana Team',
    authorUid: 'official_host',
    textHi:
      'एक ही ऐप में दो ऐप! अब DarshanDhana के साथ DarshanSamvad में सुरक्षित चैट्स, अपडेट्स चैनल्स, 24-घंटे मोमेंट्स और 60 रॉयल कार्ड्स एक साथ उपलब्ध हैं।',
    textEn:
      '2 Apps inside 1 App! Alongside DarshanDhana, DarshanSamvad now brings verified Chats, Broadcast Updates Channels, 24-Hr Moments, and 60 Royal Cards in one place.',
    createdAtLabel: 'Official · Pinned',
    createdAtMs: Date.now() - 3600 * 1000 * 3,
    likes: 128,
    celebrates: 64,
    isDefault: true,
  },
  {
    id: 'upd-default-2',
    channelId: 'ch-festivals-royal-cards',
    authorName: 'Royal Cards Studio',
    authorUid: 'official_host',
    textHi:
      'हैप्पी न्यू ईयर 2027 के 20 नए कलरफुल और शाही कार्ड्स लाइव हो चुके हैं! Royal Cards (60) टैब में जाकर अपनी फोटो व नाम लिखकर HD PNG डाउनलोड या शेयर करें।',
    textEn:
      '20 brand-new Colorful & Royal Happy New Year 2027 cards are live! Open the Royal Cards (60) tab to add your photo & name, then download HD PNG or share directly.',
    createdAtLabel: 'Today',
    createdAtMs: Date.now() - 3600 * 1000 * 2,
    likes: 94,
    celebrates: 51,
    isDefault: true,
  },
  {
    id: 'upd-default-3',
    channelId: 'ch-daily-suvichar',
    authorName: 'DarshanSuvichar',
    authorUid: 'official_host',
    textHi:
      'सच्ची मेहनत, विनम्रता और अपनों का साथ — यही जीवन की सबसे बड़ी पूँजी है। आपका आज का दिन मंगलमय और सफल हो!',
    textEn:
      'Honest effort, humility, and family warmth are life’s greatest treasures. Wishing you a peaceful and successful day ahead!',
    createdAtLabel: 'Today',
    createdAtMs: Date.now() - 3600 * 1000,
    likes: 76,
    celebrates: 33,
    isDefault: true,
  },
];

function loadFollowedIds(): string[] {
  if (typeof window === 'undefined') return ['ch-darshandhana-official', 'ch-festivals-royal-cards'];
  try {
    const raw = window.localStorage.getItem(FOLLOWED_CHANNELS_KEY);
    if (!raw) return ['ch-darshandhana-official', 'ch-festivals-royal-cards'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return ['ch-darshandhana-official', 'ch-festivals-royal-cards'];
  }
}

function loadUserPosts(): SamvadChannelUpdatePost[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHANNEL_POSTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SamvadChannelUpdatePost[]) : [];
  } catch {
    return [];
  }
}

function loadUserReactions(): Record<string, { liked?: boolean; celebrated?: boolean }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CHANNEL_REACTIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function compressUpdatePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return reject(new Error('Empty image'));
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(raw);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82) || raw);
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

interface SamvadUpdatesChannelsPanelProps {
  isVerifiedMember: boolean;
  isAdminUser: boolean;
  isBannedUser: boolean;
  myUid: string;
  myName: string;
  onSignIn: () => void;
  onToast: (msg: string) => void;
}

export function SamvadUpdatesChannelsPanel({
  isVerifiedMember,
  isAdminUser,
  isBannedUser,
  myUid,
  myName,
  onSignIn,
  onToast,
}: SamvadUpdatesChannelsPanelProps) {
  const { lang, t } = useAppLanguage();
  const [followedIds, setFollowedIds] = useState<string[]>(() => loadFollowedIds());
  const [userPosts, setUserPosts] = useState<SamvadChannelUpdatePost[]>(() => loadUserPosts());
  const [reactions, setReactions] = useState<
    Record<string, { liked?: boolean; celebrated?: boolean }>
  >(() => loadUserReactions());

  const [filterMode, setFilterMode] = useState<'all' | 'following' | string>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftChannelId, setDraftChannelId] = useState<string>(OFFICIAL_CHANNELS[0].id);
  const [draftText, setDraftText] = useState('');
  const [draftPhotoUrl, setDraftPhotoUrl] = useState('');
  const [draftPhotoName, setDraftPhotoName] = useState('');
  const [draftError, setDraftError] = useState<{ banner: string; reason: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allPosts = useMemo(
    () => [...userPosts, ...DEFAULT_CHANNEL_POSTS].sort((a, b) => b.createdAtMs - a.createdAtMs),
    [userPosts]
  );

  const visiblePosts = useMemo(() => {
    if (filterMode === 'all') return allPosts;
    if (filterMode === 'following') {
      return allPosts.filter((p) => followedIds.includes(p.channelId));
    }
    return allPosts.filter((p) => p.channelId === filterMode);
  }, [allPosts, filterMode, followedIds]);

  const toggleFollow = (channelId: string) => {
    setFollowedIds((prev) => {
      const exists = prev.includes(channelId);
      const next = exists ? prev.filter((id) => id !== channelId) : [...prev, channelId];
      try {
        window.localStorage.setItem(FOLLOWED_CHANNELS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      onToast(
        exists
          ? t('चैनल अनफॉलो किया गया।', 'Unfollowed channel.')
          : t('चैनल फॉलो कर लिया गया! अब इसके नए अपडेट्स दिखेंगे।', 'Channel followed! You will see its latest updates.')
      );
      return next;
    });
  };

  const toggleReaction = (postId: string, kind: 'liked' | 'celebrated') => {
    setReactions((prev) => {
      const current = prev[postId] || {};
      const next = {
        ...prev,
        [postId]: { ...current, [kind]: !current[kind] },
      };
      try {
        window.localStorage.setItem(CHANNEL_REACTIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDraftError(null);

    if (!file.type.startsWith('image/')) {
      onToast(t('कृपया सही फोटो (JPG/PNG/WebP) चुनें।', 'Please select a valid photo (JPG/PNG/WebP).'));
      e.target.value = '';
      return;
    }

    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: 'SamvadUpdatesChannel',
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
      const compressed = await compressUpdatePhoto(file);
      setDraftPhotoUrl(compressed);
      setDraftPhotoName(file.name);
    } catch {
      onToast(t('फोटो लोड नहीं हो पाई।', 'Could not load image.'));
    }
    e.target.value = '';
  };

  const handlePublishUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setDraftError(null);

    if (isBannedUser) {
      onToast(t('आपका अकाउंट प्रतिबंधित है।', 'Your account is suspended from posting.'));
      return;
    }
    if (!isVerifiedMember) {
      onSignIn();
      return;
    }

    const clean = draftText.trim();
    if (!clean && !draftPhotoUrl) {
      setDraftError({
        banner: t('अपडेट खाली है', 'Update Is Empty'),
        reason: t('कृपया अपना ओरिजिनल टेक्स्ट लिखें या फोटो चुनें।', 'Please write an original update or attach an original photo.'),
      });
      return;
    }

    const illegal = auditSamvadSafety([clean, draftPhotoName]);
    if (!illegal.safe) {
      setDraftError({ banner: illegal.banner, reason: illegal.reason });
      onToast(illegal.banner);
      return;
    }

    const safety = checkContentSafety(clean);
    if (!safety.safe) {
      setDraftError({
        banner: t('सुरक्षा नियम उल्लंघन', 'Safety Policy Violation'),
        reason: safety.reason || t('असुरक्षित सामग्री की अनुमति नहीं है।', 'Unsafe content is not allowed.'),
      });
      return;
    }

    const copyright = auditUploadForCopyright({
      textParts: [clean],
      fileName: draftPhotoName || undefined,
    });
    if (!copyright.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: 'SamvadUpdatesChannel',
        fileName: draftPhotoName || undefined,
        snippet: clean.slice(0, 90),
        reason: copyright.reason,
      });
      setDraftError({ banner: copyright.banner, reason: copyright.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      return;
    }

    const now = Date.now();
    const timeLabel = new Date(now).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newPost: SamvadChannelUpdatePost = {
      id: `upd-${now}-${Math.random().toString(36).slice(2, 6)}`,
      channelId: draftChannelId,
      authorName: myName,
      authorUid: myUid || 'verified_member',
      textHi: clean,
      textEn: clean,
      photoUrl: draftPhotoUrl || undefined,
      photoName: draftPhotoName || undefined,
      createdAtLabel: `${t('आज', 'Today')}, ${timeLabel}`,
      createdAtMs: now,
      likes: 1,
      celebrates: 0,
    };

    const next = [newPost, ...userPosts];
    setUserPosts(next);
    try {
      window.localStorage.setItem(CHANNEL_POSTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setDraftText('');
    setDraftPhotoUrl('');
    setDraftPhotoName('');
    setComposerOpen(false);
    onToast(t('आपका नया चैनल अपडेट पब्लिश हो गया!', 'Your broadcast update is now live!'));
  };

  const handleDeletePost = (postId: string) => {
    const next = userPosts.filter((p) => p.id !== postId);
    setUserPosts(next);
    try {
      window.localStorage.setItem(CHANNEL_POSTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setConfirmDeleteId(null);
    onToast(t('अपडेट हटा दिया गया।', 'Update deleted.'));
  };

  const getChannel = (id: string) =>
    OFFICIAL_CHANNELS.find((c) => c.id === id) || OFFICIAL_CHANNELS[0];

  return (
    <div className="space-y-4">
      {/* Header + Post Update CTA */}
      <div className="rounded-3xl bg-white border border-[#FECDD3] p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[#BE123C] text-xs font-extrabold uppercase tracking-wider">
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>{t('ब्रॉडकास्ट अपडेट्स व चैनल्स', 'Broadcast Updates & Channels')}</span>
            </div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
              {t('चैनल्स फॉलो करें और लेटेस्ट अपडेट्स पाएं', 'Follow Verified Channels & Read Latest Updates')}
            </h3>
          </div>

          {!isVerifiedMember ? (
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{t('अपडेट पोस्ट करने के लिए Login', 'Login to Post Update')}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBannedUser}
              onClick={() => setComposerOpen((v) => !v)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t('नया अपडेट डालें', 'Post New Update')}</span>
            </button>
          )}
        </div>

        {/* Channel Directory Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {OFFICIAL_CHANNELS.map((ch) => {
            const isFollowing = followedIds.includes(ch.id);
            const active = filterMode === ch.id;
            return (
              <div
                key={ch.id}
                className={`rounded-2xl border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                  active
                    ? 'bg-[#FFF1F3] border-[#E11D48]'
                    : 'bg-[#FFF9FA] border-[#FECDD3] hover:border-[#FDA4AF]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setFilterMode(active ? 'all' : ch.id)}
                  className="text-left space-y-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: ch.accentColor }}
                      className="w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm"
                    >
                      <Megaphone className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#4C0519] truncate flex items-center gap-1">
                        <span className="truncate">{lang === 'hi' ? ch.nameHi : ch.nameEn}</span>
                        {ch.verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                      </p>
                      <p className="text-[11px] font-semibold text-[#881337] flex items-center gap-1">
                        <Users className="w-3 h-3 shrink-0" />
                        <span>
                          {(ch.baseFollowers + (isFollowing ? 1 : 0)).toLocaleString('en-IN')}{' '}
                          {t('फॉलोअर्स', 'followers')}
                        </span>
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#7A1B35] line-clamp-2 leading-snug">
                    {lang === 'hi' ? ch.descHi : ch.descEn}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => toggleFollow(ch.id)}
                  className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isFollowing
                      ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-[#4C0519] hover:bg-[#6E0B26] text-white'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('फॉलो किया हुआ', 'Following')}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t('फॉलो करें', 'Follow')}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Post Original Broadcast Update Composer */}
        {composerOpen && isVerifiedMember && !isBannedUser && (
          <form
            onSubmit={handlePublishUpdate}
            className="rounded-2xl bg-[#FFF5F7] border border-[#FDA4AF] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-extrabold text-[#4C0519]">
                {t('ओरिजिनल चैनल अपडेट पोस्ट करें', 'Publish Original Channel Update')}
              </span>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="w-8 h-8 rounded-lg bg-white text-[#881337] flex items-center justify-center cursor-pointer"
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

            <select
              value={draftChannelId}
              onChange={(e) => setDraftChannelId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
            >
              {OFFICIAL_CHANNELS.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {lang === 'hi' ? ch.nameHi : ch.nameEn}
                </option>
              ))}
            </select>

            <textarea
              rows={3}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={t(
                'अपना ओरिजिनल अपडेट, सूचना या विचार लिखें...',
                'Write your original community update or announcement...'
              )}
              maxLength={400}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:border-[#E11D48]"
            />

            {draftPhotoUrl && (
              <div className="relative rounded-2xl overflow-hidden max-h-56 border border-[#FECDD3]">
                <img src={draftPhotoUrl} alt="Update preview" className="w-full max-h-56 object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setDraftPhotoUrl('');
                    setDraftPhotoName('');
                  }}
                  className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t('हटाएं', 'Remove')}</span>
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
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePickPhoto}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFE4E8] border border-[#FDA4AF] text-[#4C0519] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-[#BE123C]" />
                <span>{draftPhotoUrl ? t('फोटो बदलें', 'Change Photo') : t('ओरिजिनल फोटो जोड़ें', 'Attach Photo')}</span>
              </button>

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#4C0519] hover:bg-[#6E0B26] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{t('अपडेट पब्लिश करें', 'Publish Update')}</span>
              </button>
            </div>
          </form>
        )}

        {/* Feed Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#4C0519] text-white'
                : 'bg-[#FFF1F3] text-[#881337] hover:bg-[#FFE4E8]'
            }`}
          >
            {t(`सभी अपडेट्स (${allPosts.length})`, `All Updates (${allPosts.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('following')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
              filterMode === 'following'
                ? 'bg-[#4C0519] text-white'
                : 'bg-[#FFF1F3] text-[#881337] hover:bg-[#FFE4E8]'
            }`}
          >
            {t(`फॉलो किए गए (${followedIds.length})`, `Following (${followedIds.length})`)}
          </button>
          {filterMode !== 'all' && filterMode !== 'following' && (
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFE4E8] text-[#4C0519] text-xs font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('फ़िल्टर हटाएं', 'Clear Filter')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Broadcast Updates Posts List */}
      {visiblePosts.length === 0 ? (
        <div className="rounded-3xl bg-[#FFF5F7] border border-[#FECDD3] p-6 text-center text-xs font-bold text-[#881337]">
          {t('अभी इस फ़िल्टर में कोई अपडेट नहीं है।', 'No updates in this filter yet.')}
        </div>
      ) : (
        <div className="space-y-3">
          {visiblePosts.map((post) => {
            const ch = getChannel(post.channelId);
            const r = reactions[post.id] || {};
            const canDelete =
              !post.isDefault &&
              (isAdminUser || (isVerifiedMember && myUid && post.authorUid === myUid));

            return (
              <article
                key={post.id}
                className="rounded-3xl bg-white border border-[#FECDD3] p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{ backgroundColor: ch.accentColor }}
                      className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                    >
                      <Megaphone className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-[#4C0519] truncate flex items-center gap-1">
                        <span className="truncate">{lang === 'hi' ? ch.nameHi : ch.nameEn}</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      </p>
                      <p className="text-[11px] text-[#881337]">
                        {post.authorName} · {post.createdAtLabel}
                      </p>
                    </div>
                  </div>

                  {canDelete &&
                    (confirmDeleteId === post.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          {t('हाँ, हटाएं', 'Delete')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FFE4E8] text-[#4C0519] text-[11px] font-bold cursor-pointer"
                        >
                          {t('रद्द', 'Cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(post.id)}
                        aria-label={t('अपडेट हटाएं', 'Delete update')}
                        className="min-w-[36px] min-h-[36px] rounded-xl bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ))}
                </div>

                {post.photoUrl && (
                  <div className="rounded-2xl overflow-hidden border border-[#FECDD3]">
                    <img
                      src={post.photoUrl}
                      alt={post.authorName}
                      className="w-full max-h-80 object-cover"
                    />
                  </div>
                )}

                <p className="text-xs sm:text-sm text-[#4C0519] leading-relaxed whitespace-pre-line">
                  {lang === 'hi' ? post.textHi : post.textEn}
                </p>

                <div className="flex items-center gap-2 pt-1 border-t border-[#FFE4E8]">
                  <button
                    type="button"
                    onClick={() => toggleReaction(post.id, 'liked')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      r.liked
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#FFF1F3] hover:bg-[#FFE4E8] text-[#BE123C]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${r.liked ? 'fill-current' : ''}`} />
                    <span>{post.likes + (r.liked ? 1 : 0)}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleReaction(post.id, 'celebrated')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      r.celebrated
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-900'
                    }`}
                  >
                    {r.celebrated ? (
                      <Sparkles className="w-3.5 h-3.5" />
                    ) : (
                      <ThumbsUp className="w-3.5 h-3.5" />
                    )}
                    <span>{post.celebrates + (r.celebrated ? 1 : 0)}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
