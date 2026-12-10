import { MessageCircle, Send, X } from 'lucide-react';
import { useState } from 'react';
import { VideoItem } from '../types';

interface CommentsDrawerProps {
  video: VideoItem | null;
  onClose: () => void;
  onAddComment: (videoId: string, text: string) => void;
}

export function CommentsDrawer({ video, onClose, onAddComment }: CommentsDrawerProps) {
  const [text, setText] = useState('');

  if (!video) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onAddComment(video.id, trimmed);
    setText('');
  };

  return (
    <div
      data-interactive="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FFF5F7] border border-[#FECDD3] shadow-2xl max-h-[82vh] flex flex-col overflow-hidden"
      >
        <div className="w-10 h-1.5 bg-[#FDA4AF] rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-3.5 border-b border-[#FECDD3] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-[#BE123C]" />
            <h2 className="font-display text-base font-extrabold text-[#4C0519]">
              Comments ({video.comments.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#881337] hover:bg-[#FFE4E8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {video.comments.length === 0 ? (
            <p className="text-sm text-[#881337] text-center py-6">
              Be the first to comment on {video.handle}&apos;s video!
            </p>
          ) : (
            video.comments.map((comment) => (
              <div
                key={comment.id}
                className="pb-3.5 border-b border-[#FECDD3]/70 last:border-b-0"
              >
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-[#4C0519]">{comment.author}</span>
                  <span className="text-[#9F1239]">{comment.handle}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9F1239]">{comment.timeAgo}</span>
                </div>
                <p className="text-sm text-[#5F0B22] mt-1 leading-relaxed">{comment.text}</p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 bg-[#FFE4E8]/85 border-t border-[#FECDD3] flex gap-2"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a comment..."
            className="flex-1 h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] placeholder:text-[#9F1239]/60 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
          />
          <button
            type="submit"
            aria-label="Send comment"
            className="px-4 h-11 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Post</span>
          </button>
        </form>
      </div>
    </div>
  );
}
