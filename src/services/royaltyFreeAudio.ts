export type FreeSoundTab = 'for_you' | 'saved' | 'trending';

export interface FreeSoundTrack {
  id: string;
  title: string;
  artist: string;
  sourceLabel: string;
  mood: string;
  durationSec: number;
  bpm: number;
  usesLabel: string;
  accentFrom: string;
  accentTo: string;
  tabs: Array<'for_you' | 'trending'>;
  audioUrl: string;
  // Synthesis fallback recipe for Create Studio offline WAV export
  notesHz: number[];
  bassHz: number[];
  wave: OscillatorType;
  drumPattern: 'lofi' | 'cinema' | 'folk' | 'upbeat' | 'ambient';
}

export const FREE_SOUND_TRACKS: FreeSoundTrack[] = [
  {
    id: 'fs-ranchi-rain-lofi',
    title: 'Lofi Study Calm Beats',
    artist: 'Pixabay Free Music',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Chill Lo-Fi',
    durationSec: 15,
    bpm: 84,
    usesLabel: '42.8K Videos',
    accentFrom: '#059669',
    accentTo: '#0D9488',
    tabs: ['for_you', 'trending'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/05/27/audio_1808fbf07a.mp3',
    notesHz: [261.63, 329.63, 392.0, 493.88, 349.23, 440.0, 392.0, 329.63],
    bassHz: [130.81, 130.81, 174.61, 146.83],
    wave: 'triangle',
    drumPattern: 'lofi',
  },
  {
    id: 'fs-cinematic-ambient-pulse',
    title: 'Inspiring Morning Horizon',
    artist: 'Pixabay Free Music',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Cinematic',
    durationSec: 15,
    bpm: 100,
    usesLabel: '68.4K Videos',
    accentFrom: '#10B981',
    accentTo: '#2563EB',
    tabs: ['for_you', 'trending'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/03/10/audio_c8c8a73467.mp3',
    notesHz: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66],
    bassHz: [110.0, 87.31, 98.0, 110.0],
    wave: 'sawtooth',
    drumPattern: 'cinema',
  },
  {
    id: 'fs-bamboo-flute-breeze',
    title: 'Golden Flute & Nature Drift',
    artist: 'Pixabay Free Audio',
    sourceLabel: 'Pixabay CC0 · No Copyright',
    mood: 'Peaceful Flute',
    durationSec: 15,
    bpm: 92,
    usesLabel: '31.2K Videos',
    accentFrom: '#059669',
    accentTo: '#16A34A',
    tabs: ['for_you', 'trending'],
    audioUrl: 'https://cdn.pixabay.com/audio/2021/11/25/audio_91b32e02f9.mp3',
    notesHz: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0],
    bassHz: [130.81, 146.83, 164.81, 130.81],
    wave: 'sine',
    drumPattern: 'folk',
  },
  {
    id: 'fs-viral-travel-drop',
    title: 'Sunny Vlog Upbeat Rhythm',
    artist: 'Pixabay Creator Audio',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Upbeat Vlog',
    durationSec: 15,
    bpm: 118,
    usesLabel: '95.1K Videos',
    accentFrom: '#F97316',
    accentTo: '#E11D48',
    tabs: ['trending', 'for_you'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/11/22/audio_febc508520.mp3',
    notesHz: [293.66, 369.99, 440.0, 587.33, 493.88, 440.0, 369.99, 329.63],
    bassHz: [146.83, 110.0, 123.47, 98.0],
    wave: 'triangle',
    drumPattern: 'upbeat',
  },
  {
    id: 'fs-acoustic-sunrise',
    title: 'Warm Acoustic Folk Breeze',
    artist: 'Pixabay Acoustic Lab',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Warm Acoustic',
    durationSec: 15,
    bpm: 96,
    usesLabel: '24.6K Videos',
    accentFrom: '#D97706',
    accentTo: '#B45309',
    tabs: ['for_you'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/08/02/audio_884fe92c21.mp3',
    notesHz: [329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 329.63, 293.66],
    bassHz: [164.81, 130.81, 146.83, 123.47],
    wave: 'triangle',
    drumPattern: 'folk',
  },
  {
    id: 'fs-energetic-workout',
    title: 'Energetic Workout Groove',
    artist: 'Pixabay Beat Studio',
    sourceLabel: 'Pixabay CC0 · No Copyright',
    mood: 'Workout Beats',
    durationSec: 15,
    bpm: 120,
    usesLabel: '77.9K Videos',
    accentFrom: '#DC2626',
    accentTo: '#991B1B',
    tabs: ['trending'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/08/25/audio_4f3b0a816e.mp3',
    notesHz: [196.0, 233.08, 293.66, 349.23, 392.0, 349.23, 293.66, 233.08],
    bassHz: [98.0, 98.0, 87.31, 73.42],
    wave: 'sawtooth',
    drumPattern: 'cinema',
  },
  {
    id: 'fs-retro-chill-guitar',
    title: 'Classic Retro Chill Guitar',
    artist: 'Pixabay Free Audio',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Retro Chill',
    durationSec: 15,
    bpm: 104,
    usesLabel: '54.3K Videos',
    accentFrom: '#4F46E5',
    accentTo: '#0EA5E9',
    tabs: ['trending', 'for_you'],
    audioUrl: 'https://cdn.pixabay.com/audio/2023/02/28/audio_550d815fa5.mp3',
    notesHz: [261.63, 311.13, 392.0, 466.16, 523.25, 466.16, 392.0, 311.13],
    bassHz: [130.81, 103.83, 116.54, 98.0],
    wave: 'sawtooth',
    drumPattern: 'upbeat',
  },
  {
    id: 'fs-peaceful-piano-drops',
    title: 'Soft Piano Twilight Melody',
    artist: 'Pixabay Piano Studio',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Soft Piano',
    durationSec: 15,
    bpm: 76,
    usesLabel: '61.5K Videos',
    accentFrom: '#0284C7',
    accentTo: '#4338CA',
    tabs: ['for_you', 'trending'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/02/22/audio_d1718ab41b.mp3',
    notesHz: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66],
    bassHz: [130.81, 110.0, 87.31, 98.0],
    wave: 'sine',
    drumPattern: 'ambient',
  },
  {
    id: 'fs-happy-ukulele-day',
    title: 'Happy Acoustic Sunrise',
    artist: 'Pixabay Free Audio',
    sourceLabel: 'Pixabay CC0 · No Copyright',
    mood: 'Happy Vlog',
    durationSec: 15,
    bpm: 122,
    usesLabel: '39.0K Videos',
    accentFrom: '#16A34A',
    accentTo: '#EAB308',
    tabs: ['trending'],
    audioUrl: 'https://cdn.pixabay.com/audio/2021/08/04/audio_0625c1539c.mp3',
    notesHz: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 392.0],
    bassHz: [196.0, 146.83, 164.81, 130.81],
    wave: 'triangle',
    drumPattern: 'upbeat',
  },
  {
    id: 'fs-peaceful-ambient-dawn',
    title: 'Peaceful Ambient Dawn',
    artist: 'Pixabay Ambient Studio',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Peaceful Ambient',
    durationSec: 15,
    bpm: 80,
    usesLabel: '48.7K Videos',
    accentFrom: '#0F766E',
    accentTo: '#0284C7',
    tabs: ['for_you', 'trending'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/01/18/audio_d0a13f69d2.mp3',
    notesHz: [349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0],
    bassHz: [174.61, 130.81, 146.83, 110.0],
    wave: 'sine',
    drumPattern: 'lofi',
  },
  {
    id: 'fs-dreamy-starlight',
    title: 'Dreamy Starlight Ambient',
    artist: 'Pixabay Free Music',
    sourceLabel: 'Pixabay Music · No Copyright',
    mood: 'Night Calm',
    durationSec: 15,
    bpm: 82,
    usesLabel: '34.1K Videos',
    accentFrom: '#6D28D9',
    accentTo: '#0D9488',
    tabs: ['for_you'],
    audioUrl: 'https://cdn.pixabay.com/audio/2022/10/14/audio_9939f792cb.mp3',
    notesHz: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 261.63],
    bassHz: [130.81, 110.0, 98.0, 130.81],
    wave: 'sine',
    drumPattern: 'ambient',
  },
];

const SAVED_SOUNDS_KEY = 'darshandhana_saved_free_sounds_v2';

export function loadSavedFreeSoundIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SOUNDS_KEY);
    if (!raw) return ['fs-ranchi-rain-lofi', 'fs-bamboo-flute-breeze'];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // Ignore storage errors
  }
  return ['fs-ranchi-rain-lofi', 'fs-bamboo-flute-breeze'];
}

export function saveFreeSoundIds(ids: string[]): void {
  try {
    window.localStorage.setItem(SAVED_SOUNDS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

function encodeWavFromFloat32(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function synthWaveSample(wave: OscillatorType, phase: number): number {
  const wrapped = phase % (Math.PI * 2);
  if (wave === 'triangle') {
    const t = wrapped / (Math.PI * 2);
    return 4 * Math.abs(t - 0.5) - 1;
  }
  if (wave === 'sawtooth') {
    const t = wrapped / (Math.PI * 2);
    return (2 * t - 1) * 0.55;
  }
  return Math.sin(wrapped);
}

/**
 * Generates a real 100% Copyright-Free WAV Blob for the selected track
 * so it plays reliably inside Create Studio, previews, drafts, and Shorts.
 */
export function renderFreeSoundWavBlob(track: FreeSoundTrack, durationSec = track.durationSec): Blob {
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const out = new Float32Array(totalSamples);

  const beatDur = 60 / track.bpm;
  const stepDur = beatDur / 2; // eighth notes
  const barDur = beatDur * 2;

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const stepIdx = Math.floor(t / stepDur);
    const stepPos = (t % stepDur) / stepDur;

    const noteHz = track.notesHz[stepIdx % track.notesHz.length];
    const bassIdx = Math.floor(t / barDur);
    const bassHz = track.bassHz[bassIdx % track.bassHz.length];

    // Smooth melody envelope
    const env = Math.min(1, stepPos * 12) * Math.exp(-stepPos * 3.2);
    const melody = synthWaveSample(track.wave, 2 * Math.PI * noteHz * t) * 0.24 * env;

    // Warm harmonic fifth
    const pad = Math.sin(2 * Math.PI * (noteHz * 0.5) * t) * 0.11;

    // Deep sub/bass foundation
    const bassPos = (t % barDur) / barDur;
    const bassEnv = Math.min(1, bassPos * 16) * Math.exp(-bassPos * 1.6);
    const bass = Math.sin(2 * Math.PI * bassHz * t) * 0.24 * bassEnv;

    // Soft rhythmic pulse depending on pattern
    let perc = 0;
    const beatPos = (t % beatDur) / beatDur;
    if (track.drumPattern !== 'ambient') {
      const kickEnv = Math.exp(-beatPos * 22);
      const kickFreq = 110 * Math.exp(-beatPos * 14) + 42;
      perc += Math.sin(2 * Math.PI * kickFreq * (t % beatDur)) * 0.22 * kickEnv;
    }
    if (track.drumPattern === 'upbeat' || track.drumPattern === 'lofi') {
      const hatPos = (t % (beatDur / 2)) / (beatDur / 2);
      if (hatPos < 0.08) {
        const pseudoNoise = Math.sin(i * 12.9898) * 43758.5453;
        perc += ((pseudoNoise - Math.floor(pseudoNoise)) * 2 - 1) * 0.05 * (1 - hatPos / 0.08);
      }
    }

    // Gentle fade-in and fade-out at edges
    const edgeFade =
      t < 0.15 ? t / 0.15 : t > durationSec - 0.35 ? Math.max(0, (durationSec - t) / 0.35) : 1;

    out[i] = Math.tanh((melody + pad + bass + perc) * 1.1) * 0.85 * edgeFade;
  }

  return encodeWavFromFloat32(out, sampleRate);
}

const blobUrlCache = new Map<string, { blob: Blob; url: string }>();

export function getFreeSoundAudioAsset(track: FreeSoundTrack): { blob: Blob; url: string } {
  const existing = blobUrlCache.get(track.id);
  if (existing) return existing;
  const blob = renderFreeSoundWavBlob(track, track.durationSec);
  const url = URL.createObjectURL(blob);
  const entry = { blob, url };
  blobUrlCache.set(track.id, entry);
  return entry;
}
