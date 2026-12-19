import {
  Award,
  BookOpen,
  ChevronRight,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CARTOON_CHARACTERS,
  CartoonBackdrop,
  CartoonCharacterId,
  CartoonProp,
  CartoonScene,
  CharacterAction,
  KIDS_CARTOON_EPISODES,
  KidsCartoonEpisode,
} from '../data/kidsCartoons';

interface KidsCartoonViewProps {
  initialEpisodeId?: string | null;
  onToast?: (msg: string) => void;
}

interface AllKidsCartoonShowcaseProps {
  onOpenCartoons: (episodeId?: string) => void;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.min(120, Math.floor(sec)));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ============================================================================
// 100% COPYRIGHT-FREE PROCEDURAL WEB AUDIO CARTOON SFX & XYLOPHONE LOOP
// ============================================================================
class CartoonAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playSfx(type: NonNullable<CartoonScene['sfx']>) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'boing') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.3);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
      return;
    }

    if (type === 'giggle') {
      const notes = [523.25, 659.25, 783.99, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.08;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.13, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.1);
      });
      return;
    }

    if (type === 'pop') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.07);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    if (type === 'slip') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.35);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
      return;
    }

    if (type === 'splash') {
      const notes = [440, 587.33, 523.25, 698.46];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.06;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      });
      return;
    }

    // sparkle
    const chime = [523.25, 659.25, 783.99, 1046.5];
    chime.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  startBgm() {
    if (this.bgmTimer !== null) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Bright playful original xylophone melody (C major pentatonic)
    const melody = [
      523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 0,
      587.33, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
    ];

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const freq = melody[this.step % melody.length];
      this.step += 1;
      if (freq <= 0) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }, 340);
  }

  stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  dispose() {
    this.stopBgm();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

function speakHindiCharacterLine(text: string, speaker: CartoonCharacterId) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const hindiVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.lang.toLowerCase().includes('in'));
    if (hindiVoice) utter.voice = hindiVoice;
    utter.lang = 'hi-IN';
    utter.volume = 1;

    if (speaker === 'chintu') {
      utter.pitch = 1.3;
      utter.rate = 1.02;
    } else if (speaker === 'golu') {
      utter.pitch = 0.88;
      utter.rate = 0.94;
    } else if (speaker === 'chutki') {
      utter.pitch = 1.46;
      utter.rate = 1.02;
    } else {
      utter.pitch = 1.08;
      utter.rate = 0.98;
    }
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}

function stopHindiSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

// ============================================================================
// CANVAS 2D ORIGINAL CARTOON RENDERER (CHINTU, GOLU, CHUTKI + 7 BRIGHT WORLDS)
// ============================================================================
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  backdrop: CartoonBackdrop,
  t: number
) {
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  if (backdrop === 'rainy_garden') {
    sky.addColorStop(0, '#38BDF8');
    sky.addColorStop(1, '#BAE6FD');
  } else if (backdrop === 'colorful_home') {
    sky.addColorStop(0, '#FEF08A');
    sky.addColorStop(1, '#FFEDD5');
  } else if (backdrop === 'school_room') {
    sky.addColorStop(0, '#E0E7FF');
    sky.addColorStop(1, '#FEF3C7');
  } else if (backdrop === 'celebration') {
    sky.addColorStop(0, '#FDE047');
    sky.addColorStop(0.5, '#FB7185');
    sky.addColorStop(1, '#C084FC');
  } else if (backdrop === 'mango_lane') {
    sky.addColorStop(0, '#38BDF8');
    sky.addColorStop(1, '#FEF9C3');
  } else {
    sky.addColorStop(0, '#22D3EE');
    sky.addColorStop(0.55, '#7DD3FC');
    sky.addColorStop(1, '#E0F2FE');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Indoor scenes: colorful home / school room
  if (backdrop === 'colorful_home' || backdrop === 'school_room') {
    // Wall stripes
    ctx.fillStyle = backdrop === 'school_room' ? 'rgba(139,92,246,0.08)' : 'rgba(251,146,60,0.12)';
    for (let x = 0; x < w; x += 64) {
      ctx.fillRect(x, 0, 32, h * 0.7);
    }

    // Window or Blackboard
    if (backdrop === 'school_room') {
      drawRoundedRect(ctx, w * 0.22, h * 0.14, w * 0.56, h * 0.34, 14);
      ctx.fillStyle = '#065F46';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#B45309';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('3 + 4 = 7   ★   क ख ग', w * 0.5, h * 0.32);
      ctx.font = 'bold 18px sans-serif';
      ctx.fillStyle = '#FDE047';
      ctx.fillText('पढ़ाई का जादुई रॉकेट!', w * 0.5, h * 0.41);
    } else {
      // Bright sunny window
      drawRoundedRect(ctx, w * 0.36, h * 0.12, w * 0.28, h * 0.3, 12);
      ctx.fillStyle = '#7DD3FC';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.12);
      ctx.lineTo(w * 0.5, h * 0.42);
      ctx.moveTo(w * 0.36, h * 0.27);
      ctx.lineTo(w * 0.64, h * 0.27);
      ctx.stroke();
    }

    // Bright wooden floor
    ctx.fillStyle = backdrop === 'school_room' ? '#FBBF24' : '#FDBA74';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, h * 0.68, w, 6);
    return;
  }

  // Outdoor Sun / Rainbow
  if (backdrop !== 'rainy_garden') {
    const sunX = w * 0.85;
    const sunY = h * 0.18;
    // Rotating sun rays
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(t * 0.5);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 5;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
      ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Smiling sun face
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.arc(sunX - 9, sunY - 4, 3, 0, Math.PI * 2);
    ctx.arc(sunX + 9, sunY - 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sunX, sunY + 3, 9, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Rainbow in celebration / picnic / sunny_park
  if (backdrop === 'celebration' || backdrop === 'picnic_meadow') {
    const colors = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
    colors.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.72, 260 - i * 11, Math.PI, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 10;
      ctx.globalAlpha = backdrop === 'celebration' ? 0.5 : 0.38;
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  // Fluffy animated clouds
  const cloudColor = backdrop === 'rainy_garden' ? '#CBD5E1' : '#FFFFFF';
  for (let i = 0; i < 3; i++) {
    const cx = ((i * 320 + t * (16 + i * 5)) % (w + 180)) - 90;
    const cy = h * (0.14 + (i % 2) * 0.08);
    ctx.fillStyle = cloudColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
    ctx.arc(cx + 46, cy, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling green hills
  ctx.fillStyle = '#4ADE80';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  ctx.quadraticCurveTo(w * 0.25, h * 0.56, w * 0.55, h * 0.69);
  ctx.quadraticCurveTo(w * 0.8, h * 0.58, w, h * 0.7);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Foreground meadow or lane
  ctx.fillStyle = backdrop === 'mango_lane' ? '#FDE68A' : '#22C55E';
  ctx.fillRect(0, h * 0.7, w, h * 0.3);

  // Cute trees on edges
  const treePositions = [w * 0.08, w * 0.92];
  treePositions.forEach((tx) => {
    ctx.fillStyle = '#92400E';
    ctx.fillRect(tx - 10, h * 0.52, 20, h * 0.2);
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(tx, h * 0.48, 38, 0, Math.PI * 2);
    ctx.arc(tx - 24, h * 0.52, 26, 0, Math.PI * 2);
    ctx.arc(tx + 24, h * 0.52, 26, 0, Math.PI * 2);
    ctx.fill();
    if (backdrop === 'mango_lane') {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(tx - 12, h * 0.49, 6, 0, Math.PI * 2);
      ctx.arc(tx + 14, h * 0.47, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Animated rain for rainy_garden
  if (backdrop === 'rainy_garden') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 36; i++) {
      const rx = ((i * 73 + t * 80) % (w + 60)) - 30;
      const ry = ((i * 47 + t * 340) % (h * 0.85));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 18);
      ctx.stroke();
    }
  }

  // Celebration confetti
  if (backdrop === 'celebration') {
    const confettiColors = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#EC4899', '#FFFFFF'];
    for (let i = 0; i < 40; i++) {
      const x = (i * 97 + Math.sin(t * 2 + i) * 28) % w;
      const y = ((i * 39 + t * 90) % (h * 0.92));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 3 + i);
      ctx.fillStyle = confettiColors[i % confettiColors.length];
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }
}

function drawSceneProp(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  prop: CartoonProp,
  t: number
) {
  if (prop === 'none') return;

  if (prop === 'laddoo_plate') {
    const px = w * 0.5;
    const py = h * 0.84;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(px, py, 54, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.stroke();
    const laddoos = [
      [-20, -6],
      [0, -9],
      [20, -6],
      [-10, -21],
      [11, -21],
    ];
    laddoos.forEach(([dx, dy]) => {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(px + dx, py + dy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(px + dx - 3, py + dy - 3, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    return;
  }

  if (prop === 'umbrella') {
    const ux = w * 0.5;
    const uy = h * 0.54 + Math.sin(t * 3) * 5;
    // Handle
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.lineTo(ux, uy + 58);
    ctx.arc(ux + 8, uy + 58, 8, Math.PI, 0, true);
    ctx.stroke();
    // Bright rainbow canopy
    ctx.beginPath();
    ctx.arc(ux, uy + 6, 48, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#EC4899';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ux, uy + 6, 48, Math.PI * 1.28, Math.PI * 1.72);
    ctx.lineTo(ux, uy + 6);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    return;
  }

  if (prop === 'rocket_books') {
    // Flying bright paper rocket
    const rx = w * 0.5 + Math.cos(t * 2.2) * 85;
    const ry = h * 0.44 + Math.sin(t * 3.1) * 18;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(Math.sin(t * 2.2) * 0.25);
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(-18, -16);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-18, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(2, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (prop === 'tiffin_box') {
    const tx = w * 0.5;
    const ty = h * 0.83;
    drawRoundedRect(ctx, tx - 40, ty - 26, 80, 32, 10);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawRoundedRect(ctx, tx - 44, ty - 34, 88, 13, 6);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (prop === 'mango_basket') {
    const bx = w * 0.5;
    const by = h * 0.84;
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(bx, by - 4, 38, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    const mangoes = [
      [-18, -12],
      [0, -16],
      [18, -12],
      [-9, -24],
      [10, -24],
    ];
    mangoes.forEach(([dx, dy]) => {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(bx + dx, by + dy, 11, 8, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(bx + dx + 3, by + dy - 2, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    return;
  }

  if (prop === 'soap_bubbles') {
    for (let i = 0; i < 14; i++) {
      const bx = w * 0.16 + ((i * 71) % (w * 0.7));
      const by = h * 0.78 - ((t * 55 + i * 42) % (h * 0.65));
      const r = 10 + (i % 4) * 5;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill();
      ctx.strokeStyle = i % 2 === 0 ? '#38BDF8' : '#F472B6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx - r * 0.32, by - r * 0.32, r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
    return;
  }

  if (prop === 'trophy_star') {
    const sx = w * 0.5;
    const sy = h * 0.24 + Math.sin(t * 4) * 6;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(t * 2) * 0.12);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 34 : 16;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#FDE047';
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
}

function drawOriginalCharacter(
  ctx: CanvasRenderingContext2D,
  charId: Exclude<CartoonCharacterId, 'narrator'>,
  baseX: number,
  baseY: number,
  action: CharacterAction,
  isSpeaking: boolean,
  t: number
) {
  const isGolu = charId === 'golu';
  const isChutki = charId === 'chutki';

  // Motion physics based on action
  let offsetY = Math.sin(t * 3.5 + (isGolu ? 1 : isChutki ? 2 : 0)) * 3;
  let tilt = 0;
  let armRaise = 0;

  if (action === 'jump') {
    offsetY = -Math.abs(Math.sin(t * 7.5)) * 28;
    armRaise = 1;
  } else if (action === 'cheer') {
    offsetY = -Math.abs(Math.sin(t * 6)) * 14;
    armRaise = 1;
  } else if (action === 'laugh') {
    offsetY = Math.sin(t * 14) * 5;
    tilt = Math.sin(t * 10) * 0.08;
  } else if (action === 'slip') {
    tilt = Math.sin(t * 8) * 0.35;
    offsetY = 6;
  } else if (action === 'wave') {
    armRaise = 0.7;
  }

  ctx.save();
  ctx.translate(baseX, baseY + offsetY);
  ctx.rotate(tilt);

  // Speaking spotlight glow under feet
  if (isSpeaking) {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 70 - offsetY, isGolu ? 54 : 44, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 70 - offsetY, isGolu ? 46 : 36, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Legs & bright shoes
  const legSpread = isGolu ? 16 : 12;
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-legSpread, 34);
  ctx.lineTo(-legSpread - 2, 62);
  ctx.moveTo(legSpread, 34);
  ctx.lineTo(legSpread + 2, 62);
  ctx.stroke();

  // Shoes
  ctx.fillStyle = isChutki ? '#EC4899' : isGolu ? '#EF4444' : '#0284C7';
  ctx.beginPath();
  ctx.ellipse(-legSpread - 4, 64, 13, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(legSpread + 4, 64, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso / Outfit (100% original colors & shapes)
  if (isGolu) {
    // Golu: adorable round chubby belly with sunny yellow & red stripes
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(0, 6, 40, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Red belly stripes
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-36, -6, 72, 10);
    ctx.fillRect(-35, 11, 70, 9);

    // Blue shorts
    ctx.fillStyle = '#2563EB';
    drawRoundedRect(ctx, -28, 26, 56, 18, 8);
    ctx.fill();
  } else if (isChutki) {
    // Chutki: bright magenta/purple A-line frock with yellow trim
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.lineTo(18, -22);
    ctx.lineTo(34, 40);
    ctx.lineTo(-34, 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9D174D';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Yellow collar & hem stripe
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-29, 30, 58, 7);
    ctx.beginPath();
    ctx.arc(0, -18, 12, 0, Math.PI);
    ctx.fill();
  } else {
    // Chintu: sky-blue smart t-shirt with bright golden star + orange shorts
    ctx.fillStyle = '#0EA5E9';
    drawRoundedRect(ctx, -24, -22, 48, 44, 14);
    ctx.fill();
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Golden star emblem on Chintu's shirt
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 10 : 4.5;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();

    // Orange shorts
    ctx.fillStyle = '#F97316';
    drawRoundedRect(ctx, -23, 20, 46, 20, 7);
    ctx.fill();
  }

  // Animated Arms
  const armWave = Math.sin(t * 9) * (action === 'wave' || action === 'cheer' ? 12 : 4);
  const bodyEdge = isGolu ? 34 : 22;
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 9;
  ctx.beginPath();
  // Left arm
  ctx.moveTo(-bodyEdge, -8);
  ctx.lineTo(-bodyEdge - 16, armRaise > 0 ? -36 + armWave : 14);
  // Right arm
  ctx.moveTo(bodyEdge, -8);
  ctx.lineTo(bodyEdge + 16, armRaise > 0 ? -36 - armWave : 14);
  ctx.stroke();

  // Head
  const headRadius = isGolu ? 34 : 30;
  const headY = -52;
  ctx.fillStyle = '#FED7AA';
  ctx.beginPath();
  ctx.arc(0, headY, headRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C2410C';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
  ctx.beginPath();
  ctx.arc(-headRadius * 0.52, headY + 8, isGolu ? 8 : 6, 0, Math.PI * 2);
  ctx.arc(headRadius * 0.52, headY + 8, isGolu ? 8 : 6, 0, Math.PI * 2);
  ctx.fill();

  // Hair & Accessories (distinctly original!)
  if (isChutki) {
    // Twin bright ponytails + yellow ribbons
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.arc(-34, headY - 12, 13, 0, Math.PI * 2);
    ctx.arc(34, headY - 12, 13, 0, Math.PI * 2);
    ctx.arc(0, headY - 8, 30, Math.PI, Math.PI * 2);
    ctx.fill();
    // Yellow ribbons
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-25, headY - 18, 6, 0, Math.PI * 2);
    ctx.arc(25, headY - 18, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (isGolu) {
    // Cute bouncy curly hair tuft on top
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.arc(0, headY - 34, 11, 0, Math.PI * 2);
    ctx.arc(-12, headY - 30, 9, 0, Math.PI * 2);
    ctx.arc(12, headY - 30, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Chintu's cool tilted lime-green cap + spiky hair
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.arc(0, headY - 6, 30, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    // Green cap dome & side brim
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.arc(0, headY - 12, 28, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15803D';
    drawRoundedRect(ctx, 8, headY - 18, 28, 8, 4);
    ctx.fill();
  }

  // Expressive Blinking Eyes
  const isBlinking = Math.sin(t * 2.1 + (isGolu ? 2 : 0)) > 0.96;
  ctx.fillStyle = '#0F172A';
  if (isBlinking || action === 'laugh') {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-11, headY - 2, 5, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(11, headY - 2, 5, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-11, headY - 3, 7, 0, Math.PI * 2);
    ctx.arc(11, headY - 3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-10, headY - 3, 3.8, 0, Math.PI * 2);
    ctx.arc(12, headY - 3, 3.8, 0, Math.PI * 2);
    ctx.fill();
    // Eye sparkle
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-12, headY - 5, 1.5, 0, Math.PI * 2);
    ctx.arc(10, headY - 5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chutki's cute smart round turquoise glasses
  if (isChutki) {
    ctx.strokeStyle = '#0891B2';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-11, headY - 3, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(11, headY - 3, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, headY - 3);
    ctx.lineTo(2, headY - 3);
    ctx.stroke();
  }

  // Lip-sync animated mouth
  const talkOpen = isSpeaking ? Math.abs(Math.sin(t * 14)) * 7 : 0;
  if (action === 'eat' || talkOpen > 2.2) {
    ctx.fillStyle = '#BE123C';
    ctx.beginPath();
    ctx.ellipse(0, headY + 13, 8, 4 + talkOpen * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (action === 'slip') {
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, headY + 15, 6, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, headY + 9, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Funny dizzy stars on slip or '?' on think
  if (action === 'slip') {
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★  ★', Math.sin(t * 8) * 8, headY - 46);
  } else if (action === 'think') {
    ctx.fillStyle = '#7C3AED';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', 28, headY - 30);
  }

  // Name badge cleanly below feet
  const label = charId === 'chintu' ? 'चिंटू' : charId === 'golu' ? 'गोलू' : 'चुटकी';
  const badgeColor = charId === 'chintu' ? '#0284C7' : charId === 'golu' ? '#DC2626' : '#DB2777';
  drawRoundedRect(ctx, -30, 75 - offsetY, 60, 22, 11);
  ctx.fillStyle = badgeColor;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 90 - offsetY);

  ctx.restore();
}

function drawSpeechAndBurst(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: CartoonScene,
  episode: KidsCartoonEpisode,
  t: number
) {
  // Comic starburst callout in top-left
  if (scene.comicBurst) {
    const pulse = 1 + Math.sin(t * 7) * 0.05;
    ctx.save();
    ctx.translate(106, 56);
    ctx.scale(pulse, pulse);
    ctx.rotate(-0.08);
    drawRoundedRect(ctx, -84, -24, 168, 44, 22);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#991B1B';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(scene.comicBurst, 0, 6);
    ctx.restore();
  }

  // Crisp Hindi Dialogue Speech Bubble at top-center
  const speakerName =
    scene.speaker === 'chintu'
      ? 'चिंटू (Chintu)'
      : scene.speaker === 'golu'
        ? 'गोलू (Golu)'
        : scene.speaker === 'chutki'
          ? 'चुटकी (Chutki)'
          : 'कहानीकार';
  const speakerColor =
    scene.speaker === 'chintu'
      ? '#0284C7'
      : scene.speaker === 'golu'
        ? '#DC2626'
        : scene.speaker === 'chutki'
          ? '#DB2777'
          : '#7C3AED';

  const boxW = Math.min(w - 40, 640);
  const boxX = (w - boxW) / 2;
  const boxY = scene.backdrop === 'celebration' ? 16 : 94;

  ctx.font = 'bold 18px sans-serif';
  const lines = wrapCanvasText(ctx, scene.dialogueHindi, boxW - 36).slice(0, 3);
  const boxH = 38 + lines.length * 25;

  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.strokeStyle = speakerColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Speaker header chip inside bubble
  drawRoundedRect(ctx, boxX + 14, boxY - 14, 140, 26, 13);
  ctx.fillStyle = speakerColor;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(speakerName, boxX + 84, boxY + 4);

  // Hindi dialogue text
  ctx.fillStyle = '#1E1B4B';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  lines.forEach((line, idx) => {
    ctx.fillText(line, boxX + 18, boxY + 34 + idx * 25);
  });

  // Final celebration scene golden Seekh ribbon
  if (scene.backdrop === 'celebration') {
    drawRoundedRect(ctx, w * 0.12, h - 54, w * 0.76, 40, 20);
    ctx.fillStyle = '#7C3AED';
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`आज की सीख: ${episode.seekhShortTag}`, w * 0.5, h - 28);
  }
}

// ============================================================================
// ORIGINAL SVG MINI CHARACTER PORTRAITS (CHINTU, GOLU, CHUTKI)
// ============================================================================
function CharacterPortraitSvg({ id }: { id: 'chintu' | 'golu' | 'chutki' }) {
  if (id === 'chintu') {
    return (
      <svg viewBox="0 0 80 80" className="w-14 h-14 shrink-0" aria-hidden="true">
        <circle cx="40" cy="40" r="38" fill="#E0F2FE" stroke="#0EA5E9" strokeWidth="3" />
        <rect x="20" y="54" width="40" height="22" rx="10" fill="#0EA5E9" />
        <polygon points="40,58 42,64 48,64 43,67 45,73 40,69 35,73 37,67 32,64 38,64" fill="#FDE047" />
        <circle cx="40" cy="36" r="19" fill="#FED7AA" stroke="#C2410C" strokeWidth="2" />
        <path d="M22 30 A19 19 0 0 1 58 30 Z" fill="#22C55E" />
        <rect x="44" y="24" width="18" height="6" rx="3" fill="#15803D" />
        <circle cx="33" cy="36" r="3" fill="#0F172A" />
        <circle cx="47" cy="36" r="3" fill="#0F172A" />
        <path d="M33 44 Q40 50 47 44" fill="none" stroke="#991B1B" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'golu') {
    return (
      <svg viewBox="0 0 80 80" className="w-14 h-14 shrink-0" aria-hidden="true">
        <circle cx="40" cy="40" r="38" fill="#FEF9C3" stroke="#EAB308" strokeWidth="3" />
        <ellipse cx="40" cy="64" rx="24" ry="15" fill="#FACC15" />
        <rect x="19" y="60" width="42" height="6" fill="#EF4444" />
        <circle cx="40" cy="37" r="21" fill="#FED7AA" stroke="#C2410C" strokeWidth="2" />
        <circle cx="40" cy="14" r="7" fill="#1E1B4B" />
        <circle cx="32" cy="17" r="5" fill="#1E1B4B" />
        <circle cx="48" cy="17" r="5" fill="#1E1B4B" />
        <circle cx="28" cy="42" r="5" fill="#FB7185" opacity="0.55" />
        <circle cx="52" cy="42" r="5" fill="#FB7185" opacity="0.55" />
        <circle cx="33" cy="35" r="3" fill="#0F172A" />
        <circle cx="47" cy="35" r="3" fill="#0F172A" />
        <path d="M31 44 Q40 53 49 44" fill="none" stroke="#991B1B" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className="w-14 h-14 shrink-0" aria-hidden="true">
      <circle cx="40" cy="40" r="38" fill="#FCE7F3" stroke="#EC4899" strokeWidth="3" />
      <polygon points="24,54 56,54 64,76 16,76" fill="#EC4899" />
      <circle cx="19" cy="30" r="9" fill="#1E1B4B" />
      <circle cx="61" cy="30" r="9" fill="#1E1B4B" />
      <circle cx="24" cy="24" r="4" fill="#FACC15" />
      <circle cx="56" cy="24" r="4" fill="#FACC15" />
      <circle cx="40" cy="37" r="19" fill="#FED7AA" stroke="#C2410C" strokeWidth="2" />
      <path d="M21 34 A19 19 0 0 1 59 34 Z" fill="#1E1B4B" />
      <circle cx="33" cy="37" r="6" fill="none" stroke="#0891B2" strokeWidth="2.2" />
      <circle cx="47" cy="37" r="6" fill="none" stroke="#0891B2" strokeWidth="2.2" />
      <circle cx="33" cy="37" r="2.6" fill="#0F172A" />
      <circle cx="47" cy="37" r="2.6" fill="#0F172A" />
      <path d="M34 45 Q40 50 46 45" fill="none" stroke="#991B1B" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// ============================================================================
// MAIN KIDS CARTOON THEATER COMPONENT
// ============================================================================
export function KidsCartoonView({ initialEpisodeId, onToast }: KidsCartoonViewProps) {
  const [activeEpisodeId, setActiveEpisodeId] = useState<string>(
    initialEpisodeId && KIDS_CARTOON_EPISODES.some((e) => e.id === initialEpisodeId)
      ? initialEpisodeId
      : KIDS_CARTOON_EPISODES[0].id
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  const [musicOn, setMusicOn] = useState(true);
  const [autoNext, setAutoNext] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<CartoonAudioEngine | null>(null);
  const currentSecRef = useRef(0);
  const lastSpokenSceneKeyRef = useRef<string>('');

  const episode = useMemo(
    () => KIDS_CARTOON_EPISODES.find((e) => e.id === activeEpisodeId) || KIDS_CARTOON_EPISODES[0],
    [activeEpisodeId]
  );

  const activeSceneIndex = useMemo(() => {
    const idx = episode.scenes.findIndex(
      (s) => currentSec >= s.startSec && currentSec < s.endSec
    );
    return idx >= 0 ? idx : episode.scenes.length - 1;
  }, [episode, currentSec]);

  const activeScene = episode.scenes[activeSceneIndex];

  useEffect(() => {
    if (
      initialEpisodeId &&
      KIDS_CARTOON_EPISODES.some((e) => e.id === initialEpisodeId) &&
      initialEpisodeId !== activeEpisodeId
    ) {
      setActiveEpisodeId(initialEpisodeId);
      setCurrentSec(0);
      currentSecRef.current = 0;
      lastSpokenSceneKeyRef.current = '';
      setIsPlaying(true);
    }
  }, [initialEpisodeId, activeEpisodeId]);

  useEffect(() => {
    audioRef.current = new CartoonAudioEngine();
    return () => {
      stopHindiSpeech();
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  // Sync background music loop with playing & musicOn state
  useEffect(() => {
    if (isPlaying && musicOn) {
      audioRef.current?.startBgm();
    } else {
      audioRef.current?.stopBgm();
    }
  }, [isPlaying, musicOn]);

  // Speak Hindi line + play cartoon SFX when entering a new scene during playback
  useEffect(() => {
    if (!isPlaying) return;
    const key = `${episode.id}:${activeSceneIndex}`;
    if (lastSpokenSceneKeyRef.current === key) return;
    lastSpokenSceneKeyRef.current = key;

    if (musicOn && activeScene.sfx) {
      audioRef.current?.playSfx(activeScene.sfx);
    }
    if (voiceOn) {
      speakHindiCharacterLine(activeScene.dialogueHindi, activeScene.speaker);
    }
  }, [isPlaying, episode.id, activeSceneIndex, activeScene, voiceOn, musicOn]);

  // 2:00 (120s) Playback Timer
  useEffect(() => {
    if (!isPlaying) return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - lastTs) / 1000);
      lastTs = now;
      const next = currentSecRef.current + dt;

      if (next >= episode.durationSec) {
        currentSecRef.current = episode.durationSec;
        setCurrentSec(episode.durationSec);
        if (autoNext) {
          const curIdx = KIDS_CARTOON_EPISODES.findIndex((e) => e.id === episode.id);
          const nextEp = KIDS_CARTOON_EPISODES[(curIdx + 1) % KIDS_CARTOON_EPISODES.length];
          setActiveEpisodeId(nextEp.id);
          currentSecRef.current = 0;
          setCurrentSec(0);
          lastSpokenSceneKeyRef.current = '';
          onToast?.(`Next Episode: ${nextEp.titleHindi}`);
        } else {
          setIsPlaying(false);
          stopHindiSpeech();
          audioRef.current?.stopBgm();
        }
        return;
      }

      currentSecRef.current = next;
      // Update React UI clock smoothly (~5fps for slider without excessive re-renders)
      setCurrentSec(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, episode, autoNext, onToast]);

  // 60fps Bright HTML5 Canvas 2D Cartoon Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const baseW = 800;
    const baseH = 450;

    const renderFrame = (nowMs: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== baseW * dpr || canvas.height !== baseH * dpr) {
        canvas.width = baseW * dpr;
        canvas.height = baseH * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);

      const t = isPlaying ? nowMs / 1000 : 1.2 + Math.sin(nowMs / 1200) * 0.25;
      const secNow = currentSecRef.current;
      const scIdx = episode.scenes.findIndex((s) => secNow >= s.startSec && secNow < s.endSec);
      const scene = episode.scenes[scIdx >= 0 ? scIdx : episode.scenes.length - 1];

      drawBackdrop(ctx, baseW, baseH, scene.backdrop, t);
      drawSceneProp(ctx, baseW, baseH, scene.prop, t);

      // Draw Chintu (left), Golu (center), Chutki (right)
      drawOriginalCharacter(
        ctx,
        'chintu',
        baseW * 0.23,
        baseH * 0.72,
        scene.chintuAction,
        isPlaying && scene.speaker === 'chintu',
        t
      );
      drawOriginalCharacter(
        ctx,
        'golu',
        baseW * 0.5,
        baseH * 0.73,
        scene.goluAction,
        isPlaying && scene.speaker === 'golu',
        t
      );
      drawOriginalCharacter(
        ctx,
        'chutki',
        baseW * 0.77,
        baseH * 0.72,
        scene.chutkiAction,
        isPlaying && scene.speaker === 'chutki',
        t
      );

      drawSpeechAndBurst(ctx, baseW, baseH, scene, episode, t);

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [episode, isPlaying]);

  // Track fullscreen change
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (prev) {
        stopHindiSpeech();
        return false;
      }
      if (currentSecRef.current >= episode.durationSec - 0.5) {
        currentSecRef.current = 0;
        setCurrentSec(0);
      }
      lastSpokenSceneKeyRef.current = '';
      return true;
    });
  }, [episode.durationSec]);

  const handleSeek = useCallback((sec: number) => {
    const clamped = Math.max(0, Math.min(120, sec));
    currentSecRef.current = clamped;
    setCurrentSec(clamped);
    lastSpokenSceneKeyRef.current = '';
    stopHindiSpeech();
  }, []);

  const handleStepScene = useCallback(
    (delta: number) => {
      const targetIdx = Math.max(0, Math.min(episode.scenes.length - 1, activeSceneIndex + delta));
      handleSeek(episode.scenes[targetIdx].startSec);
    },
    [episode.scenes, activeSceneIndex, handleSeek]
  );

  const handleSelectEpisode = useCallback((ep: KidsCartoonEpisode) => {
    stopHindiSpeech();
    setActiveEpisodeId(ep.id);
    currentSecRef.current = 0;
    setCurrentSec(0);
    lastSpokenSceneKeyRef.current = '';
    setIsPlaying(true);
  }, []);

  const handleToggleVoice = useCallback(() => {
    setVoiceOn((prev) => {
      if (prev) stopHindiSpeech();
      return !prev;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const handleSpeakSeekh = useCallback(() => {
    speakHindiCharacterLine(`आज की सीख: ${episode.seekhHindi}`, 'chutki');
    onToast?.('आज की सीख सुनाई जा रही है');
  }, [episode.seekhHindi, onToast]);

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-8">
      {/* Bright Kid-Friendly Header */}
      <section className="rounded-3xl bg-gradient-to-r from-[#FF6B35] via-[#F59E0B] to-[#EC4899] p-5 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wide text-yellow-100">
              100% Original · Without Copyright · चिंटू, गोलू और चुटकी शो
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1 text-balance">
              Kids Cartoon Theater
            </h1>
            <p className="text-sm text-white/95 mt-1">
              हर कार्टून 2 मिनट का है — खूब हँसी-मज़ाक और अंत में एक प्यारी हिंदी सीख!
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-white text-[#BE123C] font-extrabold text-sm shadow hover:bg-yellow-50 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{isPlaying ? 'Pause Cartoon' : 'Cartoon Chalayein'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Minute Animated Cartoon Stage + Controls */}
      <section
        ref={stageContainerRef}
        className="rounded-3xl bg-white border-2 border-[#FDE68A] shadow-lg overflow-hidden"
      >
        {/* Episode Title Strip */}
        <div className="px-4 py-3 bg-[#FFFBEB] border-b border-[#FDE68A] flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#B45309]">
              Episode {episode.episodeNumber} · {episode.durationLabel} · सीन {activeSceneIndex + 1} / {episode.scenes.length}
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#1E1B4B]">
              {episode.titleHindi}
            </h2>
          </div>
          <span className="text-xs font-bold text-[#9D174D] bg-[#FCE7F3] px-3 py-1 rounded-xl">
            सीख: {episode.seekhShortTag}
          </span>
        </div>

        {/* 16:9 Bright Canvas Cartoon Viewport */}
        <div className="relative w-full aspect-video bg-[#BAE6FD] select-none">
          <canvas
            ref={canvasRef}
            onClick={handleTogglePlay}
            className="w-full h-full block cursor-pointer"
          />

          {/* Big Play Overlay when paused */}
          {!isPlaying && (
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label="Play cartoon episode"
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/20 hover:bg-black/25 transition-colors cursor-pointer"
            >
              <span className="w-20 h-20 rounded-full bg-[#FF6B35] text-white flex items-center justify-center shadow-2xl border-4 border-white">
                <Play className="w-9 h-9 fill-current ml-1" />
              </span>
              <span className="mt-3 px-4 py-1.5 rounded-xl bg-white/95 text-[#1E1B4B] font-extrabold text-sm shadow">
                {currentSec > 1 ? 'आगे देखें (Resume)' : '2 मिनट का कार्टून चलाएँ'}
              </span>
            </button>
          )}
        </div>

        {/* Interactive 2:00 Progress Bar & Kid-Friendly Control Deck */}
        <div className="p-4 bg-[#FFF7ED] space-y-3">
          {/* Seek Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#9A3412] tabular-nums">
              <span>{formatClock(currentSec)}</span>
              <span>सीन {activeSceneIndex + 1} of {episode.scenes.length}</span>
              <span>{episode.durationLabel}</span>
            </div>
            <input
              type="range"
              min={0}
              max={episode.durationSec}
              step={0.5}
              value={currentSec}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Cartoon timeline"
              className="w-full h-3 accent-[#FF6B35] cursor-pointer"
            />
          </div>

          {/* Control Buttons Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF6B35] hover:bg-[#EA580C] text-white font-bold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleStepScene(-1)}
                aria-label="Previous scene"
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-white border border-[#FED7AA] text-[#9A3412] hover:bg-[#FFEDD5] flex items-center justify-center cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleStepScene(1)}
                aria-label="Next scene"
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-white border border-[#FED7AA] text-[#9A3412] hover:bg-[#FFEDD5] flex items-center justify-center cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  handleSeek(0);
                  setIsPlaying(true);
                }}
                aria-label="Replay episode"
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-white border border-[#FED7AA] text-[#9A3412] hover:bg-[#FFEDD5] flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleToggleVoice}
                className={`min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  voiceOn
                    ? 'bg-[#0EA5E9] text-white'
                    : 'bg-white border border-slate-300 text-slate-600'
                }`}
              >
                {voiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{voiceOn ? 'आवाज़ ON' : 'आवाज़ OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMusicOn((m) => !m)}
                className={`min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  musicOn
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-white border border-slate-300 text-slate-600'
                }`}
              >
                <Music className="w-4 h-4" />
                <span>{musicOn ? 'Music ON' : 'Music OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoNext((a) => !a)}
                className={`min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                  autoNext
                    ? 'bg-[#10B981] text-white'
                    : 'bg-white border border-slate-300 text-slate-600'
                }`}
              >
                {autoNext ? 'Auto-Next ON' : 'Auto-Next OFF'}
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label="Toggle fullscreen"
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-white border border-[#FED7AA] text-[#9A3412] hover:bg-[#FFEDD5] flex items-center justify-center cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* HINDI SEEKH CARD DIRECTLY BELOW THE CARTOON */}
      <section className="rounded-3xl bg-gradient-to-br from-[#FEF9C3] via-[#FFFBEB] to-[#FCE7F3] border-2 border-[#FACC15] p-5 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#B45309]">
              <Award className="w-5 h-5 text-[#EA580C]" />
              <span>आज की सीख (Hindi Moral) · {episode.seekhShortTag}</span>
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] leading-snug">
              “{episode.seekhHindi}”
            </p>
            <p className="text-sm font-semibold text-[#6B21A8]">
              {episode.seekhHinglish}
            </p>
            <p className="text-xs sm:text-sm text-slate-700 pt-1">
              <strong className="text-[#9A3412]">कहानी:</strong> {episode.summaryHindi}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSpeakSeekh}
            className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-4 h-4" />
            <span>सीख सुनें</span>
          </button>
        </div>
      </section>

      {/* Meet Our Original Characters: Chintu, Golu, Chutki */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1E1B4B]">
            मिलिए हमारे 3 प्यारे कार्टून दोस्तों से
          </h3>
          <span className="text-xs font-semibold text-slate-500">100% Original Characters</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {CARTOON_CHARACTERS.map((char) => (
            <div
              key={char.id}
              className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex items-center gap-3.5"
            >
              <CharacterPortraitSvg id={char.id} />
              <div className="min-w-0">
                <h4 className="font-extrabold text-base text-[#1E1B4B] truncate">
                  {char.nameHindi}
                </h4>
                <p className="text-xs font-bold text-[#EA580C]">{char.ageOrTag}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{char.roleHindi}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* All 6 Bright 2-Minute Episodes Playlist */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1E1B4B]">
            सभी 6 मज़ेदार कार्टून एपिसोड (2 मिनट प्रत्येक)
          </h3>
          <span className="text-xs font-semibold text-slate-500">Tap to Watch</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {KIDS_CARTOON_EPISODES.map((ep) => {
            const isActive = ep.id === episode.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => handleSelectEpisode(ep)}
                className={`text-left rounded-2xl overflow-hidden bg-white border-2 transition-transform hover:-translate-y-0.5 cursor-pointer flex flex-col ${
                  isActive
                    ? 'border-[#FF6B35] shadow-md ring-2 ring-[#FDBA74]'
                    : 'border-slate-200 hover:border-[#FDBA74]'
                }`}
              >
                <div
                  style={{
                    background: `linear-gradient(135deg, ${ep.themeColor}, ${ep.accentColor})`,
                  }}
                  className="p-4 text-white flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-white/90">
                      Episode {ep.episodeNumber} · {ep.durationLabel}
                    </p>
                    <h4 className="font-extrabold text-base mt-0.5 leading-snug">
                      {ep.titleHindi}
                    </h4>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                    {isActive && isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </span>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {ep.summaryHindi}
                  </p>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#7C3AED] flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>सीख: {ep.seekhShortTag}</span>
                    </span>
                    <span className="text-xs font-bold text-[#EA580C]">
                      {isActive ? 'चल रहा है' : 'देखें →'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// HOME -> ALL SHOWCASE STRIP FOR KIDS CARTOON
// ============================================================================
export function AllKidsCartoonShowcase({ onOpenCartoons }: AllKidsCartoonShowcaseProps) {
  return (
    <section className="mx-3 my-4 rounded-3xl bg-gradient-to-br from-[#FFFBEB] via-[#FFF7ED] to-[#FDF2F8] border-2 border-[#FDE68A] p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FF6B35] to-[#EC4899] text-white flex items-center justify-center shrink-0 shadow">
            <Tv className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#B45309]">
              100% Original · 2 Minute Funny Hindi Episodes
            </p>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E1B4B]">
              Kids Cartoon — चिंटू, गोलू और चुटकी
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenCartoons()}
          className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF6B35] hover:bg-[#EA580C] text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Sparkles className="w-4 h-4" />
          <span>सभी कार्टून देखें</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Character Quick Intro */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {CARTOON_CHARACTERS.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl bg-white/90 border border-[#FED7AA] p-2.5 flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left"
          >
            <CharacterPortraitSvg id={c.id} />
            <div className="min-w-0">
              <p className="font-extrabold text-xs sm:text-sm text-[#1E1B4B] truncate">{c.nameHindi}</p>
              <p className="text-[11px] font-semibold text-[#B45309] truncate">{c.ageOrTag}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Horizontal Episode Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {KIDS_CARTOON_EPISODES.slice(0, 3).map((ep) => (
          <button
            key={ep.id}
            type="button"
            onClick={() => onOpenCartoons(ep.id)}
            className="text-left rounded-2xl bg-white border border-[#FDE68A] hover:border-[#FF6B35] overflow-hidden shadow-sm transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div
              style={{
                background: `linear-gradient(135deg, ${ep.themeColor}, ${ep.accentColor})`,
              }}
              className="px-3.5 py-3 text-white flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-[11px] font-bold text-white/90">Ep {ep.episodeNumber} · {ep.durationLabel}</p>
                <p className="font-extrabold text-sm leading-snug">{ep.titleHindi}</p>
              </div>
              <span className="w-9 h-9 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </span>
            </div>
            <div className="px-3.5 py-2.5">
              <p className="text-xs font-extrabold text-[#7C3AED]">
                सीख: {ep.seekhShortTag}
              </p>
              <p className="text-[11px] text-slate-600 line-clamp-1 mt-0.5">{ep.seekhHindi}</p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
