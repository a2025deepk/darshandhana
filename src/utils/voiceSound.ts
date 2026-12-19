import { VideoItem } from '../types';

export type VoiceLang = 'hi' | 'en';
export const VOLUME_BOOST_STEPS = [1, 1.5, 2, 2.5] as const;
const BOOST_STORAGE_KEY = 'darshandhana_volume_boost_v1';

let activeLoopTimer: number | null = null;
let activeSpeechToken = 0;

export function getSavedVolumeBoost(): number {
  try {
    const raw = window.localStorage.getItem(BOOST_STORAGE_KEY);
    const num = Number(raw);
    if (Number.isFinite(num) && num >= 1 && num <= 3) return num;
  } catch {
    // Ignore storage errors
  }
  // Loud, clear mobile-friendly default (180% boost with soft limiter)
  return 2;
}

export function saveVolumeBoost(level: number): void {
  try {
    window.localStorage.setItem(BOOST_STORAGE_KEY, String(level));
  } catch {
    // Ignore storage errors
  }
}

export function getNextVolumeBoost(current: number): number {
  const idx = VOLUME_BOOST_STEPS.findIndex((s) => Math.abs(s - current) < 0.05);
  return VOLUME_BOOST_STEPS[(idx + 1) % VOLUME_BOOST_STEPS.length];
}

// Keep a single shared AudioContext + per-element graph so GainNode boosting never throws
interface BoostNodeEntry {
  ctx: AudioContext;
  gain: GainNode;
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

/**
 * Safely boosts HTML <video>/<audio> loudness via Web Audio GainNode + DynamicsCompressor
 * limiter so mobile hardware volume buttons scale a louder, distortion-free signal.
 * Falls back cleanly to native `el.volume = 1` on CORS-restricted streams.
 */
export function attachMediaVolumeBoost(el: HTMLMediaElement | null, boostLevel: number): void {
  if (!el) return;
  const safeBoost = Math.max(1, Math.min(3, boostLevel || 1));
  el.volume = 1;

  // Never hijack cross-origin URLs without CORS headers, as Web Audio silences tainted streams.
  const src = el.currentSrc || el.getAttribute('src') || '';
  if (src && /^https?:\/\//i.test(src)) {
    try {
      const url = new URL(src, window.location.href);
      if (url.origin !== window.location.origin && !el.crossOrigin) {
        return;
      }
    } catch {
      return;
    }
  }

  try {
    const existing = mediaBoostMap.get(el);
    if (existing) {
      if (existing.ctx.state === 'suspended') {
        existing.ctx.resume().catch(() => {});
      }
      existing.gain.gain.value = safeBoost;
      return;
    }

    const ctx = ensureBoostContext();
    if (!ctx) return;

    const source = ctx.createMediaElementSource(el);
    const gain = ctx.createGain();
    gain.gain.value = safeBoost;

    // Gentle compressor limiter prevents harsh crackle on phone speakers at 200%-250%
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.12;

    source.connect(gain);
    gain.connect(compressor);
    compressor.connect(ctx.destination);

    mediaBoostMap.set(el, { ctx, gain });
  } catch {
    // Gracefully keep native full volume (1.0)
    el.volume = 1;
  }
}

export function stopVoiceSpeech(): void {
  activeSpeechToken += 1;
  if (activeLoopTimer !== null) {
    window.clearTimeout(activeLoopTimer);
    activeLoopTimer = null;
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
  if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return false;
  }

  stopVoiceSpeech();
  const token = activeSpeechToken;
  const targetLang: VoiceLang = options?.lang ?? detectTextLang(clean, 'hi');

  const runOnce = () => {
    if (token !== activeSpeechToken) return;
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      const voice = pickClearVoice(targetLang);
      if (voice) utter.voice = voice;
      utter.lang = targetLang === 'hi' ? 'hi-IN' : 'en-IN';
      // Always speak at full native loudness so mobile side volume keys scale loudly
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
            if (token === activeSpeechToken) runOnce();
          }, 1400);
        } else {
          options?.onEnd?.();
        }
      };
      utter.onerror = () => {
        if (token === activeSpeechToken) options?.onEnd?.();
      };

      window.speechSynthesis.speak(utter);
    } catch {
      if (token === activeSpeechToken) options?.onEnd?.();
    }
  };

  // Short delay ensures Android Chrome finishes previous cancel() cleanly
  activeLoopTimer = window.setTimeout(runOnce, 30);
  return true;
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
