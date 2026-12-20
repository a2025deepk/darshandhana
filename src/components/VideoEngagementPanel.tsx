import {
  Bell,
  BellOff,
  BellRing,
  Bookmark,
  Check,
  ChevronDown,
  Forward,
  HeartHandshake,
  Info,
  MessageSquareText,
  MoreHorizontal,
  MoreVertical,
  RotateCw,
  SendHorizontal,
  ThumbsDown,
  ThumbsUp,
  UserX,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { formatCompactCount } from '../data/initialData';
import {
  getSystemNotificationPermission,
  requestSystemNotificationPermission,
  sendSystemNotification,
  setSystemNotificationPrefEnabled,
  SystemNotifPermission,
} from '../services/pushNotifications';

export interface EngagementComment {
  id: string;
  author: string;
  handle: string;
  email?: string;
  text: string;
  timeAgo: string;
  likes: number;
}

export type NotificationPref = 'all' | 'personalized' | 'none';

interface ReplyItem {
  id: string;
  author: string;
  email?: string;
  handle: string;
  text: string;
  timeAgo: string;
}

interface VideoEngagementPanelProps {
  title: string;
  handle: string;
  channelName: string;
  avatarBg: string;
  avatarInitials: string;
  subscribers?: number;
  views: number;
  likes: number;
  dislikes?: number;
  publishedAt: string;
  caption: string;
  hashtags?: string[];
  category?: string;
  locationText?: string;
  isLiked: boolean;
  isDisliked?: boolean;
  isSubscribed: boolean;
  isSaved?: boolean;
  comments: EngagementComment[];
  currentUserName?: string;
  currentUserEmail?: string;
  uiVisible?: boolean;
  compactHeader?: boolean;
  showRotateButton?: boolean;
  isLandscapeFullscreen?: boolean;
  onToggleLike: () => void;
  onToggleDislike?: () => void;
  onToggleSubscribe: () => void;
  onToggleSave?: () => void;
  onShare: () => void;
  onAddComment: (text: string, authorName?: string, authorEmail?: string) => void;
  onOpenChannel?: () => void;
  onRotate?: () => void;
  onClosePlayer?: () => void;
}

const AVATAR_PALETTE = [
  '#7E22CE',
  '#BE185D',
  '#EA580C',
  '#2563EB',
  '#15803D',
  '#B91C1C',
  '#0F766E',
];

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export function VideoEngagementPanel({
  title,
  handle,
  channelName,
  avatarBg,
  avatarInitials,
  subscribers = 0,
  views,
  likes,
  dislikes = 0,
  publishedAt,
  caption,
  hashtags = [],
  category,
  isLiked,
  isDisliked = false,
  isSubscribed,
  isSaved = false,
  comments,
  currentUserName = '',
  currentUserEmail = '',
  uiVisible = true,
  showRotateButton = false,
  isLandscapeFullscreen = false,
  onToggleLike,
  onToggleDislike,
  onToggleSubscribe,
  onToggleSave,
  onShare,
  onAddComment,
  onOpenChannel,
  onRotate,
  onClosePlayer,
}: VideoEngagementPanelProps) {
  const [localDisliked, setLocalDisliked] = useState(false);
  const disliked = onToggleDislike ? isDisliked : localDisliked;
  const [notifPref, setNotifPref] = useState<NotificationPref>('personalized');
  const [activeSheet, setActiveSheet] = useState<
    null | 'comments' | 'description' | 'notifications'
  >(null);
  const [commentSort, setCommentSort] = useState<'top' | 'newest'>('top');
  const [commentInput, setCommentInput] = useState('');
  const [guestName, setGuestName] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem('darshandhana_commenter_profile_v1');
      return saved ? (JSON.parse(saved).name as string) || '' : '';
    } catch {
      return '';
    }
  });
  const [guestEmail, setGuestEmail] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem('darshandhana_commenter_profile_v1');
      return saved ? (JSON.parse(saved).email as string) || '' : '';
    } catch {
      return '';
    }
  });
  const [commentInfoOpen, setCommentInfoOpen] = useState(false);
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(() => new Set());
  const [dislikedCommentIds, setDislikedCommentIds] = useState<Set<string>>(() => new Set());
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [repliesMap, setRepliesMap] = useState<Record<string, ReplyItem[]>>({});
  const [copiedCommentId, setCopiedCommentId] = useState<string | null>(null);

  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const resolvedCommenterName = (currentUserName || guestName).trim();
  const resolvedCommenterEmail = (currentUserEmail || guestEmail).trim();

  const displayLikes = Math.max(0, likes);
  const displayDislikes = Math.max(0, dislikes);
  const displaySubscribers = Math.max(0, subscribers);
  const subscriberCountLabel = `${formatCompactCount(displaySubscribers)} ${
    displaySubscribers === 1 ? 'subscriber' : 'subscribers'
  }`;

  const sortedComments = useMemo(() => {
    const list = [...comments];
    if (commentSort === 'top') {
      list.sort((a, b) => {
        const aScore = a.likes + (likedCommentIds.has(a.id) ? 1 : 0);
        const bScore = b.likes + (likedCommentIds.has(b.id) ? 1 : 0);
        return bScore - aScore;
      });
    }
    return list;
  }, [comments, commentSort, likedCommentIds]);

  const previewComment = comments[0] ?? null;

  const handleLikeClick = () => {
    if (!onToggleDislike && !isLiked && localDisliked) {
      setLocalDisliked(false);
    }
    onToggleLike();
  };

  const handleDislikeClick = () => {
    if (onToggleDislike) {
      onToggleDislike();
      return;
    }
    const next = !localDisliked;
    setLocalDisliked(next);
    if (next && isLiked) {
      onToggleLike();
    }
  };

  const [sysNotifPermission, setSysNotifPermission] = useState<SystemNotifPermission>(() =>
    getSystemNotificationPermission()
  );

  const ensurePhoneAlertsAllowed = () => {
    void requestSystemNotificationPermission().then(({ permission }) => {
      setSysNotifPermission(permission);
    });
  };

  const handleSubscribeOrBellClick = () => {
    if (!isSubscribed) {
      setNotifPref('all');
      onToggleSubscribe();
      if (getSystemNotificationPermission() === 'default') {
        ensurePhoneAlertsAllowed();
      }
    } else {
      setSysNotifPermission(getSystemNotificationPermission());
      setActiveSheet('notifications');
    }
  };

  const handleToggleCommentLike = (commentId: string) => {
    setLikedCommentIds((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
        setDislikedCommentIds((dPrev) => {
          const dNext = new Set(dPrev);
          dNext.delete(commentId);
          return dNext;
        });
      }
      return next;
    });
  };

  const handleToggleCommentDislike = (commentId: string) => {
    setDislikedCommentIds((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
        setLikedCommentIds((lPrev) => {
          const lNext = new Set(lPrev);
          lNext.delete(commentId);
          return lNext;
        });
      }
      return next;
    });
  };

  const persistGuestIdentity = (nameVal: string, emailVal: string) => {
    try {
      window.localStorage.setItem(
        'darshandhana_commenter_profile_v1',
        JSON.stringify({ name: nameVal.trim(), email: emailVal.trim() })
      );
    } catch {
      // Ignore storage error
    }
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentInput.trim();
    if (!trimmed) return;
    if (!currentUserEmail) {
      persistGuestIdentity(guestName, guestEmail);
    }
    onAddComment(
      trimmed,
      resolvedCommenterName || undefined,
      resolvedCommenterEmail || undefined
    );
    setCommentInput('');
  };

  const handleSubmitReply = (e: React.FormEvent, commentId: string, parentLabel: string) => {
    e.preventDefault();
    const trimmed = replyInput.trim();
    if (!trimmed) return;
    const replyAuthor = resolvedCommenterName || 'You';
    const replyEmail = resolvedCommenterEmail;
    const newReply: ReplyItem = {
      id: `rep-${Date.now()}`,
      author: replyAuthor,
      email: replyEmail || undefined,
      handle: replyEmail || replyAuthor,
      text: trimmed.startsWith('@') ? trimmed : `@${parentLabel.replace(/^@/, '')} ${trimmed}`,
      timeAgo: 'Just now',
    };
    setRepliesMap((prev) => ({
      ...prev,
      [commentId]: [...(prev[commentId] ?? []), newReply],
    }));
    setReplyInput('');
    setReplyingToId(null);
  };

  const handleCopyComment = (comment: EngagementComment) => {
    navigator.clipboard?.writeText(comment.text).catch(() => {});
    setCopiedCommentId(comment.id);
    window.setTimeout(() => setCopiedCommentId(null), 1600);
  };

  const BellIcon =
    notifPref === 'all' ? BellRing : notifPref === 'none' ? BellOff : Bell;

  return (
    <div
      data-interactive="true"
      aria-hidden={!uiVisible}
      className={`w-full bg-[#0F0F0F] text-white transition-all duration-200 ${
        uiVisible
          ? 'opacity-100 pointer-events-auto'
          : 'opacity-0 max-h-0 overflow-hidden pointer-events-none'
      }`}
    >
      {/* Main Compact Below-Video YouTube Bar */}
      <div className="px-3.5 pt-3 pb-3 space-y-2.5 border-b border-white/10">
        {/* Title + Meta Line ("...more") */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveSheet('description')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveSheet('description');
            }
          }}
          className="cursor-pointer text-left space-y-1"
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-[15px] sm:text-base font-extrabold text-white leading-snug line-clamp-2 flex-1">
              {title}
            </h3>
            {onClosePlayer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClosePlayer();
                }}
                aria-label="Close playing video"
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-[#E11D48] text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#AAAAAA]">
            <span className="font-mono-num">{formatCompactCount(displayLikes)} likes</span>
            <span className="font-mono-num">{formatCompactCount(views)} views</span>
            <span>{publishedAt}</span>
            <span className="text-white font-bold">more</span>
          </div>
        </div>

        {/* Row 1: Channel Avatar + Name + Live Subscriber Count + Subscribe / Subscribed Button (Never Clips!) */}
        <div className="flex items-center justify-between gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => (onOpenChannel ? onOpenChannel() : setActiveSheet('description'))}
            aria-label={`Open channel ${channelName}`}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
          >
            <span
              className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center font-display text-xs font-extrabold text-white ring-1 ring-white/20"
              style={{ backgroundColor: avatarBg }}
            >
              {avatarInitials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold text-white truncate leading-tight group-hover:underline">
                {channelName}
              </div>
              <div className="font-mono-num text-[11px] font-semibold text-[#AAAAAA] truncate leading-tight mt-0.5">
                {subscriberCountLabel}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleSubscribeOrBellClick}
            aria-label={isSubscribed ? 'Subscribed — Notification preferences' : 'Subscribe'}
            className={`h-9 px-3.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSubscribed
                ? 'bg-[#272727] hover:bg-[#3A3A3A] text-white border border-white/15'
                : 'bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-sm'
            }`}
          >
            {isSubscribed ? (
              <>
                <BellIcon className="w-4 h-4 shrink-0 text-[#FB7185]" />
                <span>Subscribed</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
              </>
            ) : (
              <>
                <BellRing className="w-3.5 h-3.5 shrink-0" />
                <span>Subscribe</span>
              </>
            )}
          </button>
        </div>

        {/* Row 2: Like / Dislike / Share / In-App Save / Rotate / More */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <div className="flex items-center h-9 rounded-full bg-[#272727] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={handleLikeClick}
              aria-label={isLiked ? 'Unlike video' : 'Like video'}
              className={`h-full px-3 flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                isLiked ? 'text-white bg-white/15' : 'text-[#F1F1F1] hover:bg-white/10'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-white text-white' : ''}`} />
              <span className="font-mono-num">{formatCompactCount(displayLikes)}</span>
            </button>
            <span aria-hidden="true" className="w-px h-5 bg-white/15" />
            <button
              type="button"
              onClick={handleDislikeClick}
              aria-label={disliked ? 'Remove dislike' : 'Dislike video'}
              className={`h-full px-3 flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                disliked ? 'text-white bg-white/15' : 'text-[#F1F1F1] hover:bg-white/10'
              }`}
            >
              <ThumbsDown className={`w-4 h-4 ${disliked ? 'fill-white text-white' : ''}`} />
              <span className="font-mono-num">{formatCompactCount(displayDislikes)}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onShare}
            aria-label="Share video"
            className="h-9 px-3 rounded-full bg-[#272727] hover:bg-[#3A3A3A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Forward className="w-4 h-4 shrink-0" />
            <span>Share</span>
          </button>

          {onToggleSave && (
            <button
              type="button"
              onClick={onToggleSave}
              aria-label={isSaved ? 'Remove from saved watchlist' : 'Save video in app'}
              className={`h-9 px-3 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'bg-white text-[#0F0F0F]'
                  : 'bg-[#272727] hover:bg-[#3A3A3A] text-white'
              }`}
            >
              <Bookmark className={`w-4 h-4 shrink-0 ${isSaved ? 'fill-[#0F0F0F]' : ''}`} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          )}

          {showRotateButton && onRotate && (
            <button
              type="button"
              onClick={onRotate}
              aria-label="Rotate video"
              className={`h-9 px-3 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isLandscapeFullscreen
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-[#272727] hover:bg-[#3A3A3A] text-white'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5 shrink-0" />
              <span>Rotate</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSheet('description')}
            aria-label="More video details"
            className="w-9 h-9 rounded-full bg-[#272727] hover:bg-[#3A3A3A] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Comments Preview Box — Tap to Open Full Comments Sheet Right Below Video! */}
        <button
          type="button"
          onClick={() => setActiveSheet('comments')}
          className="w-full rounded-2xl bg-[#1F1F1F] hover:bg-[#2A2A2A] px-3.5 py-2.5 text-left transition-colors cursor-pointer space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-extrabold text-white">Comments</span>
              <span className="font-mono-num text-[#AAAAAA] font-semibold">{comments.length}</span>
            </div>
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="w-3.5 h-1 rounded-full bg-white/80" />
              <span className="w-1 h-1 rounded-full bg-white/35" />
            </div>
          </div>

          {previewComment ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[11px] font-extrabold text-white"
                style={{ backgroundColor: pickAvatarColor(previewComment.email || previewComment.handle || previewComment.author) }}
              >
                {(previewComment.author || 'U').charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-[#AAAAAA] truncate">
                  <span className="text-white font-semibold">{previewComment.author}</span>
                  {(previewComment.email || previewComment.handle) && (
                    <span> · {previewComment.email || previewComment.handle}</span>
                  )}
                </div>
                <p className="text-xs text-[#E5E5E5] line-clamp-1 leading-snug">
                  {previewComment.text}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full shrink-0 bg-[#E11D48] flex items-center justify-center text-[11px] font-extrabold text-white">
                {(resolvedCommenterName || 'D').charAt(0).toUpperCase()}
              </span>
              <span className="text-xs text-[#AAAAAA]">Add a comment...</span>
            </div>
          )}
        </button>
      </div>

      {/* SHEET 1: YOUTUBE-STYLE COMMENTS SHEET (Mobile keyboard-safe!) */}
      {activeSheet === 'comments' && (
        <div
          data-interactive="true"
          className="fixed inset-0 z-[95] flex flex-col justify-end bg-black/60"
          onClick={() => setActiveSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[80dvh] max-h-[92dvh] sm:max-h-[82vh] flex flex-col bg-[#0F0F0F] text-white rounded-t-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.75)] border-t border-white/15 overflow-hidden"
          >
          {/* Top Drag Handle */}
          <div className="flex justify-center pt-2 pb-1">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Comments Header */}
          <div className="px-4 py-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-white">Comments</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCommentInfoOpen((v) => !v)}
                aria-label="Comment guidelines"
                className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <Info className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="Close comments"
                className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {commentInfoOpen && (
            <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-white/10 text-[11px] text-[#E5E5E5]">
              Kripya respectful comments likhein. Sabhi comments live save hote hain.
            </div>
          )}

          {/* Top / Newest Filter Chips */}
          <div className="px-4 pb-2.5 flex items-center gap-2 border-b border-white/10">
            <button
              type="button"
              onClick={() => setCommentSort('top')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                commentSort === 'top'
                  ? 'bg-white text-[#0F0F0F]'
                  : 'bg-[#272727] text-white hover:bg-[#3A3A3A]'
              }`}
            >
              Top
            </button>
            <button
              type="button"
              onClick={() => setCommentSort('newest')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                commentSort === 'newest'
                  ? 'bg-white text-[#0F0F0F]'
                  : 'bg-[#272727] text-white hover:bg-[#3A3A3A]'
              }`}
            >
              Newest
            </button>
          </div>

          {/* Scrollable Comments List */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
            {sortedComments.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <p className="text-sm font-bold text-white">Abhi koi comment nahi hai</p>
                <p className="text-xs text-[#AAAAAA]">
                  Pehla comment niche box me likh kar post karein!
                </p>
              </div>
            ) : (
              sortedComments.map((comment) => {
                const cLiked = likedCommentIds.has(comment.id);
                const cDisliked = dislikedCommentIds.has(comment.id);
                const cLikesCount = Math.max(0, (comment.likes || 0) + (cLiked ? 1 : 0));
                const replies = repliesMap[comment.id] ?? [];
                const isReplying = replyingToId === comment.id;

                return (
                  <div key={comment.id} className="flex items-start gap-3">
                    <div
                      className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold text-white mt-0.5"
                      style={{ backgroundColor: pickAvatarColor(comment.handle || comment.author) }}
                    >
                      {(comment.author || 'U').charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                            <span className="font-bold text-white truncate max-w-[160px]">
                              {comment.author || 'User'}
                            </span>
                            {(comment.email || comment.handle) && (
                              <span className="text-[11px] text-[#93C5FD] truncate max-w-[200px]">
                                {comment.email || comment.handle}
                              </span>
                            )}
                            <span aria-hidden="true" className="text-[#AAAAAA]">·</span>
                            <span className="text-[11px] text-[#AAAAAA] shrink-0">{comment.timeAgo}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyComment(comment)}
                          aria-label="Copy comment"
                          title="Copy comment"
                          className="p-1 rounded-full hover:bg-white/10 text-[#AAAAAA] cursor-pointer shrink-0"
                        >
                          {copiedCommentId === comment.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <MoreVertical className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <p className="text-[13.5px] text-white leading-relaxed break-words">
                        {comment.text}
                      </p>

                      {/* Comment Actions: Thumbs Up, Thumbs Down, Reply */}
                      <div className="flex items-center gap-4 pt-1 text-[#D4D4D4]">
                        <button
                          type="button"
                          onClick={() => handleToggleCommentLike(comment.id)}
                          aria-label="Like comment"
                          className="flex items-center gap-1.5 text-xs hover:text-white cursor-pointer"
                        >
                          <ThumbsUp
                            className={`w-4 h-4 ${cLiked ? 'fill-white text-white' : ''}`}
                          />
                          {cLikesCount > 0 && (
                            <span className="font-mono-num text-[11px]">{cLikesCount}</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleCommentDislike(comment.id)}
                          aria-label="Dislike comment"
                          className="flex items-center hover:text-white cursor-pointer"
                        >
                          <ThumbsDown
                            className={`w-4 h-4 ${cDisliked ? 'fill-white text-white' : ''}`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToId(isReplying ? null : comment.id);
                            setReplyInput('');
                          }}
                          aria-label="Reply to comment"
                          className="flex items-center gap-1 text-xs hover:text-white cursor-pointer"
                        >
                          <MessageSquareText className="w-4 h-4" />
                          {replies.length > 0 && (
                            <span className="font-mono-num text-[11px]">{replies.length}</span>
                          )}
                        </button>
                      </div>

                      {/* Inline Reply Box */}
                      {isReplying && (
                        <form
                          onSubmit={(e) => handleSubmitReply(e, comment.id, comment.author || comment.handle)}
                          className="flex items-center gap-2 pt-2"
                        >
                          <input
                            type="text"
                            value={replyInput}
                            onChange={(e) => setReplyInput(e.target.value)}
                            placeholder={`Reply to ${comment.author || comment.handle}...`}
                            autoFocus
                            className="flex-1 h-9 px-3 rounded-full bg-[#222222] text-xs text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-1 focus:ring-white/40"
                          />
                          <button
                            type="submit"
                            aria-label="Send reply"
                            className="h-9 px-3 rounded-full bg-white text-[#0F0F0F] text-xs font-extrabold cursor-pointer shrink-0"
                          >
                            Reply
                          </button>
                        </form>
                      )}

                      {/* Posted Replies */}
                      {replies.length > 0 && (
                        <div className="pt-2 pl-2 border-l border-white/15 space-y-2.5">
                          {replies.map((rep) => (
                            <div key={rep.id} className="flex items-start gap-2">
                              <span className="w-6 h-6 rounded-full bg-[#E11D48] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                                {(rep.author || 'Y').charAt(0).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <div className="text-[11px] text-[#AAAAAA] flex flex-wrap items-center gap-x-1">
                                  <span className="text-white font-semibold">{rep.author}</span>
                                  {rep.email && <span className="text-[#93C5FD]">{rep.email}</span>}
                                  <span>· {rep.timeAgo}</span>
                                </div>
                                <p className="text-xs text-white mt-0.5 break-words">{rep.text}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Sticky Bottom Comment Input Bar (Name + Email ID attached cleanly to every comment!) */}
          <form
            onSubmit={handleSubmitComment}
            className="px-3 py-2.5 border-t border-white/10 bg-[#0F0F0F] space-y-2"
          >
            {!currentUserEmail && (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Your Name"
                  className="h-8 px-3 rounded-full bg-[#1C1C1C] border border-white/10 text-xs text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-1 focus:ring-white/30"
                />
                <input
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="Email ID"
                  className="h-8 px-3 rounded-full bg-[#1C1C1C] border border-white/10 text-xs text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-1 focus:ring-white/30"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                ref={commentInputRef}
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
                enterKeyHint="send"
                autoComplete="off"
                placeholder="Comment likhein..."
                className="flex-1 h-10 px-4 rounded-full bg-[#222222] text-sm text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-1 focus:ring-white/40"
              />
              {commentInput.trim() ? (
                <button
                  type="submit"
                  aria-label="Post comment"
                  className="w-10 h-10 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <SendHorizontal className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCommentInput('Bahut badhiya video hai! ');
                    commentInputRef.current?.focus();
                  }}
                  aria-label="Send quick thanks comment"
                  title="Quick Thanks"
                  className="w-10 h-10 rounded-full bg-[#222222] hover:bg-[#333333] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <HeartHandshake className="w-5 h-5" />
                </button>
              )}
            </div>
          </form>
          </div>
        </div>
      )}

      {/* SHEET 2: DESCRIPTION SHEET (Mobile keyboard-safe!) */}
      {activeSheet === 'description' && (
        <div
          data-interactive="true"
          className="fixed inset-0 z-[95] flex flex-col justify-end bg-black/60"
          onClick={() => setActiveSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[78dvh] max-h-[92dvh] sm:max-h-[82vh] flex flex-col bg-[#0F0F0F] text-white rounded-t-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.75)] border-t border-white/15 overflow-hidden"
          >
          <div className="flex justify-center pt-2 pb-1">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          <div className="px-4 py-2 flex items-start justify-between gap-3 border-b border-white/10">
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white leading-snug">
                {title}
              </h2>
              {hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 text-xs font-bold text-[#3EA6FF]">
                  {hashtags.map((tag) => (
                    <span key={tag}>{tag.startsWith('#') ? tag : `#${tag}`}</span>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              aria-label="Close description"
              className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {/* Channel Row */}
            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                onOpenChannel?.();
              }}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold text-white shrink-0"
                style={{ backgroundColor: avatarBg }}
              >
                {avatarInitials}
              </span>
              <div>
                <div className="text-sm font-bold text-white">{channelName}</div>
                <div className="text-[11px] text-[#AAAAAA]">
                  {handle} · {subscriberCountLabel}
                </div>
              </div>
            </button>

            {/* 3-Column Stats Bar: Likes | Views | Time */}
            <div className="grid grid-cols-3 gap-2 py-2 text-center border-y border-white/10">
              <div>
                <div className="font-mono-num text-base font-extrabold text-white">
                  {formatCompactCount(displayLikes)}
                </div>
                <div className="text-[11px] text-[#AAAAAA]">Likes</div>
              </div>
              <div>
                <div className="font-mono-num text-base font-extrabold text-white">
                  {formatCompactCount(views)}
                </div>
                <div className="text-[11px] text-[#AAAAAA]">Views</div>
              </div>
              <div>
                <div className="font-mono-num text-base font-extrabold text-white truncate">
                  {publishedAt}
                </div>
                <div className="text-[11px] text-[#AAAAAA]">Published</div>
              </div>
            </div>

            {/* Rounded Description Text Card */}
            <div className="rounded-2xl bg-[#191D2B] border border-white/10 p-4 space-y-2.5 text-sm text-[#F1F5F9] leading-relaxed">
              <p className="whitespace-pre-line">{caption || title}</p>
              {category && (
                <div className="pt-2 border-t border-white/10 text-xs text-[#94A3B8] flex flex-wrap gap-2">
                  <span>Category: {category}</span>
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* SHEET 3: NOTIFICATIONS BELL PREFERENCES SHEET (Matches Screenshot 123714!) */}
      {activeSheet === 'notifications' && (
        <div
          data-interactive="true"
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60"
          onClick={() => setActiveSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl bg-[#1F1F1F] text-white px-5 pt-2.5 pb-6 shadow-2xl border-t border-white/15 space-y-4"
          >
            <div className="flex justify-center">
              <span className="w-10 h-1 rounded-full bg-white/30" />
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-white">Notifications</h2>
              <p className="text-xs text-[#AAAAAA] leading-relaxed">
                Choose how often you want to be notified when this channel uploads new content.
              </p>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setNotifPref('all');
                  setSystemNotificationPrefEnabled(true);
                  void requestSystemNotificationPermission().then(({ permission }) => {
                    setSysNotifPermission(permission);
                    if (permission === 'granted') {
                      void sendSystemNotification({
                        title: `🔔 ${channelName}`,
                        body: `All notifications ON — naye videos aur comments ke message phone screen par aayenge.`,
                        tag: `pref-all-${handle}`,
                        force: true,
                      });
                    }
                  });
                  setActiveSheet(null);
                }}
                className="w-full py-3 px-2 rounded-xl hover:bg-white/10 flex items-center justify-between text-sm font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-3.5">
                  <BellRing className="w-5 h-5 text-[#FB7185]" />
                  <span>All (Phone Screen Alerts)</span>
                </span>
                {notifPref === 'all' && <Check className="w-5 h-5 text-white" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setNotifPref('personalized');
                  setSystemNotificationPrefEnabled(true);
                  if (getSystemNotificationPermission() === 'default') {
                    ensurePhoneAlertsAllowed();
                  }
                  setActiveSheet(null);
                }}
                className="w-full py-3 px-2 rounded-xl hover:bg-white/10 flex items-center justify-between text-sm font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-3.5">
                  <Bell className="w-5 h-5" />
                  <span>Personalized</span>
                </span>
                {notifPref === 'personalized' && <Check className="w-5 h-5 text-white" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setNotifPref('none');
                  setActiveSheet(null);
                }}
                className="w-full py-3 px-2 rounded-xl hover:bg-white/10 flex items-center justify-between text-sm font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-3.5">
                  <BellOff className="w-5 h-5" />
                  <span>None</span>
                </span>
                {notifPref === 'none' && <Check className="w-5 h-5 text-white" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleSubscribe();
                  setActiveSheet(null);
                }}
                className="w-full py-3 px-2 rounded-xl hover:bg-white/10 flex items-center gap-3.5 text-sm font-semibold text-rose-300 cursor-pointer"
              >
                <UserX className="w-5 h-5" />
                <span>Unsubscribe</span>
              </button>
            </div>

            {/* Phone Notification Bar Permission Status */}
            <div className="pt-2 border-t border-white/10">
              {sysNotifPermission === 'granted' ? (
                <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span>Phone screen alerts ON — app ke bahar bhi notification dikhega</span>
                </div>
              ) : sysNotifPermission === 'default' ? (
                <button
                  type="button"
                  onClick={() => {
                    void requestSystemNotificationPermission().then(({ permission }) => {
                      setSysNotifPermission(permission);
                      if (permission === 'granted') {
                        void sendSystemNotification({
                          title: '🔔 DarshanDhana Alerts ON',
                          body: 'Ab naye videos, comments aur subscribe ke message phone screen par dikhenge!',
                          tag: 'dd-welcome-alert',
                          force: true,
                        });
                      }
                    });
                  }}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <BellRing className="w-4 h-4" />
                  <span>Allow Phone Screen Notifications</span>
                </button>
              ) : sysNotifPermission === 'denied' ? (
                <p className="text-[11px] text-amber-300 leading-snug">
                  Phone notification blocked hai — Chrome/Browser Site Settings me Notifications ko Allow karein.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
