import {
  Bell,
  BellRing,
  MessageCircle,
  Send,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatCompactCount } from '../data/initialData';
import {
  ensureEngagementLoaded,
  getEngagementSnapshot,
  postEngagementComment,
  RealEngagementComment,
  subscribeEngagementStore,
  toggleEngagementSubscribe,
  toggleEngagementVote,
} from '../utils/engagementClient';

interface RealTimeEngagementBarProps {
  contentId: string;
  channelHandle: string;
  channelName: string;
  contentTitle: string;
  voterId?: string;
  currentUserName?: string;
  currentUserEmail?: string;
  compact?: boolean;
  dark?: boolean;
  onToast?: (msg: string) => void;
}

export function RealTimeEngagementBar({
  contentId,
  channelHandle,
  channelName,
  contentTitle,
  voterId,
  currentUserName,
  currentUserEmail,
  compact = false,
  dark = false,
  onToast,
}: RealTimeEngagementBarProps) {
  const handleKey = (channelHandle || '@darshandhana').trim().toLowerCase();
  const [tick, setTick] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void ensureEngagementLoaded(voterId);
    return subscribeEngagementStore(() => setTick((n) => n + 1));
  }, [voterId]);

  useEffect(() => {
    if (commentsOpen) {
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
    }
  }, [commentsOpen]);

  const snap = getEngagementSnapshot();
  void tick;
  const stats = snap.videos[contentId] ?? { views: 0, likes: 0, dislikes: 0, comments: [] };
  const isLiked = snap.likedIds.has(contentId);
  const isDisliked = snap.dislikedIds.has(contentId);
  const isSubscribed = snap.subscribedHandles.has(handleKey);
  const subCount = snap.channels[handleKey] ?? 0;

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await toggleEngagementVote(contentId, 'like', voterId);
    if (res.isLiked) {
      onToast?.('Liked! (1 person = 1 genuine vote)');
    }
  };

  const handleDislike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await toggleEngagementVote(contentId, 'dislike', voterId);
    if (res.isDisliked) {
      onToast?.('Disliked! (1 person = 1 genuine vote)');
    }
  };

  const handleSubscribe = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await toggleEngagementSubscribe(handleKey, voterId);
    onToast?.(
      res.subscribed
        ? `${channelName} subscribe ho gaya! Ab naye updates ka notification milega.`
        : `${channelName} unsubscribe kiya gaya.`
    );
  };

  const handleSubmitComment = async (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || sending) return;
    setSending(true);
    const derivedHandle = currentUserEmail
      ? `@${currentUserEmail.split('@')[0].slice(0, 18)}`
      : undefined;
    const saved = await postEngagementComment(
      contentId,
      clean,
      currentUserName || undefined,
      derivedHandle
    );
    setSending(false);
    if (saved) {
      setDraft('');
      onToast?.('Comment live post ho gaya!');
    }
  };

  const btnBase = dark
    ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
    : 'bg-white hover:bg-[#FFE4E8] text-[#881337] border border-[#FDA4AF]/60';

  const padClass = compact ? 'h-7 px-2 text-[10px] gap-1' : 'h-8 px-2.5 text-[11px] gap-1.5';

  return (
    <>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex items-center gap-1.5 flex-wrap ${compact ? '' : 'w-full'}`}
      >
        <button
          type="button"
          onClick={(e) => void handleSubscribe(e)}
          aria-label={isSubscribed ? `Unsubscribe ${channelName}` : `Subscribe ${channelName}`}
          className={`${padClass} rounded-xl font-extrabold flex items-center cursor-pointer transition-colors shrink-0 ${
            isSubscribed
              ? dark
                ? 'bg-amber-400 text-[#1C1219] border border-amber-300'
                : 'bg-[#4C0519] text-amber-300 border border-[#4C0519]'
              : 'bg-[#E11D48] hover:bg-[#BE123C] text-white border border-transparent'
          }`}
        >
          {isSubscribed ? (
            <BellRing className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
          ) : (
            <Bell className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
          )}
          <span>{isSubscribed ? 'Sub ✓' : 'Subscribe'}</span>
          <span className="font-mono-num opacity-90">{formatCompactCount(subCount)}</span>
        </button>

        <button
          type="button"
          onClick={(e) => void handleLike(e)}
          aria-label="Like"
          className={`${padClass} rounded-xl font-bold flex items-center cursor-pointer transition-colors shrink-0 ${
            isLiked
              ? 'bg-emerald-600 text-white border border-emerald-500'
              : btnBase
          }`}
        >
          <ThumbsUp
            className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 ${
              isLiked ? 'fill-white' : ''
            }`}
          />
          <span className="font-mono-num">{formatCompactCount(Math.max(0, stats.likes))}</span>
        </button>

        <button
          type="button"
          onClick={(e) => void handleDislike(e)}
          aria-label="Dislike"
          className={`${padClass} rounded-xl font-bold flex items-center cursor-pointer transition-colors shrink-0 ${
            isDisliked
              ? 'bg-rose-600 text-white border border-rose-500'
              : btnBase
          }`}
        >
          <ThumbsDown
            className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 ${
              isDisliked ? 'fill-white' : ''
            }`}
          />
          <span className="font-mono-num">{formatCompactCount(Math.max(0, stats.dislikes))}</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setCommentsOpen(true);
          }}
          aria-label="Open comments"
          className={`${padClass} rounded-xl font-bold flex items-center cursor-pointer transition-colors shrink-0 ${btnBase}`}
        >
          <MessageCircle className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
          <span className="font-mono-num">{stats.comments.length}</span>
        </button>
      </div>

      {commentsOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={(e) => {
              e.stopPropagation();
              setCommentsOpen(false);
            }}
            className="fixed inset-0 z-[9980] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg h-[78dvh] sm:h-[72dvh] rounded-t-3xl sm:rounded-3xl bg-[#FFF8F9] border border-[#FDA4AF]/80 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#4C0519] text-white flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold truncate">
                    Comments ({stats.comments.length})
                  </div>
                  <div className="text-[11px] text-rose-200 truncate">{contentTitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setCommentsOpen(false)}
                  aria-label="Close comments"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                {stats.comments.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
                    <MessageCircle className="w-9 h-9 text-[#E11D48]/60 mb-2" />
                    <p className="text-sm font-bold text-[#4C0519]">Abhi koi comment nahi hai</p>
                    <p className="text-xs text-[#881337] mt-0.5">
                      Pehla real comment neeche likhein!
                    </p>
                  </div>
                ) : (
                  stats.comments.map((c: RealEngagementComment) => (
                    <div
                      key={c.id}
                      className="rounded-2xl bg-white border border-[#FECDD3] p-3 flex items-start gap-2.5 shadow-sm"
                    >
                      <span
                        className="w-8 h-8 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: c.avatarBg || '#E11D48' }}
                      >
                        {(c.author || 'D').charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-[#4C0519]">{c.author}</span>
                          <span className="text-[10px] font-semibold text-[#9F1239]">
                            {c.time || 'Just now'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#3F0A1B] mt-0.5 break-words leading-snug">
                          {c.text}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => void handleSubmitComment(e)}
                className="p-3 bg-white border-t border-[#FECDD3] flex items-center gap-2 shrink-0"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onFocus={(e) => {
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  enterKeyHint="send"
                  maxLength={500}
                  placeholder="Apna comment likhein..."
                  className="flex-1 h-10 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] placeholder:text-[#9F1239]/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]/40"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send comment"
                  className="h-10 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
