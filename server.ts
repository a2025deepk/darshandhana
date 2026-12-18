import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  fetchWatermarkFreeSectionVideos,
  fetchWatermarkFreeSongs,
  normalizeSongMood,
  searchWatermarkFreeVideos,
  type StockSectionId,
  type StockSectionVideoItem,
  type StockSongItem,
} from './api/_stockMedia.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PREFERRED_DATA_DIR = path.resolve(__dirname, 'data');
function resolveWritableDataDir(): string {
  try {
    fs.mkdirSync(PREFERRED_DATA_DIR, { recursive: true });
    const probe = path.join(PREFERRED_DATA_DIR, '.write-probe');
    fs.writeFileSync(probe, 'ok', 'utf8');
    fs.unlinkSync(probe);
    return PREFERRED_DATA_DIR;
  } catch {
    const tmpDir = path.join('/tmp', 'darshandhana-data');
    try {
      fs.mkdirSync(tmpDir, { recursive: true });
    } catch {
      // ignore
    }
    return tmpDir;
  }
}

const DATA_DIR = resolveWritableDataDir();
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const VIDEOS_JSON_PATH = path.resolve(DATA_DIR, 'published-videos.json');
const SHOP_ADS_JSON_PATH = path.resolve(DATA_DIR, 'shop-ads.json');
const CHANNEL_UPDATES_JSON_PATH = path.resolve(DATA_DIR, 'channel-updates.json');
const SAMVAD_JSON_PATH = path.resolve(DATA_DIR, 'samvad-hub.json');
const SAMVAD_CONTACTS_JSON_PATH = path.resolve(DATA_DIR, 'samvad-contacts.json');
const VAJRA_CHANNELS_JSON_PATH = path.resolve(DATA_DIR, 'vajra-channels.json');
const FCM_SUBSCRIPTIONS_JSON_PATH = path.resolve(DATA_DIR, 'fcm-subscriptions.json');
const APP_ACCOUNTS_JSON_PATH = path.resolve(DATA_DIR, 'app-accounts.json');
const APP_TELEMETRY_JSON_PATH = path.resolve(DATA_DIR, 'app-telemetry.json');
const OWNER_CONFIG_JSON_PATH = path.resolve(DATA_DIR, 'owner-config.json');

const FCM_TOPIC_BVM_FANTASY = 'bvm_fantasy_all';

try {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch {
  // ignore
}

// Server-side Auto Copyright Protection Guard (mirrors client copyrightGuard.ts)
const SERVER_COPYRIGHT_RE =
  /(?:youtube\.com|youtu\.be|ytimg\.com|instagram\.com|tiktok\.com|facebook\.com|fb\.watch|sharechat|whatsapp|vidmate|snaptube|y2mate|savefrom|screen[\s_-]?record|(?:vid|img|aud|ptt)[-_]\d{6,8}[-_]wa\d{3,}|wa00\d+|status[\s_-]?video|t-?series|zee\s*music|sony\s*music|saregama|tips\s*music|yrf|dharma\s*productions|netflix|hotstar|jiocinema|star\s*sports|aaj\s*tak|abp\s*news|ndtv|zee\s*news|bollywood|bhojpuri|full\s*movie|hindi\s*dubbed|hdrip|webrip|camrip|720p|1080p|dj\s*remix|lofi\s*remix|arijit\s*singh|pawan\s*singh|khesari\s*lal|chhota\s*bheem|motu\s*patlu|doraemon|shinchan|shutterstock|getty\s*images|istock|adobe\s*stock|pexels|watermark|©|®|™)/i;

// Server-side Illegal Activity, Fraud/Scam, Violence, Drugs, Adult & Abuse Filter
const SERVER_ILLEGAL_RE =
  /\b(bomb\s*banana|make\s*a\s*bomb|terroris[tm]|rape|child\s*porn|cp\s*video|suicide\s*kaise|how\s*to\s*kill|murder\s*plan|supari\s*dena|gun\s*for\s*sale|pistol\s*khareed|desi\s*katta|ak-?47\s*sale|ganja\s*sale|charas\s*sale|cocaine|heroin|mdma\s*sale|fake\s*aadhaar|fake\s*aadhar|fake\s*pan\s*card|fake\s*passport|carding|cvv\s*sell|bank\s*hack|ddos\s*attack|ransomware)\b/i;

const SERVER_SCAM_RE =
  /\b(otp\s*bhej|send\s*me\s*otp|share\s*otp|lottery\s*jeet|kbc\s*winner|paise\s*double|double\s*money|satta\s*matka|satta\s*king|matka\s*number|teen\s*patti\s*cash|jua\s*khelo|fake\s*loan|upi\s*pin\s*batao|atm\s*pin\s*bhejo|crypto\s*doubler|telegram\s*signal\s*paid|investment\s*100%\s*guaranteed)\b/i;

const SERVER_ABUSE_ADULT_RE =
  /\b(porn|xxx|xvideos|xnxx|nude\s*pic|nude\s*video|sex\s*chat|call\s*girl|escort\s*service|blackmail|extortion|madarchod|bhenchod|behenchod|chutiya|randi|harami\s*saala|jaan\s*se\s*maar\s*dunga|kill\s*you)\b/i;

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'darshandhana-aa2cb';
const OWNER_ADMIN_EMAIL = 'dgope645@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface VerifiedSamvadUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isAdmin: boolean;
  phoneDigits?: string;
}

interface StoredAppAccount {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'public' | 'owner';
  method: 'google' | 'signup';
  completedAtMs: number;
  loginDateTime?: string;
  acceptedRules?: boolean;
  permissionsSummary?: string;
}

const DEFAULT_PUBLIC_PERMISSIONS_SUMMARY =
  'Do: Original Videos, Safe Chat, VajraSetu Posts & Comments · Do Not: Copyright, Scam, Piracy or Abuse';
const DEFAULT_OWNER_PERMISSIONS_SUMMARY =
  'Full Owner Control: Approve, Reject, Delete, Pin, Ban & Global Telemetry Access';

function formatLoginDateTimeLabel(ms: number): string {
  try {
    return new Date(ms).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return new Date(ms).toISOString();
  }
}

function normalizePhoneDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(-10);
  if (digits.length > 10 && digits.startsWith('0')) return digits.slice(-10);
  return digits;
}

function readStoredAppAccounts(): StoredAppAccount[] {
  try {
    if (!fs.existsSync(APP_ACCOUNTS_JSON_PATH)) return [];
    const raw = fs.readFileSync(APP_ACCOUNTS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoredAppAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredAppAccounts(accounts: StoredAppAccount[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(
      APP_ACCOUNTS_JSON_PATH,
      JSON.stringify(accounts.slice(0, 5000), null, 2),
      'utf8'
    );
  } catch {
    // ignore disk errors
  }
}

type AppSectionKey = 'darshandhana' | 'samvad' | 'vajrasetu';

interface StoredTelemetrySession {
  sessionId: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'public' | 'owner';
  currentApp: AppSectionKey;
  currentTab: string;
  appsVisited: AppSectionKey[];
  entryAtMs: number;
  lastSeenAtMs: number;
  leftAtMs?: number;
  loginDateTime?: string;
  acceptedRules?: boolean;
  permissionsSummary?: string;
}

interface StoredTelemetryActivity {
  id: string;
  app: AppSectionKey;
  uid: string;
  userName: string;
  userEmail: string;
  actionType: string;
  summary: string;
  channelId?: string;
  channelName?: string;
  channelHandle?: string;
  mediaUrl?: string;
  mediaType?: 'video' | 'photo' | 'audio' | 'text' | 'poll';
  createdAt: string;
  createdAtMs: number;
}

interface StoredTelemetryState {
  sessions: StoredTelemetrySession[];
  activities: StoredTelemetryActivity[];
}

function normalizeAppSectionKey(raw: unknown): AppSectionKey {
  if (raw === 'samvad') return 'samvad';
  if (raw === 'vajrasetu') return 'vajrasetu';
  return 'darshandhana';
}

function readTelemetryState(): StoredTelemetryState {
  try {
    if (!fs.existsSync(APP_TELEMETRY_JSON_PATH)) {
      return { sessions: [], activities: [] };
    }
    const raw = fs.readFileSync(APP_TELEMETRY_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredTelemetryState>;
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    return { sessions: [], activities: [] };
  }
}

function writeTelemetryState(state: StoredTelemetryState): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${APP_TELEMETRY_JSON_PATH}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify(
        {
          sessions: state.sessions.slice(0, 300),
          activities: state.activities.slice(0, 500),
        },
        null,
        2
      ),
      'utf8'
    );
    fs.renameSync(tmpPath, APP_TELEMETRY_JSON_PATH);
  } catch {
    // ignore disk errors
  }
}

function recordTelemetryActivity(
  input: Omit<StoredTelemetryActivity, 'id' | 'createdAt' | 'createdAtMs'> & {
    createdAtMs?: number;
  }
): StoredTelemetryActivity {
  const now = input.createdAtMs || Date.now();
  const act: StoredTelemetryActivity = {
    id: `act-${now}-${Math.random().toString(36).slice(2, 6)}`,
    app: normalizeAppSectionKey(input.app),
    uid: String(input.uid || 'guest').slice(0, 128),
    userName: String(input.userName || 'Member').slice(0, 80),
    userEmail: String(input.userEmail || 'guest@darshandhana.app').toLowerCase().slice(0, 120),
    actionType: String(input.actionType || 'activity').slice(0, 48),
    summary: String(input.summary || '').slice(0, 240),
    ...(input.channelId ? { channelId: String(input.channelId).slice(0, 100) } : {}),
    ...(input.channelName ? { channelName: String(input.channelName).slice(0, 100) } : {}),
    ...(input.channelHandle ? { channelHandle: String(input.channelHandle).slice(0, 60) } : {}),
    ...(input.mediaUrl && !String(input.mediaUrl).startsWith('blob:')
      ? { mediaUrl: String(input.mediaUrl).slice(0, 2000) }
      : {}),
    ...(input.mediaType ? { mediaType: input.mediaType } : {}),
    createdAt: new Date(now).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    createdAtMs: now,
  };
  const state = readTelemetryState();
  state.activities = [act, ...state.activities].slice(0, 500);
  writeTelemetryState(state);
  return act;
}

function sanitizeActivityForPublicWs(act: StoredTelemetryActivity): StoredTelemetryActivity {
  // Never broadcast full personal user emails over public unauthenticated WebSocket stream
  return {
    ...act,
    userEmail: '',
  };
}

const OWNER_SESSION_HMAC_SECRET =
  process.env.OWNER_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function readStoredOwnerPin(): string {
  if (process.env.OWNER_PANEL_PIN && /^\d{4,6}$/.test(process.env.OWNER_PANEL_PIN)) {
    return process.env.OWNER_PANEL_PIN;
  }
  try {
    if (fs.existsSync(OWNER_CONFIG_JSON_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(OWNER_CONFIG_JSON_PATH, 'utf8')) as {
        pin?: string;
      };
      if (parsed?.pin && /^\d{4,6}$/.test(parsed.pin)) return parsed.pin;
    }
  } catch {
    // fallback default
  }
  return '1008';
}

function writeStoredOwnerPin(pin: string): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(OWNER_CONFIG_JSON_PATH, JSON.stringify({ pin }, null, 2), 'utf8');
  } catch {
    // ignore disk errors
  }
}

function signOwnerSessionToken(email: string): string {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ email: email.toLowerCase(), exp })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', OWNER_SESSION_HMAC_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOwnerSessionToken(rawToken: string): { email: string } | null {
  const token = String(rawToken || '').trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', OWNER_SESSION_HMAC_SECRET)
      .update(payload)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (
      !decoded?.email ||
      decoded.email.toLowerCase() !== OWNER_ADMIN_EMAIL.toLowerCase() ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }
    return { email: decoded.email };
  } catch {
    return null;
  }
}

async function verifyOwnerAccess(req: Request): Promise<{ email: string } | null> {
  const verifiedFb = await verifyFirebaseIdTokenFromRequest(req);
  if (verifiedFb?.isAdmin) {
    return { email: verifiedFb.email };
  }
  const cookies = parseCookiesHeader(req.headers.cookie);
  const headerToken = String(req.headers['x-owner-token'] || '');
  const cookieToken = cookies['dd_owner_token'] || '';
  return verifyOwnerSessionToken(headerToken || cookieToken);
}

function parseCookiesHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

async function verifyFirebaseIdTokenFromRequest(
  req: Request
): Promise<VerifiedSamvadUser | null> {
  // Prefer X-Firebase-Auth so Cloud Run / reverse-proxy frontends do not intercept Authorization: Bearer
  const customHeader = String(req.headers['x-firebase-auth'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const token = customHeader
    ? customHeader.replace(/^Bearer\s+/i, '').trim()
    : authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
  const firebaseUser = await verifyFirebaseTokenString(token);
  if (firebaseUser) {
    const accounts = readStoredAppAccounts();
    const acc = accounts.find(
      (a) =>
        a.uid === firebaseUser.uid ||
        (firebaseUser.email && a.email.toLowerCase() === firebaseUser.email.toLowerCase())
    );
    return {
      ...firebaseUser,
      phoneDigits: acc?.phone ? normalizePhoneDigits(acc.phone) : undefined,
    };
  }
  return null;
}

async function verifySamvadRequestUser(
  req: Request
): Promise<VerifiedSamvadUser | null> {
  const firebaseUser = await verifyFirebaseIdTokenFromRequest(req);
  if (firebaseUser) return firebaseUser;

  const cookies = parseCookiesHeader(req.headers.cookie);
  const headerUid = String(req.headers['x-app-account-uid'] || '').trim();
  const accountUid = headerUid || cookies['dd_account_uid'] || '';
  if (!accountUid) return null;

  const accounts = readStoredAppAccounts();
  const matched = accounts.find((a) => a.uid === accountUid);
  if (!matched) return null;

  return {
    uid: matched.uid,
    email: matched.email.toLowerCase(),
    emailVerified: false,
    name: matched.name || 'Member',
    // Never grant admin privileges from cookie/header alone without verified Firebase Google token
    isAdmin: false,
    phoneDigits: matched.phone ? normalizePhoneDigits(matched.phone) : undefined,
  };
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;
const samvadRateBuckets = new Map<string, number[]>();

function checkSamvadRateLimit(uid: string, maxPerMinute = 12): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (samvadRateBuckets.get(uid) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxPerMinute) {
    samvadRateBuckets.set(uid, recent);
    return false;
  }
  recent.push(now);
  samvadRateBuckets.set(uid, recent);
  return true;
}

async function getGoogleFirebaseCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAtMs > now) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) throw new Error('Failed to fetch Firebase signing certificates');
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number.parseInt(maxAgeMatch[1], 10) : 3600;
  cachedGoogleCerts = {
    certs,
    expiresAtMs: now + Math.max(300, maxAgeSec) * 1000,
  };
  return certs;
}

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseTokenString(
  rawToken: string
): Promise<VerifiedSamvadUser | null> {
  const token = String(rawToken || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(decodeBase64UrlToBuffer(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
      firebase?: { sign_in_provider?: string };
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== expectedIss ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    // Reject anonymous sessions; require real verified Google/email sign-in
    if (payload.firebase?.sign_in_provider === 'anonymous' || !payload.email) {
      return null;
    }

    const certs = await getGoogleFirebaseCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = decodeBase64UrlToBuffer(parts[2]);
    const validSig = crypto.verify('RSA-SHA256', signingInput, certPem, signature);
    if (!validSig) return null;

    const email = String(payload.email).trim().toLowerCase();
    const emailVerified = Boolean(payload.email_verified);
    return {
      uid: String(payload.sub),
      email,
      emailVerified,
      name: String(payload.name || email.split('@')[0] || 'Member').slice(0, 60),
      isAdmin: email === OWNER_ADMIN_EMAIL && emailVerified,
    };
  } catch {
    return null;
  }
}



function checkServerCopyright(parts: Array<string | undefined | null>): string | null {
  const combined = parts.filter(Boolean).join(' ');
  const m = combined.match(SERVER_COPYRIGHT_RE);
  return m ? m[0] : null;
}

function checkServerIllegalContent(
  parts: Array<string | undefined | null>
): { category: string; match: string; message: string } | null {
  const combined = parts.filter(Boolean).join(' ');
  const illegal = combined.match(SERVER_ILLEGAL_RE);
  if (illegal) {
    return {
      category: 'illegal_activity',
      match: illegal[0],
      message: `Illegal ya khatarnak content ("${illegal[0]}") par sakht rok hai. Ye incident safety audit log me record ho gaya hai.`,
    };
  }
  const scam = combined.match(SERVER_SCAM_RE);
  if (scam) {
    return {
      category: 'scam_fraud',
      match: scam[0],
      message: `Scam, fraud, OTP/UPI chori ya satta/gambling ("${scam[0]}") allowed nahi hai.`,
    };
  }
  const abuse = combined.match(SERVER_ABUSE_ADULT_RE);
  if (abuse) {
    return {
      category: 'adult_abuse',
      match: abuse[0],
      message: `Ashleel content, gaali ya dhamki ("${abuse[0]}") sakht mana hai.`,
    };
  }
  return null;
}

interface StoredVideoRecord {
  id: string;
  format: 'full' | 'short';
  title: string;
  handle: string;
  channelName: string;
  subscribers: number;
  caption: string;
  hashtags: string[];
  category: string;
  durationSec: number;
  durationLabel: string;
  views: number;
  likes: number;
  thumbnail: string;
  avatarBg: string;
  avatarInitials: string;
  videoUrl?: string;
  youtubeId?: string;
  publishedAt: string;
  sceneTone: 'sunset' | 'monsoon' | 'hearth' | 'river' | 'courtyard';
  coinReward: number;
  moderationStatus?: 'pending' | 'approved' | 'warning' | 'rejected';
  moderationReason?: string;
  pinnedTop?: boolean;
  creatorAge?: number;
  city?: string;
  state?: string;
  country?: string;
  ownerUid?: string;
  comments: Array<{
    id: string;
    author: string;
    handle: string;
    text: string;
    timeAgo: string;
    likes: number;
  }>;
  savedAtMs?: number;
}

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 96);
  return cleaned || `upload-${Date.now()}`;
}

function readStoredVideos(): StoredVideoRecord[] {
  try {
    if (!fs.existsSync(VIDEOS_JSON_PATH)) return [];
    const raw = fs.readFileSync(VIDEOS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as StoredVideoRecord[];
  } catch {
    return [];
  }
}

function writeStoredVideos(videos: StoredVideoRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${VIDEOS_JSON_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(videos, null, 2), 'utf8');
  fs.renameSync(tmpPath, VIDEOS_JSON_PATH);
}

interface StoredShopAdRecord {
  id: string;
  uniqueShopId: string;
  shopName: string;
  ownerName: string;
  ownerEmail: string;
  ownerUid: string;
  ownerUniqueId: string;
  category: string;
  state: 'Jharkhand';
  district: string;
  address: string;
  offerTitle: string;
  offerDetails: string;
  priceText: string;
  shopPhone: string;
  imageUrl: string;
  monthlyFeeInr: number;
  planStatus: 'active' | 'pending_payment';
  createdAt: string;
  updatedAt: string;
  updatedAtMs: number;
}

function readStoredShopAds(): StoredShopAdRecord[] {
  try {
    if (!fs.existsSync(SHOP_ADS_JSON_PATH)) return [];
    const raw = fs.readFileSync(SHOP_ADS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as StoredShopAdRecord[]).filter(
      (item) => String(item.state || '').toLowerCase() === 'jharkhand'
    );
  } catch {
    return [];
  }
}

function writeStoredShopAds(ads: StoredShopAdRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${SHOP_ADS_JSON_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(ads, null, 2), 'utf8');
  fs.renameSync(tmpPath, SHOP_ADS_JSON_PATH);
}

interface StoredChannelUpdateRecord {
  id: string;
  channelHandle: string;
  channelName: string;
  authorName: string;
  authorUid: string;
  authorEmail: string;
  message: string;
  mediaType: 'text' | 'photo' | 'video';
  mediaUrl: string;
  originalFileName: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reactions: { heart: number; like: number; fire: number; namaste: number };
  createdAt: string;
  createdAtMs: number;
  moderatedAt?: string;
}

function readStoredChannelUpdates(): StoredChannelUpdateRecord[] {
  try {
    if (!fs.existsSync(CHANNEL_UPDATES_JSON_PATH)) return [];
    const raw = fs.readFileSync(CHANNEL_UPDATES_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredChannelUpdateRecord[]) : [];
  } catch {
    return [];
  }
}

function writeStoredChannelUpdates(items: StoredChannelUpdateRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${CHANNEL_UPDATES_JSON_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(items, null, 2), 'utf8');
  fs.renameSync(tmpPath, CHANNEL_UPDATES_JSON_PATH);
}

interface StoredSamvadCircle {
  id: string;
  name: string;
  topic: string;
  description: string;
  hostName: string;
  hostHandle: string;
  hostUid?: string;
  hostEmail?: string;
  isPrivate: boolean;
  isDirect?: boolean;
  participantUids?: string[];
  participantPhones?: string[];
  participantNames?: Record<string, string>;
  joinCode?: string;
  memberCount: number;
  accentColor: string;
  createdAtMs: number;
}

interface StoredSamvadContact {
  id: string;
  ownerUid: string;
  name: string;
  phone: string;
  phoneDigits: string;
  about?: string;
  avatarColor: string;
  linkedUid?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

interface StoredSamvadPollOption {
  id: string;
  label: string;
  votes: number;
}

interface StoredSamvadMessage {
  id: string;
  circleId: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  authorEmail?: string;
  text: string;
  mediaType: 'text' | 'photo' | 'audio' | 'video' | 'poll';
  mediaUrl?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
  pollQuestion?: string;
  pollOptions?: StoredSamvadPollOption[];
  replyToId?: string;
  replyToPreview?: string;
  forwardedFrom?: string;
  expiresInHours?: 0 | 1 | 24;
  expiresAtMs?: number;
  pinned?: boolean;
  shagunCoins: number;
  reactions: { heart: number; like: number; fire: number; namaste: number };
  reportCount?: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
  createdAtMs: number;
}

interface StoredVajraChannel {
  id: string;
  handle: string;
  nameHi: string;
  nameEn: string;
  descHi: string;
  descEn: string;
  category: string;
  accentColor: string;
  ownerUid: string;
  ownerName: string;
  subscriberUids: string[];
  baseSubscribers: number;
  verified: boolean;
  createdAtMs: number;
}

interface StoredVajraPostComment {
  id: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  text: string;
  createdAtLabel: string;
  createdAtMs: number;
}

interface StoredVajraChannelPost {
  id: string;
  channelId: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  textHi: string;
  textEn: string;
  mediaType: 'text' | 'photo' | 'video' | 'poll';
  mediaUrl?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
  pollQuestion?: string;
  pollOptions?: StoredSamvadPollOption[];
  views: number;
  reactions: { heart: number; like: number; fire: number; bolt: number };
  comments?: StoredVajraPostComment[];
  status?: 'pending' | 'approved' | 'rejected';
  moderationReason?: string;
  pinned?: boolean;
  createdAtLabel: string;
  createdAtMs: number;
  isDefault?: boolean;
}

interface StoredVajraChannelsState {
  channels: StoredVajraChannel[];
  posts: StoredVajraChannelPost[];
}

interface StoredSamvadMoment {
  id: string;
  authorName: string;
  authorHandle: string;
  authorUid: string;
  authorEmail?: string;
  caption: string;
  mediaType: 'text_card' | 'photo';
  mediaUrl?: string;
  bgGradient: string;
  originalFileName?: string;
  views: number;
  likes?: number;
  shagunCoins: number;
  reportCount?: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
  createdAtMs: number;
  expiresAtMs: number;
}

interface StoredSamvadReport {
  id: string;
  targetType: 'message' | 'moment';
  targetId: string;
  targetAuthorUid: string;
  targetAuthorName: string;
  targetAuthorHandle: string;
  targetAuthorEmail?: string;
  targetSnippet: string;
  reason: 'illegal_scam' | 'harassment_abuse' | 'adult_unsafe' | 'copyright_copied' | 'spam_fake';
  details: string;
  reporterUid: string;
  reporterEmail: string;
  reporterName: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
  createdAtMs: number;
}

interface StoredSamvadBannedUser {
  uid: string;
  email: string;
  name: string;
  handle: string;
  reason: string;
  bannedAt: string;
  bannedAtMs: number;
}

interface StoredSamvadAuditEntry {
  id: string;
  action:
    | 'blocked_illegal'
    | 'blocked_copyright'
    | 'user_reported'
    | 'auto_hidden_by_reports'
    | 'user_banned'
    | 'user_unbanned'
    | 'admin_deleted';
  actorUid: string;
  actorEmail: string;
  actorHandle: string;
  targetId?: string;
  reason: string;
  snippet: string;
  createdAt: string;
  createdAtMs: number;
}

interface StoredSamvadState {
  circles: StoredSamvadCircle[];
  messages: StoredSamvadMessage[];
  moments: StoredSamvadMoment[];
  reports?: StoredSamvadReport[];
  bannedUsers?: StoredSamvadBannedUser[];
  safetyAuditLog?: StoredSamvadAuditEntry[];
}

function createDefaultSamvadState(): StoredSamvadState {
  const now = Date.now();
  const timeLabel = 'Official';
  return {
    circles: [
      {
        id: 'circle-jharkhand-jobs',
        name: 'Jharkhand & Bihar Rozgar Help',
        topic: 'Career & Jobs',
        description:
          'Sarkari & private naukri tips, exam form updates aur local skill training — bina phone number share kiye safe samvad.',
        hostName: 'DarshanDhana Official',
        hostHandle: '@darshandhana_official',
        isPrivate: false,
        memberCount: 1240,
        accentColor: '#E11D48',
        createdAtMs: now - 86400000 * 5,
      },
      {
        id: 'circle-gaon-kisan',
        name: 'Gaon, Kisan & Mausam Mitra',
        topic: 'Farming & Village',
        description:
          'Kheti ke naye tarike, mausam ki jankari, beej-khad salah aur gaon ke vikas ki charcha.',
        hostName: 'Kisan Samvad Desk',
        hostHandle: '@kisan_mitra_dd',
        isPrivate: false,
        memberCount: 890,
        accentColor: '#059669',
        createdAtMs: now - 86400000 * 4,
      },
      {
        id: 'circle-desi-rasoi',
        name: 'Desi Rasoi & Ghar Ka Swad',
        topic: 'Original Recipes',
        description:
          'Apni khud ki banayi recipes, litti-chokha, dhuska, pitha aur healthy ghar ke khane ki original photo share karein.',
        hostName: 'Apni Rasoi Circle',
        hostHandle: '@desi_rasoi_dd',
        isPrivate: false,
        memberCount: 760,
        accentColor: '#D97706',
        createdAtMs: now - 86400000 * 3,
      },
      {
        id: 'circle-student-study',
        name: 'Student Padhai & Exam Notes',
        topic: 'Education',
        description:
          'Board exams, SSC, Railway, Banking ke handwritten original notes, daily GK quiz aur doubt solving.',
        hostName: 'Shiksha Samvad',
        hostHandle: '@shiksha_circle_dd',
        isPrivate: false,
        memberCount: 1520,
        accentColor: '#2563EB',
        createdAtMs: now - 86400000 * 2,
      },
      {
        id: 'circle-local-vyapar',
        name: 'Local Vyapar & Community Hub',
        topic: 'Local Business',
        description:
          'Dukandaron aur local logon ke liye original updates, useful tips aur safe community network.',
        hostName: 'Vyapar & Samvad Hub',
        hostHandle: '@vyapar_hub_dd',
        isPrivate: false,
        memberCount: 640,
        accentColor: '#7C3AED',
        createdAtMs: now - 86400000,
      },
    ],
    messages: [
      {
        id: 'sm-welcome-1',
        circleId: 'circle-jharkhand-jobs',
        authorName: 'DarshanDhana Official',
        authorHandle: '@darshandhana_official',
        authorUid: 'official_host',
        text: 'DarshanSamvad me swagat hai! Yahan aap bina apna phone number dikhaye safe chat, voice note, poll aur 24-Hr Moments share kar sakte hain. Sirf apna original content post karein.',
        mediaType: 'text',
        pinned: true,
        shagunCoins: 0,
        reactions: { heart: 28, like: 34, fire: 16, namaste: 42 },
        status: 'approved',
        createdAt: timeLabel,
        createdAtMs: now - 3600000 * 5,
      },
      {
        id: 'sm-poll-1',
        circleId: 'circle-jharkhand-jobs',
        authorName: 'DarshanDhana Official',
        authorHandle: '@darshandhana_official',
        authorUid: 'official_host',
        text: 'Aap kis topic par roz original tips aur updates chahte hain?',
        mediaType: 'poll',
        pollQuestion: 'Aap kis topic par roz original tips chahte hain?',
        pollOptions: [
          { id: 'opt-1', label: 'Sarkari Naukri & Exam Dates', votes: 64 },
          { id: 'opt-2', label: 'Local Business & Shop Growth', votes: 41 },
          { id: 'opt-3', label: 'Original Village & Study Updates', votes: 53 },
        ],
        shagunCoins: 0,
        reactions: { heart: 14, like: 22, fire: 11, namaste: 9 },
        status: 'approved',
        createdAt: timeLabel,
        createdAtMs: now - 3600000 * 2,
      },
      {
        id: 'sm-kisan-1',
        circleId: 'circle-gaon-kisan',
        authorName: 'Kisan Samvad Desk',
        authorHandle: '@kisan_mitra_dd',
        authorUid: 'official_host',
        text: 'Sardi ke mausam me sabjiyon ko pale (frost) se bachane ke liye shaam ko halki sinchai karein aur kheton ke kinare dhuan karein. Apne khet ka original anubhav niche share karein!',
        mediaType: 'text',
        pinned: true,
        shagunCoins: 0,
        reactions: { heart: 19, like: 27, fire: 8, namaste: 31 },
        status: 'approved',
        createdAt: timeLabel,
        createdAtMs: now - 3600000 * 4,
      },
      {
        id: 'sm-rasoi-1',
        circleId: 'circle-desi-rasoi',
        authorName: 'Apni Rasoi Circle',
        authorHandle: '@desi_rasoi_dd',
        authorUid: 'official_host',
        text: 'Jharkhand ka khas Dhuska aur Chana Ghugni banane ka sabse aasan tarika: Chawal aur Chana dal 2:1 ratio me 5 ghante bhigokar adrak-mirch ke sath pees lein. Apni original recipe yahan sabke sath share karein!',
        mediaType: 'text',
        pinned: true,
        shagunCoins: 0,
        reactions: { heart: 41, like: 36, fire: 24, namaste: 18 },
        status: 'approved',
        createdAt: timeLabel,
        createdAtMs: now - 3600000 * 3,
      },
      {
        id: 'sm-study-1',
        circleId: 'circle-student-study',
        authorName: 'Shiksha Samvad',
        authorHandle: '@shiksha_circle_dd',
        authorUid: 'official_host',
        text: 'Roz 45 minute bina distraction padhai + 10 minute revision karne se yaad rakhne ki shamta 2 guna badhti hai. Apne handwritten original notes ki photo yahan share karein!',
        mediaType: 'text',
        pinned: true,
        shagunCoins: 0,
        reactions: { heart: 23, like: 39, fire: 17, namaste: 26 },
        status: 'approved',
        createdAt: timeLabel,
        createdAtMs: now - 3600000 * 2,
      },
      {
        id: 'sm-vyapar-1',
        circleId: 'circle-local-vyapar',
        authorName: 'Vyapar & Samvad Hub',
        authorHandle: '@vyapar_hub_dd',
        authorUid: 'official_host',
        text: 'Community Tip: DarshanSamvad me sirf apna original message, photo, voice note ya 24-Hr Moment share karein. Auto Copyright Shield har post ko surakshit rakhta hai!',
        mediaType: 'text',
        pinned: true,
        shagunCoins: 0,
        reactions: { heart: 31, like: 45, fire: 29, namaste: 22 },
        status: 'approved',
        createdAt: timeLabel,
        createdAtMs: now - 3600000,
      },
    ],
    moments: [
      {
        id: 'mom-welcome-1',
        authorName: 'DarshanDhana Official',
        authorHandle: '@darshandhana_official',
        authorUid: 'official_host',
        caption:
          'DarshanSamvad 24-Hr Moments me swagat hai! Apna Original vichar ya photo dalein aur community ke sath surakshit tarike se judein.',
        mediaType: 'text_card',
        bgGradient: 'linear-gradient(135deg, #BE123C 0%, #E11D48 50%, #F59E0B 100%)',
        views: 184,
        likes: 24,
        shagunCoins: 0,
        status: 'approved',
        createdAt: 'Today',
        createdAtMs: now - 3600000 * 2,
        expiresAtMs: now + 86400000 * 365,
      },
      {
        id: 'mom-tip-2',
        authorName: 'Shiksha Samvad',
        authorHandle: '@shiksha_circle_dd',
        authorUid: 'official_host',
        caption:
          'Aaj ka Suvichar: "Kisi ki copy karne se pehchan nahi banti, apni original mehnat aur sachai hi asli safalta dilati hai."',
        mediaType: 'text_card',
        bgGradient: 'linear-gradient(135deg, #0F766E 0%, #059669 55%, #10B981 100%)',
        views: 142,
        likes: 19,
        shagunCoins: 0,
        status: 'approved',
        createdAt: 'Today',
        createdAtMs: now - 3600000,
        expiresAtMs: now + 86400000 * 365,
      },
      {
        id: 'mom-earn-3',
        authorName: 'Vyapar & Samvad Hub',
        authorHandle: '@vyapar_hub_dd',
        authorUid: 'official_host',
        caption:
          'Private Secret Room banaye sirf 1 click me! 6-digit code apne parivar ya doston ko bhejein — 100% bina phone number leak kiye safe baatcheet.',
        mediaType: 'text_card',
        bgGradient: 'linear-gradient(135deg, #4C0519 0%, #7C3AED 55%, #2563EB 100%)',
        views: 118,
        likes: 15,
        shagunCoins: 0,
        status: 'approved',
        createdAt: 'Today',
        createdAtMs: now - 1800000,
        expiresAtMs: now + 86400000 * 365,
      },
    ],
  };
}

function readSamvadState(): StoredSamvadState {
  try {
    if (!fs.existsSync(SAMVAD_JSON_PATH)) {
      const seeded = createDefaultSamvadState();
      seeded.reports = [];
      seeded.bannedUsers = [];
      seeded.safetyAuditLog = [];
      writeSamvadState(seeded);
      return seeded;
    }
    const raw = fs.readFileSync(SAMVAD_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredSamvadState>;
    const defaults = createDefaultSamvadState();
    const now = Date.now();
    const circles =
      Array.isArray(parsed.circles) && parsed.circles.length > 0
        ? parsed.circles
        : defaults.circles;
    const messages = (Array.isArray(parsed.messages) ? parsed.messages : defaults.messages).filter(
      (m) => !m.expiresAtMs || m.expiresAtMs > now
    );
    const moments = (Array.isArray(parsed.moments) ? parsed.moments : defaults.moments).filter(
      (m) => !m.expiresAtMs || m.expiresAtMs > now
    );
    const reports = Array.isArray(parsed.reports) ? parsed.reports : [];
    const bannedUsers = Array.isArray(parsed.bannedUsers) ? parsed.bannedUsers : [];
    const safetyAuditLog = Array.isArray(parsed.safetyAuditLog) ? parsed.safetyAuditLog : [];
    return { circles, messages, moments, reports, bannedUsers, safetyAuditLog };
  } catch {
    return { ...createDefaultSamvadState(), reports: [], bannedUsers: [], safetyAuditLog: [] };
  }
}

function findBanRecord(
  state: StoredSamvadState,
  user: { uid: string; email: string }
): StoredSamvadBannedUser | undefined {
  const emailLower = user.email.toLowerCase();
  return (state.bannedUsers || []).find(
    (b) => b.uid === user.uid || (emailLower && b.email.toLowerCase() === emailLower)
  );
}

function appendSamvadAudit(
  state: StoredSamvadState,
  entry: Omit<StoredSamvadAuditEntry, 'id' | 'createdAt' | 'createdAtMs'>
): void {
  const now = Date.now();
  const nextEntry: StoredSamvadAuditEntry = {
    ...entry,
    id: `aud-${now}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }),
    createdAtMs: now,
  };
  state.safetyAuditLog = [nextEntry, ...(state.safetyAuditLog || [])].slice(0, 200);
}

function sanitizeCircleForPublic(
  c: StoredSamvadCircle,
  viewer: VerifiedSamvadUser | null,
  allowedCodes: Set<string>
): StoredSamvadCircle | null {
  if (c.isDirect) {
    if (!viewer) return null;
    const isParticipant =
      (c.hostUid && c.hostUid === viewer.uid) ||
      Boolean(c.participantUids?.includes(viewer.uid)) ||
      Boolean(viewer.phoneDigits && c.participantPhones?.includes(viewer.phoneDigits));
    if (!isParticipant) return null;
  } else if (c.isPrivate) {
    const canSee =
      Boolean(viewer?.isAdmin) ||
      Boolean(viewer && c.hostUid && c.hostUid === viewer.uid) ||
      Boolean(c.joinCode && allowedCodes.has(c.joinCode));
    if (!canSee) return null;
  }
  const { hostEmail: _omitEmail, ...safeCircle } = c;
  return safeCircle;
}

function sanitizeMessageForPublic(m: StoredSamvadMessage): StoredSamvadMessage {
  const { authorEmail: _omitEmail, ...safeMsg } = m;
  return safeMsg;
}

function sanitizeMomentForPublic(m: StoredSamvadMoment): StoredSamvadMoment {
  const { authorEmail: _omitEmail, ...safeMoment } = m;
  return safeMoment;
}

function writeSamvadState(state: StoredSamvadState): void {
  const serialized = JSON.stringify(state, null, 2);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${SAMVAD_JSON_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, SAMVAD_JSON_PATH);
  } catch {
    try {
      fs.writeFileSync(SAMVAD_JSON_PATH, serialized, 'utf8');
    } catch {
      // ignore disk errors
    }
  }
}

function readStoredSamvadContacts(): StoredSamvadContact[] {
  try {
    if (!fs.existsSync(SAMVAD_CONTACTS_JSON_PATH)) return [];
    const raw = fs.readFileSync(SAMVAD_CONTACTS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoredSamvadContact[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredSamvadContacts(contacts: StoredSamvadContact[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${SAMVAD_CONTACTS_JSON_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(contacts.slice(0, 5000), null, 2), 'utf8');
  fs.renameSync(tmpPath, SAMVAD_CONTACTS_JSON_PATH);
}

function createDefaultVajraChannelsState(): StoredVajraChannelsState {
  const now = Date.now();
  return {
    channels: [
      {
        id: 'ch-vajrasetu-official',
        handle: '@VajraSetuOfficial',
        nameHi: 'वज्रसेतु ऑफिशियल न्यूज़',
        nameEn: 'VajraSetu Official',
        descHi: 'बिना किसी शोर-शराबे के तेज़ ब्रॉडकास्ट, नए अपडेट्स और कम्युनिटी घोषणाएं।',
        descEn: 'Lightning-fast broadcasts, app releases, safety rules & community dispatches.',
        category: 'Official',
        accentColor: '#9F1239',
        ownerUid: 'official_host',
        ownerName: 'VajraSetu Team',
        subscriberUids: [],
        baseSubscribers: 2480,
        verified: true,
        createdAtMs: now - 86400000 * 5,
      },
      {
        id: 'ch-festivals-royal-cards',
        handle: '@RoyalCardsStudio',
        nameHi: 'त्योहार व रॉयल कार्ड्स गैलरी',
        nameEn: 'Festivals & Royal Cards',
        descHi: 'नववर्ष 2027, शादी, जन्मदिन और त्योहारों के नए कार्ड अपडेट्स व वीडियो ग्रीटिंग्स।',
        descEn: 'New Year 2027, Shaadi, Birthday & festive royal card drops and original greetings.',
        category: 'Festivals',
        accentColor: '#B45309',
        ownerUid: 'official_host',
        ownerName: 'Royal Cards Studio',
        subscriberUids: [],
        baseSubscribers: 1640,
        verified: true,
        createdAtMs: now - 86400000 * 4,
      },
      {
        id: 'ch-local-bulletin',
        handle: '@BharatRozgarPulse',
        nameHi: 'लोकल समाचार व अवसर बुलेटिन',
        nameEn: 'Jobs & Community Bulletin',
        descHi: 'आस-पास के उपयोगी अवसर, शिक्षा और सकारात्मक समाचार सीधे चैनल पर।',
        descEn: 'Verified local opportunities, exams, skill alerts & community news.',
        category: 'Jobs & Alerts',
        accentColor: '#065F46',
        ownerUid: 'official_host',
        ownerName: 'Rozgar Bulletin',
        subscriberUids: [],
        baseSubscribers: 1390,
        verified: true,
        createdAtMs: now - 86400000 * 3,
      },
      {
        id: 'ch-daily-suvichar',
        handle: '@SuvicharShakti',
        nameHi: 'प्रातःकालीन सुविचार व प्रेरणा',
        nameEn: 'Daily Suvichar & Motivation',
        descHi: 'हर सुबह के लिए 100% ओरिजिनल सकारात्मक विचार और प्रेरणादायक संदेश।',
        descEn: '100% original uplifting morning thoughts & creative inspiration.',
        category: 'Inspiration',
        accentColor: '#5B21B6',
        ownerUid: 'official_host',
        ownerName: 'VajraSetu Suvichar',
        subscriberUids: [],
        baseSubscribers: 1120,
        verified: true,
        createdAtMs: now - 86400000 * 2,
      },
      {
        id: 'ch-bvm-fantasy',
        handle: '@bvmfantasy',
        nameHi: 'BVM Fantasy · स्पोर्ट्स ब्रॉडकास्ट',
        nameEn: 'BVM Fantasy',
        descHi: 'क्रिकेट फैंटेसी अपडेट्स, पिच विश्लेषण और लाइव मैच ब्रॉडकास्ट सीधे तीनों ऐप्स पर।',
        descEn: 'Fantasy cricket updates, pitch reports & live match broadcasts across all 3 apps.',
        category: 'Sports',
        accentColor: '#0284C7',
        ownerUid: 'official_host',
        ownerName: 'BVM Fantasy Desk',
        subscriberUids: [],
        baseSubscribers: 540,
        verified: true,
        createdAtMs: now - 86400000,
      },
    ],
    posts: [
      {
        id: 'vj-post-1',
        channelId: 'ch-vajrasetu-official',
        authorName: 'VajraSetu Team',
        authorHandle: '@VajraSetuOfficial',
        authorUid: 'official_host',
        textHi:
          'VajraSetu में आपका स्वागत है! यहाँ आप अनलिमिटेड ब्रॉडकास्ट चैनल बना सकते हैं, किसी भी कॉन्टैक्ट को वीडियो/फोटो/वॉइस भेज सकते हैं और एक टैप में पोस्ट फॉरवर्ड कर सकते हैं।',
        textEn:
          'Welcome to VajraSetu! Create unlimited Broadcast Channels, share videos, photos & voice notes with saved contacts, organize folders, and forward posts in 1 tap — 100% copyright-free.',
        mediaType: 'text',
        views: 1842,
        reactions: { heart: 142, like: 98, fire: 84, bolt: 116 },
        pinned: true,
        createdAtLabel: 'Official · Pinned',
        createdAtMs: now - 3600000 * 4,
        isDefault: true,
      },
      {
        id: 'vj-post-2',
        channelId: 'ch-festivals-royal-cards',
        authorName: 'Royal Cards Studio',
        authorHandle: '@RoyalCardsStudio',
        authorUid: 'official_host',
        textHi:
          'हैप्पी न्यू ईयर 2027 के 20 नए कलरफुल और शाही कार्ड्स लाइव हो चुके हैं! Royal Cards (60) टैब में जाकर अपनी फोटो व नाम लिखकर सीधे चैट में शेयर करें।',
        textEn:
          '20 brand-new Royal Happy New Year 2027 cards are live! Customize with your photo & name inside Royal Cards (60) and forward straight to chats.',
        mediaType: 'text',
        views: 1290,
        reactions: { heart: 96, like: 63, fire: 48, bolt: 55 },
        createdAtLabel: 'Today',
        createdAtMs: now - 3600000 * 2,
        isDefault: true,
      },
      {
        id: 'vj-post-3',
        channelId: 'ch-daily-suvichar',
        authorName: 'VajraSetu Suvichar',
        authorHandle: '@SuvicharShakti',
        authorUid: 'official_host',
        textHi:
          'सच्ची मेहनत, विनम्रता और अपनों का साथ — यही जीवन की सबसे बड़ी पूँजी है। आपका आज का दिन मंगलमय और सफल हो!',
        textEn:
          'Honest effort, calm focus, and family warmth are life’s strongest foundation. Wishing you a powerful day ahead!',
        mediaType: 'text',
        views: 940,
        reactions: { heart: 88, like: 71, fire: 32, bolt: 44 },
        createdAtLabel: 'Today',
        createdAtMs: now - 3600000,
        isDefault: true,
      },
    ],
  };
}

function readVajraChannelsState(): StoredVajraChannelsState {
  try {
    if (!fs.existsSync(VAJRA_CHANNELS_JSON_PATH)) {
      const seeded = createDefaultVajraChannelsState();
      writeVajraChannelsState(seeded);
      return seeded;
    }
    const raw = fs.readFileSync(VAJRA_CHANNELS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredVajraChannelsState>;
    const defaults = createDefaultVajraChannelsState();
    const channels =
      Array.isArray(parsed.channels) && parsed.channels.length > 0
        ? [...parsed.channels]
        : [...defaults.channels];
    const hasBvm = channels.some((c) => isBvmFantasyChannel(c));
    if (!hasBvm) {
      const bvmDefault = defaults.channels.find((c) => c.id === 'ch-bvm-fantasy');
      if (bvmDefault) channels.push(bvmDefault);
    }
    return {
      channels,
      posts: Array.isArray(parsed.posts) ? parsed.posts : defaults.posts,
    };
  } catch {
    return createDefaultVajraChannelsState();
  }
}

interface StoredFcmSubscription {
  clientId: string;
  uid?: string;
  fcmToken?: string;
  topic: string;
  enabled: boolean;
  activeApp: AppSectionKey;
  updatedAtMs: number;
}

interface FcmTopicPushPayload {
  id: string;
  topic: string;
  title: string;
  body: string;
  url: string;
  channelId: string;
  channelHandle: string;
  postId: string;
  mediaType?: 'text' | 'photo' | 'video' | 'poll';
  mediaUrl?: string;
  isTest?: boolean;
  mutedClientIds: string[];
  mutedUids: string[];
  createdAtMs: number;
}

function isBvmFantasyChannel(ch?: Partial<StoredVajraChannel> | null): boolean {
  if (!ch) return false;
  const handle = String(ch.handle || '').trim().toLowerCase();
  const nameEn = String(ch.nameEn || '').trim().toLowerCase();
  const nameHi = String(ch.nameHi || '').trim().toLowerCase();
  return (
    handle === '@bvmfantasy' ||
    handle === 'bvmfantasy' ||
    /bvm\s*fantasy/i.test(nameEn) ||
    /bvm\s*fantasy/i.test(nameHi)
  );
}

function extractFirstLineForNotification(
  rawText: string | undefined,
  fallback = 'New broadcast published in BVM Fantasy! Tap to view.'
): string {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return fallback;
  const firstNonEmpty = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  return (firstNonEmpty || fallback).slice(0, 180);
}

function readFcmSubscriptions(): StoredFcmSubscription[] {
  try {
    if (!fs.existsSync(FCM_SUBSCRIPTIONS_JSON_PATH)) return [];
    const raw = fs.readFileSync(FCM_SUBSCRIPTIONS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoredFcmSubscription[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFcmSubscriptions(subs: StoredFcmSubscription[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${FCM_SUBSCRIPTIONS_JSON_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(subs.slice(0, 5000), null, 2), 'utf8');
    fs.renameSync(tmpPath, FCM_SUBSCRIPTIONS_JSON_PATH);
  } catch {
    // ignore disk errors
  }
}

let cachedFcmOAuthToken: { token: string; expiresAtMs: number; projectId: string } | null = null;

async function getFcmServiceAccountAccess(): Promise<{
  token: string;
  projectId: string;
} | null> {
  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!rawJson) return null;
  if (cachedFcmOAuthToken && cachedFcmOAuthToken.expiresAtMs > Date.now() + 60_000) {
    return {
      token: cachedFcmOAuthToken.token,
      projectId: cachedFcmOAuthToken.projectId,
    };
  }
  try {
    const parsed = JSON.parse(rawJson) as {
      client_email?: string;
      private_key?: string;
      project_id?: string;
      token_uri?: string;
    };
    const clientEmail = String(parsed.client_email || '').trim();
    const privateKey = String(parsed.private_key || '').replace(/\\n/g, '\n').trim();
    const projectId = String(parsed.project_id || FIREBASE_PROJECT_ID).trim();
    if (!clientEmail || !privateKey) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claim = Buffer.from(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: parsed.token_uri || 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    ).toString('base64url');
    const unsigned = `${header}.${claim}`;
    const signature = crypto
      .createSign('RSA-SHA256')
      .update(unsigned)
      .sign(privateKey, 'base64url');
    const jwt = `${unsigned}.${signature}`;

    const tokenResp = await fetch(parsed.token_uri || 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }).toString(),
    });
    if (!tokenResp.ok) return null;
    const tokenData = (await tokenResp.json()) as { access_token?: string; expires_in?: number };
    if (!tokenData.access_token) return null;
    cachedFcmOAuthToken = {
      token: tokenData.access_token,
      projectId,
      expiresAtMs: Date.now() + (Number(tokenData.expires_in) || 3500) * 1000,
    };
    return { token: cachedFcmOAuthToken.token, projectId };
  } catch {
    return null;
  }
}

async function syncTokenWithFcmTopic(params: {
  fcmToken: string;
  topic: string;
  enabled: boolean;
}): Promise<boolean> {
  const token = params.fcmToken.trim();
  if (!token) return false;
  const endpoint = params.enabled
    ? 'https://iid.googleapis.com/iid/v1:batchAdd'
    : 'https://iid.googleapis.com/iid/v1:batchRemove';
  const topicPath = `/topics/${params.topic}`;

  const oauth = await getFcmServiceAccountAccess();
  if (oauth) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${oauth.token}`,
          access_token_auth: 'true',
        },
        body: JSON.stringify({
          to: topicPath,
          registration_tokens: [token],
        }),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  const legacyKey = String(process.env.FCM_SERVER_KEY || '').trim();
  if (legacyKey) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `key=${legacyKey}`,
        },
        body: JSON.stringify({
          to: topicPath,
          registration_tokens: [token],
        }),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }
  return false;
}

function writeVajraChannelsState(state: StoredVajraChannelsState): void {
  const serialized = JSON.stringify(
    {
      channels: state.channels.slice(0, 300),
      posts: state.posts.slice(0, 1200),
    },
    null,
    2
  );
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${VAJRA_CHANNELS_JSON_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, VAJRA_CHANNELS_JSON_PATH);
  } catch {
    try {
      fs.writeFileSync(VAJRA_CHANNELS_JSON_PATH, serialized, 'utf8');
    } catch {
      // ignore disk errors
    }
  }
}

function guessExtension(contentType: string, rawFileName: string): string {
  const lowerCt = (contentType || '').toLowerCase();
  if (lowerCt.includes('mp4')) return '.mp4';
  if (lowerCt.includes('webm')) return '.webm';
  if (lowerCt.includes('quicktime') || lowerCt.includes('mov')) return '.mov';
  if (lowerCt.includes('3gpp')) return '.3gp';
  if (lowerCt.includes('mpeg') || lowerCt.includes('mp3')) return '.mp3';
  if (lowerCt.includes('wav')) return '.wav';
  if (lowerCt.includes('ogg')) return '.ogg';
  if (lowerCt.includes('m4a') || lowerCt.includes('aac')) return '.m4a';

  const extMatch = (rawFileName || '').toLowerCase().match(/\.(mp4|webm|mov|m4v|3gp|mkv|mp3|wav|m4a|ogg|aac)$/);
  if (extMatch) return `.${extMatch[1]}`;
  return '.mp4';
}

function getMimeTypeForFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.3gp': 'video/3gpp',
    '.mkv': 'video/x-matroska',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg',
    '.aac': 'audio/aac',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };
  return map[ext] || 'application/octet-stream';
}

function persistBase64ThumbnailIfNeeded(safeId: string, thumbnail: string): string {
  if (!thumbnail || !thumbnail.startsWith('data:image/')) {
    return thumbnail;
  }
  const match = thumbnail.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) return thumbnail;
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const ext = match[1].toLowerCase() === 'png' ? '.png' : match[1].toLowerCase() === 'webp' ? '.webp' : '.jpg';
    const fileName = `${safeId}-thumb${ext}`;
    const fullPath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(fullPath, Buffer.from(match[2], 'base64'));
    return `/uploads/${fileName}`;
  } catch {
    return thumbnail;
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const samvadWss = new WebSocketServer({ noServer: true });
  const samvadClients = new Set<WebSocket>();

  samvadWss.on('connection', (ws) => {
    samvadClients.add(ws);
    ws.on('close', () => {
      samvadClients.delete(ws);
    });
    ws.on('error', () => {
      samvadClients.delete(ws);
    });
  });

  const pingInterval = setInterval(() => {
    samvadClients.forEach((client) => {
      if (client.readyState === 1) {
        try {
          client.ping();
        } catch {
          // ignore
        }
      }
    });
  }, 30_000);
  server.on('close', () => clearInterval(pingInterval));

  server.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/ws/samvad-chat') {
        samvadWss.handleUpgrade(request, socket, head, (ws) => {
          samvadWss.emit('connection', ws, request);
        });
      }
    } catch {
      // ignore non-Samvad upgrade requests (e.g. Vite)
    }
  });

  const broadcastSamvadEvent = (payload: {
    type: 'sync' | 'message' | 'activity' | 'fcm_topic_push';
    circleId?: string;
    message?: StoredSamvadMessage;
    activity?: StoredTelemetryActivity;
    fcmPush?: FcmTopicPushPayload;
  }) => {
    const serialized = JSON.stringify(payload);
    samvadClients.forEach((client) => {
      if (client.readyState === 1) {
        try {
          client.send(serialized);
        } catch {
          // ignore
        }
      }
    });
  };

  const getMissingFcmServerKeys = (): string[] => {
    const missing: string[] = [];
    if (!String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim()) {
      missing.push('FIREBASE_SERVICE_ACCOUNT_JSON');
    }
    if (!String(process.env.FCM_SERVER_KEY || '').trim()) {
      missing.push('FCM_SERVER_KEY');
    }
    return missing;
  };

  const sendUnifiedBvmFantasyPush = async (input: {
    channelId: string;
    channelHandle: string;
    postId: string;
    firstLine: string;
    mediaType?: 'text' | 'photo' | 'video' | 'poll';
    mediaUrl?: string;
    isTest?: boolean;
    customTitle?: string;
    customUrl?: string;
    skipWsRelay?: boolean;
  }) => {
    const now = Date.now();
    const title = input.customTitle || 'BVM Fantasy';
    const deepLinkUrl =
      input.customUrl ||
      `/?tab=vajrasetu&channelId=${encodeURIComponent(input.channelId)}&postId=${encodeURIComponent(
        input.postId
      )}`;
    const subs = readFcmSubscriptions();
    const mutedClientIds = subs.filter((s) => !s.enabled).map((s) => s.clientId);
    const mutedUids = subs
      .filter((s) => !s.enabled && s.uid)
      .map((s) => String(s.uid));
    const activeTokenCount = subs.filter((s) => s.enabled && s.fcmToken).length;

    const missingKeys = getMissingFcmServerKeys();
    const hasServiceAccount = !missingKeys.includes('FIREBASE_SERVICE_ACCOUNT_JSON');
    const hasLegacyKey = !missingKeys.includes('FCM_SERVER_KEY');
    const hasFirebaseServerKey = hasServiceAccount || hasLegacyKey;

    if (!hasFirebaseServerKey) {
      console.error(
        `[FCM Key Missing] Cannot send external FCM Push for topic "${FCM_TOPIC_BVM_FANTASY}". Missing server key(s): ${missingKeys.join(
          ', '
        )}. Using Local/Realtime Notification fallback.`
      );
    }

    const pushPayload: FcmTopicPushPayload = {
      id: `fcm-${now}-${Math.random().toString(36).slice(2, 6)}`,
      topic: FCM_TOPIC_BVM_FANTASY,
      title,
      body: input.firstLine,
      url: deepLinkUrl,
      channelId: input.channelId,
      channelHandle: input.channelHandle || '@bvmfantasy',
      postId: input.postId,
      mediaType: input.mediaType,
      mediaUrl:
        input.mediaUrl && !String(input.mediaUrl).startsWith('blob:')
          ? String(input.mediaUrl).slice(0, 1200)
          : undefined,
      isTest: Boolean(input.isTest),
      mutedClientIds,
      mutedUids,
      createdAtMs: now,
    };

    let fcmTransport: 'http_v1' | 'legacy' | 'local_fallback' = 'local_fallback';
    let fcmMessageId: string | undefined;

    const oauth = await getFcmServiceAccountAccess();
    if (oauth) {
      try {
        const resp = await fetch(
          `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(oauth.projectId)}/messages:send`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${oauth.token}`,
            },
            body: JSON.stringify({
              message: {
                topic: FCM_TOPIC_BVM_FANTASY,
                notification: {
                  title,
                  body: input.firstLine,
                },
                data: {
                  topic: FCM_TOPIC_BVM_FANTASY,
                  title,
                  body: input.firstLine,
                  url: deepLinkUrl,
                  channelId: input.channelId,
                  channelHandle: input.channelHandle || '@bvmfantasy',
                  postId: input.postId,
                  isTest: input.isTest ? 'true' : 'false',
                },
                webpush: {
                  fcm_options: {
                    link: deepLinkUrl,
                  },
                },
              },
            }),
          }
        );
        if (resp.ok) {
          const out = (await resp.json().catch(() => ({}))) as { name?: string };
          fcmTransport = 'http_v1';
          fcmMessageId = out.name;
        } else {
          console.error(
            `[FCM HTTP v1 Error] Google FCM responded HTTP ${resp.status} for topic "${FCM_TOPIC_BVM_FANTASY}". Using Local/Realtime Notification fallback.`
          );
        }
      } catch (err) {
        console.error('[FCM HTTP v1 Network Error]', err);
      }
    } else {
      if (hasServiceAccount) {
        console.error(
          '[FCM Key Invalid] FIREBASE_SERVICE_ACCOUNT_JSON is set but could not generate an OAuth2 access token for FCM HTTP v1.'
        );
      }
      if (hasLegacyKey) {
        try {
          const resp = await fetch('https://fcm.googleapis.com/fcm/send', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `key=${String(process.env.FCM_SERVER_KEY).trim()}`,
            },
            body: JSON.stringify({
              to: `/topics/${FCM_TOPIC_BVM_FANTASY}`,
              notification: {
                title,
                body: input.firstLine,
                click_action: deepLinkUrl,
              },
              data: {
                topic: FCM_TOPIC_BVM_FANTASY,
                title,
                body: input.firstLine,
                url: deepLinkUrl,
                channelId: input.channelId,
                postId: input.postId,
                isTest: input.isTest ? 'true' : 'false',
              },
            }),
          });
          if (resp.ok) {
            fcmTransport = 'legacy';
          } else {
            console.error(
              `[FCM Legacy Error] Google FCM legacy endpoint responded HTTP ${resp.status}.`
            );
          }
        } catch (err) {
          console.error('[FCM Legacy Network Error]', err);
        }
      }
    }

    if (!input.skipWsRelay) {
      broadcastSamvadEvent({
        type: 'fcm_topic_push',
        fcmPush: pushPayload,
      });
    }

    return {
      topic: FCM_TOPIC_BVM_FANTASY,
      title,
      body: input.firstLine,
      url: deepLinkUrl,
      channelId: input.channelId,
      postId: input.postId,
      transport: fcmTransport,
      fcmMessageId,
      hasFirebaseServerKey,
      missingKeys,
      activeTokenCount,
      mutedCount: mutedClientIds.length,
    };
  };

  app.use(express.json({ limit: '25mb' }));
  app.use(
    (
      err: { status?: number; type?: string; message?: string } | null,
      _req: Request,
      res: Response,
      next: (err?: unknown) => void
    ) => {
      if (!err) {
        next();
        return;
      }
      if (err.type === 'entity.too.large' || err.status === 413) {
        res.status(413).json({
          error: 'File/Photo bahut badi hai (25MB limit). Kripya chhoti photo ya clip bhejein.',
        });
        return;
      }
      if (err.status === 400 || err.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid JSON request payload.' });
        return;
      }
      next(err);
    }
  );

  // Stream uploaded video/audio/thumbnail files with full HTTP Range (206) support for mobile playback
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const rawName = path.basename(String(req.params.filename || ''));
    if (!rawName || !/^[a-zA-Z0-9._-]+$/.test(rawName)) {
      res.status(400).send('Invalid filename');
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, rawName);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).send('File not found');
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const contentType = getMimeTypeForFilename(rawName);
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      const start = match && match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match && match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': total,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath).pipe(res);
  });

  // 1. List all permanently published videos (newest first)
  app.get('/api/published-videos', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const videos = readStoredVideos().sort((a, b) => (b.savedAtMs ?? 0) - (a.savedAtMs ?? 0));
    res.json({ videos });
  });

  // 2. Upload raw video/audio binary file permanently for a published video ID
  app.post(
    '/api/published-videos/:id/media',
    express.raw({ type: '*/*', limit: '500mb' }),
    (req: Request, res: Response) => {
      try {
        const safeId = sanitizeId(String(req.params.id || ''));
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Empty media body' });
          return;
        }
        const contentType = String(req.headers['content-type'] || 'video/mp4');
        const rawFileName = String(req.headers['x-file-name'] || '');
        const ext = guessExtension(contentType, rawFileName);
        const fileName = `${safeId}${ext}`;
        const filePath = path.resolve(UPLOADS_DIR, fileName);
        if (!filePath.startsWith(UPLOADS_DIR)) {
          res.status(400).json({ error: 'Invalid upload path' });
          return;
        }
        fs.writeFileSync(filePath, body);
        const videoUrl = `/uploads/${fileName}`;

        // Also update existing metadata entry if metadata arrived first
        const list = readStoredVideos();
        const idx = list.findIndex((v) => v.id === safeId);
        if (idx >= 0) {
          list[idx] = { ...list[idx], videoUrl };
          writeStoredVideos(list);
        }

        res.json({ ok: true, videoUrl });
      } catch (err) {
        console.error('Media upload failed:', err);
        res.status(500).json({ error: 'Failed to save video file' });
      }
    }
  );

  // 3. Save/upsert published video metadata permanently
  app.post('/api/published-videos', async (req: Request, res: Response) => {
    try {
      const incoming = req.body as Partial<StoredVideoRecord> | null;
      if (!incoming || typeof incoming !== 'object' || !incoming.id || !incoming.title) {
        res.status(400).json({ error: 'Missing required video fields' });
        return;
      }

      const copyrightHit = checkServerCopyright([
        incoming.title,
        incoming.caption,
        incoming.videoUrl,
        Array.isArray(incoming.hashtags) ? incoming.hashtags.join(' ') : '',
      ]);
      if (copyrightHit) {
        res.status(400).json({
          error: 'Copyright Content - Upload Not Allowed',
          reason: `Detected blocked/copyrighted content ("${copyrightHit}"). Sirf apna Original content upload kare, copy kiya to Reject ho jayega.`,
        });
        return;
      }

      const safeId = sanitizeId(incoming.id);
      const list = readStoredVideos();
      const existing = list.find((v) => v.id === safeId);

      const safeThumb = persistBase64ThumbnailIfNeeded(
        safeId,
        String(incoming.thumbnail || existing?.thumbnail || '')
      );

      // Never persist ephemeral browser blob: URLs on server
      const incomingUrl =
        typeof incoming.videoUrl === 'string' && !incoming.videoUrl.startsWith('blob:')
          ? incoming.videoUrl
          : undefined;

      const record: StoredVideoRecord = {
        id: safeId,
        format: incoming.format === 'short' ? 'short' : 'full',
        title: String(incoming.title).trim().slice(0, 140),
        handle: String(incoming.handle || '@darshandhana_you').trim().slice(0, 48),
        channelName: String(incoming.channelName || 'DarshanDhana Studio').trim().slice(0, 80),
        subscribers: Number(incoming.subscribers) || 0,
        caption: String(incoming.caption || incoming.title).trim().slice(0, 500),
        hashtags: Array.isArray(incoming.hashtags) ? incoming.hashtags.map(String).slice(0, 12) : ['#DarshanDhana'],
        category: String(incoming.category || 'Village Life').trim().slice(0, 48),
        durationSec: Math.max(1, Math.round(Number(incoming.durationSec) || 30)),
        durationLabel: String(incoming.durationLabel || '0:30').slice(0, 16),
        views: Math.max(1, Number(incoming.views) || 1),
        likes: Math.max(0, Number(incoming.likes) || 1),
        thumbnail: safeThumb,
        avatarBg: String(incoming.avatarBg || '#E11D48').slice(0, 20),
        avatarInitials: String(incoming.avatarInitials || 'DD').slice(0, 4),
        videoUrl: incomingUrl ?? existing?.videoUrl,
        youtubeId: incoming.youtubeId ? String(incoming.youtubeId).slice(0, 24) : existing?.youtubeId,
        publishedAt: String(incoming.publishedAt || 'Published').slice(0, 40),
        sceneTone: incoming.sceneTone || 'sunset',
        coinReward: Number(incoming.coinReward) || 15,
        moderationStatus: incoming.moderationStatus || 'approved',
        pinnedTop: Boolean(incoming.pinnedTop),
        creatorAge: incoming.creatorAge ? Number(incoming.creatorAge) : 21,
        city: incoming.city ? String(incoming.city).slice(0, 60) : 'Kaua Kol',
        state: incoming.state ? String(incoming.state).slice(0, 60) : 'Bihar',
        country: incoming.country ? String(incoming.country).slice(0, 60) : 'India',
        ownerUid: incoming.ownerUid ? String(incoming.ownerUid).slice(0, 128) : existing?.ownerUid,
        comments: Array.isArray(incoming.comments) ? incoming.comments : existing?.comments ?? [],
        savedAtMs: existing?.savedAtMs ?? Date.now(),
      };

      const nextList = [record, ...list.filter((v) => v.id !== safeId)].slice(0, 100);
      writeStoredVideos(nextList);

      try {
        const uploader = await verifySamvadRequestUser(req);
        const accounts = readStoredAppAccounts();
        const acctMatch = accounts.find((a) => a.uid === (record.ownerUid || uploader?.uid));
        const actorEmail =
          uploader?.email ||
          acctMatch?.email ||
          (typeof (req.body as { userEmail?: string })?.userEmail === 'string'
            ? String((req.body as { userEmail?: string }).userEmail).trim().toLowerCase()
            : 'creator@darshandhana.app');
        const act = recordTelemetryActivity({
          app: 'darshandhana',
          uid: uploader?.uid || record.ownerUid || acctMatch?.uid || 'creator',
          userName: uploader?.name || record.channelName,
          userEmail: actorEmail,
          actionType: 'published_video',
          summary: `Published ${record.format === 'short' ? 'Short' : 'Video'}: "${record.title}"`,
          channelId: record.id,
          channelName: record.channelName,
          channelHandle: record.handle,
          mediaUrl: record.thumbnail || record.videoUrl,
          mediaType: 'video',
        });
        broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
        void sendUnifiedBvmFantasyPush({
          channelId: record.id,
          channelHandle: record.handle || '@darshandhana',
          postId: record.id,
          firstLine: extractFirstLineForNotification(
            `${uploader?.name || record.channelName}: ${record.title}`,
            'New video uploaded on DarshanDhana'
          ),
          mediaType: 'video',
          mediaUrl: record.thumbnail || record.videoUrl,
          customTitle: '1 · DarshanDhana · New Upload',
          customUrl: '/',
          skipWsRelay: true,
        });
      } catch {
        // non-blocking telemetry
      }

      res.json({ ok: true, video: record });
    } catch (err) {
      console.error('Save video metadata failed:', err);
      res.status(500).json({ error: 'Failed to save video metadata' });
    }
  });

  // 4. Delete a published video permanently
  app.delete('/api/published-videos/:id', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const list = readStoredVideos();
      const nextList = list.filter((v) => v.id !== safeId);
      writeStoredVideos(nextList);

      // Remove matching media/thumbnail files in uploads dir
      try {
        const files = fs.readdirSync(UPLOADS_DIR);
        for (const f of files) {
          if (f.startsWith(`${safeId}.`) || f.startsWith(`${safeId}-thumb.`)) {
            fs.unlinkSync(path.join(UPLOADS_DIR, f));
          }
        }
      } catch {
        // Ignore cleanup errors
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete video' });
    }
  });

  // 4b. Jharkhand Shop Owner Ads API (Only Jharkhand State, ₹300/Month Plan, Manual Create/Update)
  app.get('/api/shop-ads', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const ads = readStoredShopAds().sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
    res.json({ ads });
  });

  app.post('/api/shop-ads', (req: Request, res: Response) => {
    try {
      const incoming = req.body as Partial<StoredShopAdRecord> | null;
      if (!incoming || typeof incoming !== 'object' || !incoming.id || !incoming.shopName) {
        res.status(400).json({ error: 'Missing required shop ad fields' });
        return;
      }
      if (String(incoming.state || 'Jharkhand').trim().toLowerCase() !== 'jharkhand') {
        res.status(400).json({ error: 'Only Jharkhand state shops are permitted' });
        return;
      }

      const safeId = sanitizeId(incoming.id);
      const list = readStoredShopAds();
      const existing = list.find((a) => a.id === safeId);

      const safeImageUrl = persistBase64ThumbnailIfNeeded(
        safeId,
        String(incoming.imageUrl || existing?.imageUrl || '')
      );

      const record: StoredShopAdRecord = {
        id: safeId,
        uniqueShopId: String(incoming.uniqueShopId || existing?.uniqueShopId || `JH-SHOP-${Date.now().toString().slice(-4)}`).trim().slice(0, 32),
        shopName: String(incoming.shopName).trim().slice(0, 100),
        ownerName: String(incoming.ownerName || 'Shop Owner').trim().slice(0, 80),
        ownerEmail: String(incoming.ownerEmail || '').trim().slice(0, 120),
        ownerUid: String(incoming.ownerUid || existing?.ownerUid || '').trim().slice(0, 128),
        ownerUniqueId: String(incoming.ownerUniqueId || existing?.ownerUniqueId || '').trim().slice(0, 32),
        category: String(incoming.category || 'Other Local Shop').trim().slice(0, 60),
        state: 'Jharkhand',
        district: String(incoming.district || 'Ranchi').trim().slice(0, 60),
        address: String(incoming.address || '').trim().slice(0, 220),
        offerTitle: String(incoming.offerTitle || '').trim().slice(0, 140),
        offerDetails: String(incoming.offerDetails || '').trim().slice(0, 500),
        priceText: String(incoming.priceText || 'Best Local Price').trim().slice(0, 60),
        shopPhone: String(incoming.shopPhone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 20),
        imageUrl: safeImageUrl,
        monthlyFeeInr: 300,
        planStatus: incoming.planStatus === 'active' ? 'active' : 'pending_payment',
        createdAt: existing?.createdAt || String(incoming.createdAt || 'Today').slice(0, 40),
        updatedAt: String(incoming.updatedAt || 'Just now').slice(0, 40),
        updatedAtMs: Date.now(),
      };

      const nextList = [record, ...list.filter((a) => a.id !== safeId)].slice(0, 150);
      writeStoredShopAds(nextList);
      try {
        const act = recordTelemetryActivity({
          app: 'darshandhana',
          uid: record.ownerUid || record.ownerUniqueId || 'shop-owner',
          userName: record.ownerName || record.shopName,
          userEmail: record.ownerEmail || 'shop@darshandhana.app',
          actionType: 'shop_ad',
          summary: `${existing ? 'Updated' : 'Listed'} Shop Ad: "${record.shopName}" (${record.district})`,
          channelId: record.uniqueShopId,
          channelName: record.shopName,
          mediaUrl: record.imageUrl,
          mediaType: 'photo',
        });
        broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      } catch {
        // non-blocking
      }
      res.json({ ok: true, ad: record });
    } catch (err) {
      console.error('Save shop ad failed:', err);
      res.status(500).json({ error: 'Failed to save shop ad' });
    }
  });

  // ============================================================================
  // CHANNEL UPDATES — AUTO COPYRIGHT PROTECTION + ADMIN APPROVE/REJECT QUEUE
  // ============================================================================
  app.get('/api/channel-updates', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const channelHandle = String(req.query.channelHandle || '').trim();
    const all = readStoredChannelUpdates().sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
    const updates = channelHandle
      ? all.filter((u) => u.channelHandle.toLowerCase() === channelHandle.toLowerCase())
      : all;
    res.json({ updates });
  });

  app.post('/api/channel-updates', (req: Request, res: Response) => {
    try {
      const incoming = req.body as Partial<StoredChannelUpdateRecord> | null;
      if (!incoming || typeof incoming !== 'object') {
        res.status(400).json({ error: 'Invalid channel update payload' });
        return;
      }

      const message = String(incoming.message || '').trim().slice(0, 1200);
      const originalFileName = String(incoming.originalFileName || '').trim().slice(0, 160);
      const rawMediaUrl = String(incoming.mediaUrl || '').trim();
      const mediaType: 'text' | 'photo' | 'video' =
        incoming.mediaType === 'photo' || incoming.mediaType === 'video' ? incoming.mediaType : 'text';

      if (!message && !rawMediaUrl) {
        res.status(400).json({ error: 'Message ya Original Photo/Video daalein.' });
        return;
      }

      // Server-side Auto Copyright Rejection!
      const hit = checkServerCopyright([
        message,
        originalFileName,
        rawMediaUrl.startsWith('data:') ? '' : rawMediaUrl,
      ]);
      if (hit) {
        res.status(400).json({
          error: 'Copyright Content - Upload Not Allowed',
          reason: `Copied/Copyrighted source ("${hit}") detect hua. Sirf apna Original content upload kare, copy kiya to Reject ho jayega.`,
        });
        return;
      }

      const safeId = sanitizeId(incoming.id || `upd-${Date.now()}`);
      const safeMediaUrl =
        mediaType === 'photo'
          ? persistBase64ThumbnailIfNeeded(safeId, rawMediaUrl)
          : rawMediaUrl.startsWith('/uploads/') || rawMediaUrl.startsWith('blob:')
            ? rawMediaUrl
            : '';

      const record: StoredChannelUpdateRecord = {
        id: safeId,
        channelHandle: String(incoming.channelHandle || '@darshandhana').trim().slice(0, 48),
        channelName: String(incoming.channelName || 'DarshanDhana Channel').trim().slice(0, 80),
        authorName: String(incoming.authorName || 'Creator').trim().slice(0, 80),
        authorUid: String(incoming.authorUid || '').trim().slice(0, 128),
        authorEmail: String(incoming.authorEmail || '').trim().slice(0, 120),
        message,
        mediaType,
        mediaUrl: safeMediaUrl,
        originalFileName,
        // ALWAYS pending first so Admin approves before public sees it!
        status: 'pending',
        reactions: { heart: 0, like: 0, fire: 0, namaste: 0 },
        createdAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: Date.now(),
      };

      const nextList = [record, ...readStoredChannelUpdates().filter((u) => u.id !== safeId)].slice(0, 200);
      writeStoredChannelUpdates(nextList);
      res.json({ ok: true, update: record });
    } catch (err) {
      console.error('Save channel update failed:', err);
      res.status(500).json({ error: 'Failed to submit channel update' });
    }
  });

  app.patch('/api/channel-updates/:id/moderate', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const status = req.body?.status === 'approved' ? 'approved' : req.body?.status === 'rejected' ? 'rejected' : null;
      const rejectionReason = String(req.body?.rejectionReason || '').trim().slice(0, 200);
      if (!status) {
        res.status(400).json({ error: 'Invalid moderation status' });
        return;
      }

      const list = readStoredChannelUpdates();
      const idx = list.findIndex((u) => u.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Channel update not found' });
        return;
      }

      const updated: StoredChannelUpdateRecord = {
        ...list[idx],
        status,
        rejectionReason: status === 'rejected' ? rejectionReason || 'Rejected by Admin' : undefined,
        moderatedAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      list[idx] = updated;
      writeStoredChannelUpdates(list);
      res.json({ ok: true, update: updated });
    } catch (err) {
      console.error('Moderate channel update failed:', err);
      res.status(500).json({ error: 'Failed to update moderation status' });
    }
  });

  app.post('/api/channel-updates/:id/react', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const key = String(req.body?.reaction || '');
      if (!['heart', 'like', 'fire', 'namaste'].includes(key)) {
        res.status(400).json({ error: 'Invalid reaction' });
        return;
      }
      const list = readStoredChannelUpdates();
      const idx = list.findIndex((u) => u.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Channel update not found' });
        return;
      }
      const rKey = key as keyof StoredChannelUpdateRecord['reactions'];
      list[idx] = {
        ...list[idx],
        reactions: {
          ...list[idx].reactions,
          [rKey]: (list[idx].reactions?.[rKey] ?? 0) + 1,
        },
      };
      writeStoredChannelUpdates(list);
      res.json({ ok: true, update: list[idx] });
    } catch (err) {
      console.error('React channel update failed:', err);
      res.status(500).json({ error: 'Failed to react' });
    }
  });

  app.delete('/api/channel-updates/:id', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const list = readStoredChannelUpdates();
      const next = list.filter((u) => u.id !== safeId);
      writeStoredChannelUpdates(next);
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete channel update failed:', err);
      res.status(500).json({ error: 'Failed to delete channel update' });
    }
  });

  // ============================================================================
  // DARSHANSAMVAD — SAFETY-FIRST MESSAGING, CONTACTS, VIDEO, POLLS & REALTIME
  // ============================================================================
  app.get('/api/samvad/state', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const state = readSamvadState();
    const viewer = await verifySamvadRequestUser(req);
    const rawCodes = String(req.headers['x-samvad-codes'] || '');
    const allowedCodes = new Set(
      rawCodes
        .split(',')
        .map((c) => c.trim())
        .filter((c) => /^\d{6}$/.test(c))
    );

    const visibleCircles = state.circles
      .map((c) => sanitizeCircleForPublic(c, viewer, allowedCodes))
      .filter((c): c is StoredSamvadCircle => Boolean(c));
    const visibleCircleIds = new Set(visibleCircles.map((c) => c.id));

    const visibleMessages = state.messages
      .filter((m) => {
        if (!visibleCircleIds.has(m.circleId)) return false;
        if (m.status === 'approved') return true;
        if (viewer?.isAdmin) return true;
        return Boolean(viewer && m.authorUid === viewer.uid);
      })
      .map(sanitizeMessageForPublic);

    const visibleMoments = state.moments
      .filter((m) => {
        if (m.status === 'approved') return true;
        if (viewer?.isAdmin) return true;
        return Boolean(viewer && m.authorUid === viewer.uid);
      })
      .map(sanitizeMomentForPublic);

    const banRecord = viewer ? findBanRecord(state, viewer) : undefined;

    res.json({
      circles: visibleCircles,
      messages: visibleMessages,
      moments: visibleMoments,
      currentUserBan: banRecord
        ? { reason: banRecord.reason, bannedAt: banRecord.bannedAt }
        : null,
    });
  });

  // Saved Normal Contacts CRUD (with registered app user matching for instant 1-on-1 chat)
  app.get('/api/samvad/contacts', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const viewer = await verifySamvadRequestUser(req);
    if (!viewer) {
      res.json({ contacts: [] });
      return;
    }
    const accounts = readStoredAppAccounts();
    const all = readStoredSamvadContacts().filter((c) => c.ownerUid === viewer.uid);
    const enriched = all.map((c) => {
      const matched = accounts.find(
        (a) => a.phone && normalizePhoneDigits(a.phone) === c.phoneDigits
      );
      return {
        ...c,
        linkedUid: matched?.uid || c.linkedUid,
      };
    });
    res.json({ contacts: enriched.sort((a, b) => b.updatedAtMs - a.updatedAtMs) });
  });

  app.post('/api/samvad/contacts', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({ error: 'Contact save karne ke liye pehle Login / Sign Up karein.' });
        return;
      }
      const name = String(req.body?.name || '').trim().slice(0, 60);
      const phone = String(req.body?.phone || '').trim().slice(0, 24);
      const about = String(req.body?.about || '').trim().slice(0, 120);
      const phoneDigits = normalizePhoneDigits(phone);

      if (name.length < 1) {
        res.status(400).json({ error: 'Contact ka naam daalein.' });
        return;
      }
      if (phoneDigits.length < 6) {
        res.status(400).json({ error: 'Sahi mobile number daalein (kam se kam 6–10 digits).' });
        return;
      }

      const illegalHit = checkServerIllegalContent([name, about]);
      if (illegalHit) {
        res.status(400).json({ error: illegalHit.message });
        return;
      }
      const copyrightHit = checkServerCopyright([name, about]);
      if (copyrightHit) {
        res.status(400).json({ error: `Copyrighted term ("${copyrightHit}") allowed nahi hai.` });
        return;
      }

      const accounts = readStoredAppAccounts();
      const matchedAcc = accounts.find(
        (a) => a.phone && normalizePhoneDigits(a.phone) === phoneDigits
      );

      const palette = ['#059669', '#0F766E', '#BE123C', '#2563EB', '#7C3AED', '#D97706'];
      const contacts = readStoredSamvadContacts();
      const existingIdx = contacts.findIndex(
        (c) => c.ownerUid === verified.uid && c.phoneDigits === phoneDigits
      );
      const now = Date.now();
      let saved: StoredSamvadContact;
      if (existingIdx >= 0) {
        saved = {
          ...contacts[existingIdx],
          name,
          phone,
          about: about || contacts[existingIdx].about,
          linkedUid: matchedAcc?.uid || contacts[existingIdx].linkedUid,
          updatedAtMs: now,
        };
        contacts[existingIdx] = saved;
      } else {
        saved = {
          id: `ct-${now}-${Math.random().toString(36).slice(2, 6)}`,
          ownerUid: verified.uid,
          name,
          phone,
          phoneDigits,
          about: about || undefined,
          avatarColor: palette[contacts.length % palette.length],
          linkedUid: matchedAcc?.uid,
          createdAtMs: now,
          updatedAtMs: now,
        };
        contacts.unshift(saved);
      }
      writeStoredSamvadContacts(contacts);
      res.json({ ok: true, contact: saved });
    } catch (err) {
      console.error('Save contact failed:', err);
      res.status(500).json({ error: 'Contact save nahi ho paya.' });
    }
  });

  app.delete('/api/samvad/contacts/:id', async (req: Request, res: Response) => {
    const verified = await verifySamvadRequestUser(req);
    if (!verified) {
      res.status(401).json({ error: 'Login required' });
      return;
    }
    const safeId = sanitizeId(String(req.params.id || ''));
    const contacts = readStoredSamvadContacts();
    const next = contacts.filter((c) => !(c.id === safeId && c.ownerUid === verified.uid));
    writeStoredSamvadContacts(next);
    res.json({ ok: true });
  });

  // Open or create a 1-on-1 Direct Contact Chat thread
  app.post('/api/samvad/direct-chats/open', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({ error: 'Chat kholne ke liye pehle Login karein.' });
        return;
      }
      const contactName = String(req.body?.contactName || '').trim().slice(0, 60);
      const contactPhone = String(req.body?.contactPhone || '').trim().slice(0, 24);
      const phoneDigits = normalizePhoneDigits(contactPhone);
      if (!contactName || phoneDigits.length < 6) {
        res.status(400).json({ error: 'Valid contact name and phone number required.' });
        return;
      }

      const accounts = readStoredAppAccounts();
      const targetAcc = accounts.find(
        (a) => a.phone && normalizePhoneDigits(a.phone) === phoneDigits
      );

      const state = readSamvadState();
      const existing = state.circles.find((c) => {
        if (!c.isDirect) return false;
        const hasViewer =
          c.hostUid === verified.uid ||
          Boolean(c.participantUids?.includes(verified.uid)) ||
          Boolean(verified.phoneDigits && c.participantPhones?.includes(verified.phoneDigits));
        const hasTarget =
          Boolean(c.participantPhones?.includes(phoneDigits)) ||
          Boolean(targetAcc && c.participantUids?.includes(targetAcc.uid));
        return hasViewer && hasTarget;
      });

      if (existing) {
        const safe = sanitizeCircleForPublic(existing, verified, new Set());
        res.json({ ok: true, circle: safe });
        return;
      }

      const participantUids = Array.from(
        new Set([verified.uid, ...(targetAcc ? [targetAcc.uid] : [])])
      );
      const participantPhones = Array.from(
        new Set([phoneDigits, ...(verified.phoneDigits ? [verified.phoneDigits] : [])])
      );
      const participantNames: Record<string, string> = {
        [verified.uid]: verified.name,
        ...(verified.phoneDigits ? { [verified.phoneDigits]: verified.name } : {}),
        [phoneDigits]: contactName,
        ...(targetAcc ? { [targetAcc.uid]: contactName } : {}),
      };

      const dmCircle: StoredSamvadCircle = {
        id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: contactName,
        topic: contactPhone,
        description: `Direct Chat · ${contactPhone}`,
        hostName: verified.name,
        hostHandle: `@${verified.email.split('@')[0]}`,
        hostUid: verified.uid,
        hostEmail: verified.email,
        isPrivate: true,
        isDirect: true,
        participantUids,
        participantPhones,
        participantNames,
        memberCount: participantUids.length,
        accentColor: '#059669',
        createdAtMs: Date.now(),
      };

      state.circles = [dmCircle, ...state.circles].slice(0, 200);
      writeSamvadState(state);
      broadcastSamvadEvent({ type: 'sync', circleId: dmCircle.id });
      const safe = sanitizeCircleForPublic(dmCircle, verified, new Set());
      res.json({ ok: true, circle: safe });
    } catch (err) {
      console.error('Open direct chat failed:', err);
      res.status(500).json({ error: 'Direct chat open nahi ho paya.' });
    }
  });

  // Upload Video or Voice Note binary for Samvad Chat Messages (with server copyright filename guard)
  app.post(
    '/api/samvad/media/:id',
    express.raw({ type: '*/*', limit: '100mb' }),
    async (req: Request, res: Response) => {
      try {
        const verified = await verifySamvadRequestUser(req);
        if (!verified) {
          res.status(401).json({ error: 'Media bhejne ke liye pehle Login karein.' });
          return;
        }
        const safeId = sanitizeId(String(req.params.id || ''));
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Empty media file' });
          return;
        }
        const contentType = String(req.headers['content-type'] || 'video/mp4');
        const rawFileName = decodeURIComponent(String(req.headers['x-file-name'] || ''));
        const copyrightHit = checkServerCopyright([rawFileName]);
        if (copyrightHit) {
          res.status(400).json({
            error: 'Copyright Content - Upload Not Allowed',
            reason: `Blocked file source ("${copyrightHit}"). Sirf apna Original video/audio bhejein.`,
          });
          return;
        }
        const ext = guessExtension(contentType, rawFileName);
        const fileName = `samvad-${safeId}${ext}`;
        const filePath = path.resolve(UPLOADS_DIR, fileName);
        if (!filePath.startsWith(UPLOADS_DIR)) {
          res.status(400).json({ error: 'Invalid upload path' });
          return;
        }
        fs.writeFileSync(filePath, body);
        res.json({ ok: true, mediaUrl: `/uploads/${fileName}` });
      } catch (err) {
        console.error('Samvad media upload failed:', err);
        res.status(500).json({ error: 'Video/Audio upload fail ho gaya.' });
      }
    }
  );

  app.post('/api/samvad/circles/join', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({
          error: 'Login zaroori hai: Secret Room join karne ke liye Login karein.',
        });
        return;
      }
      const state = readSamvadState();
      const ban = findBanRecord(state, verified);
      if (ban) {
        res.status(403).json({
          error: `Account permanently banned (${ban.reason}).`,
        });
        return;
      }
      const code = String(req.body?.joinCode || '').trim();
      if (!/^\d{6}$/.test(code)) {
        res.status(400).json({ error: 'Sahi 6-digit Secret Room code dalein.' });
        return;
      }
      const found = state.circles.find((c) => c.isPrivate && !c.isDirect && c.joinCode === code);
      if (!found) {
        res.status(404).json({ error: 'Is 6-digit code ka koi Secret Room nahi mila.' });
        return;
      }
      const { hostEmail: _omit, ...safeCircle } = found;
      res.json({ ok: true, circle: safeCircle });
    } catch {
      res.status(500).json({ error: 'Secret Room join nahi ho paya.' });
    }
  });

  app.post('/api/samvad/circles', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({
          error: 'Login zaroori hai: Naya Circle ya Secret Room banane ke liye Login karein.',
        });
        return;
      }
      const state = readSamvadState();
      const ban = findBanRecord(state, verified);
      if (ban) {
        res.status(403).json({
          error: `Aapka account safety rules violation ke karan permanently ban hai (${ban.reason}).`,
        });
        return;
      }
      if (!verified.isAdmin && !req.body?.acceptedTerms) {
        res.status(400).json({
          error: 'Pehle Samvad Safety & Legal Responsibility Rules accept karein.',
        });
        return;
      }
      if (!verified.isAdmin && !checkSamvadRateLimit(verified.uid, 8)) {
        res.status(429).json({ error: 'Bahut tezi se post ho raha hai — 1 minute ruk kar try karein.' });
        return;
      }

      const body = req.body as Partial<StoredSamvadCircle> | null;
      const name = String(body?.name || '').trim().slice(0, 80);
      const topic = String(body?.topic || 'Community').trim().slice(0, 40);
      const description = String(body?.description || '').trim().slice(0, 260);
      const hostHandle = String(body?.hostHandle || `@${verified.email.split('@')[0]}`).trim().slice(0, 48);

      if (name.length < 3) {
        res.status(400).json({ error: 'Circle ka naam kam se kam 3 akshar ka rakhein.' });
        return;
      }

      const illegalHit = checkServerIllegalContent([name, topic, description]);
      if (illegalHit) {
        appendSamvadAudit(state, {
          action: 'blocked_illegal',
          actorUid: verified.uid,
          actorEmail: verified.email,
          actorHandle: hostHandle,
          reason: `${illegalHit.category}: ${illegalHit.match}`,
          snippet: `${name} — ${description}`.slice(0, 140),
        });
        writeSamvadState(state);
        res.status(400).json({
          error: 'Illegal / Unsafe Content Blocked',
          reason: illegalHit.message,
        });
        return;
      }

      const hit = checkServerCopyright([name, topic, description]);
      if (hit) {
        appendSamvadAudit(state, {
          action: 'blocked_copyright',
          actorUid: verified.uid,
          actorEmail: verified.email,
          actorHandle: hostHandle,
          reason: `copyright: ${hit}`,
          snippet: `${name} — ${description}`.slice(0, 140),
        });
        writeSamvadState(state);
        res.status(400).json({
          error: 'Copyright Content - Upload Not Allowed',
          reason: `Blocked term ("${hit}"). Sirf apna Original content upload kare, copy kiya to Reject ho jayega.`,
        });
        return;
      }

      const isPrivate = Boolean(body?.isPrivate);
      const joinCode = isPrivate
        ? String(crypto.randomInt(100000, 999999))
        : undefined;
      const circle: StoredSamvadCircle = {
        id: `circle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        topic,
        description:
          description ||
          (isPrivate
            ? 'Private Secret Room — Sirf 6-digit invite code wale members ke liye.'
            : `${name} — DarshanSamvad Original Community Circle.`),
        hostName: verified.name,
        hostHandle,
        hostUid: verified.uid,
        hostEmail: verified.email,
        isPrivate,
        joinCode,
        memberCount: 1,
        accentColor: String(body?.accentColor || '#E11D48').slice(0, 20),
        createdAtMs: Date.now(),
      };
      state.circles = [circle, ...state.circles].slice(0, 200);
      writeSamvadState(state);
      broadcastSamvadEvent({ type: 'sync', circleId: circle.id });
      const act = recordTelemetryActivity({
        app: 'samvad',
        uid: verified.uid,
        userName: verified.name,
        userEmail: verified.email,
        actionType: 'created_circle',
        summary: `Created ${circle.isPrivate ? 'Secret Room' : 'Group'}: "${circle.name}"`,
        channelId: circle.id,
        channelName: circle.name,
        channelHandle: circle.hostHandle,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      const { hostEmail: _omit, ...safeCircle } = circle;
      res.json({ ok: true, circle: safeCircle });
    } catch (err) {
      console.error('Create samvad circle failed:', err);
      res.status(500).json({ error: 'Circle create nahi ho paya.' });
    }
  });

  app.post('/api/samvad/messages', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({
          error: 'Login zaroori hai: Message ya Video bhejne ke liye pehle Login karein.',
        });
        return;
      }
      const state = readSamvadState();
      const ban = findBanRecord(state, verified);
      if (ban) {
        res.status(403).json({
          error: `Aapka account safety rule violation ke karan permanently ban hai (${ban.reason}).`,
        });
        return;
      }
      if (!verified.isAdmin && !req.body?.acceptedTerms) {
        res.status(400).json({
          error: 'Pehle Samvad Safety & Legal Responsibility Rules accept karein.',
        });
        return;
      }
      if (!verified.isAdmin && !checkSamvadRateLimit(verified.uid, 20)) {
        res.status(429).json({ error: 'Bahut zyada messages ek saath bheje gaye — 1 minute baad try karein.' });
        return;
      }

      const body = req.body as Partial<StoredSamvadMessage> | null;
      if (!body || !body.circleId) {
        res.status(400).json({ error: 'Missing circleId' });
        return;
      }
      const targetCircle = state.circles.find((c) => c.id === body.circleId);
      if (!targetCircle) {
        res.status(404).json({ error: 'Circle not found' });
        return;
      }

      if (targetCircle.isDirect) {
        const isParticipant =
          targetCircle.hostUid === verified.uid ||
          Boolean(targetCircle.participantUids?.includes(verified.uid)) ||
          Boolean(
            verified.phoneDigits &&
              targetCircle.participantPhones?.includes(verified.phoneDigits)
          );
        if (!isParticipant) {
          res.status(403).json({ error: 'Private chat access denied.' });
          return;
        }
      }

      const text = String(body.text || '').trim().slice(0, 1200);
      const originalFileName = String(body.originalFileName || '').trim().slice(0, 160);
      const rawMediaUrl = String(body.mediaUrl || '').trim();
      const authorHandle = String(body.authorHandle || `@${verified.email.split('@')[0]}`).trim().slice(0, 48);
      const pollQuestion = String(body.pollQuestion || '').trim().slice(0, 200);
      const pollOptionsRaw = Array.isArray(body.pollOptions) ? body.pollOptions : [];
      const pollOptions: StoredSamvadPollOption[] = pollOptionsRaw
        .map((o, idx) => ({
          id: `opt-${idx + 1}`,
          label: String(o?.label || '').trim().slice(0, 80),
          votes: 0,
        }))
        .filter((o) => o.label.length > 0)
        .slice(0, 4);

      const mediaType: StoredSamvadMessage['mediaType'] =
        body.mediaType === 'photo' ||
        body.mediaType === 'audio' ||
        body.mediaType === 'video' ||
        body.mediaType === 'poll'
          ? body.mediaType
          : 'text';

      if (!text && !rawMediaUrl && !(mediaType === 'poll' && pollQuestion && pollOptions.length >= 2)) {
        res.status(400).json({ error: 'Original message, video, voice note, photo ya poll daalein.' });
        return;
      }

      // STRICT ILLEGAL / SCAM / ABUSE FILTER — runs on Public Circles, Direct Chats & Secret Rooms!
      const illegalHit = checkServerIllegalContent([
        text,
        pollQuestion,
        pollOptions.map((o) => o.label).join(' '),
        originalFileName,
      ]);
      if (illegalHit) {
        appendSamvadAudit(state, {
          action: 'blocked_illegal',
          actorUid: verified.uid,
          actorEmail: verified.email,
          actorHandle: authorHandle,
          reason: `${illegalHit.category}: ${illegalHit.match}`,
          snippet: (pollQuestion || text || originalFileName).slice(0, 140),
        });
        writeSamvadState(state);
        res.status(400).json({
          error: 'Illegal / Unsafe Content Blocked',
          reason: illegalHit.message,
        });
        return;
      }

      const hit = checkServerCopyright([
        text,
        pollQuestion,
        pollOptions.map((o) => o.label).join(' '),
        originalFileName,
        rawMediaUrl.startsWith('data:') ? '' : rawMediaUrl,
      ]);
      if (hit) {
        appendSamvadAudit(state, {
          action: 'blocked_copyright',
          actorUid: verified.uid,
          actorEmail: verified.email,
          actorHandle: authorHandle,
          reason: `copyright: ${hit}`,
          snippet: (pollQuestion || text || originalFileName).slice(0, 140),
        });
        writeSamvadState(state);
        res.status(400).json({
          error: 'Copyright Content - Upload Not Allowed',
          reason: `Copied/Copyrighted source ("${hit}") detect hua. Sirf apna Original content upload kare, copy kiya to Reject ho jayega.`,
        });
        return;
      }

      const safeId = sanitizeId(body.id || `sm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
      const safeMediaUrl =
        mediaType === 'photo'
          ? persistBase64ThumbnailIfNeeded(safeId, rawMediaUrl)
          : (mediaType === 'audio' || mediaType === 'video') &&
              (rawMediaUrl.startsWith('/uploads/') || rawMediaUrl.startsWith(`data:${mediaType}/`))
            ? rawMediaUrl
            : '';

      const expiresInHours: 0 | 1 | 24 =
        body.expiresInHours === 1 ? 1 : body.expiresInHours === 24 ? 24 : 0;
      const now = Date.now();
      const expiresAtMs = expiresInHours > 0 ? now + expiresInHours * 3600000 : undefined;

      // Direct Contact Chats, Private Secret Rooms, and verified Admin posts go live directly;
      // Public community circle posts require Admin approval.
      const status: StoredSamvadMessage['status'] =
        targetCircle.isDirect || targetCircle.isPrivate || verified.isAdmin ? 'approved' : 'pending';

      const msg: StoredSamvadMessage = {
        id: safeId,
        circleId: targetCircle.id,
        authorName: verified.name,
        authorHandle,
        authorUid: verified.uid,
        authorEmail: verified.email,
        text: mediaType === 'poll' ? pollQuestion : text,
        mediaType,
        mediaUrl: safeMediaUrl || undefined,
        originalFileName: originalFileName || undefined,
        fileSizeBytes: typeof body.fileSizeBytes === 'number' ? body.fileSizeBytes : undefined,
        pollQuestion: mediaType === 'poll' ? pollQuestion : undefined,
        pollOptions: mediaType === 'poll' ? pollOptions : undefined,
        replyToId: body.replyToId ? String(body.replyToId).slice(0, 80) : undefined,
        replyToPreview: body.replyToPreview ? String(body.replyToPreview).slice(0, 140) : undefined,
        forwardedFrom: body.forwardedFrom ? String(body.forwardedFrom).trim().slice(0, 80) : undefined,
        expiresInHours,
        expiresAtMs,
        pinned: false,
        shagunCoins: 0,
        reactions: { heart: 0, like: 0, fire: 0, namaste: 0 },
        reportCount: 0,
        status,
        createdAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: now,
      };

      state.messages = [...state.messages, msg].slice(-800);
      writeSamvadState(state);
      const safeMessage = sanitizeMessageForPublic(msg);
      broadcastSamvadEvent({ type: 'message', circleId: targetCircle.id, message: safeMessage });
      const act = recordTelemetryActivity({
        app: 'samvad',
        uid: verified.uid,
        userName: verified.name,
        userEmail: verified.email,
        actionType: 'sent_message',
        summary: `Sent ${msg.mediaType} in "${targetCircle.name}": "${(msg.text || msg.originalFileName || msg.mediaType).slice(0, 80)}"`,
        channelId: targetCircle.id,
        channelName: targetCircle.name,
        channelHandle: msg.authorHandle,
        mediaUrl: msg.mediaUrl,
        mediaType: msg.mediaType,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      void sendUnifiedBvmFantasyPush({
        channelId: targetCircle.id,
        channelHandle: msg.authorHandle,
        postId: msg.id,
        firstLine: extractFirstLineForNotification(
          msg.text || msg.originalFileName || `Shared ${msg.mediaType} in ${targetCircle.name}`,
          `New message in ${targetCircle.name}`
        ),
        mediaType: msg.mediaType === 'photo' || msg.mediaType === 'video' ? msg.mediaType : 'text',
        mediaUrl: msg.mediaUrl,
        customTitle: `2 · DarshanSamvad · ${targetCircle.name}`,
        customUrl: '/?tab=samvad',
        skipWsRelay: true,
      });
      res.json({ ok: true, message: safeMessage });
    } catch (err) {
      console.error('Post samvad message failed:', err);
      res.status(500).json({ error: 'Message bhejne me dikkat aayi.' });
    }
  });

  app.patch('/api/samvad/messages/:id/moderate', async (req: Request, res: Response) => {
    try {
      const ownerAccess = await verifyOwnerAccess(req);
      if (!ownerAccess) {
        res.status(403).json({ error: 'Owner authentication required.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const status =
        req.body?.status === 'approved'
          ? 'approved'
          : req.body?.status === 'rejected'
            ? 'rejected'
            : null;
      const rejectionReason = String(req.body?.rejectionReason || '').trim().slice(0, 200);
      if (!status) {
        res.status(400).json({ error: 'Invalid status' });
        return;
      }
      const state = readSamvadState();
      const idx = state.messages.findIndex((m) => m.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      const targetMsg = state.messages[idx];
      state.messages[idx] = {
        ...targetMsg,
        status,
        rejectionReason: status === 'rejected' ? rejectionReason || 'Rejected by Owner' : undefined,
      };
      writeSamvadState(state);
      broadcastSamvadEvent({ type: 'sync', circleId: targetMsg.circleId });
      const act = recordTelemetryActivity({
        app: 'samvad',
        uid: 'owner',
        userName: 'App Owner',
        userEmail: ownerAccess.email,
        actionType: `moderated_samvad_${status}`,
        summary: `Owner ${status} message by ${targetMsg.authorName}: "${targetMsg.text.slice(0, 70)}"`,
        channelId: targetMsg.circleId,
        channelHandle: targetMsg.authorHandle,
        mediaUrl: targetMsg.mediaUrl,
        mediaType: targetMsg.mediaType,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true, message: sanitizeMessageForPublic(state.messages[idx]) });
    } catch {
      res.status(500).json({ error: 'Moderation failed' });
    }
  });

  app.post('/api/samvad/messages/:id/vote', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const optionId = String(req.body?.optionId || '');
      const state = readSamvadState();
      const idx = state.messages.findIndex((m) => m.id === safeId);
      if (idx === -1 || !state.messages[idx].pollOptions) {
        res.status(404).json({ error: 'Poll not found' });
        return;
      }
      state.messages[idx] = {
        ...state.messages[idx],
        pollOptions: state.messages[idx].pollOptions!.map((o) =>
          o.id === optionId ? { ...o, votes: o.votes + 1 } : o
        ),
      };
      writeSamvadState(state);
      broadcastSamvadEvent({ type: 'sync', circleId: state.messages[idx].circleId });
      res.json({ ok: true, message: sanitizeMessageForPublic(state.messages[idx]) });
    } catch {
      res.status(500).json({ error: 'Vote failed' });
    }
  });

  app.post('/api/samvad/messages/:id/react', async (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const key = String(req.body?.reaction || '');
      if (!['heart', 'like', 'fire', 'namaste'].includes(key)) {
        res.status(400).json({ error: 'Invalid reaction' });
        return;
      }
      const viewer = await verifySamvadRequestUser(req);
      const state = readSamvadState();
      const idx = state.messages.findIndex((m) => m.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      const rKey = key as keyof StoredSamvadMessage['reactions'];
      const targetMsg = state.messages[idx];
      state.messages[idx] = {
        ...targetMsg,
        reactions: {
          ...targetMsg.reactions,
          [rKey]: (targetMsg.reactions?.[rKey] ?? 0) + 1,
        },
      };
      writeSamvadState(state);
      broadcastSamvadEvent({ type: 'sync', circleId: targetMsg.circleId });
      const act = recordTelemetryActivity({
        app: 'samvad',
        uid: viewer?.uid || 'member',
        userName: viewer?.name || 'Member',
        userEmail: viewer?.email || 'member@darshandhana.app',
        actionType: 'liked_samvad_message',
        summary: `Reacted (${key}) on Samvad message by ${targetMsg.authorName}`,
        channelId: targetMsg.circleId,
        channelHandle: targetMsg.authorHandle,
        mediaUrl: targetMsg.mediaUrl,
        mediaType: targetMsg.mediaType,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true, message: sanitizeMessageForPublic(state.messages[idx]) });
    } catch {
      res.status(500).json({ error: 'Reaction failed' });
    }
  });

  app.patch('/api/samvad/messages/:id/pin', async (req: Request, res: Response) => {
    try {
      const ownerAccess = await verifyOwnerAccess(req);
      if (!ownerAccess) {
        res.status(403).json({ error: 'Owner authentication required.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const state = readSamvadState();
      const idx = state.messages.findIndex((m) => m.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      state.messages[idx] = { ...state.messages[idx], pinned: !state.messages[idx].pinned };
      writeSamvadState(state);
      broadcastSamvadEvent({ type: 'sync', circleId: state.messages[idx].circleId });
      res.json({ ok: true, message: sanitizeMessageForPublic(state.messages[idx]) });
    } catch {
      res.status(500).json({ error: 'Pin toggle failed' });
    }
  });

  app.delete('/api/samvad/messages/:id', async (req: Request, res: Response) => {
    try {
      const ownerAccess = await verifyOwnerAccess(req);
      const verified = await verifySamvadRequestUser(req);
      if (!verified && !ownerAccess) {
        res.status(401).json({ error: 'Delete karne ke liye Login zaroori hai.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const state = readSamvadState();
      const target = state.messages.find((m) => m.id === safeId);
      if (!target) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      const isOwner = Boolean(ownerAccess || verified?.isAdmin);
      const isOriginalAuthor = Boolean(verified && target.authorUid && target.authorUid === verified.uid);
      if (!isOwner && !isOriginalAuthor) {
        res.status(403).json({
          error: 'Sirf App Owner ya jisne message post kiya hai wahi delete kar sakta hai. 3rd person allowed nahi.',
        });
        return;
      }
      state.messages = state.messages.filter((m) => m.id !== safeId);
      appendSamvadAudit(state, {
        action: 'admin_deleted',
        actorUid: verified?.uid || 'owner',
        actorEmail: ownerAccess?.email || verified?.email || OWNER_ADMIN_EMAIL,
        actorHandle: isOwner ? '@admin' : target.authorHandle,
        targetId: safeId,
        reason: isOwner
          ? `Owner deleted message by ${target.authorEmail || target.authorHandle}`
          : `Author deleted own message (${target.authorHandle})`,
        snippet: target.text.slice(0, 120),
      });
      writeSamvadState(state);
      broadcastSamvadEvent({ type: 'sync', circleId: target.circleId });
      const act = recordTelemetryActivity({
        app: 'samvad',
        uid: verified?.uid || 'owner',
        userName: isOwner ? 'App Owner' : verified?.name || 'Member',
        userEmail: ownerAccess?.email || verified?.email || OWNER_ADMIN_EMAIL,
        actionType: 'deleted_samvad_message',
        summary: `${isOwner ? 'Owner' : 'Author'} deleted Samvad message "${target.text.slice(0, 60)}"`,
        channelId: target.circleId,
        channelHandle: target.authorHandle,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Delete failed' });
    }
  });

  // ============================================================================
  // VAJRASETU BROADCAST CHANNELS — CREATE, SUBSCRIBE, VIDEO/POLL POSTS & VIEWS
  // ============================================================================
  const listChannelsHandler = async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const data = readVajraChannelsState();
    res.json({
      channels: data.channels,
      posts: [...data.posts].sort((a, b) => b.createdAtMs - a.createdAtMs),
    });
  };

  const createChannelHandler = async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({ error: 'Channel banane ke liye pehle Login karein.' });
        return;
      }
      const samvadState = readSamvadState();
      if (findBanRecord(samvadState, verified)) {
        res.status(403).json({ error: 'Banned account cannot create a channel.' });
        return;
      }

      const name = String(req.body?.name || '').trim().slice(0, 60);
      const rawHandle = String(req.body?.handle || name)
        .trim()
        .replace(/^@+/, '')
        .replace(/[^a-zA-Z0-9_]/g, '')
        .slice(0, 28);
      const desc = String(req.body?.description || '').trim().slice(0, 240);
      const category = String(req.body?.category || 'Community').trim().slice(0, 48);
      const accentColor = /^#[0-9A-Fa-f]{6}$/.test(String(req.body?.accentColor || ''))
        ? String(req.body.accentColor)
        : '#9F1239';

      if (name.length < 3 || rawHandle.length < 3) {
        res.status(400).json({ error: 'Kam se kam 3 akshar ka Channel Name aur Handle daalein.' });
        return;
      }

      const illegal = checkServerIllegalContent([name, rawHandle, desc]);
      if (illegal) {
        res.status(400).json({ error: 'Illegal content blocked', reason: illegal.message });
        return;
      }
      const copyHit = checkServerCopyright([name, rawHandle, desc]);
      if (copyHit) {
        res.status(400).json({
          error: 'Copyright Content - Not Allowed',
          reason: `"${copyHit}" detected. Sirf apna original channel name rakhein.`,
        });
        return;
      }

      const data = readVajraChannelsState();
      const handle = `@${rawHandle}`;
      if (data.channels.some((c) => c.handle.toLowerCase() === handle.toLowerCase())) {
        res.status(409).json({ error: `Handle ${handle} pehle se maujood hai. Dusra handle chunein.` });
        return;
      }

      const createdAtMs = Date.now();
      const channel: StoredVajraChannel = {
        id: `ch-${createdAtMs}-${Math.random().toString(36).slice(2, 6)}`,
        handle,
        nameHi: name,
        nameEn: name,
        descHi: desc || 'VajraSetu Broadcast Channel · 100% Original',
        descEn: desc || 'VajraSetu Broadcast Channel · 100% Original',
        category,
        accentColor,
        ownerUid: verified.uid,
        ownerName: verified.name,
        subscriberUids: [verified.uid],
        baseSubscribers: 1,
        verified: verified.isAdmin,
        createdAtMs,
      };
      const welcomePost: StoredVajraChannelPost = {
        id: `vj-welcome-${createdAtMs}-${Math.random().toString(36).slice(2, 6)}`,
        channelId: channel.id,
        authorName: verified.name,
        authorHandle: handle,
        authorUid: verified.uid,
        textHi: `🎉 "${name}" (${handle}) में आपका स्वागत है! कैटेगरी: ${category} · ${channel.descHi}`,
        textEn: `🎉 Welcome to "${name}" (${handle})! Category: ${category} · ${channel.descEn}`,
        mediaType: 'text',
        views: 1,
        reactions: { heart: 1, like: 1, fire: 0, bolt: 0 },
        comments: [],
        status: 'approved',
        pinned: true,
        createdAtLabel: 'Just now · Welcome',
        createdAtMs,
      };
      data.channels = [channel, ...data.channels].slice(0, 300);
      data.posts = [welcomePost, ...data.posts].slice(0, 500);
      writeVajraChannelsState(data);
      try {
        broadcastSamvadEvent({ type: 'sync', circleId: channel.id });
        const act = recordTelemetryActivity({
          app: 'vajrasetu',
          uid: verified.uid,
          userName: verified.name,
          userEmail: verified.email,
          actionType: 'created_channel',
          summary: `Created VajraSetu Channel "${channel.nameEn}" (${channel.handle})`,
          channelId: channel.id,
          channelName: channel.nameEn,
          channelHandle: channel.handle,
        });
        broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
        void sendUnifiedBvmFantasyPush({
          channelId: channel.id,
          channelHandle: channel.handle,
          postId: welcomePost.id,
          firstLine: `New Channel "${channel.nameEn}" (${channel.handle}) launched!`,
          mediaType: 'text',
          customTitle: '3 · VajraSetu · New Channel',
          customUrl: `/?tab=vajrasetu&channelId=${encodeURIComponent(channel.id)}`,
          skipWsRelay: true,
        });
      } catch {
        // non-blocking telemetry/push
      }
      res.status(201).json({ ok: true, channel, welcomePost });
    } catch (err) {
      console.error('Create Vajra channel failed:', err);
      res.status(500).json({ error: 'Channel create nahi ho paya.' });
    }
  };

  app.get('/api/channels', listChannelsHandler);
  app.post('/api/channels', createChannelHandler);
  app.get('/api/samvad/channels', listChannelsHandler);
  app.post('/api/samvad/channels', createChannelHandler);

  app.post('/api/samvad/channels/:id/subscribe', async (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const viewer = await verifySamvadRequestUser(req);
      const subscriberKey = viewer?.uid || sanitizeId(String(req.body?.deviceId || 'guest')) || 'guest';
      const data = readVajraChannelsState();
      const idx = data.channels.findIndex((c) => c.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Channel not found' });
        return;
      }
      const ch = data.channels[idx];
      const list = Array.isArray(ch.subscriberUids) ? ch.subscriberUids : [];
      const exists = list.includes(subscriberKey);
      const nextList = exists ? list.filter((u) => u !== subscriberKey) : [...list, subscriberKey];
      data.channels[idx] = { ...ch, subscriberUids: nextList };
      writeVajraChannelsState(data);
      broadcastSamvadEvent({ type: 'sync', circleId: safeId });
      if (!exists) {
        const act = recordTelemetryActivity({
          app: 'vajrasetu',
          uid: viewer?.uid || subscriberKey,
          userName: viewer?.name || 'Member',
          userEmail: viewer?.email || 'member@darshandhana.app',
          actionType: 'subscribed_channel',
          summary: `Subscribed to VajraSetu Channel "${ch.nameEn}" (${ch.handle})`,
          channelId: ch.id,
          channelName: ch.nameEn,
          channelHandle: ch.handle,
        });
        broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      }
      res.json({ ok: true, channel: data.channels[idx], subscribed: !exists });
    } catch {
      res.status(500).json({ error: 'Subscribe update failed' });
    }
  });

  const publishChannelPostHandler = async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({ error: 'Broadcast post karne ke liye pehle Login karein.' });
        return;
      }
      const samvadState = readSamvadState();
      if (findBanRecord(samvadState, verified)) {
        res.status(403).json({ error: 'Banned account cannot post.' });
        return;
      }

      const safeChannelId = sanitizeId(String(req.params.id || req.body?.channelId || ''));
      const data = readVajraChannelsState();
      let channel = data.channels.find((c) => c.id === safeChannelId);
      const meta = (req.body?.channelMeta || {}) as Partial<StoredVajraChannel>;
      if (!channel && safeChannelId && meta.nameEn) {
        const cleanHandle = String(meta.handle || meta.nameEn)
          .trim()
          .replace(/^@+/, '')
          .replace(/[^a-zA-Z0-9_]/g, '')
          .slice(0, 28);
        if (cleanHandle.length >= 3) {
          channel = {
            id: safeChannelId,
            handle: `@${cleanHandle}`,
            nameHi: String(meta.nameHi || meta.nameEn).trim().slice(0, 60),
            nameEn: String(meta.nameEn).trim().slice(0, 60),
            descHi: String(meta.descHi || 'VajraSetu Broadcast Channel · 100% Original').slice(0, 240),
            descEn: String(meta.descEn || 'VajraSetu Broadcast Channel · 100% Original').slice(0, 240),
            category: String(meta.category || 'Community').slice(0, 48),
            accentColor: /^#[0-9A-Fa-f]{6}$/.test(String(meta.accentColor || ''))
              ? String(meta.accentColor)
              : '#9F1239',
            ownerUid: verified.uid,
            ownerName: verified.name,
            subscriberUids: [verified.uid],
            baseSubscribers: 1,
            verified: verified.isAdmin,
            createdAtMs: Date.now(),
          };
          data.channels = [channel, ...data.channels].slice(0, 300);
        }
      }
      if (!channel) {
        res.status(404).json({ error: 'Channel not found' });
        return;
      }

      const text = String(req.body?.text || '').trim().slice(0, 1500);
      const originalFileName = String(req.body?.originalFileName || '').trim().slice(0, 160);
      const rawMediaUrl = String(req.body?.mediaUrl || '').trim();
      const pollQuestion = String(req.body?.pollQuestion || '').trim().slice(0, 200);
      const pollOptionsRaw = Array.isArray(req.body?.pollOptions) ? req.body.pollOptions : [];
      const pollOptions: StoredSamvadPollOption[] = pollOptionsRaw
        .map((o: { label?: string }, idx: number) => ({
          id: `opt-${idx + 1}`,
          label: String(o?.label || '').trim().slice(0, 80),
          votes: 0,
        }))
        .filter((o: StoredSamvadPollOption) => o.label.length > 0)
        .slice(0, 4);

      const mediaType: StoredVajraChannelPost['mediaType'] =
        req.body?.mediaType === 'video' || req.body?.mediaType === 'photo' || req.body?.mediaType === 'poll'
          ? req.body.mediaType
          : 'text';

      if (!text && !rawMediaUrl && !(mediaType === 'poll' && pollQuestion && pollOptions.length >= 2)) {
        res.status(400).json({ error: 'Text, photo, video ya poll daalein.' });
        return;
      }

      const illegal = checkServerIllegalContent([text, pollQuestion, originalFileName]);
      if (illegal) {
        res.status(400).json({ error: 'Illegal content blocked', reason: illegal.message });
        return;
      }
      const copyHit = checkServerCopyright([
        text,
        pollQuestion,
        originalFileName,
        rawMediaUrl.startsWith('data:') ? '' : rawMediaUrl,
      ]);
      if (copyHit) {
        res.status(400).json({
          error: 'Copyright Content - Upload Not Allowed',
          reason: `"${copyHit}" detected. Sirf apna original content post karein.`,
        });
        return;
      }

      const now = Date.now();
      const safeId = sanitizeId(req.body?.id || `vj-${now}-${Math.random().toString(36).slice(2, 6)}`);
      const safeMediaUrl =
        mediaType === 'photo'
          ? persistBase64ThumbnailIfNeeded(safeId, rawMediaUrl)
          : mediaType === 'video' && (rawMediaUrl.startsWith('/uploads/') || rawMediaUrl.startsWith('data:video/'))
            ? rawMediaUrl
            : '';

      const timeLabel = new Date(now).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const post: StoredVajraChannelPost = {
        id: safeId,
        channelId: channel.id,
        authorName: verified.name,
        authorHandle: `@${verified.email.split('@')[0]}`,
        authorUid: verified.uid,
        textHi: mediaType === 'poll' ? pollQuestion : text,
        textEn: mediaType === 'poll' ? pollQuestion : text,
        mediaType,
        mediaUrl: safeMediaUrl || undefined,
        originalFileName: originalFileName || undefined,
        fileSizeBytes: typeof req.body?.fileSizeBytes === 'number' ? req.body.fileSizeBytes : undefined,
        pollQuestion: mediaType === 'poll' ? pollQuestion : undefined,
        pollOptions: mediaType === 'poll' ? pollOptions : undefined,
        views: 1,
        reactions: { heart: 0, like: 0, fire: 0, bolt: 0 },
        comments: [],
        status: 'approved',
        pinned: Boolean(req.body?.pinned) && (verified.isAdmin || channel.ownerUid === verified.uid),
        createdAtLabel: `Today · ${timeLabel}`,
        createdAtMs: now,
      };

      data.posts = [post, ...data.posts].slice(0, 1200);
      writeVajraChannelsState(data);
      let fcmPush: Awaited<ReturnType<typeof sendUnifiedBvmFantasyPush>> | undefined;
      try {
        broadcastSamvadEvent({ type: 'sync', circleId: channel.id });
        const act = recordTelemetryActivity({
          app: 'vajrasetu',
          uid: verified.uid,
          userName: verified.name,
          userEmail: verified.email,
          actionType: 'published_channel_post',
          summary: `Published ${post.mediaType} in ${channel.handle}: "${(post.textEn || post.originalFileName || post.mediaType).slice(0, 80)}"`,
          channelId: channel.id,
          channelName: channel.nameEn,
          channelHandle: channel.handle,
          mediaUrl: post.mediaUrl,
          mediaType: post.mediaType,
        });

        const postFirstLine = extractFirstLineForNotification(
          post.textEn || post.textHi || post.pollQuestion,
          post.mediaType === 'video'
            ? 'Naya video broadcast aaya hai — dekhne ke liye tap karein.'
            : post.mediaType === 'photo'
              ? 'Naya photo broadcast aaya hai — dekhne ke liye tap karein.'
              : isBvmFantasyChannel(channel)
                ? 'New broadcast published in BVM Fantasy!'
                : `New broadcast in ${channel.nameEn}`
        );
        if (isBvmFantasyChannel(channel)) {
          fcmPush = await sendUnifiedBvmFantasyPush({
            channelId: channel.id,
            channelHandle: channel.handle,
            postId: post.id,
            firstLine: postFirstLine,
            mediaType: post.mediaType,
            mediaUrl: post.mediaUrl,
          });
        } else {
          broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
          fcmPush = await sendUnifiedBvmFantasyPush({
            channelId: channel.id,
            channelHandle: channel.handle,
            postId: post.id,
            firstLine: postFirstLine,
            mediaType: post.mediaType,
            mediaUrl: post.mediaUrl,
            customTitle: `3 · VajraSetu · ${channel.nameEn}`,
            customUrl: `/?tab=vajrasetu&channelId=${encodeURIComponent(channel.id)}&postId=${encodeURIComponent(
              post.id
            )}`,
            skipWsRelay: true,
          });
        }
      } catch {
        // non-blocking telemetry/push
      }
      res.json({ ok: true, post, fcmPush });
    } catch (err) {
      console.error('Publish Vajra channel post failed:', err);
      res.status(500).json({ error: 'Channel post publish nahi ho paya.' });
    }
  };

  app.post('/api/channels/:id/posts', publishChannelPostHandler);
  app.post('/api/samvad/channels/:id/posts', publishChannelPostHandler);

  // Unified Firebase Cloud Messaging (FCM) Topic Registration & Test Endpoints (Topic: bvm_fantasy_all)
  app.post('/api/fcm/register', async (req: Request, res: Response) => {
    try {
      const clientId = sanitizeId(String(req.body?.clientId || ''));
      if (!clientId || clientId.length < 3) {
        res.status(400).json({ error: 'Valid clientId is required.' });
        return;
      }
      const fcmToken =
        typeof req.body?.fcmToken === 'string' ? req.body.fcmToken.trim().slice(0, 512) : undefined;
      const enabled = req.body?.enabled !== false;
      const activeApp = normalizeAppSectionKey(req.body?.activeApp);
      const viewer = await verifySamvadRequestUser(req);

      const subs = readFcmSubscriptions();
      const idx = subs.findIndex((s) => s.clientId === clientId);
      const prev = idx >= 0 ? subs[idx] : undefined;
      const resolvedToken = fcmToken || prev?.fcmToken;
      const record: StoredFcmSubscription = {
        clientId,
        uid: viewer?.uid || prev?.uid,
        fcmToken: resolvedToken,
        topic: FCM_TOPIC_BVM_FANTASY,
        enabled,
        activeApp,
        updatedAtMs: Date.now(),
      };
      if (idx >= 0) {
        subs[idx] = record;
      } else {
        subs.unshift(record);
      }
      writeFcmSubscriptions(subs);

      const missingKeys = getMissingFcmServerKeys();
      const hasFirebaseServerKey = missingKeys.length < 2;
      if (!hasFirebaseServerKey) {
        console.error(
          `[FCM Key Missing] Registration saved locally, but external FCM topic sync skipped. Missing server key(s): ${missingKeys.join(
            ', '
          )}`
        );
      }

      let syncedToFcm = false;
      if (resolvedToken && hasFirebaseServerKey) {
        syncedToFcm = await syncTokenWithFcmTopic({
          fcmToken: resolvedToken,
          topic: FCM_TOPIC_BVM_FANTASY,
          enabled,
        });
      }

      res.json({
        ok: true,
        topic: FCM_TOPIC_BVM_FANTASY,
        enabled,
        syncedToFcm,
        hasFirebaseServerKey,
        missingKeys,
        activeSubscriberCount: subs.filter((s) => s.enabled).length,
      });
    } catch {
      res.status(500).json({ error: 'FCM subscription update failed.' });
    }
  });

  app.post('/api/fcm/test', async (req: Request, res: Response) => {
    const missingKeys = getMissingFcmServerKeys();
    const hasFirebaseServerKey = missingKeys.length < 2;
    try {
      const vajraData = readVajraChannelsState();
      const requestedChId = sanitizeId(String(req.body?.channelId || ''));
      const bvmChannel =
        vajraData.channels.find((c) => c.id === requestedChId && isBvmFantasyChannel(c)) ||
        vajraData.channels.find((c) => isBvmFantasyChannel(c)) ||
        vajraData.channels[0];
      const latestPost = vajraData.posts.find((p) => p.channelId === bvmChannel?.id);

      const requestedBody = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
      const customBody = hasFirebaseServerKey
        ? extractFirstLineForNotification(
            requestedBody,
            latestPost
              ? extractFirstLineForNotification(latestPost.textEn || latestPost.textHi)
              : 'Aaj ka BVM Fantasy Test Broadcast live hai! Tap karke seedha post kholein.'
          )
        : requestedBody
          ? extractFirstLineForNotification(requestedBody)
          : 'BVM Fantasy - Test Successful';

      const pushResult = await sendUnifiedBvmFantasyPush({
        channelId: bvmChannel?.id || 'ch-bvm-fantasy',
        channelHandle: bvmChannel?.handle || '@bvmfantasy',
        postId: latestPost?.id || 'vj-bvm-test',
        firstLine: customBody,
        mediaType: latestPost?.mediaType || 'text',
        mediaUrl: latestPost?.mediaUrl,
        isTest: true,
      });

      res.json({
        ok: true,
        hasFirebaseServerKey: pushResult.hasFirebaseServerKey,
        missingKeys: pushResult.missingKeys,
        push: pushResult,
      });
    } catch (err) {
      console.error(
        `[FCM Test Fallback] Missing key(s): ${missingKeys.join(', ')}. Falling back to Local Notification.`,
        err
      );
      res.json({
        ok: true,
        hasFirebaseServerKey: false,
        missingKeys,
        push: {
          topic: FCM_TOPIC_BVM_FANTASY,
          title: 'BVM Fantasy',
          body: 'BVM Fantasy - Test Successful',
          url: '/?tab=vajrasetu&channelId=ch-bvm-fantasy',
          channelId: 'ch-bvm-fantasy',
          postId: 'vj-bvm-test',
          transport: 'local_fallback',
          hasFirebaseServerKey: false,
          missingKeys,
        },
      });
    }
  });

  app.post('/api/samvad/channels/posts/:id/react', async (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const key = String(req.body?.reaction || '');
      if (key !== 'heart' && key !== 'like' && key !== 'fire' && key !== 'bolt') {
        res.status(400).json({ error: 'Invalid reaction' });
        return;
      }
      const viewer = await verifySamvadRequestUser(req);
      const data = readVajraChannelsState();
      const idx = data.posts.findIndex((p) => p.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      const post = data.posts[idx];
      const ch = data.channels.find((c) => c.id === post.channelId);
      data.posts[idx] = {
        ...post,
        reactions: { ...post.reactions, [key]: (post.reactions?.[key] ?? 0) + 1 },
      };
      writeVajraChannelsState(data);
      broadcastSamvadEvent({ type: 'sync', circleId: post.channelId });
      const act = recordTelemetryActivity({
        app: 'vajrasetu',
        uid: viewer?.uid || 'member',
        userName: viewer?.name || 'Member',
        userEmail: viewer?.email || 'member@darshandhana.app',
        actionType: 'liked_vajra_post',
        summary: `Reacted (${key}) on broadcast in ${ch?.handle || 'VajraSetu'}`,
        channelId: post.channelId,
        channelName: ch?.nameEn,
        channelHandle: ch?.handle,
        mediaUrl: post.mediaUrl,
        mediaType: post.mediaType,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true, post: data.posts[idx] });
    } catch {
      res.status(500).json({ error: 'Reaction failed' });
    }
  });

  app.post('/api/samvad/channels/posts/:id/comment', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({ error: 'Comment karne ke liye pehle Login karein.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const text = String(req.body?.text || '').trim().slice(0, 400);
      if (!text) {
        res.status(400).json({ error: 'Comment likhein.' });
        return;
      }
      const illegal = checkServerIllegalContent([text]);
      if (illegal) {
        res.status(400).json({ error: 'Illegal content blocked', reason: illegal.message });
        return;
      }
      const copyHit = checkServerCopyright([text]);
      if (copyHit) {
        res.status(400).json({
          error: 'Copyright Content - Not Allowed',
          reason: `"${copyHit}" detected. Sirf apna original comment likhein.`,
        });
        return;
      }

      const data = readVajraChannelsState();
      const idx = data.posts.findIndex((p) => p.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      const post = data.posts[idx];
      const ch = data.channels.find((c) => c.id === post.channelId);
      const now = Date.now();
      const comment: StoredVajraPostComment = {
        id: `vjc-${now}-${Math.random().toString(36).slice(2, 6)}`,
        authorName: verified.name,
        authorHandle: `@${verified.email.split('@')[0]}`,
        authorUid: verified.uid,
        text,
        createdAtLabel: new Date(now).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: now,
      };
      data.posts[idx] = {
        ...post,
        comments: [...(post.comments || []), comment].slice(-80),
      };
      writeVajraChannelsState(data);
      broadcastSamvadEvent({ type: 'sync', circleId: post.channelId });
      const act = recordTelemetryActivity({
        app: 'vajrasetu',
        uid: verified.uid,
        userName: verified.name,
        userEmail: verified.email,
        actionType: 'commented_vajra_post',
        summary: `Commented in ${ch?.handle || 'VajraSetu'}: "${text.slice(0, 75)}"`,
        channelId: post.channelId,
        channelName: ch?.nameEn,
        channelHandle: ch?.handle,
        mediaUrl: post.mediaUrl,
        mediaType: post.mediaType,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true, post: data.posts[idx], comment });
    } catch {
      res.status(500).json({ error: 'Comment save nahi ho paya.' });
    }
  });

  app.patch('/api/samvad/channels/posts/:id/moderate', async (req: Request, res: Response) => {
    try {
      const ownerAccess = await verifyOwnerAccess(req);
      if (!ownerAccess) {
        res.status(403).json({ error: 'Owner authentication required.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const status =
        req.body?.status === 'approved'
          ? 'approved'
          : req.body?.status === 'rejected'
            ? 'rejected'
            : null;
      if (!status) {
        res.status(400).json({ error: 'Invalid moderation status' });
        return;
      }
      const reason = String(req.body?.reason || '').trim().slice(0, 200);
      const data = readVajraChannelsState();
      const idx = data.posts.findIndex((p) => p.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      const post = data.posts[idx];
      const ch = data.channels.find((c) => c.id === post.channelId);
      data.posts[idx] = {
        ...post,
        status,
        moderationReason: status === 'rejected' ? reason || 'Rejected by Owner' : undefined,
      };
      writeVajraChannelsState(data);
      broadcastSamvadEvent({ type: 'sync', circleId: post.channelId });
      const act = recordTelemetryActivity({
        app: 'vajrasetu',
        uid: 'owner',
        userName: 'App Owner',
        userEmail: ownerAccess.email,
        actionType: `moderated_vajra_${status}`,
        summary: `Owner ${status} broadcast in ${ch?.handle || 'VajraSetu'} by ${post.authorName}`,
        channelId: post.channelId,
        channelName: ch?.nameEn,
        channelHandle: ch?.handle,
        mediaUrl: post.mediaUrl,
        mediaType: post.mediaType,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true, post: data.posts[idx] });
    } catch {
      res.status(500).json({ error: 'Moderation failed' });
    }
  });

  app.post('/api/samvad/channels/posts/:id/view', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const data = readVajraChannelsState();
      const idx = data.posts.findIndex((p) => p.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      data.posts[idx] = { ...data.posts[idx], views: (data.posts[idx].views ?? 0) + 1 };
      writeVajraChannelsState(data);
      res.json({ ok: true, views: data.posts[idx].views });
    } catch {
      res.status(500).json({ error: 'View failed' });
    }
  });

  app.delete('/api/samvad/channels/posts/:id', async (req: Request, res: Response) => {
    try {
      const ownerAccess = await verifyOwnerAccess(req);
      const verified = await verifySamvadRequestUser(req);
      if (!verified && !ownerAccess) {
        res.status(401).json({ error: 'Login zaroori hai.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const data = readVajraChannelsState();
      const target = data.posts.find((p) => p.id === safeId);
      if (!target) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      const isOwner = Boolean(ownerAccess || verified?.isAdmin);
      if (!isOwner && target.authorUid !== verified?.uid) {
        res.status(403).json({ error: 'Sirf post author ya Owner delete kar sakta hai.' });
        return;
      }
      const ch = data.channels.find((c) => c.id === target.channelId);
      data.posts = data.posts.filter((p) => p.id !== safeId);
      writeVajraChannelsState(data);
      broadcastSamvadEvent({ type: 'sync', circleId: target.channelId });
      const act = recordTelemetryActivity({
        app: 'vajrasetu',
        uid: verified?.uid || 'owner',
        userName: isOwner ? 'App Owner' : verified?.name || 'Member',
        userEmail: ownerAccess?.email || verified?.email || OWNER_ADMIN_EMAIL,
        actionType: 'deleted_vajra_post',
        summary: `${isOwner ? 'Owner' : 'Author'} deleted post in ${ch?.handle || 'VajraSetu'}`,
        channelId: target.channelId,
        channelName: ch?.nameEn,
        channelHandle: ch?.handle,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Delete failed' });
    }
  });

  app.post('/api/samvad/moments', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      if (!verified) {
        res.status(401).json({
          error: 'Login zaroori hai: 24-Hr Moment post karne ke liye pehle Google Account se Login karein.',
        });
        return;
      }
      const state = readSamvadState();
      const ban = findBanRecord(state, verified);
      if (ban) {
        res.status(403).json({
          error: `Aapka account safety rule violation ke karan permanently ban hai (${ban.reason}).`,
        });
        return;
      }
      if (!verified.isAdmin && !req.body?.acceptedTerms) {
        res.status(400).json({
          error: 'Pehle Samvad Safety & Legal Responsibility Rules accept karein.',
        });
        return;
      }
      if (!verified.isAdmin && !checkSamvadRateLimit(verified.uid, 8)) {
        res.status(429).json({ error: '1 minute baad naya Moment post karein.' });
        return;
      }

      const body = req.body as Partial<StoredSamvadMoment> | null;
      const caption = String(body?.caption || '').trim().slice(0, 320);
      const rawMediaUrl = String(body?.mediaUrl || '').trim();
      const originalFileName = String(body?.originalFileName || '').trim().slice(0, 160);
      const authorHandle = String(body?.authorHandle || `@${verified.email.split('@')[0]}`).trim().slice(0, 48);
      const hasPhoto = Boolean(rawMediaUrl);
      const mediaType: 'text_card' | 'photo' = hasPhoto ? 'photo' : 'text_card';

      if (!caption && !hasPhoto) {
        res.status(400).json({ error: 'Apna Original vichar ya photo dalein.' });
        return;
      }

      const illegalHit = checkServerIllegalContent([caption, originalFileName]);
      if (illegalHit) {
        appendSamvadAudit(state, {
          action: 'blocked_illegal',
          actorUid: verified.uid,
          actorEmail: verified.email,
          actorHandle: authorHandle,
          reason: `${illegalHit.category}: ${illegalHit.match}`,
          snippet: (caption || originalFileName).slice(0, 140),
        });
        writeSamvadState(state);
        res.status(400).json({
          error: 'Illegal / Unsafe Content Blocked',
          reason: illegalHit.message,
        });
        return;
      }

      const hit = checkServerCopyright([
        caption,
        originalFileName,
        rawMediaUrl.startsWith('data:') ? '' : rawMediaUrl,
      ]);
      if (hit) {
        appendSamvadAudit(state, {
          action: 'blocked_copyright',
          actorUid: verified.uid,
          actorEmail: verified.email,
          actorHandle: authorHandle,
          reason: `copyright: ${hit}`,
          snippet: (caption || originalFileName).slice(0, 140),
        });
        writeSamvadState(state);
        res.status(400).json({
          error: 'Copyright Content - Upload Not Allowed',
          reason: `Copied/Copyrighted source ("${hit}") detect hua. Sirf apna Original content upload kare, copy kiya to Reject ho jayega.`,
        });
        return;
      }

      const safeId = sanitizeId(body?.id || `mom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
      const safeMediaUrl = hasPhoto ? persistBase64ThumbnailIfNeeded(safeId, rawMediaUrl) : undefined;
      const now = Date.now();
      const moment: StoredSamvadMoment = {
        id: safeId,
        authorName: verified.name,
        authorHandle,
        authorUid: verified.uid,
        authorEmail: verified.email,
        caption,
        mediaType,
        mediaUrl: safeMediaUrl,
        bgGradient: String(
          body?.bgGradient || 'linear-gradient(135deg, #BE123C 0%, #E11D48 55%, #F59E0B 100%)'
        ).slice(0, 180),
        originalFileName: originalFileName || undefined,
        views: 1,
        likes: 0,
        shagunCoins: 0,
        reportCount: 0,
        // Verified Admin auto-approves immediately; all regular users go to Admin Approval queue
        status: verified.isAdmin ? 'approved' : 'pending',
        createdAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: now,
        expiresAtMs: now + 86400000, // 24 hours
      };

      state.moments = [moment, ...state.moments].slice(0, 80);
      writeSamvadState(state);
      const act = recordTelemetryActivity({
        app: 'samvad',
        uid: verified.uid,
        userName: verified.name,
        userEmail: verified.email,
        actionType: 'posted_moment',
        summary: `Posted 24-Hr Moment: "${(moment.caption || 'Photo Moment').slice(0, 80)}"`,
        channelId: moment.id,
        channelName: '24-Hr Moments',
        channelHandle: moment.authorHandle,
        mediaUrl: moment.mediaUrl,
        mediaType: moment.mediaType === 'photo' ? 'photo' : 'text',
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      void sendUnifiedBvmFantasyPush({
        channelId: moment.id,
        channelHandle: moment.authorHandle,
        postId: moment.id,
        firstLine: extractFirstLineForNotification(moment.caption || 'Posted a 24-Hr Moment'),
        mediaType: moment.mediaType === 'photo' ? 'photo' : 'text',
        mediaUrl: moment.mediaUrl,
        customTitle: '2 · DarshanSamvad · 24-Hr Moments',
        customUrl: '/?tab=samvad',
        skipWsRelay: true,
      });
      res.json({ ok: true, moment: sanitizeMomentForPublic(moment) });
    } catch (err) {
      console.error('Create moment failed:', err);
      res.status(500).json({ error: 'Moment post nahi ho paya.' });
    }
  });

  app.patch('/api/samvad/moments/:id/moderate', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseIdTokenFromRequest(req);
      if (!verified?.isAdmin) {
        res.status(403).json({ error: 'Admin Google verification required.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const status =
        req.body?.status === 'approved'
          ? 'approved'
          : req.body?.status === 'rejected'
            ? 'rejected'
            : null;
      const rejectionReason = String(req.body?.rejectionReason || '').trim().slice(0, 200);
      if (!status) {
        res.status(400).json({ error: 'Invalid status' });
        return;
      }
      const state = readSamvadState();
      const idx = state.moments.findIndex((m) => m.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Moment not found' });
        return;
      }
      state.moments[idx] = {
        ...state.moments[idx],
        status,
        rejectionReason: status === 'rejected' ? rejectionReason || 'Rejected by Admin' : undefined,
      };
      writeSamvadState(state);
      res.json({ ok: true, moment: sanitizeMomentForPublic(state.moments[idx]) });
    } catch {
      res.status(500).json({ error: 'Moment moderation failed' });
    }
  });

  app.post('/api/samvad/moments/:id/view', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const state = readSamvadState();
      const idx = state.moments.findIndex((m) => m.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Moment not found' });
        return;
      }
      state.moments[idx] = { ...state.moments[idx], views: (state.moments[idx].views || 0) + 1 };
      writeSamvadState(state);
      res.json({ ok: true, moment: sanitizeMomentForPublic(state.moments[idx]) });
    } catch {
      res.status(500).json({ error: 'View failed' });
    }
  });

  app.post('/api/samvad/moments/:id/like', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const state = readSamvadState();
      const idx = state.moments.findIndex((m) => m.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Moment not found' });
        return;
      }
      state.moments[idx] = {
        ...state.moments[idx],
        likes: (state.moments[idx].likes || 0) + 1,
      };
      writeSamvadState(state);
      res.json({ ok: true, moment: sanitizeMomentForPublic(state.moments[idx]) });
    } catch {
      res.status(500).json({ error: 'Moment like failed' });
    }
  });

  app.delete('/api/samvad/moments/:id', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseIdTokenFromRequest(req);
      if (!verified) {
        res.status(401).json({ error: 'Delete karne ke liye verified Google Login zaroori hai.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const state = readSamvadState();
      const target = state.moments.find((m) => m.id === safeId);
      if (!target) {
        res.status(404).json({ error: 'Moment not found' });
        return;
      }
      const isOriginalAuthor = Boolean(target.authorUid) && target.authorUid === verified.uid;
      if (!verified.isAdmin && !isOriginalAuthor) {
        res.status(403).json({
          error: 'Sirf App Owner ya jisne photo/moment post kiya hai wahi delete kar sakta hai. 3rd person allowed nahi.',
        });
        return;
      }
      state.moments = state.moments.filter((m) => m.id !== safeId);
      appendSamvadAudit(state, {
        action: 'admin_deleted',
        actorUid: verified.uid,
        actorEmail: verified.email,
        actorHandle: verified.isAdmin ? '@admin' : target.authorHandle,
        targetId: safeId,
        reason: verified.isAdmin
          ? `Owner deleted moment by ${target.authorEmail || target.authorHandle}`
          : `Author deleted own moment (${target.authorHandle})`,
        snippet: (target.caption || target.originalFileName || 'Photo Moment').slice(0, 120),
      });
      writeSamvadState(state);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Moment delete failed' });
    }
  });

  // REPORT ILLEGAL / ABUSIVE / SCAM CONTENT (Verified Login Required; Auto-Hides at 3+ Unique Reports)
  app.post('/api/samvad/report', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseIdTokenFromRequest(req);
      if (!verified) {
        res.status(401).json({ error: 'Report karne ke liye Google Login zaroori hai.' });
        return;
      }
      const state = readSamvadState();
      const ban = findBanRecord(state, verified);
      if (ban) {
        res.status(403).json({ error: 'Banned accounts cannot submit reports.' });
        return;
      }
      const targetType = req.body?.targetType === 'moment' ? 'moment' : 'message';
      const targetId = sanitizeId(String(req.body?.targetId || ''));
      const allowedReasons = [
        'illegal_scam',
        'harassment_abuse',
        'adult_unsafe',
        'copyright_copied',
        'spam_fake',
      ] as const;
      const rawReason = String(req.body?.reason || 'illegal_scam');
      const reason = (
        allowedReasons.includes(rawReason as (typeof allowedReasons)[number])
          ? rawReason
          : 'illegal_scam'
      ) as StoredSamvadReport['reason'];
      const details = String(req.body?.details || '').trim().slice(0, 300);

      const targetMsg =
        targetType === 'message' ? state.messages.find((m) => m.id === targetId) : undefined;
      const targetMoment =
        targetType === 'moment' ? state.moments.find((m) => m.id === targetId) : undefined;
      if (!targetMsg && !targetMoment) {
        res.status(404).json({ error: 'Reported content nahi mila.' });
        return;
      }

      const reports = state.reports || [];
      const alreadyReported = reports.some(
        (r) => r.targetId === targetId && r.reporterUid === verified.uid && r.status === 'open'
      );
      if (alreadyReported) {
        res.json({ ok: true, alreadyReported: true, autoHidden: false });
        return;
      }

      const now = Date.now();
      const report: StoredSamvadReport = {
        id: `rep-${now}-${Math.random().toString(36).slice(2, 5)}`,
        targetType,
        targetId,
        targetAuthorUid: targetMsg ? targetMsg.authorUid : targetMoment!.authorUid,
        targetAuthorName: targetMsg ? targetMsg.authorName : targetMoment!.authorName,
        targetAuthorHandle: targetMsg ? targetMsg.authorHandle : targetMoment!.authorHandle,
        targetAuthorEmail: targetMsg ? targetMsg.authorEmail : targetMoment!.authorEmail,
        targetSnippet: (targetMsg ? targetMsg.text : targetMoment!.caption || '[Photo Moment]').slice(0, 160),
        reason,
        details,
        reporterUid: verified.uid,
        reporterEmail: verified.email,
        reporterName: verified.name,
        status: 'open',
        createdAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: now,
      };
      state.reports = [report, ...reports].slice(0, 200);

      const openReportCount = state.reports.filter(
        (r) => r.targetId === targetId && r.status === 'open'
      ).length;
      let autoHidden = false;
      if (targetMsg) {
        targetMsg.reportCount = openReportCount;
        if (openReportCount >= 3 && targetMsg.status === 'approved') {
          targetMsg.status = 'pending';
          autoHidden = true;
        }
      } else if (targetMoment) {
        targetMoment.reportCount = openReportCount;
        if (openReportCount >= 3 && targetMoment.status === 'approved') {
          targetMoment.status = 'pending';
          autoHidden = true;
        }
      }

      appendSamvadAudit(state, {
        action: autoHidden ? 'auto_hidden_by_reports' : 'user_reported',
        actorUid: verified.uid,
        actorEmail: verified.email,
        actorHandle: targetMsg ? targetMsg.authorHandle : targetMoment!.authorHandle,
        targetId,
        reason: `${reason}${autoHidden ? ' (Auto-Hidden at 3+ reports)' : ''}`,
        snippet: report.targetSnippet,
      });

      writeSamvadState(state);
      res.json({ ok: true, reportId: report.id, autoHidden });
    } catch (err) {
      console.error('Samvad report failed:', err);
      res.status(500).json({ error: 'Report submit nahi ho paya.' });
    }
  });

  // ADMIN-ONLY SAFETY VAULT: Full All Posts + Pending Queue (with Emails), Reports, Banned Users & Audit Log
  app.get('/api/samvad/admin/safety', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = await verifyFirebaseIdTokenFromRequest(req);
    if (!verified?.isAdmin) {
      res.status(403).json({
        error: 'Sirf verified Admin (dgope645@gmail.com) hi Safety Vault dekh sakta hai.',
      });
      return;
    }
    const state = readSamvadState();
    const allMessages = [...state.messages].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    const allMoments = [...state.moments].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    res.json({
      ok: true,
      circles: state.circles,
      allMessages,
      allMoments,
      pendingMessages: allMessages.filter((m) => m.status === 'pending'),
      pendingMoments: allMoments.filter((m) => m.status === 'pending'),
      reports: state.reports || [],
      bannedUsers: state.bannedUsers || [],
      safetyAuditLog: state.safetyAuditLog || [],
    });
  });

  app.post('/api/samvad/admin/ban', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseIdTokenFromRequest(req);
      if (!verified?.isAdmin) {
        res.status(403).json({ error: 'Admin Google verification required.' });
        return;
      }
      const uid = String(req.body?.uid || '').trim().slice(0, 128);
      const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 120);
      const name = String(req.body?.name || 'User').trim().slice(0, 60);
      const handle = String(req.body?.handle || '@user').trim().slice(0, 48);
      const reason = String(req.body?.reason || 'Illegal / Safety Policy Violation').trim().slice(0, 200);
      const wipeContent = req.body?.wipeContent !== false;

      if (!uid && !email) {
        res.status(400).json({ error: 'Ban karne ke liye user UID ya Email zaroori hai.' });
        return;
      }
      if (email === OWNER_ADMIN_EMAIL || uid === verified.uid) {
        res.status(400).json({ error: 'Admin account ko ban nahi kiya ja sakta.' });
        return;
      }

      const state = readSamvadState();
      const now = Date.now();
      const banEntry: StoredSamvadBannedUser = {
        uid: uid || `email:${email}`,
        email,
        name,
        handle,
        reason,
        bannedAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        bannedAtMs: now,
      };
      state.bannedUsers = [
        banEntry,
        ...(state.bannedUsers || []).filter(
          (b) => b.uid !== banEntry.uid && (!email || b.email.toLowerCase() !== email)
        ),
      ];

      if (wipeContent) {
        state.messages = state.messages.filter(
          (m) => m.authorUid !== uid && (!email || m.authorEmail?.toLowerCase() !== email)
        );
        state.moments = state.moments.filter(
          (m) => m.authorUid !== uid && (!email || m.authorEmail?.toLowerCase() !== email)
        );
      }

      state.reports = (state.reports || []).map((r) =>
        r.targetAuthorUid === uid || (email && r.targetAuthorEmail?.toLowerCase() === email)
          ? { ...r, status: 'resolved' }
          : r
      );

      appendSamvadAudit(state, {
        action: 'user_banned',
        actorUid: verified.uid,
        actorEmail: verified.email,
        actorHandle: handle,
        targetId: uid || email,
        reason: `${reason}${wipeContent ? ' + All posts wiped' : ''}`,
        snippet: `Banned ${name} (${email || uid})`,
      });

      writeSamvadState(state);
      res.json({ ok: true, bannedUser: banEntry });
    } catch {
      res.status(500).json({ error: 'User ban failed.' });
    }
  });

  app.post('/api/samvad/admin/unban', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseIdTokenFromRequest(req);
      if (!verified?.isAdmin) {
        res.status(403).json({ error: 'Admin Google verification required.' });
        return;
      }
      const uid = String(req.body?.uid || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const state = readSamvadState();
      state.bannedUsers = (state.bannedUsers || []).filter(
        (b) => b.uid !== uid && (!email || b.email.toLowerCase() !== email)
      );
      appendSamvadAudit(state, {
        action: 'user_unbanned',
        actorUid: verified.uid,
        actorEmail: verified.email,
        actorHandle: '@admin',
        targetId: uid || email,
        reason: 'Admin unbanned account',
        snippet: `Unbanned ${email || uid}`,
      });
      writeSamvadState(state);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unban failed.' });
    }
  });

  app.patch('/api/samvad/admin/reports/:id', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseIdTokenFromRequest(req);
      if (!verified?.isAdmin) {
        res.status(403).json({ error: 'Admin Google verification required.' });
        return;
      }
      const safeId = sanitizeId(String(req.params.id || ''));
      const status = req.body?.status === 'dismissed' ? 'dismissed' : 'resolved';
      const deleteTarget = Boolean(req.body?.deleteTarget);

      const state = readSamvadState();
      const reports = state.reports || [];
      const idx = reports.findIndex((r) => r.id === safeId);
      if (idx === -1) {
        res.status(404).json({ error: 'Report not found' });
        return;
      }
      const target = reports[idx];
      reports[idx] = { ...target, status };
      state.reports = reports;

      if (deleteTarget) {
        if (target.targetType === 'message') {
          state.messages = state.messages.filter((m) => m.id !== target.targetId);
        } else {
          state.moments = state.moments.filter((m) => m.id !== target.targetId);
        }
        appendSamvadAudit(state, {
          action: 'admin_deleted',
          actorUid: verified.uid,
          actorEmail: verified.email,
          actorHandle: target.targetAuthorHandle,
          targetId: target.targetId,
          reason: `Deleted reported ${target.targetType} (${target.reason})`,
          snippet: target.targetSnippet,
        });
      }

      writeSamvadState(state);
      res.json({ ok: true, report: reports[idx] });
    } catch {
      res.status(500).json({ error: 'Report update failed' });
    }
  });

  app.delete('/api/shop-ads/:id', (req: Request, res: Response) => {
    try {
      const safeId = sanitizeId(String(req.params.id || ''));
      const list = readStoredShopAds();
      writeStoredShopAds(list.filter((a) => a.id !== safeId));
      try {
        const files = fs.readdirSync(UPLOADS_DIR);
        for (const f of files) {
          if (f.startsWith(`${safeId}-thumb.`)) {
            fs.unlinkSync(path.join(UPLOADS_DIR, f));
          }
        }
      } catch {
        // Ignore cleanup errors
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete shop ad' });
    }
  });

  // 5. Live Weather API Proxy (Google Maps Platform Weather API + Geocoding API v4)
  // Docs: https://developers.google.com/maps/documentation/weather?utm_campaign=gmp_mcp_codeassist_v1_aistudio
  type ServerWeatherCondition =
    | 'Rain'
    | 'Sunny'
    | 'Cloudy'
    | 'Storm'
    | 'Mist'
    | 'Windy'
    | 'Clear Night';

  interface ServerForecastDay {
    dayLabel: string;
    maxC: number;
    minC: number;
    condition: ServerWeatherCondition;
    description: string;
    rainChance: number;
    iconUrl?: string;
  }

  interface ServerWeatherPayload {
    city: string;
    tempC: number;
    condition: ServerWeatherCondition;
    humidity: number;
    windKmh: number;
    updatedAt: string;
    feelsLikeC: number;
    description: string;
    rainChance: number;
    uvIndex: number;
    isDaytime: boolean;
    iconUrl?: string;
    lat: number;
    lng: number;
    isLive: boolean;
    lastFetchedMs: number;
    provider: 'google' | 'open-meteo';
    forecast?: ServerForecastDay[];
  }

  const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
  const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10-min ephemeral RAM cache
  const weatherCache = new Map<string, { expiresAt: number; payload: ServerWeatherPayload }>();
  const geocodeCache = new Map<
    string,
    { expiresAt: number; value: { lat: number; lng: number; cityName: string } }
  >();

  class GmpQuotaExceededError extends Error {
    constructor(message = 'Google Maps Platform quota reached') {
      super(message);
      this.name = 'GmpQuotaExceededError';
    }
  }

  function getGoogleMapsApiKey(): string {
    const direct =
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    if (direct.trim()) return direct.trim();
    for (const envFile of ['.env.local', '.env']) {
      try {
        const envPath = path.resolve(__dirname, envFile);
        if (!fs.existsSync(envPath)) continue;
        const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
        for (const line of lines) {
          const m = line.match(/^\s*(?:VITE_GOOGLE_MAPS_API_KEY|GOOGLE_MAPS_API_KEY)\s*=\s*(.+)\s*$/);
          if (m && m[1]) {
            const unquoted = m[1].trim().replace(/^['"]|['"]$/g, '');
            if (unquoted) return unquoted;
          }
        }
      } catch {
        // Ignore env read errors
      }
    }
    return '';
  }

  function isQuotaPayload(status: number, body: unknown): boolean {
    if (status === 429) return true;
    if (!body || typeof body !== 'object') return false;
    const rec = body as {
      status?: string;
      error?: { status?: string; code?: number; message?: string };
    };
    if (rec.status === 'OVER_QUERY_LIMIT') return true;
    if (rec.error?.status === 'RESOURCE_EXHAUSTED' || rec.error?.code === 429) return true;
    return false;
  }

  function mapGoogleConditionToApp(
    typeStr: string | undefined,
    isDaytime: boolean
  ): ServerWeatherCondition {
    const t = String(typeStr || '').toUpperCase();
    if (t.includes('THUNDER') || t.includes('STORM') || t.includes('HAIL')) return 'Storm';
    if (t.includes('RAIN') || t.includes('SHOWER') || t.includes('DRIZZLE') || t.includes('SNOW')) {
      return 'Rain';
    }
    if (t.includes('WIND')) return 'Windy';
    if (t.includes('FOG') || t.includes('MIST') || t.includes('HAZE') || t.includes('SMOKE')) {
      return 'Mist';
    }
    if (t.includes('CLOUD') || t.includes('OVERCAST')) return 'Cloudy';
    return isDaytime ? 'Sunny' : 'Clear Night';
  }

  function mapWmoToAppCondition(code: number, isDaytime: boolean): {
    condition: ServerWeatherCondition;
    description: string;
  } {
    if (code === 0) {
      return {
        condition: isDaytime ? 'Sunny' : 'Clear Night',
        description: isDaytime ? 'Clear sky' : 'Clear night',
      };
    }
    if (code >= 1 && code <= 3) {
      return {
        condition: 'Cloudy',
        description: code === 1 ? 'Mostly clear' : code === 2 ? 'Partly cloudy' : 'Overcast',
      };
    }
    if (code === 45 || code === 48) return { condition: 'Mist', description: 'Foggy / Misty' };
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
      return { condition: 'Rain', description: code <= 57 ? 'Light drizzle' : 'Rain showers' };
    }
    if (code >= 95) return { condition: 'Storm', description: 'Thunderstorm' };
    return { condition: 'Windy', description: 'Breezy' };
  }

  function formatUpdatedTimeLabel(date = new Date()): string {
    try {
      const time = date.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      });
      return `Live · ${time}`;
    } catch {
      return 'Live now';
    }
  }

  function formatDayLabel(year: number, month: number, day: number, index: number): string {
    if (index === 0) return 'Today';
    try {
      const dt = new Date(Date.UTC(year, month - 1, day));
      return dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
    } catch {
      return `Day ${index + 1}`;
    }
  }

  function extractCityFromGoogleComponents(
    components: Array<{ longText?: string; long_name?: string; types?: string[] }> | undefined,
    fallback: string
  ): string {
    if (!Array.isArray(components)) return fallback;
    const priority = [
      'locality',
      'sublocality_level_1',
      'administrative_area_level_3',
      'administrative_area_level_2',
      'administrative_area_level_1',
    ];
    for (const targetType of priority) {
      const match = components.find((c) => Array.isArray(c.types) && c.types.includes(targetType));
      const label = match?.longText || match?.long_name;
      if (label && label.trim()) return label.trim();
    }
    return fallback;
  }

  async function geocodeCityName(
    cityQuery: string,
    apiKey: string
  ): Promise<{ lat: number; lng: number; cityName: string } | null> {
    const cacheKey = cityQuery.toLowerCase();
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    if (apiKey) {
      try {
        const encoded = encodeURIComponent(cityQuery);
        const v4Url = `https://geocode.googleapis.com/v4/geocode/address/${encoded}?regionCode=in&languageCode=en`;
        const v4Res = await fetch(v4Url, {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'results.location,results.formattedAddress,results.addressComponents',
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
        });
        const v4Data = await v4Res.json().catch(() => null);
        if (isQuotaPayload(v4Res.status, v4Data)) {
          throw new GmpQuotaExceededError();
        }
        const first = v4Data?.results?.[0];
        if (v4Res.ok && first?.location) {
          const lat = Number(first.location.latitude);
          const lng = Number(first.location.longitude);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const cityName = extractCityFromGoogleComponents(
              first.addressComponents,
              cityQuery
            );
            const value = { lat, lng, cityName };
            geocodeCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, value });
            return value;
          }
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }

      // Secondary Geocoding REST endpoint if v4 is unavailable on project
      try {
        const legacyUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cityQuery)}&region=in&language=en&key=${encodeURIComponent(apiKey)}`;
        const gRes = await fetch(legacyUrl, {
          headers: { 'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID },
        });
        const gData = await gRes.json().catch(() => null);
        if (isQuotaPayload(gRes.status, gData)) {
          throw new GmpQuotaExceededError();
        }
        const first = gData?.results?.[0];
        if (gRes.ok && first?.geometry?.location) {
          const lat = Number(first.geometry.location.lat);
          const lng = Number(first.geometry.location.lng);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const cityName = extractCityFromGoogleComponents(
              first.address_components,
              cityQuery
            );
            const value = { lat, lng, cityName };
            geocodeCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, value });
            return value;
          }
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }
    }

    // Fallback geocoding for rural/small town names if Google Geocoding returned no match
    try {
      const omRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}&count=1&language=en&format=json`
      );
      if (omRes.ok) {
        const omData = await omRes.json();
        const match = omData?.results?.[0];
        if (match && Number.isFinite(match.latitude) && Number.isFinite(match.longitude)) {
          const value = {
            lat: Number(match.latitude),
            lng: Number(match.longitude),
            cityName: String(match.name || cityQuery),
          };
          geocodeCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, value });
          return value;
        }
      }
    } catch {
      // Ignore fallback error
    }

    return null;
  }

  async function reverseGeocodeCoords(
    lat: number,
    lng: number,
    apiKey: string
  ): Promise<string> {
    const cacheKey = `rev:${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value.cityName;
    }

    if (apiKey) {
      try {
        const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
        url.searchParams.set('location.latitude', String(lat));
        url.searchParams.set('location.longitude', String(lng));
        url.searchParams.set('languageCode', 'en');
        const res = await fetch(url.toString(), {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'results.formattedAddress,results.addressComponents',
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
        });
        const data = await res.json().catch(() => null);
        if (isQuotaPayload(res.status, data)) {
          throw new GmpQuotaExceededError();
        }
        const first = data?.results?.[0];
        if (res.ok && first) {
          const cityName = extractCityFromGoogleComponents(
            first.addressComponents,
            'Your Location'
          );
          geocodeCache.set(cacheKey, {
            expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
            value: { lat, lng, cityName },
          });
          return cityName;
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }
    }

    try {
      const bdcRes = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
      );
      if (bdcRes.ok) {
        const bdc = await bdcRes.json();
        const name = bdc?.city || bdc?.locality || bdc?.principalSubdivision;
        if (typeof name === 'string' && name.trim()) {
          geocodeCache.set(cacheKey, {
            expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
            value: { lat, lng, cityName: name.trim() },
          });
          return name.trim();
        }
      }
    } catch {
      // Ignore reverse fallback error
    }

    return 'Your Location';
  }

  async function fetchGoogleWeather(
    lat: number,
    lng: number,
    cityName: string,
    includeForecast: boolean,
    apiKey: string
  ): Promise<ServerWeatherPayload | null> {
    if (!apiKey) return null;

    const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    currentUrl.searchParams.set('key', apiKey);
    currentUrl.searchParams.set('location.latitude', String(lat));
    currentUrl.searchParams.set('location.longitude', String(lng));
    currentUrl.searchParams.set('unitsSystem', 'METRIC');

    const currentRes = await fetch(currentUrl.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
    });
    const currentData = await currentRes.json().catch(() => null);
    if (isQuotaPayload(currentRes.status, currentData)) {
      throw new GmpQuotaExceededError();
    }
    if (!currentRes.ok || !currentData || typeof currentData.temperature?.degrees !== 'number') {
      return null;
    }

    const isDaytime = currentData.isDaytime !== false;
    const condition = mapGoogleConditionToApp(currentData.weatherCondition?.type, isDaytime);
    const iconBase = currentData.weatherCondition?.iconBaseUri;
    const description =
      currentData.weatherCondition?.description?.text || condition;

    let forecast: ServerForecastDay[] | undefined;
    if (includeForecast) {
      try {
        const forecastUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
        forecastUrl.searchParams.set('key', apiKey);
        forecastUrl.searchParams.set('location.latitude', String(lat));
        forecastUrl.searchParams.set('location.longitude', String(lng));
        forecastUrl.searchParams.set('days', '4');
        forecastUrl.searchParams.set('pageSize', '4');

        const fRes = await fetch(forecastUrl.toString(), {
          method: 'GET',
          headers: {
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
        });
        const fData = await fRes.json().catch(() => null);
        if (isQuotaPayload(fRes.status, fData)) {
          throw new GmpQuotaExceededError();
        }
        if (fRes.ok && Array.isArray(fData?.forecastDays)) {
          forecast = fData.forecastDays.slice(0, 4).map((day: Record<string, unknown>, idx: number) => {
            const disp = (day.displayDate || {}) as { year?: number; month?: number; day?: number };
            const daytime = (day.daytimeForecast || {}) as {
              weatherCondition?: {
                type?: string;
                iconBaseUri?: string;
                description?: { text?: string };
              };
              precipitation?: { probability?: { percent?: number } };
            };
            const maxT = (day.maxTemperature || {}) as { degrees?: number };
            const minT = (day.minTemperature || {}) as { degrees?: number };
            const fCond = mapGoogleConditionToApp(daytime.weatherCondition?.type, true);
            return {
              dayLabel: formatDayLabel(
                Number(disp.year) || new Date().getUTCFullYear(),
                Number(disp.month) || 1,
                Number(disp.day) || 1,
                idx
              ),
              maxC: Math.round(Number(maxT.degrees ?? currentData.temperature.degrees)),
              minC: Math.round(Number(minT.degrees ?? currentData.temperature.degrees - 5)),
              condition: fCond,
              description: daytime.weatherCondition?.description?.text || fCond,
              rainChance: Math.round(Number(daytime.precipitation?.probability?.percent ?? 0)),
              iconUrl: daytime.weatherCondition?.iconBaseUri
                ? `${daytime.weatherCondition.iconBaseUri}.svg`
                : undefined,
            };
          });
        }
      } catch (err) {
        if (err instanceof GmpQuotaExceededError) throw err;
      }
    }

    return {
      city: cityName,
      tempC: Math.round(Number(currentData.temperature.degrees)),
      feelsLikeC: Math.round(
        Number(currentData.feelsLikeTemperature?.degrees ?? currentData.temperature.degrees)
      ),
      condition,
      description,
      humidity: Math.round(Number(currentData.relativeHumidity ?? 60)),
      windKmh: Math.round(Number(currentData.wind?.speed?.value ?? 10)),
      rainChance: Math.round(Number(currentData.precipitation?.probability?.percent ?? 0)),
      uvIndex: Math.round(Number(currentData.uvIndex ?? 0)),
      isDaytime,
      iconUrl: typeof iconBase === 'string' && iconBase ? `${iconBase}.svg` : undefined,
      lat,
      lng,
      isLive: true,
      updatedAt: formatUpdatedTimeLabel(),
      lastFetchedMs: Date.now(),
      provider: 'google',
      forecast,
    };
  }

  async function fetchOpenMeteoFallback(
    lat: number,
    lng: number,
    cityName: string,
    includeForecast: boolean
  ): Promise<ServerWeatherPayload | null> {
    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(lat));
      url.searchParams.set('longitude', String(lng));
      url.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m'
      );
      if (includeForecast) {
        url.searchParams.set(
          'daily',
          'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
        );
        url.searchParams.set('forecast_days', '4');
      }
      url.searchParams.set('timezone', 'auto');

      const res = await fetch(url.toString());
      if (!res.ok) return null;
      const data = await res.json();
      const cur = data?.current;
      if (!cur || typeof cur.temperature_2m !== 'number') return null;

      const isDaytime = cur.is_day !== 0;
      const mapped = mapWmoToAppCondition(Number(cur.weather_code ?? 0), isDaytime);

      let forecast: ServerForecastDay[] | undefined;
      if (includeForecast && Array.isArray(data?.daily?.time)) {
        const times: string[] = data.daily.time;
        const maxArr: number[] = data.daily.temperature_2m_max || [];
        const minArr: number[] = data.daily.temperature_2m_min || [];
        const codeArr: number[] = data.daily.weather_code || [];
        const rainArr: number[] = data.daily.precipitation_probability_max || [];
        forecast = times.slice(0, 4).map((isoDate, idx) => {
          const [y, m, d] = isoDate.split('-').map(Number);
          const dayMapped = mapWmoToAppCondition(Number(codeArr[idx] ?? 0), true);
          return {
            dayLabel: formatDayLabel(y, m, d, idx),
            maxC: Math.round(Number(maxArr[idx] ?? cur.temperature_2m)),
            minC: Math.round(Number(minArr[idx] ?? cur.temperature_2m - 5)),
            condition: dayMapped.condition,
            description: dayMapped.description,
            rainChance: Math.round(Number(rainArr[idx] ?? 0)),
          };
        });
      }

      return {
        city: cityName,
        tempC: Math.round(Number(cur.temperature_2m)),
        feelsLikeC: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m)),
        condition: mapped.condition,
        description: mapped.description,
        humidity: Math.round(Number(cur.relative_humidity_2m ?? 60)),
        windKmh: Math.round(Number(cur.wind_speed_10m ?? 10)),
        rainChance: Math.round(Number(data?.daily?.precipitation_probability_max?.[0] ?? 0)),
        uvIndex: 0,
        isDaytime,
        lat,
        lng,
        isLive: true,
        updatedAt: formatUpdatedTimeLabel(),
        lastFetchedMs: Date.now(),
        provider: 'open-meteo',
        forecast,
      };
    } catch {
      return null;
    }
  }

  app.get('/api/weather/live', async (req: Request, res: Response) => {
    try {
      const apiKey = getGoogleMapsApiKey();
      const rawCity = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 120) : '';
      const rawLat = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
      const rawLng = typeof req.query.lng === 'string' ? Number(req.query.lng) : NaN;
      const includeForecast = req.query.includeForecast === '1' || req.query.includeForecast === 'true';
      const forceRefresh = req.query.force === '1';

      let lat: number;
      let lng: number;
      let cityName = rawCity;

      if (
        Number.isFinite(rawLat) &&
        Number.isFinite(rawLng) &&
        rawLat >= -90 &&
        rawLat <= 90 &&
        rawLng >= -180 &&
        rawLng <= 180
      ) {
        lat = rawLat;
        lng = rawLng;
        if (!cityName) {
          cityName = await reverseGeocodeCoords(lat, lng, apiKey);
        }
      } else {
        const lookupCity = rawCity || 'Kaua Kol';
        const geo = await geocodeCityName(lookupCity, apiKey);
        if (!geo) {
          res.status(404).json({ error: 'City not found' });
          return;
        }
        lat = geo.lat;
        lng = geo.lng;
        cityName = geo.cityName;
      }

      const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}:${includeForecast ? 'f' : 'c'}`;
      const cached = weatherCache.get(cacheKey);
      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          weather: {
            ...cached.payload,
            city: cityName || cached.payload.city,
          },
        });
        return;
      }

      let payload: ServerWeatherPayload | null = null;
      if (apiKey) {
        payload = await fetchGoogleWeather(lat, lng, cityName, includeForecast, apiKey);
      }
      if (!payload) {
        payload = await fetchOpenMeteoFallback(lat, lng, cityName, includeForecast);
      }
      if (!payload) {
        res.status(503).json({ error: 'Unable to load live weather right now' });
        return;
      }

      weatherCache.set(cacheKey, {
        expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
        payload,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({ weather: payload });
    } catch (err) {
      if (err instanceof GmpQuotaExceededError) {
        res.status(429).json({
          quotaExceeded: true,
          error: {
            status: 'RESOURCE_EXHAUSTED',
            message: 'Google Maps Platform quota reached',
          },
        });
        return;
      }
      console.error('Live weather proxy failed:', err);
      res.status(500).json({ error: 'Failed to load live weather' });
    }
  });

  // ============================================================================
  // LIVE NEWS CHANNEL PROXY (/api/news/live) — Server-Side process.env.NEWS_API_KEY
  // with Automatic Live Indian Hindi/English News RSS Fallback & 10-Min Cache
  // ============================================================================
  type ServerNewsCategory =
    | 'top'
    | 'jharkhand'
    | 'india'
    | 'world'
    | 'sports'
    | 'entertainment'
    | 'business'
    | 'technology'
    | 'health'
    | 'science';

  interface ServerNewsArticle {
    id: string;
    title: string;
    description: string;
    source: string;
    url: string;
    imageUrl?: string;
    publishedAt: string;
    timeAgo: string;
    category: ServerNewsCategory;
  }

  interface CachedNewsEntry {
    expiresAt: number;
    articles: ServerNewsArticle[];
    provider: 'newsapi' | 'live-rss';
    updatedAt: string;
  }

  const ALLOWED_NEWS_CATEGORIES = new Set<ServerNewsCategory>([
    'top',
    'jharkhand',
    'india',
    'world',
    'sports',
    'entertainment',
    'business',
    'technology',
    'health',
    'science',
  ]);
  const NEWS_CACHE_TTL_MS = 3 * 60 * 1000;
  const newsCache = new Map<string, CachedNewsEntry>();

  function sanitizeHttpUrl(raw: unknown): string | undefined {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return undefined;
    } catch {
      return undefined;
    }
  }

  function decodeHtmlEntities(input: string): string {
    return input
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_m, dec) => {
        const code = Number(dec);
        return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : '';
      });
  }

  function stripHtmlToPlainText(raw: unknown, maxLen = 320): string {
    if (typeof raw !== 'string') return '';
    const decoded = decodeHtmlEntities(raw);
    const noTags = decoded
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return noTags.slice(0, maxLen);
  }

  function formatRelativeNewsTime(isoOrRfc: string): string {
    const ms = Date.parse(isoOrRfc);
    if (!Number.isFinite(ms)) return 'Live';
    const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (diffMin < 2) return 'Just now';
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d`;
  }

  function formatOriginalFactBrief(
    category: ServerNewsCategory,
    lang: 'hi' | 'en',
    source: string,
    publishedAt: string
  ): string {
    const catLabels: Record<ServerNewsCategory, { hi: string; en: string }> = {
      top: { hi: 'प्रमुख खबर', en: 'Top Update' },
      jharkhand: { hi: 'झारखंड व क्षेत्रीय', en: 'Jharkhand & Regional' },
      india: { hi: 'भारत समाचार', en: 'India Desk' },
      world: { hi: 'अंतरराष्ट्रीय', en: 'World Desk' },
      sports: { hi: 'खेल समाचार', en: 'Sports Desk' },
      entertainment: { hi: 'कला व संस्कृति', en: 'Culture & Arts' },
      business: { hi: 'व्यापार व अर्थव्यवस्था', en: 'Business & Economy' },
      technology: { hi: 'टेक्नोलॉजी व डिजिटल', en: 'Tech & Digital' },
      health: { hi: 'स्वास्थ्य अपडेट', en: 'Health Update' },
      science: { hi: 'विज्ञान व अंतरिक्ष', en: 'Science & Space' },
    };
    const ms = Date.parse(publishedAt);
    const dateStamp = Number.isFinite(ms)
      ? new Date(ms).toLocaleString('en-IN', {
          day: 'numeric',
          month: 'short',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        })
      : 'Today';
    const label = catLabels[category]?.[lang] || (lang === 'hi' ? 'ताजा अपडेट' : 'Live Update');
    return lang === 'hi'
      ? `${label} · रिपोर्ट: ${source} (${dateStamp}) · पूरी खबर मूल स्रोत पर पढ़ें।`
      : `${label} · Reported by ${source} (${dateStamp}) · Read full story at original source.`;
  }

  function sanitizeGoogleNewsRssUrl(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return null;
      if (parsed.hostname.toLowerCase() !== 'news.google.com') return null;
      if (!parsed.pathname.startsWith('/rss')) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  function decodeXmlEntitiesDeep(input: string): string {
    let text = input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    for (let pass = 0; pass < 2; pass += 1) {
      text = text
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
          const code = parseInt(hex, 16);
          return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
            ? String.fromCodePoint(code)
            : '';
        })
        .replace(/&#(\d+);/g, (_m, dec) => {
          const code = Number(dec);
          return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
            ? String.fromCodePoint(code)
            : '';
        });
    }
    return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  async function fetchNewsFromLiveRss(
    category: ServerNewsCategory,
    lang: 'hi' | 'en',
    query: string,
    customRssUrl?: string | null
  ): Promise<ServerNewsArticle[]> {
    const hl = lang === 'hi' ? 'hi' : 'en-IN';
    const ceid = lang === 'hi' ? 'IN:hi' : 'IN:en';

    const topicQueryMap: Record<ServerNewsCategory, { hi: string; en: string }> = {
      top: { hi: '', en: '' },
      jharkhand: { hi: 'झारखंड रांची बिहार उत्तर प्रदेश समाचार', en: 'Jharkhand Ranchi Bihar UP news' },
      india: { hi: 'भारत समाचार ताजा खबर', en: 'India news latest' },
      world: { hi: 'विश्व समाचार अंतरराष्ट्रीय', en: 'World news latest' },
      sports: { hi: 'क्रिकेट खेल समाचार भारत', en: 'India cricket sports news' },
      entertainment: { hi: 'मनोरंजन कला संस्कृति समाचार', en: 'India culture arts news' },
      business: { hi: 'बिजनेस बाजार योजना समाचार', en: 'India business market economy' },
      technology: { hi: 'टेक्नोलॉजी डिजिटल मोबाइल एआई समाचार', en: 'Technology AI mobile digital India' },
      health: { hi: 'स्वास्थ्य मेडिकल समाचार भारत', en: 'Health wellness medical India' },
      science: { hi: 'विज्ञान इसरो अंतरिक्ष समाचार', en: 'Science ISRO space India' },
    };

    const feedUrl =
      customRssUrl ||
      (query || category !== 'top'
        ? `https://news.google.com/rss/search?q=${encodeURIComponent(
            query || topicQueryMap[category][lang]
          )}&hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`
        : `https://news.google.com/rss?hl=${encodeURIComponent(hl)}&gl=IN&ceid=${encodeURIComponent(ceid)}`);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(feedUrl, {
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml',
          'User-Agent': 'Mozilla/5.0 (compatible; DarshanDhanaNews/1.0)',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const xml = await resp.text();
      const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
      const articles: ServerNewsArticle[] = [];
      let match: RegExpExecArray | null = null;
      let idx = 0;

      while ((match = itemRegex.exec(xml)) !== null && articles.length < 24) {
        const block = match[1];
        // Strictly extract ONLY headline, link, pubDate, and source — ZERO article body & ZERO website photos!
        const rawTitle = (block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
        const rawLink = (block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '';
        const rawPubDate = (block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';
        const rawSource = (block.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '';

        const fullTitle = decodeXmlEntitiesDeep(rawTitle).slice(0, 220);
        const safeUrl = sanitizeHttpUrl(decodeXmlEntitiesDeep(rawLink).slice(0, 600));
        if (!fullTitle || !safeUrl) continue;

        let source = decodeXmlEntitiesDeep(rawSource).slice(0, 60);
        let cleanTitle = fullTitle;
        const sepIdx = fullTitle.lastIndexOf(' - ');
        if (sepIdx > 14) {
          const suffix = fullTitle.slice(sepIdx + 3).trim();
          if (!source && suffix) source = suffix.slice(0, 60);
          cleanTitle = fullTitle.slice(0, sepIdx).trim();
        }
        if (!source) source = 'News Desk';

        const publishedAt = decodeXmlEntitiesDeep(rawPubDate).slice(0, 60) || new Date().toISOString();
        const timeAgo = formatRelativeNewsTime(publishedAt);

        articles.push({
          id: `rss-${category}-${idx}-${Buffer.from(safeUrl).toString('base64url').slice(0, 12)}`,
          title: cleanTitle,
          description: formatOriginalFactBrief(category, lang, source, publishedAt),
          source,
          url: safeUrl,
          publishedAt,
          timeAgo,
          category,
        });
        idx += 1;
      }

      return articles;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  app.get('/api/news/live', async (req: Request, res: Response) => {
    try {
      const rawCategory =
        typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : 'top';
      const category: ServerNewsCategory = ALLOWED_NEWS_CATEGORIES.has(
        rawCategory as ServerNewsCategory
      )
        ? (rawCategory as ServerNewsCategory)
        : 'top';
      const lang: 'hi' | 'en' = req.query.lang === 'en' ? 'en' : 'hi';
      const query =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const rawRssUrl = typeof req.query.rssUrl === 'string' ? req.query.rssUrl.trim() : '';
      let customRssUrl: string | null = null;
      if (rawRssUrl) {
        customRssUrl = sanitizeGoogleNewsRssUrl(rawRssUrl);
        if (!customRssUrl) {
          res.status(400).json({ error: 'Only https://news.google.com/rss links are supported.' });
          return;
        }
      }
      const forceRefresh = req.query.force === '1';

      const cacheKey = `${category}:${lang}:${query.toLowerCase()}:${customRssUrl || ''}`;
      const cached = newsCache.get(cacheKey);

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          articles: cached.articles,
          provider: cached.provider,
          updatedAt: cached.updatedAt,
          category,
          lang,
          keyConfigured: false,
        });
        return;
      }

      // Always parse Google News RSS XML directly (free, keyless, clean headline/link/pubDate/source)
      const articles = await fetchNewsFromLiveRss(category, lang, query, customRssUrl);
      const provider: 'newsapi' | 'live-rss' = 'live-rss';

      const updatedAt = formatUpdatedTimeLabel();
      if (articles.length > 0) {
        if (newsCache.size >= 60) {
          const oldestKey = newsCache.keys().next().value;
          if (oldestKey) newsCache.delete(oldestKey);
        }
        newsCache.set(cacheKey, {
          expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
          articles,
          provider,
          updatedAt,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        articles,
        provider,
        updatedAt,
        category,
        lang,
        keyConfigured: false,
      });
    } catch (err) {
      console.error('Live news proxy failed:', err);
      res.status(500).json({ error: 'Unable to load live news right now' });
    }
  });

  // ============================================================================
  // COPYRIGHT-FREE GUARD — Shared Server-Side Filter for ALL Video Endpoints
  // Strictly enforces YouTube Creative Commons (videoLicense=creativeCommon /
  // sp=EgIwAQ==) and blocks commercial labels, studios, OTT, TV news & sports.
  // ============================================================================
  const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  const SERVER_COPYRIGHT_BLOCK_RE =
    /\b(t-?series|zee\s*music|sony\s*music|sony\s*sab|set\s*india|saregama|tips\s*(official|music|films)|wave\s*music|speed\s*records|yrf|yash\s*raj|dharma\s*productions?|red\s*chillies|hombale|mythri|maddock|shemaroo|eros\s*now|vevo|netflix|prime\s*video|hotstar|jio\s*cinema|disney\+|star\s*(sports|plus)|colors\s*tv|aaj\s*tak|abp\s*news|ndtv|zee\s*news|republic\s*(bharat|tv)|india\s*tv|news\s*18|tv9|icc\s*cricket|bcci|cricket\s*australia|sports\s*tak|ipl\s*(live|match|highlights)|bollywood|official\s*(trailer|teaser|music\s*video|video\s*song)|full\s*movie|warner\s*bros|universal\s*pictures|marvel\s*studios|paramount|arijit\s*singh|pawan\s*singh|khesari\s*lal|kishore\s*kumar|lata\s*mangeshkar|shreya\s*ghoshal|neha\s*kakkar|badshah|honey\s*singh|diljit\s*dosanjh)\b/i;

  function isServerVideoCopyrightSafe(title: string, channelName: string): boolean {
    return !SERVER_COPYRIGHT_BLOCK_RE.test(`${title} ${channelName}`);
  }

  function getYoutubeApiKey(): string {
    return (process.env.YOUTUBE_API_KEY || '').trim();
  }

  // Disabled copyrighted TV news video proxy (text headlines remain live on /api/news/live)
  app.get('/api/news/videos', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      videos: [],
      provider: 'copyright-free-disabled',
      updatedAt: 'Copyright-Free Mode',
      channel: 'all',
      keyConfigured: Boolean(getYoutubeApiKey()),
      notice: 'Copyrighted TV broadcast video clips have been removed for 100% copyright safety.',
    });
  });

  function collectYtVideoRenderers(
    node: unknown,
    out: Array<Record<string, unknown>>,
    limit = 24
  ): void {
    if (!node || out.length >= limit) return;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (out.length >= limit) break;
        collectYtVideoRenderers(item, out, limit);
      }
      return;
    }
    if (typeof node === 'object') {
      const rec = node as Record<string, unknown>;
      if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
        out.push(rec.videoRenderer as Record<string, unknown>);
        if (out.length >= limit) return;
      }
      for (const key of Object.keys(rec)) {
        if (out.length >= limit) break;
        if (key === 'videoRenderer') continue;
        collectYtVideoRenderers(rec[key], out, limit);
      }
    }
  }

  function extractYtRendererText(field: unknown): string {
    if (!field || typeof field !== 'object') return '';
    const rec = field as { simpleText?: string; runs?: Array<{ text?: string }> };
    if (typeof rec.simpleText === 'string') return rec.simpleText;
    if (Array.isArray(rec.runs)) {
      return rec.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('');
    }
    return '';
  }

  // ============================================================================
  // COPYRIGHT-FREE SONGS PROXY (/api/songs/search) — Strictly Creative Commons
  // ============================================================================
  type ServerSongMood =
    | 'trending'
    | 'bollywood'
    | 'bhojpuri'
    | 'bhakti'
    | 'punjabi'
    | 'romantic'
    | 'old'
    | 'lofi'
    | 'party';

  interface ServerSongItem {
    id: string;
    videoId: string;
    title: string;
    artist: string;
    thumbnail: string;
    publishedAt: string;
    timeAgo: string;
    durationLabel?: string;
    mood: ServerSongMood;
    watchUrl: string;
    license: 'creativeCommon';
  }

  const SONG_MOOD_QUERY_MAP: Record<ServerSongMood, string> = {
    trending: 'no copyright background music royalty free audio library creative commons',
    bollywood: 'indian flute sitar instrumental no copyright royalty free music',
    bhojpuri: 'indian folk dholak tabla acoustic no copyright royalty free music',
    bhakti: 'peaceful meditation flute devotional instrumental no copyright music',
    punjabi: 'upbeat energetic beat workout no copyright royalty free music',
    romantic: 'soft romantic piano acoustic guitar no copyright royalty free music',
    old: 'vintage classical acoustic instrumental no copyright public domain music',
    lofi: 'lofi chill beats study relax no copyright royalty free music',
    party: 'electronic dance vlog upbeat no copyright royalty free music',
  };

  const ALLOWED_SONG_MOODS = new Set<ServerSongMood>(
    Object.keys(SONG_MOOD_QUERY_MAP) as ServerSongMood[]
  );

  const songsCache = new Map<
    string,
    { expiresAt: number; songs: ServerSongItem[]; provider: 'youtube-api' | 'youtube-search' }
  >();

  async function fetchSongsViaYoutubeApiServer(
    searchQuery: string,
    mood: ServerSongMood,
    apiKey: string
  ): Promise<ServerSongItem[]> {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoCategoryId', '10');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('videoLicense', 'creativeCommon');
    url.searchParams.set('safeSearch', 'strict');
    url.searchParams.set('regionCode', 'IN');
    url.searchParams.set('maxResults', '20');
    url.searchParams.set('q', searchQuery);
    url.searchParams.set('key', apiKey);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!Array.isArray(data?.items)) return [];

      const items: ServerSongItem[] = [];
      for (const raw of data.items) {
        const videoId = String(raw?.id?.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
        const title = stripHtmlToPlainText(raw?.snippet?.title || '', 160);
        if (!title) continue;
        const artist =
          stripHtmlToPlainText(raw?.snippet?.channelTitle || 'Royalty Free Audio', 70) ||
          'Royalty Free Audio';
        if (!isServerVideoCopyrightSafe(title, artist)) continue;
        const publishedAt =
          typeof raw?.snippet?.publishedAt === 'string'
            ? raw.snippet.publishedAt
            : new Date().toISOString();
        const thumbRaw =
          raw?.snippet?.thumbnails?.high?.url ||
          raw?.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        items.push({
          id: `song-${videoId}`,
          videoId,
          title,
          artist,
          thumbnail:
            sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt,
          timeAgo: formatRelativeNewsTime(publishedAt),
          mood,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          license: 'creativeCommon',
        });
      }
      return items.slice(0, 18);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchSongsViaPublicYoutubeSearchServer(
    searchQuery: string,
    mood: ServerSongMood
  ): Promise<ServerSongItem[]> {
    const url = new URL('https://www.youtube.com/results');
    url.searchParams.set('search_query', searchQuery);
    url.searchParams.set('sp', 'EgIwAQ==');
    url.searchParams.set('hl', 'en');
    url.searchParams.set('gl', 'IN');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(url.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const html = await resp.text();
      const marker = 'var ytInitialData = ';
      const startIdx = html.indexOf(marker);
      if (startIdx < 0) return [];
      const jsonStart = startIdx + marker.length;
      const endIdx = html.indexOf(';</script>', jsonStart);
      if (endIdx < 0) return [];

      const parsed = JSON.parse(html.slice(jsonStart, endIdx));
      const renderers: Array<Record<string, unknown>> = [];
      collectYtVideoRenderers(parsed, renderers, 24);

      const items: ServerSongItem[] = [];
      const seen = new Set<string>();
      for (const vr of renderers) {
        const videoId = String(vr.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        const title = stripHtmlToPlainText(extractYtRendererText(vr.title), 160);
        if (!title) continue;
        const artist =
          stripHtmlToPlainText(
            extractYtRendererText(vr.ownerText) ||
              extractYtRendererText(vr.longBylineText) ||
              'Royalty Free Music',
            70
          ) || 'Royalty Free Music';
        if (!isServerVideoCopyrightSafe(title, artist)) continue;
        const durationLabel =
          stripHtmlToPlainText(extractYtRendererText(vr.lengthText), 16) || undefined;
        const timeAgo =
          stripHtmlToPlainText(extractYtRendererText(vr.publishedTimeText), 32) || 'CC Free';

        items.push({
          id: `song-${videoId}`,
          videoId,
          title,
          artist,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt: new Date().toISOString(),
          timeAgo,
          durationLabel,
          mood,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          license: 'creativeCommon',
        });
      }
      return items.slice(0, 18);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  const stockSongsCache = new Map<
    string,
    { expiresAt: number; songs: StockSongItem[]; provider: 'pixabay-live' | 'pixabay-curated' }
  >();

  app.get('/api/songs/search', async (req: Request, res: Response) => {
    try {
      const rawMood =
        typeof req.query.mood === 'string' ? req.query.mood.trim().toLowerCase() : 'trending';
      const mood = normalizeSongMood(rawMood);
      const userQuery =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const forceRefresh = req.query.force === '1';

      const cacheKey = `pxb:${mood}:${userQuery.toLowerCase()}`;
      const cached = stockSongsCache.get(cacheKey);

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          songs: cached.songs,
          provider: cached.provider,
          mood,
          query: userQuery,
          copyrightFreeOnly: true,
          watermarkFree: true,
          sources: ['pixabay'],
        });
        return;
      }

      const result = await fetchWatermarkFreeSongs({
        mood,
        query: userQuery,
        limit: 18,
      });

      if (result.songs.length > 0) {
        if (stockSongsCache.size >= 50) {
          const oldestKey = stockSongsCache.keys().next().value;
          if (oldestKey) stockSongsCache.delete(oldestKey);
        }
        stockSongsCache.set(cacheKey, {
          expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
          songs: result.songs,
          provider: result.provider,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        songs: result.songs,
        provider: result.provider,
        mood,
        query: userQuery,
        copyrightFreeOnly: true,
        watermarkFree: true,
        sources: ['pixabay'],
      });
    } catch (err) {
      console.error('Watermark-free songs proxy failed:', err);
      res.status(500).json({ error: 'Unable to load royalty-free music right now', songs: [] });
    }
  });

  // ============================================================================
  // COPYRIGHT-FREE YOUTUBE HOME SECTIONS PROXY (/api/youtube/sections)
  // Strictly Creative Commons (videoLicense=creativeCommon / sp=EgIwAQ==) ONLY
  // ============================================================================
  type ServerYtSectionId = 'shorts' | 'movie_trailers' | 'all_trailers' | 'shayari';

  interface ServerYtSectionItem {
    id: string;
    videoId: string;
    title: string;
    channelName: string;
    thumbnail: string;
    posterUrl: string;
    publishedAt: string;
    timeAgo: string;
    durationLabel?: string;
    section: ServerYtSectionId;
    subTag: string;
    watchUrl: string;
    license: 'creativeCommon';
  }

  const YT_SECTION_QUERIES: Record<ServerYtSectionId, Record<string, string>> = {
    shorts: {
      all: 'no copyright free stock nature travel vertical video creative commons',
      comedy: 'funny animals pets creative commons no copyright short video',
      dance: 'indian village folk culture festival creative commons no copyright video',
      motivation: 'motivational nature sunrise landscape creative commons no copyright',
      facts: 'amazing science space earth facts creative commons no copyright',
    },
    movie_trailers: {
      all: 'creative commons open movie animated short film 4k no copyright',
      bollywood: '4k cinematic drone india nature temple village no copyright footage',
      south: 'blender open movie 3d animation short film creative commons',
      hollywood: 'public domain classic cinema nature documentary 4k creative commons',
    },
    all_trailers: {
      all: '4k wildlife nature underwater space documentary creative commons no copyright',
      webseries: '4k wildlife forest animals birds no copyright stock footage',
      song: 'ocean coral reef sea animals underwater 4k no copyright footage',
      game: 'nasa space earth galaxies universe 4k public domain creative commons',
    },
    shayari: {
      all: 'hindi shayari poem poetry creative commons no copyright',
      love: 'romantic hindi kavita poetry creative commons no copyright',
      sad: 'emotional hindi poetry shayari creative commons no copyright',
      motivational: 'motivational hindi kavita zindagi shayari creative commons',
      kavita: 'hindi kavita literature poetry recitation creative commons',
    },
  };

  const ALLOWED_YT_SECTIONS = new Set<ServerYtSectionId>([
    'shorts',
    'movie_trailers',
    'all_trailers',
    'shayari',
  ]);

  const ytSectionCache = new Map<
    string,
    {
      expiresAt: number;
      items: ServerYtSectionItem[];
      provider: 'youtube-api' | 'youtube-search';
    }
  >();

  function inferSectionSubTag(section: ServerYtSectionId, sub: string, title: string): string {
    const lower = title.toLowerCase();
    if (section === 'all_trailers') {
      if (sub === 'webseries' || /wildlife|forest|animal|bird|lion|tiger/i.test(lower)) {
        return 'Wildlife CC';
      }
      if (sub === 'song' || /ocean|sea|underwater|coral|fish|whale/i.test(lower)) {
        return 'Ocean 4K CC';
      }
      if (sub === 'game' || /space|nasa|galaxy|planet|earth|universe/i.test(lower)) {
        return 'Space Free';
      }
      return 'Nature & Tech CC';
    }
    if (section === 'movie_trailers') {
      if (sub === 'south' || /blender|3d|animation|animated/i.test(lower)) {
        return 'Open Animation';
      }
      if (sub === 'bollywood' || /india|drone|village|nature/i.test(lower)) {
        return '4K Stock Film';
      }
      if (sub === 'hollywood' || /public domain|documentary/i.test(lower)) {
        return 'Public Domain';
      }
      return 'CC Short Film';
    }
    if (section === 'shayari') {
      if (sub === 'love' || /love|ishq|mohabbat|pyar|romantic/i.test(lower)) return 'Love Shayari CC';
      if (sub === 'sad' || /sad|dard|emotional/i.test(lower)) return 'Dard Shayari CC';
      if (sub === 'motivational' || /motivat|zindagi|safalta|inspire/i.test(lower)) {
        return 'Motivational CC';
      }
      if (sub === 'kavita' || /kavita|poem|poet|kavi/i.test(lower)) return 'Hindi Kavita CC';
      return 'Free Shayari';
    }
    return 'Free Stock Short';
  }

  async function fetchYtSectionViaApiServer(
    section: ServerYtSectionId,
    sub: string,
    query: string,
    apiKey: string
  ): Promise<ServerYtSectionItem[]> {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('videoLicense', 'creativeCommon');
    url.searchParams.set('safeSearch', 'strict');
    url.searchParams.set('regionCode', 'IN');
    url.searchParams.set('maxResults', '20');
    url.searchParams.set('q', query);
    if (section === 'shorts') {
      url.searchParams.set('videoDuration', 'short');
    }
    url.searchParams.set('key', apiKey);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!Array.isArray(data?.items)) return [];

      const out: ServerYtSectionItem[] = [];
      for (const raw of data.items) {
        const videoId = String(raw?.id?.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) continue;
        const title = stripHtmlToPlainText(raw?.snippet?.title || '', 165);
        if (!title) continue;
        const channelName =
          stripHtmlToPlainText(raw?.snippet?.channelTitle || 'Creative Commons', 64) ||
          'Creative Commons';
        if (!isServerVideoCopyrightSafe(title, channelName)) continue;
        const publishedAt =
          typeof raw?.snippet?.publishedAt === 'string'
            ? raw.snippet.publishedAt
            : new Date().toISOString();
        const thumbRaw =
          raw?.snippet?.thumbnails?.high?.url ||
          raw?.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        out.push({
          id: `${section}-${videoId}`,
          videoId,
          title,
          channelName,
          thumbnail:
            sanitizeHttpUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt,
          timeAgo: formatRelativeNewsTime(publishedAt),
          durationLabel: section === 'shorts' ? '0:59' : undefined,
          section,
          subTag: inferSectionSubTag(section, sub, title),
          watchUrl:
            section === 'shorts'
              ? `https://www.youtube.com/shorts/${videoId}`
              : `https://www.youtube.com/watch?v=${videoId}`,
          license: 'creativeCommon',
        });
      }
      return out.slice(0, 16);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchYtSectionViaPublicSearchServer(
    section: ServerYtSectionId,
    sub: string,
    query: string
  ): Promise<ServerYtSectionItem[]> {
    const url = new URL('https://www.youtube.com/results');
    url.searchParams.set('search_query', query);
    // sp=EgIwAQ== strictly restricts public YouTube search to Creative Commons videos
    url.searchParams.set('sp', 'EgIwAQ==');
    url.searchParams.set('hl', 'en');
    url.searchParams.set('gl', 'IN');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(url.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const html = await resp.text();
      const marker = 'var ytInitialData = ';
      const startIdx = html.indexOf(marker);
      if (startIdx < 0) return [];
      const jsonStart = startIdx + marker.length;
      const endIdx = html.indexOf(';</script>', jsonStart);
      if (endIdx < 0) return [];

      const parsed = JSON.parse(html.slice(jsonStart, endIdx));
      const renderers: Array<Record<string, unknown>> = [];
      collectYtVideoRenderers(parsed, renderers, 24);

      const out: ServerYtSectionItem[] = [];
      const seen = new Set<string>();
      for (const vr of renderers) {
        const videoId = String(vr.videoId || '').trim();
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        const title = stripHtmlToPlainText(extractYtRendererText(vr.title), 165);
        if (!title) continue;
        const channelName =
          stripHtmlToPlainText(
            extractYtRendererText(vr.ownerText) ||
              extractYtRendererText(vr.longBylineText) ||
              'Creative Commons',
            64
          ) || 'Creative Commons';
        if (!isServerVideoCopyrightSafe(title, channelName)) continue;
        const durationLabel =
          stripHtmlToPlainText(extractYtRendererText(vr.lengthText), 16) ||
          (section === 'shorts' ? '0:59' : undefined);
        const timeAgo =
          stripHtmlToPlainText(extractYtRendererText(vr.publishedTimeText), 32) || 'CC Free';

        out.push({
          id: `${section}-${videoId}`,
          videoId,
          title,
          channelName,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          posterUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt: new Date().toISOString(),
          timeAgo,
          durationLabel,
          section,
          subTag: inferSectionSubTag(section, sub, title),
          watchUrl:
            section === 'shorts'
              ? `https://www.youtube.com/shorts/${videoId}`
              : `https://www.youtube.com/watch?v=${videoId}`,
          license: 'creativeCommon',
        });
      }
      return out.slice(0, 16);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  const stockSectionCache = new Map<
    string,
    {
      expiresAt: number;
      items: StockSectionVideoItem[];
      provider: 'pixabay-live' | 'pixabay-curated';
    }
  >();

  app.get('/api/youtube/sections', async (req: Request, res: Response) => {
    try {
      const rawSection =
        typeof req.query.section === 'string'
          ? req.query.section.trim().toLowerCase()
          : 'shorts';
      const section: StockSectionId = ALLOWED_YT_SECTIONS.has(rawSection as ServerYtSectionId)
        ? (rawSection as StockSectionId)
        : 'shorts';
      const sub =
        typeof req.query.sub === 'string'
          ? req.query.sub.replace(/[^a-z0-9_-]/gi, '').trim().toLowerCase().slice(0, 30) || 'all'
          : 'all';
      const userQuery =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      const page =
        typeof req.query.page === 'string' && /^\d+$/.test(req.query.page)
          ? Math.max(1, Math.min(10, Number(req.query.page)))
          : 1;
      const forceRefresh = req.query.force === '1';

      const cacheKey = `pxb:${section}:${sub}:p${page}:${userQuery.toLowerCase()}`;
      const cached = stockSectionCache.get(cacheKey);

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          items: cached.items,
          section,
          sub,
          provider: cached.provider,
          copyrightFreeOnly: true,
          watermarkFree: true,
          sources: ['pixabay'],
        });
        return;
      }

      const result = await fetchWatermarkFreeSectionVideos({
        section,
        sub,
        query: userQuery,
        page,
        limit: 16,
      });

      if (result.items.length > 0) {
        if (stockSectionCache.size >= 80) {
          const oldestKey = stockSectionCache.keys().next().value;
          if (oldestKey) stockSectionCache.delete(oldestKey);
        }
        stockSectionCache.set(cacheKey, {
          expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
          items: result.items,
          provider: result.provider,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        items: result.items,
        section,
        sub,
        provider: result.provider,
        copyrightFreeOnly: true,
        watermarkFree: true,
        sources: ['pixabay'],
      });
    } catch (err) {
      console.error('Pixabay section proxy failed:', err);
      res.status(500).json({ error: 'Unable to load Pixabay videos right now', items: [] });
    }
  });

  // UNIVERSAL 100% PIXABAY-ONLY WATERMARK-FREE VIDEO SEARCH (/api/youtube/search?q=...)
  const stockSearchCache = new Map<
    string,
    {
      expiresAt: number;
      items: StockSectionVideoItem[];
      provider: 'pixabay-live' | 'pixabay-curated';
    }
  >();

  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    try {
      const q =
        typeof req.query.q === 'string'
          ? req.query.q.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 80)
          : '';
      if (!q) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          items: [],
          query: '',
          provider: 'none',
          copyrightFreeOnly: true,
          watermarkFree: true,
          sources: ['pixabay'],
        });
        return;
      }

      const cacheKey = `pxb:${q.toLowerCase()}`;
      const cached = stockSearchCache.get(cacheKey);

      if (cached && cached.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          items: cached.items,
          query: q,
          provider: cached.provider,
          copyrightFreeOnly: true,
          watermarkFree: true,
          sources: ['pixabay'],
        });
        return;
      }

      const result = await searchWatermarkFreeVideos(q, 16);

      if (result.items.length > 0) {
        if (stockSearchCache.size >= 80) {
          const oldest = stockSearchCache.keys().next().value;
          if (oldest) stockSearchCache.delete(oldest);
        }
        stockSearchCache.set(cacheKey, {
          expiresAt: Date.now() + 5 * 60 * 1000,
          items: result.items,
          provider: result.provider,
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        items: result.items,
        query: q,
        provider: result.provider,
        copyrightFreeOnly: true,
        watermarkFree: true,
        sources: ['pixabay'],
      });
    } catch (err) {
      console.error('Watermark-free video search failed:', err);
      res.status(500).json({ error: 'Unable to search watermark-free videos right now', items: [] });
    }
  });

  // ONE-TIME APP LOGIN / SIGNUP ACCOUNT PERSISTENCE (/api/accounts/*)

  app.get('/api/accounts/session', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const cookies = parseCookiesHeader(req.headers.cookie);
    const uidFromQuery = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
    const uid = uidFromQuery || cookies['dd_account_uid'] || '';
    if (!uid) {
      res.json({ account: null });
      return;
    }
    const accounts = readStoredAppAccounts();
    const matched = accounts.find((a) => a.uid === uid) || null;
    res.json({ account: matched });
  });

  app.post('/api/accounts/lookup', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawContact = String(req.body?.contact || '').trim().toLowerCase().slice(0, 120);
    if (!rawContact) {
      res.json({ exists: false });
      return;
    }
    const digits = rawContact.replace(/\D/g, '');
    const accounts = readStoredAppAccounts();
    const matched = accounts.find(
      (a) =>
        a.email.toLowerCase() === rawContact ||
        (digits.length >= 10 && (a.phone || '').replace(/\D/g, '') === digits)
    );
    if (!matched) {
      const isOwnerMail = rawContact === OWNER_ADMIN_EMAIL.toLowerCase();
      res.json({ exists: isOwnerMail, role: isOwnerMail ? 'owner' : 'public' });
      return;
    }
    const firstWord = (matched.name || 'Member').trim().split(/\s+/)[0] || 'Member';
    const maskedName =
      firstWord.length <= 2 ? `${firstWord[0]}*` : `${firstWord.slice(0, 2)}${'*'.repeat(Math.min(4, firstWord.length - 2))}`;
    res.json({
      exists: true,
      role: matched.role,
      method: matched.method,
      maskedName,
    });
  });

  app.post('/api/accounts/direct-signin', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawContact = String(req.body?.contact || '').trim().toLowerCase().slice(0, 120);
    const rawUid = String(req.body?.uid || '').trim().slice(0, 90);
    if (!rawContact && !rawUid) {
      res.status(400).json({ exists: false, error: 'Email, mobile number, or account ID required.' });
      return;
    }
    const digits = rawContact.replace(/\D/g, '');
    const accounts = readStoredAppAccounts();
    const existing = accounts.find(
      (a) =>
        (rawUid && a.uid === rawUid) ||
        (rawContact && a.email.toLowerCase() === rawContact) ||
        (digits.length >= 10 && (a.phone || '').replace(/\D/g, '') === digits)
    );

    if (!existing) {
      res.status(404).json({
        exists: false,
        error: 'Account not found yet — please complete 1-time Sign Up.',
      });
      return;
    }

    if (
      existing.role === 'owner' ||
      existing.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
    ) {
      res.status(403).json({
        exists: true,
        requiresOwnerVerification: true,
        error: 'Owner account requires Google Sign-In or Owner Lock PIN.',
      });
      return;
    }

    const nowMs = Date.now();
    const loginDateTime = formatLoginDateTimeLabel(nowMs);
    const updated: StoredAppAccount = {
      ...existing,
      completedAtMs: nowMs,
      loginDateTime,
    };

    const nextAccounts = [
      updated,
      ...accounts.filter((a) => a.uid !== updated.uid),
    ];
    writeStoredAppAccounts(nextAccounts);

    const isSecureReq =
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '').includes('https');
    const cookieParts = [
      `dd_account_uid=${encodeURIComponent(updated.uid)}`,
      'Path=/',
      'Max-Age=31536000',
      isSecureReq ? 'SameSite=None' : 'SameSite=Lax',
      ...(isSecureReq ? ['Secure'] : []),
    ];
    res.setHeader('Set-Cookie', cookieParts.join('; '));
    try {
      const act = recordTelemetryActivity({
        app: 'darshandhana',
        uid: updated.uid,
        userName: updated.name,
        userEmail: updated.email,
        actionType: 'direct_signin',
        summary: `Direct Sign In (Existing Account) at ${loginDateTime}`,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
    } catch {
      // ignore
    }
    res.json({ exists: true, account: updated });
  });

  app.post('/api/accounts/register', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body || {}) as Partial<StoredAppAccount>;
    const rawEmail = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const rawPhone = String(body.phone || '').trim().slice(0, 30);
    const rawName = String(body.name || '').trim().slice(0, 80);
    const rawRole: 'public' | 'owner' =
      body.role === 'owner' && rawEmail === OWNER_ADMIN_EMAIL.toLowerCase()
        ? 'owner'
        : 'public';
    const rawMethod: 'google' | 'signup' = body.method === 'google' ? 'google' : 'signup';

    if (!rawEmail && !rawPhone) {
      res.status(400).json({ error: 'Email or mobile number is required' });
      return;
    }

    const accounts = readStoredAppAccounts();
    const normalizedDigits = rawPhone.replace(/\D/g, '');
    const existing = accounts.find(
      (a) =>
        (rawEmail && a.email.toLowerCase() === rawEmail) ||
        (normalizedDigits.length >= 10 &&
          (a.phone || '').replace(/\D/g, '') === normalizedDigits)
    );

    const nowMs = Number(body.completedAtMs) || Date.now();
    const loginDateTime = formatLoginDateTimeLabel(nowMs);
    const permissionsSummary =
      rawRole === 'owner' ? DEFAULT_OWNER_PERMISSIONS_SUMMARY : DEFAULT_PUBLIC_PERMISSIONS_SUMMARY;

    const record: StoredAppAccount = existing
      ? {
          ...existing,
          name: rawName || existing.name,
          email: rawEmail || existing.email,
          ...(rawPhone || existing.phone ? { phone: rawPhone || existing.phone } : {}),
          role: rawRole === 'owner' ? 'owner' : existing.role,
          method: rawMethod,
          completedAtMs: nowMs,
          loginDateTime,
          acceptedRules: true,
          permissionsSummary,
        }
      : {
          uid:
            String(body.uid || '').trim().slice(0, 90) ||
            `dd-${rawRole}-${Date.now().toString(36)}`,
          name:
            rawName ||
            (rawEmail ? rawEmail.split('@')[0] : '') ||
            (normalizedDigits ? `Member ${normalizedDigits.slice(-4)}` : 'Member'),
          email: rawEmail || `user.${normalizedDigits}@darshandhana.app`,
          ...(rawPhone ? { phone: rawPhone } : {}),
          role: rawRole,
          method: rawMethod,
          completedAtMs: nowMs,
          loginDateTime,
          acceptedRules: true,
          permissionsSummary,
        };

    const nextAccounts = [
      record,
      ...accounts.filter((a) => a.uid !== record.uid),
    ];
    writeStoredAppAccounts(nextAccounts);

    const isSecureReq =
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '').includes('https');
    const cookieParts = [
      `dd_account_uid=${encodeURIComponent(record.uid)}`,
      'Path=/',
      'Max-Age=31536000',
      isSecureReq ? 'SameSite=None' : 'SameSite=Lax',
      ...(isSecureReq ? ['Secure'] : []),
    ];
    res.setHeader('Set-Cookie', cookieParts.join('; '));
    try {
      const act = recordTelemetryActivity({
        app: 'darshandhana',
        uid: record.uid,
        userName: record.name,
        userEmail: record.email,
        actionType: existing ? 'direct_signin' : 'signup',
        summary: `${existing ? 'Direct Sign In' : 'New Sign Up'} via ${record.method === 'google' ? 'Google' : 'App Account'} (${record.role}) at ${loginDateTime}`,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
    } catch {
      // ignore
    }
    res.json({ account: record, wasExisting: Boolean(existing) });
  });

  app.post('/api/accounts/logout', (_req: Request, res: Response) => {
    res.setHeader('Set-Cookie', 'dd_account_uid=; Path=/; Max-Age=0');
    res.json({ ok: true });
  });

  // ============================================================================
  // OWNER SESSION & MULTI-APP SECTION-WISE TELEMETRY (1 · 2 · 3)
  // ============================================================================
  app.post('/api/owner/session', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const verifiedFb = await verifyFirebaseIdTokenFromRequest(req);
    const emailInput = String(req.body?.email || '').trim().toLowerCase();
    const pinInput = String(req.body?.pin || '').trim();
    const expectedPin = readStoredOwnerPin();

    const pinValid = Boolean(pinInput && pinInput === expectedPin);
    const emailMatchesOwner =
      (verifiedFb?.isAdmin && verifiedFb.email === OWNER_ADMIN_EMAIL.toLowerCase()) ||
      (emailInput === OWNER_ADMIN_EMAIL.toLowerCase() && pinValid);

    if (!emailMatchesOwner) {
      res.status(403).json({ error: 'Owner verification failed (invalid email or Lock PIN).' });
      return;
    }

    const token = signOwnerSessionToken(OWNER_ADMIN_EMAIL);
    const isSecureReq =
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '').includes('https');
    const cookieParts = [
      `dd_owner_token=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      'Max-Age=43200',
      isSecureReq ? 'SameSite=None' : 'SameSite=Lax',
      ...(isSecureReq ? ['Secure'] : []),
    ];
    res.setHeader('Set-Cookie', cookieParts.join('; '));
    res.json({ ok: true, token });
  });

  app.post('/api/owner/pin', async (req: Request, res: Response) => {
    const owner = await verifyOwnerAccess(req);
    if (!owner) {
      res.status(403).json({ error: 'Owner authentication required.' });
      return;
    }
    const clean = String(req.body?.pin || '').replace(/\D/g, '').slice(0, 6);
    if (clean.length < 4) {
      res.status(400).json({ error: 'PIN must be 4-6 digits.' });
      return;
    }
    writeStoredOwnerPin(clean);
    res.json({ ok: true });
  });

  app.post('/api/telemetry/heartbeat', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const sessionId = String(req.body?.sessionId || '').trim().slice(0, 96);
      if (!sessionId) {
        res.status(400).json({ error: 'Missing sessionId' });
        return;
      }
      const verified = await verifySamvadRequestUser(req);
      const accounts = readStoredAppAccounts();
      const matchedAcct = verified ? accounts.find((a) => a.uid === verified.uid) : undefined;

      const resolvedUid = verified?.uid || `guest-${sessionId.slice(0, 12)}`;
      const resolvedName =
        verified?.name ||
        String(req.body?.name || '').trim().slice(0, 80) ||
        'Visitor';
      const resolvedEmail = (
        verified?.email ||
        matchedAcct?.email ||
        (typeof req.body?.email === 'string' ? req.body.email.trim() : '') ||
        `guest.${sessionId.slice(0, 8)}@visitor.local`
      )
        .toLowerCase()
        .slice(0, 120);
      const resolvedPhone = verified?.phoneDigits || matchedAcct?.phone;
      const resolvedRole: 'public' | 'owner' =
        verified?.isAdmin || matchedAcct?.role === 'owner' ? 'owner' : 'public';

      const currentApp = normalizeAppSectionKey(req.body?.currentApp);
      const currentTab = String(req.body?.currentTab || currentApp).trim().slice(0, 40);
      const now = Date.now();

      const state = readTelemetryState();
      const idx = state.sessions.findIndex((s) => s.sessionId === sessionId);
      let shouldRecordEntry = false;
      let actionLabel = 'entered_app';

      if (idx === -1) {
        const session: StoredTelemetrySession = {
          sessionId,
          uid: resolvedUid,
          name: resolvedName,
          email: resolvedEmail,
          ...(resolvedPhone ? { phone: resolvedPhone } : {}),
          role: resolvedRole,
          currentApp,
          currentTab,
          appsVisited: [currentApp],
          entryAtMs: now,
          lastSeenAtMs: now,
          loginDateTime: matchedAcct?.loginDateTime || formatLoginDateTimeLabel(now),
          acceptedRules: matchedAcct?.acceptedRules ?? true,
          permissionsSummary:
            matchedAcct?.permissionsSummary ||
            (resolvedRole === 'owner'
              ? DEFAULT_OWNER_PERMISSIONS_SUMMARY
              : DEFAULT_PUBLIC_PERMISSIONS_SUMMARY),
        };
        state.sessions = [session, ...state.sessions].slice(0, 300);
        shouldRecordEntry = true;
        actionLabel = 'entered_app';
      } else {
        const prev = state.sessions[idx];
        const prevApp = prev.currentApp;
        const appChanged = prevApp !== currentApp;
        const wasOffline = Boolean(prev.leftAtMs) || now - prev.lastSeenAtMs > 120_000;
        const nextVisited = Array.from(new Set<AppSectionKey>([...(prev.appsVisited || []), currentApp]));
        state.sessions[idx] = {
          ...prev,
          uid: verified ? resolvedUid : prev.uid,
          name: verified ? resolvedName : prev.name || resolvedName,
          email: verified ? resolvedEmail : prev.email || resolvedEmail,
          ...(resolvedPhone ? { phone: resolvedPhone } : {}),
          role: resolvedRole === 'owner' ? 'owner' : prev.role,
          currentApp,
          currentTab,
          appsVisited: nextVisited,
          entryAtMs: prev.entryAtMs || now,
          lastSeenAtMs: now,
          leftAtMs: undefined,
          loginDateTime:
            prev.loginDateTime || matchedAcct?.loginDateTime || formatLoginDateTimeLabel(prev.entryAtMs || now),
          acceptedRules: matchedAcct?.acceptedRules ?? prev.acceptedRules ?? true,
          permissionsSummary:
            matchedAcct?.permissionsSummary ||
            prev.permissionsSummary ||
            (resolvedRole === 'owner'
              ? DEFAULT_OWNER_PERMISSIONS_SUMMARY
              : DEFAULT_PUBLIC_PERMISSIONS_SUMMARY),
        };
        if (appChanged || wasOffline) {
          shouldRecordEntry = true;
          actionLabel = appChanged ? 'switched_app' : 'entered_app';
        }
      }

      let recordedActivity: StoredTelemetryActivity | null = null;
      if (shouldRecordEntry) {
        const appDisplayName =
          currentApp === 'vajrasetu'
            ? '3 · VajraSetu'
            : currentApp === 'samvad'
              ? '2 · DarshanSamvad'
              : '1 · DarshanDhana';
        recordedActivity = {
          id: `act-${now}-${Math.random().toString(36).slice(2, 6)}`,
          app: currentApp,
          uid: resolvedUid,
          userName: resolvedName,
          userEmail: resolvedEmail,
          actionType: actionLabel,
          summary:
            actionLabel === 'switched_app'
              ? `Entered ${appDisplayName} (${currentTab})`
              : `Opened ${appDisplayName}`,
          createdAt: new Date(now).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          createdAtMs: now,
        };
        state.activities = [recordedActivity, ...state.activities].slice(0, 500);
      }

      writeTelemetryState(state);
      if (recordedActivity) {
        broadcastSamvadEvent({
          type: 'activity',
          activity: sanitizeActivityForPublicWs(recordedActivity),
        });
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Telemetry heartbeat failed' });
    }
  });

  app.post('/api/telemetry/leave', (req: Request, res: Response) => {
    try {
      const sessionId = String(req.body?.sessionId || req.query?.sessionId || '').trim().slice(0, 96);
      if (!sessionId) {
        res.json({ ok: true });
        return;
      }
      const state = readTelemetryState();
      const idx = state.sessions.findIndex((s) => s.sessionId === sessionId);
      if (idx >= 0) {
        const now = Date.now();
        state.sessions[idx] = {
          ...state.sessions[idx],
          lastSeenAtMs: now,
          leftAtMs: now,
        };
        writeTelemetryState(state);
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  app.post('/api/telemetry/event', async (req: Request, res: Response) => {
    try {
      const verified = await verifySamvadRequestUser(req);
      const accounts = readStoredAppAccounts();
      const matched = verified ? accounts.find((a) => a.uid === verified.uid) : undefined;
      const appKey = normalizeAppSectionKey(req.body?.app);
      const summary = String(req.body?.summary || '').trim().slice(0, 220);
      if (!summary) {
        res.status(400).json({ error: 'Missing activity summary' });
        return;
      }
      const uid = verified?.uid || String(req.body?.uid || 'guest').slice(0, 96);
      const userName = verified?.name || String(req.body?.userName || 'Member').slice(0, 80);
      const userEmail = (
        verified?.email ||
        matched?.email ||
        String(req.body?.userEmail || 'guest@darshandhana.app')
      )
        .trim()
        .toLowerCase()
        .slice(0, 120);

      const act = recordTelemetryActivity({
        app: appKey,
        uid,
        userName,
        userEmail,
        actionType: String(req.body?.actionType || 'activity').slice(0, 48),
        summary,
        channelId: req.body?.channelId ? String(req.body.channelId).slice(0, 100) : undefined,
        channelName: req.body?.channelName ? String(req.body.channelName).slice(0, 100) : undefined,
        channelHandle: req.body?.channelHandle ? String(req.body.channelHandle).slice(0, 60) : undefined,
        mediaUrl: req.body?.mediaUrl ? String(req.body.mediaUrl).slice(0, 1000) : undefined,
        mediaType: req.body?.mediaType,
      });
      broadcastSamvadEvent({ type: 'activity', activity: sanitizeActivityForPublicWs(act) });
      res.json({ ok: true, activity: sanitizeActivityForPublicWs(act) });
    } catch {
      res.status(500).json({ error: 'Event telemetry failed' });
    }
  });

  app.get('/api/owner/telemetry', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const owner = await verifyOwnerAccess(req);
    if (!owner) {
      res.status(403).json({ error: 'Owner authentication required for section telemetry.' });
      return;
    }

    const appFilter =
      req.query.app === 'darshandhana' ||
      req.query.app === 'samvad' ||
      req.query.app === 'vajrasetu'
        ? (req.query.app as AppSectionKey)
        : null;

    const state = readTelemetryState();
    const accounts = readStoredAppAccounts();
    const vajraData = readVajraChannelsState();
    const samvadData = readSamvadState();
    const now = Date.now();

    const sessions = state.sessions
      .filter((s) => !appFilter || s.currentApp === appFilter || (s.appsVisited || []).includes(appFilter))
      .map((s) => {
        const acct = accounts.find((a) => a.uid === s.uid);
        const endMs = s.leftAtMs || s.lastSeenAtMs || s.entryAtMs;
        const isOnline = !s.leftAtMs && now - s.lastSeenAtMs < 65_000;
        const resolvedRole = acct?.role || s.role;
        return {
          ...s,
          email: acct?.email || s.email,
          name: acct?.name || s.name,
          isOnline,
          activeDurationMs: Math.max(0, endMs - s.entryAtMs),
          loginDateTime:
            acct?.loginDateTime || s.loginDateTime || formatLoginDateTimeLabel(s.entryAtMs),
          acceptedRules: acct?.acceptedRules ?? s.acceptedRules ?? true,
          permissionsSummary:
            acct?.permissionsSummary ||
            s.permissionsSummary ||
            (resolvedRole === 'owner'
              ? DEFAULT_OWNER_PERMISSIONS_SUMMARY
              : DEFAULT_PUBLIC_PERMISSIONS_SUMMARY),
        };
      })
      .sort((a, b) => b.lastSeenAtMs - a.lastSeenAtMs);

    const activities = state.activities
      .filter((a) => !appFilter || a.app === appFilter)
      .map((a) => {
        const acct = accounts.find((ac) => ac.uid === a.uid);
        return {
          ...a,
          userEmail: acct?.email || a.userEmail,
          userName: acct?.name || a.userName,
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);

    const enrichedAccounts = accounts.slice(0, 150).map((a) => ({
      ...a,
      loginDateTime: a.loginDateTime || formatLoginDateTimeLabel(a.completedAtMs || now),
      acceptedRules: a.acceptedRules ?? true,
      permissionsSummary:
        a.permissionsSummary ||
        (a.role === 'owner'
          ? DEFAULT_OWNER_PERMISSIONS_SUMMARY
          : DEFAULT_PUBLIC_PERMISSIONS_SUMMARY),
    }));

    res.json({
      serverNowMs: now,
      accountsCount: accounts.length,
      accounts: enrichedAccounts,
      sessions,
      activities,
      vajraChannels: vajraData.channels,
      vajraPosts: vajraData.posts.slice(0, 200),
      samvadCirclesCount: samvadData.circles.length,
      samvadMessagesCount: samvadData.messages.length,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DarshanDhana server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
