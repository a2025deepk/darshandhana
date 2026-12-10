import { ArrowRight } from 'lucide-react';
import { LocalAd } from '../types';

interface LocalAdBannerProps {
  ad: LocalAd;
  city: string;
  variant: 'card' | 'slim';
  uiVisible: boolean;
  positionLabel?: string;
  onAction: (ad: LocalAd) => void;
}

export function LocalAdBanner({
  ad,
  city,
  variant,
  uiVisible,
  positionLabel,
  onAction,
}: LocalAdBannerProps) {
  const offerLine = ad.offerTemplate.replace('{city}', city);

  if (variant === 'slim') {
    return (
      <div
        className="w-full rounded-xl overflow-hidden border border-[#FDA4AF]/80 shadow-md transition-all duration-200"
        style={{
          background: `linear-gradient(95deg, ${ad.accentFrom} 0%, ${ad.accentTo} 100%)`,
        }}
      >
        <div className="flex items-center justify-between gap-2.5 px-2.5 py-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={ad.image}
              alt={ad.brand}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/70"
            />
            <div className="min-w-0 leading-tight">
              <div className="text-[10px] font-bold text-[#9F1239]">
                Sponsored{positionLabel ? ` · ${positionLabel}` : ''}
              </div>
              <div className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
                {ad.brand} · <span className="font-semibold">{offerLine}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAction(ad)}
            aria-hidden={!uiVisible}
            tabIndex={uiVisible ? 0 : -1}
            className={`px-3 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1 shrink-0 shadow-sm transition-all duration-200 cursor-pointer whitespace-nowrap ${
              uiVisible
                ? 'opacity-100 scale-100 pointer-events-auto'
                : 'opacity-0 scale-90 pointer-events-none'
            }`}
          >
            <span>{ad.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden shadow-[0_10px_28px_rgba(136,19,55,0.14)] border border-[#FDA4AF]/75"
      style={{
        background: `linear-gradient(120deg, ${ad.accentFrom} 0%, #FFF1F2 48%, ${ad.accentTo} 100%)`,
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(135deg, #E11D48 12%, transparent 12%), linear-gradient(225deg, #FB7185 12%, transparent 12%)',
          backgroundSize: '42px 42px',
        }}
      />

      <div className="relative flex flex-row items-center gap-3.5 sm:gap-5 p-3 sm:p-4">
        <div className="w-28 h-24 sm:w-44 sm:h-28 rounded-xl overflow-hidden shrink-0 shadow-md border border-white/80 bg-[#881337]">
          <img
            src={ad.image}
            alt={ad.brand}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-[#9F1239]">
              Sponsored Local Ad · {ad.category}
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#4C0519] leading-tight truncate">
              {ad.brand}
            </h3>
            <p className="text-sm sm:text-base font-bold text-[#881337] mt-0.5 truncate">
              {offerLine}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="hidden sm:inline text-xs font-medium text-[#7A1B35] truncate">
              {ad.discountText}
            </span>
            <button
              type="button"
              onClick={() => onAction(ad)}
              aria-hidden={!uiVisible}
              tabIndex={uiVisible ? 0 : -1}
              className={`ml-auto px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-sm transition-all duration-200 cursor-pointer whitespace-nowrap ${
                uiVisible
                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 translate-y-2 pointer-events-none'
              }`}
            >
              <span>{ad.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
