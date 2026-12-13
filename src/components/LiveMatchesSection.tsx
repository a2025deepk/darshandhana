import { Play, Radio, RefreshCw, Trophy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchLiveCricketMatches } from '../services/liveCricketApi';
import { LiveCricketMatch, LiveMatchFilter, VideoItem } from '../types';

interface LiveMatchesSectionProps {
  uiVisible: boolean;
  initialMatches?: LiveCricketMatch[];
  activeVideoId?: string | null;
  onPlayMatch: (video: VideoItem) => void;
}

const MATCH_FILTERS: Array<{ id: LiveMatchFilter; label: string }> = [
  { id: 'all', label: 'Live Now' },
  { id: 'india', label: 'India' },
  { id: 't20', label: 'IPL / T20' },
  { id: 'highlights', label: 'Highlights' },
];

export function cricketMatchToVideoItem(match: LiveCricketMatch): VideoItem {
  const cleanChannel = match.channelName.trim() || 'Cricket Live';
  const handleSlug = cleanChannel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);
  const initials =
    cleanChannel
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'CR';

  return {
    id: `cricket-yt-${match.videoId}`,
    format: 'full',
    title: match.title,
    handle: `@${handleSlug || 'cricketlive'}`,
    channelName: cleanChannel,
    subscribers: 18500000,
    caption: `${match.title} — ${cleanChannel} (${match.isLive ? 'Live Cricket Match' : 'Cricket Match'})`,
    hashtags: ['#LiveCricket', '#CricketMatch', '#DarshanDhana'],
    category: 'Live Matches',
    durationSec: 600,
    durationLabel: match.isLive ? 'LIVE' : 'Cricket',
    views: 0,
    likes: 0,
    comments: [],
    thumbnail: match.thumbnail,
    avatarBg: match.isLive ? '#DC2626' : '#059669',
    avatarInitials: initials,
    youtubeId: match.videoId,
    publishedAt: match.timeAgo,
    sceneTone: 'courtyard',
    coinReward: 0,
    moderationStatus: 'approved',
  };
}

export function LiveMatchesSection({
  uiVisible,
  initialMatches = [],
  activeVideoId = null,
  onPlayMatch,
}: LiveMatchesSectionProps) {
  const [filter, setFilter] = useState<LiveMatchFilter>('all');
  const [matches, setMatches] = useState<LiveCricketMatch[]>(initialMatches);
  const [loading, setLoading] = useState<boolean>(initialMatches.length === 0);

  useEffect(() => {
    if (filter === 'all' && initialMatches.length > 0 && matches.length === 0) {
      setMatches(initialMatches);
      setLoading(false);
    }
  }, [filter, initialMatches, matches.length]);

  const loadMatches = useCallback(
    async (targetFilter: LiveMatchFilter, force = false) => {
      setLoading(true);
      try {
        const res = await fetchLiveCricketMatches({ filter: targetFilter, force });
        if (res.matches.length > 0) {
          setMatches(res.matches);
        }
      } catch {
        // Keep previous matches if temporarily offline
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (filter === 'all' && initialMatches.length > 0) {
      setMatches(initialMatches);
      setLoading(false);
      return;
    }
    void loadMatches(filter);
  }, [filter, initialMatches, loadMatches]);

  if (!uiVisible && matches.length === 0) return null;

  return (
    <section
      aria-label="Live Cricket Matches"
      className="w-full bg-gradient-to-br from-[#06281E] via-[#0B3B2B] to-[#1A0510] text-white border-y border-emerald-400/20 px-3 py-3 space-y-2.5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4 text-emerald-300" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm sm:text-base font-black tracking-tight text-white">
                Live Matches
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-[10px] font-black uppercase tracking-wider text-white">
                <Radio className="w-2.5 h-2.5 animate-pulse" />
                <span>Cricket LIVE</span>
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-emerald-100/80 truncate">
              YouTube Live Cricket Match & Highlights — Tap karke turant dekhein
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadMatches(filter, true)}
          aria-label="Refresh live cricket matches"
          className="h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {MATCH_FILTERS.map((f) => {
          const isSelected = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1 rounded-xl text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                isSelected
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 text-emerald-50'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Horizontal Scrollable Cricket Match Cards */}
      {loading && matches.length === 0 ? (
        <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className="w-[248px] sm:w-[280px] shrink-0 rounded-2xl bg-white/10 overflow-hidden animate-pulse"
            >
              <div className="aspect-video bg-white/15" />
              <div className="p-2.5 space-y-1.5">
                <div className="h-3 w-4/5 rounded bg-white/20" />
                <div className="h-2.5 w-1/2 rounded bg-white/15" />
              </div>
            </div>
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-center space-y-2">
          <p className="text-xs font-bold text-emerald-50">
            Abhi Live Cricket Match load nahi ho paya. Refresh dabayein.
          </p>
          <button
            type="button"
            onClick={() => void loadMatches(filter, true)}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
          >
            Reload Matches
          </button>
        </div>
      ) : (
        <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar scroll-smooth touch-pan-x pb-1">
          {matches.map((match) => {
            const videoItem = cricketMatchToVideoItem(match);
            const isPlaying = activeVideoId === videoItem.id;
            return (
              <article
                key={match.id}
                onClick={() => onPlayMatch(videoItem)}
                className={`w-[248px] sm:w-[285px] shrink-0 rounded-2xl overflow-hidden bg-[#0F1E18] border transition-all cursor-pointer group flex flex-col justify-between ${
                  isPlaying
                    ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                    : 'border-white/15 hover:border-emerald-400/60'
                }`}
              >
                <div>
                  <div className="relative aspect-video bg-black overflow-hidden">
                    <img
                      src={match.thumbnail}
                      alt={match.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                    {/* LIVE or Match Badge */}
                    <span
                      className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shadow ${
                        match.isLive
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {match.isLive && <Radio className="w-2.5 h-2.5 animate-pulse" />}
                      <span>{match.isLive ? 'LIVE' : 'CRICKET'}</span>
                    </span>

                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white font-mono-num text-[10px] font-bold">
                      {match.timeAgo}
                    </span>

                    {/* Center Play Button */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center shadow-xl border-2 border-white/90 transition-transform group-hover:scale-110 ${
                          isPlaying ? 'bg-emerald-500' : 'bg-red-600/95'
                        }`}
                      >
                        <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                      </span>
                    </div>
                  </div>

                  <div className="p-2.5 space-y-1">
                    <h3 className="font-display text-xs font-extrabold text-white leading-snug line-clamp-2 group-hover:text-emerald-200">
                      {match.title}
                    </h3>
                    <p className="text-[11px] font-semibold text-emerald-200/80 truncate">
                      {match.channelName}
                    </p>
                  </div>
                </div>

                <div className="px-2.5 pb-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayMatch(videoItem);
                    }}
                    className={`w-full h-7 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      isPlaying
                        ? 'bg-emerald-500 text-white'
                        : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                    }`}
                  >
                    <Play className="w-3 h-3 fill-white" />
                    <span>{isPlaying ? 'Playing Now' : match.isLive ? 'Watch Live' : 'Watch Match'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
