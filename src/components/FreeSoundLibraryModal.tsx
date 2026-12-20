import {
  Bookmark,
  Cake,
  Check,
  Download,
  Loader2,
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
import { searchLiveSongs } from '../services/liveSongsApi';
import {
  CelebrationOccasion,
  FREE_SOUND_TRACKS,
  FreeSoundTab,
  FreeSoundTrack,
  getFreeSoundAudioAsset,
  loadSavedFreeSoundIds,
  saveFreeSoundIds,
} from '../services/royaltyFreeAudio';
import { SongItem } from '../types';
import { hasCopyrightRisk } from '../utils/copyrightGuard';
import {
  VoiceLang,
  attachMediaVolumeBoost,
  buildTtsAudioUrl,
  ensureMobileAudioSession,
  getSavedVolumeBoost,
  speakVoiceText,
  stopVoiceSpeech,
} from '../utils/voiceSound';

interface FreeSoundLibraryModalProps {
  open: boolean;
  selectedSoundId?: string | null;
  targetVideoTitle?: string | null;
  actionLabel?: string;
  onClose: () => void;
  onSelectSound: (track: FreeSoundTrack, asset: { blob: Blob; url: string }, voiceLang?: VoiceLang) => void;
}

function mapPixabaySongToFreeTrack(song: SongItem, idx: number): FreeSoundTrack {
  const palettes: Array<[string, string]> = [
    ['#059669', '#0D9488'],
    ['#10B981', '#2563EB'],
    ['#0F766E', '#0284C7'],
    ['#16A34A', '#CA8A04'],
    ['#4F46E5', '#0D9488'],
  ];
  const [accentFrom, accentTo] = palettes[idx % palettes.length];
  return {
    id: `px-live-${song.videoId || song.id}`,
    title: song.title,
    artist: song.artist || 'Pixabay Free Music',
    sourceLabel: song.license || 'Pixabay Music API · No Copyright',
    mood: song.mood || 'Free Music',
    durationSec: 30,
    bpm: 96,
    usesLabel: song.durationLabel || 'Pixabay Free',
    accentFrom,
    accentTo,
    tabs: ['for_you', 'trending'],
    audioUrl: song.audioUrl || FREE_SOUND_TRACKS[idx % FREE_SOUND_TRACKS.length].audioUrl,
    notesHz: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 261.63],
    bassHz: [130.81, 130.81, 146.83, 110.0],
    wave: 'triangle',
    drumPattern: 'lofi',
  };
}

export function FreeSoundLibraryModal({
  open,
  selectedSoundId = null,
  targetVideoTitle = null,
  actionLabel = 'Add Music',
  onClose,
  onSelectSound,
}: FreeSoundLibraryModalProps) {
  const [activeTab, setActiveTab] = useState<FreeSoundTab>('celebrations');
  const [occasionFilter, setOccasionFilter] = useState<'all' | CelebrationOccasion>('all');
  const [voiceLang, setVoiceLang] = useState<VoiceLang>('hi');
  const [query, setQuery] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedFreeSoundIds());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [livePixabayTracks, setLivePixabayTracks] = useState<FreeSoundTrack[]>([]);
  const [loadingApi, setLoadingApi] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    stopVoiceSpeech();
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

  // Fetch live royalty-free tracks from Pixabay Music API backend
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoadingApi(true);
      try {
        const res = await searchLiveSongs({
          mood: activeTab === 'trending' ? 'trending' : 'lofi',
          q: query.trim(),
        });
        if (cancelled) return;
        const safeSongs = res.songs.filter(
          (s) =>
            Boolean(s.audioUrl) &&
            /^https:\/\/cdn\.pixabay\.com\/audio\//i.test(s.audioUrl || '') &&
            !hasCopyrightRisk([s.title, s.artist, s.license])
        );
        setLivePixabayTracks(safeSongs.map((s, idx) => mapPixabaySongToFreeTrack(s, idx)));
      } catch {
        if (!cancelled) setLivePixabayTracks([]);
      } finally {
        if (!cancelled) setLoadingApi(false);
      }
    }, query.trim() ? 300 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, activeTab, query]);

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
    stopPreview();
    if (track.voiceOnly || track.spokenTextHi || track.spokenTextEn) {
      const spoken =
        (voiceLang === 'hi' ? track.spokenTextHi : track.spokenTextEn) ||
        track.spokenTextEn ||
        track.spokenTextHi ||
        track.title;
      setPlayingId(track.id);
      const ok = speakVoiceText(spoken, {
        lang: voiceLang,
        onStart: () => setPlayingId(track.id),
        onEnd: () => setPlayingId(null),
      });
      if (!ok) setPlayingId(null);
      return;
    }
    const previewUrl = track.audioUrl || getFreeSoundAudioAsset(track).url;
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
    }
    audioRef.current.src = previewUrl;
    audioRef.current.volume = 1;
    audioRef.current.muted = false;
    attachMediaVolumeBoost(audioRef.current, getSavedVolumeBoost());
    audioRef.current
      .play()
      .then(() => {
        setPlayingId(track.id);
      })
      .catch(() => {
        const spokenFallback =
          voiceLang === 'hi'
            ? `${track.title}. यह कॉपीराइट फ्री साउंड है।`
            : `${track.title}. Copyright free audio track.`;
        setPlayingId(track.id);
        speakVoiceText(spokenFallback, {
          lang: voiceLang,
          onEnd: () => setPlayingId(null),
        });
      });
  };

  const handleUseTrack = (track: FreeSoundTrack) => {
    ensureMobileAudioSession();
    stopPreview();
    const asset = getFreeSoundAudioAsset(track);
    const spoken =
      track.voiceOnly || track.spokenTextHi || track.spokenTextEn
        ? (voiceLang === 'hi' ? track.spokenTextHi : track.spokenTextEn) ||
          track.spokenTextEn ||
          track.spokenTextHi ||
          track.title
        : null;
    const realUrl = spoken
      ? buildTtsAudioUrl(spoken, voiceLang)
      : track.audioUrl || asset.url;
    onSelectSound(
      track,
      {
        blob: asset.blob,
        url: realUrl,
      },
      voiceLang
    );
    onClose();
  };

  const handleDownloadTrack = async (track: FreeSoundTrack) => {
    const safeName = `${track.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'darshandhana-dhun'}`;
    try {
      if (track.audioUrl) {
        const res = await fetch(track.audioUrl);
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${safeName}.mp3`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
          return;
        }
      }
    } catch {
      // Fall back to synthesized royalty-free WAV
    }
    const asset = getFreeSoundAudioAsset(track);
    const a = document.createElement('a');
    a.href = asset.url;
    a.download = `${safeName}.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const mergedCatalog = useMemo(() => {
    const seenAudio = new Set<string>();
    const combined: FreeSoundTrack[] = [];
    for (const track of [...livePixabayTracks, ...FREE_SOUND_TRACKS]) {
      if (hasCopyrightRisk([track.title, track.artist, track.mood])) continue;
      const key = track.audioUrl || track.id;
      if (seenAudio.has(key)) continue;
      seenAudio.add(key);
      combined.push(track);
    }
    return combined;
  }, [livePixabayTracks]);

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedCatalog.filter((track) => {
      if (activeTab === 'saved' && !savedIds.includes(track.id)) return false;
      if (activeTab === 'celebrations') {
        if (!track.occasion) return false;
        if (occasionFilter !== 'all' && track.occasion !== occasionFilter) return false;
      }
      if (activeTab === 'for_you' && !track.tabs.includes('for_you')) return false;
      if (activeTab === 'trending' && !track.tabs.includes('trending')) return false;
      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.mood.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q)
      );
    });
  }, [mergedCatalog, activeTab, occasionFilter, query, savedIds]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pixabay Free Music Library"
      className="fixed inset-0 z-[10010] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[86dvh] bg-[#0B1114] text-white rounded-t-3xl sm:rounded-3xl border border-emerald-400/25 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-[#06281E] via-[#0B1E1A] to-[#0B1114] border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0 shadow">
              <Music className="w-5 h-5 text-white" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-black text-white truncate">
                Add Free Music · Pixabay Free
              </h2>
              <p className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>10+ Built-in Pixabay Tracks · 100% No Copyright · No Movie Songs</span>
              </p>
              {targetVideoTitle && (
                <p className="text-[10px] text-white/75 font-semibold truncate mt-0.5">
                  Video: {targetVideoTitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Free Music Picker"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + Tabs: For You | Saved | Trending Free */}
        <div className="px-4 pt-3 pb-2.5 space-y-2.5 bg-[#0F181B] border-b border-white/10">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-emerald-300/80 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pixabay free music khojein (Lo-Fi, Flute, Piano, Acoustic, Vlog)..."
              className="w-full h-9 pl-9 pr-8 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-emerald-100/50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {loadingApi ? (
              <Loader2 className="w-4 h-4 text-emerald-300 animate-spin absolute right-2.5 pointer-events-none" />
            ) : query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 text-emerald-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('celebrations')}
              className={`h-9 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'celebrations'
                  ? 'bg-[#E11D48] text-white shadow'
                  : 'bg-white/10 text-emerald-100 hover:bg-white/15'
              }`}
            >
              <Cake className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Celebrations</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('for_you')}
              className={`h-9 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'for_you'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-white/10 text-emerald-100 hover:bg-white/15'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">For You</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`h-9 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'saved'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-white/10 text-emerald-100 hover:bg-white/15'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Saved ({savedIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('trending')}
              className={`h-9 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'trending'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-white/10 text-emerald-100 hover:bg-white/15'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Trending</span>
            </button>
          </div>

          {activeTab === 'celebrations' && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'birthday', label: 'Birthday' },
                    { id: 'anniversary', label: 'Anniversary' },
                    { id: 'new_year', label: 'New Year' },
                    { id: 'marriage', label: 'Marriage' },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setOccasionFilter(chip.id)}
                    className={`h-7 px-2.5 rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors ${
                      occasionFilter === chip.id
                        ? 'bg-amber-400 text-[#2B020B]'
                        : 'bg-white/10 text-white/85 hover:bg-white/20'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-lg bg-white/10 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    stopPreview();
                    setVoiceLang('hi');
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold cursor-pointer ${
                    voiceLang === 'hi' ? 'bg-[#E11D48] text-white' : 'text-white/80'
                  }`}
                >
                  हिंदी Voice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopPreview();
                    setVoiceLang('en');
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold cursor-pointer ${
                    voiceLang === 'en' ? 'bg-[#E11D48] text-white' : 'text-white/80'
                  }`}
                >
                  EN Voice
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sound List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {filteredTracks.length === 0 ? (
            <div className="py-10 text-center text-xs text-emerald-100/80 space-y-1">
              <p className="font-bold text-white">Koi free music track nahi mila</p>
              <p>Lo-Fi, Flute, Piano, ya Acoustic search karein — koi movie song allow nahi hai.</p>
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
                      ? 'bg-emerald-950/70 border-emerald-500'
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
                    <p className="text-[11px] text-emerald-100/75 truncate">
                      {track.artist} · {track.mood}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-emerald-300/95 font-semibold">
                      <span className="truncate">{track.sourceLabel}</span>
                      <span className="text-white/40">·</span>
                      <span className="text-white/70 shrink-0">{track.usesLabel}</span>
                    </div>
                  </div>

                  {/* Download, Bookmark & Add Free Music Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDownloadTrack(track)}
                      aria-label={`Download ${track.title}`}
                      title="Download Copyright-Free Dhun"
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-emerald-600/40 text-emerald-200 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </button>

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
                      className={`h-9 px-3 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-500 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Added</span>
                        </>
                      ) : (
                        <span>{actionLabel}</span>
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
