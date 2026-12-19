import {
  Calendar,
  Check,
  Clock,
  Crown,
  Edit3,
  Eye,
  Image as ImageIcon,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppLanguage } from '../context/LanguageContext';
import { getAppShareUrl } from '../utils/appShare';
import { checkContentSafety } from '../data/initialData';
import {
  DEFAULT_ROYAL_CARDS,
  ROYAL_CARD_CATEGORIES,
  ROYAL_FRAME_OPTIONS,
  ROYAL_THEME_MAP,
  ROYAL_THEMES,
  type RoyalCardCategory,
  type RoyalCardTemplate,
  type RoyalCardTextFields,
  type RoyalCardUserCustomization,
  type RoyalFrameStyle,
  type RoyalImagePlacement,
  type RoyalImageShape,
  type RoyalMotifType,
  type RoyalThemeDefinition,
} from '../data/royalCardsData';
import {
  auditUploadForCopyright,
  COPYRIGHT_REJECT_BANNER,
  inspectFileForCopyright,
  recordBlockedCopyrightAttempt,
} from '../utils/copyrightGuard';
import { auditSamvadSafety } from '../utils/safetyGuard';

const CUSTOMIZATIONS_STORAGE_KEY = 'darshandhana_samvad_royal_cards_custom_v1';
const USER_CREATED_CARDS_STORAGE_KEY = 'darshandhana_samvad_royal_cards_added_v1';
const CARD_LANG_MODE_STORAGE_KEY = 'darshandhana_royal_card_lang_mode_v1';

const HI_MONTHS = [
  'जनवरी',
  'फरवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितम्बर',
  'अक्टूबर',
  'नवम्बर',
  'दिसम्बर',
];

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatCardDateTimePair(
  isoDate: string,
  time24: string,
  suffixHi?: string,
  suffixEn?: string
): { hi: string; en: string } {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr) || 2027;
  const monthIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  const day = Number(dStr) || 1;

  const [hhStr, mmStr] = time24.split(':');
  const hh = Number(hhStr) || 0;
  const mm = String(Number(mmStr) || 0).padStart(2, '0');
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  const ampmEn = hh < 12 ? 'AM' : 'PM';
  const periodHi = hh >= 4 && hh < 12 ? 'प्रातः' : hh >= 12 && hh < 17 ? 'दोपहर' : hh >= 17 && hh < 20 ? 'सायं' : 'रात्रि';

  const hiDate = `${day} ${HI_MONTHS[monthIdx]} ${year}`;
  const enDate = `${day} ${EN_MONTHS[monthIdx]} ${year}`;
  const hiTime = `${periodHi} ${hour12}:${mm} बजे`;
  const enTime = `${hour12}:${mm} ${ampmEn}`;

  return {
    hi: suffixHi ? `${hiDate} · ${hiTime} · ${suffixHi}` : `${hiDate} · ${hiTime}`,
    en: suffixEn ? `${enDate} · ${enTime} · ${suffixEn}` : `${enDate} · ${enTime}`,
  };
}

export type RoyalCardLanguageMode = 'hi' | 'en' | 'dual';

function loadCardLangMode(): RoyalCardLanguageMode {
  if (typeof window === 'undefined') return 'dual';
  try {
    const raw = window.localStorage.getItem(CARD_LANG_MODE_STORAGE_KEY);
    if (raw === 'hi' || raw === 'en' || raw === 'dual') return raw;
  } catch {
    // ignore storage errors
  }
  return 'dual';
}

function saveCardLangMode(mode: RoyalCardLanguageMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CARD_LANG_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

interface SamvadRoyalCardsGalleryProps {
  onToast: (msg: string) => void;
  onShareCardToMoment: (cardDataUrl: string, caption: string) => void;
  onPostCardToFeed?: (card: {
    title: string;
    caption: string;
    imageUrl: string;
    language?: string;
  }) => void;
}

interface ResolvedRoyalCard {
  template: RoyalCardTemplate;
  theme: RoyalThemeDefinition;
  frameStyle: RoyalFrameStyle;
  cardLangMode: RoyalCardLanguageMode;
  text: RoyalCardTextFields;
  secondaryText?: Partial<RoyalCardTextFields>;
  customImageUrl: string;
  customImageName: string;
  imagePlacement: RoyalImagePlacement;
  imageShape: RoyalImageShape;
  isCustomized: boolean;
}

function loadSavedCustomizations(): Record<string, RoyalCardUserCustomization> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CUSTOMIZATIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, RoyalCardUserCustomization>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCustomizations(map: Record<string, RoyalCardUserCustomization>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOMIZATIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // storage quota fallback
  }
}

function loadUserCreatedCards(): RoyalCardTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(USER_CREATED_CARDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RoyalCardTemplate[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUserCreatedCards(cards: RoyalCardTemplate[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USER_CREATED_CARDS_STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // storage quota fallback
  }
}

async function compressCardPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Empty image'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 960;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.84);
          resolve(compressed || rawDataUrl);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => {
        if (rawDataUrl.startsWith('data:image/')) {
          resolve(rawDataUrl);
        } else {
          reject(new Error('Invalid image'));
        }
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

function drawRoundedRectPath(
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
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawArchPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const archR = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + archR);
  ctx.arc(x + archR, y + archR, archR, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length >= maxLines) break;
      }
    }
    if (lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }
  return lines.slice(0, maxLines);
}

async function renderRoyalCardToDataUrl(
  resolved: ResolvedRoyalCard,
  width = 1080,
  height = 1440,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png'
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const { theme, text, secondaryText, customImageUrl, imagePlacement, imageShape } = resolved;
  const isDual = Boolean(
    secondaryText &&
      (secondaryText.title?.trim() ||
        secondaryText.subtitle?.trim() ||
        secondaryText.message?.trim())
  );

  // 1. Base rich royal gradient
  const grad = ctx.createLinearGradient(0, 0, width * 0.65, height);
  grad.addColorStop(0, theme.canvasBgStart);
  grad.addColorStop(0.52, theme.canvasBgMid);
  grad.addColorStop(1, theme.canvasBgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle center royal glow
  const radial = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    width * 0.05,
    width * 0.5,
    height * 0.45,
    width * 0.65
  );
  radial.addColorStop(0, theme.isLightPaper ? 'rgba(255,255,255,0.45)' : 'rgba(245,211,122,0.12)');
  radial.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // 2. Backdrop image (either user's custom backdrop or theme's velvet artwork)
  if (customImageUrl && imagePlacement === 'backdrop') {
    try {
      const userImg = await loadImageElement(customImageUrl);
      const scale = Math.max(width / userImg.width, height / userImg.height);
      const dw = userImg.width * scale;
      const dh = userImg.height * scale;
      ctx.drawImage(userImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.fillStyle = theme.isLightPaper ? 'rgba(255, 250, 238, 0.72)' : 'rgba(18, 4, 9, 0.56)';
      ctx.fillRect(0, 0, width, height);
    } catch {
      // keep gradient
    }
  } else if (theme.artImage) {
    try {
      const artImg = await loadImageElement(theme.artImage);
      const [cx, cy, cw, ch] = theme.artCrop || [0, 0, 1, 1];
      const sx = artImg.width * cx;
      const sy = artImg.height * cy;
      const sw = artImg.width * cw;
      const sh = artImg.height * ch;
      ctx.drawImage(artImg, sx, sy, sw, sh, 0, 0, width, height);
      ctx.fillStyle = theme.artScrimRgba || 'rgba(18, 4, 10, 0.42)';
      ctx.fillRect(0, 0, width, height);
    } catch {
      // keep gradient
    }
  }

  // 3. Ornate Royal Double Gold Border & Arch
  const padOuter = Math.round(width * 0.052);
  const padInner = Math.round(width * 0.074);

  ctx.strokeStyle = theme.goldPrimary;
  ctx.lineWidth = Math.max(3, Math.round(width * 0.0045));
  drawRoundedRectPath(ctx, padOuter, padOuter, width - padOuter * 2, height - padOuter * 2, 26);
  ctx.stroke();

  ctx.strokeStyle = theme.goldSecondary;
  ctx.lineWidth = Math.max(1.5, Math.round(width * 0.0022));
  drawRoundedRectPath(ctx, padInner, padInner, width - padInner * 2, height - padInner * 2, 18);
  ctx.stroke();

  // Royal top scalloped arch line
  ctx.save();
  ctx.strokeStyle = theme.goldPrimary;
  ctx.lineWidth = Math.max(2, Math.round(width * 0.0028));
  ctx.beginPath();
  ctx.moveTo(padInner + 40, padInner + 92);
  ctx.quadraticCurveTo(width * 0.25, padInner + 42, width * 0.5, padInner + 18);
  ctx.quadraticCurveTo(width * 0.75, padInner + 42, width - padInner - 40, padInner + 92);
  ctx.stroke();
  ctx.restore();

  // Four corner diamond ornaments
  const corners = [
    [padOuter + 24, padOuter + 24],
    [width - padOuter - 24, padOuter + 24],
    [padOuter + 24, height - padOuter - 24],
    [width - padOuter - 24, height - padOuter - 24],
  ];
  ctx.fillStyle = theme.goldPrimary;
  for (const [x, y] of corners) {
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 14, y);
    ctx.lineTo(x, y + 14);
    ctx.lineTo(x - 14, y);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Content layout vertical cursor
  let cursorY = Math.round(height * 0.145);
  const centerX = width / 2;
  const textMaxW = Math.round(width * 0.74);

  // Top Royal Invocation
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = theme.goldPrimary;
  ctx.font = `700 ${Math.round(width * 0.031)}px Georgia, "Times New Roman", serif`;
  const invLines = wrapCanvasText(ctx, text.invocation, textMaxW, 2);
  for (const line of invLines) {
    ctx.fillText(line, centerX, cursorY);
    cursorY += Math.round(width * 0.044);
  }

  // Decorative gold divider
  cursorY += Math.round(height * 0.008);
  ctx.strokeStyle = theme.goldPrimary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX - width * 0.16, cursorY);
  ctx.lineTo(centerX + width * 0.16, cursorY);
  ctx.stroke();
  ctx.fillStyle = theme.goldPrimary;
  ctx.beginPath();
  ctx.arc(centerX, cursorY, 6, 0, Math.PI * 2);
  ctx.fill();
  cursorY += Math.round(height * 0.028);

  // Optional User Photo inside Royal Frame
  const hasPortraitPhoto = Boolean(customImageUrl && imagePlacement === 'frame');
  if (hasPortraitPhoto) {
    try {
      const userImg = await loadImageElement(customImageUrl);
      const frameW = Math.round(width * 0.34);
      const frameH = imageShape === 'circle' ? frameW : Math.round(width * 0.38);
      const fx = Math.round(centerX - frameW / 2);
      const fy = cursorY;

      ctx.save();
      if (imageShape === 'circle') {
        ctx.beginPath();
        ctx.arc(centerX, fy + frameW / 2, frameW / 2, 0, Math.PI * 2);
        ctx.closePath();
      } else if (imageShape === 'arch') {
        drawArchPath(ctx, fx, fy, frameW, frameH);
      } else {
        drawRoundedRectPath(ctx, fx, fy, frameW, frameH, 24);
      }
      ctx.clip();

      const imgScale = Math.max(frameW / userImg.width, frameH / userImg.height);
      const dw = userImg.width * imgScale;
      const dh = userImg.height * imgScale;
      ctx.drawImage(userImg, centerX - dw / 2, fy + frameH / 2 - dh / 2, dw, dh);
      ctx.restore();

      // Gold frame outline
      ctx.save();
      ctx.strokeStyle = theme.goldPrimary;
      ctx.lineWidth = Math.max(4, Math.round(width * 0.0055));
      if (imageShape === 'circle') {
        ctx.beginPath();
        ctx.arc(centerX, fy + frameW / 2, frameW / 2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (imageShape === 'arch') {
        drawArchPath(ctx, fx, fy, frameW, frameH);
        ctx.stroke();
      } else {
        drawRoundedRectPath(ctx, fx, fy, frameW, frameH, 24);
        ctx.stroke();
      }
      ctx.restore();

      cursorY += frameH + Math.round(height * 0.032);
    } catch {
      cursorY += Math.round(height * 0.02);
    }
  } else {
    cursorY += Math.round(height * (isDual ? 0.036 : 0.065));
  }

  // Main Royal Title
  ctx.fillStyle = theme.textPrimary;
  const titleFontSize = Math.round(
    width * (hasPortraitPhoto ? (isDual ? 0.056 : 0.064) : isDual ? 0.066 : 0.076)
  );
  ctx.font = `700 ${titleFontSize}px Georgia, "Times New Roman", serif`;
  const titleLines = wrapCanvasText(ctx, text.title, textMaxW, 2);
  for (const line of titleLines) {
    ctx.fillText(line, centerX, cursorY);
    cursorY += Math.round(titleFontSize * 1.18);
  }

  // Dual Language Secondary Title
  if (isDual && secondaryText?.title?.trim()) {
    ctx.fillStyle = theme.goldSecondary;
    const secTitleSize = Math.round(width * (hasPortraitPhoto ? 0.032 : 0.036));
    ctx.font = `700 ${secTitleSize}px Georgia, "Times New Roman", serif`;
    const secTitleLines = wrapCanvasText(ctx, secondaryText.title, textMaxW, 1);
    for (const line of secTitleLines) {
      ctx.fillText(line, centerX, cursorY);
      cursorY += Math.round(secTitleSize * 1.24);
    }
  }

  // Subtitle
  cursorY += Math.round(height * 0.006);
  ctx.fillStyle = theme.goldPrimary;
  const subFontSize = Math.round(width * (isDual ? 0.03 : 0.034));
  ctx.font = `600 ${subFontSize}px system-ui, -apple-system, sans-serif`;
  const subLines = wrapCanvasText(ctx, text.subtitle, textMaxW, 2);
  for (const line of subLines) {
    ctx.fillText(line, centerX, cursorY);
    cursorY += Math.round(subFontSize * 1.32);
  }

  // Dual Language Secondary Subtitle
  if (isDual && secondaryText?.subtitle?.trim()) {
    ctx.fillStyle = theme.goldSecondary;
    const secSubSize = Math.round(width * 0.025);
    ctx.font = `600 ${secSubSize}px system-ui, -apple-system, sans-serif`;
    const secSubLines = wrapCanvasText(ctx, secondaryText.subtitle, textMaxW, 1);
    for (const line of secSubLines) {
      ctx.fillText(line, centerX, cursorY);
      cursorY += Math.round(secSubSize * 1.3);
    }
  }

  // Ornamental small separator
  cursorY += Math.round(height * 0.012);
  ctx.strokeStyle = theme.goldSecondary;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(centerX - width * 0.11, cursorY);
  ctx.lineTo(centerX + width * 0.11, cursorY);
  ctx.stroke();
  cursorY += Math.round(height * 0.018);

  // Main Written Message
  ctx.fillStyle = theme.textMuted;
  const msgFontSize = Math.round(width * (hasPortraitPhoto ? 0.025 : isDual ? 0.027 : 0.031));
  ctx.font = `500 ${msgFontSize}px system-ui, -apple-system, sans-serif`;
  const msgLines = wrapCanvasText(
    ctx,
    text.message,
    textMaxW,
    hasPortraitPhoto ? (isDual ? 2 : 4) : isDual ? 3 : 5
  );
  for (const line of msgLines) {
    ctx.fillText(line, centerX, cursorY);
    cursorY += Math.round(msgFontSize * 1.42);
  }

  // Dual Language Secondary Message
  if (isDual && secondaryText?.message?.trim()) {
    cursorY += Math.round(height * 0.006);
    ctx.fillStyle = theme.textMuted;
    const secMsgSize = Math.round(width * 0.022);
    ctx.font = `500 ${secMsgSize}px system-ui, -apple-system, sans-serif`;
    const secMsgLines = wrapCanvasText(ctx, secondaryText.message, textMaxW, 2);
    for (const line of secMsgLines) {
      ctx.fillText(line, centerX, cursorY);
      cursorY += Math.round(secMsgSize * 1.36);
    }
  }

  // Bottom Event Details & Sender (anchored neatly above bottom border)
  const senderY = Math.round(height * 0.862);
  const eventY = Math.round(height * 0.792);

  const combinedEvent =
    isDual && secondaryText?.eventDetails?.trim() && secondaryText.eventDetails.trim() !== text.eventDetails.trim()
      ? `${text.eventDetails} · ${secondaryText.eventDetails}`
      : text.eventDetails;

  if (combinedEvent.trim()) {
    ctx.fillStyle = theme.goldPrimary;
    const evSize = Math.round(width * (isDual ? 0.024 : 0.027));
    ctx.font = `700 ${evSize}px system-ui, -apple-system, sans-serif`;
    const evLines = wrapCanvasText(ctx, combinedEvent, textMaxW, 2);
    let ey = Math.max(cursorY + 14, eventY);
    for (const line of evLines) {
      ctx.fillText(line, centerX, ey);
      ey += Math.round(evSize * 1.35);
    }
  }

  const combinedSender =
    isDual && secondaryText?.sender?.trim() && secondaryText.sender.trim() !== text.sender.trim()
      ? `${text.sender} · ${secondaryText.sender}`
      : text.sender;

  if (combinedSender.trim()) {
    ctx.fillStyle = theme.textPrimary;
    const sndSize = Math.round(width * (isDual ? 0.025 : 0.029));
    ctx.font = `700 ${sndSize}px Georgia, "Times New Roman", serif`;
    const sndLines = wrapCanvasText(ctx, combinedSender, textMaxW, 1);
    if (sndLines[0]) {
      ctx.fillText(sndLines[0], centerX, senderY);
    }
  }

  return mimeType === 'image/jpeg'
    ? canvas.toDataURL('image/jpeg', 0.88)
    : canvas.toDataURL('image/png');
}

function RoyalMotifSvg({
  motif,
  color,
  size = 24,
}: {
  motif: RoyalMotifType;
  color: string;
  size?: number;
}) {
  switch (motif) {
    case 'crown':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M4 23L7 10L12.5 15.5L16 7L19.5 15.5L25 10L28 23H4Z"
            stroke={color}
            strokeWidth="1.8"
            strokeLinejoin="round"
            fill={color}
            fillOpacity="0.22"
          />
          <circle cx="16" cy="5.5" r="1.6" fill={color} />
          <circle cx="6.5" cy="8.5" r="1.3" fill={color} />
          <circle cx="25.5" cy="8.5" r="1.3" fill={color} />
          <line x1="6" y1="26" x2="26" y2="26" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'diya':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 5C18.8 8.8 19.5 11.4 16 14.5C12.5 11.4 13.2 8.8 16 5Z"
            fill={color}
          />
          <path
            d="M5 18C7 24.2 11.2 26.5 16 26.5C20.8 26.5 25 24.2 27 18C22.5 20 9.5 20 5 18Z"
            stroke={color}
            strokeWidth="1.8"
            fill={color}
            fillOpacity="0.24"
          />
        </svg>
      );
    case 'lotus':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 6C19 11.2 19.8 16.5 16 22C12.2 16.5 13 11.2 16 6Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.26"
          />
          <path
            d="M16 22C10.8 20.5 7 16.8 6.5 11.5C10.8 12.6 14 16 16 22Z"
            stroke={color}
            strokeWidth="1.5"
            fill={color}
            fillOpacity="0.16"
          />
          <path
            d="M16 22C21.2 20.5 25 16.8 25.5 11.5C21.2 12.6 18 16 16 22Z"
            stroke={color}
            strokeWidth="1.5"
            fill={color}
            fillOpacity="0.16"
          />
          <path d="M8 25H24" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'rings':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="12.5" cy="17.5" r="7.2" stroke={color} strokeWidth="1.9" />
          <circle cx="19.5" cy="17.5" r="7.2" stroke={color} strokeWidth="1.9" />
          <path d="M16 6L18 9.2L16 11.2L14 9.2L16 6Z" fill={color} />
        </svg>
      );
    case 'ganesha_kalash':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M11 12H21C23.8 15 24 21 20.5 24.8H11.5C8 21 8.2 15 11 12Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.22"
          />
          <circle cx="16" cy="9.2" r="2.7" stroke={color} strokeWidth="1.6" />
          <path d="M10 10C11.5 8 13.5 7.5 14 9" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M22 10C20.5 8 18.5 7.5 18 9" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10 27H22" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'palace':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 5C19.8 8.5 21.5 11.2 21.5 14H10.5C10.5 11.2 12.2 8.5 16 5Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.22"
          />
          <path d="M7 14H25V26H7V14Z" stroke={color} strokeWidth="1.6" />
          <path d="M13 26V20C13 18.3 14.3 17 16 17C17.7 17 19 18.3 19 20V26" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'cake':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M16 5.5C17.2 7.2 17.2 8.8 16 9.8C14.8 8.8 14.8 7.2 16 5.5Z" fill={color} />
          <line x1="16" y1="10" x2="16" y2="14" stroke={color} strokeWidth="1.7" />
          <rect x="8" y="14" width="16" height="5" rx="2" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.2" />
          <rect x="6" y="19" width="20" height="7" rx="2" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.16" />
        </svg>
      );
    case 'peacock':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 5C22.5 8 25 14.5 22 22C19.5 25 12.5 25 10 22C7 14.5 9.5 8 16 5Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.18"
          />
          <ellipse cx="16" cy="14" rx="3.4" ry="4.6" stroke={color} strokeWidth="1.6" />
          <circle cx="16" cy="14" r="1.5" fill={color} />
          <path d="M16 24V28" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'roses':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="14" r="6.5" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.2" />
          <path d="M13.5 14C13.5 12.2 15 11 16.5 11.4C18 11.8 18.6 13.5 17.8 15C17 16.5 14.5 16.6 13.5 14Z" stroke={color} strokeWidth="1.5" />
          <path d="M16 20.5V27" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16 24C13 24 11 22.5 10.5 21" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M16 24C19 24 21 22.5 21.5 21" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 4L18.8 12.2L27.5 12.5L20.6 17.8L23 26.2L16 21.3L9 26.2L11.4 17.8L4.5 12.5L13.2 12.2L16 4Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.24"
          />
        </svg>
      );
  }
}

function RoyalFrameOverlay({
  frameStyle,
  goldPrimary,
  goldSecondary,
}: {
  frameStyle: RoyalFrameStyle;
  goldPrimary: string;
  goldSecondary: string;
}) {
  return (
    <svg
      viewBox="0 0 300 400"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full"
      aria-hidden="true"
    >
      {/* Outer royal border */}
      <rect
        x="11"
        y="11"
        width="278"
        height="378"
        rx="14"
        fill="none"
        stroke={goldPrimary}
        strokeWidth="1.8"
        strokeOpacity="0.88"
      />
      {/* Inner delicate filigree line */}
      <rect
        x="18"
        y="18"
        width="264"
        height="364"
        rx="10"
        fill="none"
        stroke={goldSecondary}
        strokeWidth="0.95"
        strokeOpacity="0.72"
        strokeDasharray={frameStyle === 'velvet_filigree' || frameStyle === 'baroque_floral' ? '4 3' : undefined}
      />

      {/* Distinct architectural silhouette per Royal Frame Style */}
      {(frameStyle === 'mughal_arch' || frameStyle === 'shahi_darbar') && (
        <path
          d="M 26 74 Q 44 46 86 44 Q 124 42 150 22 Q 176 42 214 44 Q 256 46 274 74"
          fill="none"
          stroke={goldPrimary}
          strokeWidth="1.6"
          strokeOpacity="0.9"
        />
      )}

      {frameStyle === 'palace_pillars' && (
        <>
          <line x1="28" y1="42" x2="28" y2="358" stroke={goldPrimary} strokeWidth="1.4" strokeOpacity="0.55" />
          <line x1="272" y1="42" x2="272" y2="358" stroke={goldPrimary} strokeWidth="1.4" strokeOpacity="0.55" />
          <path d="M 28 54 Q 150 18 272 54" fill="none" stroke={goldPrimary} strokeWidth="1.6" strokeOpacity="0.82" />
        </>
      )}

      {(frameStyle === 'rajput_crest' || frameStyle === 'peacock_crown') && (
        <>
          <path
            d="M 54 34 L 150 18 L 246 34"
            fill="none"
            stroke={goldPrimary}
            strokeWidth="1.4"
            strokeOpacity="0.82"
          />
          <path
            d="M 54 366 L 150 382 L 246 366"
            fill="none"
            stroke={goldPrimary}
            strokeWidth="1.4"
            strokeOpacity="0.82"
          />
        </>
      )}

      {frameStyle === 'lotus_mandala' && (
        <>
          <circle cx="150" cy="24" r="14" fill="none" stroke={goldPrimary} strokeWidth="1.1" strokeOpacity="0.65" />
          <circle cx="150" cy="376" r="14" fill="none" stroke={goldPrimary} strokeWidth="1.1" strokeOpacity="0.65" />
        </>
      )}

      {frameStyle === 'imperial_double' && (
        <rect
          x="24"
          y="24"
          width="252"
          height="352"
          rx="6"
          fill="none"
          stroke={goldPrimary}
          strokeWidth="1.1"
          strokeOpacity="0.55"
        />
      )}

      {frameStyle === 'starlight_crest' && (
        <>
          <circle cx="46" cy="46" r="2.2" fill={goldPrimary} fillOpacity="0.8" />
          <circle cx="254" cy="46" r="2.2" fill={goldPrimary} fillOpacity="0.8" />
          <circle cx="46" cy="354" r="2.2" fill={goldPrimary} fillOpacity="0.8" />
          <circle cx="254" cy="354" r="2.2" fill={goldPrimary} fillOpacity="0.8" />
          <circle cx="150" cy="24" r="2.8" fill={goldPrimary} />
          <circle cx="150" cy="376" r="2.8" fill={goldPrimary} />
        </>
      )}

      {/* Four Ornate Corner Filigree Brackets */}
      {[
        'M 18 44 L 18 18 L 44 18 M 24 38 Q 24 24 38 24',
        'M 282 44 L 282 18 L 256 18 M 276 38 Q 276 24 262 24',
        'M 18 356 L 18 382 L 44 382 M 24 362 Q 24 376 38 376',
        'M 282 356 L 282 382 L 256 382 M 276 362 Q 276 376 262 376',
      ].map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill="none"
          stroke={goldPrimary}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

function RoyalCardPreview({
  resolved,
  size = 'card',
}: {
  resolved: ResolvedRoyalCard;
  size?: 'card' | 'preview';
}) {
  const {
    template,
    theme,
    frameStyle,
    text,
    secondaryText,
    customImageUrl,
    imagePlacement,
    imageShape,
  } = resolved;
  const isLarge = size === 'preview';
  const hasPortraitPhoto = Boolean(customImageUrl && imagePlacement === 'frame');
  const isDual = Boolean(
    secondaryText &&
      (secondaryText.title?.trim() ||
        secondaryText.subtitle?.trim() ||
        secondaryText.message?.trim())
  );

  // Scale art image slightly to crop out generated photo margins cleanly
  const artTransformClass =
    theme.id === 'trend-rainbow-rangoli-2027'
      ? 'scale-[1.35]'
      : theme.id === 'rajput-maroon-art'
      ? 'scale-[1.27]'
      : theme.id === 'crimson-diya-art' || theme.id === 'sapphire-crown-art'
      ? 'scale-[1.2]'
      : 'scale-[1.03]';

  return (
    <div
      style={{ background: theme.bgGradientCss }}
      className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl select-none shadow-md"
    >
      {/* Backdrop Artwork Layer */}
      {customImageUrl && imagePlacement === 'backdrop' ? (
        <>
          <img
            src={customImageUrl}
            alt={text.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            style={{
              background: theme.isLightPaper
                ? 'rgba(255, 250, 238, 0.72)'
                : 'rgba(18, 4, 9, 0.56)',
            }}
            className="absolute inset-0"
          />
        </>
      ) : theme.artImage ? (
        <>
          <img
            src={theme.artImage}
            alt={template.designLabelEn}
            className={`absolute inset-0 w-full h-full object-cover ${artTransformClass}`}
          />
          <div
            style={{ background: theme.artScrimRgba || 'rgba(18, 4, 9, 0.42)' }}
            className="absolute inset-0"
          />
        </>
      ) : (
        <div
          style={{
            background: theme.isLightPaper
              ? 'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.65), transparent 68%)'
              : 'radial-gradient(circle at 50% 35%, rgba(245,211,122,0.16), transparent 68%)',
          }}
          className="absolute inset-0"
        />
      )}

      {/* Ornate Royal SVG Border Frame */}
      <RoyalFrameOverlay
        frameStyle={frameStyle}
        goldPrimary={theme.goldPrimary}
        goldSecondary={theme.goldSecondary}
      />

      {/* Typography & Optional Portrait Content */}
      <div
        className={`relative z-10 h-full w-full flex flex-col items-center justify-between text-center ${
          isLarge ? 'px-7 py-7 sm:px-9 sm:py-9' : 'px-4 py-4'
        }`}
      >
        {/* Top Crest + Invocation */}
        <div className="flex flex-col items-center gap-0.5 w-full">
          <RoyalMotifSvg
            motif={template.motif}
            color={theme.goldPrimary}
            size={isLarge ? 28 : 18}
          />
          <p
            style={{ color: theme.goldPrimary }}
            className={`font-serif font-bold tracking-wide leading-tight line-clamp-1 ${
              isLarge ? 'text-xs sm:text-sm' : 'text-[9px]'
            }`}
          >
            {text.invocation}
          </p>
          <div className="flex items-center gap-1.5 w-2/5 justify-center opacity-80">
            <span style={{ backgroundColor: theme.goldPrimary }} className="h-[1px] flex-1" />
            <span style={{ backgroundColor: theme.goldPrimary }} className="w-1.5 h-1.5 rotate-45 shrink-0" />
            <span style={{ backgroundColor: theme.goldPrimary }} className="h-[1px] flex-1" />
          </div>
        </div>

        {/* Center Focus: Optional Custom Photo + Primary & Dual Language Text */}
        <div className={`flex flex-col items-center w-full ${isLarge ? 'gap-1.5' : 'gap-1'}`}>
          {hasPortraitPhoto && (
            <div
              style={{ borderColor: theme.goldPrimary }}
              className={`overflow-hidden border-2 shadow-lg shrink-0 ${
                imageShape === 'circle'
                  ? 'rounded-full'
                  : imageShape === 'arch'
                  ? 'rounded-t-full rounded-b-lg'
                  : 'rounded-xl'
              } ${
                isLarge
                  ? imageShape === 'circle'
                    ? 'w-24 h-24 sm:w-28 sm:h-28'
                    : 'w-24 h-28 sm:w-28 sm:h-32'
                  : imageShape === 'circle'
                  ? 'w-14 h-14'
                  : 'w-14 h-16'
              }`}
            >
              <img
                src={customImageUrl}
                alt={text.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <h4
            style={{ color: theme.textPrimary }}
            className={`font-serif font-extrabold leading-tight tracking-tight line-clamp-2 ${
              isLarge
                ? hasPortraitPhoto
                  ? 'text-lg sm:text-xl'
                  : isDual
                  ? 'text-xl sm:text-2xl'
                  : 'text-2xl sm:text-3xl'
                : hasPortraitPhoto
                ? 'text-xs sm:text-sm'
                : isDual
                ? 'text-sm sm:text-base'
                : 'text-base sm:text-lg'
            }`}
          >
            {text.title}
          </h4>

          {isDual && secondaryText?.title && (
            <p
              style={{ color: theme.goldSecondary }}
              className={`font-serif font-bold leading-tight line-clamp-1 ${
                isLarge ? 'text-xs sm:text-sm' : 'text-[10px]'
              }`}
            >
              {secondaryText.title}
            </p>
          )}

          {text.subtitle && (
            <p
              style={{ color: theme.goldPrimary }}
              className={`font-bold leading-snug line-clamp-2 ${
                isLarge ? 'text-xs sm:text-sm' : 'text-[9.5px]'
              }`}
            >
              {text.subtitle}
            </p>
          )}

          {isDual && secondaryText?.subtitle && (
            <p
              style={{ color: theme.goldSecondary }}
              className={`font-semibold leading-tight line-clamp-1 opacity-90 ${
                isLarge ? 'text-[11px] sm:text-xs' : 'text-[8.5px]'
              }`}
            >
              {secondaryText.subtitle}
            </p>
          )}

          {text.message && (
            <p
              style={{ color: theme.textMuted }}
              className={`leading-snug max-w-[92%] ${
                isLarge
                  ? hasPortraitPhoto
                    ? 'text-[11px] sm:text-xs line-clamp-3'
                    : isDual
                    ? 'text-[11px] sm:text-xs line-clamp-3'
                    : 'text-xs sm:text-sm line-clamp-5'
                  : hasPortraitPhoto || isDual
                  ? 'text-[9px] line-clamp-2'
                  : 'text-[10px] line-clamp-3'
              }`}
            >
              {text.message}
            </p>
          )}

          {isDual && secondaryText?.message && (
            <p
              style={{ color: theme.textMuted }}
              className={`leading-snug max-w-[90%] opacity-85 ${
                isLarge ? 'text-[10px] sm:text-[11px] line-clamp-2' : 'text-[8px] line-clamp-1'
              }`}
            >
              {secondaryText.message}
            </p>
          )}
        </div>

        {/* Bottom Event Details & Family Signature */}
        <div className="flex flex-col items-center gap-0.5 w-full pt-0.5">
          {text.eventDetails && (
            <p
              style={{ color: theme.goldPrimary }}
              className={`font-bold leading-snug line-clamp-2 ${
                isLarge ? 'text-[10.5px] sm:text-xs' : 'text-[8px]'
              }`}
            >
              {text.eventDetails}
              {isDual && secondaryText?.eventDetails && secondaryText.eventDetails !== text.eventDetails
                ? ` · ${secondaryText.eventDetails}`
                : ''}
            </p>
          )}
          <div className="w-1/3 h-[1px] opacity-60" style={{ backgroundColor: theme.goldSecondary }} />
          {text.sender && (
            <p
              style={{ color: theme.textPrimary }}
              className={`font-serif font-bold line-clamp-1 ${
                isLarge ? 'text-[11px] sm:text-xs' : 'text-[9px]'
              }`}
            >
              {text.sender}
              {isDual && secondaryText?.sender && secondaryText.sender !== text.sender
                ? ` · ${secondaryText.sender}`
                : ''}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function SamvadRoyalCardsGallery({
  onToast,
  onShareCardToMoment,
  onPostCardToFeed,
}: SamvadRoyalCardsGalleryProps) {
  const { lang, t } = useAppLanguage();

  const [activeCategory, setActiveCategory] = useState<'all' | RoyalCardCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardLangMode, setCardLangMode] = useState<RoyalCardLanguageMode>(() => loadCardLangMode());
  const [customizations, setCustomizations] = useState<Record<string, RoyalCardUserCustomization>>(
    () => loadSavedCustomizations()
  );
  const [userCards, setUserCards] = useState<RoyalCardTemplate[]>(() => loadUserCreatedCards());

  const handleChangeCardLangMode = (nextMode: RoyalCardLanguageMode) => {
    setCardLangMode(nextMode);
    saveCardLangMode(nextMode);
  };

  // Preview & Editor Modal States
  const [previewCardId, setPreviewCardId] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Live Editor Draft States (Primary + Dual Secondary Language)
  const [draftText, setDraftText] = useState<RoyalCardTextFields>({
    invocation: '',
    title: '',
    subtitle: '',
    message: '',
    eventDetails: '',
    sender: '',
  });
  const [draftSecondaryText, setDraftSecondaryText] = useState<RoyalCardTextFields>({
    invocation: '',
    title: '',
    subtitle: '',
    message: '',
    eventDetails: '',
    sender: '',
  });
  const [draftThemeId, setDraftThemeId] = useState<string>(ROYAL_THEMES[0].id);
  const [draftFrameStyle, setDraftFrameStyle] = useState<RoyalFrameStyle>('mughal_arch');
  const [draftImageUrl, setDraftImageUrl] = useState<string>('');
  const [draftImageName, setDraftImageName] = useState<string>('');
  const [draftImagePlacement, setDraftImagePlacement] = useState<RoyalImagePlacement>('frame');
  const [draftImageShape, setDraftImageShape] = useState<RoyalImageShape>('arch');
  const [draftPickerDate, setDraftPickerDate] = useState<string>('2027-01-01');
  const [draftPickerTime, setDraftPickerTime] = useState<string>('19:00');
  const [editorError, setEditorError] = useState<{ banner: string; reason: string } | null>(null);
  const [busyAction, setBusyAction] = useState<'share' | 'native_share' | 'download' | null>(null);
  const [shareSheetCard, setShareSheetCard] = useState<ResolvedRoyalCard | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareYtCopied, setShareYtCopied] = useState(false);
  const [confirmDeleteCustomId, setConfirmDeleteCustomId] = useState<string | null>(null);

  // Create New Royal Card category selector
  const [newCardCategory, setNewCardCategory] = useState<RoyalCardCategory>('greeting');

  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const allTemplates = useMemo(
    () => [...userCards, ...DEFAULT_ROYAL_CARDS],
    [userCards]
  );

  const primaryLangKey: 'hi' | 'en' =
    cardLangMode === 'hi' ? 'hi' : cardLangMode === 'en' ? 'en' : lang === 'en' ? 'en' : 'hi';
  const secondaryLangKey: 'hi' | 'en' = primaryLangKey === 'hi' ? 'en' : 'hi';

  const pickTemplateFields = (
    template: RoyalCardTemplate,
    custom: RoyalCardUserCustomization | undefined,
    langKey: 'hi' | 'en'
  ): RoyalCardTextFields => {
    const baseCopy = langKey === 'hi' ? template.defaultCopy.hi : template.defaultCopy.en;
    const savedMap = langKey === 'hi' ? custom?.textHi : custom?.textEn;
    if (savedMap) {
      return {
        invocation: savedMap.invocation ?? baseCopy.invocation,
        title: savedMap.title ?? baseCopy.title,
        subtitle: savedMap.subtitle ?? baseCopy.subtitle,
        message: savedMap.message ?? baseCopy.message,
        eventDetails: savedMap.eventDetails?.trim() ? savedMap.eventDetails : baseCopy.eventDetails,
        sender: savedMap.sender ?? baseCopy.sender,
      };
    }
    if (custom?.manualText && langKey === primaryLangKey) {
      return custom.manualText;
    }
    return baseCopy;
  };

  const resolveCard = (template: RoyalCardTemplate): ResolvedRoyalCard => {
    const custom = customizations[template.id];
    const text = pickTemplateFields(template, custom, primaryLangKey);
    const secondaryText =
      cardLangMode === 'dual'
        ? pickTemplateFields(template, custom, secondaryLangKey)
        : undefined;

    const resolvedTheme =
      ROYAL_THEME_MAP[custom?.themeId || template.themeId] || ROYAL_THEMES[0];

    return {
      template,
      theme: resolvedTheme,
      frameStyle: custom?.frameStyle || template.frameStyle,
      cardLangMode,
      text,
      secondaryText,
      customImageUrl: custom?.customImageUrl || '',
      customImageName: custom?.customImageName || '',
      imagePlacement: custom?.imagePlacement || 'frame',
      imageShape: custom?.imageShape || 'arch',
      isCustomized: Boolean(custom),
    };
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<'all' | RoyalCardCategory, number> = {
      all: allTemplates.length,
      newyear2027: 0,
      greeting: 0,
      shaadi: 0,
      anniversary: 0,
      birthday: 0,
    };
    for (const c of allTemplates) {
      counts[c.category] += 1;
    }
    return counts;
  }, [allTemplates]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTemplates
      .filter((tpl) => activeCategory === 'all' || tpl.category === activeCategory)
      .map((tpl) => resolveCard(tpl))
      .filter((item) => {
        if (!q) return true;
        const haystack = [
          item.template.designLabelHi,
          item.template.designLabelEn,
          item.template.category,
          item.text.invocation,
          item.text.title,
          item.text.subtitle,
          item.text.message,
          item.text.eventDetails,
          item.text.sender,
          item.secondaryText?.title || '',
          item.secondaryText?.subtitle || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [allTemplates, activeCategory, searchQuery, customizations, lang, cardLangMode]);

  const previewResolved = useMemo(() => {
    if (!previewCardId) return null;
    const tpl = allTemplates.find((c) => c.id === previewCardId);
    return tpl ? resolveCard(tpl) : null;
  }, [previewCardId, allTemplates, customizations, lang, cardLangMode]);

  const editingTemplate = useMemo(() => {
    if (!editingCardId) return null;
    return allTemplates.find((c) => c.id === editingCardId) || null;
  }, [editingCardId, allTemplates]);

  // Live preview object inside Editor Modal
  const liveEditorResolved = useMemo<ResolvedRoyalCard | null>(() => {
    if (!editingTemplate) return null;
    return {
      template: editingTemplate,
      theme: ROYAL_THEME_MAP[draftThemeId] || ROYAL_THEMES[0],
      frameStyle: draftFrameStyle,
      cardLangMode,
      text: draftText,
      secondaryText: cardLangMode === 'dual' ? draftSecondaryText : undefined,
      customImageUrl: draftImageUrl,
      customImageName: draftImageName,
      imagePlacement: draftImagePlacement,
      imageShape: draftImageShape,
      isCustomized: true,
    };
  }, [
    editingTemplate,
    draftThemeId,
    draftFrameStyle,
    cardLangMode,
    draftText,
    draftSecondaryText,
    draftImageUrl,
    draftImageName,
    draftImagePlacement,
    draftImageShape,
  ]);

  // Close lightbox/modals with ESC
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingCardId) setEditingCardId(null);
        else if (previewCardId) setPreviewCardId(null);
        else if (createModalOpen) setCreateModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingCardId, previewCardId, createModalOpen]);

  const openEditorForCard = (template: RoyalCardTemplate) => {
    const custom = customizations[template.id];
    const resolved = resolveCard(template);
    const secFields = pickTemplateFields(template, custom, secondaryLangKey);
    setEditingCardId(template.id);
    setDraftText({ ...resolved.text });
    setDraftSecondaryText({ ...secFields });
    setDraftThemeId(resolved.theme.id);
    setDraftFrameStyle(resolved.frameStyle);
    setDraftImageUrl(resolved.customImageUrl);
    setDraftImageName(resolved.customImageName);
    setDraftImagePlacement(resolved.imagePlacement);
    setDraftImageShape(resolved.imageShape);
    setDraftPickerDate(template.category === 'newyear2027' ? '2027-01-01' : new Date().toISOString().slice(0, 10));
    setDraftPickerTime(template.category === 'newyear2027' ? '00:00' : '19:00');
    setEditorError(null);
    setPreviewCardId(null);
  };

  const handleApplyQuickDateTime = (nextDate: string, nextTime: string) => {
    setDraftPickerDate(nextDate);
    setDraftPickerTime(nextTime);
    const formatted = formatCardDateTimePair(nextDate, nextTime);
    setDraftText((prev) => ({
      ...prev,
      eventDetails: primaryLangKey === 'hi' ? formatted.hi : formatted.en,
    }));
    setDraftSecondaryText((prev) => ({
      ...prev,
      eventDetails: secondaryLangKey === 'hi' ? formatted.hi : formatted.en,
    }));
  };

  const validateDraftSafety = (fields: RoyalCardTextFields, fileName: string): boolean => {
    const allText = [
      fields.invocation,
      fields.title,
      fields.subtitle,
      fields.message,
      fields.eventDetails,
      fields.sender,
    ];

    const illegal = auditSamvadSafety([...allText, fileName]);
    if (!illegal.safe) {
      setEditorError({ banner: illegal.banner, reason: illegal.reason });
      onToast(illegal.banner);
      return false;
    }

    const joined = allText.join(' ');
    const safety = checkContentSafety(joined);
    if (!safety.safe) {
      setEditorError({
        banner: t('सुरक्षा नियम उल्लंघन', 'Safety Policy Violation'),
        reason:
          safety.reason ||
          t('असुरक्षित या आपत्तिजनक टेक्स्ट की अनुमति नहीं है।', 'Unsafe text is not allowed.'),
      });
      return false;
    }

    const copyright = auditUploadForCopyright({
      textParts: allText,
      fileName: fileName || undefined,
    });
    if (!copyright.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: 'SamvadRoyalCards',
        fileName: fileName || undefined,
        snippet: joined.slice(0, 90),
        reason: copyright.reason,
      });
      setEditorError({ banner: copyright.banner, reason: copyright.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      return false;
    }

    setEditorError(null);
    return true;
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditorError(null);

    if (!file.type.startsWith('image/')) {
      onToast(t('कृपया सही फोटो (JPG/PNG/WebP) चुनें।', 'Please select a valid photo (JPG/PNG/WebP).'));
      e.target.value = '';
      return;
    }

    const audit = await inspectFileForCopyright(file);
    if (!audit.allowed) {
      recordBlockedCopyrightAttempt({
        source: 'channel_update',
        channelHandle: 'SamvadRoyalCards',
        fileName: file.name,
        snippet: file.name,
        reason: audit.reason,
      });
      setEditorError({ banner: audit.banner, reason: audit.reason });
      onToast(COPYRIGHT_REJECT_BANNER);
      e.target.value = '';
      return;
    }

    try {
      const compressed = await compressCardPhotoFile(file);
      setDraftImageUrl(compressed);
      setDraftImageName(file.name);
      onToast(t('फोटो कार्ड में जुड़ गई! अब सेव या शेयर करें।', 'Photo added to card! Save or share anytime.'));
    } catch {
      onToast(t('फोटो लोड नहीं हो सकी।', 'Could not read selected photo.'));
    }
    e.target.value = '';
  };

  const handleSaveEditedCard = () => {
    if (!editingTemplate) return;
    if (!draftText.title.trim()) {
      setEditorError({
        banner: t('शीर्षक आवश्यक है', 'Title Required'),
        reason: t('कृपया कार्ड का मुख्य शीर्षक या नाम लिखें।', 'Please enter a main title or names for the card.'),
      });
      return;
    }
    if (!validateDraftSafety(draftText, draftImageName)) return;
    if (
      cardLangMode === 'dual' &&
      draftSecondaryText.title.trim() &&
      !validateDraftSafety(draftSecondaryText, draftImageName)
    ) {
      return;
    }

    const cleanPrimary: RoyalCardTextFields = {
      invocation: draftText.invocation.trim(),
      title: draftText.title.trim(),
      subtitle: draftText.subtitle.trim(),
      message: draftText.message.trim(),
      eventDetails: draftText.eventDetails.trim(),
      sender: draftText.sender.trim(),
    };
    const cleanSecondary: RoyalCardTextFields = {
      invocation: draftSecondaryText.invocation.trim(),
      title: draftSecondaryText.title.trim(),
      subtitle: draftSecondaryText.subtitle.trim(),
      message: draftSecondaryText.message.trim(),
      eventDetails: draftSecondaryText.eventDetails.trim(),
      sender: draftSecondaryText.sender.trim(),
    };

    const existing = customizations[editingTemplate.id];
    const nextTextHi =
      primaryLangKey === 'hi'
        ? cleanPrimary
        : cardLangMode === 'dual'
        ? cleanSecondary
        : existing?.textHi;
    const nextTextEn =
      primaryLangKey === 'en'
        ? cleanPrimary
        : cardLangMode === 'dual'
        ? cleanSecondary
        : existing?.textEn;

    const entry: RoyalCardUserCustomization = {
      cardId: editingTemplate.id,
      ...(nextTextHi ? { textHi: nextTextHi } : {}),
      ...(nextTextEn ? { textEn: nextTextEn } : {}),
      customImageUrl: draftImageUrl || undefined,
      customImageName: draftImageName || undefined,
      imagePlacement: draftImagePlacement,
      imageShape: draftImageShape,
      themeId: draftThemeId,
      frameStyle: draftFrameStyle,
      updatedAtMs: Date.now(),
    };

    const next = { ...customizations, [editingTemplate.id]: entry };
    setCustomizations(next);
    saveCustomizations(next);
    setEditingCardId(null);
    onToast(
      t(
        'रॉयल कार्ड का फोटो व ड्यूल-लैंग्वेज टेक्स्ट सफलतापूर्वक अपडेट हो गया!',
        'Royal Card image & dual-language text updated successfully!'
      )
    );
  };

  const handleResetCard = (cardId: string) => {
    const next = { ...customizations };
    delete next[cardId];
    setCustomizations(next);
    saveCustomizations(next);
    if (editingCardId === cardId) {
      const tpl = allTemplates.find((c) => c.id === cardId);
      if (tpl) {
        const base = primaryLangKey === 'hi' ? tpl.defaultCopy.hi : tpl.defaultCopy.en;
        const opp = secondaryLangKey === 'hi' ? tpl.defaultCopy.hi : tpl.defaultCopy.en;
        setDraftText({ ...base });
        setDraftSecondaryText({ ...opp });
        setDraftThemeId(tpl.themeId);
        setDraftFrameStyle(tpl.frameStyle);
        setDraftImageUrl('');
        setDraftImageName('');
        setDraftImagePlacement('frame');
        setDraftImageShape('arch');
      }
    }
    onToast(t('कार्ड ओरिजिनल रॉयल डिज़ाइन पर रीसेट हो गया।', 'Card restored to original royal design.'));
  };

  const handleCreateCustomRoyalCard = () => {
    const countInCat = allTemplates.filter((c) => c.category === newCardCategory).length;
    const defaultThemeByCat: Record<RoyalCardCategory, string> = {
      newyear2027: 'sapphire-crown-art',
      greeting: 'crimson-diya-art',
      shaadi: 'rajput-maroon-art',
      anniversary: 'emerald-taj-art',
      birthday: 'sapphire-crown-art',
    };
    const defaultMotifByCat: Record<RoyalCardCategory, RoyalMotifType> = {
      newyear2027: 'crown',
      greeting: 'diya',
      shaadi: 'ganesha_kalash',
      anniversary: 'rings',
      birthday: 'crown',
    };

    const todayIso = new Date().toISOString().slice(0, 10);
    const customDatePair =
      newCardCategory === 'newyear2027'
        ? formatCardDateTimePair('2027-01-01', '00:00', 'नववर्ष उत्सव', 'New Year 2027')
        : formatCardDateTimePair(todayIso, '19:00', 'विशेष अवसर', 'Special Occasion');

    const newCard: RoyalCardTemplate = {
      id: `royal-custom-${newCardCategory}-${Date.now()}`,
      category: newCardCategory,
      designNumber: countInCat + 1,
      designLabelHi: `कस्टम रॉयल कार्ड #${countInCat + 1}`,
      designLabelEn: `Custom Royal Card #${countInCat + 1}`,
      themeId: defaultThemeByCat[newCardCategory],
      frameStyle: 'mughal_arch',
      motif: defaultMotifByCat[newCardCategory],
      isUserCreated: true,
      defaultCopy: {
        hi: {
          invocation:
            newCardCategory === 'newyear2027'
              ? '॥ शुभ नववर्ष 2027 · मंगल कामना ॥'
              : newCardCategory === 'shaadi'
              ? '॥ श्री गणेशाय नमः ॥'
              : newCardCategory === 'birthday'
              ? '॥ शुभ जन्मदिवस ॥'
              : newCardCategory === 'anniversary'
              ? '॥ शुभ विवाह वर्षगाँठ ॥'
              : '॥ हार्दिक शुभकामनाएं ॥',
          title:
            newCardCategory === 'newyear2027'
              ? 'हैप्पी न्यू ईयर 2027'
              : newCardCategory === 'shaadi'
              ? 'वर संग वधू'
              : newCardCategory === 'birthday'
              ? 'जन्मदिन मुबारक!'
              : newCardCategory === 'anniversary'
              ? 'सालगिरह मुबारक!'
              : 'शाही शुभकामना संदेश',
          subtitle:
            newCardCategory === 'newyear2027'
              ? 'नए साल 2027 की राजसी शुभकामनाएं'
              : 'यहाँ अपना खास संदेश और नाम लिखें',
          message: 'आप अपने परिवार की फोटो लगा सकते हैं और हर पंक्ति को अपनी पसंद से बदल सकते हैं।',
          eventDetails: customDatePair.hi,
          sender: 'सप्रेम — आपका नाम / परिवार',
        },
        en: {
          invocation:
            newCardCategory === 'newyear2027'
              ? 'Royal Welcome · Year 2027'
              : newCardCategory === 'shaadi'
              ? 'With Divine Blessings'
              : newCardCategory === 'birthday'
              ? 'Royal Birthday Crest'
              : newCardCategory === 'anniversary'
              ? 'Timeless Anniversary'
              : 'Royal Warm Wishes',
          title:
            newCardCategory === 'newyear2027'
              ? 'Happy New Year 2027'
              : newCardCategory === 'shaadi'
              ? 'Bride & Groom'
              : newCardCategory === 'birthday'
              ? 'Happy Birthday!'
              : newCardCategory === 'anniversary'
              ? 'Happy Anniversary!'
              : 'Royal Greeting',
          subtitle:
            newCardCategory === 'newyear2027'
              ? 'A Golden Year of Prosperity & Joy'
              : 'Write your personal headline here',
          message: 'Upload your own photo and customize every written line to make this royal card uniquely yours.',
          eventDetails: customDatePair.en,
          sender: 'With Love — Your Name / Family',
        },
      },
    };

    const nextUserCards = [newCard, ...userCards];
    setUserCards(nextUserCards);
    saveUserCreatedCards(nextUserCards);
    setCreateModalOpen(false);
    setActiveCategory(newCardCategory);
    openEditorForCard(newCard);
  };

  const handleDeleteUserCard = (cardId: string) => {
    const nextCards = userCards.filter((c) => c.id !== cardId);
    setUserCards(nextCards);
    saveUserCreatedCards(nextCards);

    const nextCustom = { ...customizations };
    delete nextCustom[cardId];
    setCustomizations(nextCustom);
    saveCustomizations(nextCustom);

    setConfirmDeleteCustomId(null);
    setPreviewCardId(null);
    setEditingCardId(null);
    onToast(t('कस्टम रॉयल कार्ड हटाया गया।', 'Custom royal card deleted.'));
  };

  const buildRoyalCardShareText = (resolved: ResolvedRoyalCard) => {
    const appShareUrl = getAppShareUrl();
    return [
      resolved.text.title,
      resolved.secondaryText?.title || '',
      resolved.text.subtitle,
      resolved.secondaryText?.subtitle || '',
      resolved.text.message,
      resolved.text.eventDetails,
      resolved.text.sender,
      appShareUrl
        ? lang === 'hi'
          ? `✨ DarshanSamvad पर अपना कार्ड बनाएं व देखें:\n${appShareUrl}`
          : `✨ Create & customize cards on DarshanSamvad:\n${appShareUrl}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const copyCardTextSafe = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore clipboard block
      }
    }
  };

  const handleDownloadCardImage = async (resolved: ResolvedRoyalCard) => {
    setBusyAction('download');
    try {
      const dataUrl = await renderRoyalCardToDataUrl(resolved, 1080, 1440, 'image/png');
      const safeTitle = (resolved.text.title || resolved.template.id)
        .toLowerCase()
        .replace(/[^a-z0-9\u0900-\u097f]+/gi, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `darshandhana-royal-${resolved.template.category}-${safeTitle || 'card'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onToast(t('रॉयल कार्ड इमेज डाउनलोड हो गई!', 'Royal card image downloaded!'));
    } catch {
      onToast(t('कार्ड डाउनलोड नहीं हो सका।', 'Could not download card image.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleNativeShareCard = async (resolved: ResolvedRoyalCard) => {
    setBusyAction('native_share');
    try {
      const dataUrl = await renderRoyalCardToDataUrl(resolved, 1080, 1440, 'image/png');
      const safeTitle = (resolved.text.title || resolved.template.id)
        .toLowerCase()
        .replace(/[^a-z0-9\u0900-\u097f]+/gi, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      const fileName = `darshandhana-royal-${resolved.template.category}-${safeTitle || 'card'}.png`;
      const appShareUrl = getAppShareUrl();
      const shareText = [
        resolved.text.title,
        resolved.secondaryText?.title || '',
        resolved.text.subtitle,
        resolved.secondaryText?.subtitle || '',
        resolved.text.message,
        resolved.text.eventDetails,
        resolved.text.sender,
        appShareUrl
          ? lang === 'hi'
            ? `✨ DarshanSamvad पर अपना कार्ड बनाएं व देखें:\n${appShareUrl}`
            : `✨ Create & customize cards on DarshanSamvad:\n${appShareUrl}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const blobRes = await fetch(dataUrl);
      const blob = await blobRes.blob();
      const pngFile = new File([blob], fileName, { type: 'image/png' });

      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [pngFile] })) {
        try {
          await nav.share({
            files: [pngFile],
            title: resolved.text.title || 'DarshanDhana Royal Card',
            text: shareText,
          });
          onToast(t('रॉयल कार्ड और ऐप लिंक सफलतापूर्वक शेयर हो गया!', 'Royal Card & App Link shared successfully!'));
          return;
        } catch (shareErr) {
          if (shareErr instanceof DOMException && shareErr.name === 'AbortError') {
            return;
          }
        }
      }

      if (typeof nav.share === 'function') {
        try {
          await nav.share({
            title: resolved.text.title || 'DarshanDhana Royal Card',
            text: shareText,
            ...(appShareUrl ? { url: appShareUrl } : {}),
          });
          onToast(t('रॉयल कार्ड और ऐप लिंक शेयर हो गया!', 'Royal Card & App Link shared!'));
          return;
        } catch (shareErr) {
          if (shareErr instanceof DOMException && shareErr.name === 'AbortError') {
            return;
          }
        }
      }

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(shareText);
        } catch {
          // ignore clipboard permission errors
        }
      }

      onToast(
        t(
          'कार्ड का संदेश कॉपी हो गया! आप सीधे संवाद मोमेंट्स या किसी भी चैट में शेयर कर सकते हैं।',
          'Card message copied! You can share it directly in Samvad Moments or any chat.'
        )
      );
    } catch {
      onToast(t('कार्ड शेयर के लिए तैयार नहीं हो सका। कृपया पुनः प्रयास करें।', 'Could not prepare card for sharing. Please try again.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareToMoments = async (resolved: ResolvedRoyalCard) => {
    if (!validateDraftSafety(resolved.text, resolved.customImageName)) return;
    setBusyAction('share');
    try {
      const dataUrl = await renderRoyalCardToDataUrl(resolved, 720, 960, 'image/jpeg');
      const caption = [resolved.text.title, resolved.text.subtitle, resolved.text.sender]
        .filter(Boolean)
        .join(' — ')
        .slice(0, 220);
      setEditingCardId(null);
      setPreviewCardId(null);
      onShareCardToMoment(dataUrl, caption);
    } catch {
      onToast(t('मोमेंट के लिए कार्ड तैयार नहीं हो सका।', 'Could not prepare royal card for Moments.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handlePostCardToFeed = async (resolved: ResolvedRoyalCard) => {
    if (!onPostCardToFeed) return;
    if (!validateDraftSafety(resolved.text, resolved.customImageName)) return;
    setBusyAction('share');
    try {
      const dataUrl = await renderRoyalCardToDataUrl(resolved, 720, 960, 'image/jpeg');
      const title = (resolved.text.title || 'Royal Card').slice(0, 90);
      const caption = [resolved.text.title, resolved.text.subtitle, resolved.text.message, resolved.text.sender]
        .filter(Boolean)
        .join(' — ')
        .slice(0, 260);
      const languageLabel =
        resolved.cardLangMode === 'hi'
          ? 'Hindi'
          : resolved.cardLangMode === 'en'
            ? 'English'
            : 'Hinglish';
      setEditingCardId(null);
      setPreviewCardId(null);
      onPostCardToFeed({
        title,
        caption,
        imageUrl: dataUrl,
        language: languageLabel,
      });
    } catch {
      onToast(t('कार्ड दर्शनधना में अपलोड नहीं हो सका।', 'Could not prepare royal card for DarshanDhana upload.'));
    } finally {
      setBusyAction(null);
    }
  };

  const getCategoryLabel = (cat: RoyalCardCategory) => {
    const found = ROYAL_CARD_CATEGORIES.find((c) => c.id === cat);
    if (!found) return cat;
    return lang === 'hi' ? found.shortHi : found.shortEn;
  };

  return (
    <section className="space-y-4">
      {/* Royal Gallery Header Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#3B0615] via-[#540B1F] to-[#27030D] border border-[#D4A13E]/45 p-4 sm:p-6 text-[#FFF8EA] shadow-md space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#F5D37A] text-xs font-extrabold tracking-wider uppercase">
              <Crown className="w-4 h-4 shrink-0" />
              <span>
                {t('पब्लिक रॉयल कार्ड्स गैलरी', 'Public Royal Cards Gallery')}
              </span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {t(
                `${allTemplates.length} शाही कार्ड्स — नववर्ष 2027, ग्रीटिंग, शादी, सालगिरह और जन्मदिन`,
                `${allTemplates.length} Royal Cards — New Year 2027, Greeting, Shaadi, Anniversary & Birthday`
              )}
            </h2>
            <p className="text-xs sm:text-sm text-[#F6DFB0] leading-relaxed">
              {t(
                '20 नववर्ष 2027 (10 रॉयल + 10 न्यू-ट्रेंड कलरफुल) व ग्रीटिंग, शादी, सालगिरह, जन्मदिन के 10-10 ओरिजिनल कॉपीराइट-फ्री कार्ड्स · फोटो व टेक्स्ट बदलें और सीधे शेयर करें।',
                '20 New Year 2027 (10 Royal + 10 New-Trend Colorful) plus 10 each for Greeting, Shaadi, Anniversary & Birthday · 100% original copyright-free cards you can edit & share.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Dual Language Selector Pill (हिंदी / English / दोनों Dual) */}
            <div
              role="group"
              aria-label={t('कार्ड भाषा चुनें', 'Select Card Language')}
              className="inline-flex rounded-xl bg-black/35 border border-[#F5D37A]/35 p-1 gap-0.5"
            >
              {(
                [
                  { id: 'hi', label: 'हिंदी' },
                  { id: 'en', label: 'English' },
                  { id: 'dual', label: 'दोनों · Dual' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleChangeCardLangMode(opt.id)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap ${
                    cardLangMode === opt.id
                      ? 'bg-[#F5D37A] text-[#2B020B] shadow-sm'
                      : 'text-[#FFF3D6] hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F5D37A] to-[#D4A13E] hover:brightness-105 text-[#2B020B] text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t('नया रॉयल कार्ड बनाएं', 'Create Royal Card')}</span>
            </button>
          </div>
        </div>

        {/* Category Tabs + Search Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#F5D37A]/20">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {ROYAL_CARD_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              const count = categoryCounts[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#F5D37A] text-[#2B020B] shadow-sm'
                      : 'bg-white/10 text-[#FFF3D6] hover:bg-white/20'
                  }`}
                >
                  {lang === 'hi' ? cat.shortHi : cat.shortEn} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#F5D37A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                'कार्ड खोजें (2027, शादी, जन्मदिन, नाम...)',
                'Search cards (2027, shaadi, birthday...)'
              )}
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl bg-black/30 border border-[#F5D37A]/35 text-xs sm:text-sm text-white placeholder:text-[#F6DFB0]/70 focus:outline-none focus:border-[#F5D37A]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t('खोज साफ करें', 'Clear search')}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#F6DFB0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Gallery Grid */}
      {filteredCards.length === 0 ? (
        <div className="rounded-3xl bg-[#FFF7F8] border border-[#FECDD3] p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[#4C0519]">
            {t('इस खोज से जुड़ा कोई रॉयल कार्ड नहीं मिला।', 'No royal cards matched your search.')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('all');
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold cursor-pointer"
          >
            {t(`सभी ${allTemplates.length} कार्ड्स दिखाएं`, `Show All ${allTemplates.length} Cards`)}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredCards.map((item) => {
            const designNum = String(item.template.designNumber).padStart(2, '0');
            return (
              <article
                key={item.template.id}
                className="group rounded-3xl bg-white border border-[#FECDD3] p-2.5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-2.5"
              >
                {/* Clickable Royal Card Canvas */}
                <button
                  type="button"
                  onClick={() => setPreviewCardId(item.template.id)}
                  className="relative w-full text-left rounded-2xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#9F1239] cursor-pointer"
                  aria-label={`${item.text.title} — ${t('प्रीव्यू देखें', 'Preview card')}`}
                >
                  <RoyalCardPreview resolved={item} size="card" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors flex items-end justify-end p-2.5 pointer-events-none">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity px-2.5 py-1 rounded-lg bg-black/75 text-[#F5D37A] text-[11px] font-bold flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {t('बड़ा देखें', 'Preview')}
                    </span>
                  </div>
                </button>

                {/* Clean Unboxed Metadata */}
                <div className="px-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#881337]">
                    <span className="truncate">
                      {getCategoryLabel(item.template.category)} · #{designNum}
                    </span>
                    {item.isCustomized && (
                      <span className="text-emerald-700 font-extrabold shrink-0">
                        ● {t('अपडेटेड', 'Edited')}
                      </span>
                    )}
                  </div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
                    {lang === 'hi' ? item.template.designLabelHi : item.template.designLabelEn}
                  </h3>
                </div>

                {/* Action Row (44px touch targets) */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => openEditorForCard(item.template)}
                    className="flex-1 min-h-[44px] px-2.5 py-2 rounded-xl bg-[#4C0519] hover:bg-[#6E0B26] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('एडिट', 'Edit')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => {
                      setShareCopied(false);
                      setShareYtCopied(false);
                      setShareSheetCard(item);
                    }}
                    className="flex-1 min-h-[44px] px-2.5 py-2 rounded-xl bg-[#F5D37A] hover:brightness-95 text-[#2B020B] text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('शेयर', 'Share')}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full-Screen Royal Card Preview Modal */}
      {previewResolved &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9995] bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto"
            onClick={() => setPreviewCardId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-4 sm:p-6 shadow-2xl space-y-4 my-auto"
            >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#881337]">
                  {getCategoryLabel(previewResolved.template.category)} · #
                  {String(previewResolved.template.designNumber).padStart(2, '0')}
                </p>
                <h3 className="text-base sm:text-lg font-extrabold text-[#4C0519]">
                  {lang === 'hi'
                    ? previewResolved.template.designLabelHi
                    : previewResolved.template.designLabelEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCardId(null)}
                aria-label={t('बंद करें', 'Close')}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-w-sm mx-auto">
              <RoyalCardPreview resolved={previewResolved} size="preview" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openEditorForCard(previewResolved.template)}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#4C0519] hover:bg-[#6B0A24] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-4 h-4 shrink-0" />
                <span>{t('फोटो व टेक्स्ट बदलें', 'Edit Photo & Text')}</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setShareCopied(false);
                  setShareYtCopied(false);
                  setShareSheetCard(previewResolved);
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F5D37A] to-[#D4A13E] hover:brightness-95 text-[#2B020B] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>
                  {busyAction === 'native_share'
                    ? t('तैयार हो रहा...', 'Preparing...')
                    : t('सोशल / चैट ऐप में शेयर करें', 'Share to Social / Chat Apps')}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleShareToMoments(previewResolved)}
                className={`${onPostCardToFeed ? '' : 'sm:col-span-2 '}min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FFF1F3] hover:bg-[#FFE4E8] border border-[#FECDD3] text-[#4C0519] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {busyAction === 'share'
                    ? t('तैयार हो रहा...', 'Preparing...')
                    : t('संवाद मोमेंट में डालें', 'Post to Samvad Moments')}
                </span>
              </button>

              {onPostCardToFeed && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handlePostCardToFeed(previewResolved)}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#9333EA] hover:brightness-105 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 whitespace-nowrap shadow-sm cursor-pointer"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>
                    {busyAction === 'share'
                      ? t('अपलोड हो रहा...', 'Uploading...')
                      : t('दर्शनधना में अपलोड करें', 'Upload to DarshanDhana')}
                  </span>
                </button>
              )}
            </div>

            {(previewResolved.isCustomized || previewResolved.template.isUserCreated) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#FECDD3]">
                {previewResolved.isCustomized && !previewResolved.template.isUserCreated && (
                  <button
                    type="button"
                    onClick={() => handleResetCard(previewResolved.template.id)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold text-[#881337] hover:bg-[#FFE4E8] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t('ओरिजिनल डिज़ाइन पर वापस जाएं', 'Reset to Original Design')}</span>
                  </button>
                )}

                {previewResolved.template.isUserCreated && (
                  <div className="ml-auto flex items-center gap-2">
                    {confirmDeleteCustomId === previewResolved.template.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeleteUserCard(previewResolved.template.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {t('हाँ, डिलीट करें', 'Yes, Delete')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCustomId(null)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FFE4E8] text-[#4C0519] text-xs font-bold cursor-pointer"
                        >
                          {t('रद्द करें', 'Cancel')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCustomId(previewResolved.template.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold text-red-700 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('कस्टम कार्ड हटाएं', 'Delete Custom Card')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Live Manual Image & Written Text Editor Modal */}
      {editingTemplate &&
        liveEditorResolved &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9995] bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
            onClick={() => setEditingCardId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-4 sm:p-6 shadow-2xl space-y-5 my-auto"
            >
            {/* Editor Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#FECDD3]">
              <div>
                <p className="text-xs font-bold text-[#881337]">
                  {t('मैनुअल इमेज व टेक्स्ट एडिटर', 'Manual Image & Written Text Editor')} ·{' '}
                  {getCategoryLabel(editingTemplate.category)} #
                  {String(editingTemplate.designNumber).padStart(2, '0')}
                </p>
                <h3 className="text-base sm:text-xl font-extrabold text-[#4C0519]">
                  {lang === 'hi' ? editingTemplate.designLabelHi : editingTemplate.designLabelEn}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setEditingCardId(null)}
                aria-label={t('एडिटर बंद करें', 'Close editor')}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editorError && (
              <div className="rounded-2xl bg-red-600 text-white px-4 py-3 text-xs space-y-0.5">
                <p className="font-extrabold">{editorError.banner}</p>
                <p className="text-red-50">{editorError.reason}</p>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
              {/* Left Sticky Live Royal Preview */}
              <div className="lg:sticky lg:top-2 space-y-3">
                <div className="max-w-[330px] mx-auto">
                  <RoyalCardPreview resolved={liveEditorResolved} size="preview" />
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => {
                      setShareCopied(false);
                      setShareYtCopied(false);
                      setShareSheetCard(liveEditorResolved);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-gradient-to-r from-[#F5D37A] to-[#D4A13E] hover:brightness-95 text-[#2B020B] text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>
                      {busyAction === 'native_share'
                        ? t('तैयार हो रहा...', 'Preparing...')
                        : t('सोशल / चैट ऐप में शेयर करें', 'Share to Social / Chat Apps')}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleShareToMoments(liveEditorResolved)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFF1F3] hover:bg-[#FFE4E8] border border-[#FECDD3] text-[#4C0519] text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{t('संवाद मोमेंट में डालें', 'Post to Samvad Moments')}</span>
                  </button>

                  {onPostCardToFeed && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handlePostCardToFeed(liveEditorResolved)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#9333EA] hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm cursor-pointer"
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>{t('दर्शनधना में अपलोड करें', 'Upload to DarshanDhana')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Manual Editing Controls */}
              <div className="space-y-5">
                {/* 1. Manual Image / Photo Upload */}
                <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-extrabold text-[#4C0519] flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-[#9F1239]" />
                      <span>{t('1. फोटो / इमेज अपडेट करें (मैनुअल)', '1. Update Photo / Image (Manual)')}</span>
                    </h4>
                    {draftImageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftImageUrl('');
                          setDraftImageName('');
                        }}
                        className="text-xs font-bold text-red-700 hover:underline cursor-pointer"
                      >
                        {t('फोटो हटाएं', 'Remove Photo')}
                      </button>
                    )}
                  </div>

                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePickPhoto}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#4C0519] hover:bg-[#6E0B26] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>
                        {draftImageUrl
                          ? t('दूसरी फोटो बदलें', 'Change Photo')
                          : t('गैलरी से फोटो चुनें', 'Upload Your Photo')}
                      </span>
                    </button>

                    {/* Placement Mode */}
                    <div className="inline-flex rounded-xl bg-white border border-[#FECDD3] p-1 gap-1">
                      {(
                        [
                          { id: 'frame', hi: 'फोटो फ्रेम में', en: 'Portrait Frame' },
                          { id: 'backdrop', hi: 'पूरा बैकग्राउंड', en: 'Full Backdrop' },
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setDraftImagePlacement(mode.id)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            draftImagePlacement === mode.id
                              ? 'bg-[#9F1239] text-white'
                              : 'text-[#881337] hover:bg-[#FFF1F3]'
                          }`}
                        >
                          {lang === 'hi' ? mode.hi : mode.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  {draftImagePlacement === 'frame' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] font-bold text-[#881337]">
                        {t('फोटो का आकार:', 'Photo Shape:')}
                      </span>
                      {(
                        [
                          { id: 'arch', hi: 'शाही मेहराब', en: 'Royal Arch' },
                          { id: 'circle', hi: 'गोल मेडलियन', en: 'Circle' },
                          { id: 'rect', hi: 'क्लासिक चौकोर', en: 'Rectangle' },
                        ] as const
                      ).map((shape) => (
                        <button
                          key={shape.id}
                          type="button"
                          onClick={() => setDraftImageShape(shape.id)}
                          className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                            draftImageShape === shape.id
                              ? 'bg-[#4C0519] text-[#F5D37A] border-[#4C0519]'
                              : 'bg-white text-[#4C0519] border-[#FECDD3]'
                          }`}
                        >
                          {lang === 'hi' ? shape.hi : shape.en}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Manual Written Text Fields (Primary + Dual Language) */}
                <div className="rounded-2xl bg-white border border-[#FECDD3] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-extrabold text-[#4C0519]">
                      {t('2. लिखावट / टेक्स्ट अपडेट करें (हिंदी व English दोनों)', '2. Update Written Text (Hindi & English Dual)')}
                    </h4>

                    <div className="inline-flex rounded-xl bg-[#FFF1F3] border border-[#FECDD3] p-0.5 gap-0.5">
                      {(
                        [
                          { id: 'hi', label: 'हिंदी' },
                          { id: 'en', label: 'English' },
                          { id: 'dual', label: 'दोनों · Dual' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (!editingTemplate) {
                              handleChangeCardLangMode(opt.id);
                              return;
                            }
                            const nextPrimary: 'hi' | 'en' =
                              opt.id === 'hi' ? 'hi' : opt.id === 'en' ? 'en' : lang === 'en' ? 'en' : 'hi';
                            const nextSecondary: 'hi' | 'en' = nextPrimary === 'hi' ? 'en' : 'hi';
                            if (nextPrimary !== primaryLangKey) {
                              const custom = customizations[editingTemplate.id];
                              setDraftText(pickTemplateFields(editingTemplate, custom, nextPrimary));
                              setDraftSecondaryText(
                                pickTemplateFields(editingTemplate, custom, nextSecondary)
                              );
                            }
                            handleChangeCardLangMode(opt.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                            cardLangMode === opt.id
                              ? 'bg-[#4C0519] text-[#F5D37A]'
                              : 'text-[#881337] hover:bg-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="text-[11px] font-bold text-[#881337]">
                        {t('शीर्ष शुभ पंक्ति / मंत्र', 'Top Invocation / Crest Line')}
                      </span>
                      <input
                        type="text"
                        value={draftText.invocation}
                        onChange={(e) =>
                          setDraftText((prev) => ({ ...prev, invocation: e.target.value }))
                        }
                        maxLength={80}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#FECDD3] bg-[#FFFDFB] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-[11px] font-bold text-[#881337]">
                        {t('मुख्य शीर्षक / वर-वधू या व्यक्ति का नाम *', 'Main Royal Title / Names *')}
                      </span>
                      <input
                        type="text"
                        value={draftText.title}
                        onChange={(e) =>
                          setDraftText((prev) => ({ ...prev, title: e.target.value }))
                        }
                        maxLength={70}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#FECDD3] bg-[#FFFDFB] text-xs sm:text-sm font-bold text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                      />
                    </label>
                  </div>

                  <label className="space-y-1 block">
                    <span className="text-[11px] font-bold text-[#881337]">
                      {t('उप-शीर्षक / अवसर का नाम', 'Occasion Subtitle')}
                    </span>
                    <input
                      type="text"
                      value={draftText.subtitle}
                      onChange={(e) =>
                        setDraftText((prev) => ({ ...prev, subtitle: e.target.value }))
                      }
                      maxLength={90}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#FECDD3] bg-[#FFFDFB] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                    />
                  </label>

                  <div className="space-y-1 block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#881337]">
                        {t('मुख्य लिखित संदेश / निमंत्रण / आशीर्वाद', 'Full Written Message / Invitation')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          type SpeechCtor = new () => {
                            lang: string;
                            interimResults: boolean;
                            onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
                            onerror: () => void;
                            start: () => void;
                          };
                          const win = window as unknown as {
                            SpeechRecognition?: SpeechCtor;
                            webkitSpeechRecognition?: SpeechCtor;
                          };
                          const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
                          if (!SpeechRec) {
                            onToast(t('इस ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है।', 'Voice typing is not supported in this browser.'));
                            return;
                          }
                          try {
                            const rec = new SpeechRec();
                            rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
                            rec.interimResults = false;
                            rec.onresult = (ev) => {
                              const spoken = ev.results?.[0]?.[0]?.transcript || '';
                              if (spoken) {
                                setDraftText((prev) => ({
                                  ...prev,
                                  message: (prev.message.trim() ? `${prev.message.trim()} ${spoken}` : spoken).slice(0, 280),
                                }));
                                onToast(t('आवाज़ से कार्ड संदेश जुड़ गया!', 'Voice message added to card!'));
                              }
                            };
                            rec.onerror = () => {
                              onToast(t('माइक अनुमति दें और फिर बोलें।', 'Please allow mic access and try speaking again.'));
                            };
                            rec.start();
                            onToast(t('अब बोलिए... सुन रहे हैं', 'Listening... speak your card message'));
                          } catch {
                            onToast(t('माइक शुरू नहीं हो पाया।', 'Could not start voice input.'));
                          }
                        }}
                        className="min-h-[28px] px-2.5 py-0.5 rounded-lg bg-[#4C0519] hover:bg-[#881337] text-white text-[10px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Mic className="w-3 h-3" />
                        <span>{t('बोलकर लिखें', 'Speak')}</span>
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={draftText.message}
                      onChange={(e) =>
                        setDraftText((prev) => ({ ...prev, message: e.target.value }))
                      }
                      maxLength={280}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#FECDD3] bg-[#FFFDFB] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                    />
                  </div>

                  {/* Quick Date & Time Picker */}
                  <div className="p-2.5 rounded-xl bg-white border border-[#FECDD3] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[#4C0519] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#9F1239]" />
                        {t('तारीख और समय चुनें (दोनों भाषा में सेट होगा)', 'Pick Date & Time (Auto-fills Hindi & English)')}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1 block">
                        <span className="text-[10px] font-bold text-[#881337] flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {t('तारीख (Date)', 'Date')}
                        </span>
                        <input
                          type="date"
                          value={draftPickerDate}
                          onChange={(e) => {
                            if (e.target.value) handleApplyQuickDateTime(e.target.value, draftPickerTime);
                          }}
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#FECDD3] bg-[#FFFDFB] text-xs text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-[10px] font-bold text-[#881337] flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {t('समय (Time)', 'Time')}
                        </span>
                        <input
                          type="time"
                          value={draftPickerTime}
                          onChange={(e) => {
                            if (e.target.value) handleApplyQuickDateTime(draftPickerDate, e.target.value);
                          }}
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#FECDD3] bg-[#FFFDFB] text-xs text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="text-[11px] font-bold text-[#881337]">
                        {t('दिनांक, समय व स्थान', 'Date, Time & Venue')}
                      </span>
                      <input
                        type="text"
                        value={draftText.eventDetails}
                        onChange={(e) =>
                          setDraftText((prev) => ({ ...prev, eventDetails: e.target.value }))
                        }
                        maxLength={100}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#FECDD3] bg-[#FFFDFB] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-[11px] font-bold text-[#881337]">
                        {t('निवेदक / भेजने वाले का नाम', 'From / Family Signature')}
                      </span>
                      <input
                        type="text"
                        value={draftText.sender}
                        onChange={(e) =>
                          setDraftText((prev) => ({ ...prev, sender: e.target.value }))
                        }
                        maxLength={80}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#FECDD3] bg-[#FFFDFB] text-xs sm:text-sm text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                      />
                    </label>
                  </div>

                  {/* Secondary Language Fields when Dual Mode is ON */}
                  {cardLangMode === 'dual' && (
                    <div className="pt-3 border-t border-[#FECDD3] space-y-2.5 bg-[#FFF9FA] -mx-1 px-3 py-3 rounded-xl">
                      <p className="text-[11px] font-extrabold text-[#9F1239]">
                        {secondaryLangKey === 'en'
                          ? '✨ दूसरी भाषा (English Line) — Dual Card Preview:'
                          : '✨ दूसरी भाषा (हिंदी पंक्ति) — Dual Card Preview:'}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="space-y-1 block">
                          <span className="text-[10.5px] font-bold text-[#881337]">
                            {secondaryLangKey === 'en' ? 'Title (English)' : 'शीर्षक (हिंदी)'}
                          </span>
                          <input
                            type="text"
                            value={draftSecondaryText.title}
                            onChange={(e) =>
                              setDraftSecondaryText((prev) => ({ ...prev, title: e.target.value }))
                            }
                            maxLength={70}
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#FECDD3] bg-white text-xs text-[#4C0519]"
                          />
                        </label>
                        <label className="space-y-1 block">
                          <span className="text-[10.5px] font-bold text-[#881337]">
                            {secondaryLangKey === 'en' ? 'Subtitle (English)' : 'उप-शीर्षक (हिंदी)'}
                          </span>
                          <input
                            type="text"
                            value={draftSecondaryText.subtitle}
                            onChange={(e) =>
                              setDraftSecondaryText((prev) => ({ ...prev, subtitle: e.target.value }))
                            }
                            maxLength={90}
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#FECDD3] bg-white text-xs text-[#4C0519]"
                          />
                        </label>
                      </div>
                      <label className="space-y-1 block">
                        <span className="text-[10.5px] font-bold text-[#881337]">
                          {secondaryLangKey === 'en' ? 'Message (English)' : 'संदेश (हिंदी)'}
                        </span>
                        <input
                          type="text"
                          value={draftSecondaryText.message}
                          onChange={(e) =>
                            setDraftSecondaryText((prev) => ({ ...prev, message: e.target.value }))
                          }
                          maxLength={220}
                          className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#FECDD3] bg-white text-xs text-[#4C0519]"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-[10.5px] font-bold text-[#881337]">
                          {secondaryLangKey === 'en'
                            ? 'Date, Time & Venue (English)'
                            : 'दिनांक, समय व स्थान (हिंदी)'}
                        </span>
                        <input
                          type="text"
                          value={draftSecondaryText.eventDetails}
                          onChange={(e) =>
                            setDraftSecondaryText((prev) => ({ ...prev, eventDetails: e.target.value }))
                          }
                          maxLength={100}
                          className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#FECDD3] bg-white text-xs text-[#4C0519]"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* 3. Royal Theme & Border Style Switcher */}
                <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 space-y-3">
                  <h4 className="text-xs sm:text-sm font-extrabold text-[#4C0519]">
                    {t('3. रॉयल थीम व बॉर्डर डिज़ाइन चुनें', '3. Choose Royal Theme & Border Style')}
                  </h4>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ROYAL_THEMES.map((th) => {
                      const active = draftThemeId === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => setDraftThemeId(th.id)}
                          className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                            active
                              ? 'border-[#4C0519] bg-white ring-2 ring-[#4C0519]/25'
                              : 'border-[#FECDD3] bg-white/80 hover:bg-white'
                          }`}
                        >
                          <span
                            style={{
                              background: th.bgGradientCss,
                              borderColor: th.goldPrimary,
                            }}
                            className="w-6 h-6 rounded-lg border-2 shrink-0 flex items-center justify-center"
                          >
                            {active && <Check className="w-3.5 h-3.5" style={{ color: th.goldPrimary }} />}
                          </span>
                          <span className="text-[11px] font-bold text-[#4C0519] line-clamp-1">
                            {lang === 'hi' ? th.nameHi : th.nameEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="block space-y-1 pt-1">
                    <span className="text-[11px] font-bold text-[#881337]">
                      {t('शाही बॉर्डर शैली', 'Royal Frame Pattern')}
                    </span>
                    <select
                      value={draftFrameStyle}
                      onChange={(e) => setDraftFrameStyle(e.target.value as RoyalFrameStyle)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#FECDD3] bg-white text-xs sm:text-sm font-bold text-[#4C0519] focus:outline-none focus:border-[#9F1239]"
                    >
                      {ROYAL_FRAME_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {lang === 'hi' ? opt.labelHi : opt.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Save / Reset Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleResetCard(editingTemplate.id)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t('ओरिजिनल रीसेट करें', 'Reset Original')}</span>
                  </button>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setEditingCardId(null)}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[#FECDD3] bg-white text-[#881337] text-xs font-bold cursor-pointer"
                    >
                      {t('रद्द करें', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEditedCard}
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#4C0519] hover:bg-[#6E0B26] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{t('कार्ड सेव करें', 'Save Card')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Create New Custom Royal Card Category Picker Modal */}
      {createModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9995] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setCreateModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[#FFFDFB] border border-[#FECDD3] p-5 shadow-2xl space-y-4"
            >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#4C0519] flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#B45309]" />
                <span>{t('नया रॉयल कार्ड बनाएं', 'Create New Royal Card')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#FFE4E8] text-[#4C0519] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#881337]">
              {t(
                'श्रेणी चुनें — इसके बाद आप तुरंत अपनी फोटो और लिखावट जोड़ सकेंगे।',
                'Select a category — then customize your photo and written text immediately.'
              )}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'newyear2027', hi: 'नववर्ष 2027 कार्ड', en: 'New Year 2027 Card' },
                  { id: 'greeting', hi: 'ग्रीटिंग कार्ड', en: 'Greeting Card' },
                  { id: 'shaadi', hi: 'शाही शादी कार्ड', en: 'Shaadi Card' },
                  { id: 'anniversary', hi: 'सालगिरह कार्ड', en: 'Anniversary Card' },
                  { id: 'birthday', hi: 'जन्मदिन कार्ड', en: 'Birthday Card' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setNewCardCategory(cat.id)}
                  className={`min-h-[52px] px-3 py-3 rounded-2xl border text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                    newCardCategory === cat.id
                      ? 'bg-[#4C0519] text-[#F5D37A] border-[#4C0519]'
                      : 'bg-[#FFF5F7] text-[#4C0519] border-[#FECDD3] hover:bg-[#FFE4E8]'
                  }`}
                >
                  {lang === 'hi' ? cat.hi : cat.en}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCreateCustomRoyalCard}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#4C0519] to-[#881337] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('एडिटर खोलें', 'Open Royal Card Editor')}</span>
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Direct Social Share Sheet Modal: WhatsApp, Facebook, YouTube, Copy, Download & More Apps */}
      {shareSheetCard &&
        typeof document !== 'undefined' &&
        (() => {
          const shareText = buildRoyalCardShareText(shareSheetCard);
          const shareUrl = getAppShareUrl();
          const waHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
          const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
            shareUrl
          )}&quote=${encodeURIComponent(shareText)}`;
          const ytHref = 'https://www.youtube.com/';

          return createPortal(
            <div
              data-interactive="true"
              className="fixed inset-0 z-[10060] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
              onClick={() => setShareSheetCard(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFF5F7] border-2 border-[#D4A13E]/60 shadow-2xl overflow-hidden"
              >
                <div className="px-5 py-4 bg-gradient-to-r from-[#2B020B] to-[#5E0A21] text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-[#F5D37A]" />
                    <h3 className="font-display text-sm sm:text-base font-extrabold">
                      {t('शेयर करें · WhatsApp, FB, YouTube', 'Share · WhatsApp, FB, YouTube')}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShareSheetCard(null)}
                    aria-label={t('बंद करें', 'Close share sheet')}
                    className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-3 gap-2.5">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-12 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold flex items-center justify-center shadow-sm transition-transform active:scale-95"
                    >
                      WhatsApp
                    </a>
                    <a
                      href={fbHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-12 rounded-xl bg-[#1877F2] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center shadow-sm transition-transform active:scale-95"
                    >
                      Facebook
                    </a>
                    <a
                      href={ytHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        void copyCardTextSafe(shareText);
                        setShareYtCopied(true);
                        onToast(
                          t(
                            'संदेश कॉपी हो गया — YouTube Post / Community में पेस्ट करें!',
                            'Message copied — paste into YouTube Post / Community!'
                          )
                        );
                        window.setTimeout(() => setShareYtCopied(false), 3000);
                      }}
                      className="h-12 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold flex items-center justify-center shadow-sm transition-transform active:scale-95"
                    >
                      {shareYtCopied ? t('तैयार!', 'Ready!') : 'YouTube'}
                    </a>
                  </div>

                  {shareYtCopied && (
                    <p className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                      {t(
                        'कार्ड मैसेज कॉपी हो गया है — YouTube Post / Description में पेस्ट करें!',
                        'Card message copied — paste it into YouTube Post / Description!'
                      )}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await copyCardTextSafe(shareText);
                        setShareCopied(true);
                        onToast(t('संदेश कॉपी हो गया!', 'Message copied!'));
                        window.setTimeout(() => setShareCopied(false), 2000);
                      }}
                      className="h-11 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className={`w-4 h-4 ${shareCopied ? 'text-emerald-700' : 'hidden'}`} />
                      <span>{shareCopied ? t('कॉपी हो गया', 'Copied!') : t('टेक्स्ट कॉपी करें', 'Copy Text')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleDownloadCardImage(shareSheetCard)}
                      className="h-11 rounded-xl bg-[#4C0519] hover:bg-[#6E0B26] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>
                        {busyAction === 'download'
                          ? t('डाउनलोड...', 'Saving...')
                          : t('फोटो डाउनलोड', 'Download Card')}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleNativeShareCard(shareSheetCard)}
                    className="w-full h-11 rounded-xl bg-gradient-to-r from-[#F5D37A] to-[#D4A13E] hover:brightness-95 text-[#2B020B] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>
                      {busyAction === 'native_share'
                        ? t('तैयार हो रहा...', 'Preparing...')
                        : t('अन्य ऐप से इमेज शेयर करें', 'More Apps / Share Image')}
                    </span>
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        })()}
    </section>
  );
}
