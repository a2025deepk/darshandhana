import { Check, Copy, Share2, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { VideoItem } from '../types';
import { OFFICIAL_APP_BASE_URL, shareWithAppLink } from '../utils/appShare';

interface ShareModalProps {
  video: VideoItem | null;
  onClose: () => void;
}

export function ShareModal({ video, onClose }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  if (!video || typeof document === 'undefined') return null;

  const shareUrl = `${OFFICIAL_APP_BASE_URL}/?v=${encodeURIComponent(video.id)}`;
  const shareText = `🎬 ${video.title} — ${video.handle} (DarshanDhana)`;
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `${shareText}\n\n📲 DarshanDhana App:\n${shareUrl}`
  )}`;
  const fbShareHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrl
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText}\n\n📲 App Link:\n${shareUrl}`);
    } catch {
      // ignore clipboard block
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDirectShare = () => {
    void shareWithAppLink({
      title: video.title,
      text: shareText,
      itemUrl: shareUrl,
    });
  };

  return createPortal(
    <div
      data-interactive="true"
      className="fixed inset-0 z-[9995] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFF5F7] border border-[#FECDD3] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 bg-[#FFE4E8] border-b border-[#FECDD3] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#BE123C]" />
            <h2 className="font-display text-base font-extrabold text-[#4C0519]">
              Share Video + App Link
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#881337] hover:bg-[#FECDD3] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-[#FECDD3]">
            <img
              src={video.thumbnail}
              alt={video.title}
              referrerPolicy="no-referrer"
              className="w-16 h-12 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[#4C0519] truncate">
                {video.title}
              </div>
              <div className="text-xs text-[#881337]">{video.handle} · DarshanDhana</div>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] font-mono-num text-xs text-[#4C0519]"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 h-11 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={waShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <span>WhatsApp</span>
            </a>
            <a
              href={fbShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-xl bg-[#1877F2] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <span>Facebook</span>
            </a>
          </div>

          <button
            type="button"
            onClick={handleDirectShare}
            className="w-full h-11 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Share with App Link</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
