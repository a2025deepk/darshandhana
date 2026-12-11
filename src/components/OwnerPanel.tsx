import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Eye,
  Heart,
  IndianRupee,
  LogIn,
  Pin,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import {
  calculateChannelMonetization,
  formatCompactCount,
} from '../data/initialData';
import {
  CreatorChannel,
  GiveawayRecord,
  ModerationStatus,
  VideoItem,
} from '../types';

interface OwnerPanelProps {
  videos: VideoItem[];
  channels: CreatorChannel[];
  giveawayHistory: GiveawayRecord[];
  isOwnerAuthenticated: boolean;
  onSignIn: () => void;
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
}

const REJECT_REASONS = [
  'Adult / 18+ Content',
  'Misleading / Bharamak Info',
  'Fake Claim / Scam',
  'Spam / Policy Violation',
];

export function OwnerPanel({
  videos,
  channels,
  giveawayHistory,
  isOwnerAuthenticated,
  onSignIn,
  onModerateVideo,
  onTogglePinVideo,
  onDeleteVideo,
  onWarnChannel,
  onToggleSuspendChannel,
  onDeclareMonthlyGiveaway,
}: OwnerPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ModerationStatus>('all');
  const [search, setSearch] = useState('');
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [activeSubTab, setActiveSubTab] = useState<'videos' | 'creators' | 'giveaway'>('videos');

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
    <div className="space-y-5">
      {/* Owner Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#4C0519] via-[#881337] to-[#BE123C] text-white p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
              <ShieldCheck className="w-4 h-4" />
              <span>DarshanDhana Owner Control Center</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold mt-1">
              Video Moderation, Safety & Monthly Giveaway
            </h1>
            <p className="text-xs sm:text-sm text-rose-100 mt-1 max-w-xl">
              Sabhi creators aur videos par full control: adult ya bharamak video par warning dein, post cancel/reject karein, aur har mahine 1st/2nd/3rd giveaway declare karein.
            </p>
          </div>
          {!isOwnerAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2.5 rounded-xl bg-white text-[#881337] hover:bg-rose-50 text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Owner Google Login</span>
            </button>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
            <div className="text-[11px] text-rose-200">Total Creators</div>
            <div className="font-mono-num text-xl font-extrabold mt-0.5">{channels.length}</div>
          </div>
          <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
            <div className="text-[11px] text-rose-200">Live Videos</div>
            <div className="font-mono-num text-xl font-extrabold mt-0.5">{liveCount}</div>
          </div>
          <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
            <div className="text-[11px] text-rose-200">Warned / Rejected</div>
            <div className="font-mono-num text-xl font-extrabold mt-0.5">
              {warnedCount} / {rejectedCount}
            </div>
          </div>
          <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
            <div className="text-[11px] text-rose-200">Platform Views</div>
            <div className="font-mono-num text-xl font-extrabold mt-0.5">
              {formatCompactCount(totalViews)}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#FFE4E8] border border-[#FECDD3]">
          <button
            type="button"
            onClick={() => setActiveSubTab('videos')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
              activeSubTab === 'videos'
                ? 'bg-[#E11D48] text-white'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            Video Control ({videos.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('creators')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeSubTab === 'creators'
                ? 'bg-[#E11D48] text-white'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Creators ({channels.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('giveaway')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeSubTab === 'giveaway'
                ? 'bg-[#E11D48] text-white'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Monthly Giveaway</span>
          </button>
        </div>

        {activeSubTab !== 'giveaway' && (
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[#9F1239] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search videos or creators..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#FDA4AF] text-xs text-[#4C0519]"
            />
          </div>
        )}
      </div>

      {/* Sub-Tab 1: Video Moderation Control */}
      {activeSubTab === 'videos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'approved', 'warning', 'rejected'] as const).map((st) => (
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
                  {st}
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
                            : v.moderationStatus === 'warning'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }
                      >
                        {v.moderationStatus === 'approved'
                          ? 'Approved · Live'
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
      {activeSubTab === 'creators' && (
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
      )}

      {/* Sub-Tab 3: Monthly Giveaway Control */}
      {activeSubTab === 'giveaway' && (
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
    </div>
  );
}
