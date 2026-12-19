import {
  Bookmark,
  CheckCircle2,
  Clapperboard,
  Edit3,
  Eye,
  Film,
  Heart,
  IndianRupee,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Music,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import {
  calculateChannelMonetization,
  formatCompactCount,
  MONETIZATION_RULES,
  VIDEO_CATEGORIES,
} from '../data/initialData';
import { CreatorChannel, VideoItem, WeatherState } from '../types';
import { ChannelUpdatesSection } from './ChannelUpdatesSection';
import { WeatherIcon } from './WeatherIcon';

interface ProfileAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface ProfileViewProps {
  coins: number;
  weather: WeatherState;
  channels: CreatorChannel[];
  activeChannelId: string;
  viewingChannelHandle: string | null;
  videos: VideoItem[];
  likedIds: Set<string>;
  savedIds: Set<string>;
  subscribedHandles: Set<string>;
  authUser: ProfileAuthUser | null;
  isOwnerAuthenticated: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectActiveChannel: (id: string) => void;
  onCreateChannel: (channel: CreatorChannel) => void;
  onClearViewingChannel: () => void;
  onToggleSubscribe: (handle: string) => void;
  onWatchVideo: (video: VideoItem) => void;
  onOpenWeather: () => void;
  onOpenOwner: () => void;
  onEditOwnVideo?: (video: VideoItem) => void;
  onDeleteOwnVideo?: (videoId: string) => void;
  onToast?: (msg: string) => void;
}

const AVATAR_COLORS = ['#E11D48', '#BE123C', '#9F1239', '#C2410C', '#15803D', '#7C3AED'];

function maskDisplayName(name?: string | null): string {
  if (!name || !name.trim()) return 'Creator';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[1][0]}***`;
  }
  const single = parts[0];
  return single.length > 2 ? `${single.slice(0, Math.min(7, single.length - 1))}***` : `${single[0]}***`;
}

export function ProfileView({
  coins,
  weather,
  channels,
  activeChannelId,
  viewingChannelHandle,
  videos,
  likedIds,
  savedIds,
  subscribedHandles,
  authUser,
  isOwnerAuthenticated,
  onSignIn,
  onSignOut,
  onSelectActiveChannel,
  onCreateChannel,
  onClearViewingChannel,
  onToggleSubscribe,
  onWatchVideo,
  onOpenWeather,
  onOpenOwner,
  onEditOwnVideo,
  onDeleteOwnVideo,
  onToast,
}: ProfileViewProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Village Life');
  const [newBio, setNewBio] = useState('');
  const [newColor, setNewColor] = useState(AVATAR_COLORS[0]);
  const [channelFormError, setChannelFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isOwnUpload = (v: VideoItem) =>
    !isViewingExternal &&
    (v.id.startsWith('upload-') || Boolean(authUser && v.ownerUid === authUser.uid));

  const userChannels = channels.filter((c) => c.isUserOwned);
  const currentChannel = viewingChannelHandle
    ? channels.find((c) => c.handle === viewingChannelHandle) ?? userChannels[0]
    : channels.find((c) => c.id === activeChannelId) ?? userChannels[0];

  const isViewingExternal = Boolean(
    viewingChannelHandle && !currentChannel?.isUserOwned
  );

  const channelVideos = videos.filter(
    (v) =>
      v.moderationStatus !== 'rejected' &&
      (v.handle === currentChannel?.handle ||
        (!isViewingExternal && (v.id.startsWith('upload-') || (authUser && v.ownerUid === authUser.uid))))
  );
  const totalViews = channelVideos.reduce((acc, v) => acc + v.views, 0);
  const totalLikes = channelVideos.reduce(
    (acc, v) => acc + v.likes + (likedIds.has(v.id) ? 1 : 0),
    0
  );
  const displaySubs =
    (currentChannel?.subscribers ?? 0) +
    (currentChannel && subscribedHandles.has(currentChannel.handle) ? 1 : 0);

  const monetization = calculateChannelMonetization(totalViews, totalLikes, displaySubs);

  // Earning is strictly PRIVATE: visible ONLY to the channel's own account OR the verified app Owner!
  const canSeeChannelEarning =
    (!isViewingExternal && Boolean(currentChannel?.isUserOwned)) || isOwnerAuthenticated;

  const likedVideos = videos.filter((v) => likedIds.has(v.id) && v.moderationStatus !== 'rejected');
  const savedVideos = videos.filter((v) => savedIds.has(v.id) && v.moderationStatus !== 'rejected');

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setChannelFormError(null);

    const cleanName = newName.trim();
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanPhone = newPhone.replace(/[\s-]/g, '');

    if (!cleanName) {
      setChannelFormError('Channel name zaruri hai.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@gmail\.com$/i.test(cleanEmail)) {
      setChannelFormError('Valid Gmail address zaruri hai (e.g. yourname@gmail.com).');
      return;
    }
    if (!cleanPhone || !/^\+?\d{10,13}$/.test(cleanPhone)) {
      setChannelFormError('Valid 10-digit Phone number zaruri hai.');
      return;
    }

    const rawHandle = newHandle.trim() || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const formattedHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const initials =
      cleanName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('') || 'CH';

    const created: CreatorChannel = {
      id: `ch-user-${Date.now()}`,
      name: cleanName,
      handle: formattedHandle,
      category: newCategory,
      bio: newBio.trim() || `${cleanName} official channel on DarshanDhana.`,
      avatarBg: newColor,
      avatarInitials: initials,
      subscribers: 0,
      warnings: 0,
      suspended: false,
      isUserOwned: true,
      email: cleanEmail,
      phone: cleanPhone,
    };

    onCreateChannel(created);
    setNewName('');
    setNewHandle('');
    setNewEmail('');
    setNewPhone('');
    setNewBio('');
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Firebase Google Account Card */}
      {!isViewingExternal && (
        <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          {authUser ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl overflow-hidden bg-[#E11D48] text-white font-display font-extrabold flex items-center justify-center shrink-0">
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt={authUser.displayName ?? 'User'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(authUser.displayName || 'U').slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold text-[#4C0519] truncate flex items-center gap-1.5">
                    <span>{maskDisplayName(authUser.displayName)}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFE4E8] text-[#881337] text-[10px] font-bold">
                      <Lock className="w-2.5 h-2.5" />
                      Private
                    </span>
                  </div>
                  <div className="text-xs text-[#881337] truncate">
                    Account Connected · Cloud Sync Active
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3.5 py-2 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <div>
                <div className="font-display text-sm font-extrabold text-[#4C0519]">
                  Sign in with Google to Sync Your Channels
                </div>
                <p className="text-xs text-[#881337] mt-0.5">
                  Apne videos, channels, likes aur private earning Firebase Cloud me save rakhne ke liye login karein.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Continue with Google</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Switch back bar when inspecting another creator's channel */}
      {isViewingExternal && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClearViewingChannel}
            className="px-3.5 py-2 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-xs font-extrabold text-[#4C0519] cursor-pointer"
          >
            ← Back to My Separate Channels
          </button>
        </div>
      )}

      {/* Channel Header Card */}
      {currentChannel && (
        <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-2xl text-white font-display text-xl font-extrabold flex items-center justify-center shadow-md shrink-0"
                style={{ backgroundColor: currentChannel.avatarBg }}
              >
                {currentChannel.avatarInitials}
              </div>
              <div>
                <h1 className="font-display text-xl font-extrabold text-[#4C0519]">
                  {currentChannel.name}
                </h1>
                <p className="text-xs sm:text-sm font-semibold text-[#881337]">
                  {currentChannel.handle} · {currentChannel.category}
                </p>
                <p className="text-xs text-[#6B122B] mt-1.5 max-w-lg">{currentChannel.bio}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isViewingExternal ? (
                <button
                  type="button"
                  onClick={() => onToggleSubscribe(currentChannel.handle)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                    subscribedHandles.has(currentChannel.handle)
                      ? 'bg-[#FFE4E8] text-[#881337]'
                      : 'bg-[#E11D48] text-white'
                  }`}
                >
                  {subscribedHandles.has(currentChannel.handle) ? 'Subscribed' : 'Subscribe'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCreateForm((s) => !s)}
                  className="px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Separate Channel</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Channel Stats Strip: Views, Likes & Subscribers for every ID / Created Channel */}
          <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[#FECDD3]">
            <div className="rounded-2xl bg-white border border-[#FECDD3] p-3 text-center">
              <div className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-[#881337]">
                <Eye className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>Views</span>
              </div>
              <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
                {formatCompactCount(totalViews)}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-[#FECDD3] p-3 text-center">
              <div className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-[#881337]">
                <Heart className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>Likes</span>
              </div>
              <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
                {formatCompactCount(totalLikes)}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-[#FECDD3] p-3 text-center">
              <div className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-[#881337]">
                <Users className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>Subscribers</span>
              </div>
              <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#4C0519] mt-0.5">
                {formatCompactCount(displaySubs)}
              </div>
            </div>
          </div>

          {/* Separate User Channels Switcher */}
          {!isViewingExternal && userChannels.length > 0 && (
            <div className="pt-3 border-t border-[#FECDD3] flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#881337]">Your Channels:</span>
              {userChannels.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectActiveChannel(ch.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    ch.id === currentChannel.id
                      ? 'bg-[#E11D48] text-white'
                      : 'bg-white border border-[#FECDD3] text-[#6B122B] hover:bg-[#FFE4E8]'
                  }`}
                >
                  {ch.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create New Separate Channel Form (Gmail & Phone Number Mandatory!) */}
      {showCreateForm && !isViewingExternal && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-3xl bg-white border-2 border-[#FDA4AF] p-5 shadow-md space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-extrabold text-[#4C0519]">
              Create a New Separate Channel
            </h2>
            <p className="text-xs text-[#881337] mt-0.5">
              Apna channel banane ke liye Gmail aur Phone Number bharna zaruri hai.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#881337] mb-1">
                Channel Name *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Kaua Kol Kitchen Vlogs"
                className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#881337] mb-1">
                Channel Handle
              </label>
              <input
                type="text"
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="@kauakol_vlogs"
                className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#881337] mb-1">
                Gmail Address (Zaruri) *
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#881337] mb-1">
                Phone Number (Zaruri) *
              </label>
              <input
                type="tel"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#881337] mb-1">Category *</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm font-semibold text-[#4C0519]"
              >
                {VIDEO_CATEGORIES.filter((c) => c !== 'All' && c !== 'My Uploads').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#881337] mb-1">Avatar Color</label>
              <div className="flex items-center gap-2 pt-1.5">
                {AVATAR_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setNewColor(col)}
                    className={`w-7 h-7 rounded-full cursor-pointer ${
                      newColor === col ? 'ring-2 ring-offset-2 ring-[#4C0519]' : ''
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#881337] mb-1">Channel Bio</label>
            <input
              type="text"
              value={newBio}
              onChange={(e) => setNewBio(e.target.value)}
              placeholder="Tell viewers what videos you create..."
              className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519]"
            />
          </div>
          {channelFormError && (
            <p className="text-xs font-bold text-[#BE123C]">{channelFormError}</p>
          )}
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-xl bg-[#FFE4E8] text-[#881337] text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
            >
              Create Channel
            </button>
          </div>
        </form>
      )}

      {/* Private Reward Points & Eligibility (ONLY visible to Channel Creator & Owner!) */}
      {canSeeChannelEarning && (
        <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#BE123C]">
                <Lock className="w-3.5 h-3.5" />
                <span>Private Reward Points (Only visible to you &amp; Owner)</span>
              </div>
              <h2 className="font-display text-lg font-extrabold text-[#4C0519] mt-0.5 flex items-center gap-1.5">
                {monetization.isUnlocked ? (
                  <>
                    <IndianRupee className="w-4 h-4 text-emerald-700" />
                    <span>Est. Reward Points: {monetization.estimatedRupees.toLocaleString('en-IN')} pts</span>
                  </>
                ) : (
                  <span>Complete Tasks to Earn Reward Points</span>
                )}
              </h2>
            </div>

            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
                monetization.isUnlocked
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#FFE4E8] text-[#881337]'
              }`}
            >
              {monetization.isUnlocked ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{monetization.isUnlocked ? 'Milestone Reached' : 'Private · In Progress'}</span>
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#FECDD3] space-y-2">
            <div className="flex justify-between text-xs font-bold text-[#4C0519]">
              <span>Activity Milestone (1,000 Views)</span>
              <span className="font-mono-num text-[#BE123C]">
                {formatCompactCount(totalViews)} / {MONETIZATION_RULES.minViews.toLocaleString()} views
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#FFE4E8] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  monetization.isUnlocked ? 'bg-emerald-600' : 'bg-[#E11D48]'
                }`}
                style={{ width: `${monetization.viewsPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#881337]">
              Users can earn reward points by completing tasks, rewards are not guaranteed. Any points shown are estimates only and have no fixed cash value.
            </p>
          </div>
        </section>
      )}

      {/* Channel Updates — Auto Copyright Protection + Admin Approve/Reject Queue */}
      {currentChannel && (
        <ChannelUpdatesSection
          channelHandle={currentChannel.handle}
          channelName={currentChannel.name}
          channelAvatarBg={currentChannel.avatarBg}
          channelAvatarInitials={currentChannel.avatarInitials}
          authUser={authUser}
          isOwnerAuthenticated={isOwnerAuthenticated}
          onToast={onToast}
        />
      )}

      {/* Channel Videos */}
      <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#BE123C]" />
            <h2 className="font-display text-base font-extrabold text-[#4C0519]">
              Videos by {currentChannel?.name} ({channelVideos.length})
            </h2>
          </div>

          {!isViewingExternal && (
            <button
              type="button"
              onClick={onOpenWeather}
              className="px-3 py-1.5 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] flex items-center gap-1.5 text-xs font-bold text-[#4C0519] cursor-pointer"
            >
              <WeatherIcon condition={weather.condition} className="w-4 h-4" />
              <MapPin className="w-3.5 h-3.5 text-[#BE123C]" />
              <span>{weather.city}</span>
            </button>
          )}
        </div>

        {channelVideos.length === 0 ? (
          <p className="text-sm text-[#881337]">
            No videos uploaded on this channel yet. Tap Create (+) to record or upload!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {channelVideos.map((v) => {
              const ownItem = isOwnUpload(v);
              return (
                <div
                  key={v.id}
                  className="flex flex-col gap-2 p-2.5 rounded-2xl bg-white border border-[#FECDD3] hover:border-[#E11D48] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onWatchVideo(v)}
                    className="flex items-center gap-3 text-left cursor-pointer w-full"
                  >
                    {v.thumbnail ? (
                      <img
                        src={v.thumbnail}
                        alt={v.title}
                        referrerPolicy="no-referrer"
                        className="w-20 h-14 rounded-xl object-cover shrink-0 bg-[#4C0519]"
                      />
                    ) : (
                      <div className="w-20 h-14 rounded-xl shrink-0 bg-gradient-to-br from-[#E11D48] to-[#7C3AED] text-white flex items-center justify-center p-1 text-center text-[10px] font-extrabold leading-tight">
                        {v.mediaKind === 'audio'
                          ? 'Audio'
                          : v.mediaKind === 'card'
                            ? 'Card'
                            : v.mediaKind === 'moment'
                              ? 'Moment'
                              : 'Video'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xs font-bold text-[#4C0519] line-clamp-2">
                        {v.title}
                      </div>
                      <div className="text-[11px] text-[#881337] mt-1 flex flex-wrap items-center gap-1 font-mono-num">
                        {v.mediaKind === 'audio' ? (
                          <Music className="w-3 h-3 text-purple-600 shrink-0" />
                        ) : v.mediaKind === 'card' || v.mediaKind === 'moment' ? (
                          <Sparkles className="w-3 h-3 text-amber-600 shrink-0" />
                        ) : v.format === 'short' ? (
                          <Clapperboard className="w-3 h-3 shrink-0" />
                        ) : (
                          <Play className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate">
                          {formatCompactCount(v.views)} views · {formatCompactCount(v.likes + (likedIds.has(v.id) ? 1 : 0))} likes
                        </span>
                      </div>
                      {(v.language || v.country || v.mediaKind === 'audio' || v.mediaKind === 'card' || v.mediaKind === 'moment') && (
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          {v.mediaKind === 'audio' && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                              Audio
                            </span>
                          )}
                          {v.mediaKind === 'card' && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                              Royal Card
                            </span>
                          )}
                          {v.mediaKind === 'moment' && (
                            <span className="px-1.5 py-0.5 rounded bg-pink-100 text-pink-900 text-[10px] font-bold">
                              Moment
                            </span>
                          )}
                          {v.language && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FFE4E8] text-[#881337] text-[10px] font-bold">
                              {v.language}
                            </span>
                          )}
                          {v.country && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                              {v.country}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>

                  {ownItem && (onEditOwnVideo || onDeleteOwnVideo) && (
                    <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#FFE4E8]">
                      {onEditOwnVideo && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditOwnVideo(v);
                          }}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      )}
                      {onDeleteOwnVideo &&
                        (confirmDeleteId === v.id ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                                onDeleteOwnVideo(v.id);
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[32px] px-2 py-1 rounded-lg bg-[#FFF5F7] border border-[#FECDD3] text-[#4C0519] text-[11px] font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(v.id);
                            }}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Liked & Saved Library (for personal profile) */}
      {!isViewingExternal && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#E11D48]" />
                <h2 className="font-display text-base font-extrabold text-[#4C0519]">
                  Liked Videos ({likedVideos.length})
                </h2>
              </div>
            </div>
            {likedVideos.length === 0 ? (
              <p className="text-xs text-[#881337]">Videos you like will appear here.</p>
            ) : (
              <div className="space-y-2">
                {likedVideos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onWatchVideo(v)}
                    className="w-full flex items-center gap-3 p-2 rounded-xl bg-white hover:bg-[#FFF5F7] border border-[#FECDD3] text-left cursor-pointer"
                  >
                    <img
                      src={v.thumbnail}
                      alt={v.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-11 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#4C0519] truncate">{v.title}</div>
                      <div className="text-[11px] text-[#881337] font-mono-num">
                        {v.handle} · {formatCompactCount(v.views)} views
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#BE123C]" />
              <h2 className="font-display text-base font-extrabold text-[#4C0519]">
                Saved Watchlist ({savedVideos.length})
              </h2>
            </div>
            {savedVideos.length === 0 ? (
              <p className="text-xs text-[#881337]">
                Save videos while watching to keep them here.
              </p>
            ) : (
              <div className="space-y-2">
                {savedVideos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onWatchVideo(v)}
                    className="w-full flex items-center gap-3 p-2 rounded-xl bg-white hover:bg-[#FFF5F7] border border-[#FECDD3] text-left cursor-pointer"
                  >
                    <img
                      src={v.thumbnail}
                      alt={v.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-11 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#4C0519] truncate">{v.title}</div>
                      <div className="text-[11px] text-[#881337] font-mono-num">
                        {v.handle} · {v.durationLabel}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
