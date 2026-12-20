import {
  AlertTriangle,
  Camera,
  Check,
  Clapperboard,
  Download,
  Film,
  FolderOpen,
  Gauge,
  Globe,
  Image as ImageIcon,
  Languages,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Scissors,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  SwitchCamera,
  Timer,
  Trash2,
  Type,
  Upload,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkContentSafety,
  formatTimecode,
  VIDEO_CATEGORIES,
} from '../data/initialData';
import {
  AUDIO_EQ_PRESETS,
  COUNTRY_OPTIONS,
  INDIA_STATES,
  STUDIO_DESIGN_BACKDROPS,
  TEXT_OVERLAY_COLORS,
  UPLOAD_LANGUAGES,
} from '../data/studioOptions';
import {
  CreatorDraft,
  DEFAULT_EDIT_CONFIG,
  deleteCreatorDraft,
  loadAllCreatorDrafts,
  saveCreatorDraft,
  savePublishedMediaBlob,
  VideoEditConfig,
} from '../services/draftStorage';
import { FreeSoundTrack, getFreeSoundAudioAsset } from '../services/royaltyFreeAudio';
import { CreatorChannel, VideoFormat, VideoItem } from '../types';
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  ORIGINAL_UPLOAD_WARNING,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';
import { CelebrationSongsGallery } from './CelebrationSongsGallery';
import { FreeSoundLibraryModal } from './FreeSoundLibraryModal';
import {
  VoiceLang,
  attachMediaVolumeBoost,
  getSavedVolumeBoost,
  speakVoiceText,
  stopVoiceSpeech,
} from '../utils/voiceSound';

interface CreateViewProps {
  userChannels: CreatorChannel[];
  activeChannelId: string;
  preselectedFreeSound?: FreeSoundTrack | null;
  isOwnerAuthenticated?: boolean;
  onSelectChannel: (id: string) => void;
  onGoCreateChannel: () => void;
  onPublish: (video: VideoItem, mediaBlob?: Blob | null) => void;
  onPolicyViolation: (channelHandle: string, reason: string) => void;
}

const COVER_OPTIONS = STUDIO_DESIGN_BACKDROPS;

const FILTER_PRESETS: Array<{
  id: VideoEditConfig['filter'];
  label: string;
  trend?: boolean;
  css: string;
}> = [
  { id: 'none', label: 'Normal', css: 'none' },
  {
    id: 'movie_trend',
    label: 'Movie Filter',
    trend: true,
    css: 'contrast(1.24) saturate(1.18) sepia(0.18) hue-rotate(-10deg) brightness(0.97)',
  },
  {
    id: 'cinema_gold',
    label: 'Cinema Gold',
    trend: true,
    css: 'contrast(1.18) saturate(1.32) sepia(0.32) brightness(1.03)',
  },
  {
    id: 'noir_drama',
    label: 'Noir Film',
    css: 'grayscale(0.95) contrast(1.38) brightness(0.94)',
  },
  { id: 'warm', label: 'Warm', css: 'sepia(0.28) saturate(1.35) brightness(1.04)' },
  { id: 'vivid', label: 'Vivid', css: 'contrast(1.16) saturate(1.45)' },
  { id: 'bright', label: 'Bright', css: 'brightness(1.18) contrast(1.06)' },
  { id: 'bw', label: 'B&W', css: 'grayscale(1) contrast(1.12)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.45) contrast(0.95) brightness(1.02)' },
];

type StudioEffectId = 'none' | 'glow' | 'vhs' | 'neon' | 'bokeh' | 'cinema_bars';

const STUDIO_EFFECTS: Array<{ id: StudioEffectId; label: string; tag: string }> = [
  { id: 'none', label: 'None', tag: 'Clean' },
  { id: 'cinema_bars', label: 'Movie Bars', tag: 'Trend' },
  { id: 'glow', label: 'Glow Aura', tag: 'Soft' },
  { id: 'neon', label: 'Neon Edge', tag: 'Cyber' },
  { id: 'vhs', label: 'VHS Retro', tag: '90s' },
  { id: 'bokeh', label: 'Sparkle', tag: 'Dream' },
];

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const MAX_VIDEO_UPLOAD_MB = 500;
const MAX_VIDEO_UPLOAD_BYTES = MAX_VIDEO_UPLOAD_MB * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}

type SourceMode = 'upload' | 'camera';

function getFilterCss(
  filter: VideoEditConfig['filter'],
  brightness = 100,
  contrast = 100,
  saturation = 100
): string {
  const base = FILTER_PRESETS.find((f) => f.id === filter)?.css ?? '';
  const extra = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
  if (!base || base === 'none') return extra;
  return `${base} ${extra}`;
}

function capturePosterFromVideoUrl(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    let done = false;
    const finish = (res: string | null) => {
      if (done) return;
      done = true;
      v.pause();
      v.removeAttribute('src');
      v.load();
      resolve(res);
    };
    const timer = window.setTimeout(() => finish(null), 5000);
    const drawFrame = () => {
      try {
        const vw = v.videoWidth || 640;
        const vh = v.videoHeight || 360;
        const maxSide = 720;
        const scale = Math.max(vw, vh) > maxSide ? maxSide / Math.max(vw, vh) : 1;
        const w = Math.max(1, Math.round(vw * scale));
        const h = Math.max(1, Math.round(vh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          window.clearTimeout(timer);
          finish(null);
          return;
        }
        ctx.drawImage(v, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        window.clearTimeout(timer);
        finish(dataUrl);
      } catch {
        window.clearTimeout(timer);
        finish(null);
      }
    };
    v.onloadeddata = () => {
      if (v.duration && Number.isFinite(v.duration) && v.duration > 0.35) {
        try {
          v.currentTime = Math.min(0.4, v.duration * 0.15);
          return;
        } catch {
          // fall through to drawFrame
        }
      }
      drawFrame();
    };
    v.onseeked = drawFrame;
    v.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    v.src = url;
    v.load();
  });
}

export function CreateView({
  userChannels,
  activeChannelId,
  preselectedFreeSound = null,
  isOwnerAuthenticated = false,
  onSelectChannel,
  onGoCreateChannel,
  onPublish,
  onPolicyViolation,
}: CreateViewProps) {
  const [sourceMode, setSourceMode] = useState<SourceMode>('camera');
  const [format, setFormat] = useState<VideoFormat>('short');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<string>('Short Video');
  const [creatorAge, setCreatorAge] = useState<string>('21');
  const [city, setCity] = useState<string>('Ranchi');
  const [stateName, setStateName] = useState<string>('Jharkhand');
  const [country, setCountry] = useState<string>('India');
  const [language, setLanguage] = useState<string>('Hindi');
  const [coverIdx, setCoverIdx] = useState(0);
  const [customThumbnail, setCustomThumbnail] = useState<string | null>(null);
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);

  // Media Blobs + Object URLs
  const [videoFileUrl, setVideoFileUrl] = useState<string | undefined>(undefined);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);

  // Audio Track (Copyright-Free Library, Upload MP3/WAV or Record Voiceover)
  const [audioFileUrl, setAudioFileUrl] = useState<string | undefined>(undefined);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioRecSeconds, setAudioRecSeconds] = useState(0);
  const [soundModalOpen, setSoundModalOpen] = useState(false);
  const [selectedFreeSound, setSelectedFreeSound] = useState<FreeSoundTrack | null>(null);

  // Shorts Studio Tools: 15s limit, Effects, Movie Filter Trend, Speed, Timer, Green Screen
  const [clipLimitSec, setClipLimitSec] = useState<15 | 60>(15);
  const [timerDelaySec, setTimerDelaySec] = useState<0 | 3 | 10>(0);
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [activeEffect, setActiveEffect] = useState<StudioEffectId>('none');
  const [greenScreenEnabled, setGreenScreenEnabled] = useState<boolean>(false);
  const [greenScreenBgIdx, setGreenScreenBgIdx] = useState<number>(0);
  const [activeStudioTray, setActiveStudioTray] = useState<'none' | 'effects' | 'filters' | 'green_screen'>('none');

  // Video & Audio Edit Settings
  const [editorOpen, setEditorOpen] = useState(false);
  const [editConfig, setEditConfig] = useState<VideoEditConfig>({
    ...DEFAULT_EDIT_CONFIG,
    filter: 'movie_trend',
  });
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);

  // Saved Drafts (Baad Me Upload)
  const [drafts, setDrafts] = useState<CreatorDraft[]>([]);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [policyWarning, setPolicyWarning] = useState<string | null>(null);
  const [copyrightError, setCopyrightError] = useState<{ banner: string; reason: string } | null>(
    null
  );
  const [originalConfirmed, setOriginalConfirmed] = useState(false);

  // Live Camera & Full-Screen Camera State
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFullscreen, setCameraFullscreen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioTrackRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordSecondsRef = useRef(0);
  const audioRecSecondsRef = useRef(0);
  const discardRecordingRef = useRef(false);
  const countdownTimerRef = useRef<number | null>(null);
  const nativeBackCameraRef = useRef<HTMLInputElement | null>(null);
  const nativeFrontCameraRef = useRef<HTMLInputElement | null>(null);
  const mobileVideoPickerRef = useRef<HTMLInputElement | null>(null);

  const openNativeMobileCamera = useCallback((lens: 'user' | 'environment') => {
    setFacingMode(lens);
    if (lens === 'user') {
      nativeFrontCameraRef.current?.click();
    } else {
      nativeBackCameraRef.current?.click();
    }
  }, []);

  const activeChannel =
    userChannels.find((c) => c.id === activeChannelId) ?? userChannels[0];

  const flashNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Load saved drafts from IndexedDB on mount
  const refreshDrafts = useCallback(async () => {
    const list = await loadAllCreatorDrafts();
    setDrafts(list);
  }, []);

  useEffect(() => {
    void refreshDrafts();
  }, [refreshDrafts]);

  const stopCameraStream = useCallback((discard = false) => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownSec(0);
    discardRecordingRef.current = discard;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors on already-closed streams
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioTrackRef.current) {
      audioTrackRef.current.pause();
    }
    setCameraActive(false);
    setCameraFullscreen(false);
    setIsRecording(false);
  }, []);

  const stopVoiceoverRecorder = useCallback(() => {
    if (audioRecorderRef.current && audioRecorderRef.current.state !== 'inactive') {
      audioRecorderRef.current.stop();
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    setIsRecordingAudio(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
      stopVoiceoverRecorder();
    };
  }, [stopCameraStream, stopVoiceoverRecorder]);

  // Attach preselected copyright-free sound when coming from Shorts -> Add Sound
  useEffect(() => {
    if (!preselectedFreeSound) return;
    const asset = getFreeSoundAudioAsset(preselectedFreeSound);
    setSelectedFreeSound(preselectedFreeSound);
    setAudioBlob(asset.blob);
    setAudioFileUrl(asset.url);
    setAudioFileName(`${preselectedFreeSound.title} (Copyright-Free)`);
    setFormat('short');
    flashNotice(`Copyright-Free Sound added: ${preselectedFreeSound.title}`);
  }, [preselectedFreeSound, flashNotice]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSeconds((s) => {
        const next = s + 1;
        if (format === 'short' && next >= clipLimitSec) {
          if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            recorderRef.current.stop();
          }
          setIsRecording(false);
          return clipLimitSec;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording, format, clipLimitSec]);

  useEffect(() => {
    if (!isRecordingAudio) return;
    const id = window.setInterval(() => setAudioRecSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecordingAudio]);

  useEffect(() => {
    recordSecondsRef.current = recordSeconds;
  }, [recordSeconds]);

  useEffect(() => {
    audioRecSecondsRef.current = audioRecSeconds;
  }, [audioRecSeconds]);

  const cycleStudioSpeed = () => {
    const speeds = [0.5, 1, 1.5, 2];
    const curIdx = speeds.indexOf(editConfig.speed);
    const nextSpeed = speeds[(curIdx + 1) % speeds.length];
    setEditConfig((prev) => ({ ...prev, speed: nextSpeed }));
    flashNotice(`Speed set to ${nextSpeed}x`);
  };

  const cycleTimerDelay = () => {
    const next: 0 | 3 | 10 = timerDelaySec === 0 ? 3 : timerDelaySec === 3 ? 10 : 0;
    setTimerDelaySec(next);
    flashNotice(next === 0 ? 'Timer Off' : `Timer set to ${next}s countdown`);
  };

  const [selectedVoiceLang, setSelectedVoiceLang] = useState<VoiceLang>('hi');

  const handleSelectFreeSound = (
    track: FreeSoundTrack,
    asset: { blob: Blob; url: string },
    voiceLang?: VoiceLang
  ) => {
    setSelectedFreeSound(track);
    setSelectedVoiceLang(voiceLang || 'hi');
    setAudioBlob(asset.blob);
    setAudioFileUrl(asset.url);
    setAudioFileName(`${track.title} (Bolne Wala Sound)`);
    flashNotice(`Added Voice Wish: ${track.title}`);
  };

  // Re-attach live MediaStream whenever inline vs Full-Screen camera or facingMode updates
  useEffect(() => {
    if (cameraActive && liveVideoRef.current && streamRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [cameraActive, cameraFullscreen, facingMode]);

  // Keep Preview Video + Added Audio Track synced with Edit Config (Speed, Volumes, Mute)
  useEffect(() => {
    const v = previewVideoRef.current;
    if (v) {
      v.playbackRate = editConfig.speed;
      v.volume = editConfig.videoMuted ? 0 : editConfig.videoVolume;
      v.muted = editConfig.videoMuted;
      if (!editConfig.videoMuted) {
        attachMediaVolumeBoost(v, getSavedVolumeBoost());
      }
    }
    const a = audioTrackRef.current;
    if (a) {
      a.playbackRate = editConfig.speed;
      a.volume = editConfig.audioVolume;
      attachMediaVolumeBoost(a, getSavedVolumeBoost());
    }
  }, [editConfig, videoFileUrl, audioFileUrl]);

  const startCamera = async (
    nextFacing: 'user' | 'environment' = facingMode,
    openFull = false
  ) => {
    setCameraStatus(null);
    setError(null);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
    setFacingMode(nextFacing);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus(
        'Direct live camera is unavailable in this browser. Niche "Phone Front Camera" ya "Phone Back Camera" button dabayein.'
      );
      return;
    }

    const highRes =
      format === 'short'
        ? { width: { ideal: 1080 }, height: { ideal: 1920 } }
        : { width: { ideal: 1920 }, height: { ideal: 1080 } };

    const attempts: MediaStreamConstraints[] = [
      { video: { facingMode: { exact: nextFacing }, ...highRes }, audio: micEnabled },
      { video: { facingMode: { ideal: nextFacing }, ...highRes }, audio: micEnabled },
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
        'Camera permission denied ya preview me blocked hai. Browser settings me Camera allow karein ya niche "Phone Front / Back Camera" button use karein.'
      );
      return;
    }

    streamRef.current = stream;
    setCameraActive(true);
    if (openFull) {
      setCameraFullscreen(true);
    }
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

  const switchCameraFacing = (target: 'user' | 'environment') => {
    setFacingMode(target);
    if (cameraActive) {
      void startCamera(target, cameraFullscreen);
    }
  };

  const flipCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    switchCameraFacing(nextFacing);
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || stream.getTracks().every((t) => t.readyState === 'ended')) {
      setCameraStatus('Camera ready nahi hai. Pehle camera open karein ya "Upload from Mobile" use karein.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setCameraStatus(
        'Live recording is browser me supported nahi hai. "Mobile Back / Front Camera" ya "Upload from Mobile" use karein.'
      );
      return;
    }

    discardRecordingRef.current = false;
    chunksRef.current = [];
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
    setError(null);
    setCameraStatus(null);

    // If user uploaded/selected copyright-free background audio, start playing it during recording
    if (audioTrackRef.current && audioFileUrl) {
      audioTrackRef.current.currentTime = editConfig.audioOffset;
      audioTrackRef.current.play().catch(() => {});
    }

    try {
      const candidateTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4',
      ];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
          : '';

      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onerror = () => {
        setIsRecording(false);
        setCameraStatus(
          'Recording me dikkat aayi. Kripya "Mobile Back / Front Camera" ya "Upload from Mobile" use karein.'
        );
      };

      recorder.onstop = () => {
        if (audioTrackRef.current) {
          audioTrackRef.current.pause();
        }
        const wasDiscarded = discardRecordingRef.current;
        discardRecordingRef.current = false;

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setCameraActive(false);
        setCameraFullscreen(false);
        setIsRecording(false);

        if (wasDiscarded) {
          chunksRef.current = [];
          return;
        }

        const actualType =
          chunksRef.current[0]?.type || recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: actualType });
        chunksRef.current = [];

        if (blob.size === 0) {
          setCameraStatus(
            'Recording save nahi ho paya (empty video). Kam se kam 2 second record karein ya "Upload from Mobile" use karein.'
          );
          return;
        }

        const ext = actualType.includes('mp4') ? 'mp4' : 'webm';
        const url = URL.createObjectURL(blob);
        setVideoBlob(blob);
        setVideoFileUrl(url);
        setCustomThumbnail(null);
        void capturePosterFromVideoUrl(url).then((poster) => {
          if (poster) setCustomThumbnail(poster);
        });
        const dur = Math.max(1, recordSecondsRef.current);
        setVideoDuration(dur);
        setEditConfig((prev) => ({
          ...prev,
          trimStart: 0,
          trimEnd: 0,
        }));
        const label = `Camera_${facingMode === 'user' ? 'Front' : 'Back'}_${formatTimecode(dur)}.${ext}`;
        setFileName(label);
        if (!title.trim()) {
          setTitle(`My ${format === 'short' ? 'Short' : 'Video'} (${new Date().toLocaleDateString('en-IN')})`);
        }
        setCameraStatus('Video record ho gaya! Ab Edit, Save Draft (Later Upload), ya Now Upload karein.');
        flashNotice('Video successfully record ho gaya!');
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
    } catch {
      setCameraStatus(
        'Live recording is browser me supported nahi hai. "Mobile Back / Front Camera" ya "Upload from Mobile" use karein.'
      );
    }
  };

  const stopRecording = () => {
    discardRecordingRef.current = false;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        if (typeof recorderRef.current.requestData === 'function') {
          recorderRef.current.requestData();
        }
      } catch {
        // Ignore
      }
      recorderRef.current.stop();
    }
    if (audioTrackRef.current) {
      audioTrackRef.current.pause();
    }
    setIsRecording(false);
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    const isVideoMime =
      file.type.startsWith('video/') ||
      !file.type ||
      file.type === 'application/octet-stream' ||
      /\.(mp4|webm|mov|m4v|3gp|mkv|avi|ogg)$/i.test(file.name);
    if (!isVideoMime) {
      setError('Please select a valid video file (MP4, WebM, MOV).');
      inputEl.value = '';
      return;
    }
    setError(null);
    setCopyrightError(null);
    stopCameraStream();

    // Auto Copyright Protection: inspect file name & embedded metadata bytes
    const fileAudit = await inspectFileForCopyright(file);
    if (!fileAudit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'video_upload',
        channelHandle: activeChannel?.handle ?? '@darshandhana_you',
        fileName: file.name,
        snippet: file.name,
        reason: fileAudit.reason,
      });
      setCopyrightError({ banner: fileAudit.banner, reason: fileAudit.reason });
      setError(`${fileAudit.banner} — ${fileAudit.reason}`);
      inputEl.value = '';
      return;
    }

    // Clone only small Android content:// Files (<= 25 MB) into RAM; larger HD videos load directly as Blob!
    let stableBlob: Blob = file;
    const guessedMime =
      file.type && file.type !== 'application/octet-stream'
        ? file.type
        : /\.webm$/i.test(file.name)
          ? 'video/webm'
          : /\.mov$/i.test(file.name)
            ? 'video/quicktime'
            : 'video/mp4';
    if (file.size > 0 && file.size <= 25 * 1024 * 1024) {
      try {
        const bytes = await file.arrayBuffer();
        if (bytes.byteLength > 0) {
          stableBlob = new Blob([bytes], { type: guessedMime });
        }
      } catch {
        // Fallback to original file if arrayBuffer fails
      }
    }

    const url = URL.createObjectURL(stableBlob);
    setVideoBlob(stableBlob);
    setVideoFileUrl(url);
    setCustomThumbnail(null);
    setFileName(file.name || `Camera_Video_${Date.now()}.mp4`);
    setEditConfig((prev) => ({ ...prev, trimStart: 0, trimEnd: 0 }));
    if (!title.trim()) {
      const cleanName = (file.name || '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleanName || `My Video (${new Date().toLocaleDateString('en-IN')})`);
    }
    void capturePosterFromVideoUrl(url).then((poster) => {
      if (poster) setCustomThumbnail(poster);
    });
    flashNotice('Video ready! Tap "Now Upload" or "Save Draft (Later Upload)".');
    inputEl.value = '';
  };

  const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    const isAudioMime =
      file.type.startsWith('audio/') ||
      !file.type ||
      file.type === 'application/octet-stream' ||
      /\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i.test(file.name);
    if (!isAudioMime) {
      setError('Please select a valid audio file (MP3, WAV, M4A, OGG).');
      inputEl.value = '';
      return;
    }
    setError(null);
    setCopyrightError(null);

    const audioAudit = await inspectFileForCopyright(file);
    if (!audioAudit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'video_upload',
        channelHandle: activeChannel?.handle ?? '@darshandhana_you',
        fileName: file.name,
        snippet: file.name,
        reason: audioAudit.reason,
      });
      setCopyrightError({ banner: audioAudit.banner, reason: audioAudit.reason });
      setError(`${audioAudit.banner} — ${audioAudit.reason}`);
      inputEl.value = '';
      return;
    }

    const url = URL.createObjectURL(file);
    setAudioBlob(file);
    setAudioFileUrl(url);
    setAudioFileName(file.name || `Audio_${Date.now()}.mp3`);
    setEditConfig((prev) => ({ ...prev, audioOffset: 0 }));
    if (!title.trim() && !videoFileUrl) {
      const cleanName = (file.name || '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleanName || `My Audio (${new Date().toLocaleDateString('en-IN')})`);
    }
    flashNotice(`Original Audio "${file.name}" add ho gaya!`);
    inputEl.value = '';
  };

  const handleToggleVoiceoverRecord = async () => {
    if (isRecordingAudio) {
      stopVoiceoverRecorder();
      return;
    }
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Live mic recording unavailable. Please upload an audio file from your mobile instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];
      setAudioRecSeconds(0);
      audioRecSecondsRef.current = 0;

      const audioCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      const audioMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? audioCandidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
          : '';

      let recorder: MediaRecorder;
      try {
        recorder = audioMime
          ? new MediaRecorder(stream, { mimeType: audioMime })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onerror = () => {
        if (audioStreamRef.current) {
          audioStreamRef.current.getTracks().forEach((t) => t.stop());
          audioStreamRef.current = null;
        }
        setIsRecordingAudio(false);
        setError('Audio recording error. Please try again or upload an audio file.');
      };
      recorder.onstop = () => {
        const finalType =
          audioChunksRef.current[0]?.type || recorder.mimeType || audioMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: finalType });
        audioChunksRef.current = [];
        if (audioStreamRef.current) {
          audioStreamRef.current.getTracks().forEach((t) => t.stop());
          audioStreamRef.current = null;
        }
        setIsRecordingAudio(false);

        if (blob.size === 0) {
          setError('Audio recording was empty. Please speak for at least 1 second and try again.');
          return;
        }

        const ext = finalType.includes('mp4') ? 'm4a' : finalType.includes('ogg') ? 'ogg' : 'webm';
        const dur = Math.max(1, audioRecSecondsRef.current);
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioFileUrl(url);
        setAudioFileName(`Voiceover_${formatTimecode(dur)}.${ext}`);
        if (!title.trim() && !videoFileUrl) {
          setTitle(`My Audio (${new Date().toLocaleDateString('en-IN')})`);
        }
        flashNotice('Audio successfully record ho gaya!');
      };
      audioRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingAudio(true);
    } catch {
      setError('Microphone permission allow karein ya mobile se audio file upload karein.');
    }
  };

  const handleDeleteCurrentVideo = () => {
    if (previewVideoRef.current) {
      previewVideoRef.current.pause();
    }
    if (audioTrackRef.current) {
      audioTrackRef.current.pause();
    }
    setVideoFileUrl(undefined);
    setVideoBlob(null);
    setFileName(null);
    setVideoDuration(0);
    setRecordSeconds(0);
    setIsPreviewPlaying(false);
    setEditorOpen(false);
    setEditConfig((prev) => ({ ...prev, trimStart: 0, trimEnd: 0, filter: 'none', speed: 1 }));
    setCameraStatus(null);
    flashNotice('Kharab video delete kar diya gaya! Naya video record ya upload karein.');
  };

  const handleDeleteCurrentAudio = () => {
    if (audioTrackRef.current) {
      audioTrackRef.current.pause();
    }
    setAudioFileUrl(undefined);
    setAudioBlob(null);
    setAudioFileName(null);
    flashNotice('Audio track hata diya gaya.');
  };

  const handleRetakeVideo = () => {
    handleDeleteCurrentVideo();
    setSourceMode('camera');
    openNativeMobileCamera(facingMode);
  };

  // Synced Preview Play/Pause respecting Trim + Added Audio
  const handleToggleSyncedPreview = () => {
    const v = previewVideoRef.current;
    const a = audioTrackRef.current;

    const selectedVoiceLine = selectedFreeSound?.voiceOnly
      ? (selectedVoiceLang === 'hi'
          ? selectedFreeSound.spokenTextHi
          : selectedFreeSound.spokenTextEn) ||
        selectedFreeSound.spokenTextEn ||
        selectedFreeSound.spokenTextHi
      : undefined;

    if (v) {
      if (v.paused) {
        const start = editConfig.trimStart;
        const end = editConfig.trimEnd > start ? editConfig.trimEnd : v.duration || Infinity;
        if (v.currentTime < start || v.currentTime >= end - 0.15) {
          v.currentTime = start;
        }
        v.playbackRate = editConfig.speed;
        v.volume = editConfig.videoMuted ? 0 : editConfig.videoVolume;
        v.muted = selectedVoiceLine ? true : editConfig.videoMuted;
        if (!v.muted) attachMediaVolumeBoost(v, getSavedVolumeBoost());
        v.play().catch(() => {});
        if (selectedVoiceLine) {
          speakVoiceText(selectedVoiceLine, { lang: selectedVoiceLang, loop: true });
        } else if (a && audioFileUrl) {
          a.currentTime = Math.max(0, editConfig.audioOffset + (v.currentTime - start));
          a.playbackRate = editConfig.speed;
          a.volume = editConfig.audioVolume;
          attachMediaVolumeBoost(a, getSavedVolumeBoost());
          a.play().catch(() => {});
        }
        setIsPreviewPlaying(true);
      } else {
        v.pause();
        stopVoiceSpeech();
        if (a) a.pause();
        setIsPreviewPlaying(false);
      }
      return;
    }

    // Audio-only preview (spoken voice wish if selected, otherwise uploaded audio)
    if (selectedVoiceLine) {
      if (!isPreviewPlaying) {
        setIsPreviewPlaying(true);
        speakVoiceText(selectedVoiceLine, {
          lang: selectedVoiceLang,
          onEnd: () => setIsPreviewPlaying(false),
        });
      } else {
        stopVoiceSpeech();
        setIsPreviewPlaying(false);
      }
      return;
    }

    if (a && audioFileUrl) {
      if (a.paused) {
        if (a.currentTime < editConfig.audioOffset) {
          a.currentTime = editConfig.audioOffset;
        }
        a.playbackRate = editConfig.speed;
        a.volume = editConfig.audioVolume;
        attachMediaVolumeBoost(a, getSavedVolumeBoost());
        a.play().catch(() => {});
        setIsPreviewPlaying(true);
      } else {
        a.pause();
        setIsPreviewPlaying(false);
      }
    }
  };

  const handlePreviewTimeUpdate = () => {
    const v = previewVideoRef.current;
    if (!v) return;
    const start = editConfig.trimStart;
    const end = editConfig.trimEnd > start ? editConfig.trimEnd : v.duration;
    if (end && v.currentTime >= end) {
      v.currentTime = start;
      if (audioTrackRef.current && audioFileUrl) {
        audioTrackRef.current.currentTime = editConfig.audioOffset;
      }
    }
  };

  // Save Draft for Uploading Later
  const handleSaveDraft = async () => {
    setError(null);
    if (!videoBlob && !audioBlob && !title.trim()) {
      setError('Draft save karne ke liye pehle video/audio record karein, file chunein ya title likhein.');
      return;
    }

    const draftId = activeDraftId ?? `draft-${Date.now()}`;
    const draft: CreatorDraft = {
      id: draftId,
      savedAt: new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      format,
      mediaKind: videoBlob ? 'video' : 'audio',
      title: title.trim() || fileName || audioFileName || 'Untitled Media Draft',
      caption: caption.trim(),
      category,
      creatorAge,
      city,
      stateName,
      country,
      language,
      coverIdx,
      customThumbnail: customThumbnail ?? undefined,
      fileName,
      audioFileName,
      videoBlob,
      audioBlob,
      durationSec: Math.max(1, Math.round(videoDuration || recordSeconds || 30)),
      editConfig,
    };

    try {
      await saveCreatorDraft(draft);
      setActiveDraftId(draftId);
      await refreshDrafts();
      flashNotice('Video Draft save ho gaya! Aap baad me kabhi bhi Edit, Delete ya Upload kar sakte hain.');
    } catch {
      setError('Draft save nahi ho paya (browser storage full ho sakta hai).');
    }
  };

  const handleLoadDraft = (draft: CreatorDraft, openEditor = false) => {
    stopCameraStream();
    setActiveDraftId(draft.id);
    setFormat(draft.format);
    setTitle(draft.title === 'Untitled Video Draft' ? '' : draft.title);
    setCaption(draft.caption);
    setCategory(draft.category);
    setCreatorAge(draft.creatorAge);
    setCity(draft.city);
    setStateName(draft.stateName);
    setCountry(draft.country || 'India');
    setLanguage(draft.language || 'Hindi');
    setCoverIdx(draft.coverIdx);
    setCustomThumbnail(draft.customThumbnail ?? null);
    setEditConfig({ ...DEFAULT_EDIT_CONFIG, ...(draft.editConfig ?? {}) });
    setVideoDuration(draft.durationSec || 0);

    if (draft.videoBlob) {
      const vUrl = URL.createObjectURL(draft.videoBlob);
      setVideoBlob(draft.videoBlob);
      setVideoFileUrl(vUrl);
      setFileName(draft.fileName ?? 'Saved_Draft.webm');
      setSourceMode('upload');
    } else {
      setVideoBlob(null);
      setVideoFileUrl(undefined);
      setFileName(null);
    }

    if (draft.audioBlob) {
      const aUrl = URL.createObjectURL(draft.audioBlob);
      setAudioBlob(draft.audioBlob);
      setAudioFileUrl(aUrl);
      setAudioFileName(draft.audioFileName ?? 'Saved_Audio.mp3');
    } else {
      setAudioBlob(null);
      setAudioFileUrl(undefined);
      setAudioFileName(null);
    }

    setDraftsOpen(false);
    setEditorOpen(openEditor);
    flashNotice(`Draft "${draft.title}" load ho gaya! Edit karein ya Publish dabayein.`);
  };

  const handleDeleteDraft = async (draftId: string) => {
    try {
      await deleteCreatorDraft(draftId);
      if (activeDraftId === draftId) setActiveDraftId(null);
      await refreshDrafts();
      flashNotice('Saved draft delete kar diya gaya.');
    } catch {
      setError('Draft delete nahi ho paya.');
    }
  };

  const effectiveDuration =
    videoDuration > 0
      ? Math.max(
          1,
          Math.round(
            ((editConfig.trimEnd > editConfig.trimStart ? editConfig.trimEnd : videoDuration) -
              editConfig.trimStart) /
              editConfig.speed
          )
        )
      : recordSeconds > 0
        ? Math.max(5, recordSeconds)
        : format === 'short'
          ? 38
          : 360;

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

    if (!videoFileUrl && !audioFileUrl) {
      setError('Pehle Phone Gallery se Video chunein ya Phone Camera se Video record karein.');
      setSourceMode('upload');
      return;
    }

    const finalTitle =
      title.trim() ||
      (fileName ? fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ') : '') ||
      (videoFileUrl || audioFileUrl ? `My Video (${new Date().toLocaleDateString('en-IN')})` : '');

    if (!finalTitle) {
      setError('Pehle Video record/upload karein ya upar Video Title likhein.');
      return;
    }

    const finalCategory = category.trim() || 'Village Life';
    const finalCaption = caption.trim() || `${finalTitle} #DarshanDhana`;
    const parsedAgeRaw = Number(creatorAge);
    const parsedAge =
      !creatorAge.trim() || Number.isNaN(parsedAgeRaw)
        ? 21
        : Math.max(13, Math.min(100, parsedAgeRaw));
    const finalCity = city.trim() || 'Kaua Kol';
    const finalState = stateName.trim() || 'Bihar';
    const finalCountry = country.trim() || 'India';

    // Automated Adult & Misleading (Bharamak) Safety Check
    const safety = checkContentSafety(`${finalTitle} ${finalCaption}`);
    if (!safety.safe) {
      const reason = safety.reason || 'Policy Warning: Adult or misleading post cancelled.';
      setPolicyWarning(reason);
      if (activeChannel) {
        onPolicyViolation(activeChannel.handle, reason);
      }
      return;
    }

    // Strict Auto Copyright Protection Check (WhatsApp, YouTube, Movies, Songs, Cartoons, Watermarks)
    const copyrightAudit = auditUploadForCopyright({
      textParts: [finalTitle, finalCaption, finalCategory],
      fileName: [fileName, audioFileName].filter(Boolean).join(' '),
      mediaUrl: videoFileUrl && !videoFileUrl.startsWith('blob:') ? videoFileUrl : '',
    });
    if (!copyrightAudit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'video_upload',
        channelHandle: activeChannel?.handle ?? '@darshandhana_you',
        fileName: fileName || audioFileName || undefined,
        snippet: finalTitle.slice(0, 100),
        reason: copyrightAudit.reason,
      });
      setCopyrightError({ banner: copyrightAudit.banner, reason: copyrightAudit.reason });
      setPolicyWarning(`${COPYRIGHT_REJECT_BANNER}: ${copyrightAudit.reason}`);
      setError(`${COPYRIGHT_REJECT_BANNER} — ${copyrightAudit.reason}`);
      if (activeChannel) {
        onPolicyViolation(activeChannel.handle, COPYRIGHT_REJECT_BANNER);
      }
      return;
    }

    if (!originalConfirmed) {
      setError(
        `Pehle neeche tick karein ki yeh aapka apna Original content hai. ${ORIGINAL_UPLOAD_WARNING}`
      );
      return;
    }

    stopCameraStream();
    stopVoiceoverRecorder();

    const cover = COVER_OPTIONS[coverIdx] ?? COVER_OPTIONS[0];
    const isShort = format === 'short';
    const isAudioOnly = !videoFileUrl && Boolean(audioFileUrl);
    setIsPublishing(true);

    const newVideo: VideoItem = {
      id: `upload-${Date.now()}`,
      format,
      title: finalTitle,
      handle: activeChannel?.handle ?? '@darshandhana_you',
      channelName: activeChannel?.name ?? 'DarshanDhana Studio',
      subscribers: activeChannel?.subscribers ?? 0,
      caption: finalCaption,
      hashtags: [
        '#DarshanDhana',
        isAudioOnly ? '#audio' : isShort ? '#shorts' : '#fullvideo',
        `#${language.split(' ')[0].replace(/[^a-zA-Z0-9]/g, '') || 'Hindi'}`,
      ],
      category: isAudioOnly && finalCategory === 'Short Video' ? 'Audio & Dhun' : finalCategory,
      durationSec: effectiveDuration,
      durationLabel: formatTimecode(effectiveDuration),
      views: 0,
      likes: 0,
      dislikes: 0,
      comments: [],
      thumbnail: customThumbnail || customBgUrl || editConfig.designBgUrl || cover.url,
      avatarBg: activeChannel?.avatarBg ?? '#E11D48',
      avatarInitials: activeChannel?.avatarInitials ?? 'DD',
      videoUrl: videoFileUrl || undefined,
      audioUrl: audioFileUrl || undefined,
      customMusicTitle: selectedFreeSound?.title || (isAudioOnly ? audioFileName || finalTitle : undefined),
      spokenAudioText: selectedFreeSound
        ? (selectedVoiceLang === 'hi'
            ? selectedFreeSound.spokenTextHi
            : selectedFreeSound.spokenTextEn) ||
          selectedFreeSound.spokenTextEn ||
          selectedFreeSound.spokenTextHi
        : undefined,
      spokenLang: selectedFreeSound ? selectedVoiceLang : undefined,
      publishedAt: 'Just now',
      sceneTone: cover.tone,
      coinReward: isShort ? 10 : 20,
      moderationStatus: 'approved',
      creatorAge: parsedAge,
      city: finalCity,
      state: finalState,
      country: finalCountry,
      language,
      mediaKind: isAudioOnly ? 'audio' : 'video',
    };

    const mediaBlobToSave = videoBlob ?? audioBlob;
    if (mediaBlobToSave) {
      void savePublishedMediaBlob(newVideo.id, mediaBlobToSave);
    }

    if (activeDraftId) {
      const draftIdToRemove = activeDraftId;
      setActiveDraftId(null);
      void deleteCreatorDraft(draftIdToRemove)
        .then(() => refreshDrafts())
        .catch(() => {});
    }

    onPublish(newVideo, mediaBlobToSave);
    setIsPublishing(false);
  };

  const handleInstantPublishDraft = (draft: CreatorDraft) => {
    const cover = COVER_OPTIONS[draft.coverIdx] ?? COVER_OPTIONS[0];
    const isShort = draft.format === 'short';
    const isAudioOnly = !draft.videoBlob && Boolean(draft.audioBlob);
    const vUrl = draft.videoBlob ? URL.createObjectURL(draft.videoBlob) : undefined;
    const aUrl = draft.audioBlob ? URL.createObjectURL(draft.audioBlob) : undefined;
    const mediaBlob = draft.videoBlob ?? draft.audioBlob ?? null;
    const newVideo: VideoItem = {
      id: `upload-${Date.now()}`,
      format: draft.format,
      title: draft.title || 'My Upload',
      handle: activeChannel?.handle ?? '@darshandhana_you',
      channelName: activeChannel?.name ?? 'DarshanDhana Studio',
      subscribers: activeChannel?.subscribers ?? 0,
      caption: draft.caption || `${draft.title} #DarshanDhana`,
      hashtags: ['#DarshanDhana', isAudioOnly ? '#audio' : isShort ? '#shorts' : '#fullvideo'],
      category: draft.category || (isAudioOnly ? 'Audio & Dhun' : 'Short Video'),
      durationSec: Math.max(1, draft.durationSec || 30),
      durationLabel: formatTimecode(Math.max(1, draft.durationSec || 30)),
      views: 0,
      likes: 0,
      dislikes: 0,
      comments: [],
      thumbnail: draft.customThumbnail || draft.editConfig?.designBgUrl || cover.url,
      avatarBg: activeChannel?.avatarBg ?? '#E11D48',
      avatarInitials: activeChannel?.avatarInitials ?? 'DD',
      videoUrl: vUrl,
      audioUrl: aUrl,
      publishedAt: 'Just now',
      sceneTone: cover.tone,
      coinReward: isShort ? 10 : 20,
      moderationStatus: 'approved',
      creatorAge: Number(draft.creatorAge) || 21,
      city: draft.city || 'Ranchi',
      state: draft.stateName || 'Jharkhand',
      country: draft.country || 'India',
      language: draft.language || 'Hindi',
      mediaKind: isAudioOnly ? 'audio' : 'video',
    };
    if (mediaBlob) {
      void savePublishedMediaBlob(newVideo.id, mediaBlob);
    }
    void deleteCreatorDraft(draft.id)
      .then(() => refreshDrafts())
      .catch(() => {});
    setDraftsOpen(false);
    onPublish(newVideo, mediaBlob);
  };

  const handleDownloadCoverPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const finishDraw = () => {
      if (editConfig.textOverlay?.trim()) {
        ctx.save();
        ctx.font = 'bold 54px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = editConfig.textOverlayColor || '#FFFFFF';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 16;
        const y =
          editConfig.textOverlayPos === 'top'
            ? 110
            : editConfig.textOverlayPos === 'center'
              ? 360
              : 620;
        ctx.fillText(editConfig.textOverlay.trim().slice(0, 60), 640, y);
        ctx.restore();
      }
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `darshandhana-design-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      flashNotice('Studio Design Cover PNG download ho gaya!');
    };
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.filter = getFilterCss(
        editConfig.filter,
        editConfig.brightness ?? 100,
        editConfig.contrast ?? 100,
        editConfig.saturation ?? 100
      );
      ctx.drawImage(img, 0, 0, 1280, 720);
      ctx.filter = 'none';
      finishDraw();
    };
    img.onerror = () => {
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, '#FF7A00');
      grad.addColorStop(0.5, '#E11D48');
      grad.addColorStop(1, '#7C3AED');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);
      finishDraw();
    };
    img.src =
      customThumbnail ||
      customBgUrl ||
      editConfig.designBgUrl ||
      COVER_OPTIONS[coverIdx]?.url ||
      COVER_OPTIONS[0].url;
  };

  return (
    <>
      {/* FULL-SCREEN LIVE SHORTS CAMERA OVERLAY (Add Sound, 15s, Flip, Speed, Timer, Effects, Movie Filter Trend, Green Screen) */}
      {cameraActive && cameraFullscreen && (
        <div className="fixed inset-0 w-screen h-[100dvh] z-[9995] bg-black text-white flex flex-col overflow-hidden">
          {/* Green Screen Free Stock Backdrop */}
          {greenScreenEnabled && (
            <img
              src={COVER_OPTIONS[greenScreenBgIdx % COVER_OPTIONS.length].url}
              alt="3D studio design backdrop"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}

          {/* Live Edge-to-Edge Video Feed */}
          <video
            ref={liveVideoRef}
            muted
            playsInline
            autoPlay
            style={{
              filter: getFilterCss(
                editConfig.filter,
                editConfig.brightness ?? 100,
                editConfig.contrast ?? 100,
                editConfig.saturation ?? 100
              ),
            }}
            className={`absolute inset-0 w-full h-full object-cover transition-all ${
              facingMode === 'user' ? 'scale-x-[-1]' : ''
            } ${greenScreenEnabled ? 'opacity-80 scale-[0.88] rounded-3xl border-2 border-emerald-400/80 shadow-2xl' : ''}`}
          />

          {/* Live Studio Effect Overlay */}
          {activeEffect === 'cinema_bars' && (
            <>
              <div className="pointer-events-none absolute top-0 left-0 right-0 h-14 bg-black z-[5]" />
              <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-14 bg-black z-[5]" />
            </>
          )}
          {activeEffect === 'glow' && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-rose-500/20 via-transparent to-amber-300/25 mix-blend-screen z-[5]" />
          )}
          {activeEffect === 'neon' && (
            <div className="pointer-events-none absolute inset-3 rounded-3xl border-4 border-fuchsia-400/80 shadow-[inset_0_0_40px_rgba(232,121,249,0.55)] z-[5]" />
          )}
          {activeEffect === 'vhs' && (
            <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.06)_0px,rgba(255,255,255,0.06)_1px,transparent_2px,transparent_4px)] z-[5]" />
          )}
          {activeEffect === 'bokeh' && (
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgba(251,113,133,0.35),transparent_32%),radial-gradient(circle_at_80%_70%,rgba(250,204,21,0.3),transparent_35%)] z-[5]" />
          )}

          {/* Giant Timer Countdown Overlay */}
          {countdownSec > 0 && (
            <div className="absolute inset-0 z-30 bg-black/45 flex items-center justify-center">
              <span className="font-display text-8xl font-black text-white drop-shadow-[0_6px_28px_rgba(225,29,72,0.9)] animate-pulse">
                {countdownSec}
              </span>
            </div>
          )}

          {/* 15s / 60s Top Progress Bar */}
          <div className="relative z-20 w-full h-1.5 bg-white/20">
            <div
              className="h-full bg-[#E11D48] transition-all duration-300"
              style={{
                width: `${Math.min(100, (recordSeconds / clipLimitSec) * 100)}%`,
              }}
            />
          </div>

          {/* Top Controls Overlay: Close + Add Sound Pill + 15s Toggle */}
          <div className="relative z-10 flex items-center justify-between gap-2 px-3.5 pt-3 pb-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent">
            <button
              type="button"
              onClick={() => setCameraFullscreen(false)}
              className="h-10 px-3 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Exit</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundModalOpen(true)}
              className="h-10 px-3.5 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md border border-white/25 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer max-w-[190px]"
            >
              <Music className="w-3.5 h-3.5 text-[#FB7185] shrink-0" />
              <span className="truncate">
                {selectedFreeSound ? selectedFreeSound.title : 'Add Sound'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setClipLimitSec((c) => (c === 15 ? 60 : 15))}
              className="h-10 px-3 rounded-xl bg-[#E11D48] text-white font-mono-num text-xs font-black cursor-pointer shadow"
            >
              {isRecording ? `${recordSeconds}/${clipLimitSec}s` : `${clipLimitSec}s`}
            </button>
          </div>

          {/* Right Vertical Shorts Studio Tool Rail: Flip, Speed 1x, Timer, Effects, Filters, Green Screen, Mic */}
          <div className="relative z-10 ml-auto mr-3 my-auto flex flex-col gap-2">
            <button
              type="button"
              onClick={flipCamera}
              className="w-14 py-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 text-white text-[10px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={cycleStudioSpeed}
              className="w-14 py-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 text-white text-[10px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer"
            >
              <Gauge className="w-4 h-4 text-amber-300" />
              <span>{editConfig.speed}x</span>
            </button>
            <button
              type="button"
              onClick={cycleTimerDelay}
              className={`w-14 py-1.5 rounded-xl backdrop-blur-md border text-[10px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer ${
                timerDelaySec > 0
                  ? 'bg-[#E11D48] border-white text-white'
                  : 'bg-black/55 border-white/20 text-white'
              }`}
            >
              <Timer className="w-4 h-4" />
              <span>{timerDelaySec > 0 ? `${timerDelaySec}s` : 'Timer'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveStudioTray((t) => (t === 'effects' ? 'none' : 'effects'))
              }
              className={`w-14 py-1.5 rounded-xl backdrop-blur-md border text-[10px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer ${
                activeEffect !== 'none'
                  ? 'bg-purple-600 border-white text-white'
                  : 'bg-black/55 border-white/20 text-white'
              }`}
            >
              <Wand2 className="w-4 h-4" />
              <span>Effects</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveStudioTray((t) => (t === 'filters' ? 'none' : 'filters'))
              }
              className={`w-14 py-1.5 rounded-xl backdrop-blur-md border text-[10px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer ${
                editConfig.filter !== 'none'
                  ? 'bg-[#E11D48] border-white text-white'
                  : 'bg-black/55 border-white/20 text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Filters</span>
            </button>
            <button
              type="button"
              onClick={() => setGreenScreenEnabled((g) => !g)}
              className={`w-14 py-1.5 rounded-xl backdrop-blur-md border text-[10px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer ${
                greenScreenEnabled
                  ? 'bg-emerald-600 border-white text-white'
                  : 'bg-black/55 border-white/20 text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Green</span>
            </button>
            <button
              type="button"
              onClick={toggleMic}
              className={`w-14 py-1.5 rounded-xl backdrop-blur-md border text-[10px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer ${
                micEnabled
                  ? 'bg-black/55 border-white/20 text-white'
                  : 'bg-red-700 border-red-300 text-white'
              }`}
            >
              {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{micEnabled ? 'Mic' : 'Mute'}</span>
            </button>
          </div>

          {/* Bottom Filter / Effects Strip + Giant Record Shutter */}
          <div className="relative z-10 mt-auto px-4 pb-6 pt-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent space-y-3">
            {activeStudioTray === 'effects' ? (
              <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
                {STUDIO_EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() => setActiveEffect(ef.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      activeEffect === ef.id
                        ? 'bg-purple-600 text-white'
                        : 'bg-white/15 text-white/90'
                    }`}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
                {FILTER_PRESETS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setEditConfig((prev) => ({ ...prev, filter: f.id }))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      editConfig.filter === f.id
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-white/15 text-white/90'
                    }`}
                  >
                    {f.label}
                    {f.trend ? ' 🔥' : ''}
                  </button>
                ))}
              </div>
            )}

            {/* Bottom Shutter Bar */}
            <div className="flex items-center justify-around max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => stopCameraStream(true)}
                className="min-h-[46px] px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>

              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => {
                    if (timerDelaySec > 0) {
                      if (countdownTimerRef.current !== null) {
                        window.clearInterval(countdownTimerRef.current);
                      }
                      let rem = timerDelaySec;
                      setCountdownSec(rem);
                      const t = window.setInterval(() => {
                        rem -= 1;
                        setCountdownSec(rem);
                        if (rem <= 0) {
                          window.clearInterval(t);
                          countdownTimerRef.current = null;
                          startRecording();
                        }
                      }, 1000);
                      countdownTimerRef.current = t;
                    } else {
                      startRecording();
                    }
                  }}
                  aria-label="Start Recording"
                  className="w-20 h-20 rounded-full border-4 border-white p-1.5 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  <span className="w-full h-full rounded-full bg-[#E11D48] block shadow-lg" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  aria-label="Stop Recording"
                  className="w-20 h-20 rounded-full border-4 border-white p-4 flex items-center justify-center bg-black/40 cursor-pointer active:scale-95 transition-transform"
                >
                  <span className="w-full h-full rounded-lg bg-[#E11D48] block" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setFormat((f) => (f === 'short' ? 'full' : 'short'))}
                className="min-h-[46px] px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
              >
                {format === 'short' ? '9:16' : '16:9'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Dark-Theme Shorts & Video Creator Studio Card */}
      <div className="mx-auto max-w-3xl rounded-3xl bg-[#150A17]/95 border border-white/15 shadow-[0_16px_38px_rgba(0,0,0,0.45)] overflow-hidden">
        {/* Studio Header + Saved Drafts Counter Button */}
        <div className="px-4 sm:px-5 py-4 bg-gradient-to-r from-[#2A091B] via-[#1C0C21] to-[#150A17] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 text-white">
          <div>
            <h1 className="font-display text-lg font-extrabold text-white flex items-center gap-2">
              <Clapperboard className="w-5 h-5 text-[#FB7185]" />
              <span>DarshanDhana Shorts Studio</span>
            </h1>
            <p className="text-xs text-rose-200/85">
              15s Shorts · Copyright-Free Sounds · Movie Filter Trend · Effects · 3D Studio Designs
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDraftsOpen((o) => !o)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              draftsOpen
                ? 'bg-[#E11D48] text-white'
                : 'bg-white/10 border border-white/20 text-white hover:bg-white/20'
            }`}
          >
            <FolderOpen className="w-4 h-4 text-[#FB7185]" />
            <span>Drafts ({drafts.length})</span>
          </button>
        </div>

        {/* SHORTS STUDIO INTERACTIVE STAGE: 15s, Add Sound, Effects, Movie Filter Trend, Speed 1x, Flip, Timer, Green Screen */}
        <div className="p-4 sm:p-5 bg-[#100712] border-b border-white/10 space-y-3 text-white">
          {/* Top Action Bar: Add Sound (Copyright-Free) + 15s Button */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSoundModalOpen(true)}
              className="h-10 px-4 rounded-full bg-gradient-to-r from-[#E11D48] to-[#9333EA] hover:opacity-95 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Music className="w-4 h-4" />
              <span className="truncate max-w-[180px]">
                {selectedFreeSound ? `♪ ${selectedFreeSound.title}` : 'Add Sound (Free)'}
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFormat('short');
                  setClipLimitSec((c) => (c === 15 ? 60 : 15));
                }}
                className={`h-9 px-3.5 rounded-xl font-mono-num text-xs font-black cursor-pointer border transition-colors ${
                  clipLimitSec === 15
                    ? 'bg-[#E11D48] border-[#FB7185] text-white'
                    : 'bg-white/10 border-white/20 text-rose-100'
                }`}
              >
                {clipLimitSec}s
              </button>
              <button
                type="button"
                onClick={() => void startCamera(facingMode, true)}
                className="h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full Camera</span>
              </button>
            </div>
          </div>

          {/* 7-Tool Shorts Creator Controls Grid: Flip, Speed 1x, Timer, Effects, Movie Filter Trend, Green Screen, Stock Demo */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            <button
              type="button"
              onClick={() => {
                flipCamera();
                flashNotice(`Camera flipped to ${facingMode === 'user' ? 'Back' : 'Front'}`);
              }}
              className="py-2 px-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 flex flex-col items-center gap-1 text-[11px] font-extrabold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-rose-300" />
              <span>Flip</span>
            </button>

            <button
              type="button"
              onClick={cycleStudioSpeed}
              className="py-2 px-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 flex flex-col items-center gap-1 text-[11px] font-extrabold cursor-pointer"
            >
              <Gauge className="w-4 h-4 text-amber-300" />
              <span>Speed {editConfig.speed}x</span>
            </button>

            <button
              type="button"
              onClick={cycleTimerDelay}
              className={`py-2 px-2 rounded-2xl border flex flex-col items-center gap-1 text-[11px] font-extrabold cursor-pointer ${
                timerDelaySec > 0
                  ? 'bg-[#E11D48] border-[#FB7185] text-white'
                  : 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
              }`}
            >
              <Timer className="w-4 h-4" />
              <span>{timerDelaySec > 0 ? `Timer ${timerDelaySec}s` : 'Timer'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveStudioTray((t) => (t === 'effects' ? 'none' : 'effects'))
              }
              className={`py-2 px-2 rounded-2xl border flex flex-col items-center gap-1 text-[11px] font-extrabold cursor-pointer ${
                activeStudioTray === 'effects' || activeEffect !== 'none'
                  ? 'bg-purple-600 border-purple-300 text-white'
                  : 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
              }`}
            >
              <Wand2 className="w-4 h-4" />
              <span>Effects</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveStudioTray((t) => (t === 'filters' ? 'none' : 'filters'))
              }
              className={`py-2 px-2 rounded-2xl border flex flex-col items-center gap-1 text-[11px] font-extrabold cursor-pointer ${
                activeStudioTray === 'filters' || editConfig.filter === 'movie_trend'
                  ? 'bg-[#E11D48] border-[#FB7185] text-white'
                  : 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span className="truncate max-w-full">
                {editConfig.filter === 'movie_trend' ? 'Movie Filter' : 'Filters'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setGreenScreenEnabled((g) => !g);
                setActiveStudioTray((t) => (t === 'green_screen' ? 'none' : 'green_screen'));
              }}
              className={`py-2 px-2 rounded-2xl border flex flex-col items-center gap-1 text-[11px] font-extrabold cursor-pointer ${
                greenScreenEnabled
                  ? 'bg-emerald-600 border-emerald-300 text-white'
                  : 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Studio Designs</span>
            </button>
          </div>

          {/* Expandable Tool Trays: Effects | Filters (Movie Filter Trend) | Green Screen Free Stock Backgrounds */}
          {activeStudioTray === 'effects' && (
            <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {STUDIO_EFFECTS.map((ef) => (
                <button
                  key={ef.id}
                  type="button"
                  onClick={() => setActiveEffect(ef.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
                    activeEffect === ef.id
                      ? 'bg-purple-600 text-white shadow'
                      : 'bg-white/10 text-rose-100 hover:bg-white/20'
                  }`}
                >
                  {ef.label} · {ef.tag}
                </button>
              ))}
            </div>
          )}

          {activeStudioTray === 'filters' && (
            <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {FILTER_PRESETS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEditConfig((prev) => ({ ...prev, filter: f.id }))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
                    editConfig.filter === f.id
                      ? 'bg-[#E11D48] text-white shadow'
                      : 'bg-white/10 text-rose-100 hover:bg-white/20'
                  }`}
                >
                  {f.label}
                  {f.trend ? ' (Trend)' : ''}
                </button>
              ))}
            </div>
          )}

          {(activeStudioTray === 'green_screen' || greenScreenEnabled) && (
            <div className="p-3 rounded-2xl bg-gradient-to-r from-[#2D0312]/90 via-[#4C0519]/90 to-[#3B0764]/90 border border-amber-300/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-amber-200">
                <span>Modern 3D Studio Designs &amp; Backdrops</span>
                <div className="flex items-center gap-1.5">
                  <label className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-extrabold cursor-pointer">
                    + Apna Design
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setCustomBgUrl(reader.result);
                            setCustomThumbnail(reader.result);
                            setGreenScreenEnabled(true);
                            setEditConfig((prev) => ({
                              ...prev,
                              designBgUrl: reader.result as string,
                            }));
                            flashNotice('Apna backdrop design lag gaya!');
                          }
                        };
                        reader.readAsDataURL(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setGreenScreenEnabled((g) => !g)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    {greenScreenEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {COVER_OPTIONS.map((bg, i) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => {
                      setGreenScreenEnabled(true);
                      setGreenScreenBgIdx(i);
                      setCoverIdx(i);
                      setCustomBgUrl(null);
                      setEditConfig((prev) => ({ ...prev, designBgUrl: bg.url }));
                    }}
                    className={`shrink-0 rounded-xl overflow-hidden border-2 cursor-pointer text-left w-28 ${
                      greenScreenEnabled && greenScreenBgIdx === i && !customBgUrl
                        ? 'border-amber-300 shadow-lg'
                        : 'border-white/20 opacity-85'
                    }`}
                  >
                    <img
                      src={bg.url}
                      alt={bg.label}
                      className="w-full h-14 object-cover"
                    />
                    <div className="px-1.5 py-1 bg-black/80 text-[10px] font-bold text-white truncate">
                      {bg.label}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Studio Preview Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-rose-200/85 bg-white/5 px-3 py-2 rounded-xl border border-white/10">
            <span>
              Active: <strong className="text-white">{clipLimitSec}s</strong> ·{' '}
              <strong className="text-rose-300">
                {FILTER_PRESETS.find((f) => f.id === editConfig.filter)?.label ?? 'Normal'}
              </strong>{' '}
              · Speed <strong className="text-amber-300">{editConfig.speed}x</strong>
              {activeEffect !== 'none' ? ` · Effect: ${activeEffect}` : ''}
              {greenScreenEnabled ? ' · Studio Design ON' : ''}
            </span>
            {selectedFreeSound && (
              <span className="text-emerald-300 font-bold">
                ♪ {selectedFreeSound.title} (No Copyright)
              </span>
            )}
          </div>
        </div>

        {/* Status Feedback Banner */}
        {statusNotice && (
          <div className="mx-4 sm:mx-5 mt-4 rounded-xl bg-emerald-700 text-white px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>{statusNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Saved Drafts Drawer (Upload Later / Edit / Delete) */}
        {draftsOpen && (
          <div className="mx-4 sm:mx-5 mt-4 rounded-2xl bg-white border border-[#FDA4AF] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-extrabold text-[#4C0519]">
                  Saved Drafts (Later Upload)
                </h2>
                <p className="text-xs text-[#881337]">
                  Edit, Delete, or tap Now Upload anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraftsOpen(false)}
                className="w-8 h-8 rounded-lg bg-[#FFE4E8] text-[#881337] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drafts.length === 0 ? (
              <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-4 text-center text-xs text-[#881337]">
                No saved drafts yet. Tap{' '}
                <strong>&ldquo;Save Draft (Later Upload)&rdquo;</strong> below to save for later.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={d.customThumbnail || COVER_OPTIONS[d.coverIdx]?.url || COVER_OPTIONS[0].url}
                        alt={d.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 rounded-lg object-cover bg-black shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-display text-xs font-extrabold text-[#4C0519] truncate">
                          {d.title}
                        </div>
                        <div className="text-[11px] text-[#881337]">
                          {d.format === 'short' ? '9:16 Short' : '16:9 Full'} · {d.savedAt}
                          {d.videoBlob ? ' · Video' : ''}
                          {d.audioBlob ? ' · Audio' : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadDraft(d, true)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#4C0519] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInstantPublishDraft(d)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-sm"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Now Upload</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteDraft(d.id)}
                        aria-label="Delete draft"
                        className="min-h-[36px] w-9 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-5 space-y-5 bg-[#FFF5F7] text-[#4C0519]">
          {/* Mandatory Auto Copyright Protection Warning on Every Upload */}
          <div className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-3.5 flex items-start gap-2.5 text-xs text-amber-950 shadow-sm">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-display text-xs sm:text-sm font-extrabold text-amber-950">
                {ORIGINAL_UPLOAD_WARNING}
              </div>
              <p className="text-[11px] text-amber-900 mt-0.5">
                Auto Copyright Shield active hai: WhatsApp, YouTube, Movie, Song ya kisi aur ka copy kiya content automatically reject ho jayega. Har user upload pehle Admin Approval ke liye jata hai.
              </p>
            </div>
          </div>

          {copyrightError && (
            <div className="rounded-2xl bg-red-700 border-2 border-red-900 text-white p-4 text-xs sm:text-sm font-bold flex items-start gap-2.5 shadow-md">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-display text-sm sm:text-base font-extrabold">
                  {copyrightError.banner}
                </div>
                <div className="font-normal text-rose-100 mt-0.5">{copyrightError.reason}</div>
              </div>
            </div>
          )}

          {policyWarning && !copyrightError && (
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
              <span className="text-xs font-bold text-[#881337]">Channel:</span>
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

          {/* Format Selector: Full 16:9 vs Short 9:16 */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFormat('full')}
              className={`p-3 rounded-2xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                format === 'full'
                  ? 'bg-[#E11D48] text-white border-[#BE123C] shadow-sm'
                  : 'bg-white text-[#4C0519] border-[#FECDD3] hover:bg-[#FFE4E8]'
              }`}
            >
              <Film className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold">Full Video (16:9)</div>
                <div className={`text-[11px] truncate ${format === 'full' ? 'text-rose-100' : 'text-[#881337]'}`}>
                  Landscape video
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormat('short')}
              className={`p-3 rounded-2xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                format === 'short'
                  ? 'bg-[#E11D48] text-white border-[#BE123C] shadow-sm'
                  : 'bg-white text-[#4C0519] border-[#FECDD3] hover:bg-[#FFE4E8]'
              }`}
            >
              <Clapperboard className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold">Short Video (9:16)</div>
                <div className={`text-[11px] truncate ${format === 'short' ? 'text-rose-100' : 'text-[#881337]'}`}>
                  Vertical Reel / Short
                </div>
              </div>
            </button>
          </div>

          {/* 2 Direct Source Tabs: Upload from Mobile (Default) | Record Video */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FFE4E8] border border-[#FECDD3]">
            <button
              type="button"
              onClick={() => {
                stopCameraStream(true);
                setSourceMode('upload');
              }}
              className={`min-h-[44px] py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sourceMode === 'upload'
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'text-[#881337] hover:bg-[#FECDD3]/60'
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Upload from Mobile</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('camera')}
              className={`min-h-[44px] py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sourceMode === 'camera'
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'text-[#881337] hover:bg-[#FECDD3]/60'
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Record Video</span>
            </button>
          </div>

          {/* SOURCE PANEL 1: LARGE CAMERA + FRONT/BACK SWITCH + FULL-SCREEN MODE */}
          {sourceMode === 'camera' && (
            <div className="rounded-2xl bg-[#1F060E] p-3.5 text-white space-y-3">
              {/* Explicit Front vs Back Camera Selector Always Available */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => switchCameraFacing('user')}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      facingMode === 'user'
                        ? 'bg-[#E11D48] text-white'
                        : 'text-rose-100 hover:bg-white/10'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Front Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchCameraFacing('environment')}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      facingMode === 'environment'
                        ? 'bg-[#E11D48] text-white'
                        : 'text-rose-100 hover:bg-white/10'
                    }`}
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                    <span>Back Camera</span>
                  </button>
                </div>

                {cameraActive && (
                  <button
                    type="button"
                    onClick={() => setCameraFullscreen(true)}
                    className="min-h-[38px] px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Bada Camera</span>
                  </button>
                )}
              </div>

              {/* Large Inline Camera / Recorded Video Viewport */}
              <div
                className={`relative w-full ${
                  format === 'short'
                    ? 'min-h-[420px] max-w-[340px] mx-auto aspect-[9/16]'
                    : 'min-h-[260px] sm:min-h-[360px] aspect-video'
                } rounded-2xl overflow-hidden bg-black flex items-center justify-center`}
              >
                {cameraActive && !cameraFullscreen ? (
                  <video
                    ref={liveVideoRef}
                    muted
                    playsInline
                    autoPlay
                    style={{
                      filter: getFilterCss(
                        editConfig.filter,
                        editConfig.brightness ?? 100,
                        editConfig.contrast ?? 100,
                        editConfig.saturation ?? 100
                      ),
                    }}
                    className={`w-full h-full object-cover ${
                      facingMode === 'user' ? 'scale-x-[-1]' : ''
                    }`}
                  />
                ) : videoFileUrl ? (
                  <video
                    ref={previewVideoRef}
                    src={videoFileUrl}
                    controls
                    playsInline
                    style={{
                      filter: getFilterCss(
                        editConfig.filter,
                        editConfig.brightness ?? 100,
                        editConfig.contrast ?? 100,
                        editConfig.saturation ?? 100
                      ),
                    }}
                    onLoadedMetadata={(e) => {
                      const dur = e.currentTarget.duration;
                      if (Number.isFinite(dur) && dur > 0) {
                        setVideoDuration(dur);
                      }
                    }}
                    onPlay={() => {
                      setIsPreviewPlaying(true);
                      if (audioTrackRef.current && audioFileUrl) {
                        audioTrackRef.current.currentTime = Math.max(
                          0,
                          editConfig.audioOffset +
                            Math.max(0, (previewVideoRef.current?.currentTime ?? 0) - editConfig.trimStart)
                        );
                        audioTrackRef.current.play().catch(() => {});
                      }
                    }}
                    onPause={() => {
                      setIsPreviewPlaying(false);
                      audioTrackRef.current?.pause();
                    }}
                    onTimeUpdate={handlePreviewTimeUpdate}
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => openNativeMobileCamera(facingMode)}
                    className="w-full h-full flex flex-col items-center justify-center text-center p-5 space-y-3 hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <span className="w-16 h-16 rounded-full bg-[#E11D48] text-white flex items-center justify-center shadow-[0_0_28px_rgba(225,29,72,0.65)]">
                      <Camera className="w-8 h-8" />
                    </span>
                    <div className="space-y-1">
                      <p className="text-base font-extrabold text-white">
                        Mobile {facingMode === 'user' ? 'Front' : 'Back'} Camera Direct Kholein
                      </p>
                      <p className="text-xs text-rose-200 max-w-xs mx-auto">
                        Yahan tap karte hi aapke phone ka real camera seedha full-screen khul jayega
                      </p>
                    </div>
                  </button>
                )}

                {isRecording && !cameraFullscreen && (
                  <div className="absolute top-3 left-3 px-3 py-1 rounded-xl bg-[#E11D48] text-white font-mono-num text-xs font-extrabold shadow">
                    REC · {formatTimecode(recordSeconds)}
                  </div>
                )}
              </div>

              {/* Hidden Direct Native Mobile Camera & Gallery Inputs */}
              <input
                ref={nativeBackCameraRef}
                type="file"
                accept="video/*"
                capture="environment"
                onChange={handleVideoFileChange}
                className="hidden"
              />
              <input
                ref={nativeFrontCameraRef}
                type="file"
                accept="video/*"
                capture="user"
                onChange={handleVideoFileChange}
                className="hidden"
              />
              <input
                ref={mobileVideoPickerRef}
                type="file"
                accept="video/*"
                onChange={handleVideoFileChange}
                className="hidden"
              />

              {/* Camera Action Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {!cameraActive ? (
                  <>
                    <button
                      type="button"
                      onClick={() => mobileVideoPickerRef.current?.click()}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Upload Video from Mobile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNativeMobileCamera('environment')}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <SwitchCamera className="w-4 h-4" />
                      <span>Back Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNativeMobileCamera('user')}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Front Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode, true)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                      <span>In-App Recorder</span>
                    </button>
                  </>
                ) : (
                  <>
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={startRecording}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                        <span>Start Recording</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white text-[#881337] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-4 h-4 fill-[#E11D48] text-[#E11D48]" />
                        <span>Stop ({formatTimecode(recordSeconds)})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={toggleMic}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        micEnabled ? 'bg-white/15 text-white' : 'bg-rose-900 text-rose-200'
                      }`}
                    >
                      {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                      <span>{micEnabled ? 'Mic On' : 'Mic Off'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={flipCamera}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Flip Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => stopCameraStream(true)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-rose-200 text-xs font-bold cursor-pointer"
                    >
                      Close
                    </button>
                  </>
                )}
              </div>

              {cameraStatus && (
                <p className="text-xs text-rose-200 text-center">{cameraStatus}</p>
              )}
            </div>
          )}

          {/* SOURCE PANEL 2: DIRECT PHONE GALLERY VIDEO + AUDIO PICKER */}
          {sourceMode === 'upload' && (
            <div className="space-y-3">
              {/* Primary Prominent Phone Gallery Video Button */}
              <label className="min-h-[144px] flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#E11D48] bg-white hover:bg-[#FFF1F2] transition-colors cursor-pointer text-center shadow-sm">
                <span className="w-14 h-14 rounded-full bg-[#E11D48] text-white flex items-center justify-center shadow-md">
                  <Film className="w-7 h-7" />
                </span>
                <span className="text-sm sm:text-base font-extrabold text-[#4C0519]">
                  {fileName ? `Selected: ${fileName}` : 'Upload Video from Mobile Gallery'}
                </span>
                <span className="text-xs text-[#881337]">
                  Tap to choose a video directly from your mobile · Max {MAX_VIDEO_UPLOAD_MB} MB
                </span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleVideoFileChange}
                  className="hidden"
                />
              </label>

              {/* Live Video File Size & Limit Meter */}
              {videoBlob && (
                (() => {
                  const sizeBytes = videoBlob.size;
                  const sizeLabel = formatFileSize(sizeBytes);
                  const pct = Math.min(100, Math.round((sizeBytes / MAX_VIDEO_UPLOAD_BYTES) * 100));
                  const tooBig = sizeBytes > MAX_VIDEO_UPLOAD_BYTES;
                  return (
                    <div
                      className={`rounded-2xl border p-3.5 space-y-2 ${
                        tooBig
                          ? 'bg-red-50 border-red-300 text-red-900'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-extrabold">
                        <span>
                          Video Size: <span className="font-mono-num">{sizeLabel}</span> / {MAX_VIDEO_UPLOAD_MB} MB
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                            tooBig ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {tooBig
                            ? 'Limit se bada hai'
                            : videoDuration > 0
                              ? `${formatTimecode(videoDuration)} · Ready ✓`
                              : 'Upload Ready ✓'}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-black/10 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            tooBig ? 'bg-red-600' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${Math.max(3, pct)}%` }}
                        />
                      </div>
                      {tooBig && (
                        <p className="text-[11px] font-bold text-red-700">
                          Ye video {MAX_VIDEO_UPLOAD_MB} MB se bada hai. Isko chhota ya thoda compress karke upload karein.
                        </p>
                      )}
                    </div>
                  );
                })()
              )}

              {/* Optional Audio / Song / Bhajan File */}
              <label className="min-h-[72px] flex items-center justify-center gap-2.5 p-3.5 rounded-2xl border border-dashed border-[#FDA4AF] bg-white hover:bg-[#FFF1F2] transition-colors cursor-pointer text-center">
                <Music className="w-5 h-5 text-[#E11D48] shrink-0" />
                <div className="text-left">
                  <div className="text-xs sm:text-sm font-extrabold text-[#4C0519]">
                    {audioFileName ? `Audio: ${audioFileName}` : 'Optional: Phone se Song / Audio Jodein (MP3)'}
                  </div>
                  <div className="text-[11px] text-[#881337]">
                    Video ke saath background music ya bhajan mix karein
                  </div>
                </div>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioFileChange}
                  className="hidden"
                />
              </label>

              {/* Uploaded Video Preview Player */}
              {videoFileUrl && (
                <div className="relative rounded-2xl overflow-hidden bg-black border border-[#FECDD3]">
                  <video
                    ref={previewVideoRef}
                    src={videoFileUrl}
                    controls
                    playsInline
                    style={{
                      filter: getFilterCss(
                        editConfig.filter,
                        editConfig.brightness ?? 100,
                        editConfig.contrast ?? 100,
                        editConfig.saturation ?? 100
                      ),
                    }}
                    onLoadedMetadata={(e) => {
                      const dur = e.currentTarget.duration;
                      if (Number.isFinite(dur) && dur > 0) setVideoDuration(dur);
                    }}
                    onPlay={() => {
                      setIsPreviewPlaying(true);
                      if (audioTrackRef.current && audioFileUrl) {
                        audioTrackRef.current.currentTime = Math.max(
                          0,
                          editConfig.audioOffset +
                            Math.max(0, (previewVideoRef.current?.currentTime ?? 0) - editConfig.trimStart)
                        );
                        audioTrackRef.current.play().catch(() => {});
                      }
                    }}
                    onPause={() => {
                      setIsPreviewPlaying(false);
                      audioTrackRef.current?.pause();
                    }}
                    onTimeUpdate={handlePreviewTimeUpdate}
                    className={`w-full ${
                      editConfig.aspectRatio === '1:1'
                        ? 'aspect-square max-h-[420px]'
                        : editConfig.aspectRatio === '9:16' || format === 'short'
                          ? 'aspect-[9/16] max-h-[420px] mx-auto'
                          : 'aspect-video'
                    } object-contain bg-black`}
                  />
                  {editConfig.textOverlay?.trim() && (
                    <div
                      className={`pointer-events-none absolute left-4 right-4 text-center font-display font-extrabold text-lg sm:text-xl drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                        editConfig.textOverlayPos === 'top'
                          ? 'top-4'
                          : editConfig.textOverlayPos === 'center'
                            ? 'top-1/2 -translate-y-1/2'
                            : 'bottom-12'
                      }`}
                      style={{ color: editConfig.textOverlayColor || '#FFFFFF' }}
                    >
                      {editConfig.textOverlay}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* AUDIO TRACK BAR (Add Music / Record Voiceover) */}
          <div className="rounded-2xl bg-white border border-[#FECDD3] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Music className="w-4 h-4 text-[#E11D48]" />
                  <span className="text-xs font-extrabold text-[#4C0519]">
                    Audio / Music / Voiceover Track
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#881337] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{audioFileUrl ? 'Change Audio' : 'Upload Audio'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleAudioFileChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleToggleVoiceoverRecord()}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                      isRecordingAudio
                        ? 'bg-red-700 text-white'
                        : 'bg-[#4C0519] text-white hover:bg-[#881337]'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>
                      {isRecordingAudio
                        ? `Stop Mic (${formatTimecode(audioRecSeconds)})`
                        : 'Record Audio'}
                    </span>
                  </button>
                </div>
              </div>

              {audioFileUrl ? (
                <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#4C0519] truncate">
                      {audioFileName || 'Audio Track'}
                    </div>
                    <audio
                      ref={audioTrackRef}
                      src={audioFileUrl}
                      controls
                      className="w-full h-8 mt-1"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleDeleteCurrentAudio}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Audio</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-[#881337]">
                  Video ke saath gaana/bhajan ya voiceover jodne ke liye Audio upload ya record karein.
                </p>
              )}
          </div>

          {/* COPYRIGHT-FREE CELEBRATION SONGS GALLERY (Birthday, Anniversary, New Year, Happy Marriage) */}
          <CelebrationSongsGallery
            selectedSoundId={selectedFreeSound?.id ?? null}
            onSelectSong={handleSelectFreeSound}
            onOpenFullLibrary={() => setSoundModalOpen(true)}
          />

          {/* BAD VIDEO? QUICK EDIT / RETAKE / DELETE ACTION BAR */}
          {(videoFileUrl || audioFileUrl) && (
            <div className="rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-[#4C0519]">
                  Video / Audio Ready — Edit ya Delete Karein:
                </span>
                {videoDuration > 0 && (
                  <span className="font-mono-num font-bold text-[#881337]">
                    {formatTimecode(effectiveDuration)} · {editConfig.speed}x
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={handleToggleSyncedPreview}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isPreviewPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPreviewPlaying ? 'Pause' : 'Play Mix'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorOpen((o) => !o)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                    editorOpen
                      ? 'bg-[#E11D48] text-white'
                      : 'bg-white border border-[#FDA4AF] text-[#4C0519]'
                  }`}
                >
                  <Scissors className="w-4 h-4" />
                  <span>{editorOpen ? 'Close Editor' : 'Edit Video/Audio'}</span>
                </button>

                {videoFileUrl && (
                  <button
                    type="button"
                    onClick={handleRetakeVideo}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Retake</span>
                  </button>
                )}

                {videoFileUrl && (
                  <button
                    type="button"
                    onClick={handleDeleteCurrentVideo}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Video</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* VIDEO & AUDIO EDITOR STUDIO (Trim, Speed, Filters, Volume Mixer) */}
          {editorOpen && (videoFileUrl || audioFileUrl) && (
            <div className="rounded-2xl bg-white border border-[#FDA4AF] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#E11D48]" />
                  <h2 className="font-display text-sm font-extrabold text-[#4C0519]">
                    Video &amp; Audio Editor
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEditConfig(DEFAULT_EDIT_CONFIG)}
                  className="text-xs font-bold text-[#881337] hover:text-[#E11D48] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {/* 1. Trim Start & End */}
              {videoFileUrl && videoDuration > 1 && (
                <div className="space-y-2 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#4C0519]">
                    <span className="flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5 text-[#E11D48]" />
                      <span>Video Trim (Cut Karein)</span>
                    </span>
                    <span className="font-mono-num text-[#881337]">
                      {formatTimecode(Math.round(editConfig.trimStart))} –{' '}
                      {formatTimecode(
                        Math.round(
                          editConfig.trimEnd > editConfig.trimStart
                            ? editConfig.trimEnd
                            : videoDuration
                        )
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="text-[11px] font-bold text-[#881337] space-y-1">
                      <span>Start ({Math.round(editConfig.trimStart)}s)</span>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, Math.floor(videoDuration - 1))}
                        step={0.5}
                        value={editConfig.trimStart}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setEditConfig((prev) => ({
                            ...prev,
                            trimStart: val,
                            trimEnd:
                              prev.trimEnd > 0 && prev.trimEnd <= val + 1
                                ? Math.min(videoDuration, val + 1)
                                : prev.trimEnd,
                          }));
                          if (previewVideoRef.current) {
                            previewVideoRef.current.currentTime = val;
                          }
                        }}
                        className="w-full accent-[#E11D48]"
                      />
                    </label>
                    <label className="text-[11px] font-bold text-[#881337] space-y-1">
                      <span>
                        End (
                        {Math.round(
                          editConfig.trimEnd > editConfig.trimStart
                            ? editConfig.trimEnd
                            : videoDuration
                        )}
                        s)
                      </span>
                      <input
                        type="range"
                        min={Math.min(videoDuration, editConfig.trimStart + 1)}
                        max={Math.ceil(videoDuration)}
                        step={0.5}
                        value={
                          editConfig.trimEnd > editConfig.trimStart
                            ? editConfig.trimEnd
                            : videoDuration
                        }
                        onChange={(e) =>
                          setEditConfig((prev) => ({
                            ...prev,
                            trimEnd: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#E11D48]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* 2. Speed Control */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#881337]">
                  Playback Speed (Slow / Fast Motion)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setEditConfig((prev) => ({ ...prev, speed: sp }))}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-mono-num font-extrabold cursor-pointer ${
                        editConfig.speed === sp
                          ? 'bg-[#E11D48] text-white'
                          : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#4C0519]'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Video Color Filters + Fine Tuning (Brightness / Contrast / Saturation) */}
              {videoFileUrl && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-[#881337]">
                      Video Color Filter
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {FILTER_PRESETS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setEditConfig((prev) => ({ ...prev, filter: f.id }))}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-extrabold cursor-pointer ${
                            editConfig.filter === f.id
                              ? 'bg-[#4C0519] text-white'
                              : 'bg-[#FFF5F7] border border-[#FECDD3] text-[#881337]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
                    <label className="text-[11px] font-bold text-[#881337] space-y-1">
                      <span>Brightness ({editConfig.brightness ?? 100}%)</span>
                      <input
                        type="range"
                        min={60}
                        max={140}
                        step={2}
                        value={editConfig.brightness ?? 100}
                        onChange={(e) =>
                          setEditConfig((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                        }
                        className="w-full accent-[#E11D48]"
                      />
                    </label>
                    <label className="text-[11px] font-bold text-[#881337] space-y-1">
                      <span>Contrast ({editConfig.contrast ?? 100}%)</span>
                      <input
                        type="range"
                        min={60}
                        max={150}
                        step={2}
                        value={editConfig.contrast ?? 100}
                        onChange={(e) =>
                          setEditConfig((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                        }
                        className="w-full accent-[#E11D48]"
                      />
                    </label>
                    <label className="text-[11px] font-bold text-[#881337] space-y-1">
                      <span>Saturation ({editConfig.saturation ?? 100}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={180}
                        step={5}
                        value={editConfig.saturation ?? 100}
                        onChange={(e) =>
                          setEditConfig((prev) => ({ ...prev, saturation: Number(e.target.value) }))
                        }
                        className="w-full accent-[#E11D48]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* 4. Aspect Ratio + Text Overlay Studio */}
              <div className="rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#4C0519] flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-[#E11D48]" />
                    <span>Frame Ratio &amp; Text Title Overlay</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {(['9:16', '16:9', '1:1'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => {
                          setEditConfig((prev) => ({ ...prev, aspectRatio: ratio }));
                          setFormat(ratio === '16:9' ? 'full' : 'short');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                          (editConfig.aspectRatio ?? '9:16') === ratio
                            ? 'bg-[#E11D48] text-white'
                            : 'bg-white border border-[#FDA4AF] text-[#4C0519]'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={60}
                  value={editConfig.textOverlay ?? ''}
                  onChange={(e) =>
                    setEditConfig((prev) => ({ ...prev, textOverlay: e.target.value }))
                  }
                  placeholder="Video / Audio Cover par likhne ke liye text (Optional)..."
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-semibold text-[#4C0519]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {TEXT_OVERLAY_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setEditConfig((prev) => ({ ...prev, textOverlayColor: c.hex }))
                        }
                        title={c.label}
                        style={{ backgroundColor: c.hex }}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          (editConfig.textOverlayColor ?? '#FFFFFF') === c.hex
                            ? 'border-[#4C0519] scale-110'
                            : 'border-white shadow'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {(['top', 'center', 'bottom'] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() =>
                          setEditConfig((prev) => ({ ...prev, textOverlayPos: pos }))
                        }
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase cursor-pointer ${
                          (editConfig.textOverlayPos ?? 'bottom') === pos
                            ? 'bg-[#4C0519] text-white'
                            : 'bg-white border border-[#FECDD3] text-[#881337]'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Cover Design Download + Free Music Picker */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDownloadCoverPng}
                    className="h-9 px-3 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Cover PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoundModalOpen(true)}
                    className="h-9 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>Free Dhun / Music Download</span>
                  </button>
                </div>
              </div>

              {/* 5. Audio Studio Presets & Volume Mixer */}
              <div className="space-y-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#4C0519] flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-[#E11D48]" />
                    <span>Audio Studio Preset &amp; Fade</span>
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#4C0519] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editConfig.audioFade)}
                      onChange={(e) =>
                        setEditConfig((prev) => ({ ...prev, audioFade: e.target.checked }))
                      }
                      className="accent-[#E11D48]"
                    />
                    <span>Smooth Fade In/Out</span>
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {AUDIO_EQ_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setEditConfig((prev) => ({ ...prev, audioPreset: preset.id }))
                      }
                      title={preset.desc}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                        (editConfig.audioPreset ?? 'normal') === preset.id
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white border border-[#FECDD3] text-[#4C0519]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {videoFileUrl && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#4C0519]">
                        <span>Video Original Sound</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditConfig((prev) => ({ ...prev, videoMuted: !prev.videoMuted }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#E11D48] cursor-pointer"
                        >
                          {editConfig.videoMuted ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5" />
                              <span>Muted</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>{Math.round(editConfig.videoVolume * 100)}%</span>
                            </>
                          )}
                        </button>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={editConfig.videoMuted ? 0 : editConfig.videoVolume}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setEditConfig((prev) => ({
                            ...prev,
                            videoVolume: v,
                            videoMuted: v === 0,
                          }));
                        }}
                        className="w-full accent-[#E11D48]"
                      />
                    </div>
                  )}

                  {audioFileUrl && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#4C0519]">
                        <span>Added Audio Volume</span>
                        <span className="font-mono-num text-[#881337]">
                          {Math.round(editConfig.audioVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={editConfig.audioVolume}
                        onChange={(e) =>
                          setEditConfig((prev) => ({
                            ...prev,
                            audioVolume: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#E11D48]"
                      />
                      <label className="block text-[11px] font-bold text-[#881337]">
                        Audio Start Offset ({editConfig.audioOffset}s)
                        <input
                          type="range"
                          min={0}
                          max={60}
                          step={1}
                          value={editConfig.audioOffset}
                          onChange={(e) =>
                            setEditConfig((prev) => ({
                              ...prev,
                              audioOffset: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#4C0519] mt-1"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Mandatory Publish Metadata (Dual Language · Global World Ready) */}
          <div className="space-y-3">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-bold text-emerald-900">
              🌐 Dual Language (हिन्दी + English) · 100% Copyright-Free Global Upload — आपका वीडियो पूरी दुनिया में साफ़ दिखे, इसके लिए टाइटल और विवरण सरल और दोहरी भाषा में लिखें।
            </div>
            <div>
              <label htmlFor="video-title" className="block text-xs font-bold text-[#881337] mb-1">
                Video Title · वीडियो टाइटल (Hindi + English) *
              </label>
              <input
                id="video-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="जैसे / e.g. गाँव का सुंदर नज़ारा · Beautiful Village Morning"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="video-category" className="block text-xs font-bold text-[#881337] mb-1">
                  Video Category · श्रेणी (Zaruri) *
                </label>
                <select
                  id="video-category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                >
                  <option value="">Select category / श्रेणी चुनें...</option>
                  {VIDEO_CATEGORIES.filter((c) => c !== 'All' && c !== 'My Uploads').map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="creator-age" className="block text-xs font-bold text-[#881337] mb-1">
                  Creator Age · उम्र (Zaruri) *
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
                Description &amp; Hashtags · विवरण (Hindi + English) *
              </label>
              <textarea
                id="video-caption"
                rows={2}
                required
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="वीडियो के बारे में हिन्दी और English में लिखें / Write description in Dual Language..."
                className="w-full p-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
            </div>

            {/* Language + Global Location (India & Foreign Countries!) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="upload-language" className="block text-xs font-bold text-[#881337] mb-1 flex items-center gap-1">
                  <Languages className="w-3.5 h-3.5 text-[#E11D48]" />
                  <span>Language / भाषा *</span>
                </label>
                <select
                  id="upload-language"
                  required
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                >
                  {UPLOAD_LANGUAGES.map((langOpt) => (
                    <option key={langOpt} value={langOpt}>
                      {langOpt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="upload-country" className="block text-xs font-bold text-[#881337] mb-1 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-[#E11D48]" />
                  <span>Country / देश *</span>
                </label>
                <select
                  id="upload-country"
                  required
                  value={country}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    setCountry(nextCountry);
                    if (nextCountry === 'India' && !INDIA_STATES.includes(stateName as (typeof INDIA_STATES)[number])) {
                      setStateName('Jharkhand');
                    } else if (nextCountry !== 'India' && INDIA_STATES.includes(stateName as (typeof INDIA_STATES)[number])) {
                      setStateName('');
                    }
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c === 'India' ? '🇮🇳 India' : `🌍 ${c}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="upload-state" className="block text-xs font-bold text-[#881337] mb-1">
                  {country === 'India' ? 'State / राज्य *' : 'State / Province *'}
                </label>
                {country === 'India' ? (
                  <select
                    id="upload-state"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm font-semibold text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                  >
                    {INDIA_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="upload-state"
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Dubai / Texas / London"
                    className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                  />
                )}
              </div>

              <div>
                <label htmlFor="upload-city" className="block text-xs font-bold text-[#881337] mb-1">
                  City / शहर *
                </label>
                <input
                  id="upload-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={country === 'India' ? 'e.g. Ranchi' : 'e.g. New York / Dubai'}
                  className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                />
              </div>
            </div>
          </div>

          {/* Mandatory Original Content Checkbox */}
          <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-white border border-[#FDA4AF] cursor-pointer">
            <input
              type="checkbox"
              checked={originalConfirmed}
              onChange={(e) => setOriginalConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#E11D48] shrink-0"
            />
            <span className="text-xs font-semibold text-[#4C0519]">
              <strong>{ORIGINAL_UPLOAD_WARNING}</strong> — Main confirm karta/karti hoon ki yeh mera apna 100% Original video/audio hai (WhatsApp, YouTube, Movie ya Song se copy nahi hai).
            </span>
          </label>

          {error && (
            <div className="rounded-xl bg-red-700 text-white px-3.5 py-2.5 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Save Draft (Later Upload) + Instant Now Upload CTA Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleSaveDraft()}
              className="w-full h-12 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white font-display font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Draft (Later Upload)</span>
            </button>

            <button
              type="submit"
              disabled={isPublishing}
              className="w-full h-12 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-white font-display font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>
                {isPublishing
                  ? 'Uploading...'
                  : !videoFileUrl && audioFileUrl
                    ? 'Now Upload Audio'
                    : `Now Upload ${format === 'short' ? '9:16 Short' : '16:9 Video'}`}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Copyright-Free Add Sound Modal (For You | Saved | Trending Free Sounds) */}
      <FreeSoundLibraryModal
        open={soundModalOpen}
        selectedSoundId={selectedFreeSound?.id ?? null}
        onClose={() => setSoundModalOpen(false)}
        onSelectSound={handleSelectFreeSound}
      />
    </>
  );
}
