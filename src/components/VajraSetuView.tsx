import {
  ArrowLeft,
  BellRing,
  BookmarkCheck,
  Camera,
  Check,
  Crown,
  Edit3,
  Eye,
  Film,
  Forward,
  Image as ImageIcon,
  LogIn,
  Megaphone,
  MessageCircle,
  MessageCircleHeart,
  PlaySquare,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Users,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import vajraSetuLogo from '../assets/images/vajrasetu_app_logo_1797525305658.jpg';
import { useAppLanguage } from '../context/LanguageContext';
import { auth } from '../firebase';
import { VajraSectionId } from '../types';
import {
  ForwardBroadcastPayload,
  SamvadUpdatesChannelsPanel,
  VajraChannel,
  VajraChannelPost,
} from './SamvadUpdatesChannelsPanel';
import {
  loadVajraProfile,
  loadVajraProfilePosts,
  loadVajraSettings,
  saveVajraProfile,
  saveVajraProfilePosts,
  saveVajraSettings,
  VajraContactItem,
  VajraContactsTab,
  VajraProfileData,
  VajraProfilePost,
  VajraProfileTab,
  VajraQrCodeModal,
  VajraSettingsPrefs,
  VajraSettingsTab,
} from './VajraMessengerExtras';

interface VajraCloudItem {
  id: string;
  text: string;
  tag: string;
  createdAt: string;
  createdAtMs: number;
}

const VAJRA_CLOUD_STORAGE_KEY = 'vajrasetu_personal_cloud_v1';
const VAJRA_READ_MAP_KEY = 'vajrasetu_read_channels_v1';

async function getRequestHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  try {
    const token = await auth.currentUser?.getIdToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // ignore
  }
  return headers;
}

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
  deepLinkTarget?: { channelId: string; postId?: string; nonce: number } | null;
  onSendTestNotification?: () => void;
  onSignIn: () => void;
  onSignOut?: () => void;
  onSwitchToDarshanDhana: () => void;
  onSwitchToSamvad: () => void;
  onForwardBroadcastToSamvad: (payload: ForwardBroadcastPayload) => void;
  onOpenNotifications?: () => void;
  onOpenGuide?: () => void;
  onOpenRoyalCards?: () => void;
  onToast: (msg: string) => void;
}

export function VajraSetuView({
  authUser,
  isOwnerAuthenticated,
  ownerApiToken,
  activeSection,
  onSectionChange,
  deepLinkTarget,
  onSendTestNotification,
  onSignIn,
  onSignOut,
  onSwitchToDarshanDhana,
  onSwitchToSamvad,
  onForwardBroadcastToSamvad,
  onOpenNotifications,
  onOpenGuide,
  onOpenRoyalCards,
  onToast,
}: VajraSetuViewProps) {
  const { lang, t } = useAppLanguage();

  const verifiedUser = Boolean(authUser && !authUser.isAnonymous && authUser.email);
  const fallbackName = authUser?.displayName?.trim() || authUser?.email?.split('@')[0] || 'Vajra Member';
  const fallbackHandle = `@${(authUser?.email?.split('@')[0] || 'vajrauser').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20)}`;

  // Settings & Profile
  const [settings, setSettings] = useState<VajraSettingsPrefs>(() => loadVajraSettings());
  const [profile, setProfile] = useState<VajraProfileData>(() =>
    loadVajraProfile(fallbackName, fallbackHandle)
  );
  const [profilePosts, setProfilePosts] = useState<VajraProfilePost[]>(() => loadVajraProfilePosts());
  const [qrOpen, setQrOpen] = useState(false);

  // Sync authUser updates cleanly into profile defaults
  useEffect(() => {
    setProfile((prev) => ({
      ...prev,
      displayName: prev.displayName === 'VajraSetu Member' ? fallbackName : prev.displayName,
      handle: prev.handle === '@vajramember' ? fallbackHandle : prev.handle,
      photoUrl: prev.photoUrl || authUser?.photoURL || '',
    }));
  }, [fallbackName, fallbackHandle, authUser?.photoURL]);

  // Channels & Broadcasts live sync
  const [channels, setChannels] = useState<VajraChannel[]>([]);
  const [posts, setPosts] = useState<VajraChannelPost[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [activeChannelThreadId, setActiveChannelThreadId] = useState<string | null>(null);
  const [folderFilter, setFolderFilter] = useState<'all' | 'channels' | 'unread' | 'subscribed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [triggerCreateNonce, setTriggerCreateNonce] = useState(0);
  const [triggerComposerNonce, setTriggerComposerNonce] = useState(0);
  const [readChannelAt, setReadChannelAt] = useState<Record<string, number>>(() => {
    try {
      const raw = window.localStorage.getItem(VAJRA_READ_MAP_KEY);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  // Contacts state
  const [contacts, setContacts] = useState<VajraContactItem[]>([]);

  // Cloud Notes state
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

  const fetchChannels = useCallback(async () => {
    setLoadingChannels(true);
    try {
      let res = await fetch('/api/channels', { cache: 'no-store' });
      if (res.status === 404) {
        res = await fetch('/api/samvad/channels', { cache: 'no-store' });
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        channels?: VajraChannel[];
        posts?: VajraChannelPost[];
      };
      if (Array.isArray(data.channels)) setChannels(data.channels);
      if (Array.isArray(data.posts)) setPosts(data.posts);
    } catch {
      // ignore
    } finally {
      setLoadingChannels(false);
    }
  }, []);

  const fetchContacts = useCallback(async () => {
    if (!verifiedUser) {
      setContacts([]);
      return;
    }
    try {
      const headers = await getRequestHeaders();
      const res = await fetch('/api/samvad/contacts', {
        credentials: 'include',
        headers,
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { contacts?: VajraContactItem[] };
      if (Array.isArray(data.contacts)) {
        setContacts(data.contacts);
      }
    } catch {
      // ignore
    }
  }, [verifiedUser]);

  useEffect(() => {
    void fetchChannels();
    void fetchContacts();
  }, [fetchChannels, fetchContacts]);

  useEffect(() => {
    if (deepLinkTarget?.channelId) {
      onSectionChange('channels');
      setActiveChannelThreadId(deepLinkTarget.channelId);
      void fetchChannels();
    }
  }, [deepLinkTarget?.channelId, deepLinkTarget?.postId, deepLinkTarget?.nonce, onSectionChange, fetchChannels]);

  const handleUpdateSettings = (next: VajraSettingsPrefs) => {
    setSettings(next);
    saveVajraSettings(next);
  };

  const handleUpdateProfile = (next: VajraProfileData) => {
    setProfile(next);
    saveVajraProfile(next);
  };

  const handleSaveProfilePosts = (next: VajraProfilePost[]) => {
    setProfilePosts(next);
    saveVajraProfilePosts(next);
  };

  const handleDataSync = useCallback((nextChannels: VajraChannel[], nextPosts: VajraChannelPost[]) => {
    setChannels(nextChannels);
    setPosts(nextPosts);
  }, []);

  const markChannelRead = (chId: string) => {
    const next = { ...readChannelAt, [chId]: Date.now() };
    setReadChannelAt(next);
    try {
      window.localStorage.setItem(VAJRA_READ_MAP_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const openChannelThread = (chId: string) => {
    if (chId !== 'all') {
      markChannelRead(chId);
    }
    setActiveChannelThreadId(chId);
  };

  // Compute unread count and channel list rows
  const channelRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return channels
      .map((ch) => {
        const chPosts = posts
          .filter((p) => p.channelId === ch.id)
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        const latest = chPosts[0];
        const lastRead = readChannelAt[ch.id] || 0;
        const unreadCount = chPosts.filter((p) => p.createdAtMs > lastRead).length;
        const subscribed = ch.subscriberUids?.includes(authUser?.uid || '') || ch.id === 'ch-vajrasetu-official';
        return {
          channel: ch,
          latest,
          postCount: chPosts.length,
          unreadCount,
          subscribed,
        };
      })
      .filter((row) => {
        if (folderFilter === 'subscribed' && !row.subscribed) return false;
        if (folderFilter === 'unread' && row.unreadCount === 0) return false;
        if (!q) return true;
        const name = (lang === 'hi' ? row.channel.nameHi : row.channel.nameEn).toLowerCase();
        const desc = (lang === 'hi' ? row.channel.descHi : row.channel.descEn).toLowerCase();
        return (
          name.includes(q) ||
          row.channel.handle.toLowerCase().includes(q) ||
          desc.includes(q)
        );
      })
      .sort((a, b) => (b.latest?.createdAtMs || b.channel.createdAtMs) - (a.latest?.createdAtMs || a.channel.createdAtMs));
  }, [channels, posts, readChannelAt, authUser?.uid, folderFilter, searchQuery, lang]);

  const totalUnread = useMemo(
    () => channelRows.reduce((acc, r) => acc + r.unreadCount, 0),
    [channelRows]
  );

  // Contacts handlers
  const handleAddContact = async (name: string, phone: string, about: string): Promise<boolean> => {
    try {
      const headers = await getRequestHeaders();
      const res = await fetch('/api/samvad/contacts', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ name, phone, about }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        contact?: VajraContactItem;
        error?: string;
        reason?: string;
      };
      if (!res.ok || !data.contact) {
        onToast(data.reason || data.error || t('कॉन्टैक्ट सेव नहीं हो पाया।', 'Could not save contact.'));
        return false;
      }
      setContacts((prev) => [data.contact!, ...prev.filter((c) => c.id !== data.contact!.id)]);
      onToast(t(`${name} VajraSetu कॉन्टैक्ट्स में जुड़ गया!`, `${name} saved to VajraSetu Contacts!`));
      return true;
    } catch {
      onToast(t('कॉन्टैक्ट जोड़ने में त्रुटि।', 'Failed to add contact.'));
      return false;
    }
  };

  const handleDeleteContact = async (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
    try {
      const headers = await getRequestHeaders();
      await fetch(`/api/samvad/contacts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      onToast(t('कॉन्टैक्ट हटाया गया।', 'Contact deleted.'));
    } catch {
      // ignore
    }
  };

  const handleMessageContact = async (contact: VajraContactItem) => {
    try {
      const headers = await getRequestHeaders();
      await fetch('/api/samvad/direct-chats/open', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ contactId: contact.id }),
      });
    } catch {
      // ignore
    }
    onToast(
      t(
        `${contact.name} के साथ चैट खुल रही है (2 · संवाद)...`,
        `Opening private chat with ${contact.name} in 2 · Samvad...`
      )
    );
    onSwitchToSamvad();
  };

  // Cloud handlers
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
      // ignore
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

  const mediaPosts = useMemo(
    () => posts.filter((p) => (p.mediaType === 'video' || p.mediaType === 'photo') && p.mediaUrl),
    [posts]
  );

  // Theme tokens (Dark Navy vs Royal Gold Obsidian vs Light Mist)
  const isLight = settings.theme === 'light';
  const isObsidian = settings.theme === 'obsidian';
  const shellBg = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-900'
    : isObsidian
      ? 'bg-gradient-to-b from-[#160208] via-[#260612] to-[#120308] border-[#D4A13E]/35 text-slate-100'
      : 'bg-[#0F1722] border-white/10 text-slate-100';
  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : isObsidian
      ? 'bg-[#210711]/90 border-[#D4A13E]/25 text-slate-100'
      : 'bg-[#172230] border-white/10 text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const activeThreadChannel =
    activeChannelThreadId && activeChannelThreadId !== 'all'
      ? channels.find((c) => c.id === activeChannelThreadId) || null
      : null;

  return (
    <div className={`rounded-3xl border p-3 sm:p-5 shadow-2xl space-y-4 ${shellBg}`}>
      {/* Sleek Top Messenger Command Bar */}
      <header className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${cardBg}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            aria-label="VajraSetu QR Code"
            title={t('मेरा QR कोड दिखाएं', 'Show VajraSetu QR Code')}
            className="relative w-10 h-10 rounded-2xl overflow-hidden ring-2 ring-sky-400/70 bg-[#0F1722] shrink-0 cursor-pointer hover:scale-105 transition-transform"
          >
            <img
              src={vajraSetuLogo}
              alt="VajraSetu"
              className="w-full h-full object-cover scale-[1.06]"
            />
            <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-lg bg-sky-500 text-white flex items-center justify-center">
              <QrCode className="w-2.5 h-2.5" />
            </span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display text-base sm:text-lg font-black tracking-tight truncate">
                VajraSetu
              </h1>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-sky-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('100% कॉपीराइट-मुक्त', 'Copyright-Free')}</span>
              </span>
            </div>
            <p className={`text-[11px] truncate ${mutedText}`}>
              {t(
                'केवल DarshanDhana नेटवर्क से जुड़ा · 1 · DarshanDhana ↔ 2 · Samvad ↔ 3 · VajraSetu',
                'Connected Only to DarshanDhana · No External Apps'
              )}
            </p>
          </div>
        </div>

        {/* 3-App Fast Switcher + Quick Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className={`inline-flex items-center p-1 rounded-2xl border gap-1 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0F1722] border-white/10'
            }`}
          >
            <button
              type="button"
              onClick={onSwitchToDarshanDhana}
              className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                isLight ? 'text-slate-700 hover:bg-white' : 'text-rose-200 hover:bg-white/10'
              }`}
            >
              <PlaySquare className="w-3.5 h-3.5 text-rose-400" />
              <span>1 · {t('दर्शन', 'Darshan')}</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToSamvad}
              className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                isLight ? 'text-slate-700 hover:bg-white' : 'text-emerald-200 hover:bg-emerald-500/15'
              }`}
            >
              <MessageCircleHeart className="w-3.5 h-3.5 text-emerald-400" />
              <span>2 · {t('संवाद', 'Samvad')}</span>
            </button>
            <span className="min-h-[34px] px-2.5 rounded-xl text-[11px] font-extrabold bg-sky-500 text-white shadow-xs flex items-center gap-1">
              <Megaphone className="w-3.5 h-3.5" />
              <span>3 · VajraSetu</span>
            </span>
          </div>

          {!verifiedUser && (
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[36px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#1C040B] text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t('लॉगिन', 'Sign In')}</span>
            </button>
          )}
        </div>
      </header>

      {/* =================================================================
          TAB 1: CHATS & BROADCAST CHANNELS (Telegram Dark Messenger Flow)
         ================================================================= */}
      {activeSection === 'channels' && (
        <div className="space-y-3 relative">
          {activeChannelThreadId === null ? (
            <>
              {/* Search + Folder Filter Pills */}
              <div className={`rounded-2xl border p-3 space-y-2.5 ${cardBg}`}>
                <div className="relative">
                  <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('चैट्स, @चैनल या ब्रॉडकास्ट खोजें...', 'Search chats, @channels or messages...')}
                    className={`w-full h-10 pl-10 pr-3 rounded-full text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                      isLight
                        ? 'bg-slate-100 text-slate-900'
                        : 'bg-[#0F1722] text-white border border-white/10 placeholder:text-slate-400'
                    }`}
                  />
                </div>

                {/* Folder Tabs Row (All · Channels · Unread · Subscribed · Media Vault · Vajra Cloud) */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(
                    [
                      { id: 'all', label: t('सभी चैट्स', 'All Chats'), show: settings.folders.all },
                      { id: 'channels', label: t('चैनल्स', 'Channels'), show: settings.folders.channels },
                      {
                        id: 'unread',
                        label: t(`अनरीड (${totalUnread})`, `Unread (${totalUnread})`),
                        show: settings.folders.unread,
                      },
                      { id: 'subscribed', label: t('सब्सक्राइब्ड', 'Subscribed'), show: settings.folders.subscribed },
                    ] as const
                  )
                    .filter((f) => f.show)
                    .map((folder) => {
                      const active = folderFilter === folder.id;
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => setFolderFilter(folder.id)}
                          className={`min-h-[34px] px-3.5 rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                            active
                              ? 'bg-sky-500 text-white shadow-xs'
                              : isLight
                                ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {folder.label}
                        </button>
                      );
                    })}

                  <button
                    type="button"
                    onClick={() => onSectionChange('vault')}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                      isLight
                        ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                        : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>{t('मीडिया वॉल्ट', 'Media Vault')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSectionChange('cloud')}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                      isLight
                        ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    }`}
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    <span>{t('वज्र क्लाउड', 'Vajra Cloud')}</span>
                  </button>
                </div>
              </div>

              {/* Action Strip: View All Stream + Create Channel + New Broadcast */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  onClick={() => openChannelThread('all')}
                  className="min-h-[36px] px-3.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t(`लाइव ब्रॉडकास्ट फ़ीड (${posts.length})`, `Open All Broadcasts Feed (${posts.length})`)}</span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  {onSendTestNotification && (
                    <button
                      type="button"
                      onClick={onSendTestNotification}
                      className="min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>{t('टेस्ट नोटिफिकेशन भेजें', 'Send Test Notification')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!verifiedUser) {
                        onSignIn();
                        return;
                      }
                      openChannelThread('all');
                      setTriggerCreateNonce((n) => n + 1);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#1C040B] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('नया चैनल', 'New Channel')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!verifiedUser) {
                        onSignIn();
                        return;
                      }
                      openChannelThread('all');
                      setTriggerComposerNonce((n) => n + 1);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{t('वीडियो/पोस्ट डालें', 'Broadcast')}</span>
                  </button>
                </div>
              </div>

              {/* Telegram-Inspired Chat & Channel Rows */}
              <div
                className={`rounded-3xl border overflow-hidden divide-y ${
                  isLight ? 'divide-slate-100' : 'divide-white/5'
                } ${cardBg}`}
              >
                {channelRows.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <Megaphone className="w-8 h-8 text-sky-400 mx-auto" />
                    <p className="text-xs font-bold">
                      {loadingChannels
                        ? t('चैनल्स लोड हो रहे हैं...', 'Loading channels...')
                        : t('इस फ़िल्टर में कोई चैनल नहीं मिला।', 'No channels match this filter.')}
                    </p>
                  </div>
                ) : (
                  channelRows.map(({ channel, latest, postCount, unreadCount }) => {
                    const chName = lang === 'hi' ? channel.nameHi : channel.nameEn;
                    const previewRaw = latest
                      ? lang === 'hi'
                        ? latest.textHi || latest.textEn
                        : latest.textEn || latest.textHi
                      : lang === 'hi'
                        ? channel.descHi
                        : channel.descEn;
                    const mediaLabel =
                      latest?.mediaType === 'video'
                        ? '🎬 Video · '
                        : latest?.mediaType === 'photo'
                          ? '🖼 Photo · '
                          : latest?.mediaType === 'poll'
                            ? '📊 Poll · '
                            : '';

                    return (
                      <button
                        key={channel.id}
                        type="button"
                        onClick={() => openChannelThread(channel.id)}
                        className={`w-full px-4 py-3 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                          isLight ? 'hover:bg-slate-50' : 'hover:bg-white/5'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: channel.accentColor || '#0284C7' }}
                          className="w-12 h-12 rounded-full text-white font-display font-black text-sm flex items-center justify-center shrink-0 shadow-sm"
                        >
                          {chName.slice(0, 2).toUpperCase()}
                        </span>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="text-sm font-extrabold truncate">{chName}</span>
                              {channel.verified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              )}
                            </div>
                            <span className={`text-[11px] shrink-0 font-mono-num ${mutedText}`}>
                              {latest?.createdAtLabel || channel.handle}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-xs truncate ${mutedText}`}>
                              <span className="text-sky-400 font-semibold">{mediaLabel}</span>
                              {previewRaw || channel.handle}
                            </p>

                            {unreadCount > 0 && settings.notifBadges ? (
                              <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-sky-500 text-white text-[11px] font-black flex items-center justify-center shrink-0 font-mono-num">
                                {unreadCount}
                              </span>
                            ) : (
                              <span className={`inline-flex items-center gap-0.5 text-[11px] font-mono-num shrink-0 ${mutedText}`}>
                                <Check className="w-3.5 h-3.5 text-sky-400" />
                                <span>{postCount}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}

                {/* Also surface Quick Contacts Direct Rows at bottom of Chats list */}
                {contacts.slice(0, 5).map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => void handleMessageContact(contact)}
                    className={`w-full px-4 py-3 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                      isLight ? 'hover:bg-slate-50' : 'hover:bg-white/5'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: contact.avatarColor || '#059669' }}
                      className="w-12 h-12 rounded-full text-white font-display font-black text-sm flex items-center justify-center shrink-0"
                    >
                      {contact.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold truncate">{contact.name}</span>
                        <span className="text-[10px] font-bold text-emerald-400 shrink-0">
                          {t('कॉन्टैक्ट चैट', 'Direct Chat')}
                        </span>
                      </div>
                      <p className={`text-xs truncate ${mutedText}`}>
                        {contact.about || contact.phone}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Dual Floating Action Buttons (Camera + Compose, Screenshot 8) */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!verifiedUser) {
                      onSignIn();
                      return;
                    }
                    openChannelThread('all');
                    setTriggerComposerNonce((n) => n + 1);
                  }}
                  aria-label="Quick Camera / Video Broadcast"
                  className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-md text-sky-400 flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Camera className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!verifiedUser) {
                      onSignIn();
                      return;
                    }
                    openChannelThread('all');
                    setTriggerCreateNonce((n) => n + 1);
                  }}
                  aria-label="New Broadcast Channel"
                  className="w-13 h-13 rounded-full bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center shadow-xl cursor-pointer"
                >
                  <Edit3 className="w-5 h-5" />
                </button>
              </div>
            </>
          ) : (
            /* FOCUSED CHANNEL OR FULL BROADCAST STREAM VIEW */
            <div className="space-y-3">
              <div className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${cardBg}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveChannelThreadId(null)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                      isLight ? 'bg-slate-100 text-slate-800' : 'bg-white/10 hover:bg-white/15 text-white'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{t('चैट्स', 'Chats')}</span>
                  </button>

                  {activeThreadChannel ? (
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate flex items-center gap-1">
                        <span className="truncate">
                          {lang === 'hi' ? activeThreadChannel.nameHi : activeThreadChannel.nameEn}
                        </span>
                        {activeThreadChannel.verified && <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                      </div>
                      <div className={`text-[11px] font-mono-num truncate ${mutedText}`}>
                        {activeThreadChannel.handle} ·{' '}
                        {(
                          activeThreadChannel.baseSubscribers +
                          (activeThreadChannel.subscriberUids?.length || 0)
                        ).toLocaleString('en-IN')}{' '}
                        {t('सदस्य', 'subscribers')}
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm font-extrabold">
                      {t('सभी ब्रॉडकास्ट चैनल्स फ़ीड', 'All Broadcast Channels Stream')}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {onSendTestNotification && (
                    <button
                      type="button"
                      onClick={onSendTestNotification}
                      className="min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>{t('टेस्ट नोटिफिकेशन भेजें', 'Send Test Notification')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (!verifiedUser) {
                        onSignIn();
                        return;
                      }
                      setTriggerCreateNonce((n) => n + 1);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#1C040B] text-xs font-extrabold cursor-pointer"
                  >
                    {t('+ चैनल', '+ Channel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!verifiedUser) {
                        onSignIn();
                        return;
                      }
                      setTriggerComposerNonce((n) => n + 1);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {t('+ ब्रॉडकास्ट', '+ Broadcast')}
                  </button>
                </div>
              </div>

              <SamvadUpdatesChannelsPanel
                isVerifiedMember={verifiedUser}
                isAdminUser={isOwnerAuthenticated}
                isBannedUser={false}
                ownerApiToken={ownerApiToken}
                myUid={authUser?.uid || 'guest'}
                myName={profile.displayName}
                onSignIn={onSignIn}
                onForwardPost={onForwardBroadcastToSamvad}
                onToast={onToast}
                darkMode={!isLight}
                hideBannerHeader={true}
                hideChannelDirectoryStrip={Boolean(activeThreadChannel)}
                focusedChannelId={activeChannelThreadId}
                focusedPostId={deepLinkTarget?.postId || null}
                focusedPostNonce={deepLinkTarget?.nonce || 0}
                onFocusedChannelChange={(id) => setActiveChannelThreadId(id)}
                onSendTestNotification={onSendTestNotification}
                externalSearchText={searchQuery}
                externalFollowingOnly={folderFilter === 'subscribed'}
                triggerCreateNonce={triggerCreateNonce}
                triggerComposerNonce={triggerComposerNonce}
                onDataSync={handleDataSync}
              />
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          TAB 2: CONTACTS (Screenshot 5 — Zero Calling, Alpha Sort, Add)
         ================================================================= */}
      {activeSection === 'contacts' && (
        <VajraContactsTab
          isLight={isLight}
          contacts={contacts}
          currentUserName={profile.displayName}
          currentUserHandle={profile.handle}
          isVerifiedMember={verifiedUser}
          onSignIn={onSignIn}
          onAddContact={handleAddContact}
          onDeleteContact={(id) => void handleDeleteContact(id)}
          onMessageContact={(c) => void handleMessageContact(c)}
          onToast={onToast}
        />
      )}

      {/* =================================================================
          TAB 3: SETTINGS (Screenshots 1–4, 6–7 — Original VajraSetu Cards)
         ================================================================= */}
      {activeSection === 'settings' && (
        <VajraSettingsTab
          isLight={isLight}
          profile={profile}
          settings={settings}
          userEmail={authUser?.email || t('अतिथि सदस्य (Guest)', 'Guest Member')}
          onUpdateSettings={handleUpdateSettings}
          onUpdateProfile={handleUpdateProfile}
          onOpenQr={() => setQrOpen(true)}
          onOpenEditProfile={() => onSectionChange('profile')}
          onOpenNotifications={() => {
            if (onOpenNotifications) {
              onOpenNotifications();
            } else {
              onToast(t('ऊपरी नोटिफिकेशन घंटी आइकन दबाएं।', 'Tap the Alerts bell icon in the header.'));
            }
          }}
          onOpenGuide={() => {
            if (onOpenGuide) {
              onOpenGuide();
            } else {
              onToast(t('ऐप गाइड और सुरक्षा नियम हमेशा सक्रिय हैं।', 'App Guide & Safety Policy always active.'));
            }
          }}
          onOpenRoyalCards={() => {
            if (onOpenRoyalCards) {
              onOpenRoyalCards();
            } else {
              onSwitchToSamvad();
            }
          }}
          onSignOut={onSignOut}
          onToast={onToast}
        />
      )}

      {/* =================================================================
          TAB 4: PROFILE (Screenshot 9 — Photo, Bio, Posts / Archived)
         ================================================================= */}
      {activeSection === 'profile' && (
        <VajraProfileTab
          isLight={isLight}
          profile={profile}
          posts={profilePosts}
          userEmail={authUser?.email || ''}
          isAdminUser={isOwnerAuthenticated}
          onUpdateProfile={handleUpdateProfile}
          onSavePosts={handleSaveProfilePosts}
          onOpenQr={() => setQrOpen(true)}
          onOpenSettings={() => onSectionChange('settings')}
          onSignOut={onSignOut}
          onToast={onToast}
        />
      )}

      {/* =================================================================
          TAB 5: MEDIA VAULT
         ================================================================= */}
      {activeSection === 'vault' && (
        <section className={`rounded-3xl border p-4 sm:p-6 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSectionChange('channels')}
                className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('चैट्स', 'Chats')}</span>
              </button>
              <div>
                <h2 className="font-display text-lg font-extrabold">
                  {t('वज्रसेतु मीडिया व वीडियो वॉल्ट', 'VajraSetu Media & Video Vault')}
                </h2>
                <p className={`text-xs ${mutedText}`}>
                  {t(
                    'चैनल्स के सभी वीडियो और फ़ोटो — 1-टैप में संवाद में फॉरवर्ड करें।',
                    'Every channel video & photo — preview or forward to 2 · Samvad in 1 tap.'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchChannels()}
              className="min-h-[38px] px-3.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingChannels ? 'animate-spin' : ''}`} />
              <span>{t('रिफ्रेश', 'Refresh')}</span>
            </button>
          </div>

          {mediaPosts.length === 0 ? (
            <div className="rounded-2xl bg-black/15 border border-white/10 p-8 text-center space-y-2">
              <ImageIcon className="w-8 h-8 text-sky-400 mx-auto" />
              <p className="text-sm font-bold">
                {t('अभी वॉल्ट में कोई चैनल वीडियो या फ़ोटो नहीं है', 'No channel videos or photos in the Vault yet')}
              </p>
              <button
                type="button"
                onClick={() => onSectionChange('channels')}
                className="min-h-[40px] px-4 rounded-xl bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
              >
                {t('चैनल्स में वीडियो अपलोड करें', 'Publish Media in Channels')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {mediaPosts.map((post) => {
                const ch = channels.find((c) => c.id === post.channelId);
                const text = lang === 'hi' ? post.textHi || post.textEn : post.textEn || post.textHi;
                return (
                  <article
                    key={post.id}
                    className={`rounded-2xl border overflow-hidden flex flex-col justify-between ${cardBg}`}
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
                          className="w-full h-48 object-cover bg-black"
                        />
                      ) : null}

                      <div className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-sky-400">
                          <span className="truncate font-mono-num">{ch?.handle || post.authorHandle}</span>
                          <span className="inline-flex items-center gap-1 shrink-0 font-mono-num">
                            <Eye className="w-3 h-3" />
                            {(post.views ?? 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {text && <p className="text-xs font-semibold line-clamp-2">{text}</p>}
                      </div>
                    </div>

                    <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className={`text-[11px] truncate ${mutedText}`}>{post.createdAtLabel}</span>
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
                        className="min-h-[34px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Forward className="w-3.5 h-3.5" />
                        <span>{t('संवाद में भेजें', 'Forward')}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =================================================================
          TAB 6: VAJRA CLOUD VAULT
         ================================================================= */}
      {activeSection === 'cloud' && (
        <section className={`rounded-3xl border p-4 sm:p-6 space-y-4 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSectionChange('channels')}
              className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('चैट्स', 'Chats')}</span>
            </button>
            <div>
              <h2 className="font-display text-lg font-extrabold">
                {t('वज्र क्लाउड वॉल्ट (Saved Cloud Messages)', 'Vajra Cloud Vault (Saved Messages & Scripts)')}
              </h2>
              <p className={`text-xs ${mutedText}`}>
                {t(
                  'अपने चैनल ड्राफ्ट्स, आइडियाज़ और ब्रॉडकास्ट नोट्स को सुरक्षित रखें।',
                  'Store private broadcast scripts, ideas & links safely and forward anytime.'
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveCloudNote} className="rounded-2xl bg-black/15 border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {['Channel Draft', 'Script', 'Important Link', 'Announcement'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setCloudTag(tag)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    cloudTag === tag
                      ? 'bg-sky-500 text-white'
                      : 'bg-white/10 text-slate-300'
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
              className={`w-full p-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0F1722] border-white/10 text-white'
              }`}
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('क्लाउड में सेव करें', 'Save to Vajra Cloud')}</span>
            </button>
          </form>

          {cloudItems.length === 0 ? (
            <p className={`text-xs text-center py-6 ${mutedText}`}>
              {t('अभी कोई क्लाउड नोट सेव नहीं है।', 'No saved Vajra Cloud notes yet.')}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cloudItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-black/15 border border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-sky-400">
                      <span>{item.tag} · {item.createdAt}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCloudItem(item.id)}
                        aria-label="Delete cloud item"
                        className="text-rose-400 hover:bg-rose-500/15 p-1 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm whitespace-pre-line">{item.text}</p>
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
                      className="min-h-[34px] px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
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

      {/* =================================================================
          FLOATING TELEGRAM-STYLE BOTTOM PILL DOCK (4 Primary Messenger Tabs)
         ================================================================= */}
      <nav
        aria-label="VajraSetu Messenger Tabs"
        className="sticky bottom-20 lg:bottom-4 z-30 flex justify-center pt-1 pointer-events-none"
      >
        <div
          className={`pointer-events-auto w-full max-w-sm rounded-full border backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.45)] p-1.5 grid grid-cols-4 gap-1 ${
            isLight
              ? 'bg-white/95 border-slate-200 text-slate-700'
              : 'bg-[#172230]/95 border-white/15 text-slate-200'
          }`}
        >
          {(
            [
              { id: 'channels', icon: MessageCircle, label: t('चैट्स', 'Chats'), badge: totalUnread },
              { id: 'contacts', icon: Users, label: t('कॉन्टैक्ट्स', 'Contacts'), badge: 0 },
              { id: 'settings', icon: Settings, label: t('सेटिंग्स', 'Settings'), badge: 0 },
              { id: 'profile', icon: User, label: t('प्रोफ़ाइल', 'Profile'), badge: 0 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active =
              activeSection === tab.id ||
              ((activeSection === 'vault' || activeSection === 'cloud') && tab.id === 'channels');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'channels') setActiveChannelThreadId(null);
                  onSectionChange(tab.id);
                }}
                className={`relative min-h-[46px] rounded-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                  active
                    ? isLight
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'bg-white/15 text-sky-300 shadow-inner'
                    : isLight
                      ? 'hover:bg-slate-100 text-slate-600'
                      : 'hover:bg-white/5 text-slate-300'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  {tab.id === 'profile' && profile.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt={profile.displayName}
                      className={`w-5 h-5 rounded-full object-cover ${
                        active ? 'ring-2 ring-sky-400' : 'ring-1 ring-white/30'
                      }`}
                    />
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                  {tab.badge > 0 && settings.notifBadges && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-sky-500 text-white text-[9px] font-black flex items-center justify-center font-mono-num">
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </span>
                <span className="leading-none truncate max-w-full px-1">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* QR Code Modal (Copyright-Free VajraSetu Crest Card) */}
      <VajraQrCodeModal
        open={qrOpen}
        handle={profile.handle}
        displayName={profile.displayName}
        onClose={() => setQrOpen(false)}
        onToast={onToast}
      />

      {/* Quick Royal Footer Note */}
      <div className={`flex items-center justify-center gap-1.5 text-[11px] pt-1 ${mutedText}`}>
        <Crown className="w-3.5 h-3.5 text-amber-400" />
        <span>
          {t(
            'VajraSetu केवल DarshanDhana से जुड़ा है · कोई बाहरी ऐप नहीं · 100% कॉपीराइट-मुक्त',
            'VajraSetu Connects Exclusively to DarshanDhana · No External Apps · 100% Copyright-Free'
          )}
        </span>
      </div>
    </div>
  );
}
