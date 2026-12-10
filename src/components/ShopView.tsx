import { Award, CheckCircle2, MapPin, ShoppingBag, Ticket, Trophy } from 'lucide-react';
import { formatCompactCount } from '../data/initialData';
import { ClaimedOffer, GiveawayRecord, LocalAd, VideoItem } from '../types';

interface ShopViewProps {
  ads: LocalAd[];
  city: string;
  coins: number;
  videos: VideoItem[];
  claimedOffers: ClaimedOffer[];
  giveawayHistory: GiveawayRecord[];
  onClaimOffer: (ad: LocalAd) => void;
  onOpenWeather: () => void;
  onOpenChannel: (handle: string) => void;
}

export function ShopView({
  ads,
  city,
  coins,
  videos,
  claimedOffers,
  giveawayHistory,
  onClaimOffer,
  onOpenWeather,
  onOpenChannel,
}: ShopViewProps) {
  // Rank all approved creators by total views for this month's Giveaway (1st, 2nd, 3rd)
  const totals = new Map<
    string,
    { handle: string; channelName: string; views: number; avatarBg: string; initials: string }
  >();
  for (const v of videos) {
    if (v.moderationStatus === 'rejected') continue;
    const prev = totals.get(v.handle);
    if (prev) {
      prev.views += v.views;
    } else {
      totals.set(v.handle, {
        handle: v.handle,
        channelName: v.channelName,
        views: v.views,
        avatarBg: v.avatarBg,
        initials: v.avatarInitials,
      });
    }
  }
  const top3 = Array.from(totals.values())
    .sort((a, b) => b.views - a.views)
    .slice(0, 3);

  const prizes = ['₹5,000 + Gold Crown', '₹2,500 + Silver Crown', '₹1,000 + Bronze Crown'];

  return (
    <div className="space-y-5">
      {/* Monthly Giveaway Section ("mahine me 1 time gvevay 1,2,3, views ke anusar") */}
      <section className="rounded-3xl bg-gradient-to-br from-[#FFF5F7] via-[#FFE4E8] to-[#FECDD3] border border-[#FDA4AF] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#BE123C]">
              <Trophy className="w-4 h-4" />
              <span>Monthly Creator Giveaway (1 Time / Month)</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#4C0519] mt-1">
              Top 3 Views Leaderboard — 1st, 2nd & 3rd Prize
            </h1>
            <p className="text-xs sm:text-sm text-[#7A1B35] mt-0.5">
              Har mahine sabse zyada views laane wale top 3 creators ko seedha giveaway reward milta hai.
            </p>
          </div>

          <div className="rounded-2xl bg-white/85 border border-[#FDA4AF] px-4 py-2 text-right">
            <div className="text-[11px] font-bold text-[#9F1239]">Monthly Pool</div>
            <div className="font-mono-num text-lg font-extrabold text-[#BE123C]">₹8,500 Total</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {top3.map((creator, idx) => (
            <button
              key={creator.handle}
              type="button"
              onClick={() => onOpenChannel(creator.handle)}
              className={`rounded-2xl p-4 border text-left transition-all cursor-pointer ${
                idx === 0
                  ? 'bg-white border-[#E11D48] shadow-md'
                  : 'bg-white/90 border-[#FECDD3] hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono-num text-xs font-extrabold text-[#BE123C]">
                  Rank #{idx + 1}
                </span>
                <Award
                  className={`w-5 h-5 ${
                    idx === 0
                      ? 'text-amber-500'
                      : idx === 1
                        ? 'text-slate-500'
                        : 'text-orange-600'
                  }`}
                />
              </div>
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center font-display text-xs font-extrabold text-white shrink-0"
                  style={{ backgroundColor: creator.avatarBg }}
                >
                  {creator.initials}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                    {creator.channelName}
                  </div>
                  <div className="font-mono-num text-xs font-bold text-[#881337]">
                    {formatCompactCount(creator.views)} views
                  </div>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#FECDD3] font-mono-num text-xs font-extrabold text-[#E11D48]">
                Prize: {prizes[idx]}
              </div>
            </button>
          ))}
        </div>

        {giveawayHistory.length > 0 && (
          <div className="pt-2 border-t border-[#FDA4AF]/60 text-xs text-[#6B122B]">
            <span className="font-bold">Latest Declared Giveaway ({giveawayHistory[0].monthLabel}): </span>
            {giveawayHistory[0].winners
              .map((w) => `#${w.rank} ${w.channelName} (${w.prize})`)
              .join(' · ')}
          </div>
        )}
      </section>

      {/* Local City Rewards Header */}
      <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#BE123C]">
            <ShoppingBag className="w-4 h-4" />
            <span>DarshanDhana Local Deals</span>
          </div>
          <h2 className="font-display text-xl font-extrabold text-[#4C0519] mt-1">
            Redeem Coins in {city}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-[#FFE4E8] border border-[#FDA4AF] px-4 py-2 text-right">
            <div className="text-[11px] font-bold text-[#881337]">Your Balance</div>
            <div className="font-mono-num text-lg font-extrabold text-[#4C0519]">
              {coins.toLocaleString('en-IN')} Coins
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenWeather}
            className="h-11 px-3.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" />
            <span>Change City</span>
          </button>
        </div>
      </div>

      {/* Local Offers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ads.map((ad) => {
          const canAfford = coins >= ad.coinCost;
          const alreadyClaimed = claimedOffers.some((c) => c.adId === ad.id && c.city === city);

          return (
            <article
              key={ad.id}
              className="rounded-2xl bg-[#FFF5F7]/95 border border-[#FECDD3] overflow-hidden shadow-sm flex flex-col"
            >
              <div className="relative h-44 w-full overflow-hidden bg-[#260711]">
                <img
                  src={ad.image}
                  alt={ad.brand}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                  <div className="text-[11px] font-semibold text-rose-200">
                    {ad.category} · {city}
                  </div>
                  <h3 className="font-display text-lg font-extrabold leading-tight">{ad.brand}</h3>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#4C0519]">
                    {ad.offerTemplate.replace('{city}', city)}
                  </p>
                  <p className="text-xs text-[#881337] mt-1">{ad.discountText}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#FECDD3]">
                  <span className="font-mono-num text-sm font-extrabold text-[#BE123C]">
                    {ad.coinCost} Coins
                  </span>

                  <button
                    type="button"
                    disabled={!canAfford && !alreadyClaimed}
                    onClick={() => onClaimOffer(ad)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                      alreadyClaimed
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                    }`}
                  >
                    {alreadyClaimed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Claim Again</span>
                      </>
                    ) : (
                      <>
                        <Ticket className="w-4 h-4" />
                        <span>Redeem Offer</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {claimedOffers.length > 0 && (
        <div className="rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] p-5 space-y-3">
          <h2 className="font-display text-base font-extrabold text-[#4C0519]">
            Your Claimed Coupons ({claimedOffers.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {claimedOffers.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-white border border-[#FECDD3] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-display text-sm font-bold text-[#4C0519]">{item.brand}</div>
                  <div className="text-xs text-[#881337]">
                    {item.city} · {item.claimedAt}
                  </div>
                </div>
                <span className="font-mono-num text-xs font-extrabold text-[#BE123C] bg-[#FFE4E8] px-2.5 py-1.5 rounded-lg">
                  {item.couponCode}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
