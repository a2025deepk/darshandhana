import {
  Bookmark,
  CheckCircle2,
  Clapperboard,
  Eye,
  Film,
  Heart,
  IndianRupee,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Play,
  Plus,
  ShieldCheck,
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
}

const AVATAR_COLORS = ['#E11D48', '#BE123C', '#9F1239', '#C2410C', '#15803D', '#7C3AED'];

function maskEmail(email?: string | null): string {
  if (!email) return 'd***@gmail.com';
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return 'd***@gmail.com';
  const domain = trimmed.slice(atIndex);
  return `${trimmed[0]}***${domain}`;
}

function maskDisplayName(name?: string | null): string {
  if (!name || !name.trim()) return 'Darshan S***';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[1][0]}***`;
  }
  const single = parts[0];
  return single.length > 2 ? `${single.slice(0, Math.min(7, single.length - 1))}***` : `${single[0]}***`;
}

function maskPhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '******';
  const prefix = phone.trim().startsWith('+') ? '+91 ' : '';
  return `${prefix}******${digits.slice(-4)}`;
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
}: ProfileViewProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newEmail, setNewEmail] = useState(isOwnerAuthenticated ? (authUser?.email ?? '') : '');
  const [newPhone, setNewPhone] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Village Life');
  const [newBio, setNewBio] = useState('');
  const [newColor, setNewColor] = useState(AVATAR_COLORS[0]);
  const [channelFormError, setChannelFormError] = useState<string | null>(null);

  const userChannels = channels.filter((c) => c.isUserOwned);
  const currentChannel = viewingChannelHandle
    ? channels.find((c) => c.handle === viewingChannelHandle) ?? userChannels[0]
    : channels.find((c) => c.id === activeChannelId) ?? userChannels[0];

  const isViewingExternal = Boolean(
    viewingChannelHandle && !currentChannel?.isUserOwned
  );

  const channelVideos = videos.filter(
    (v) => v.handle === currentChannel?.handle && v.moderationStatus !== 'rejected'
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
                    <span>
                      {isOwnerAuthenticated
                        ? (authUser.displayName ?? 'DarshanDhana Owner')
                        : maskDisplayName(authUser.displayName)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFE4E8] text-[#881337] text-[10px] font-bold">
                      <Lock className="w-2.5 h-2.5" />
                      {isOwnerAuthenticated ? 'Owner Verified' : 'Private'}
                    </span>
                  </div>
                  <div className="text-xs text-[#881337] truncate">
                    {isOwnerAuthenticated ? authUser.email : maskEmail(authUser.email)} · Cloud Sync Active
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
                <div className="mt-1.5 rounded-xl bg-white/80 border border-[#FECDD3] px-3 py-2 text-[11px] text-[#6B122B] space-y-0.5 max-w-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-[#881337]">User:</span>
                    <span className="font-bold text-[#4C0519]">
                      {isOwnerAuthenticated
                        ? (authUser?.displayName || currentChannel.name)
                        : maskDisplayName(currentChannel.name)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-[#881337]">Email:</span>
                    <span id="fullEmail" className="font-mono-num font-bold text-[#4C0519]">
                      {isOwnerAuthenticated
                        ? (authUser?.email || currentChannel.email || 'Verified Owner')
                        : maskEmail(currentChannel.email || authUser?.email)}
                    </span>
                  </div>
                  {currentChannel.phone && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-[#881337]">Phone:</span>
                      <span className="font-mono-num font-bold text-[#4C0519]">
                        {isOwnerAuthenticated ? currentChannel.phone : maskPhone(currentChannel.phone)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <span className="font-semibold text-[#881337]">Profile:</span>
                    <span className="inline-flex items-center gap-1 font-extrabold text-[#BE123C]">
                      <Lock className="w-3 h-3" />
                      <span>Private</span>
                    </span>
                  </div>
                </div>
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
                <>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((s) => !s)}
                    className="px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Separate Channel</span>
                  </button>
                  {isOwnerAuthenticated && (
                    <button
                      type="button"
                      onClick={onOpenOwner}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Owner Panel</span>
                    </button>
                  )}
                </>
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

      {/* Private Channel Earning (Direct 1,000 Views ke baad — ONLY visible to Channel Creator & Owner!) */}
      {canSeeChannelEarning && (
        <section className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#BE123C]">
                <Lock className="w-3.5 h-3.5" />
                <span>Private Channel Earning (Sirf Aapko aur Owner ko dikhega)</span>
              </div>
              <h2 className="font-display text-lg font-extrabold text-[#4C0519] mt-0.5 flex items-center gap-1.5">
                {monetization.isUnlocked ? (
                  <>
                    <IndianRupee className="w-4 h-4 text-emerald-700" />
                    <span>Earning Chalu! ₹{monetization.estimatedRupees.toLocaleString('en-IN')}</span>
                  </>
                ) : (
                  <span>Direct 1,000 Views ke baad Earning Start Hogi</span>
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
              <span>{monetization.isUnlocked ? 'Earning Active' : 'Private · Below 1K Views'}</span>
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#FECDD3] space-y-2">
            <div className="flex justify-between text-xs font-bold text-[#4C0519]">
              <span>Direct Earning Target (1,000 Views)</span>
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
              {monetization.isUnlocked
                ? 'Aapke channel ne 1,000+ views cross kar liye hain. Yeh earning amount bilkul private hai.'
                : `Earning start hone ke liye ${(MONETIZATION_RULES.minViews - totalViews).toLocaleString()} aur views chahiye.`}
            </p>
          </div>
        </section>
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
            {channelVideos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onWatchVideo(v)}
                className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-[#FECDD3] hover:border-[#E11D48] text-left cursor-pointer"
              >
                <img
                  src={v.thumbnail}
                  alt={v.title}
                  referrerPolicy="no-referrer"
                  className="w-20 h-14 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-display text-xs font-bold text-[#4C0519] line-clamp-2">
                    {v.title}
                  </div>
                  <div className="text-[11px] text-[#881337] mt-1 flex items-center gap-1 font-mono-num">
                    {v.format === 'short' ? (
                      <Clapperboard className="w-3 h-3" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    <span>
                      {formatCompactCount(v.views)} views · {formatCompactCount(v.likes + (likedIds.has(v.id) ? 1 : 0))} likes
                    </span>
                  </div>
                </div>
              </button>
            ))}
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
