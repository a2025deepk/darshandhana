import { AudioEqPreset, VideoItem } from '../types';

export type VoiceLang = 'hi' | 'en';
export const VOLUME_BOOST_STEPS = [1, 1.5, 2, 2.5, 3] as const;
const BOOST_STORAGE_KEY = 'darshandhana_volume_boost_v3';

let activeLoopTimer: number | null = null;
let activeSpeechToken = 0;
let sharedVoiceAudioEl: HTMLAudioElement | null = null;
let unlockListenersInstalled = false;

export function getSavedVolumeBoost(): number {
  try {
    const raw = window.localStorage.getItem(BOOST_STORAGE_KEY);
    if (raw !== null && raw !== '') {
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 0 && num <= 3) return num;
    }
  } catch {
    // Ignore storage errors
  }
  // Crisp, un-crushed 100% native hardware media volume default (zero Web Audio silence or ducking)
  return 1;
}

export function saveVolumeBoost(level: number): void {
  const safe = Math.max(0, Math.min(3, level));
  try {
    window.localStorage.setItem(BOOST_STORAGE_KEY, String(safe));
  } catch {
    // Ignore storage errors
  }
  if (sharedVoiceAudioEl) {
    attachMediaVolumeBoost(sharedVoiceAudioEl, safe, { preserveMuted: false });
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('darshandhana_volume_boost_changed', { detail: { level: safe } }));
  }
}

export function getNextVolumeBoost(current: number): number {
  const idx = VOLUME_BOOST_STEPS.findIndex((s) => Math.abs(s - current) < 0.15);
  return VOLUME_BOOST_STEPS[(idx + 1) % VOLUME_BOOST_STEPS.length];
}

/**
 * Connects web audio/media output to the phone's Media Volume stream (even on iOS silent switch)
 * so hardware Volume + / - side buttons control loudness directly.
 */
export function ensureMobileAudioSession(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession) {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers without AudioSession API
  }
  if (sharedBoostCtx && sharedBoostCtx.state === 'suspended') {
    sharedBoostCtx.resume().catch(() => {});
  }
}

export const AUDIO_EQ_STORAGE_KEY = 'darshandhana_audio_eq_v1';

export const AUDIO_EQ_PRESETS: ReadonlyArray<{
  id: AudioEqPreset;
  label: string;
  bass: number;
  mid: number;
  treble: number;
  hallWet: number;
}> = [
  { id: 'normal', label: 'Normal', bass: 0, mid: 0, treble: 0, hallWet: 0 },
  { id: 'hall', label: 'Hall', bass: 2, mid: -1, treble: 2.5, hallWet: 0.28 },
  { id: 'jazz', label: 'Jazz', bass: 4, mid: 1, treble: 3, hallWet: 0.08 },
  { id: 'bass', label: 'Bass', bass: 9, mid: 0, treble: 1, hallWet: 0 },
  { id: 'vocal', label: 'Vocal', bass: -2, mid: 6, treble: 2.5, hallWet: 0 },
  { id: 'pop', label: 'Pop', bass: 4, mid: -1, treble: 5, hallWet: 0.04 },
  { id: 'rock', label: 'Rock', bass: 6, mid: -1, treble: 5, hallWet: 0.04 },
  { id: 'classic', label: 'Classic', bass: 1.5, mid: 2, treble: 3.5, hallWet: 0.14 },
];

export function getSavedAudioEqPreset(): AudioEqPreset {
  try {
    const raw = window.localStorage.getItem(AUDIO_EQ_STORAGE_KEY);
    if (raw && AUDIO_EQ_PRESETS.some((p) => p.id === raw)) {
      return raw as AudioEqPreset;
    }
  } catch {
    // Ignore storage errors
  }
  return 'normal';
}

export function saveAudioEqPreset(preset: AudioEqPreset): void {
  try {
    window.localStorage.setItem(AUDIO_EQ_STORAGE_KEY, preset);
  } catch {
    // Ignore storage errors
  }
  if (sharedVoiceAudioEl) {
    attachMediaVolumeBoost(sharedVoiceAudioEl, getSavedVolumeBoost(), { preserveMuted: true, eqPreset: preset });
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('darshandhana_audio_eq_changed', { detail: { preset } }));
  }
}

function getEqSpec(preset: AudioEqPreset) {
  return AUDIO_EQ_PRESETS.find((p) => p.id === preset) ?? AUDIO_EQ_PRESETS[0];
}

interface BoostNodeEntry {
  ctx: AudioContext;
  gain: GainNode;
  bassFilter: BiquadFilterNode;
  midFilter: BiquadFilterNode;
  trebleFilter: BiquadFilterNode;
  hallGain: GainNode;
}
const mediaBoostMap = new WeakMap<HTMLMediaElement, BoostNodeEntry>();
let sharedBoostCtx: AudioContext | null = null;

function ensureBoostContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedBoostCtx && sharedBoostCtx.state !== 'closed') {
    if (sharedBoostCtx.state === 'suspended') {
      sharedBoostCtx.resume().catch(() => {});
    }
    return sharedBoostCtx;
  }
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sharedBoostCtx = new Ctor();
    if (sharedBoostCtx.state === 'suspended') {
      sharedBoostCtx.resume().catch(() => {});
    }
    return sharedBoostCtx;
  } catch {
    return null;
  }
}

export function initMobileVolumeUnlock(): void {
  if (unlockListenersInstalled || typeof window === 'undefined') return;
  unlockListenersInstalled = true;
  const unlock = () => {
    ensureMobileAudioSession();
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
}

function isCrossOriginWithoutCors(el: HTMLMediaElement): boolean {
  const src = el.currentSrc || el.getAttribute('src') || '';
  if (!src) return false;
  if (/^(blob:|data:)/i.test(src)) return false;
  if (/^https?:\/\//i.test(src)) {
    try {
      const url = new URL(src, window.location.href);
      return url.origin !== window.location.origin && !el.crossOrigin;
    } catch {
      return true;
    }
  }
  return false;
}

function applyEqToEntry(entry: BoostNodeEntry, preset: AudioEqPreset): void {
  const spec = getEqSpec(preset);
  entry.bassFilter.gain.value = spec.bass;
  entry.midFilter.gain.value = spec.mid;
  entry.trebleFilter.gain.value = spec.treble;
  entry.hallGain.gain.value = spec.hallWet;
}

/**
 * Keeps HTML <video>/<audio> routed NATIVELY to the phone's hardware Media Volume stream at full 1.0
 * whenever boost <= 100% and EQ is 'normal' or AudioContext is not yet running — preventing silence on mobile.
 * Only attaches Web Audio GainNode + 3-band EQ + Hall Reverb when explicitly boosted > 100% or EQ != 'normal'
 * on a CORS-safe stream with a running AudioContext and a gentle transparent limiter.
 */
export function attachMediaVolumeBoost(
  el: HTMLMediaElement | null,
  boostLevel: number,
  options?: { preserveMuted?: boolean; eqPreset?: AudioEqPreset }
): void {
  if (!el) return;
  const safeBoost = Math.max(0, Math.min(3, boostLevel));
  const preset: AudioEqPreset = options?.eqPreset ?? getSavedAudioEqPreset();
  el.volume = safeBoost <= 0.001 ? 0 : Math.min(1, safeBoost);
  if (!options?.preserveMuted) {
    el.muted = safeBoost <= 0.001;
  }

  const existing = mediaBoostMap.get(el);
  if (existing) {
    if (existing.ctx.state === 'suspended') {
      existing.ctx.resume().catch(() => {});
    }
    existing.gain.gain.value = safeBoost <= 0.001 ? 0 : Math.max(1, safeBoost);
    applyEqToEntry(existing, preset);
    return;
  }

  // Do NOT hijack native media elements when at/below 100% volume and Normal EQ (prevents mobile WebView silence!)
  if (safeBoost <= 1.05 && preset === 'normal') {
    return;
  }

  // Never hijack cross-origin URLs without CORS headers (prevents tainted zero-output silence)
  if (isCrossOriginWithoutCors(el)) {
    return;
  }

  try {
    const ctx = ensureBoostContext();
    if (!ctx || ctx.state !== 'running') return;

    const source = ctx.createMediaElementSource(el);
    const gain = ctx.createGain();
    gain.gain.value = safeBoost <= 0.001 ? 0 : Math.max(1, safeBoost);

    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.value = 140;

    const midFilter = ctx.createBiquadFilter();
    midFilter.type = 'peaking';
    midFilter.frequency.value = 1200;
    midFilter.Q.value = 1.1;

    const trebleFilter = ctx.createBiquadFilter();
    trebleFilter.type = 'highshelf';
    trebleFilter.frequency.value = 4200;

    // Lightweight Hall reverb bus (delay + feedback damping)
    const hallDelay = ctx.createDelay(0.5);
    hallDelay.delayTime.value = 0.085;
    const hallFeedback = ctx.createGain();
    hallFeedback.gain.value = 0.28;
    const hallFilter = ctx.createBiquadFilter();
    hallFilter.type = 'lowpass';
    hallFilter.frequency.value = 2800;
    const hallGain = ctx.createGain();
    hallGain.gain.value = 0;

    // Gentle transparent ceiling limiter (prevents clipping without squashing/ducking voices)
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -1.5;
    compressor.knee.value = 6;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.08;

    source.connect(bassFilter);
    bassFilter.connect(midFilter);
    midFilter.connect(trebleFilter);
    trebleFilter.connect(gain);

    // Dry path
    gain.connect(compressor);

    // Hall echo wet path
    gain.connect(hallDelay);
    hallDelay.connect(hallFilter);
    hallFilter.connect(hallFeedback);
    hallFeedback.connect(hallDelay);
    hallFilter.connect(hallGain);
    hallGain.connect(compressor);

    compressor.connect(ctx.destination);

    const entry: BoostNodeEntry = { ctx, gain, bassFilter, midFilter, trebleFilter, hallGain };
    applyEqToEntry(entry, preset);
    mediaBoostMap.set(el, entry);
  } catch {
    el.volume = safeBoost <= 0.001 ? 0 : Math.min(1, safeBoost);
  }
}

export function buildTtsAudioUrl(text: string, lang: VoiceLang = 'hi'): string {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 550);
  return `/api/tts?lang=${lang === 'en' ? 'en' : 'hi'}&text=${encodeURIComponent(clean)}`;
}

export function stopVoiceSpeech(): void {
  activeSpeechToken += 1;
  if (activeLoopTimer !== null) {
    window.clearTimeout(activeLoopTimer);
    activeLoopTimer = null;
  }
  if (sharedVoiceAudioEl) {
    try {
      sharedVoiceAudioEl.pause();
      sharedVoiceAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

function pickClearVoice(lang: VoiceLang): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    if (lang === 'hi') {
      return (
        voices.find((v) => v.lang.toLowerCase() === 'hi-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
        voices.find((v) => v.lang.toLowerCase().includes('in')) ||
        null
      );
    }
    return (
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ||
      voices[0] ||
      null
    );
  } catch {
    return null;
  }
}

export function detectTextLang(text: string, fallback: VoiceLang = 'hi'): VoiceLang {
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[a-zA-Z]{3,}/.test(text)) return fallback;
  return fallback;
}

function speakBrowserFallback(
  clean: string,
  targetLang: VoiceLang,
  token: number,
  options?: {
    loop?: boolean;
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return false;
  }
  try {
    const utter = new SpeechSynthesisUtterance(clean);
    const voice = pickClearVoice(targetLang);
    if (voice) utter.voice = voice;
    utter.lang = targetLang === 'hi' ? 'hi-IN' : 'en-IN';
    utter.volume = 1;
    utter.rate = options?.rate ?? (targetLang === 'hi' ? 0.94 : 0.96);
    utter.pitch = options?.pitch ?? 1.03;

    utter.onstart = () => {
      if (token === activeSpeechToken) options?.onStart?.();
    };
    utter.onend = () => {
      if (token !== activeSpeechToken) return;
      if (options?.loop) {
        activeLoopTimer = window.setTimeout(() => {
          if (token === activeSpeechToken) speakBrowserFallback(clean, targetLang, token, options);
        }, 1200);
      } else {
        options?.onEnd?.();
      }
    };
    utter.onerror = () => {
      if (token === activeSpeechToken) options?.onEnd?.();
    };
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    if (token === activeSpeechToken) options?.onEnd?.();
    return false;
  }
}

/**
 * Plays LOUD, real spoken MP3 audio through our same-origin `/api/tts` route +
 * Web Audio 250%-300% GainNode booster so it uses the phone's HARDWARE MEDIA VOLUME stream!
 * Automatically falls back to browser speechSynthesis only if network/offline.
 */
export function speakVoiceText(
  text: string,
  options?: {
    lang?: VoiceLang;
    loop?: boolean;
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  const clean = text.trim();
  if (!clean || typeof window === 'undefined') {
    options?.onEnd?.();
    return false;
  }

  ensureMobileAudioSession();
  stopVoiceSpeech();
  const token = activeSpeechToken;
  const targetLang: VoiceLang = options?.lang ?? detectTextLang(clean, 'hi');

  try {
    if (!sharedVoiceAudioEl) {
      sharedVoiceAudioEl = new Audio();
      sharedVoiceAudioEl.preload = 'auto';
    }
    const audio = sharedVoiceAudioEl;
    audio.src = buildTtsAudioUrl(clean, targetLang);
    audio.loop = false;
    attachMediaVolumeBoost(audio, getSavedVolumeBoost());

    audio.onplay = () => {
      if (token === activeSpeechToken) options?.onStart?.();
    };
    audio.onended = () => {
      if (token !== activeSpeechToken) return;
      if (options?.loop) {
        activeLoopTimer = window.setTimeout(() => {
          if (token !== activeSpeechToken) return;
          audio.currentTime = 0;
          attachMediaVolumeBoost(audio, getSavedVolumeBoost());
          audio.play().catch(() => {
            speakBrowserFallback(clean, targetLang, token, options);
          });
        }, 1200);
      } else {
        options?.onEnd?.();
      }
    };
    audio.onerror = () => {
      if (token !== activeSpeechToken) return;
      speakBrowserFallback(clean, targetLang, token, options);
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (token !== activeSpeechToken) return;
        speakBrowserFallback(clean, targetLang, token, options);
      });
    }
    return true;
  } catch {
    return speakBrowserFallback(clean, targetLang, token, options);
  }
}

export function buildSpokenWishForItem(video: VideoItem, lang: VoiceLang = 'hi'): string {
  if (video.spokenAudioText?.trim()) {
    return video.spokenAudioText.trim();
  }
  const combined = `${video.title} ${video.caption}`.toLowerCase();
  if (combined.includes('birthday') || combined.includes('janamdin') || combined.includes('जन्मदिन')) {
    return lang === 'hi'
      ? `${video.title}। हैप्पी बर्थडे टू यू! आपको जन्मदिन की ढेर सारी हार्दिक शुभकामनाएं। आपका जीवन हमेशा खुशियों और अच्छी सेहत से भरा रहे।`
      : `${video.title}. Happy Birthday to you! Wishing you joy, good health, smiles and endless blessings!`;
  }
  if (combined.includes('anniversary') || combined.includes('सालगिरह')) {
    return lang === 'hi'
      ? `${video.title}। शादी की सालगिरह की हार्दिक शुभकामनाएं! आप दोनों का प्यार और साथ हमेशा बना रहे।`
      : `${video.title}. Happy Anniversary! Wishing you a lifetime of love, trust and happiness together!`;
  }
  if (combined.includes('new year') || combined.includes('नव वर्ष') || combined.includes('नया साल')) {
    return lang === 'hi'
      ? `${video.title}। नव वर्ष की हार्दिक शुभकामनाएं! नया साल आपके परिवार के लिए सुख, शांति और समृद्धि लेकर आए।`
      : `${video.title}. Happy New Year! Wishing peace, prosperity and success to you and your family!`;
  }
  if (combined.includes('marriage') || combined.includes('vivah') || combined.includes('wedding') || combined.includes('विवाह')) {
    return lang === 'hi'
      ? `${video.title}। शुभ विवाह की हार्दिक शुभकामनाएं! नए जीवन की इस खूबसूरत शुरुआत के लिए दिल से बधाई।`
      : `${video.title}. Happy Marriage! Heartiest congratulations on your wonderful new journey together!`;
  }
  const cleanCaption = (video.caption || '')
    .replace(/#[^\s#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleanCaption && cleanCaption.toLowerCase() !== video.title.toLowerCase()) {
    return `${video.title}. ${cleanCaption.slice(0, 260)}`;
  }
  return video.title;
}
