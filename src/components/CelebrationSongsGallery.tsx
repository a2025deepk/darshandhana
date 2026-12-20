import { Cake, Check, Heart, Pause, Play, Sparkles, Volume2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CelebrationOccasion,
  FREE_SOUND_TRACKS,
  FreeSoundTrack,
  getFreeSoundAudioAsset,
} from '../services/royaltyFreeAudio';
import {
  VoiceLang,
  buildTtsAudioUrl,
  ensureMobileAudioSession,
  getSavedVolumeBoost,
  saveVolumeBoost,
  speakVoiceText,
  stopVoiceSpeech,
} from '../utils/voiceSound';

interface CelebrationSongsGalleryProps {
  selectedSoundId?: string | null;
  onSelectSong: (track: FreeSoundTrack, asset: { blob: Blob; url: string }, voiceLang?: VoiceLang) => void;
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
  const [voiceLang, setVoiceLang] = useState<VoiceLang>('hi');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [volumeBoost, setVolumeBoost] = useState<number>(() => getSavedVolumeBoost());

  const celebrationTracks = useMemo(
    () =>
      FREE_SOUND_TRACKS.filter(
        (t) => t.occasion && (occasion === 'all' || t.occasion === occasion)
      ),
    [occasion]
  );

  const stopPreview = () => {
    stopVoiceSpeech();
    setPlayingId(null);
  };

  useEffect(() => {
    return () => stopPreview();
  }, []);

  const getSpokenLine = (track: FreeSoundTrack, lang: VoiceLang = voiceLang) =>
    (lang === 'hi' ? track.spokenTextHi : track.spokenTextEn) ||
    track.spokenTextEn ||
    track.spokenTextHi ||
    track.title;

  const handleTogglePlay = (track: FreeSoundTrack) => {
    ensureMobileAudioSession();
    if (playingId === track.id) {
      stopPreview();
      return;
    }
    const line = getSpokenLine(track, voiceLang);
    setPlayingId(track.id);
    const started = speakVoiceText(line, {
      lang: voiceLang,
      loop: false,
      onStart: () => setPlayingId(track.id),
      onEnd: () => setPlayingId(null),
    });
    if (!started) {
      setPlayingId(null);
    }
  };

  const handleUseSong = (track: FreeSoundTrack) => {
    ensureMobileAudioSession();
    stopPreview();
    const asset = getFreeSoundAudioAsset(track);
    const line = getSpokenLine(track, voiceLang);
    const realVoiceUrl = buildTtsAudioUrl(line, voiceLang);
    onSelectSong(track, { blob: asset.blob, url: realVoiceUrl }, voiceLang);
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
            <Volume2 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
              Celebration Voice Wishes (Loud Bolne Wala Sound)
            </h3>
            <p className="text-[11px] text-[#881337] truncate">
              Real Spoken Voice · Connected to Mobile Volume · Happy Birthday · Anniversary · New Year · Marriage
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex rounded-lg bg-white border border-[#FDA4AF] p-0.5">
            <button
              type="button"
              onClick={() => {
                stopPreview();
                setVoiceLang('hi');
              }}
              className={`px-2 py-1 rounded-md text-[10px] font-extrabold cursor-pointer transition-colors ${
                voiceLang === 'hi' ? 'bg-[#E11D48] text-white' : 'text-[#881337]'
              }`}
            >
              हिंदी
            </button>
            <button
              type="button"
              onClick={() => {
                stopPreview();
                setVoiceLang('en');
              }}
              className={`px-2 py-1 rounded-md text-[10px] font-extrabold cursor-pointer transition-colors ${
                voiceLang === 'en' ? 'bg-[#E11D48] text-white' : 'text-[#881337]'
              }`}
            >
              EN
            </button>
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
              All Free Voices
            </button>
          )}
        </div>
      </div>

      {/* Live Loudness / Mobile Volume Boost Slider (0% - 300%) */}
      <div className="flex items-center gap-2.5 rounded-xl bg-white/90 border border-[#FECDD3] px-3 py-2">
        <Volume2 className="w-4 h-4 text-[#E11D48] shrink-0" />
        <span className="text-[11px] font-extrabold text-[#4C0519] shrink-0">
          Volume Boost
        </span>
        <input
          type="range"
          min={0.5}
          max={3}
          step={0.1}
          value={volumeBoost}
          aria-label="Voice volume boost"
          onChange={(e) => {
            const val = Number(e.target.value);
            setVolumeBoost(val);
            saveVolumeBoost(val);
            ensureMobileAudioSession();
          }}
          className="flex-1 accent-[#E11D48] cursor-pointer"
        />
        <span className="px-2 py-0.5 rounded-md bg-[#4C0519] text-amber-300 font-mono-num text-[10px] font-black shrink-0">
          {Math.round(volumeBoost * 100)}%
        </span>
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

      {/* Celebration Spoken Voice Wish Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {celebrationTracks.map((track) => {
          const isPlaying = playingId === track.id;
          const isSelected = selectedSoundId === track.id;
          const line = getSpokenLine(track, voiceLang);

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
                aria-label={isPlaying ? `Stop ${track.title}` : `Speak ${track.title}`}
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
                  <span className="truncate">{line}</span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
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
                    <span>Use Voice</span>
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
