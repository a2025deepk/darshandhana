import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Play,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAutoLandscapePlayer } from '../hooks/useAutoLandscapePlayer';
import { EngagementComment, VideoEngagementPanel } from './VideoEngagementPanel';
import { YouTubePinchEmbed } from './YouTubePinchLayer';

export interface MovieTrailerItem {
  id: string;
  title: string;
  youtubeId: string;
  videoLink: string;
  studio: string;
  year: string;
  initialLikes: number;
  initialComments: Array<{ id: string; author: string; text: string; timeAgo: string }>;
}

export const MOVIE_TRAILERS: MovieTrailerItem[] = [
  {
    id: 'movie-pushpa-2',
    title: 'Pushpa 2 - Official Trailer',
    youtubeId: 'g3JUbgOHgdw',
    videoLink: 'https://www.youtube.com/watch?v=g3JUbgOHgdw',
    studio: 'Mythri Movie Makers',
    year: '2024',
    initialLikes: 2840000,
    initialComments: [
      { id: 'mp-1', author: 'Rahul Kumar', text: 'Pushpa wildfire entry zabardast hai!', timeAgo: '2h ago' },
      { id: 'mp-2', author: 'Anjali Verma', text: 'BGM aur dialogue ek number!', timeAgo: '5h ago' },
    ],
  },
  {
    id: 'movie-jawan',
    title: 'Jawan - Official Trailer',
    youtubeId: 'COv52Qyctws',
    videoLink: 'https://www.youtube.com/watch?v=COv52Qyctws',
    studio: 'Red Chillies Entertainment',
    year: '2023',
    initialLikes: 1920000,
    initialComments: [
      { id: 'mj-1', author: 'Amaan Khan', text: 'SRK ka mass action look awesome!', timeAgo: '4h ago' },
    ],
  },
  {
    id: 'movie-kgf-2',
    title: 'KGF Chapter 2 - Official Trailer',
    youtubeId: '_7b1647tH74',
    videoLink: 'https://www.youtube.com/watch?v=_7b1647tH74',
    studio: 'Hombale Films',
    year: '2022',
    initialLikes: 3450000,
    initialComments: [
      { id: 'mk-1', author: 'Vikram Singh', text: 'Rocky Bhai ka swag alag level hai!', timeAgo: '1d ago' },
    ],
  },
  {
    id: 'movie-animal',
    title: 'Animal - Official Trailer',
    youtubeId: '8FkLRUJj-o0',
    videoLink: 'https://www.youtube.com/watch?v=8FkLRUJj-o0',
    studio: 'T-Series',
    year: '2023',
    initialLikes: 1780000,
    initialComments: [
      { id: 'ma-1', author: 'Rohan Patel', text: 'Background music goosebumps de deta hai.', timeAgo: '6h ago' },
    ],
  },
  {
    id: 'movie-stree-2',
    title: 'Stree 2 - Official Trailer',
    youtubeId: 'KVnheXywIbY',
    videoLink: 'https://www.youtube.com/watch?v=KVnheXywIbY',
    studio: 'Maddock Films',
    year: '2024',
    initialLikes: 1460000,
    initialComments: [
      { id: 'ms-1', author: 'Neha Gupta', text: 'Comedy aur horror dono full entertainment!', timeAgo: '3h ago' },
    ],
  },
  {
    id: 'movie-salaar',
    title: 'Salaar - Official Trailer',
    youtubeId: '4GPvYMKtrtI',
    videoLink: 'https://www.youtube.com/watch?v=4GPvYMKtrtI',
    studio: 'Hombale Films',
    year: '2023',
    initialLikes: 2150000,
    initialComments: [
      { id: 'msl-1', author: 'Deepak Raj', text: 'Prabhas ka action scene next level!', timeAgo: '9h ago' },
    ],
  },
  {
    id: 'movie-kalki',
    title: 'Kalki 2898 AD - Official Trailer',
    youtubeId: 'kQDd1AhGIHk',
    videoLink: 'https://www.youtube.com/watch?v=kQDd1AhGIHk',
    studio: 'Vyjayanthi Network',
    year: '2024',
    initialLikes: 1650000,
    initialComments: [
      { id: 'mkl-1', author: 'Saurabh Tiwari', text: 'Indian cinema ka best sci-fi visuals!', timeAgo: '12h ago' },
    ],
  },
  {
    id: 'movie-pathaan',
    title: 'Pathaan - Official Trailer',
    youtubeId: 'vqu4z34wENw',
    videoLink: 'https://www.youtube.com/watch?v=vqu4z34wENw',
    studio: 'YRF',
    year: '2023',
    initialLikes: 1580000,
    initialComments: [
      { id: 'mpt-1', author: 'Imran Ali', text: 'Action aur style dono lajawab!', timeAgo: '1d ago' },
    ],
  },
  {
    id: 'movie-guntur-kaaram',
    title: 'Guntur Kaaram - Official Trailer',
    youtubeId: 'DYLG65xz55U',
    videoLink: 'https://www.youtube.com/watch?v=DYLG65xz55U',
    studio: 'Haarika & Hassine',
    year: '2024',
    initialLikes: 1290000,
    initialComments: [
      { id: 'mgk-1', author: 'Karthik Reddy', text: 'Mahesh Babu mass energy super!', timeAgo: '8h ago' },
    ],
  },
  {
    id: 'movie-devara',
    title: 'Devara - Official Trailer',
    youtubeId: 'oO5W4m1cSrU',
    videoLink: 'https://www.youtube.com/watch?v=oO5W4m1cSrU',
    studio: 'Dharma Productions',
    year: '2024',
    initialLikes: 1410000,
    initialComments: [
      { id: 'mdv-1', author: 'Arjun Yadav', text: 'Jr NTR aur Anirudh ka music fire hai!', timeAgo: '7h ago' },
    ],
  },
];

interface MoviesSectionProps {
  uiVisible: boolean;
  currentUserName?: string;
  currentUserEmail?: string;
  stopSignal?: number;
  onPlaybackStart?: () => void;
  onPinnedHeightChange?: (height: number) => void;
}

export function MoviesSection({
  uiVisible,
  currentUserName,
  currentUserEmail,
  stopSignal = 0,
  onPlaybackStart,
  onPinnedHeightChange,
}: MoviesSectionProps) {
  const [selectedMovie, setSelectedMovie] = useState<MovieTrailerItem>(MOVIE_TRAILERS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [likedMovieIds, setLikedMovieIds] = useState<Set<string>>(() => new Set());
  const [subscribedStudios, setSubscribedStudios] = useState<Set<string>>(() => new Set());
  const [movieComments, setMovieComments] = useState<Record<string, EngagementComment[]>>(() => {
    const init: Record<string, EngagementComment[]> = {};
    for (const m of MOVIE_TRAILERS) {
      init[m.id] = m.initialComments.map((c, idx) => ({
        id: c.id,
        author: c.author,
        handle: `@${c.author.toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
        text: c.text,
        timeAgo: c.timeAgo,
        likes: idx === 0 ? 12 : 4,
      }));
    }
    return init;
  });
  const [shareCopied, setShareCopied] = useState(false);
  const [playSession, setPlaySession] = useState(0);

  const railRef = useRef<HTMLDivElement | null>(null);
  const playerBoxRef = useRef<HTMLDivElement | null>(null);
  const pinnedDockRef = useRef<HTMLDivElement | null>(null);
  const [pinnedHeight, setPinnedHeight] = useState<number>(280);

  // Rotate button (works even when Phone Auto-Rotate is OFF!) + Pull-only 2-finger pinch zoom
  const {
    isLandscapeFullscreen,
    iframeOwnsFullscreen,
    isCssRotated90,
    fullscreenStageStyle,
    rotatedInnerStyle,
    pinchZoom,
    pan,
    zoomToast,
    setPinchZoom,
    setPan,
    flashZoomToast,
    resetPinchZoom,
    enterLandscapeFullscreen,
    exitLandscapeFullscreen,
    toggleLandscapeFullscreen,
  } = useAutoLandscapePlayer({
    enabled: isPlaying,
    containerRef: playerBoxRef,
    isYouTubeEmbed: true,
  });

  // Unpin & stop if user starts playing another video in the Home feed below
  useEffect(() => {
    if (stopSignal > 0) {
      setIsPlaying(false);
    }
  }, [stopSignal]);

  // Measure exact live height of the fixed pinned movie player so top spacer leaves ZERO overlap or blank gap!
  useEffect(() => {
    if (!isPlaying || isLandscapeFullscreen) {
      onPinnedHeightChange?.(0);
      return;
    }
    const node = pinnedDockRef.current;
    if (!node) return;
    const update = () => {
      const h = Math.round(node.getBoundingClientRect().height);
      if (h > 0) {
        setPinnedHeight(h);
        onPinnedHeightChange?.(h);
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(node);
      return () => {
        ro.disconnect();
        onPinnedHeightChange?.(0);
      };
    }
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      onPinnedHeightChange?.(0);
    };
  }, [isPlaying, isLandscapeFullscreen, onPinnedHeightChange]);

  const startPlayback = () => {
    setIsPlaying(true);
    onPlaybackStart?.();
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRotateButton = () => {
    if (!isPlaying) {
      startPlayback();
    }
    void toggleLandscapeFullscreen();
  };

  // Clicking any movie card (e.g. Jawan) immediately plays its Link in the pinned top player!
  const handleSelectMovie = (movie: MovieTrailerItem) => {
    resetPinchZoom();
    setSelectedMovie(movie);
    startPlayback();
    setPlaySession((n) => n + 1);
  };

  const toggleLike = () => {
    setLikedMovieIds((prev) => {
      const next = new Set(prev);
      if (next.has(selectedMovie.id)) next.delete(selectedMovie.id);
      else next.add(selectedMovie.id);
      return next;
    });
  };

  const toggleSubscribeStudio = () => {
    setSubscribedStudios((prev) => {
      const next = new Set(prev);
      if (next.has(selectedMovie.studio)) next.delete(selectedMovie.studio);
      else next.add(selectedMovie.studio);
      return next;
    });
  };

  const handleAddMovieComment = (
    trimmed: string,
    authorName?: string,
    authorEmail?: string
  ) => {
    if (!trimmed) return;
    const finalName = authorName?.trim() || currentUserName || 'DarshanDhana User';
    const finalEmail = authorEmail?.trim() || currentUserEmail || '';
    setMovieComments((prev) => ({
      ...prev,
      [selectedMovie.id]: [
        {
          id: `mc-${Date.now()}`,
          author: finalName,
          email: finalEmail || undefined,
          handle: finalEmail || `@${finalName.toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
          text: trimmed,
          timeAgo: 'Just now',
          likes: 0,
        },
        ...(prev[selectedMovie.id] ?? []),
      ],
    }));
  };

  const handleShare = () => {
    const url = `https://www.youtube.com/watch?v=${selectedMovie.youtubeId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2000);
  };

  const scrollRail = (direction: 'left' | 'right') => {
    if (!railRef.current) return;
    railRef.current.scrollBy({
      left: direction === 'left' ? -300 : 300,
      behavior: 'smooth',
    });
  };

  const isLiked = likedMovieIds.has(selectedMovie.id);
  const isStudioSubscribed = subscribedStudios.has(selectedMovie.studio);
  const activeComments = movieComments[selectedMovie.id] ?? [];
  const studioHandle = `@${selectedMovie.studio.toLowerCase().replace(/[^a-z0-9]+/g, '')}`;
  const studioInitials = selectedMovie.studio
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <section
      aria-label="Movies Official Trailers"
      className="w-full m-0 p-0 bg-[#FFF5F7]"
    >
      {/* Section Header (collapses cleanly while video is pinned playing so zero gap appears) */}
      {uiVisible && !isPlaying && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FFF5F7]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#E11D48] text-white flex items-center justify-center shadow-sm shrink-0">
              <Clapperboard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[#4C0519] leading-tight">
                MOVIES
              </h2>
              <p className="text-[11px] font-semibold text-[#881337]">
                10 Official Trailers · Phone ghumate hi Full Screen Landscape
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollRail('left')}
              aria-label="Scroll movies left"
              className="w-8 h-8 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRail('right')}
              aria-label="Scroll movies right"
              className="w-8 h-8 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Full Edge-to-Edge Wall-to-Wall Video Player — FIXED Pinned at Top While Scrolling (Never Hides, Zero White Gap!) */}
      <div className="w-full m-0 p-0 bg-[#FFF5F7]">
        {isPlaying && !isLandscapeFullscreen && !onPinnedHeightChange && (
          <div
            aria-hidden="true"
            style={{ height: `${pinnedHeight}px` }}
            className="w-full m-0 p-0 bg-black"
          />
        )}
        <div
          ref={pinnedDockRef}
          data-pinned-dock={isPlaying && !isLandscapeFullscreen ? 'true' : undefined}
          className={
            isPlaying && !isLandscapeFullscreen
              ? `fixed left-0 right-0 z-30 w-full m-0 p-0 bg-black shadow-xl transition-[top,left] duration-200 ${
                  uiVisible ? 'top-[68px] lg:left-60' : 'top-0 lg:left-0'
                }`
              : 'relative w-full m-0 p-0 bg-black'
          }
        >
          <div
            id="myVideo"
            ref={playerBoxRef}
            data-interactive="true"
            data-landscape-stage={
              isLandscapeFullscreen && !iframeOwnsFullscreen
                ? isCssRotated90
                  ? 'rotated'
                  : 'landscape'
                : undefined
            }
            style={fullscreenStageStyle}
            className={
              isLandscapeFullscreen && !iframeOwnsFullscreen
                ? 'bg-black flex items-center justify-center overflow-hidden'
                : 'relative min-h-[280px] sm:min-h-[420px] aspect-[4/3] sm:aspect-video w-full m-0 p-0 bg-black flex items-center justify-center overflow-hidden'
            }
          >
            <div
              data-rotated-inner={isCssRotated90 ? 'true' : undefined}
              style={rotatedInnerStyle}
              className={
                isCssRotated90
                  ? 'relative bg-black flex items-center justify-center overflow-hidden'
                  : 'relative w-full h-full bg-black flex items-center justify-center overflow-hidden'
              }
            >
                {isPlaying ? (
                  <YouTubePinchEmbed
                    videoLink={selectedMovie.videoLink}
                    youtubeId={selectedMovie.youtubeId}
                    title={selectedMovie.title}
                    autoplay
                    isFullscreen={isLandscapeFullscreen && !iframeOwnsFullscreen}
                    onToggleRotate={handleRotateButton}
                    onEnterFullscreen={() => {
                      void enterLandscapeFullscreen();
                    }}
                    onExitFullscreen={() => {
                      void exitLandscapeFullscreen();
                    }}
                    pinchZoom={pinchZoom}
                    pan={pan}
                    zoomToast={zoomToast}
                    onPinchZoomChange={setPinchZoom}
                    onPanChange={setPan}
                    onFlashZoomToast={flashZoomToast}
                    playKey={playSession}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={startPlayback}
                    aria-label={`Play ${selectedMovie.title}`}
                    className="relative w-full h-full group cursor-pointer block text-left bg-black"
                  >
                    <img
                      src={`https://i.ytimg.com/vi/${selectedMovie.youtubeId}/hqdefault.jpg`}
                      alt={selectedMovie.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center bg-black"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/15" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="w-16 h-16 rounded-full bg-[#E11D48]/95 group-hover:bg-[#BE123C] text-white shadow-2xl flex items-center justify-center transition-transform group-hover:scale-110">
                        <Play className="w-7 h-7 fill-white ml-1" />
                      </span>
                    </div>
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-[11px] font-bold text-white">
                      YouTube Embed · {selectedMovie.studio}
                    </div>
                  </button>
                )}

                {/* Video ke upar Full Screen Button (#ff5722) */}
                {!isLandscapeFullscreen && (
                  <button
                    type="button"
                    data-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRotateButton();
                    }}
                    className="absolute bottom-[15px] right-[15px] bg-[#ff5722] hover:bg-[#e64a19] text-white border-0 px-[18px] py-[10px] rounded-[20px] text-xs sm:text-sm font-bold shadow-lg z-20 cursor-pointer active:scale-95 transition-transform"
                  >
                    Full Screen
                  </button>
                )}

                {/* Compact Close/Unpin Button while playing pinned at top */}
                {isPlaying && !isLandscapeFullscreen && uiVisible && (
                  <button
                    type="button"
                    data-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsPlaying(false);
                    }}
                    aria-label="Stop and unpin playing movie"
                    className="absolute top-2.5 right-2.5 z-20 px-2.5 py-1.5 rounded-xl bg-black/75 hover:bg-[#E11D48] text-white text-xs font-extrabold flex items-center gap-1 shadow-md cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </button>
                )}
              </div>
            </div>
          </div>

        {/* YouTube-Style Title, Meta (more), Subscribe/Bell, Like/Dislike/Share & Comments Card */}
        <VideoEngagementPanel
          title={selectedMovie.title}
          handle={studioHandle}
          channelName={selectedMovie.studio}
          avatarBg="#E11D48"
          avatarInitials={studioInitials || 'MV'}
          views={selectedMovie.initialLikes * 12}
          likes={selectedMovie.initialLikes}
          publishedAt={selectedMovie.year}
          caption={`${selectedMovie.title} — Official Trailer by ${selectedMovie.studio} (${selectedMovie.year}).${
            shareCopied ? ' Link copied!' : ''
          }`}
          hashtags={['#OfficialTrailer', '#DarshanDhana', `#${selectedMovie.year}`]}
          category="Movies"
          isLiked={isLiked}
          isSubscribed={isStudioSubscribed}
          comments={activeComments}
          currentUserName={currentUserName}
          currentUserEmail={currentUserEmail}
          uiVisible={uiVisible}
          showRotateButton
          isLandscapeFullscreen={isLandscapeFullscreen}
          onToggleLike={toggleLike}
          onToggleSubscribe={toggleSubscribeStudio}
          onShare={handleShare}
          onAddComment={handleAddMovieComment}
          onRotate={handleRotateButton}
          onClosePlayer={isPlaying ? () => setIsPlaying(false) : undefined}
        />
      </div>

      {/* All 10 Embedded Official Trailers Edge-to-Edge Zero-Gap Strip */}
      <div
        ref={railRef}
        className="flex gap-0 overflow-x-auto px-0 pb-0 snap-x snap-mandatory no-scrollbar"
      >
        {MOVIE_TRAILERS.map((movie, idx) => {
          const isActive = selectedMovie.id === movie.id;
          return (
            <button
              key={movie.id}
              type="button"
              onClick={() => handleSelectMovie(movie)}
              className={`group snap-start shrink-0 w-[200px] sm:w-[230px] rounded-none overflow-hidden text-left border-r border-black/15 transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#FFE4E8]'
                  : 'bg-white'
              }`}
            >
              <div className="relative aspect-video w-full bg-[#1F070E] overflow-hidden">
                <img
                  src={`https://i.ytimg.com/vi/${movie.youtubeId}/hqdefault.jpg`}
                  alt={movie.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white font-mono-num text-[10px] font-extrabold">
                  #{idx + 1}
                </span>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 ${
                      isActive && isPlaying
                        ? 'bg-[#4C0519] text-white'
                        : 'bg-[#E11D48]/95 text-white'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  </span>
                </div>
                {isActive && isPlaying && (
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#E11D48] text-white text-[10px] font-extrabold">
                    Playing
                  </span>
                )}
              </div>

              <div className="p-2.5">
                <div className="font-display text-xs sm:text-[13px] font-extrabold text-[#4C0519] line-clamp-2 leading-snug">
                  {movie.title}
                </div>
                <div className="text-[11px] font-semibold text-[#881337] mt-1 truncate">
                  {movie.studio} · {movie.year}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
