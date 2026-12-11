import {
  AlertTriangle,
  Camera,
  Check,
  Clapperboard,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Link2,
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
  Sliders,
  Square,
  SwitchCamera,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ASSET_IMAGES,
  checkContentSafety,
  extractYouTubeId,
  formatTimecode,
  VIDEO_CATEGORIES,
} from '../data/initialData';
import {
  CreatorDraft,
  DEFAULT_EDIT_CONFIG,
  deleteCreatorDraft,
  loadAllCreatorDrafts,
  saveCreatorDraft,
  VideoEditConfig,
} from '../services/draftStorage';
import { CreatorChannel, VideoFormat, VideoItem } from '../types';

interface CreateViewProps {
  userChannels: CreatorChannel[];
  activeChannelId: string;
  onSelectChannel: (id: string) => void;
  onGoCreateChannel: () => void;
  onPublish: (video: VideoItem, mediaBlob?: Blob | null) => void;
  onPolicyViolation: (channelHandle: string, reason: string) => void;
}

const COVER_OPTIONS = [
  { label: 'Village Sunset', url: ASSET_IMAGES.villageDance, tone: 'sunset' as const },
  { label: 'Monsoon Farm', url: ASSET_IMAGES.monsoonFarming, tone: 'monsoon' as const },
  { label: 'Clay Chulha', url: ASSET_IMAGES.villageKitchen, tone: 'hearth' as const },
  { label: 'River Bansuri', url: ASSET_IMAGES.templeFlute, tone: 'river' as const },
  { label: 'Courtyard Cricket', url: ASSET_IMAGES.cricketGully, tone: 'courtyard' as const },
];

const FILTER_PRESETS: Array<{
  id: VideoEditConfig['filter'];
  label: string;
  css: string;
}> = [
  { id: 'none', label: 'Normal', css: 'none' },
  { id: 'warm', label: 'Warm', css: 'sepia(0.28) saturate(1.35) brightness(1.04)' },
  { id: 'vivid', label: 'Vivid', css: 'contrast(1.16) saturate(1.45)' },
  { id: 'bright', label: 'Bright', css: 'brightness(1.18) contrast(1.06)' },
  { id: 'bw', label: 'B&W', css: 'grayscale(1) contrast(1.12)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.45) contrast(0.95) brightness(1.02)' },
];

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

type SourceMode = 'camera' | 'upload' | 'youtube';

function getFilterCss(filter: VideoEditConfig['filter']): string {
  return FILTER_PRESETS.find((f) => f.id === filter)?.css ?? 'none';
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Image read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(reader.result as string);
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function CreateView({
  userChannels,
  activeChannelId,
  onSelectChannel,
  onGoCreateChannel,
  onPublish,
  onPolicyViolation,
}: CreateViewProps) {
  const [sourceMode, setSourceMode] = useState<SourceMode>('youtube');
  const [format, setFormat] = useState<VideoFormat>('full');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<string>('Village Life');
  const [creatorAge, setCreatorAge] = useState<string>('21');
  const [city, setCity] = useState<string>('Kaua Kol');
  const [stateName, setStateName] = useState<string>('Bihar');
  const [country, setCountry] = useState<string>('India');
  const [coverIdx, setCoverIdx] = useState(0);
  const [customThumbnail, setCustomThumbnail] = useState<string | null>(null);

  // Media Blobs + Object URLs
  const [videoFileUrl, setVideoFileUrl] = useState<string | undefined>(undefined);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);

  // Audio Track (Upload MP3/WAV or Record Voiceover)
  const [audioFileUrl, setAudioFileUrl] = useState<string | undefined>(undefined);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioRecSeconds, setAudioRecSeconds] = useState(0);

  // Video & Audio Edit Settings
  const [editorOpen, setEditorOpen] = useState(false);
  const [editConfig, setEditConfig] = useState<VideoEditConfig>(DEFAULT_EDIT_CONFIG);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);

  // Saved Drafts (Baad Me Upload)
  const [drafts, setDrafts] = useState<CreatorDraft[]>([]);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [thumbnailUrlInput, setThumbnailUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [policyWarning, setPolicyWarning] = useState<string | null>(null);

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
  const nativeBackCameraRef = useRef<HTMLInputElement | null>(null);
  const nativeFrontCameraRef = useRef<HTMLInputElement | null>(null);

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

  const stopCameraStream = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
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

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    if (!isRecordingAudio) return;
    const id = window.setInterval(() => setAudioRecSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecordingAudio]);

  useEffect(() => {
    recordSecondsRef.current = recordSeconds;
  }, [recordSeconds]);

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
    }
    const a = audioTrackRef.current;
    if (a) {
      a.playbackRate = editConfig.speed;
      a.volume = editConfig.audioVolume;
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
    if (!streamRef.current) return;
    chunksRef.current = [];
    setRecordSeconds(0);
    recordSecondsRef.current = 0;

    // If user uploaded background music/audio, start playing it from offset during recording
    if (audioTrackRef.current && audioFileUrl) {
      audioTrackRef.current.currentTime = editConfig.audioOffset;
      audioTrackRef.current.play().catch(() => {});
    }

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
        if (audioTrackRef.current) {
          audioTrackRef.current.pause();
        }
        const blob = new Blob(chunksRef.current, {
          type: mimeType || 'video/webm',
        });
        const url = URL.createObjectURL(blob);
        setVideoBlob(blob);
        setVideoFileUrl(url);
        setVideoDuration(Math.max(1, recordSecondsRef.current));
        setEditConfig((prev) => ({
          ...prev,
          trimStart: 0,
          trimEnd: 0,
        }));
        setFileName(`Camera_${facingMode === 'user' ? 'Front' : 'Back'}_${formatTimecode(recordSecondsRef.current)}.webm`);
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setCameraActive(false);
        setCameraFullscreen(false);
        setCameraStatus('Video ban gaya! Aap ise Edit, Delete, Save Draft ya Publish kar sakte hain.');
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setCameraStatus(
        'Live recording is browser me supported nahi hai. Niche "Phone Front / Back Camera" button use karein.'
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (audioTrackRef.current) {
      audioTrackRef.current.pause();
    }
    setIsRecording(false);
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideoMime =
      file.type.startsWith('video/') ||
      !file.type ||
      file.type === 'application/octet-stream' ||
      /\.(mp4|webm|mov|m4v|3gp|mkv|avi|ogg)$/i.test(file.name);
    if (!isVideoMime) {
      setError('Please select a valid video file (MP4, WebM, MOV).');
      return;
    }
    setError(null);
    stopCameraStream();
    const url = URL.createObjectURL(file);
    setVideoBlob(file);
    setVideoFileUrl(url);
    setFileName(file.name || `Camera_Video_${Date.now()}.mp4`);
    setEditConfig((prev) => ({ ...prev, trimStart: 0, trimEnd: 0 }));
    if (!title.trim()) {
      const cleanName = (file.name || '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleanName || `My Video (${new Date().toLocaleDateString('en-IN')})`);
    }
    flashNotice('Video load ho gaya! Edit, Thumbnail lagayein ya Save/Publish karein.');
    e.target.value = '';
  };

  const handleAudioFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAudioMime =
      file.type.startsWith('audio/') ||
      !file.type ||
      file.type === 'application/octet-stream' ||
      /\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i.test(file.name);
    if (!isAudioMime) {
      setError('Please select a valid audio file (MP3, WAV, M4A, OGG).');
      return;
    }
    setError(null);
    const url = URL.createObjectURL(file);
    setAudioBlob(file);
    setAudioFileUrl(url);
    setAudioFileName(file.name || `Audio_${Date.now()}.mp3`);
    setEditConfig((prev) => ({ ...prev, audioOffset: 0 }));
    if (!title.trim() && !videoFileUrl) {
      const cleanName = (file.name || '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleanName || `My Audio (${new Date().toLocaleDateString('en-IN')})`);
    }
    flashNotice(`Audio "${file.name}" add ho gaya!`);
    e.target.value = '';
  };

  const handleToggleVoiceoverRecord = async () => {
    if (isRecordingAudio) {
      stopVoiceoverRecorder();
      return;
    }
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Live mic recording unavailable. Please upload an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];
      setAudioRecSeconds(0);
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioFileUrl(url);
        setAudioFileName(`Voiceover_${formatTimecode(Math.max(1, audioRecSeconds))}.webm`);
        if (audioStreamRef.current) {
          audioStreamRef.current.getTracks().forEach((t) => t.stop());
          audioStreamRef.current = null;
        }
        setIsRecordingAudio(false);
        flashNotice('Voiceover audio record ho gaya!');
      };
      audioRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAudio(true);
    } catch {
      setError('Microphone permission allow karein ya audio file upload karein.');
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

  // Thumbnail Upload & Capture Frame from Video
  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Thumbnail ke liye valid photo (JPG, PNG, WebP) chunein.');
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setCustomThumbnail(dataUrl);
      flashNotice('Custom Thumbnail set ho gaya!');
    } catch {
      setError('Thumbnail photo load nahi ho payi.');
    }
    e.target.value = '';
  };

  const handleCaptureVideoFrame = () => {
    const v = previewVideoRef.current;
    if (!v || v.readyState < 2) {
      setError('Pehle video ko 1 second chalakar pause karein, phir Frame Capture karein.');
      return;
    }
    try {
      const w = Math.min(960, v.videoWidth || 640);
      const h = Math.round((w * (v.videoHeight || 360)) / (v.videoWidth || 640));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = getFilterCss(editConfig.filter);
      ctx.drawImage(v, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setCustomThumbnail(dataUrl);
      flashNotice('Video se Thumbnail frame capture ho gaya!');
    } catch {
      setError('Is video se frame capture nahi ho paya — Gallery se Thumbnail upload karein.');
    }
  };

  // Synced Preview Play/Pause respecting Trim + Added Audio
  const handleToggleSyncedPreview = () => {
    const v = previewVideoRef.current;
    const a = audioTrackRef.current;

    if (v) {
      if (v.paused) {
        const start = editConfig.trimStart;
        const end = editConfig.trimEnd > start ? editConfig.trimEnd : v.duration || Infinity;
        if (v.currentTime < start || v.currentTime >= end - 0.15) {
          v.currentTime = start;
        }
        v.playbackRate = editConfig.speed;
        v.volume = editConfig.videoMuted ? 0 : editConfig.videoVolume;
        v.muted = editConfig.videoMuted;
        v.play().catch(() => {});
        if (a && audioFileUrl) {
          a.currentTime = Math.max(0, editConfig.audioOffset + (v.currentTime - start));
          a.playbackRate = editConfig.speed;
          a.volume = editConfig.audioVolume;
          a.play().catch(() => {});
        }
        setIsPreviewPlaying(true);
      } else {
        v.pause();
        if (a) a.pause();
        setIsPreviewPlaying(false);
      }
      return;
    }

    // Audio-only preview
    if (a && audioFileUrl) {
      if (a.paused) {
        if (a.currentTime < editConfig.audioOffset) {
          a.currentTime = editConfig.audioOffset;
        }
        a.playbackRate = editConfig.speed;
        a.volume = editConfig.audioVolume;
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
    if (!videoBlob && !audioBlob && !title.trim() && !youtubeUrl.trim()) {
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
      title: title.trim() || fileName || audioFileName || 'Untitled Video Draft',
      caption: caption.trim(),
      category,
      creatorAge,
      city,
      stateName,
      country,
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
    setCoverIdx(draft.coverIdx);
    setCustomThumbnail(draft.customThumbnail ?? null);
    setEditConfig(draft.editConfig ?? DEFAULT_EDIT_CONFIG);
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

  const trimmedVideoLink = youtubeUrl.trim();
  const trimmedThumbLink = thumbnailUrlInput.trim();
  const parsedYouTubeId = extractYouTubeId(trimmedVideoLink);
  const isDirectVideoUrl =
    !parsedYouTubeId && /^https?:\/\/.+/i.test(trimmedVideoLink);
  const activeThumbPreview =
    (/^https?:\/\/.+/i.test(trimmedThumbLink) ? trimmedThumbLink : null) ??
    customThumbnail ??
    (sourceMode === 'youtube' && parsedYouTubeId
      ? `https://img.youtube.com/vi/${parsedYouTubeId}/hqdefault.jpg`
      : COVER_OPTIONS[coverIdx].url);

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

    if (!parsedYouTubeId && !isDirectVideoUrl) {
      setError(
        'Firestore me publish karne ke liye "Video URL / Link" tab me valid YouTube ya direct https://...mp4 link paste karein (Storage band hai).'
      );
      setSourceMode('youtube');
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

    stopCameraStream();
    stopVoiceoverRecorder();

    const cover = COVER_OPTIONS[coverIdx];
    const isShort = format === 'short';

    const newVideo: VideoItem = {
      id: `upload-${Date.now()}`,
      format,
      title: finalTitle,
      handle: activeChannel?.handle ?? '@darshandhana_you',
      channelName: activeChannel?.name ?? 'DarshanDhana Studio',
      subscribers: activeChannel?.subscribers ?? 120,
      caption: finalCaption,
      hashtags: ['#DarshanDhana', isShort ? '#shorts' : '#fullvideo'],
      category: finalCategory,
      durationSec: effectiveDuration,
      durationLabel: formatTimecode(effectiveDuration),
      views: 1,
      likes: 1,
      comments: [],
      thumbnail: /^https?:\/\/.+/i.test(trimmedThumbLink)
        ? trimmedThumbLink
        : parsedYouTubeId
          ? `https://img.youtube.com/vi/${parsedYouTubeId}/hqdefault.jpg`
          : cover.url,
      avatarBg: activeChannel?.avatarBg ?? '#E11D48',
      avatarInitials: activeChannel?.avatarInitials ?? 'DD',
      videoUrl: trimmedVideoLink || undefined,
      youtubeId: parsedYouTubeId ?? undefined,
      publishedAt: 'Just now',
      sceneTone: cover.tone,
      coinReward: isShort ? 10 : 20,
      moderationStatus: 'approved',
      creatorAge: parsedAge,
      city: finalCity,
      state: finalState,
      country: finalCountry,
    };

    if (activeDraftId) {
      const draftIdToRemove = activeDraftId;
      setActiveDraftId(null);
      void deleteCreatorDraft(draftIdToRemove)
        .then(() => refreshDrafts())
        .catch(() => {});
    }

    onPublish(newVideo, null);
  };

  return (
    <>
      {/* FULL-SCREEN LIVE CAMERA OVERLAY (Big Edge-to-Edge Camera with Front/Back Switch & Filters) */}
      {cameraActive && cameraFullscreen && (
        <div className="fixed inset-0 w-screen h-[100dvh] z-[9995] bg-black text-white flex flex-col overflow-hidden">
          {/* Live Edge-to-Edge Video Feed */}
          <video
            ref={liveVideoRef}
            muted
            playsInline
            autoPlay
            style={{ filter: getFilterCss(editConfig.filter) }}
            className={`absolute inset-0 w-full h-full object-cover ${
              facingMode === 'user' ? 'scale-x-[-1]' : ''
            }`}
          />

          {/* Top Controls Overlay */}
          <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-4 pb-3 bg-gradient-to-b from-black/75 via-black/35 to-transparent">
            <button
              type="button"
              onClick={() => setCameraFullscreen(false)}
              className="min-h-[44px] px-3.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Chhota Karein</span>
            </button>

            <div className="text-center">
              {isRecording ? (
                <div className="px-3.5 py-1.5 rounded-xl bg-[#E11D48] text-white font-mono-num text-xs font-extrabold shadow-lg">
                  REC · {formatTimecode(recordSeconds)}
                </div>
              ) : (
                <span className="px-3 py-1 rounded-xl bg-black/55 backdrop-blur-md text-xs font-bold text-white/95">
                  {facingMode === 'user' ? 'Front Camera' : 'Back Camera'} ·{' '}
                  {format === 'short' ? '9:16 Short' : '16:9 Full'}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={stopCameraStream}
              aria-label="Close camera"
              className="w-11 h-11 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Right Quick Bar: Front / Back Explicit Buttons + Mic */}
          <div className="relative z-10 ml-auto mr-3 my-auto flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => switchCameraFacing('user')}
              className={`min-h-[44px] px-3 rounded-xl backdrop-blur-md border text-[11px] font-extrabold flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                facingMode === 'user'
                  ? 'bg-[#E11D48] border-white text-white'
                  : 'bg-black/55 border-white/25 text-white/90'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Front</span>
            </button>

            <button
              type="button"
              onClick={() => switchCameraFacing('environment')}
              className={`min-h-[44px] px-3 rounded-xl backdrop-blur-md border text-[11px] font-extrabold flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                facingMode === 'environment'
                  ? 'bg-[#E11D48] border-white text-white'
                  : 'bg-black/55 border-white/25 text-white/90'
              }`}
            >
              <SwitchCamera className="w-4 h-4" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={toggleMic}
              className={`min-h-[44px] px-3 rounded-xl backdrop-blur-md border text-[11px] font-extrabold flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                micEnabled
                  ? 'bg-black/55 border-white/25 text-white'
                  : 'bg-red-700 border-red-300 text-white'
              }`}
            >
              {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{micEnabled ? 'Mic On' : 'Muted'}</span>
            </button>
          </div>

          {/* Bottom Filter Strip + Giant Record Shutter */}
          <div className="relative z-10 mt-auto px-4 pb-6 pt-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent space-y-4">
            {/* Live Color Filters */}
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
                </button>
              ))}
            </div>

            {/* Bottom Shutter Bar */}
            <div className="flex items-center justify-around max-w-sm mx-auto">
              <button
                type="button"
                onClick={flipCamera}
                className="min-h-[48px] px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Flip</span>
              </button>

              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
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
                className="min-h-[48px] px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer"
              >
                {format === 'short' ? '9:16' : '16:9'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Creator Studio Card */}
      <div className="mx-auto max-w-3xl rounded-3xl bg-[#FFF5F7]/95 border border-[#FECDD3] shadow-[0_12px_28px_rgba(136,19,55,0.14)] overflow-hidden">
        {/* Studio Header + Saved Drafts Counter Button */}
        <div className="px-4 sm:px-5 py-4 bg-[#FFE4E8] border-b border-[#FECDD3] flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#4C0519]">
              Creator Studio — Camera, Audio &amp; Video Editor
            </h1>
            <p className="text-xs text-[#881337]">
              Bada Front/Back Camera · Video &amp; Audio Edit · Thumbnail · Save Draft
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDraftsOpen((o) => !o)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              draftsOpen
                ? 'bg-[#4C0519] text-white'
                : 'bg-white border border-[#FDA4AF] text-[#881337] hover:bg-[#FFF1F2]'
            }`}
          >
            <FolderOpen className="w-4 h-4 text-[#E11D48]" />
            <span>Saved Drafts ({drafts.length})</span>
          </button>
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
                  Saved Drafts (Baad Me Upload Karein)
                </h2>
                <p className="text-xs text-[#881337]">
                  Yahan save kiye gaye videos ko kabhi bhi Edit, Delete ya Upload kar sakte hain.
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
                Abhi koi saved draft nahi hai. Video banakar niche{' '}
                <strong>&ldquo;Save Draft&rdquo;</strong> button dabayein.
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
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#4C0519] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadDraft(d, false)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Load</span>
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

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-5 space-y-5">
          {/* Policy Reminder */}
          <div className="rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] p-3 flex items-start gap-2.5 text-xs text-[#881337]">
            <AlertTriangle className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
            <p>
              <strong>Safety Rule:</strong> Adult (18+) ya bharamak (misleading/fake) video post karna mana hai.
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

          {/* 3 Source Tabs: Video Link / URL (Firestore Free) | Camera | Video/Audio */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#FFE4E8] border border-[#FECDD3]">
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                setSourceMode('youtube');
              }}
              className={`min-h-[42px] py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sourceMode === 'youtube'
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'text-[#881337] hover:bg-[#FECDD3]/60'
              }`}
            >
              <Link2 className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Video URL / Link</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('camera')}
              className={`min-h-[42px] py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sourceMode === 'camera'
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'text-[#881337] hover:bg-[#FECDD3]/60'
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Camera</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                setSourceMode('upload');
              }}
              className={`min-h-[42px] py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sourceMode === 'upload'
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'text-[#881337] hover:bg-[#FECDD3]/60'
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Video/Audio</span>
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
                    style={{ filter: getFilterCss(editConfig.filter) }}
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
                    style={{ filter: getFilterCss(editConfig.filter) }}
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

              {/* Hidden Direct Native Mobile Camera Inputs (Back & Front) */}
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

              {/* Camera Action Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {!cameraActive ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openNativeMobileCamera('environment')}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <SwitchCamera className="w-4 h-4" />
                      <span>Mobile Back Camera (Direct)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNativeMobileCamera('user')}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Mobile Front Camera (Direct)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode, true)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                      <span>In-App Filter Camera</span>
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
                      onClick={stopCameraStream}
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

          {/* SOURCE PANEL 2: VIDEO + AUDIO UPLOADER */}
          {sourceMode === 'upload' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Upload Video File */}
                <label className="min-h-[110px] flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-[#FDA4AF] bg-white hover:bg-[#FFF1F2] transition-colors cursor-pointer text-center">
                  <Film className="w-6 h-6 text-[#E11D48]" />
                  <span className="text-xs sm:text-sm font-extrabold text-[#4C0519]">
                    {fileName ? `Video: ${fileName}` : 'Upload Video (MP4 / WebM)'}
                  </span>
                  <span className="text-[11px] text-[#881337]">
                    Gallery se video chunein
                  </span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleVideoFileChange}
                    className="hidden"
                  />
                </label>

                {/* Upload Audio / Song / Bhajan File */}
                <label className="min-h-[110px] flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-[#FDA4AF] bg-white hover:bg-[#FFF1F2] transition-colors cursor-pointer text-center">
                  <Music className="w-6 h-6 text-[#E11D48]" />
                  <span className="text-xs sm:text-sm font-extrabold text-[#4C0519]">
                    {audioFileName ? `Audio: ${audioFileName}` : 'Upload Audio / Music (MP3)'}
                  </span>
                  <span className="text-[11px] text-[#881337]">
                    Video ke saath song/audio mix karein
                  </span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Uploaded Video Preview Player */}
              {videoFileUrl && (
                <div className="rounded-2xl overflow-hidden bg-black border border-[#FECDD3]">
                  <video
                    ref={previewVideoRef}
                    src={videoFileUrl}
                    controls
                    playsInline
                    style={{ filter: getFilterCss(editConfig.filter) }}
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
                    className={`w-full ${format === 'short' ? 'max-h-[420px]' : 'aspect-video'} object-contain bg-black`}
                  />
                </div>
              )}
            </div>
          )}

          {/* SOURCE PANEL 3: VIDEO URL / LINK (Saves directly to Firestore — Free, No Firebase Storage!) */}
          {sourceMode === 'youtube' && (
            <div className="rounded-2xl bg-white border border-[#FDA4AF] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="yt-link" className="text-xs font-extrabold text-[#4C0519]">
                  Video URL / Link Paste Karein (YouTube ya Direct MP4 Link — Firestore Save)
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setYoutubeUrl('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
                      if (!title.trim()) setTitle('Trial YouTube Video — Big Buck Bunny HD');
                    }}
                    className="text-xs font-extrabold text-[#E11D48] hover:underline cursor-pointer"
                  >
                    Sample YouTube
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setYoutubeUrl(
                        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
                      );
                      if (!title.trim()) setTitle('Direct MP4 Video Link Test');
                    }}
                    className="text-xs font-extrabold text-[#881337] hover:underline cursor-pointer"
                  >
                    Sample MP4
                  </button>
                </div>
              </div>
              <input
                id="yt-link"
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://youtu.be/... ya https://example.com/video.mp4"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-sm text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
              <div className="space-y-1">
                <label htmlFor="thumb-link" className="text-[11px] font-bold text-[#881337]">
                  Thumbnail Image URL (Optional — YouTube me auto aa jata hai)
                </label>
                <input
                  id="thumb-link"
                  type="url"
                  value={thumbnailUrlInput}
                  onChange={(e) => setThumbnailUrlInput(e.target.value)}
                  placeholder="https://example.com/thumbnail.jpg (optional)"
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs text-[#4C0519] focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                />
              </div>
              <p className="text-[11px] text-[#881337]">
                Bina Storage ke seedha Firestore <strong>videos</strong> collection me Title + Video URL save hoga aur Home me dikhega.
              </p>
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
              {isDirectVideoUrl && (
                <div className="rounded-xl overflow-hidden aspect-video bg-black border border-[#FECDD3]">
                  <video
                    src={trimmedVideoLink}
                    controls
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                </div>
              )}
            </div>
          )}

          {/* AUDIO TRACK BAR (Add Music / Record Voiceover — available for BOTH Camera & Upload modes!) */}
          {sourceMode !== 'youtube' && (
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
          )}

          {/* BAD VIDEO? QUICK EDIT / RETAKE / DELETE ACTION BAR */}
          {sourceMode !== 'youtube' && (videoFileUrl || audioFileUrl) && (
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
          {sourceMode !== 'youtube' && editorOpen && (videoFileUrl || audioFileUrl) && (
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

              {/* 3. Video Color Filters */}
              {videoFileUrl && (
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
              )}

              {/* 4. Audio Volume Mixer (Original Video Sound + Added Music/Voiceover) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] p-3">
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
          )}

          {/* CUSTOM THUMBNAIL STUDIO (Gallery Upload + Capture Frame from Video + Quick Covers) */}
          <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#E11D48]" />
                <span className="text-xs font-extrabold text-[#4C0519]">
                  Thumbnail Option (Custom Photo ya Video Frame)
                </span>
              </div>
              {customThumbnail && (
                <button
                  type="button"
                  onClick={() => setCustomThumbnail(null)}
                  className="text-xs font-bold text-red-700 hover:underline cursor-pointer"
                >
                  Remove Custom
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <img
                src={activeThumbPreview}
                alt="Video Thumbnail Preview"
                referrerPolicy="no-referrer"
                className="w-full sm:w-40 aspect-video rounded-xl object-cover border border-[#FECDD3] bg-black shrink-0"
              />
              <div className="flex flex-wrap gap-2">
                <label className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
                  <ImageIcon className="w-4 h-4" />
                  <span>Gallery se Thumbnail Chunein</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleThumbnailUpload(e)}
                    className="hidden"
                  />
                </label>

                {videoFileUrl && (
                  <button
                    type="button"
                    onClick={handleCaptureVideoFrame}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Video se Frame Pakdein</span>
                  </button>
                )}
              </div>
            </div>

            {sourceMode !== 'youtube' && (
              <div>
                <span className="block text-[11px] font-bold text-[#881337] mb-1.5">
                  Ya Ready Cover Chunein:
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {COVER_OPTIONS.map((cover, idx) => (
                    <button
                      key={cover.label}
                      type="button"
                      onClick={() => {
                        setCustomThumbnail(null);
                        setCoverIdx(idx);
                      }}
                      className={`relative rounded-xl overflow-hidden aspect-square border-2 transition-all cursor-pointer ${
                        !customThumbnail && coverIdx === idx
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
          </div>

          {/* Mandatory Publish Metadata */}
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
                Description &amp; Hashtags (Zaruri) *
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

          {error && (
            <div className="rounded-xl bg-red-600 text-white px-3.5 py-2.5 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Save Draft (Upload Later) + Publish Video CTA Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleSaveDraft()}
              className="w-full h-12 rounded-xl bg-[#4C0519] hover:bg-[#881337] text-white font-display font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Draft (Baad Me Upload)</span>
            </button>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Publish {format === 'short' ? '9:16 Short' : '16:9 Video'}</span>
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
