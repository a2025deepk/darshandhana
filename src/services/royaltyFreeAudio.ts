export type FreeSoundTab = 'for_you' | 'celebrations' | 'saved' | 'trending';
export type CelebrationOccasion = 'birthday' | 'anniversary' | 'new_year' | 'marriage';

export interface FreeSoundTrack {
  id: string;
  title: string;
  artist: string;
  sourceLabel: string;
  mood: string;
  occasion?: CelebrationOccasion;
  durationSec: number;
  bpm: number;
  usesLabel: string;
  accentFrom: string;
  accentTo: string;
  tabs: Array<'for_you' | 'celebrations' | 'trending'>;
  audioUrl: string;
  // Synthesis fallback recipe for Create Studio offline WAV export
  notesHz: number[];
  bassHz: number[];
  wave: OscillatorType;
  drumPattern: 'lofi' | 'cinema' | 'folk' | 'upbeat' | 'ambient';
  // Optional exact [freqHz, beats] melody for recognizable copyright-free celebration songs
  melody?: Array<[number, number]>;
}

export const FREE_SOUND_TRACKS: FreeSoundTrack[] = [
  // ── 1. HAPPY BIRTHDAY (Public Domain / Copyright-Free) ──
  {
    id: 'fs-happy-birthday-classic',
    title: 'Happy Birthday Classic Melody',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Public Domain · 100% Copyright-Free',
    mood: 'Happy Birthday',
    occasion: 'birthday',
    durationSec: 17,
    bpm: 112,
    usesLabel: 'Birthday Song',
    accentFrom: '#EC4899',
    accentTo: '#F59E0B',
    tabs: ['celebrations', 'for_you', 'trending'],
    audioUrl: '',
    notesHz: [392.0, 440.0, 523.25, 493.88],
    bassHz: [130.81, 196.0, 174.61, 130.81],
    wave: 'triangle',
    drumPattern: 'upbeat',
    melody: [
      [392.0, 0.75], [392.0, 0.25], [440.0, 1], [392.0, 1], [523.25, 1], [493.88, 2],
      [392.0, 0.75], [392.0, 0.25], [440.0, 1], [392.0, 1], [587.33, 1], [523.25, 2],
      [392.0, 0.75], [392.0, 0.25], [783.99, 1], [659.25, 1], [523.25, 1], [493.88, 1], [440.0, 1.5],
      [698.46, 0.75], [698.46, 0.25], [659.25, 1], [523.25, 1], [587.33, 1], [523.25, 2.5],
    ],
  },
  {
    id: 'fs-birthday-party-pop',
    title: 'Birthday Party Celebration Beat',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Original Studio · 100% Copyright-Free',
    mood: 'Birthday Party',
    occasion: 'birthday',
    durationSec: 16,
    bpm: 124,
    usesLabel: 'Birthday Beat',
    accentFrom: '#F43F5E',
    accentTo: '#FB923C',
    tabs: ['celebrations', 'trending'],
    audioUrl: '',
    notesHz: [523.25, 659.25, 783.99, 659.25],
    bassHz: [130.81, 164.81, 174.61, 196.0],
    wave: 'triangle',
    drumPattern: 'upbeat',
    melody: [
      [523.25, 0.5], [659.25, 0.5], [783.99, 1], [659.25, 0.5], [523.25, 0.5], [587.33, 1],
      [659.25, 0.5], [783.99, 0.5], [880.0, 1], [783.99, 1], [659.25, 1],
      [523.25, 0.5], [587.33, 0.5], [659.25, 0.5], [783.99, 0.5], [1046.5, 1.5], [0, 0.5],
      [783.99, 0.5], [659.25, 0.5], [587.33, 0.5], [523.25, 0.5], [587.33, 1], [523.25, 2],
    ],
  },

  // ── 2. ANNIVERSARY (Original Copyright-Free Romantic Melodies) ──
  {
    id: 'fs-anniversary-romantic-piano',
    title: 'Happy Anniversary Romantic Piano',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Original Studio · 100% Copyright-Free',
    mood: 'Romantic Anniversary',
    occasion: 'anniversary',
    durationSec: 19,
    bpm: 86,
    usesLabel: 'Anniversary Song',
    accentFrom: '#E11D48',
    accentTo: '#9333EA',
    tabs: ['celebrations', 'for_you'],
    audioUrl: '',
    notesHz: [523.25, 493.88, 440.0, 392.0],
    bassHz: [130.81, 110.0, 174.61, 196.0],
    wave: 'sine',
    drumPattern: 'ambient',
    melody: [
      [329.63, 1], [392.0, 0.5], [523.25, 1.5], [493.88, 0.5], [440.0, 1.5],
      [392.0, 1], [440.0, 0.5], [349.23, 1.5], [329.63, 2],
      [392.0, 1], [523.25, 0.5], [659.25, 1.5], [587.33, 0.5], [523.25, 1.5],
      [440.0, 1], [493.88, 1], [587.33, 1], [523.25, 3],
    ],
  },
  {
    id: 'fs-golden-years-love',
    title: 'Golden Years Anniversary Love',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Original Studio · 100% Copyright-Free',
    mood: 'Anniversary Ballad',
    occasion: 'anniversary',
    durationSec: 18,
    bpm: 82,
    usesLabel: 'Couple Melody',
    accentFrom: '#BE123C',
    accentTo: '#D97706',
    tabs: ['celebrations'],
    audioUrl: '',
    notesHz: [392.0, 493.88, 587.33, 493.88],
    bassHz: [196.0, 146.83, 130.81, 146.83],
    wave: 'triangle',
    drumPattern: 'ambient',
    melody: [
      [392.0, 1], [493.88, 1], [587.33, 2], [659.25, 1], [587.33, 1], [493.88, 2],
      [440.0, 1], [523.25, 1], [659.25, 2], [587.33, 1], [493.88, 1], [440.0, 2],
      [392.0, 1], [493.88, 1], [523.25, 1], [587.33, 1], [493.88, 1], [440.0, 1], [392.0, 2.5],
    ],
  },

  // ── 3. HAPPY NEW YEAR (Public Domain Auld Lang Syne + Festive Countdown) ──
  {
    id: 'fs-new-year-auld-lang-syne',
    title: 'Happy New Year Classic Chimes',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Public Domain · 100% Copyright-Free',
    mood: 'Happy New Year',
    occasion: 'new_year',
    durationSec: 20,
    bpm: 100,
    usesLabel: 'New Year Song',
    accentFrom: '#7C3AED',
    accentTo: '#F59E0B',
    tabs: ['celebrations', 'for_you', 'trending'],
    audioUrl: '',
    notesHz: [261.63, 349.23, 440.0, 523.25],
    bassHz: [174.61, 130.81, 146.83, 174.61],
    wave: 'sine',
    drumPattern: 'folk',
    melody: [
      [261.63, 1], [349.23, 1.5], [349.23, 0.5], [349.23, 1], [440.0, 1],
      [392.0, 1.5], [349.23, 0.5], [392.0, 1], [440.0, 1],
      [349.23, 1.5], [349.23, 0.5], [440.0, 1], [523.25, 1], [587.33, 2.5],
      [587.33, 0.5], [523.25, 1.5], [440.0, 0.5], [440.0, 1], [349.23, 1],
      [392.0, 1.5], [349.23, 0.5], [392.0, 1], [440.0, 1],
      [349.23, 1.5], [293.66, 0.5], [293.66, 1], [261.63, 1], [349.23, 2.5],
    ],
  },
  {
    id: 'fs-new-year-countdown-party',
    title: 'New Year Countdown Party Beats',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Original Studio · 100% Copyright-Free',
    mood: 'New Year Party',
    occasion: 'new_year',
    durationSec: 16,
    bpm: 128,
    usesLabel: 'Countdown Beat',
    accentFrom: '#2563EB',
    accentTo: '#EC4899',
    tabs: ['celebrations', 'trending'],
    audioUrl: '',
    notesHz: [523.25, 659.25, 783.99, 1046.5],
    bassHz: [130.81, 146.83, 164.81, 196.0],
    wave: 'sawtooth',
    drumPattern: 'upbeat',
    melody: [
      [523.25, 0.5], [523.25, 0.5], [659.25, 0.5], [783.99, 0.5], [1046.5, 1], [783.99, 1],
      [659.25, 0.5], [659.25, 0.5], [783.99, 0.5], [880.0, 0.5], [1046.5, 1.5], [0, 0.5],
      [880.0, 0.5], [783.99, 0.5], [659.25, 0.5], [587.33, 0.5], [659.25, 1], [783.99, 1],
      [1046.5, 0.75], [987.77, 0.25], [880.0, 0.5], [783.99, 0.5], [1046.5, 2],
    ],
  },

  // ── 4. HAPPY MARRIAGE / WEDDING (Public Domain Wedding March + Shubh Vivah Tune) ──
  {
    id: 'fs-happy-marriage-wedding-march',
    title: 'Happy Marriage Wedding March',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Public Domain · 100% Copyright-Free',
    mood: 'Wedding March',
    occasion: 'marriage',
    durationSec: 18,
    bpm: 102,
    usesLabel: 'Marriage Song',
    accentFrom: '#B45309',
    accentTo: '#DC2626',
    tabs: ['celebrations', 'for_you'],
    audioUrl: '',
    notesHz: [261.63, 349.23, 392.0, 440.0],
    bassHz: [174.61, 130.81, 146.83, 174.61],
    wave: 'triangle',
    drumPattern: 'folk',
    melody: [
      [261.63, 1], [349.23, 1.5], [349.23, 0.5], [349.23, 2],
      [261.63, 1], [392.0, 1.5], [329.63, 0.5], [349.23, 2],
      [261.63, 1], [349.23, 1.5], [440.0, 0.5], [523.25, 1], [466.16, 1], [440.0, 1], [392.0, 1], [349.23, 2],
      [261.63, 1], [349.23, 1.5], [349.23, 0.5], [349.23, 2],
      [261.63, 1], [392.0, 1.5], [329.63, 0.5], [349.23, 2.5],
    ],
  },
  {
    id: 'fs-shubh-vivah-festive',
    title: 'Shubh Vivah Festive Bells & Beat',
    artist: 'DarshanDhana Free Studio',
    sourceLabel: 'Original Studio · 100% Copyright-Free',
    mood: 'Indian Wedding',
    occasion: 'marriage',
    durationSec: 17,
    bpm: 116,
    usesLabel: 'Shubh Vivah',
    accentFrom: '#EA580C',
    accentTo: '#BE123C',
    tabs: ['celebrations', 'trending'],
    audioUrl: '',
    notesHz: [523.25, 587.33, 659.25, 783.99],
    bassHz: [130.81, 146.83, 196.0, 130.81],
    wave: 'triangle',
    drumPattern: 'upbeat',
    melody: [
      [523.25, 0.5], [587.33, 0.5], [659.25, 1], [783.99, 1], [659.25, 0.5], [587.33, 0.5],
      [523.25, 0.5], [587.33, 0.5], [659.25, 1], [587.33, 1], [523.25, 1],
      [659.25, 0.5], [783.99, 0.5], [880.0, 1], [783.99, 0.5], [659.25, 0.5], [587.33, 1],
      [783.99, 0.5], [659.25, 0.5], [587.33, 0.5], [523.25, 0.5], [587.33, 0.75], [523.25, 2],
    ],
  },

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
  const beatDur = 60 / track.bpm;

  // Build exact note timeline when track defines a recognizable melody
  let melodyEvents: Array<{ start: number; end: number; freq: number }> | null = null;
  let totalDur = durationSec;
  if (track.melody && track.melody.length > 0) {
    melodyEvents = [];
    let cursor = 0.08;
    for (const [freq, beats] of track.melody) {
      const len = Math.max(0.08, beats * beatDur);
      melodyEvents.push({ start: cursor, end: cursor + len, freq });
      cursor += len;
    }
    totalDur = Math.max(durationSec, cursor + 0.5);
  }

  const totalSamples = Math.floor(sampleRate * totalDur);
  const out = new Float32Array(totalSamples);
  const stepDur = beatDur / 2; // eighth notes
  const barDur = beatDur * 2;
  let evIdx = 0;

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;

    let noteHz = 0;
    let env = 0;
    if (melodyEvents) {
      while (evIdx < melodyEvents.length - 1 && t >= melodyEvents[evIdx].end) {
        evIdx += 1;
      }
      const ev = melodyEvents[evIdx];
      if (t >= ev.start && t < ev.end && ev.freq > 0) {
        const localT = t - ev.start;
        const localDur = ev.end - ev.start;
        const rel = localT / localDur;
        noteHz = ev.freq;
        env = Math.min(1, localT * 45) * Math.exp(-rel * 2.1);
      }
    } else {
      const stepIdx = Math.floor(t / stepDur);
      const stepPos = (t % stepDur) / stepDur;
      noteHz = track.notesHz[stepIdx % track.notesHz.length];
      env = Math.min(1, stepPos * 12) * Math.exp(-stepPos * 3.2);
    }

    const bassIdx = Math.floor(t / barDur);
    const bassHz = track.bassHz[bassIdx % track.bassHz.length];

    // Warm melody + delicate chime overtone
    let melody = 0;
    let pad = 0;
    if (noteHz > 0) {
      melody = synthWaveSample(track.wave, 2 * Math.PI * noteHz * t) * 0.28 * env;
      const bell = Math.sin(2 * Math.PI * (noteHz * 2) * t) * 0.08 * env;
      melody += bell;
      pad = Math.sin(2 * Math.PI * (noteHz * 0.5) * t) * 0.12 * Math.max(0.25, env);
    }

    // Deep sub/bass foundation
    const bassPos = (t % barDur) / barDur;
    const bassEnv = Math.min(1, bassPos * 16) * Math.exp(-bassPos * 1.6);
    const bass = Math.sin(2 * Math.PI * bassHz * t) * 0.22 * bassEnv;

    // Soft rhythmic pulse depending on pattern
    let perc = 0;
    const beatPos = (t % beatDur) / beatDur;
    if (track.drumPattern !== 'ambient') {
      const kickEnv = Math.exp(-beatPos * 22);
      const kickFreq = 110 * Math.exp(-beatPos * 14) + 42;
      perc += Math.sin(2 * Math.PI * kickFreq * (t % beatDur)) * 0.2 * kickEnv;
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
      t < 0.15 ? t / 0.15 : t > totalDur - 0.35 ? Math.max(0, (totalDur - t) / 0.35) : 1;

    out[i] = Math.tanh((melody + pad + bass + perc) * 1.1) * 0.86 * edgeFade;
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
