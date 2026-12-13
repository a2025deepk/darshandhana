import {
  Bookmark,
  Check,
  Music,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FREE_SOUND_TRACKS,
  FreeSoundTab,
  FreeSoundTrack,
  getFreeSoundAudioAsset,
  loadSavedFreeSoundIds,
  saveFreeSoundIds,
} from '../services/royaltyFreeAudio';

interface FreeSoundLibraryModalProps {
  open: boolean;
  selectedSoundId?: string | null;
  onClose: () => void;
  onSelectSound: (track: FreeSoundTrack, asset: { blob: Blob; url: string }) => void;
}

export function FreeSoundLibraryModal({
  open,
  selectedSoundId = null,
  onClose,
  onSelectSound,
}: FreeSoundLibraryModalProps) {
  const [activeTab, setActiveTab] = useState<FreeSoundTab>('for_you');
  const [query, setQuery] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedFreeSoundIds());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
    }
    return () => {
      stopPreview();
    };
  }, [open]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      saveFreeSoundIds(next);
      return next;
    });
  };

  const togglePlay = (track: FreeSoundTrack) => {
    if (playingId === track.id) {
      stopPreview();
      return;
    }
    const { url } = getFreeSoundAudioAsset(track);
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
    }
    audioRef.current.src = url;
    audioRef.current.volume = 1;
    audioRef.current.muted = false;
    audioRef.current
      .play()
      .then(() => {
        setPlayingId(track.id);
      })
      .catch(() => {
        setPlayingId(null);
      });
  };

  const handleUseTrack = (track: FreeSoundTrack) => {
    stopPreview();
    const asset = getFreeSoundAudioAsset(track);
    onSelectSound(track, asset);
    onClose();
  };

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FREE_SOUND_TRACKS.filter((track) => {
      if (activeTab === 'saved' && !savedIds.includes(track.id)) return false;
      if (activeTab === 'for_you' && !track.tabs.includes('for_you')) return false;
      if (activeTab === 'trending' && !track.tabs.includes('trending')) return false;
      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.mood.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q)
      );
    });
  }, [activeTab, query, savedIds]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add Copyright-Free Sound"
      className="fixed inset-0 z-[10010] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[86dvh] bg-[#140A15] text-white rounded-t-3xl sm:rounded-3xl border border-white/15 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-[#28091A] via-[#1B0C1E] to-[#140A15] border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#E11D48] flex items-center justify-center shrink-0 shadow">
              <Music className="w-5 h-5 text-white" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-black text-white truncate">
                Add Sound · Copyright-Free
              </h2>
              <p className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Pixabay &amp; YT Audio Library Style · No Bollywood Copyright</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add Sound"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + Exact 3 Tabs: For You | Saved | Trending Free Sounds */}
        <div className="px-4 pt-3 pb-2.5 space-y-2.5 bg-[#190D1B] border-b border-white/10">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-rose-300/80 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search free sounds (Lo-Fi, Movie, Flute, Vlog)..."
              className="w-full h-9 pl-9 pr-8 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-rose-200/50 focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 text-rose-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('for_you')}
              className={`h-9 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'for_you'
                  ? 'bg-[#E11D48] text-white shadow'
                  : 'bg-white/10 text-rose-100 hover:bg-white/15'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">For You</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`h-9 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'saved'
                  ? 'bg-[#E11D48] text-white shadow'
                  : 'bg-white/10 text-rose-100 hover:bg-white/15'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Saved ({savedIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('trending')}
              className={`h-9 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'trending'
                  ? 'bg-[#E11D48] text-white shadow'
                  : 'bg-white/10 text-rose-100 hover:bg-white/15'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Trending Free</span>
            </button>
          </div>
        </div>

        {/* Sound List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {filteredTracks.length === 0 ? (
            <div className="py-10 text-center text-xs text-rose-200/80 space-y-1">
              <p className="font-bold text-white">Koi saved sound nahi mila</p>
              <p>For You ya Trending Free Sounds me Bookmark dabakar save karein.</p>
            </div>
          ) : (
            filteredTracks.map((track) => {
              const isPlaying = playingId === track.id;
              const isSaved = savedIds.includes(track.id);
              const isSelected = selectedSoundId === track.id;

              return (
                <div
                  key={track.id}
                  className={`rounded-2xl p-2.5 border transition-all flex items-center gap-3 ${
                    isSelected
                      ? 'bg-[#2C1022] border-[#E11D48]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {/* Play/Pause Preview Cover */}
                  <button
                    type="button"
                    onClick={() => togglePlay(track)}
                    aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${track.accentFrom}, ${track.accentTo})`,
                    }}
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 text-white shadow-md cursor-pointer active:scale-95 transition-transform"
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-white" />
                    ) : (
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    )}
                  </button>

                  {/* Track Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-display text-xs sm:text-sm font-extrabold text-white truncate">
                        {track.title}
                      </h3>
                      {isPlaying && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 text-[9px] font-black shrink-0">
                          PLAYING
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-rose-200/80 truncate">
                      {track.artist} · {track.mood} · {track.durationSec}s
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-emerald-300/90 font-semibold">
                      <span>{track.sourceLabel}</span>
                      <span className="text-white/40">·</span>
                      <span className="text-rose-200/70">{track.usesLabel}</span>
                    </div>
                  </div>

                  {/* Bookmark & Use Sound Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleSave(track.id)}
                      aria-label={isSaved ? 'Remove from saved sounds' : 'Save sound'}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                        isSaved
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                          : 'bg-white/10 text-white/75 hover:text-white'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-300' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUseTrack(track)}
                      className={`h-9 px-3 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Used</span>
                        </>
                      ) : (
                        <span>Use</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
