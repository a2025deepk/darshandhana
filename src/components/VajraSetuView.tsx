import {
  BookmarkCheck,
  Crown,
  Eye,
  Film,
  Forward,
  Image as ImageIcon,
  LogIn,
  Megaphone,
  MessageCircleHeart,
  PlaySquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import vajraSetuLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import { VajraSectionId } from '../types';
import {
  ForwardBroadcastPayload,
  SamvadUpdatesChannelsPanel,
  VajraChannel,
  VajraChannelPost,
} from './SamvadUpdatesChannelsPanel';

interface VajraCloudItem {
  id: string;
  text: string;
  tag: string;
  createdAt: string;
  createdAtMs: number;
}

const VAJRA_CLOUD_STORAGE_KEY = 'vajrasetu_personal_cloud_v1';

interface VajraSetuViewProps {
  authUser: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    isAnonymous?: boolean;
  } | null;
  isOwnerAuthenticated: boolean;
  ownerApiToken?: string | null;
  activeSection: VajraSectionId;
  onSectionChange: (sec: VajraSectionId) => void;
  onSignIn: () => void;
  onSwitchToDarshanDhana: () => void;
  onSwitchToSamvad: () => void;
  onForwardBroadcastToSamvad: (payload: ForwardBroadcastPayload) => void;
  onToast: (msg: string) => void;
}

export function VajraSetuView({
  authUser,
  isOwnerAuthenticated,
  ownerApiToken,
  activeSection,
  onSectionChange,
  onSignIn,
  onSwitchToDarshanDhana,
  onSwitchToSamvad,
  onForwardBroadcastToSamvad,
  onToast,
}: VajraSetuViewProps) {
  const { lang, t } = useAppLanguage();
  const [vaultChannels, setVaultChannels] = useState<VajraChannel[]>([]);
  const [vaultPosts, setVaultPosts] = useState<VajraChannelPost[]>([]);
  const [loadingVault, setLoadingVault] = useState(false);

  const [cloudItems, setCloudItems] = useState<VajraCloudItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(VAJRA_CLOUD_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as VajraCloudItem[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [cloudDraft, setCloudDraft] = useState('');
  const [cloudTag, setCloudTag] = useState('Channel Draft');

  const verifiedUser = Boolean(authUser && !authUser.isAnonymous && authUser.email);

  const fetchVault = useCallback(async () => {
    setLoadingVault(true);
    try {
      const res = await fetch('/api/samvad/channels', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        channels?: VajraChannel[];
        posts?: VajraChannelPost[];
      };
      if (Array.isArray(data.channels)) setVaultChannels(data.channels);
      if (Array.isArray(data.posts)) setVaultPosts(data.posts);
    } catch {
      // keep existing
    } finally {
      setLoadingVault(false);
    }
  }, []);

  useEffect(() => {
    if (activeSection === 'vault') {
      void fetchVault();
    }
  }, [activeSection, fetchVault]);

  const handleSaveCloudNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cloudDraft.trim();
    if (!clean) return;
    const now = Date.now();
    const nextItem: VajraCloudItem = {
      id: `vc-${now}-${Math.random().toString(36).slice(2, 5)}`,
      text: clean,
      tag: cloudTag,
      createdAt: new Date(now).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      createdAtMs: now,
    };
    const next = [nextItem, ...cloudItems].slice(0, 120);
    setCloudItems(next);
    try {
      window.localStorage.setItem(VAJRA_CLOUD_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage limits
    }
    setCloudDraft('');
    onToast(t('वज्र क्लाउड में सुरक्षित सहेजा गया!', 'Saved to Vajra Cloud Vault!'));
  };

  const handleDeleteCloudItem = (id: string) => {
    const next = cloudItems.filter((item) => item.id !== id);
    setCloudItems(next);
    try {
      window.localStorage.setItem(VAJRA_CLOUD_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const mediaPosts = vaultPosts.filter(
    (p) => (p.mediaType === 'video' || p.mediaType === 'photo') && p.mediaUrl
  );

  return (
    <div className="space-y-4">
      {/* Royal Obsidian-Crimson-Gold VajraSetu Header */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#160208] via-[#4C0519] to-[#240610] text-white p-4 sm:p-6 shadow-xl border border-[#D4A13E]/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden ring-2 ring-[#F5D37A] bg-[#160208] shrink-0 shadow-lg">
              <img
                src={vajraSetuLogo}
                alt="VajraSetu Royal Broadcast Messenger"
                className="w-full h-full object-cover scale-[1.06]"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#F5D37A]">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t(
                    '3 · वज्रसेतु (VajraSetu) · भारत का शाही ब्रॉडकास्ट नेटवर्क',
                    '3 · VajraSetu · Royal Indian Broadcast Network'
                  )}
                </span>
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                {t(
                  '@handle चैनल्स, वीडियो ब्रॉडकास्ट व क्लाउड वॉल्ट',
                  '@handle Channels, Video Broadcasts & Cloud Vault'
                )}
              </h1>
              <p className="text-xs text-rose-100/90 max-w-2xl leading-relaxed">
                {t(
                  'टेलीग्राम जैसा तेज़ और अनोखा भारतीय ब्रॉडकास्ट सिस्टम — 1-टैप में @handle चैनल बनाएं, वीडियो/फोटो/पोल पब्लिश करें, व्यूज़ व रिएक्शन देखें और 2 · संवाद में फॉरवर्ड करें।',
                  'Unique Indian broadcast hub — create @handle channels, publish copyright-free videos/photos/polls, track live views & reactions, and 1-tap forward to 2 · DarshanSamvad.'
                )}
              </p>
            </div>
          </div>

          {/* 3-in-1 Royal App Switcher + Auth */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 rounded-2xl bg-black/35 border border-[#F5D37A]/35 gap-1">
              <button
                type="button"
                onClick={onSwitchToDarshanDhana}
                className="min-h-[38px] px-3 rounded-xl text-xs font-extrabold text-rose-100 hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <PlaySquare className="w-3.5 h-3.5 text-[#FDA4AF]" />
                <span>1 · {t('दर्शन', 'Darshan')}</span>
              </button>
              <button
                type="button"
                onClick={onSwitchToSamvad}
                className="min-h-[38px] px-3 rounded-xl text-xs font-extrabold text-emerald-100 hover:bg-emerald-500/20 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5 text-emerald-300" />
                <span>2 · {t('संवाद', 'Samvad')}</span>
              </button>
              <button
                type="button"
                className="min-h-[38px] px-3 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#D4A13E] to-[#F5D37A] text-[#1C040B] shadow-sm flex items-center gap-1.5 whitespace-nowrap"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>3 · {t('वज्रसेतु', 'VajraSetu')}</span>
              </button>
            </div>

            {!verifiedUser && (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[40px] px-3.5 rounded-xl bg-white text-[#4C0519] hover:bg-amber-50 text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('लॉगिन', 'Sign In')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tabs inside 3 · VajraSetu */}
        <div className="mt-4 pt-3.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSectionChange('channels')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeSection === 'channels'
                  ? 'bg-[#F5D37A] text-[#1C040B] shadow-md'
                  : 'bg-white/10 text-rose-100 hover:bg-white/20'
              }`}
            >
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>{t('ब्रॉडकास्ट चैनल्स (@handle)', 'Broadcast Channels (@handle)')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSectionChange('vault')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeSection === 'vault'
                  ? 'bg-[#F5D37A] text-[#1C040B] shadow-md'
                  : 'bg-white/10 text-rose-100 hover:bg-white/20'
              }`}
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>{t('मीडिया व वीडियो वॉल्ट', 'Media & Video Vault')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSectionChange('cloud')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeSection === 'cloud'
                  ? 'bg-[#F5D37A] text-[#1C040B] shadow-md'
                  : 'bg-white/10 text-rose-100 hover:bg-white/20'
              }`}
            >
              <BookmarkCheck className="w-4 h-4 shrink-0" />
              <span>{t('वज्र क्लाउड नोट्स', 'Vajra Cloud Vault')}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              {t('100% कॉपीराइट-फ्री व सुरक्षित शील्ड सक्रिय', '100% Copyright-Free & Safety Shield Active')}
            </span>
          </div>
        </div>
      </section>

      {/* Active VajraSetu Section Content */}
      {activeSection === 'channels' && (
        <SamvadUpdatesChannelsPanel
          isVerifiedMember={verifiedUser}
          isAdminUser={isOwnerAuthenticated}
          isBannedUser={false}
          ownerApiToken={ownerApiToken}
          myUid={authUser?.uid || 'guest'}
          myName={authUser?.displayName?.trim() || authUser?.email?.split('@')[0] || 'Member'}
          onSignIn={onSignIn}
          onForwardPost={onForwardBroadcastToSamvad}
          onToast={onToast}
        />
      )}

      {activeSection === 'vault' && (
        <section className="rounded-3xl bg-[#FFFDFB] border border-[#F5D37A]/50 p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
                {t('वज्रसेतु मीडिया व वीडियो वॉल्ट', 'VajraSetu Media & Video Vault')}
              </h2>
              <p className="text-xs text-[#7A1B35]">
                {t(
                  'सभी @handle चैनल्स में पब्लिश किए गए वीडियो और फ़ोटो यहाँ सुरक्षित हैं — 1-टैप में संवाद चैट्स में फॉरवर्ड करें।',
                  'Every original video & photo published across @handle broadcast channels — preview or forward to 2 · Samvad in 1 tap.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchVault()}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingVault ? 'animate-spin' : ''}`} />
              <span>{t('रिफ्रेश', 'Refresh')}</span>
            </button>
          </div>

          {mediaPosts.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-8 text-center space-y-2">
              <ImageIcon className="w-8 h-8 text-[#BE123C] mx-auto" />
              <p className="text-sm font-bold text-[#4C0519]">
                {t('अभी वॉल्ट में कोई चैनल वीडियो या फ़ोटो नहीं है', 'No channel videos or photos in the Vault yet')}
              </p>
              <button
                type="button"
                onClick={() => onSectionChange('channels')}
                className="min-h-[40px] px-4 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold cursor-pointer"
              >
                {t('चैनल्स में वीडियो अपलोड करें', 'Publish Media in Channels')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {mediaPosts.map((post) => {
                const ch = vaultChannels.find((c) => c.id === post.channelId);
                const text = lang === 'hi' ? post.textHi || post.textEn : post.textEn || post.textHi;
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      {post.mediaType === 'video' && post.mediaUrl ? (
                        <video
                          src={post.mediaUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full h-48 object-contain bg-black"
                        />
                      ) : post.mediaUrl ? (
                        <img
                          src={post.mediaUrl}
                          alt={post.authorName}
                          referrerPolicy="no-referrer"
                          className="w-full h-48 object-cover bg-[#1a0208]"
                        />
                      ) : null}

                      <div className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#9F1239]">
                          <span className="truncate font-mono-num">
                            {ch?.handle || post.authorHandle}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0 font-mono-num">
                            <Eye className="w-3 h-3" />
                            {(post.views ?? 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {text && (
                          <p className="text-xs font-semibold text-[#4C0519] line-clamp-2">
                            {text}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-3.5 pb-3.5 pt-2 border-t border-[#FECDD3] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#7A1B35] truncate">{post.createdAtLabel}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onForwardBroadcastToSamvad({
                            sourceLabel: ch?.handle || post.authorHandle,
                            text,
                            mediaType: post.mediaType === 'video' ? 'video' : 'photo',
                            mediaUrl: post.mediaUrl,
                            originalFileName: post.originalFileName,
                            fileSizeBytes: post.fileSizeBytes,
                          })
                        }
                        className="min-h-[34px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Forward className="w-3.5 h-3.5" />
                        <span>{t('संवाद में भेजें', 'Forward to Samvad')}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeSection === 'cloud' && (
        <section className="rounded-3xl bg-[#FFFDFB] border border-[#F5D37A]/50 p-4 sm:p-6 shadow-sm space-y-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
              {t('वज्र क्लाउड वॉल्ट (Saved Cloud Messages & Scripts)', 'Vajra Cloud Vault (Saved Messages & Scripts)')}
            </h2>
            <p className="text-xs text-[#7A1B35]">
              {t(
                'अपने चैनल ड्राफ्ट्स, आइडियाज़ और ब्रॉडकास्ट नोट्स को यहाँ सुरक्षित रखें और ज़रूरत पड़ने पर तुरंत संवाद में फॉरवर्ड करें।',
                'Store private broadcast scripts, ideas & links safely and forward to 2 · DarshanSamvad anytime.'
              )}
            </p>
          </div>

          <form onSubmit={handleSaveCloudNote} className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {['Channel Draft', 'Script', 'Important Link', 'Announcement'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setCloudTag(tag)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    cloudTag === tag
                      ? 'bg-[#4C0519] text-[#F5D37A]'
                      : 'bg-white border border-[#FECDD3] text-[#7A1B35]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={cloudDraft}
              onChange={(e) => setCloudDraft(e.target.value)}
              placeholder={t('यहाँ नया नोट या ब्रॉडकास्ट ड्राफ्ट लिखें...', 'Write a new note or broadcast draft here...')}
              className="w-full p-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#BE123C]"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#4C0519] to-[#BE123C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#F5D37A]" />
              <span>{t('क्लाउड में सेव करें', 'Save to Vajra Cloud')}</span>
            </button>
          </form>

          {cloudItems.length === 0 ? (
            <p className="text-xs text-[#7A1B35] text-center py-6">
              {t('अभी कोई क्लाउड नोट सेव नहीं है।', 'No saved Vajra Cloud notes yet.')}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cloudItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-[#FECDD3] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#9F1239]">
                      <span>{item.tag} · {item.createdAt}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCloudItem(item.id)}
                        aria-label="Delete cloud item"
                        className="text-red-700 hover:bg-red-50 p-1 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm text-[#4C0519] whitespace-pre-line">{item.text}</p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onForwardBroadcastToSamvad({
                          sourceLabel: 'Vajra Cloud Vault',
                          text: item.text,
                          mediaType: 'text',
                        })
                      }
                      className="min-h-[34px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Forward className="w-3.5 h-3.5" />
                      <span>{t('संवाद में फॉरवर्ड करें', 'Forward to Samvad')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
