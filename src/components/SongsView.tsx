import {
  Disc3,
  Heart,
  ImagePlus,
  Loader2,
  LogIn,
  Music,
  Pause,
  Play,
  RefreshCw,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatTimecode } from '../data/initialData';
import { auth } from '../firebase';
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
const UPLOADED_SONGS_BACKUP_KEY = 'darshandhana_uploaded_songs_backup_v1';

function readUploadedSongsBackup(): SongItem[] {
  try {
    const raw = window.localStorage.getItem(UPLOADED_SONGS_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is SongItem => Boolean(s && s.id && s.audioUrl))
      : [];
  } catch {
    return [];
  }
}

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
        /^(https?:\/\/|\/uploads\/)/i.test(s.audioUrl) &&
        !hasCopyrightRisk([s.title, s.artist])
    );
  } catch {
    return [];
  }
}

async function compressCoverImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Image read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image decode failed'));
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function buildSongAuthHeaders(
  authUser: SongsAuthUser | null | undefined,
  extra?: Record<string, string>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (authUser?.uid) {
    headers['x-app-account-uid'] = authUser.uid;
  }
  try {
    const fbUser = auth.currentUser;
    if (fbUser && !fbUser.isAnonymous) {
      const token = await fbUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Fallback to cookie / x-app-account-uid handled by verifySamvadRequestUser
  }
  return headers;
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
  onRequestSignIn,
  onToast,
}: SongsViewProps) {
  const [mood, setMood] = useState<SongMood>('trending');
  const [viewMode, setViewMode] = useState<'discover' | 'uploads' | 'saved'>('discover');
  const [searchInput, setSearchInput] = useState(externalSearchQuery);
  const [activeQuery, setActiveQuery] = useState(externalSearchQuery);

  const [songs, setSongs] = useState<SongItem[]>([]);
  const [uploadedSongs, setUploadedSongs] = useState<SongItem[]>(() => readUploadedSongsBackup());
  const [savedSongs, setSavedSongs] = useState<SongItem[]>(() => readSavedSongs());
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playingSong, setPlayingSong] = useState<SongItem | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);

  // Upload Song modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('');
  const [uploadMood, setUploadMood] = useState<SongMood>('trending');
  const [uploadLang, setUploadLang] = useState('Hindi');
  const [uploadAudioFile, setUploadAudioFile] = useState<File | null>(null);
  const [uploadDurationLabel, setUploadDurationLabel] = useState('Audio');
  const [uploadCoverDataUrl, setUploadCoverDataUrl] = useState('');
  const [uploadOriginalConfirmed, setUploadOriginalConfirmed] = useState(true);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Owner-only two-step delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  useEffect(() => {
    try {
      window.localStorage.setItem(
        UPLOADED_SONGS_BACKUP_KEY,
        JSON.stringify(uploadedSongs.slice(0, 100))
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [uploadedSongs]);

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

  const loadUploadedSongs = useCallback(async () => {
    try {
      const res = await fetch('/api/songs/uploaded', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; songs?: SongItem[] };
      if (!mountedRef.current || !Array.isArray(data?.songs)) return;
      const remoteValid = data.songs.filter((s) => Boolean(s && s.id && s.audioUrl));
      setUploadedSongs((prev) => {
        const byId = new Map<string, SongItem>();
        for (const s of remoteValid) byId.set(s.id, s);
        // Preserve any locally backed-up songs if server restarted empty after update
        for (const s of prev) {
          if (s && s.id && s.audioUrl && !byId.has(s.id) && remoteValid.length === 0) {
            byId.set(s.id, s);
          }
        }
        return Array.from(byId.values());
      });
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    void loadUploadedSongs();
    const onSongsUpdated = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          action?: 'upsert' | 'delete';
          song?: SongItem;
          deletedSongId?: string;
        }>
      ).detail;
      if (!detail) return;
      if (detail.action === 'delete' && detail.deletedSongId) {
        setUploadedSongs((prev) => prev.filter((s) => s.id !== detail.deletedSongId));
        setSavedSongs((prev) => prev.filter((s) => s.id !== detail.deletedSongId));
        setPlayingSong((prev) => (prev?.id === detail.deletedSongId ? null : prev));
      } else if (detail.action === 'upsert' && detail.song && detail.song.audioUrl) {
        setUploadedSongs((prev) => [
          detail.song!,
          ...prev.filter((s) => s.id !== detail.song!.id),
        ]);
      }
    };
    window.addEventListener('darshandhana_songs_updated', onSongsUpdated);
    return () => window.removeEventListener('darshandhana_songs_updated', onSongsUpdated);
  }, [loadUploadedSongs]);

  useEffect(() => {
    void loadSongs();
  }, [loadSongs]);

  const canDeleteSong = useCallback(
    (song: SongItem): boolean =>
      Boolean(song.isUserUpload && authUser?.uid && song.ownerUid && song.ownerUid === authUser.uid),
    [authUser?.uid]
  );

  const visibleList = useMemo(() => {
    if (viewMode === 'saved') return savedSongs;
    const q = activeQuery.trim().toLowerCase();
    const matchingUploads = uploadedSongs.filter((u) => {
      if (q) {
        return (
          u.title.toLowerCase().includes(q) ||
          u.artist.toLowerCase().includes(q) ||
          (u.language || '').toLowerCase().includes(q) ||
          (u.ownerName || '').toLowerCase().includes(q)
        );
      }
      if (viewMode === 'uploads') return true;
      return mood === 'trending' || u.mood === mood;
    });
    if (viewMode === 'uploads') return matchingUploads;
    const seen = new Set(matchingUploads.map((s) => s.id));
    return [...matchingUploads, ...songs.filter((s) => !seen.has(s.id))];
  }, [viewMode, savedSongs, uploadedSongs, songs, activeQuery, mood]);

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

  const resetUploadForm = () => {
    setUploadTitle('');
    setUploadArtist(authUser?.displayName || '');
    setUploadMood('trending');
    setUploadLang('Hindi');
    setUploadAudioFile(null);
    setUploadDurationLabel('Audio');
    setUploadCoverDataUrl('');
    setUploadOriginalConfirmed(true);
    setUploadError(null);
  };

  const handleOpenUploadModal = () => {
    resetUploadForm();
    setUploadOpen(true);
  };

  const handlePickAudioFile = (file: File | null) => {
    setUploadError(null);
    if (!file) {
      setUploadAudioFile(null);
      setUploadDurationLabel('Audio');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setUploadError('Audio file 50MB se chhoti honi chahiye.');
      return;
    }
    setUploadAudioFile(file);
    if (!uploadTitle.trim()) {
      const cleaned = file.name
        .replace(/\.[a-z0-9]{2,5}$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim()
        .slice(0, 90);
      if (cleaned) setUploadTitle(cleaned);
    }
    try {
      const objUrl = URL.createObjectURL(file);
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.onloadedmetadata = () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          setUploadDurationLabel(formatTimecode(Math.round(probe.duration)));
        }
        URL.revokeObjectURL(objUrl);
      };
      probe.onerror = () => URL.revokeObjectURL(objUrl);
      probe.src = objUrl;
    } catch {
      // keep default 'Audio' label
    }
  };

  const handlePickCoverFile = async (file: File | null) => {
    if (!file) {
      setUploadCoverDataUrl('');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setUploadError('Cover image 12MB se chhoti chunein.');
      return;
    }
    try {
      const compressed = await compressCoverImageToDataUrl(file);
      setUploadCoverDataUrl(compressed);
    } catch {
      setUploadError('Cover photo read nahi ho payi.');
    }
  };

  const handleSubmitUploadSong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser?.uid) {
      setUploadError('Song upload karne ke liye pehle apni ID se Sign In karein.');
      return;
    }
    const cleanTitle = uploadTitle.trim();
    const cleanArtist = (uploadArtist || authUser.displayName || 'Creator').trim();
    if (!cleanTitle) {
      setUploadError('Song title likhna zaroori hai.');
      return;
    }
    if (!uploadAudioFile) {
      setUploadError('Kripya ek audio song file (.mp3, .wav, .m4a, .ogg) chunein.');
      return;
    }
    if (!uploadOriginalConfirmed) {
      setUploadError('Confirm karein ki ye aapka Original ya Copyright-Free song hai.');
      return;
    }
    if (hasCopyrightRisk([cleanTitle, cleanArtist])) {
      setUploadError('Copyright/Movie song upload allowed nahi hai. Sirf Original ya Free song upload karein.');
      return;
    }

    setUploadBusy(true);
    setUploadError(null);
    try {
      const tempId = `song-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const metaHeaders = await buildSongAuthHeaders(authUser, {
        'Content-Type': 'application/json',
      });
      const metaRes = await fetch('/api/songs/uploaded', {
        method: 'POST',
        credentials: 'include',
        headers: metaHeaders,
        body: JSON.stringify({
          id: tempId,
          title: cleanTitle,
          artist: cleanArtist,
          mood: uploadMood,
          language: uploadLang,
          durationLabel: uploadDurationLabel,
          coverDataUrl: uploadCoverDataUrl || undefined,
        }),
      });
      const metaJson = (await metaRes.json().catch(() => ({}))) as {
        ok?: boolean;
        song?: SongItem;
        error?: string;
      };
      if (!metaRes.ok || !metaJson.ok || !metaJson.song) {
        throw new Error(metaJson.error || 'Song details save nahi ho payi.');
      }

      const mediaHeaders = await buildSongAuthHeaders(authUser, {
        'Content-Type': uploadAudioFile.type || 'audio/mpeg',
        'x-file-name': encodeURIComponent(uploadAudioFile.name || 'song.mp3'),
      });
      const mediaRes = await fetch(`/api/songs/uploaded/${encodeURIComponent(metaJson.song.id)}/media`, {
        method: 'POST',
        credentials: 'include',
        headers: mediaHeaders,
        body: uploadAudioFile,
      });
      const mediaJson = (await mediaRes.json().catch(() => ({}))) as {
        ok?: boolean;
        song?: SongItem;
        error?: string;
      };
      if (!mediaRes.ok || !mediaJson.ok || !mediaJson.song) {
        throw new Error(mediaJson.error || 'Audio file upload nahi ho payi.');
      }

      const finalSong = mediaJson.song;
      setUploadedSongs((prev) => [finalSong, ...prev.filter((s) => s.id !== finalSong.id)]);
      setViewMode('uploads');
      setUploadOpen(false);
      resetUploadForm();
      onToast('Song upload ho gaya — ab sabhi sun sakte hain!');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Song upload fail ho gaya.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleDeleteUploadedSong = async (song: SongItem) => {
    if (!canDeleteSong(song)) {
      onToast('Sirf jis ID se ye song upload hua hai wahi ise delete kar sakta hai.');
      return;
    }
    setDeletingId(song.id);
    try {
      const headers = await buildSongAuthHeaders(authUser);
      const res = await fetch(`/api/songs/uploaded/${encodeURIComponent(song.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Delete nahi ho paya.');
      }
      setUploadedSongs((prev) => prev.filter((s) => s.id !== song.id));
      setSavedSongs((prev) => prev.filter((s) => s.id !== song.id));
      setPlayingSong((prev) => (prev?.id === song.id ? null : prev));
      setConfirmDeleteId(null);
      onToast('Aapka song permanently delete ho gaya.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Song delete nahi ho paya.');
    } finally {
      setDeletingId(null);
    }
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
              onClick={handleOpenUploadModal}
              className="h-8 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052e16] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors shadow"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Song</span>
            </button>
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
                void loadUploadedSongs();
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

      {/* Mood & Genre Selector Chips + Uploaded Songs Chip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => {
            setViewMode('uploads');
            setSearchInput('');
            setActiveQuery('');
          }}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
            viewMode === 'uploads'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Uploaded ({uploadedSongs.length})</span>
        </button>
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
                {canDeleteSong(playingSong) && (
                  confirmDeleteId === playingSong.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={deletingId === playingSong.id}
                        onClick={() => void handleDeleteUploadedSong(playingSong)}
                        className="h-8 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        {deletingId === playingSong.id ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 px-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(playingSong.id)}
                      className="h-8 px-3 rounded-xl bg-rose-950/90 hover:bg-rose-700 border border-rose-400/40 text-rose-200 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )
                )}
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
            : viewMode === 'uploads'
              ? `Uploaded Songs (${visibleList.length})`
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

      {/* Uploaded Songs Empty State */}
      {viewMode === 'uploads' && visibleList.length === 0 ? (
        <div className="rounded-3xl bg-white/95 border border-emerald-300 p-8 text-center space-y-3 shadow-sm">
          <Upload className="w-10 h-10 text-emerald-600 mx-auto" />
          <p className="font-display text-base font-extrabold text-[#4C0519]">
            Abhi koi song upload nahi hua hai
          </p>
          <p className="text-xs sm:text-sm text-[#7A1B35]">
            Apni ID se Sign In karein aur apna Original ya Copyright-Free gaana upload karein — sirf aapki ID hi use delete kar sakti hai.
          </p>
          <button
            type="button"
            onClick={handleOpenUploadModal}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Song</span>
          </button>
        </div>
      ) : viewMode === 'saved' && savedSongs.length === 0 ? (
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
                    <span
                      className={`absolute top-2.5 left-2.5 max-w-[65%] truncate px-2 py-0.5 rounded-md text-white text-[10px] font-extrabold backdrop-blur-sm ${
                        song.isUserUpload ? 'bg-emerald-700/90' : 'bg-black/75'
                      }`}
                    >
                      {song.isUserUpload ? `Uploaded · ${song.ownerName || song.artist}` : song.artist}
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
                    {canDeleteSong(song) && (
                      confirmDeleteId === song.id ? (
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={deletingId === song.id}
                            onClick={() => void handleDeleteUploadedSong(song)}
                            className="h-7 px-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-extrabold cursor-pointer disabled:opacity-60"
                          >
                            {deletingId === song.id ? '...' : 'Delete?'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-7 px-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-bold cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(song.id);
                          }}
                          aria-label="Delete your uploaded song"
                          title="Delete Song (Sirf aapki ID se)"
                          className="h-7 w-7 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white flex items-center justify-center border border-rose-300 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Song Modal (Authenticated ID Required) */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-[95] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (!uploadBusy) setUploadOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white text-[#4C0519] shadow-2xl border border-[#FDA4AF]/70"
          >
            <div className="sticky top-0 z-10 px-4 py-3 bg-gradient-to-r from-[#2B0410] to-[#6B0F2B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-300" />
                <h2 className="font-display text-sm sm:text-base font-black">
                  Upload Song · Audio Section
                </h2>
              </div>
              <button
                type="button"
                disabled={uploadBusy}
                onClick={() => setUploadOpen(false)}
                aria-label="Close upload modal"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!authUser?.uid ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#FFE4E8] text-[#E11D48] flex items-center justify-center mx-auto">
                  <LogIn className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-base font-black text-[#4C0519]">
                    Apni ID se Login zaroori hai
                  </h3>
                  <p className="text-xs text-[#7A1B35] leading-relaxed">
                    Song upload aur delete karne ke liye apni ID se Sign In karein. Jis ID se song upload hoga, sirf wahi ID use delete kar sakti hai.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUploadOpen(false);
                    onRequestSignIn?.();
                  }}
                  className="w-full h-11 rounded-2xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In / Login Karein</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitUploadSong} className="p-4 space-y-3.5">
                <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900">
                  ID Verified: {authUser.displayName || authUser.email || 'Member'} — Sirf aapki ID is song ko delete kar sakti hai.
                </div>

                {/* Audio File Picker */}
                <label className="block cursor-pointer">
                  <span className="text-xs font-extrabold text-[#4C0519] block mb-1">
                    Audio File (.mp3, .wav, .m4a, .ogg) *
                  </span>
                  <div className="rounded-2xl border-2 border-dashed border-[#FDA4AF] bg-[#FFF5F7] hover:bg-[#FFE4E8]/70 px-3 py-3 flex items-center gap-3 transition-colors">
                    <span className="w-10 h-10 rounded-xl bg-[#E11D48] text-white flex items-center justify-center shrink-0">
                      <Music className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-[#4C0519] truncate">
                        {uploadAudioFile ? uploadAudioFile.name : 'Phone ya Gallery se Audio Song chunein'}
                      </p>
                      <p className="text-[11px] text-[#9F1239]">
                        {uploadAudioFile
                          ? `${(uploadAudioFile.size / (1024 * 1024)).toFixed(2)} MB · ${uploadDurationLabel}`
                          : 'Max 50 MB · Direct playback'}
                      </p>
                    </div>
                  </div>
                  <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
                    className="hidden"
                    onChange={(e) => handlePickAudioFile(e.target.files?.[0] ?? null)}
                  />
                </label>

                {/* Cover Image Picker (Optional) */}
                <label className="block cursor-pointer">
                  <span className="text-xs font-extrabold text-[#4C0519] block mb-1">
                    Cover Photo (Optional)
                  </span>
                  <div className="rounded-2xl border border-[#FDA4AF] bg-[#FFF8F9] p-2.5 flex items-center gap-3">
                    {uploadCoverDataUrl ? (
                      <img
                        src={uploadCoverDataUrl}
                        alt="Cover preview"
                        className="w-16 h-11 rounded-xl object-cover shrink-0 border border-[#FDA4AF]"
                      />
                    ) : (
                      <span className="w-16 h-11 rounded-xl bg-[#FFE4E8] text-[#9F1239] flex items-center justify-center shrink-0">
                        <ImagePlus className="w-5 h-5" />
                      </span>
                    )}
                    <span className="text-xs font-bold text-[#7A1B35] truncate">
                      {uploadCoverDataUrl ? 'Cover photo selected (tap to change)' : 'Song ke liye poster/photo lagayein'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handlePickCoverFile(e.target.files?.[0] ?? null)}
                  />
                </label>

                <div className="space-y-2.5">
                  <div>
                    <label className="text-xs font-extrabold text-[#4C0519] block mb-1">
                      Song Title *
                    </label>
                    <input
                      type="text"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      maxLength={120}
                      placeholder="e.g. Meri Subah Ki Dhun"
                      className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-extrabold text-[#4C0519] block mb-1">
                      Artist / Singer Name
                    </label>
                    <input
                      type="text"
                      value={uploadArtist}
                      onChange={(e) => setUploadArtist(e.target.value)}
                      maxLength={80}
                      placeholder={authUser.displayName || 'Aapka naam'}
                      className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-extrabold text-[#4C0519] block mb-1">
                        Category / Mood
                      </label>
                      <select
                        value={uploadMood}
                        onChange={(e) => setUploadMood(e.target.value as SongMood)}
                        className="w-full h-10 px-2.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-bold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      >
                        {SONG_MOODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-extrabold text-[#4C0519] block mb-1">
                        Language
                      </label>
                      <select
                        value={uploadLang}
                        onChange={(e) => setUploadLang(e.target.value)}
                        className="w-full h-10 px-2.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-bold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      >
                        <option value="Hindi">Hindi</option>
                        <option value="Bhojpuri / Magahi">Bhojpuri / Magahi</option>
                        <option value="English">English</option>
                        <option value="Punjabi">Punjabi</option>
                        <option value="Instrumental">Instrumental</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={uploadOriginalConfirmed}
                    onChange={(e) => setUploadOriginalConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#E11D48]"
                  />
                  <span className="text-[11px] font-semibold text-[#7A1B35] leading-snug">
                    Main confirm karta/karti hoon ki ye mera Original ya 100% Copyright-Free song hai (koi film/copyrighted gaana nahi hai).
                  </span>
                </label>

                {uploadError && (
                  <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-rose-800">
                    {uploadError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploadBusy}
                  className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  {uploadBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading Song...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Publish Song</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
