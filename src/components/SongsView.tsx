import {
  Disc3,
  Heart,
  Loader2,
  Music,
  Pause,
  Play,
  RefreshCw,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatTimecode } from '../data/initialData';
import { searchLiveSongs } from '../services/liveSongsApi';
import { SongItem, SongMood } from '../types';
import { shareWithAppLink } from '../utils/appShare';
import { hasCopyrightRisk } from '../utils/copyrightGuard';
import { RealTimeEngagementBar } from './RealTimeEngagementBar';

interface SongsAuthUser {
  uid: string;
  displayName?: string | null;
  email?: string | null;
}

interface SongsViewProps {
  externalSearchQuery?: string;
  authUser?: SongsAuthUser | null;
  onRequestSignIn?: () => void;
  onToast: (msg: string) => void;
}

const SAVED_SONGS_STORAGE_KEY = 'darshandhana_saved_songs_v3';

const SONG_MOODS: Array<{ id: SongMood; label: string }> = [
  { id: 'trending', label: 'Trending Free' },
  { id: 'lofi', label: 'Lo-Fi / Chill' },
  { id: 'flute', label: 'Indian Flute' },
  { id: 'folk', label: 'Folk Acoustic' },
  { id: 'bhakti', label: 'Peace / Bhakti' },
  { id: 'romantic', label: 'Soft Piano' },
  { id: 'punjabi', label: 'Workout Beats' },
  { id: 'old', label: 'Classic Free' },
  { id: 'party', label: 'Vlog Upbeat' },
];

const QUICK_ARTIST_SEARCHES = [
  'Bamboo Flute',
  'Lo-Fi Beats',
  'Acoustic Guitar',
  'Meditation Flute',
  'Nature Relax',
  'Vlog Music',
];

function readSavedSongs(): SongItem[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SONGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is SongItem =>
        Boolean(s) &&
        typeof s.audioUrl === 'string' &&
        /^https?:\/\//i.test(s.audioUrl) &&
        !hasCopyrightRisk([s.title, s.artist])
    );
  } catch {
    return [];
  }
}


function getSafeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function SongsView({
  externalSearchQuery = '',
  authUser = null,
  onToast,
}: SongsViewProps) {
  const [mood, setMood] = useState<SongMood>('trending');
  const [viewMode, setViewMode] = useState<'discover' | 'saved'>('discover');
  const [searchInput, setSearchInput] = useState(externalSearchQuery);
  const [activeQuery, setActiveQuery] = useState(externalSearchQuery);

  const [songs, setSongs] = useState<SongItem[]>([]);
  const [savedSongs, setSavedSongs] = useState<SongItem[]>(() => readSavedSongs());
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playingSong, setPlayingSong] = useState<SongItem | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);

  const playerAnchorRef = useRef<HTMLDivElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Sync TopBar search if user types there while on Songs tab
  useEffect(() => {
    const trimmed = externalSearchQuery.trim();
    if (trimmed) {
      setSearchInput(trimmed);
      setActiveQuery(trimmed);
      setViewMode('discover');
    }
  }, [externalSearchQuery]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_SONGS_STORAGE_KEY, JSON.stringify(savedSongs.slice(0, 60)));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedSongs]);

  const savedIdSet = useMemo(() => new Set(savedSongs.map((s) => s.videoId)), [savedSongs]);

  const loadSongs = useCallback(
    async (opts?: { force?: boolean; qOverride?: string; moodOverride?: SongMood }) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await searchLiveSongs({
          mood: opts?.moodOverride ?? mood,
          q: opts?.qOverride !== undefined ? opts.qOverride : activeQuery,
          force: opts?.force,
        });
        if (!mountedRef.current) return;
        setSongs(res.songs);
        if (res.songs.length === 0) {
          setErrorMsg('Koi gaana nahi mila — dusra naam likh kar Search karein ya Refresh dabayein.');
        }
      } catch {
        if (!mountedRef.current) return;
        setErrorMsg('Songs load nahi ho paye. Internet check karke Refresh dabayein.');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    },
    [mood, activeQuery]
  );

  useEffect(() => {
    void loadSongs();
  }, [loadSongs]);

  const visibleList = useMemo(() => {
    if (viewMode === 'saved') return savedSongs;
    return songs;
  }, [viewMode, savedSongs, songs]);

  const handlePlaySong = useCallback((song: SongItem) => {
    if (!song.audioUrl) return;
    setPlayingSong(song);
    setAudioCurrentTime(0);
    setAudioDuration(0);
    setIsAudioPlaying(true);
    window.requestAnimationFrame(() => {
      playerAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  useEffect(() => {
    const el = audioElRef.current;
    if (!el || !playingSong?.audioUrl) return;
    el.muted = isAudioMuted;
    el.volume = 1;
    if (isAudioPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [playingSong?.audioUrl, isAudioPlaying, isAudioMuted]);

  const handleStepTrack = useCallback(
    (delta: 1 | -1) => {
      if (!playingSong || visibleList.length === 0) return;
      const idx = visibleList.findIndex((s) => s.videoId === playingSong.videoId);
      const nextIdx =
        idx < 0
          ? 0
          : (idx + delta + visibleList.length) % visibleList.length;
      const nextSong = visibleList[nextIdx];
      if (nextSong) handlePlaySong(nextSong);
    },
    [playingSong, visibleList, handlePlaySong]
  );

  const handleToggleSaveSong = useCallback(
    (song: SongItem) => {
      setSavedSongs((prev) => {
        const exists = prev.some((s) => s.videoId === song.videoId);
        if (exists) {
          onToast('Saved Songs se hata diya gaya');
          return prev.filter((s) => s.videoId !== song.videoId);
        }
        onToast('Saved Songs me save ho gaya!');
        return [song, ...prev].slice(0, 60);
      });
    },
    [onToast]
  );

  const handleShareSong = useCallback(
    async (song: SongItem) => {
      const safeUrl = getSafeExternalUrl(song.watchUrl);
      await shareWithAppLink({
        title: song.title,
        text: `🎵 ${song.title} — ${song.artist} (DarshanDhana Songs)`,
        itemUrl: safeUrl,
        onToast,
      });
    },
    [onToast]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim().slice(0, 80);
    setViewMode('discover');
    setActiveQuery(cleaned);
  };

  const handleQuickSearch = (term: string) => {
    setViewMode('discover');
    setSearchInput(term);
    setActiveQuery(term);
  };

  return (
    <section className="w-full max-w-5xl mx-auto space-y-4 pt-2 pb-8">
      {/* DarshanDhana Music Studio Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#2B0410] via-[#5B0922] to-[#1A0208] text-white border border-rose-300/20 shadow-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-[#E11D48] flex items-center justify-center shadow-lg shrink-0">
              <Disc3 className={`w-6 h-6 text-white ${playingSong ? 'animate-spin' : ''}`} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg sm:text-2xl font-black tracking-tight text-white">
                  DarshanDhana <span className="text-[#FB7185]">Songs</span>
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600/90 text-[10px] font-black uppercase tracking-wider text-white">
                  <Music className="w-3 h-3" />
                  <span>Pixabay Free · No Movie Songs</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-rose-100/80 mt-0.5 truncate">
                100% Copyright-Free Pixabay Music — Flute, Lo-Fi, Folk, Piano &amp; Vlog Beats (Zero Movie Songs)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'saved' ? 'discover' : 'saved')}
              className={`h-8 px-3 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'saved'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${viewMode === 'saved' ? 'fill-white' : ''}`} />
              <span>Saved ({savedSongs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void loadSongs({ force: true });
              }}
              aria-label="Refresh songs"
              className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Search Bar embedded cleanly inside hero card */}
        <div className="px-4 sm:px-6 pb-4 space-y-2.5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2 bg-white rounded-2xl p-1.5 shadow-md"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-[#9F1239] absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Copyright-Free music khojein (e.g. Flute, Sitar, Lo-Fi, Folk, Meditation, Vlog)..."
                className="w-full h-9 pl-9 pr-8 rounded-xl bg-[#FFF5F7] text-xs sm:text-sm text-[#4C0519] placeholder:text-[#9F1239]/65 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              {(searchInput || activeQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setActiveQuery('');
                  }}
                  aria-label="Clear song search"
                  className="absolute right-1.5 w-7 h-7 rounded-lg flex items-center justify-center text-[#9F1239] hover:bg-[#FFE4E8] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          {/* Popular Singer / Song Quick Suggestions */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-200/90 uppercase tracking-wider shrink-0 mr-1">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>Popular:</span>
            </span>
            {QUICK_ARTIST_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => handleQuickSearch(term)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                  activeQuery.toLowerCase() === term.toLowerCase()
                    ? 'bg-amber-400 text-[#2B0410]'
                    : 'bg-white/12 hover:bg-white/22 text-white'
                }`}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mood & Genre Selector Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {SONG_MOODS.map((item) => {
          const isSelected = viewMode === 'discover' && mood === item.id && !activeQuery;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setViewMode('discover');
                setSearchInput('');
                setActiveQuery('');
                setMood(item.id);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'bg-white/95 hover:bg-[#FFE4E8] text-[#4C0519] border border-[#FDA4AF]/70'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ACTIVE WATERMARK-FREE ROYALTY-FREE MUSIC PLAYER STAGE */}
      <div ref={playerAnchorRef} className="scroll-mt-20">
        {playingSong && playingSong.audioUrl && (
          <div className="rounded-3xl overflow-hidden bg-[#0F0F0F] text-white border border-rose-400/35 shadow-2xl">
            <audio
              ref={audioElRef}
              key={playingSong.audioUrl}
              src={playingSong.audioUrl}
              autoPlay
              onPlay={() => setIsAudioPlaying(true)}
              onPause={() => setIsAudioPlaying(false)}
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setAudioDuration(dur);
              }}
              onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime)}
              onEnded={() => handleStepTrack(1)}
              className="hidden"
            />
            <div className="aspect-video w-full bg-black relative overflow-hidden">
              {playingSong.videoUrl ? (
                <video
                  key={playingSong.videoUrl}
                  src={playingSong.videoUrl}
                  poster={playingSong.thumbnail}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="w-full h-full object-cover opacity-80"
                />
              ) : (
                <img
                  src={playingSong.thumbnail}
                  alt={playingSong.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/35" />

              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-600/90 text-[10px] font-black uppercase tracking-wider text-white shadow">
                100% Watermark-Free · Royalty-Free MP3
              </span>

              {/* Center Play/Pause Disc Control */}
              <div className="absolute inset-0 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setIsAudioPlaying((p) => !p)}
                  aria-label={isAudioPlaying ? 'Pause music' : 'Play music'}
                  className="w-16 h-16 rounded-full bg-[#E11D48]/95 hover:bg-[#BE123C] border-2 border-white text-white shadow-2xl flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                >
                  {isAudioPlaying ? (
                    <Pause className="w-7 h-7 fill-white" />
                  ) : (
                    <Play className="w-7 h-7 fill-white ml-1" />
                  )}
                </button>
              </div>

              {/* Bottom Audio Seek Bar */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2.5 bg-black/65 backdrop-blur-md px-3 py-2 rounded-xl border border-white/15">
                <span className="font-mono-num text-[11px] font-bold text-rose-100 shrink-0">
                  {formatTimecode(audioCurrentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, Math.floor(audioDuration || 120))}
                  value={Math.min(Math.floor(audioCurrentTime), Math.floor(audioDuration || 120))}
                  onChange={(e) => {
                    const sec = Number(e.target.value);
                    setAudioCurrentTime(sec);
                    if (audioElRef.current) audioElRef.current.currentTime = sec;
                  }}
                  aria-label="Seek track"
                  className="flex-1 accent-[#E11D48] h-1.5 cursor-pointer"
                />
                <span className="font-mono-num text-[11px] font-bold text-rose-200 shrink-0">
                  {formatTimecode(audioDuration || 0)}
                </span>
                <button
                  type="button"
                  onClick={() => setIsAudioMuted((m) => !m)}
                  aria-label={isAudioMuted ? 'Unmute audio' : 'Mute audio'}
                  className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  {isAudioMuted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#141414]">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-[#E11D48] text-[10px] font-black uppercase tracking-wider text-white">
                    {isAudioPlaying ? 'Now Playing' : 'Paused'}
                  </span>
                  <span className="text-xs font-bold text-rose-200 truncate">
                    {playingSong.artist}
                  </span>
                </div>
                <h2 className="font-display text-sm sm:text-base font-extrabold text-white leading-snug">
                  {playingSong.title}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepTrack(-1)}
                  aria-label="Previous song"
                  className="h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStepTrack(1)}
                  aria-label="Next song"
                  className="h-8 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Next</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSaveSong(playingSong)}
                  className={`h-8 px-3 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                    savedIdSet.has(playingSong.videoId)
                      ? 'bg-rose-600 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      savedIdSet.has(playingSong.videoId) ? 'fill-white' : ''
                    }`}
                  />
                  <span>{savedIdSet.has(playingSong.videoId) ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareSong(playingSong)}
                  className="h-8 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlayingSong(null)}
                  aria-label="Close song player"
                  className="h-8 px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>
            <div className="px-3.5 sm:px-4 py-2.5 bg-black/30 border-t border-white/10">
              <RealTimeEngagementBar
                contentId={`song:${playingSong.id}`}
                channelHandle={
                  playingSong.ownerHandle ||
                  `@${(playingSong.artist || 'music')
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '')
                    .slice(0, 20) || 'music'}`
                }
                channelName={playingSong.ownerName || playingSong.artist || 'DarshanDhana Music'}
                contentTitle={playingSong.title}
                voterId={authUser?.uid}
                currentUserName={authUser?.displayName || undefined}
                currentUserEmail={authUser?.email || undefined}
                dark
                onToast={onToast}
              />
            </div>
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="font-display text-base sm:text-lg font-black text-[#4C0519] truncate">
          {viewMode === 'saved'
            ? `Aapke Saved Songs (${savedSongs.length})`
            : activeQuery
              ? `Search Results: "${activeQuery}"`
              : `${SONG_MOODS.find((m) => m.id === mood)?.label ?? 'Trending Hits'}`}
        </h2>
        {viewMode === 'discover' && activeQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setActiveQuery('');
            }}
            className="text-xs font-extrabold text-[#E11D48] hover:underline cursor-pointer shrink-0"
          >
            Reset Search
          </button>
        )}
      </div>

      {viewMode === 'saved' && savedSongs.length === 0 ? (
        <div className="rounded-3xl bg-white/95 border border-[#FDA4AF]/70 p-8 text-center space-y-3 shadow-sm">
          <Heart className="w-10 h-10 text-[#E11D48] mx-auto" />
          <p className="font-display text-base font-extrabold text-[#4C0519]">
            Abhi koi gaana Save nahi kiya hai
          </p>
          <p className="text-xs sm:text-sm text-[#7A1B35]">
            Kisi bhi gaane par Heart (Save) button dabakar apni pasandida playlist banayein.
          </p>
          <button
            type="button"
            onClick={() => setViewMode('discover')}
            className="px-4 py-2 rounded-xl bg-[#E11D48] text-white text-xs font-extrabold cursor-pointer"
          >
            Songs Khojein
          </button>
        </div>
      ) : loading && visibleList.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-white/85 border border-[#FDA4AF]/40 overflow-hidden animate-pulse"
            >
              <div className="aspect-video bg-[#FFE4E8]" />
              <div className="p-3 space-y-2">
                <div className="h-3.5 w-4/5 rounded bg-[#FECDD3]" />
                <div className="h-3 w-1/2 rounded bg-[#FFE4E8]" />
              </div>
            </div>
          ))}
        </div>
      ) : errorMsg && visibleList.length === 0 ? (
        <div className="rounded-2xl bg-white/95 border border-[#FDA4AF] p-6 text-center space-y-3">
          <p className="text-sm font-bold text-[#4C0519]">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void loadSongs({ force: true })}
            className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold cursor-pointer"
          >
            Refresh Songs
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleList.map((song) => {
            const isNowPlaying = playingSong?.videoId === song.videoId;
            const isSaved = savedIdSet.has(song.videoId);
            return (
              <article
                key={song.id}
                onClick={() => handlePlaySong(song)}
                className={`rounded-2xl bg-white overflow-hidden border shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between ${
                  isNowPlaying
                    ? 'border-[#E11D48] ring-2 ring-[#E11D48]/35'
                    : 'border-[#FDA4AF]/60'
                }`}
              >
                <div>
                  <div className="relative aspect-video bg-black overflow-hidden">
                    <img
                      src={song.thumbnail}
                      alt={song.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                    {/* Artist / Label Badge */}
                    <span className="absolute top-2.5 left-2.5 max-w-[65%] truncate px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-extrabold backdrop-blur-sm">
                      {song.artist}
                    </span>

                    {/* Duration or Time Badge */}
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/75 text-white font-mono-num text-[10px] font-bold">
                      {song.durationLabel || song.timeAgo}
                    </span>

                    {/* Center Play Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlaySong(song);
                      }}
                      aria-label={`Play ${song.title}`}
                      className="absolute inset-0 flex items-center justify-center cursor-pointer"
                    >
                      <span
                        className={`w-13 h-13 rounded-full flex items-center justify-center shadow-2xl border-2 border-white/90 transition-transform group-hover:scale-110 active:scale-95 ${
                          isNowPlaying ? 'bg-emerald-600' : 'bg-[#E11D48]/95'
                        }`}
                      >
                        <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                      </span>
                    </button>
                  </div>

                  <div className="p-3 space-y-2">
                    <div>
                      <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] leading-snug line-clamp-2 group-hover:text-[#BE123C]">
                        {song.title}
                      </h3>
                      <p className="text-[11px] font-semibold text-[#9F1239] truncate">
                        {song.artist}
                      </p>
                    </div>
                    <RealTimeEngagementBar
                      contentId={`song:${song.id}`}
                      channelHandle={
                        song.ownerHandle ||
                        `@${(song.artist || 'music')
                          .toLowerCase()
                          .replace(/[^a-z0-9]/g, '')
                          .slice(0, 20) || 'music'}`
                      }
                      channelName={song.ownerName || song.artist || 'DarshanDhana Music'}
                      contentTitle={song.title}
                      voterId={authUser?.uid}
                      currentUserName={authUser?.displayName || undefined}
                      currentUserEmail={authUser?.email || undefined}
                      compact
                      onToast={onToast}
                    />
                  </div>
                </div>

                <div className="px-3 py-2 bg-[#FFF8F9] border-t border-[#FFE4E8] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePlaySong(song);
                    }}
                    className={`h-7 px-3 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer ${
                      isNowPlaying
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                    }`}
                  >
                    <Play className="w-3 h-3 fill-white" />
                    <span>{isNowPlaying ? 'Playing' : 'Play Song'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleSaveSong(song);
                      }}
                      aria-label={isSaved ? 'Remove from saved songs' : 'Save song'}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer ${
                        isSaved
                          ? 'bg-[#FFE4E8] border-[#E11D48]/40 text-[#BE123C]'
                          : 'bg-white hover:bg-[#FFE4E8] text-[#881337] border-[#FDA4AF]/50'
                      }`}
                    >
                      <Heart className={`w-3 h-3 ${isSaved ? 'fill-[#E11D48] text-[#E11D48]' : ''}`} />
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleShareSong(song);
                      }}
                      aria-label="Share song"
                      className="h-7 w-7 rounded-lg bg-white hover:bg-[#FFE4E8] text-[#881337] flex items-center justify-center border border-[#FDA4AF]/50 cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

    </section>
  );
}
