import {
  Activity,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  Film,
  Hash,
  Image as ImageIcon,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  AppActivityEvent,
  AppSectionKey,
  AppTelemetrySession,
} from '../types';
import { VajraChannel, VajraChannelPost } from './SamvadUpdatesChannelsPanel';

interface OwnerTelemetrySectionProps {
  appKey: AppSectionKey;
  appLabel: string;
  sessions: AppTelemetrySession[];
  activities: AppActivityEvent[];
  loading: boolean;
  errorMsg: string | null;
  searchQuery: string;
  vajraChannels?: VajraChannel[];
  vajraPosts?: VajraChannelPost[];
  onRefresh: () => void;
  onDeleteVajraPost?: (postId: string) => void;
  onModerateVajraPost?: (postId: string, status: 'approved' | 'rejected') => void;
}

function formatTimeStamp(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDuration(ms?: number): string {
  if (!ms || ms < 1000) return '< 1s';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function isVideoMediaUrl(url: string, mediaType?: string): boolean {
  if (mediaType === 'video') return true;
  return /\.(mp4|webm|mov|m4v|3gp|mkv)(\?|#|$)/i.test(url) || url.startsWith('data:video/');
}

export function OwnerTelemetrySection({
  appKey,
  appLabel,
  sessions,
  activities,
  loading,
  errorMsg,
  searchQuery,
  vajraChannels = [],
  vajraPosts = [],
  onRefresh,
  onDeleteVajraPost,
  onModerateVajraPost,
}: OwnerTelemetrySectionProps) {
  const q = searchQuery.trim().toLowerCase();

  const appSessions = sessions.filter((s) => {
    const matchesApp =
      s.currentApp === appKey || (Array.isArray(s.appsVisited) && s.appsVisited.includes(appKey));
    if (!matchesApp) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.uid.toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q)
    );
  });

  const appActivities = activities.filter((a) => {
    if (a.app !== appKey) return false;
    if (!q) return true;
    return (
      a.userName.toLowerCase().includes(q) ||
      a.userEmail.toLowerCase().includes(q) ||
      a.uid.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q) ||
      (a.channelId || '').toLowerCase().includes(q) ||
      (a.channelHandle || '').toLowerCase().includes(q)
    );
  });

  const activeNowCount = appSessions.filter((s) => s.isOnline).length;
  const uniqueEmails = new Set(appSessions.map((s) => s.email.toLowerCase())).size;

  return (
    <div className="space-y-4">
      {/* Section Header + Live Counters */}
      <section className="rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#9F1239]">
              <Activity className="w-4 h-4 text-[#E11D48]" />
              <span>{appLabel} — Live Users, Email ID, Entry &amp; Activity Monitor</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
              Kis User ne Entry Kiya, Email ID, Time, Active Duration &amp; Published Content
            </h2>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Live Data</span>
          </button>
        </div>

        {/* Clean Tabular Metric Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
            <div className="text-[11px] font-bold text-[#881337]">Active Right Now</div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-emerald-700 mt-0.5">
              {activeNowCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
            <div className="text-[11px] font-bold text-[#881337]">Total Sessions</div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-[#4C0519] mt-0.5">
              {appSessions.length}
            </div>
          </div>
          <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
            <div className="text-[11px] font-bold text-[#881337]">Verified Emails / IDs</div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-[#4C0519] mt-0.5">
              {uniqueEmails}
            </div>
          </div>
          <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
            <div className="text-[11px] font-bold text-[#881337]">Section Activities</div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-[#BE123C] mt-0.5">
              {appActivities.length}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-bold text-red-800">
            {errorMsg}
          </div>
        )}
      </section>

      {/* 1. User Sessions Table / Cards (Email ID, UID, Entry Time, Active Duration) */}
      <section className="rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#E11D48]" />
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
              User Entries, Email ID &amp; Active Time in {appLabel} ({appSessions.length})
            </h3>
          </div>
        </div>

        {loading && appSessions.length === 0 ? (
          <div className="py-6 text-center text-xs font-bold text-[#881337]">
            Loading live user sessions...
          </div>
        ) : appSessions.length === 0 ? (
          <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-6 text-center text-xs font-bold text-[#881337]">
            Abhi is section ({appLabel}) me koi user entry record nahi mila. Koi user ya aap khud is app ko kholte hi yahan turant Email ID, Entry Time aur Active Duration dikhega.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {appSessions.map((sess) => (
              <div
                key={sess.sessionId}
                className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                        {sess.name}
                      </span>
                      <span className="text-[10px] font-bold text-[#7A1B35]">
                        ({sess.role})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums font-bold text-[#BE123C] mt-0.5 break-all">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>{sess.email}</span>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#6B122B] mt-0.5 truncate">
                      UID: {sess.uid}
                      {sess.phone ? ` · Ph: ${sess.phone}` : ''}
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 ${
                      sess.isOnline
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white border border-[#FDA4AF] text-[#881337]'
                    }`}
                  >
                    {sess.isOnline ? 'ACTIVE NOW' : 'LEFT / IDLE'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-[#FECDD3] text-[11px]">
                  <div>
                    <div className="text-[#881337] font-semibold flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Entry Time</span>
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[#4C0519] mt-0.5">
                      {formatTimeStamp(sess.entryAtMs)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[#881337] font-semibold">Last Active / Left</div>
                    <div className="font-mono tabular-nums font-bold text-[#4C0519] mt-0.5">
                      {formatTimeStamp(sess.leftAtMs || sess.lastSeenAtMs)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[#881337] font-semibold">Active Duration</div>
                    <div className="font-mono tabular-nums font-extrabold text-emerald-800 mt-0.5">
                      {formatDuration(sess.activeDurationMs)} · {sess.currentTab}
                    </div>
                  </div>
                </div>

                {/* Login Date/Time + Permissions & Do's/Don'ts Rules Summary */}
                <div className="rounded-xl bg-white border border-[#FECDD3] px-3 py-2 text-[11px] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#881337]">
                      Login Date &amp; Time:{' '}
                      <strong className="text-[#4C0519]">
                        {sess.loginDateTime || formatTimeStamp(sess.entryAtMs)}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                      <ShieldCheck className="w-3 h-3" />
                      {sess.acceptedRules !== false ? 'Rules Accepted ✓' : 'Pending Rules'}
                    </span>
                  </div>
                  <p className="text-[10px] font-semibold text-[#6B122B]">
                    {sess.permissionsSummary ||
                      'Do: Original Videos, Safe Chat, VajraSetu Posts & Comments · Do Not: Copyright, Scam, Piracy'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Section-Wise Published Content & Activity Log (with Email, Channel ID & Media Preview) */}
      <section className="rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-[#E11D48]" />
          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
            {appLabel} Activity Feed — Kya Publish Kiya, Kis Email/ID se &amp; Video/Image Preview ({appActivities.length})
          </h3>
        </div>

        {appActivities.length === 0 ? (
          <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-6 text-center text-xs font-bold text-[#881337]">
            Abhi {appLabel} me koi naya publish, chat ya entry activity nahi aayi hai.
          </div>
        ) : (
          <div className="space-y-2.5">
            {appActivities.slice(0, 60).map((act) => (
              <div
                key={act.id}
                className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {act.mediaUrl ? (
                    isVideoMediaUrl(act.mediaUrl, act.mediaType) ? (
                      <video
                        src={act.mediaUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-28 h-20 rounded-xl object-cover bg-black shrink-0 border border-black/15"
                      />
                    ) : (
                      <img
                        src={act.mediaUrl}
                        alt={act.summary}
                        referrerPolicy="no-referrer"
                        className="w-24 h-20 rounded-xl object-cover bg-[#1a0208] shrink-0 border border-[#FDA4AF]"
                      />
                    )
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#FECDD3] flex items-center justify-center shrink-0 text-[#BE123C]">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-display font-extrabold text-[#4C0519]">
                        {act.userName}
                      </span>
                      <span className="text-[#881337]" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-bold text-[#BE123C] break-all">
                        {act.userEmail}
                      </span>
                      <span className="text-[#881337]" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-[11px] text-[#6B122B]">
                        UID: {act.uid}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-bold text-[#4C0519]">
                      {act.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums text-[#7A1B35]">
                      <span>{act.createdAt}</span>
                      {(act.channelHandle || act.channelId) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-extrabold text-[#4C0519]">
                            <Hash className="w-3 h-3 text-[#E11D48]" />
                            {act.channelHandle ? `${act.channelHandle} ` : ''}
                            {act.channelId ? `(ID: ${act.channelId})` : ''}
                          </span>
                        </>
                      )}
                      {act.channelName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Channel: {act.channelName}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Dedicated VajraSetu Channels & Broadcast Posts Moderation inside Panel 3 */}
      {appKey === 'vajrasetu' && (
        <section className="rounded-3xl bg-[#FFFDFB] border border-[#F5D37A] p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#B45309]" />
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519]">
                VajraSetu All Channels ({vajraChannels.length}) &amp; Broadcast Posts ({vajraPosts.length})
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {vajraChannels.map((ch) => (
              <div
                key={ch.id}
                className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-extrabold text-[#4C0519] truncate">
                    {ch.nameEn}
                  </span>
                  <span className="font-mono tabular-nums text-[10px] font-extrabold text-emerald-800">
                    {(ch.baseSubscribers + (ch.subscriberUids?.length || 0)).toLocaleString('en-IN')} subs
                  </span>
                </div>
                <div className="font-mono tabular-nums text-[11px] font-bold text-[#BE123C] truncate">
                  {ch.handle} · ID: {ch.id}
                </div>
                <div className="text-[11px] text-[#7A1B35] truncate">
                  Owner: {ch.ownerName} (UID: {ch.ownerUid}) · {ch.category}
                </div>
              </div>
            ))}
          </div>

          {vajraPosts.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[#FECDD3]">
              <h4 className="text-xs font-extrabold text-[#4C0519]">
                Published VajraSetu Broadcast Posts (Video, Image &amp; Polls)
              </h4>
              {vajraPosts.slice(0, 40).map((post) => {
                const ch = vajraChannels.find((c) => c.id === post.channelId);
                return (
                  <div
                    key={post.id}
                    className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {post.mediaType === 'video' && post.mediaUrl ? (
                        <video
                          src={post.mediaUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-28 h-20 rounded-xl object-cover bg-black shrink-0"
                        />
                      ) : post.mediaType === 'photo' && post.mediaUrl ? (
                        <img
                          src={post.mediaUrl}
                          alt={post.authorName}
                          referrerPolicy="no-referrer"
                          className="w-24 h-20 rounded-xl object-cover shrink-0"
                        />
                      ) : null}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#9F1239]">
                          <span className="font-mono tabular-nums">
                            {ch?.handle || post.authorHandle} (Ch ID: {post.channelId})
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>By {post.authorName} (UID: {post.authorUid})</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Eye className="w-3 h-3" /> {post.views}
                          </span>
                          {post.status && (
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                post.status === 'rejected'
                                  ? 'bg-red-100 text-red-800'
                                  : post.status === 'pending'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {post.status}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#4C0519] line-clamp-2">
                          {post.textEn || post.textHi || post.pollQuestion || post.originalFileName}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {onModerateVajraPost && !post.isDefault && (
                        <>
                          <button
                            type="button"
                            onClick={() => onModerateVajraPost(post.id, 'approved')}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onModerateVajraPost(post.id, 'rejected')}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                      {onDeleteVajraPost && !post.isDefault && (
                        <button
                          type="button"
                          onClick={() => onDeleteVajraPost(post.id)}
                          className="px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
