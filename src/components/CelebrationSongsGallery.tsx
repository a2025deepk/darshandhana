import { Cake, Check, Download, Heart, Music, Pause, Play, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CelebrationOccasion,
  FREE_SOUND_TRACKS,
  FreeSoundTrack,
  getFreeSoundAudioAsset,
} from '../services/royaltyFreeAudio';

interface CelebrationSongsGalleryProps {
  selectedSoundId?: string | null;
  onSelectSong: (track: FreeSoundTrack, asset: { blob: Blob; url: string }) => void;
  onOpenFullLibrary?: () => void;
}

const OCCASION_TABS: Array<{
  id: 'all' | CelebrationOccasion;
  label: string;
}> = [
  { id: 'all', label: 'All Celebrations' },
  { id: 'birthday', label: 'Happy Birthday' },
  { id: 'anniversary', label: 'Anniversary' },
  { id: 'new_year', label: 'New Year' },
  { id: 'marriage', label: 'Happy Marriage' },
];

export function CelebrationSongsGallery({
  selectedSoundId = null,
  onSelectSong,
  onOpenFullLibrary,
}: CelebrationSongsGalleryProps) {
  const [occasion, setOccasion] = useState<'all' | CelebrationOccasion>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const celebrationTracks = useMemo(
    () =>
      FREE_SOUND_TRACKS.filter(
        (t) => t.occasion && (occasion === 'all' || t.occasion === occasion)
      ),
    [occasion]
  );

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    return () => stopPreview();
  }, []);

  const handleTogglePlay = (track: FreeSoundTrack) => {
    if (playingId === track.id) {
      stopPreview();
      return;
    }
    const asset = getFreeSoundAudioAsset(track);
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
    }
    audioRef.current.src = track.audioUrl || asset.url;
    audioRef.current.volume = 1;
    audioRef.current
      .play()
      .then(() => setPlayingId(track.id))
      .catch(() => {
        if (audioRef.current) {
          audioRef.current.src = asset.url;
          audioRef.current
            .play()
            .then(() => setPlayingId(track.id))
            .catch(() => setPlayingId(null));
        }
      });
  };

  const handleUseSong = (track: FreeSoundTrack) => {
    stopPreview();
    const asset = getFreeSoundAudioAsset(track);
    onSelectSong(track, { blob: asset.blob, url: track.audioUrl || asset.url });
  };

  const handleDownloadSong = (track: FreeSoundTrack) => {
    const asset = getFreeSoundAudioAsset(track);
    const safeName =
      track.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'celebration-song';
    const a = document.createElement('a');
    a.href = asset.url;
    a.download = `${safeName}.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const getOccasionIcon = (occ?: CelebrationOccasion) => {
    if (occ === 'birthday') return <Cake className="w-3.5 h-3.5" />;
    if (occ === 'anniversary' || occ === 'marriage') return <Heart className="w-3.5 h-3.5" />;
    return <Sparkles className="w-3.5 h-3.5" />;
  };

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#FFF1F5] via-[#FFF7ED] to-[#F5F3FF] border border-[#FDA4AF] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#E11D48] to-[#9333EA] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Music className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
              Celebration Songs Gallery (100% Copyright-Free)
            </h3>
            <p className="text-[11px] text-[#881337] truncate">
              Happy Birthday · Anniversary · New Year · Happy Marriage
            </p>
          </div>
        </div>

        {onOpenFullLibrary && (
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onOpenFullLibrary();
            }}
            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#4C0519] hover:bg-[#881337] text-white text-[11px] font-extrabold cursor-pointer shrink-0"
          >
            All Free Songs
          </button>
        )}
      </div>

      {/* Occasion Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {OCCASION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              stopPreview();
              setOccasion(tab.id);
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer ${
              occasion === tab.id
                ? 'bg-[#E11D48] text-white shadow-sm'
                : 'bg-white text-[#881337] border border-[#FECDD3] hover:bg-[#FFE4E8]'
            }`}
          >
            {tab.label}
          </button>
        ))}
        {playingId && (
          <button
            type="button"
            onClick={stopPreview}
            className="ml-auto min-h-[32px] px-2.5 py-1 rounded-xl bg-black/80 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Stop</span>
          </button>
        )}
      </div>

      {/* Celebration Songs Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {celebrationTracks.map((track) => {
          const isPlaying = playingId === track.id;
          const isSelected = selectedSoundId === track.id;

          return (
            <div
              key={track.id}
              className={`rounded-xl p-2.5 border transition-all flex items-center gap-2.5 bg-white ${
                isSelected
                  ? 'border-emerald-500 ring-2 ring-emerald-200'
                  : 'border-[#FECDD3] hover:border-[#E11D48]'
              }`}
            >
              <button
                type="button"
                onClick={() => handleTogglePlay(track)}
                aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                style={{
                  backgroundImage: `linear-gradient(135deg, ${track.accentFrom}, ${track.accentTo})`,
                }}
                className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow cursor-pointer active:scale-95 transition-transform"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-white" />
                ) : (
                  <Play className="w-4 h-4 fill-white ml-0.5" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-[#4C0519] truncate">
                  {track.title}
                </div>
                <div className="text-[10px] font-semibold text-[#881337] flex items-center gap-1 truncate mt-0.5">
                  {getOccasionIcon(track.occasion)}
                  <span className="truncate">{track.mood} · No Copyright</span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadSong(track)}
                  title="Download Free Song"
                  aria-label={`Download ${track.title}`}
                  className="w-8 h-8 rounded-lg bg-[#FFF5F7] hover:bg-[#FFE4E8] border border-[#FECDD3] text-[#881337] flex items-center justify-center cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleUseSong(track)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Added</span>
                    </>
                  ) : (
                    <span>Use</span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
