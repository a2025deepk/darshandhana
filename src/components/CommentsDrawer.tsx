import {
  Check,
  HeartHandshake,
  Info,
  MessageSquareText,
  MoreVertical,
  SendHorizontal,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { VideoItem } from '../types';

interface CommentsDrawerProps {
  video: VideoItem | null;
  currentUserName?: string;
  currentUserEmail?: string;
  onClose: () => void;
  onAddComment: (videoId: string, text: string, authorName?: string, authorEmail?: string) => void;
}

interface ReplyItem {
  id: string;
  author: string;
  email?: string;
  handle: string;
  text: string;
  timeAgo: string;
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

export function CommentsDrawer({
  video,
  currentUserName = '',
  currentUserEmail = '',
  onClose,
  onAddComment,
}: CommentsDrawerProps) {
  const [text, setText] = useState('');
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
  const [sortMode, setSortMode] = useState<'top' | 'newest'>('top');
  const [infoOpen, setInfoOpen] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [dislikedIds, setDislikedIds] = useState<Set<string>>(() => new Set());
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [repliesMap, setRepliesMap] = useState<Record<string, ReplyItem[]>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const resolvedName = (currentUserName || guestName).trim();
  const resolvedEmail = (currentUserEmail || guestEmail).trim();

  const sortedComments = useMemo(() => {
    if (!video) return [];
    const list = [...video.comments];
    if (sortMode === 'top') {
      list.sort((a, b) => {
        const aScore = (a.likes || 0) + (likedIds.has(a.id) ? 1 : 0);
        const bScore = (b.likes || 0) + (likedIds.has(b.id) ? 1 : 0);
        return bScore - aScore;
      });
    }
    return list;
  }, [video, sortMode, likedIds]);

  if (!video) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!currentUserEmail) {
      try {
        window.localStorage.setItem(
          'darshandhana_commenter_profile_v1',
          JSON.stringify({ name: guestName.trim(), email: guestEmail.trim() })
        );
      } catch {
        // Ignore
      }
    }
    onAddComment(video.id, trimmed, resolvedName || undefined, resolvedEmail || undefined);
    setText('');
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setDislikedIds((dPrev) => {
          const dNext = new Set(dPrev);
          dNext.delete(id);
          return dNext;
        });
      }
      return next;
    });
  };

  const toggleDislike = (id: string) => {
    setDislikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setLikedIds((lPrev) => {
          const lNext = new Set(lPrev);
          lNext.delete(id);
          return lNext;
        });
      }
      return next;
    });
  };

  const handleReplySubmit = (e: React.FormEvent, commentId: string, parentLabel: string) => {
    e.preventDefault();
    const trimmed = replyInput.trim();
    if (!trimmed) return;
    const replyAuthor = resolvedName || 'You';
    setRepliesMap((prev) => ({
      ...prev,
      [commentId]: [
        ...(prev[commentId] ?? []),
        {
          id: `rep-${Date.now()}`,
          author: replyAuthor,
          email: resolvedEmail || undefined,
          handle: resolvedEmail || replyAuthor,
          text: trimmed.startsWith('@') ? trimmed : `@${parentLabel.replace(/^@/, '')} ${trimmed}`,
          timeAgo: 'Just now',
        },
      ],
    }));
    setReplyInput('');
    setReplyingToId(null);
  };

  return (
    <div
      data-interactive="true"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-2xl sm:rounded-3xl bg-[#0F0F0F] text-white border border-white/15 shadow-2xl h-[82dvh] max-h-[92dvh] sm:max-h-[82vh] flex flex-col overflow-hidden"
      >
        <div className="w-10 h-1 bg-white/25 rounded-full mx-auto mt-2.5 sm:hidden" />

        {/* Header */}
        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-extrabold text-white">Comments</h2>
            <span className="font-mono-num text-xs text-[#AAAAAA] font-semibold">
              {video.comments.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setInfoOpen((v) => !v)}
              aria-label="Comment guidelines"
              className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
            >
              <Info className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comments"
              className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {infoOpen && (
          <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-white/10 text-[11px] text-[#E5E5E5]">
            Sabhi comments live save hote hain. Kripya ache aur respectful comments likhein.
          </div>
        )}

        {/* Top / Newest Chips */}
        <div className="px-4 pb-2.5 border-b border-white/10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSortMode('top')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              sortMode === 'top'
                ? 'bg-white text-[#0F0F0F]'
                : 'bg-[#272727] text-white hover:bg-[#3A3A3A]'
            }`}
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => setSortMode('newest')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              sortMode === 'newest'
                ? 'bg-white text-[#0F0F0F]'
                : 'bg-[#272727] text-white hover:bg-[#3A3A3A]'
            }`}
          >
            Newest
          </button>
        </div>

        {/* Scrollable List */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-5">
          {sortedComments.length === 0 ? (
            <p className="text-sm text-[#AAAAAA] text-center py-8">
              Abhi koi comment nahi hai. Niche pehla comment likhein!
            </p>
          ) : (
            sortedComments.map((comment) => {
              const isLiked = likedIds.has(comment.id);
              const isDisliked = dislikedIds.has(comment.id);
              const likeCount = Math.max(0, (comment.likes || 0) + (isLiked ? 1 : 0));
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
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs min-w-0">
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
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(comment.text).catch(() => {});
                          setCopiedId(comment.id);
                          window.setTimeout(() => setCopiedId(null), 1500);
                        }}
                        aria-label="Copy comment"
                        className="p-1 rounded-full hover:bg-white/10 text-[#AAAAAA] cursor-pointer shrink-0"
                      >
                        {copiedId === comment.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <MoreVertical className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <p className="text-[13.5px] text-white leading-relaxed break-words">
                      {comment.text}
                    </p>

                    <div className="flex items-center gap-4 pt-1 text-[#D4D4D4]">
                      <button
                        type="button"
                        onClick={() => toggleLike(comment.id)}
                        aria-label="Like comment"
                        className="flex items-center gap-1.5 text-xs hover:text-white cursor-pointer"
                      >
                        <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-white text-white' : ''}`} />
                        {likeCount > 0 && (
                          <span className="font-mono-num text-[11px]">{likeCount}</span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleDislike(comment.id)}
                        aria-label="Dislike comment"
                        className="flex items-center hover:text-white cursor-pointer"
                      >
                        <ThumbsDown
                          className={`w-4 h-4 ${isDisliked ? 'fill-white text-white' : ''}`}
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

                    {isReplying && (
                      <form
                        onSubmit={(e) => handleReplySubmit(e, comment.id, comment.author || comment.handle)}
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
                          className="h-9 px-3 rounded-full bg-white text-[#0F0F0F] text-xs font-extrabold cursor-pointer shrink-0"
                        >
                          Reply
                        </button>
                      </form>
                    )}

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

        {/* Sticky Bottom Input with Name + Email ID */}
        <form
          onSubmit={handleSubmit}
          className="px-3 py-2.5 bg-[#0F0F0F] border-t border-white/10 space-y-2"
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
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
              enterKeyHint="send"
              autoComplete="off"
              placeholder="Comment likhein..."
              className="flex-1 h-10 px-4 rounded-full bg-[#222222] text-sm text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-1 focus:ring-white/40"
            />
            {text.trim() ? (
              <button
                type="submit"
                aria-label="Send comment"
                className="w-10 h-10 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <SendHorizontal className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setText('Bahut badhiya video hai! ');
                  inputRef.current?.focus();
                }}
                aria-label="Quick thanks"
                className="w-10 h-10 rounded-full bg-[#222222] hover:bg-[#333333] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <HeartHandshake className="w-5 h-5" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
