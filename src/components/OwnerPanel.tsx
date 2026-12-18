import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Eye,
  Heart,
  IndianRupee,
  Lock,
  LogIn,
  Megaphone,
  MessageCircleHeart,
  Palette,
  Pin,
  PlaySquare,
  Power,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_APP_SETTINGS,
  FESTIVAL_THEMES,
} from '../data/festivalThemes';
import {
  calculateChannelMonetization,
  formatCompactCount,
} from '../data/initialData';
import { auth } from '../firebase';
import {
  AppActivityEvent,
  AppSectionKey,
  AppSettings,
  AppTelemetrySession,
  CreatorChannel,
  GiveawayRecord,
  ModerationStatus,
  TelemetryAccountSummary,
  VideoItem,
} from '../types';
import { AdminChannelUpdatesModerationCard } from './ChannelUpdatesSection';
import { AdminSamvadModerationCard } from './DarshanSamvadView';
import { OwnerTelemetrySection } from './OwnerTelemetrySection';
import { VajraChannel, VajraChannelPost } from './SamvadUpdatesChannelsPanel';

interface OwnerPanelProps {
  videos: VideoItem[];
  channels: CreatorChannel[];
  giveawayHistory: GiveawayRecord[];
  appSettings: AppSettings;
  isOwnerAuthenticated: boolean;
  ownerApiToken?: string | null;
  onSignIn: () => void;
  onLockOwnerMode?: () => void;
  onUpdateOwnerPin?: (pin: string) => void;
  onUpdateAppSettings: (next: AppSettings) => void;
  onModerateVideo: (
    videoId: string,
    status: ModerationStatus,
    reason?: string
  ) => void;
  onTogglePinVideo: (videoId: string) => void;
  onDeleteVideo: (videoId: string) => void;
  onWarnChannel: (handle: string) => void;
  onToggleSuspendChannel: (handle: string) => void;
  onDeclareMonthlyGiveaway: () => void;
  onToast?: (msg: string) => void;
}

const REJECT_REASONS = [
  'Copyright Content - Upload Not Allowed',
  'Adult / 18+ Content',
  'Misleading / Bharamak Info',
  'Fake Claim / Scam',
  'Spam / Policy Violation',
];

export function OwnerPanel({
  videos,
  channels,
  giveawayHistory,
  appSettings,
  isOwnerAuthenticated,
  ownerApiToken,
  onSignIn,
  onLockOwnerMode,
  onUpdateOwnerPin,
  onUpdateAppSettings,
  onModerateVideo,
  onTogglePinVideo,
  onDeleteVideo,
  onWarnChannel,
  onToggleSuspendChannel,
  onDeclareMonthlyGiveaway,
  onToast,
}: OwnerPanelProps) {
  const [activeAppPanel, setActiveAppPanel] = useState<AppSectionKey>('darshandhana');
  const [statusFilter, setStatusFilter] = useState<'all' | ModerationStatus>('all');
  const [search, setSearch] = useState('');
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [activeSubTab, setActiveSubTab] = useState<
    'all' | 'telemetry' | 'updates' | 'videos' | 'creators' | 'giveaway' | 'controls'
  >('all');
  const [newPinInput, setNewPinInput] = useState('');

  const [telemetrySessions, setTelemetrySessions] = useState<AppTelemetrySession[]>([]);
  const [telemetryActivities, setTelemetryActivities] = useState<AppActivityEvent[]>([]);
  const [registeredAccounts, setRegisteredAccounts] = useState<TelemetryAccountSummary[]>([]);
  const [registeredAccountsCount, setRegisteredAccountsCount] = useState<number>(0);
  const [vajraChannels, setVajraChannels] = useState<VajraChannel[]>([]);
  const [vajraPosts, setVajraPosts] = useState<VajraChannelPost[]>([]);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  const loadTelemetry = useCallback(async () => {
    setTelemetryLoading(true);
    setTelemetryError(null);
    try {
      const headers: Record<string, string> = {};
      try {
        const fbToken = await auth?.currentUser?.getIdToken?.();
        if (fbToken) headers.Authorization = `Bearer ${fbToken}`;
      } catch {
        // ignore
      }
      if (ownerApiToken) {
        headers['X-Owner-Token'] = ownerApiToken;
      }
      const res = await fetch('/api/owner/telemetry', {
        credentials: 'include',
        headers,
        cache: 'no-store',
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setTelemetryError(
          errData.error || 'Owner telemetry session verify karein (Owner Google Sign-In ya Lock PIN).'
        );
        return;
      }
      const data = (await res.json()) as {
        accountsCount?: number;
        accounts?: TelemetryAccountSummary[];
        sessions?: AppTelemetrySession[];
        activities?: AppActivityEvent[];
        vajraChannels?: VajraChannel[];
        vajraPosts?: VajraChannelPost[];
      };
      if (typeof data.accountsCount === 'number') setRegisteredAccountsCount(data.accountsCount);
      if (Array.isArray(data.accounts)) setRegisteredAccounts(data.accounts);
      if (Array.isArray(data.sessions)) setTelemetrySessions(data.sessions);
      if (Array.isArray(data.activities)) setTelemetryActivities(data.activities);
      if (Array.isArray(data.vajraChannels)) setVajraChannels(data.vajraChannels);
      if (Array.isArray(data.vajraPosts)) setVajraPosts(data.vajraPosts);
    } catch {
      setTelemetryError('Live telemetry fetch nahi ho paya.');
    } finally {
      setTelemetryLoading(false);
    }
  }, [ownerApiToken]);

  useEffect(() => {
    if (!isOwnerAuthenticated) return;
    void loadTelemetry();
    const timer = window.setInterval(() => {
      void loadTelemetry();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [isOwnerAuthenticated, loadTelemetry]);

  const handleModerateVajraPost = useCallback(
    async (postId: string, status: 'approved' | 'rejected') => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        try {
          const fbToken = await auth?.currentUser?.getIdToken?.();
          if (fbToken) headers['X-Firebase-Auth'] = fbToken;
        } catch {
          // ignore
        }
        if (ownerApiToken) headers['X-Owner-Token'] = ownerApiToken;
        const res = await fetch(
          `/api/samvad/channels/posts/${encodeURIComponent(postId)}/moderate`,
          {
            method: 'PATCH',
            credentials: 'include',
            headers,
            body: JSON.stringify({ status }),
          }
        );
        if (res.ok) {
          onToast?.(
            status === 'approved'
              ? 'VajraSetu broadcast approved!'
              : 'VajraSetu broadcast rejected!'
          );
          void loadTelemetry();
        } else {
          onToast?.('Moderation failed — Owner verification required');
        }
      } catch {
        onToast?.('Moderation failed');
      }
    },
    [ownerApiToken, loadTelemetry, onToast]
  );

  const handleDeleteVajraPost = useCallback(
    async (postId: string) => {
      try {
        const headers: Record<string, string> = {};
        try {
          const fbToken = await auth?.currentUser?.getIdToken?.();
          if (fbToken) headers.Authorization = `Bearer ${fbToken}`;
        } catch {
          // ignore
        }
        if (ownerApiToken) headers['X-Owner-Token'] = ownerApiToken;
        const res = await fetch(`/api/samvad/channels/posts/${encodeURIComponent(postId)}`, {
          method: 'DELETE',
          credentials: 'include',
          headers,
        });
        if (res.ok) {
          onToast?.('VajraSetu channel post deleted');
          void loadTelemetry();
        } else {
          onToast?.('Delete failed — Owner verification required');
        }
      } catch {
        onToast?.('Delete failed');
      }
    },
    [ownerApiToken, loadTelemetry, onToast]
  );

  const pendingVideosCount = videos.filter((v) => v.moderationStatus === 'pending').length;
  const liveCount = videos.filter((v) => v.moderationStatus === 'approved').length;
  const warnedCount = videos.filter((v) => v.moderationStatus === 'warning').length;
  const rejectedCount = videos.filter((v) => v.moderationStatus === 'rejected').length;
  const totalViews = videos.reduce((acc, v) => acc + v.views, 0);

  const filteredVideos = videos.filter((v) => {
    if (statusFilter !== 'all' && v.moderationStatus !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      v.title.toLowerCase().includes(q) ||
      v.handle.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q)
    );
  });

  const filteredChannels = channels.filter((ch) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      ch.name.toLowerCase().includes(q) ||
      ch.handle.toLowerCase().includes(q) ||
      ch.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Owner Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#4C0519] via-[#881337] to-[#BE123C] text-white p-4 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
              <ShieldCheck className="w-4 h-4" />
              <span>DarshanDhana Owner Control Center</span>
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-extrabold mt-0.5">
              Video Control, Customer Block, Theme &amp; App ON/OFF
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onLockOwnerMode && (
              <button
                type="button"
                onClick={onLockOwnerMode}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock &amp; Close</span>
              </button>
            )}
            {!isOwnerAuthenticated && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 rounded-xl bg-white text-[#881337] hover:bg-rose-50 text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Owner Google Login</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip (Clickable Quick Jump) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3.5">
          <button
            type="button"
            onClick={() => setActiveSubTab('creators')}
            className="rounded-2xl bg-white/12 hover:bg-white/20 border border-white/15 p-2.5 text-left transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-rose-200">Creators / Block</div>
            <div className="font-mono-num text-lg font-extrabold mt-0.5">{channels.length}</div>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('videos')}
            className="rounded-2xl bg-white/12 hover:bg-white/20 border border-white/15 p-2.5 text-left transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-rose-200">Live Videos</div>
            <div className="font-mono-num text-lg font-extrabold mt-0.5">{liveCount}</div>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('videos')}
            className="rounded-2xl bg-white/12 hover:bg-white/20 border border-white/15 p-2.5 text-left transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-rose-200">Warned / Rejected</div>
            <div className="font-mono-num text-lg font-extrabold mt-0.5">
              {warnedCount} / {rejectedCount}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('controls')}
            className="rounded-2xl bg-white/12 hover:bg-white/20 border border-white/15 p-2.5 text-left transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-rose-200">App Status · Views</div>
            <div className="font-mono-num text-sm sm:text-base font-extrabold mt-0.5 truncate">
              {appSettings.appEnabled ? 'ON' : 'OFF'} · {formatCompactCount(totalViews)}
            </div>
          </button>
        </div>
      </div>

      {/* 3 SEPARATE SECTION-WISE OWNER PANELS SWITCHER (1 · DarshanDhana | 2 · Samvad | 3 · VajraSetu) */}
      <section className="rounded-3xl bg-[#160208] border border-[#D4A13E]/40 p-3 sm:p-4 text-white shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <div className="text-[11px] font-bold text-[#F5D37A]">
              Teeno Apps ka Alag-Alag Section-Wise Control &amp; Activity Panel
            </div>
            <div className="text-xs text-rose-100/90">
              Har app me kaun entry kiya, uski Email ID, Entry time, Active duration aur kya publish kiya sab alag panel me dekhein
            </div>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#9F1239] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email, user, channel ID..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-white border border-[#FDA4AF] text-xs text-[#4C0519]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveAppPanel('darshandhana')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              activeAppPanel === 'darshandhana'
                ? 'bg-[#E11D48] text-white border-white/60 shadow-md'
                : 'bg-white/10 text-rose-100 border-white/15 hover:bg-white/15'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <PlaySquare className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-extrabold truncate">
                  Panel 1 · DarshanDhana
                </div>
                <div className="text-[10px] opacity-90 truncate">
                  Videos · Shorts · Shop · Theme
                </div>
              </div>
            </div>
            <span className="font-mono tabular-nums text-xs font-extrabold px-2 py-0.5 rounded-lg bg-black/25">
              {telemetrySessions.filter((s) => s.appsVisited?.includes('darshandhana')).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveAppPanel('samvad')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              activeAppPanel === 'samvad'
                ? 'bg-emerald-700 text-white border-emerald-300 shadow-md'
                : 'bg-white/10 text-emerald-100 border-white/15 hover:bg-white/15'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <MessageCircleHeart className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-extrabold truncate">
                  Panel 2 · DarshanSamvad
                </div>
                <div className="text-[10px] opacity-90 truncate">
                  Chats · Contacts · Moments · Safety
                </div>
              </div>
            </div>
            <span className="font-mono tabular-nums text-xs font-extrabold px-2 py-0.5 rounded-lg bg-black/25">
              {telemetrySessions.filter((s) => s.appsVisited?.includes('samvad')).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveAppPanel('vajrasetu')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              activeAppPanel === 'vajrasetu'
                ? 'bg-[#F5D37A] text-[#160208] border-amber-200 shadow-md'
                : 'bg-white/10 text-[#F5D37A] border-[#D4A13E]/30 hover:bg-white/15'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Megaphone className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-extrabold truncate">
                  Panel 3 · VajraSetu
                </div>
                <div className="text-[10px] opacity-90 truncate">
                  @Channels · Video Broadcasts · Vault
                </div>
              </div>
            </div>
            <span className="font-mono tabular-nums text-xs font-extrabold px-2 py-0.5 rounded-lg bg-black/20">
              {telemetrySessions.filter((s) => s.appsVisited?.includes('vajrasetu')).length}
            </span>
          </button>
        </div>
      </section>

      {/* ==================== MASTER ALL-OPENERS & REGISTERED ACCOUNTS RECORD ==================== */}
      <section className="rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-[#BE123C] flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              <span>
                Sabhi App-Open &amp; Sign-Up / Direct Sign-In Records ({registeredAccountsCount || registeredAccounts.length} Accounts · {telemetrySessions.length} Total Opens)
              </span>
            </div>
            <p className="text-[11px] text-[#7A1B35]">
              Jo bhi banda app kholta hai ya login/signup karta hai, uska Name, Email/Mobile, UID aur Date-Time yahan hamesha save rehta hai.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-extrabold text-emerald-800">
            Active Now: {telemetrySessions.filter((s) => s.isOnline).length}
          </span>
        </div>

        {registeredAccounts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
            {registeredAccounts
              .filter((acc) => {
                const q = search.trim().toLowerCase();
                if (!q) return true;
                return (
                  acc.name.toLowerCase().includes(q) ||
                  acc.email.toLowerCase().includes(q) ||
                  acc.uid.toLowerCase().includes(q) ||
                  (acc.phone || '').toLowerCase().includes(q)
                );
              })
              .map((acc) => (
                <div
                  key={acc.uid}
                  className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-extrabold text-[#4C0519] truncate">
                      {acc.name}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                        acc.role === 'owner'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-[#4C0519] text-[#F5D37A]'
                      }`}
                    >
                      {acc.role}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] font-bold text-[#BE123C] truncate">
                    {acc.email}
                    {acc.phone ? ` · ${acc.phone}` : ''}
                  </div>
                  <div className="text-[10px] font-mono text-[#7A1B35] truncate">
                    {acc.method === 'google' ? 'Google' : 'Direct/SignUp'} · {acc.loginDateTime || 'Saved'}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* ==================== PANEL 2: DARSHAN SAMVAD SECTION PANEL ==================== */}
      {activeAppPanel === 'samvad' && (
        <div className="space-y-4">
          <OwnerTelemetrySection
            appKey="samvad"
            appLabel="2 · DarshanSamvad"
            sessions={telemetrySessions}
            activities={telemetryActivities}
            loading={telemetryLoading}
            errorMsg={telemetryError}
            searchQuery={search}
            onRefresh={() => void loadTelemetry()}
          />
          <AdminSamvadModerationCard onSignIn={onSignIn} onToast={onToast} />
        </div>
      )}

      {/* ==================== PANEL 3: VAJRASETU SECTION PANEL ==================== */}
      {activeAppPanel === 'vajrasetu' && (
        <div className="space-y-4">
          <OwnerTelemetrySection
            appKey="vajrasetu"
            appLabel="3 · VajraSetu"
            sessions={telemetrySessions}
            activities={telemetryActivities}
            loading={telemetryLoading}
            errorMsg={telemetryError}
            searchQuery={search}
            vajraChannels={vajraChannels}
            vajraPosts={vajraPosts}
            onRefresh={() => void loadTelemetry()}
            onDeleteVajraPost={(id) => void handleDeleteVajraPost(id)}
            onModerateVajraPost={(id, st) => void handleModerateVajraPost(id, st)}
          />
        </div>
      )}

      {/* ==================== PANEL 1: DARSHANDHANA SECTION PANEL ==================== */}
      {activeAppPanel === 'darshandhana' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#FFE4E8] border border-[#FECDD3]">
            {(
              [
                { id: 'all', label: 'Sabhi (All Controls)', icon: ShieldCheck },
                { id: 'telemetry', label: 'Live Users & Emails', icon: Users },
                { id: 'updates', label: 'Channel Updates Approval', icon: CheckCircle2 },
                { id: 'controls', label: 'Theme / Festival / ON-OFF', icon: Palette },
                { id: 'videos', label: `Video Control (${videos.length})`, icon: Trash2 },
                { id: 'creators', label: `Creators / Block (${channels.length})`, icon: Users },
                { id: 'giveaway', label: 'Monthly Giveaway', icon: Trophy },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              const isSelected = activeSubTab === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setActiveSubTab(btn.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#4C0519] text-white shadow-sm'
                      : 'bg-white/80 text-[#881337] hover:bg-[#FECDD3]/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>

          {(activeSubTab === 'all' || activeSubTab === 'telemetry') && (
            <OwnerTelemetrySection
              appKey="darshandhana"
              appLabel="1 · DarshanDhana"
              sessions={telemetrySessions}
              activities={telemetryActivities}
              loading={telemetryLoading}
              errorMsg={telemetryError}
              searchQuery={search}
              onRefresh={() => void loadTelemetry()}
            />
          )}

          {(activeSubTab === 'all' || activeSubTab === 'updates') && (
            <AdminChannelUpdatesModerationCard onToast={onToast} />
          )}

      {/* Sub-Tab 0: Owner App ON/OFF Switch, Hindu Festival Mode & Custom Theme Colours */}
      {(activeSubTab === 'all' || activeSubTab === 'controls') && (
        <div className="space-y-4">
          {/* 1. App ON / OFF Master Control */}
          <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#BE123C]">
                  <Power className="w-4 h-4" />
                  <span>App Power Control (Sirf Owner ke liye)</span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-[#4C0519] mt-0.5">
                  App Status:{' '}
                  <span className={appSettings.appEnabled ? 'text-emerald-700' : 'text-red-700'}>
                    {appSettings.appEnabled ? 'LIVE (ON)' : 'BAND (OFF)'}
                  </span>
                </h2>
                <p className="text-xs text-[#881337] mt-0.5">
                  OFF karne par public users ko Maintenance screen dikhegi. Aap Owner login se kabhi bhi wapas ON kar sakte hain.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateAppSettings({
                    ...appSettings,
                    appEnabled: !appSettings.appEnabled,
                  })
                }
                className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md transition-colors cursor-pointer ${
                  appSettings.appEnabled
                    ? 'bg-red-700 hover:bg-red-800 text-white'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                <Power className="w-4 h-4" />
                <span>
                  {appSettings.appEnabled ? 'Turn App OFF (Band Karein)' : 'Turn App ON (Chalu Karein)'}
                </span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#881337] mb-1">
                App OFF hone par Public ko dikhne wala Message
              </label>
              <input
                type="text"
                value={appSettings.maintenanceMessage}
                onChange={(e) =>
                  onUpdateAppSettings({
                    ...appSettings,
                    maintenanceMessage: e.target.value,
                  })
                }
                placeholder="DarshanDhana abhi update/maintenance par hai..."
                className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-xs sm:text-sm text-[#4C0519]"
              />
            </div>
          </section>

          {/* 2. Hindu Festival Theme & Tyohar Banner Presets */}
          <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#BE123C]">
                  <Sparkles className="w-4 h-4" />
                  <span>Hindu Festival Mode &amp; Tyohar Themes</span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-[#4C0519] mt-0.5">
                  Tyohar ke hisab se App ka Colour &amp; Banner Badlein
                </h2>
                <p className="text-xs text-[#881337] mt-0.5">
                  Kisi bhi Hindu tyohar par 1 click karein — poore app ka theme colour aur shubhkamna banner turant lag jayega.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateAppSettings({
                    ...DEFAULT_APP_SETTINGS,
                    appEnabled: appSettings.appEnabled,
                    maintenanceMessage: appSettings.maintenanceMessage,
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Default Rose Reset</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {FESTIVAL_THEMES.map((preset) => {
                const isSelected = appSettings.themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppSettings({
                        ...appSettings,
                        themePreset: preset.id,
                        bgColor: preset.bgColor,
                        bgColorEnd: preset.bgColorEnd,
                        accentColor: preset.accentColor,
                        surfaceColor: preset.surfaceColor,
                        textColor: preset.textColor,
                        festivalBannerEnabled: preset.festivalBannerEnabled,
                        festivalTitle: preset.festivalTitle,
                        festivalSubtitle: preset.festivalSubtitle,
                      })
                    }
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      isSelected
                        ? 'bg-white border-[#E11D48] ring-2 ring-[#E11D48]/30 shadow-sm'
                        : 'bg-white/85 border-[#FECDD3] hover:bg-white'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl shrink-0 border border-black/10 shadow-inner flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${preset.bgColor} 0%, ${preset.bgColorEnd} 55%, ${preset.accentColor} 100%)`,
                      }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/80"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xs font-extrabold text-[#4C0519] truncate">
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-[#881337] truncate">{preset.hindiTag}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Festival Banner Controls */}
            <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#4C0519]">
                  Festival Greeting Banner (App ke upar tyohar wish dikhayein)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAppSettings({
                      ...appSettings,
                      festivalBannerEnabled: !appSettings.festivalBannerEnabled,
                      festivalTitle:
                        appSettings.festivalTitle || 'Shubh Tyohar — DarshanDhana Parivar!',
                      festivalSubtitle:
                        appSettings.festivalSubtitle ||
                        'Aap sabhi ko is paavan tyohar ki hardik shubhkamnayein!',
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                    appSettings.festivalBannerEnabled
                      ? 'bg-emerald-700 text-white'
                      : 'bg-[#FFE4E8] text-[#881337]'
                  }`}
                >
                  {appSettings.festivalBannerEnabled ? 'Banner ON' : 'Banner OFF'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#881337] mb-1">
                    Tyohar Heading (e.g. Shubh Deepavali / Raksha Bandhan)
                  </label>
                  <input
                    type="text"
                    value={appSettings.festivalTitle}
                    onChange={(e) =>
                      onUpdateAppSettings({
                        ...appSettings,
                        festivalTitle: e.target.value,
                      })
                    }
                    placeholder="Shubh Tyohar!"
                    className="w-full h-9 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs text-[#4C0519]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#881337] mb-1">
                    Tyohar Message (Public ko dikhega)
                  </label>
                  <input
                    type="text"
                    value={appSettings.festivalSubtitle}
                    onChange={(e) =>
                      onUpdateAppSettings({
                        ...appSettings,
                        festivalSubtitle: e.target.value,
                      })
                    }
                    placeholder="Aap sabhi ko hardik shubhkamnayein..."
                    className="w-full h-9 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs text-[#4C0519]"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 3. Custom Manual Colour Picker */}
          <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#BE123C]">
              <Palette className="w-4 h-4" />
              <span>Custom App Colour Picker</span>
            </div>
            <p className="text-xs text-[#881337]">
              Apni pasand ka koi bhi background ya button colour chun sakte hain:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="rounded-2xl bg-white border border-[#FECDD3] p-3 flex flex-col gap-2 cursor-pointer">
                <span className="text-[11px] font-bold text-[#4C0519]">Background Top</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={appSettings.bgColor}
                    onChange={(e) =>
                      onUpdateAppSettings({
                        ...appSettings,
                        themePreset: 'custom',
                        bgColor: e.target.value,
                      })
                    }
                    className="w-9 h-9 rounded-lg border-0 cursor-pointer bg-transparent"
                  />
                  <span className="font-mono-num text-[11px] font-bold text-[#881337]">
                    {appSettings.bgColor.toUpperCase()}
                  </span>
                </div>
              </label>

              <label className="rounded-2xl bg-white border border-[#FECDD3] p-3 flex flex-col gap-2 cursor-pointer">
                <span className="text-[11px] font-bold text-[#4C0519]">Background Bottom</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={appSettings.bgColorEnd}
                    onChange={(e) =>
                      onUpdateAppSettings({
                        ...appSettings,
                        themePreset: 'custom',
                        bgColorEnd: e.target.value,
                      })
                    }
                    className="w-9 h-9 rounded-lg border-0 cursor-pointer bg-transparent"
                  />
                  <span className="font-mono-num text-[11px] font-bold text-[#881337]">
                    {appSettings.bgColorEnd.toUpperCase()}
                  </span>
                </div>
              </label>

              <label className="rounded-2xl bg-white border border-[#FECDD3] p-3 flex flex-col gap-2 cursor-pointer">
                <span className="text-[11px] font-bold text-[#4C0519]">Accent / Buttons</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={appSettings.accentColor}
                    onChange={(e) =>
                      onUpdateAppSettings({
                        ...appSettings,
                        themePreset: 'custom',
                        accentColor: e.target.value,
                      })
                    }
                    className="w-9 h-9 rounded-lg border-0 cursor-pointer bg-transparent"
                  />
                  <span className="font-mono-num text-[11px] font-bold text-[#881337]">
                    {appSettings.accentColor.toUpperCase()}
                  </span>
                </div>
              </label>

              <label className="rounded-2xl bg-white border border-[#FECDD3] p-3 flex flex-col gap-2 cursor-pointer">
                <span className="text-[11px] font-bold text-[#4C0519]">Header / Bar Colour</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={appSettings.surfaceColor}
                    onChange={(e) =>
                      onUpdateAppSettings({
                        ...appSettings,
                        themePreset: 'custom',
                        surfaceColor: e.target.value,
                      })
                    }
                    className="w-9 h-9 rounded-lg border-0 cursor-pointer bg-transparent"
                  />
                  <span className="font-mono-num text-[11px] font-bold text-[#881337]">
                    {appSettings.surfaceColor.toUpperCase()}
                  </span>
                </div>
              </label>
            </div>
          </section>

          {/* 4. Owner Lock PIN Settings */}
          {onUpdateOwnerPin && (
            <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#BE123C]">
                <Lock className="w-4 h-4" />
                <span>Owner Panel Lock PIN Badlein</span>
              </div>
              <p className="text-xs text-[#881337]">
                Logo par 5 baar tap karne ke baad yehi Lock PIN dalne par Owner Panel khulega.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateOwnerPin(newPinInput);
                  setNewPinInput('');
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Naya 4-6 digit PIN dalein"
                  className="h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-mono-num tracking-widest text-[#4C0519] w-52"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold cursor-pointer"
                >
                  Save New PIN
                </button>
              </form>
            </section>
          )}
        </div>
      )}

      {/* Sub-Tab 1: Video Moderation Control */}
      {(activeSubTab === 'all' || activeSubTab === 'videos') && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pt-2">
            <Trash2 className="w-4 h-4 text-[#E11D48]" />
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519]">
              Video Control — Approve, Pin, Warn, Reject &amp; Delete ({videos.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'approved', 'warning', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#4C0519] text-white'
                      : 'bg-white border border-[#FECDD3] text-[#881337]'
                  }`}
                >
                  {st === 'pending' ? `Pending (${pendingVideosCount})` : st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#881337]">Reject Reason:</span>
              <select
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
              >
                {REJECT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {filteredVideos.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    referrerPolicy="no-referrer"
                    className="w-24 h-16 rounded-xl object-cover shrink-0 bg-[#1F070E]"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span
                        className={
                          v.moderationStatus === 'approved'
                            ? 'text-emerald-700'
                            : v.moderationStatus === 'pending'
                              ? 'text-amber-700'
                              : v.moderationStatus === 'warning'
                                ? 'text-amber-700'
                                : 'text-red-700'
                        }
                      >
                        {v.moderationStatus === 'approved'
                          ? 'Approved · Live'
                          : v.moderationStatus === 'pending'
                            ? 'Pending Admin Approval'
                            : v.moderationStatus === 'warning'
                              ? 'Policy Warning'
                              : 'Rejected / Cancelled'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#881337]">{v.format === 'short' ? '9:16 Short' : '16:9 Full'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-[#881337]">
                        {formatCompactCount(v.views)} views
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-[#4C0519] truncate mt-0.5">
                      {v.title}
                    </h3>
                    <div className="text-xs text-[#7A1B35]">
                      {v.channelName} ({v.handle}) · {v.category}
                      {v.city ? ` · ${[v.city, v.state, v.country].filter(Boolean).join(', ')}` : ''}
                      {v.creatorAge ? ` · Age ${v.creatorAge}` : ''}
                    </div>
                    {v.moderationReason && (
                      <div className="text-xs font-bold text-red-700 mt-1">
                        Reason: {v.moderationReason}
                      </div>
                    )}
                  </div>
                </div>

                {/* Owner Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onModerateVideo(v.id, 'approved')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTogglePinVideo(v.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      v.pinnedTop
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#FFE4E8] text-[#881337] hover:bg-[#FECDD3]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{v.pinnedTop ? 'Pinned' : 'Top Pin'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onModerateVideo(v.id, 'warning', `Warning: ${rejectReason}`);
                      onWarnChannel(v.handle);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Warn</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onModerateVideo(v.id, 'rejected', rejectReason)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteVideo(v.id)}
                    aria-label="Delete video"
                    className="w-8 h-8 rounded-lg bg-white border border-[#FECDD3] hover:bg-red-50 text-red-700 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Creators / Users Management (Views, Likes, Subscribers & Private Earning visible ONLY to Owner) */}
      {(activeSubTab === 'all' || activeSubTab === 'creators') && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 pt-2">
            <Users className="w-4 h-4 text-[#E11D48]" />
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519]">
              Creators / Customers — Warning, Block &amp; Private Earning ({channels.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredChannels.map((ch) => {
            const chVideos = videos.filter(
              (v) => v.handle === ch.handle && v.moderationStatus !== 'rejected'
            );
            const chViews = chVideos.reduce((acc, v) => acc + v.views, 0);
            const chLikes = chVideos.reduce((acc, v) => acc + v.likes, 0);
            const chEarning = calculateChannelMonetization(chViews, chLikes, ch.subscribers);

            return (
              <div
                key={ch.id}
                className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-display text-xs font-extrabold text-white shrink-0"
                      style={{ backgroundColor: ch.avatarBg }}
                    >
                      {ch.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                        {ch.name}
                      </div>
                      <div className="text-xs text-[#881337] font-mono-num truncate">
                        {ch.handle} · {ch.category}
                      </div>
                      {(ch.email || ch.phone) && (
                        <div className="text-[11px] font-mono-num text-[#6B122B] truncate">
                          {ch.email}
                          {ch.phone ? ` · ${ch.phone}` : ''}
                        </div>
                      )}
                      <div className="text-[11px] font-bold mt-0.5 text-[#BE123C]">
                        Warnings: {ch.warnings} · {ch.suspended ? 'Posting Blocked' : 'Active'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onWarnChannel(ch.handle)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Warn
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSuspendChannel(ch.handle)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        ch.suspended
                          ? 'bg-emerald-700 text-white'
                          : 'bg-red-700 text-white'
                      }`}
                    >
                      {ch.suspended ? 'Unblock' : 'Block Post'}
                    </button>
                  </div>
                </div>

                {/* Live Channel Stats (Views, Likes, Subscribers) + Owner-Only Private Earning */}
                <div className="grid grid-cols-4 gap-1.5 pt-2.5 border-t border-[#FECDD3] text-center">
                  <div className="rounded-xl bg-white border border-[#FECDD3] py-1.5 px-1">
                    <div className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#881337]">
                      <Eye className="w-3 h-3 text-[#E11D48]" />
                      <span>Views</span>
                    </div>
                    <div className="font-mono-num text-xs font-extrabold text-[#4C0519]">
                      {formatCompactCount(chViews)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#FECDD3] py-1.5 px-1">
                    <div className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#881337]">
                      <Heart className="w-3 h-3 text-[#E11D48]" />
                      <span>Likes</span>
                    </div>
                    <div className="font-mono-num text-xs font-extrabold text-[#4C0519]">
                      {formatCompactCount(chLikes)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#FECDD3] py-1.5 px-1">
                    <div className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#881337]">
                      <Users className="w-3 h-3 text-[#E11D48]" />
                      <span>Subs</span>
                    </div>
                    <div className="font-mono-num text-xs font-extrabold text-[#4C0519]">
                      {formatCompactCount(ch.subscribers)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 py-1.5 px-1">
                    <div className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-800">
                      <IndianRupee className="w-3 h-3 text-emerald-700" />
                      <span>Earning</span>
                    </div>
                    <div className="font-mono-num text-xs font-extrabold text-emerald-800">
                      {chEarning.isUnlocked
                        ? `₹${chEarning.estimatedRupees.toLocaleString('en-IN')}`
                        : '₹0'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Monthly Giveaway Control */}
      {(activeSubTab === 'all' || activeSubTab === 'giveaway') && (
        <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#4C0519]">
                Monthly Giveaway Payout (1 Time / Month)
              </h2>
              <p className="text-xs sm:text-sm text-[#881337]">
                Top 3 creators ranked by live views receive 1st (Gold Crown), 2nd (Silver Crown), and 3rd (Bronze Crown) monthly giveaway recognition.
              </p>
            </div>
            <button
              type="button"
              onClick={onDeclareMonthlyGiveaway}
              className="px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              <span>Declare This Month&apos;s Top 3 Winners</span>
            </button>
          </div>

          {giveawayHistory.length === 0 ? (
            <p className="text-xs text-[#881337]">
              No monthly giveaway declared yet. Click the button above to lock in this month&apos;s 1st, 2nd & 3rd place winners based on live views!
            </p>
          ) : (
            <div className="space-y-3">
              {giveawayHistory.map((rec, i) => (
                <div
                  key={`${rec.monthLabel}-${i}`}
                  className="p-4 rounded-2xl bg-white border border-[#FECDD3] space-y-2"
                >
                  <div className="text-xs font-extrabold text-[#BE123C]">
                    {rec.monthLabel} · Declared {rec.declaredAt}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {rec.winners.map((w) => (
                      <div
                        key={w.rank}
                        className="p-2.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs"
                      >
                        <div className="font-extrabold text-[#4C0519]">
                          #{w.rank} {w.channelName}
                        </div>
                        <div className="font-mono-num text-[#881337]">
                          {formatCompactCount(w.views)} views · {w.prize}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}
