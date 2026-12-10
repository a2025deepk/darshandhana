import {
  AlertTriangle,
  Camera,
  Clapperboard,
  Film,
  Link2,
  Mic,
  MicOff,
  RefreshCw,
  Square,
  Upload,
  Video,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  ASSET_IMAGES,
  checkContentSafety,
  extractYouTubeId,
  formatTimecode,
  VIDEO_CATEGORIES,
} from '../data/initialData';
import { CreatorChannel, VideoFormat, VideoItem } from '../types';

interface CreateViewProps {
  userChannels: CreatorChannel[];
  activeChannelId: string;
  onSelectChannel: (id: string) => void;
  onGoCreateChannel: () => void;
  onPublish: (video: VideoItem) => void;
  onPolicyViolation: (channelHandle: string, reason: string) => void;
}

const COVER_OPTIONS = [
  { label: 'Village Sunset', url: ASSET_IMAGES.villageDance, tone: 'sunset' as const },
  { label: 'Monsoon Farm', url: ASSET_IMAGES.monsoonFarming, tone: 'monsoon' as const },
  { label: 'Clay Chulha', url: ASSET_IMAGES.villageKitchen, tone: 'hearth' as const },
  { label: 'River Bansuri', url: ASSET_IMAGES.templeFlute, tone: 'river' as const },
  { label: 'Courtyard Cricket', url: ASSET_IMAGES.cricketGully, tone: 'courtyard' as const },
];

type SourceMode = 'camera' | 'upload' | 'youtube';

export function CreateView({
  userChannels,
  activeChannelId,
  onSelectChannel,
  onGoCreateChannel,
  onPublish,
  onPolicyViolation,
}: CreateViewProps) {
  const [sourceMode, setSourceMode] = useState<SourceMode>('camera');
  const [format, setFormat] = useState<VideoFormat>('full');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<string>('');
  const [creatorAge, setCreatorAge] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [stateName, setStateName] = useState<string>('');
  const [country, setCountry] = useState<string>('India');
  const [coverIdx, setCoverIdx] = useState(0);
  const [videoFileUrl, setVideoFileUrl] = useState<string | undefined>(undefined);
  const [fileName, setFileName] = useState<string | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [policyWarning, setPolicyWarning] = useState<string | null>(null);

  // Camera & Mic state
  const [cameraActive, setCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const activeChannel =
    userChannels.find((c) => c.id === activeChannelId) ?? userChannels[0];

  const stopCameraStream = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setIsRecording(false);
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const recordSecondsRef = useRef(0);

  useEffect(() => {
    recordSecondsRef.current = recordSeconds;
  }, [recordSeconds]);

  useEffect(() => {
    if (cameraActive && liveVideoRef.current && streamRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  const startCamera = async (nextFacing: 'user' | 'environment' = facingMode) => {
    setCameraStatus(null);
    setError(null);
    stopCameraStream();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus(
        'Direct live camera is unavailable in this view. Use "Phone Native Camera" button below to record directly with your device camera.'
      );
      return;
    }

    const attempts: MediaStreamConstraints[] = [
      { video: { facingMode: { ideal: nextFacing } }, audio: micEnabled },
      { video: true, audio: micEnabled },
      { video: true, audio: false },
    ];

    let stream: MediaStream | null = null;
    for (const constraints of attempts) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch {
        // Try next relaxed constraint
      }
    }

    if (!stream) {
      setCameraStatus(
        'Camera permission denied or blocked in preview. Allow Camera & Mic in browser settings, or tap "Phone Native Camera" below.'
      );
      return;
    }

    streamRef.current = stream;
    setCameraActive(true);
  };

  const toggleMic = () => {
    const nextMic = !micEnabled;
    setMicEnabled(nextMic);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = nextMic;
      });
    }
  };

  const flipCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (cameraActive) {
      startCamera(nextFacing);
    }
  };

  const startRecording = () => {
    if (!streamRef.current) return;
    chunksRef.current = [];
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : MediaRecorder.isTypeSupported('video/mp4')
          ? 'video/mp4'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: mimeType || 'video/webm',
        });
        const url = URL.createObjectURL(blob);
        setVideoFileUrl(url);
        setFileName(`Camera_Recording_${formatTimecode(recordSecondsRef.current)}.webm`);
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setCameraActive(false);
        setCameraStatus('Recording ready! Add a title below and tap Publish.');
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setCameraStatus(
        'Live recording is not supported on this browser. Tap "Phone Native Camera" below to record directly.'
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setError('Please select a valid video file (MP4, WebM, MOV).');
      return;
    }
    setError(null);
    const url = URL.createObjectURL(file);
    setVideoFileUrl(url);
    setFileName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
  };

  const parsedYouTubeId = extractYouTubeId(youtubeUrl);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPolicyWarning(null);

    if (activeChannel?.suspended) {
      setPolicyWarning(
        'Your channel posting is currently suspended by the Owner Panel due to policy violations.'
      );
      return;
    }

    if (!title.trim()) {
      setError('Video Title bharna zaruri hai.');
      return;
    }

    if (!category.trim()) {
      setError('Video Category select karna zaruri hai.');
      return;
    }

    if (!caption.trim()) {
      setError('Video Description likhna zaruri hai.');
      return;
    }

    const parsedAge = Number(creatorAge);
    if (!creatorAge.trim() || Number.isNaN(parsedAge) || parsedAge < 13 || parsedAge > 100) {
      setError('Valid Age (13 - 100) bharna zaruri hai.');
      return;
    }

    if (!city.trim() || !stateName.trim() || !country.trim()) {
      setError('City, State aur Country ka naam bharna zaruri hai.');
      return;
    }

    if (sourceMode === 'youtube' && !parsedYouTubeId) {
      setError('Please paste a valid YouTube video or YouTube Shorts link (e.g. https://youtu.be/...).');
      return;
    }

    // Automated Adult & Misleading (Bharamak) Safety Check!
    const safety = checkContentSafety(`${title} ${caption}`);
    if (!safety.safe) {
      const reason = safety.reason || 'Policy Warning: Adult or misleading post cancelled.';
      setPolicyWarning(reason);
      if (activeChannel) {
        onPolicyViolation(activeChannel.handle, reason);
      }
      return;
    }

    stopCameraStream();

    const cover = COVER_OPTIONS[coverIdx];
    const isShort = format === 'short';
    const durSec =
      isRecording || recordSeconds > 0 ? Math.max(5, recordSeconds) : isShort ? 38 : 360;

    const newVideo: VideoItem = {
      id: `upload-${Date.now()}`,
      format,
      title: title.trim(),
      handle: activeChannel?.handle ?? '@darshandhana_you',
      channelName: activeChannel?.name ?? 'DarshanDhana Studio',
      subscribers: activeChannel?.subscribers ?? 120,
      caption: caption.trim(),
      hashtags: ['#DarshanDhana', isShort ? '#shorts' : '#fullvideo'],
      category,
      durationSec: durSec,
      durationLabel: formatTimecode(durSec),
      views: 1,
      likes: 1,
      comments: [],
      thumbnail: parsedYouTubeId
        ? `https://img.youtube.com/vi/${parsedYouTubeId}/hqdefault.jpg`
        : cover.url,
      avatarBg: activeChannel?.avatarBg ?? '#E11D48',
      avatarInitials: activeChannel?.avatarInitials ?? 'DD',
      videoUrl: sourceMode !== 'youtube' ? videoFileUrl : undefined,
      youtubeId: sourceMode === 'youtube' ? parsedYouTubeId ?? undefined : undefined,
      publishedAt: 'Just now',
      sceneTone: cover.tone,
      coinReward: isShort ? 10 : 20,
      moderationStatus: 'approved',
      creatorAge: parsedAge,
      city: city.trim(),
      state: stateName.trim(),
      country: country.trim(),
    };

    onPublish(newVideo);
  };

  return (
    <div className="mx-auto max-w-2xl rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] shadow-[0_12px_28px_rgba(136,19,55,0.14)] overflow-hidden">
      <div className="px-5 py-4 bg-[#FFE4E8] border-b border-[#FECDD3] flex items-center justify-between">
        <div>
          <h1 className="font-display text-lg font-extrabold text-[#4C0519]">
            Creator Studio — Record, Upload or YouTube Link
          </h1>
          <p className="text-xs text-[#881337]">
            Camera + Mic recording, local file upload, or Trial YouTube Link embed (+50 Coins)
          </p>
        </div>
        <Video className="w-6 h-6 text-[#BE123C]" />
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-5">
        {/* Policy Reminder */}
        <div className="rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] p-3 flex items-start gap-2.5 text-xs text-[#881337]">
          <AlertTriangle className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
          <p>
            <strong>Safety Rule:</strong> Adult (18+) ya bharamak (misleading/fake) video post karna mana hai. Aisa video turant cancel/reject hoga aur channel par warning lag jayegi.
          </p>
        </div>

        {policyWarning && (
          <div className="rounded-2xl bg-red-600 text-white p-4 text-xs sm:text-sm font-bold flex items-start gap-2.5 shadow-md">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <div>Post Cancelled — Policy Violation!</div>
              <div className="font-normal text-rose-100 mt-0.5">{policyWarning}</div>
            </div>
          </div>
        )}

        {/* Active Channel Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-[#FECDD3]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-bold text-[#881337]">Publishing Channel:</span>
            <select
              value={activeChannel?.id ?? ''}
              onChange={(e) => onSelectChannel(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-extrabold text-[#4C0519]"
            >
              {userChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name} ({ch.handle})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={onGoCreateChannel}
            className="text-xs font-extrabold text-[#E11D48] hover:underline cursor-pointer"
          >
            + New Channel
          </button>
        </div>

        {/* Strict Format Selector: Short 9:16 vs Full Video (Half Height / 16:9) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setFormat('full')}
            className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
              format === 'full'
                ? 'bg-[#E11D48] text-white border-[#BE123C] shadow-sm'
                : 'bg-white text-[#4C0519] border-[#FECDD3] hover:bg-[#FFE4E8]'
            }`}
          >
            <Film className="w-5 h-5 shrink-0" />
            <div>
              <div className="font-display text-sm font-extrabold">Full Video (16:9)</div>
              <div className={`text-[11px] ${format === 'full' ? 'text-rose-100' : 'text-[#881337]'}`}>
                Short ka aadha height · Uniform width
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFormat('short')}
            className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
              format === 'short'
                ? 'bg-[#E11D48] text-white border-[#BE123C] shadow-sm'
                : 'bg-white text-[#4C0519] border-[#FECDD3] hover:bg-[#FFE4E8]'
            }`}
          >
            <Clapperboard className="w-5 h-5 shrink-0" />
            <div>
              <div className="font-display text-sm font-extrabold">Short Video (9:16)</div>
              <div className={`text-[11px] ${format === 'short' ? 'text-rose-100' : 'text-[#881337]'}`}>
                Tall 9:16 · Top & Bottom Ads
              </div>
            </div>
          </button>
        </div>

        {/* 3 Source Tabs: Camera + Mic | Upload File | YouTube Trial Link */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#FFE4E8] border border-[#FECDD3]">
          <button
            type="button"
            onClick={() => setSourceMode('camera')}
            className={`py-2.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'camera'
                ? 'bg-[#E11D48] text-white shadow-sm'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Camera & Mic</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              setSourceMode('upload');
            }}
            className={`py-2.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'upload'
                ? 'bg-[#E11D48] text-white shadow-sm'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              setSourceMode('youtube');
            }}
            className={`py-2.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'youtube'
                ? 'bg-[#E11D48] text-white shadow-sm'
                : 'text-[#881337] hover:bg-[#FECDD3]/60'
            }`}
          >
            <Link2 className="w-4 h-4 shrink-0" />
            <span>YouTube Link</span>
          </button>
        </div>

        {/* Source Panel 1: Live Camera & Microphone Recorder */}
        {sourceMode === 'camera' && (
          <div className="rounded-2xl bg-[#260711] p-3.5 text-white space-y-3">
            <div
              className={`relative w-full ${
                format === 'short' ? 'max-w-[240px] mx-auto aspect-[9/16]' : 'aspect-video'
              } rounded-xl overflow-hidden bg-black/70 flex items-center justify-center`}
            >
              {cameraActive ? (
                <video
                  ref={liveVideoRef}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : videoFileUrl ? (
                <video
                  src={videoFileUrl}
                  controls
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-4 space-y-2">
                  <Camera className="w-9 h-9 text-rose-300 mx-auto" />
                  <p className="text-xs text-rose-100">
                    Start Camera & Mic to record a live {format === 'short' ? '9:16 Short' : '16:9 Full Video'}
                  </p>
                </div>
              )}

              {isRecording && (
                <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#E11D48] text-white font-mono-num text-xs font-bold">
                  REC · {formatTimecode(recordSeconds)}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {!cameraActive ? (
                <>
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Open Live Camera & Mic</span>
                  </button>

                  <label className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
                    <Video className="w-4 h-4" />
                    <span>Phone Native Camera</span>
                    <input
                      type="file"
                      accept="video/*"
                      capture="environment"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </>
              ) : (
                <>
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>Start Recording</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="px-4 py-2 rounded-xl bg-white text-[#881337] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-4 h-4 fill-[#E11D48] text-[#E11D48]" />
                      <span>Stop ({formatTimecode(recordSeconds)})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      micEnabled ? 'bg-white/15 text-white' : 'bg-rose-900 text-rose-200'
                    }`}
                  >
                    {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    <span>{micEnabled ? 'Mic On' : 'Mic Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={flipCamera}
                    className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Flip</span>
                  </button>
                </>
              )}
            </div>

            {cameraStatus && (
              <p className="text-xs text-rose-200 text-center">{cameraStatus}</p>
            )}
          </div>
        )}

        {/* Source Panel 2: Local Video Upload */}
        {sourceMode === 'upload' && (
          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#FDA4AF] bg-white hover:bg-[#FFF1F2] transition-colors cursor-pointer text-center">
            <Upload className="w-6 h-6 text-[#E11D48]" />
            <span className="text-sm font-bold text-[#4C0519]">
              {fileName ? `Selected: ${fileName}` : 'Tap to choose an MP4 / WebM video'}
            </span>
            <span className="text-xs text-[#881337]">
              Supports full videos (16:9) & shorts (9:16) directly from your device
            </span>
            <input type="file" accept="video/*" onChange={handleFileChange} className="hidden" />
          </label>
        )}

        {/* Source Panel 3: YouTube Link Embed (Trial Mode!) */}
        {sourceMode === 'youtube' && (
          <div className="rounded-2xl bg-white border border-[#FDA4AF] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="yt-link" className="text-xs font-bold text-[#881337]">
                Paste YouTube Video or Shorts Link (Trial Embed)
              </label>
              <button
                type="button"
                onClick={() => {
                  setYoutubeUrl('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
                  if (!title.trim()) setTitle('Trial YouTube Stream — Big Buck Bunny HD');
                }}
                className="text-xs font-extrabold text-[#E11D48] hover:underline cursor-pointer"
              >
                Use Sample Trial Link
              </button>
            </div>
            <input
              id="yt-link"
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
            />
            {parsedYouTubeId && (
              <div className="rounded-xl overflow-hidden aspect-video bg-black border border-[#FECDD3]">
                <iframe
                  src={`https://www.youtube.com/embed/${parsedYouTubeId}?rel=0`}
                  title="YouTube preview"
                  className="w-full h-full border-0"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        )}

        {/* Mandatory Upload Metadata: Title, Category, Description, Age, City, State, Country */}
        <div className="space-y-3">
          <div>
            <label htmlFor="video-title" className="block text-xs font-bold text-[#881337] mb-1">
              Video Title *
            </label>
            <input
              id="video-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Evening Folk Music in Kaua Kol"
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="video-category" className="block text-xs font-bold text-[#881337] mb-1">
                Video Category (Zaruri) *
              </label>
              <select
                id="video-category"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              >
                <option value="">Select category...</option>
                {VIDEO_CATEGORIES.filter((c) => c !== 'All' && c !== 'My Uploads').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="creator-age" className="block text-xs font-bold text-[#881337] mb-1">
                Creator Age (Zaruri) *
              </label>
              <input
                id="creator-age"
                type="number"
                required
                min={13}
                max={100}
                value={creatorAge}
                onChange={(e) => setCreatorAge(e.target.value)}
                placeholder="e.g. 22"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="video-caption" className="block text-xs font-bold text-[#881337] mb-1">
              Description & Hashtags (Zaruri) *
            </label>
            <textarea
              id="video-caption"
              rows={2}
              required
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Video ke baare me description likhein (zaruri hai)..."
              className="w-full p-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="upload-city" className="block text-xs font-bold text-[#881337] mb-1">
                City (Zaruri) *
              </label>
              <input
                id="upload-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Kaua Kol"
                className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
            </div>
            <div>
              <label htmlFor="upload-state" className="block text-xs font-bold text-[#881337] mb-1">
                State (Zaruri) *
              </label>
              <input
                id="upload-state"
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g. Bihar"
                className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
            </div>
            <div>
              <label htmlFor="upload-country" className="block text-xs font-bold text-[#881337] mb-1">
                Country (Zaruri) *
              </label>
              <input
                id="upload-country"
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g. India"
                className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
            </div>
          </div>
        </div>

        {/* Cover Thumbnail Picker (for non-YouTube) */}
        {sourceMode !== 'youtube' && (
          <div>
            <span className="block text-xs font-bold text-[#881337] mb-2">Cover Artwork</span>
            <div className="grid grid-cols-5 gap-2">
              {COVER_OPTIONS.map((cover, idx) => (
                <button
                  key={cover.label}
                  type="button"
                  onClick={() => setCoverIdx(idx)}
                  className={`relative rounded-xl overflow-hidden aspect-square border-2 transition-all cursor-pointer ${
                    coverIdx === idx
                      ? 'border-[#E11D48] ring-2 ring-[#E11D48]/35 scale-[1.03]'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  <img
                    src={cover.url}
                    alt={cover.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <p className="text-xs font-bold text-[#BE123C]">{error}</p>}

        <button
          type="submit"
          className="w-full h-12 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display font-extrabold text-sm shadow-md transition-colors cursor-pointer"
        >
          Publish {format === 'short' ? '9:16 Short Video' : '16:9 Full Video'} (+50 Coins)
        </button>
      </form>
    </div>
  );
}
