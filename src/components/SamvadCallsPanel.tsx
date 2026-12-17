import {
  Check,
  Clock,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppLanguage } from '../context/LanguageContext';
import { auth } from '../firebase';
import { sendSystemNotification } from '../services/pushNotifications';
import { SamvadContactItem } from '../types';
import { getAppShareUrl } from '../utils/appShare';

export interface SamvadCallCircleRef {
  id: string;
  name: string;
  nameHi?: string;
  isPrivate?: boolean;
  accentColor: string;
}

export interface SamvadCallParticipant {
  uid: string;
  name: string;
  handle: string;
  joinedAtMs: number;
  micMuted: boolean;
  videoOff: boolean;
}

export interface SamvadCallSession {
  id: string;
  roomCode: string;
  circleId: string;
  circleName: string;
  targetName?: string;
  targetPhone?: string;
  targetPhoneDigits?: string;
  receiverOnline?: boolean;
  callType: 'audio' | 'video';
  hostUid: string;
  hostName: string;
  hostHandle: string;
  participants: SamvadCallParticipant[];
  status: 'ringing' | 'active' | 'ended';
  createdAtMs: number;
  createdAtLabel: string;
  updatedAtMs: number;
}

export interface CallLaunchRequest {
  seq: number;
  callType: 'audio' | 'video';
  circleId: string;
  circleName: string;
  targetName?: string;
  targetPhone?: string;
}

export interface CallJoinRequest {
  seq: number;
  callId?: string;
  roomCode?: string;
  callType?: 'audio' | 'video';
}

interface SamvadCallHistoryItem {
  id: string;
  roomCode: string;
  circleId: string;
  circleName: string;
  callType: 'audio' | 'video';
  peerName: string;
  targetPhone?: string;
  direction: 'outgoing' | 'incoming' | 'missed';
  durationSec: number;
  timestampLabel: string;
  createdAtMs: number;
}

interface SignalPacket {
  id: string;
  callId: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  signalType: 'offer' | 'answer' | 'ice';
  payload: unknown;
  ts: number;
}

interface SamvadCallsPanelProps {
  visible: boolean;
  isVerifiedMember: boolean;
  isBannedUser: boolean;
  myUid: string;
  myName: string;
  myHandle: string;
  circles: SamvadCallCircleRef[];
  savedContacts?: SamvadContactItem[];
  notificationsEnabled: boolean;
  pendingLaunch: CallLaunchRequest | null;
  pendingJoinCall?: CallJoinRequest | null;
  onSignIn: () => void;
  onOpenContacts?: () => void;
  onToast: (msg: string) => void;
}

const CALL_HISTORY_KEY = 'darshandhana_samvad_call_history_v1';
const MY_PHONE_STORAGE_KEY = 'darshandhana_samvad_my_phone_v1';
const COMPLETED_AUTH_KEY = 'darshandhana_completed_auth_v1';

interface StoredAccountIdentity {
  uid: string;
  name: string;
  email: string;
  phone?: string;
}

function loadCompletedAccountIdentity(): StoredAccountIdentity | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(COMPLETED_AUTH_KEY) ||
      window.sessionStorage.getItem(COMPLETED_AUTH_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredAccountIdentity;
      if (parsed?.uid && parsed?.email) return parsed;
    }
    const match = document.cookie.match(/(?:^|;\s*)dd_verified_profile=([^;]+)/);
    if (match?.[1]) {
      const parsed = JSON.parse(decodeURIComponent(match[1])) as StoredAccountIdentity;
      if (parsed?.uid && parsed?.email) return parsed;
    }
  } catch {
    // ignore storage restrictions
  }
  return null;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function loadCallHistory(): SamvadCallHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CALL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SamvadCallHistoryItem[]).slice(0, 30) : [];
  } catch {
    return [];
  }
}

function saveCallHistory(list: SamvadCallHistoryItem[]): void {
  try {
    window.localStorage.setItem(CALL_HISTORY_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore storage limits
  }
}

function loadMyStoredPhone(): { phone: string; digits: string } {
  if (typeof window === 'undefined') return { phone: '', digits: '' };
  try {
    const raw = window.localStorage.getItem(MY_PHONE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { phone?: string; digits?: string };
      if (typeof parsed?.phone === 'string' && parsed.phone.trim()) {
        return {
          phone: parsed.phone,
          digits: typeof parsed?.digits === 'string' ? parsed.digits : parsed.phone.replace(/\D/g, ''),
        };
      }
    }
    const acct = loadCompletedAccountIdentity();
    if (acct?.phone) {
      const digits = acct.phone.replace(/\D/g, '');
      if (digits.length >= 10) {
        return { phone: acct.phone, digits };
      }
    }
    return { phone: '', digits: '' };
  } catch {
    return { phone: '', digits: '' };
  }
}

function saveMyStoredPhone(phone: string, digits: string): void {
  try {
    window.localStorage.setItem(MY_PHONE_STORAGE_KEY, JSON.stringify({ phone, digits }));
  } catch {
    // ignore storage limits
  }
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function phoneDigitsMatch(a?: string, b?: string): boolean {
  const da = (a || '').replace(/\D/g, '');
  const db = (b || '').replace(/\D/g, '');
  if (!da || !db) return false;
  if (da === db) return true;
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  return false;
}

// 100% Copyright-Free Synthetic Web Audio API Ringtone & Dial Tone (Zero External Audio Files)
function playSyntheticRingBurst(kind: 'ringing' | 'incoming' | 'ended'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      kind === 'incoming'
        ? [587.33, 739.99, 880]
        : kind === 'ended'
          ? [440, 349.23]
          : [440, 554.37];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.065, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.24);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 850);
  } catch {
    // ignore audio block
  }
}

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers['X-Firebase-Auth'] = token;
    }
  } catch {
    // ignore
  }
  const acct = loadCompletedAccountIdentity();
  if (acct?.uid) {
    headers['X-App-Account-Uid'] = acct.uid;
    headers['X-App-Account-Name'] = acct.name || 'Darshan Member';
    headers['X-App-Account-Email'] = acct.email || '';
  }
  return headers;
}

export function SamvadCallsPanel({
  visible,
  isVerifiedMember,
  isBannedUser,
  myUid,
  myName,
  myHandle,
  circles,
  savedContacts = [],
  notificationsEnabled,
  pendingLaunch,
  pendingJoinCall,
  onSignIn,
  onOpenContacts,
  onToast,
}: SamvadCallsPanelProps) {
  const { lang, t } = useAppLanguage();
  const accountIdentity = useMemo(() => loadCompletedAccountIdentity(), []);
  const effectiveUid = myUid || accountIdentity?.uid || '';
  const effectiveName =
    (myName && myName !== 'दर्शन मित्र' && myName !== 'Darshan Mitra' ? myName : '') ||
    accountIdentity?.name ||
    myName;
  const canPlaceServerCalls = Boolean(isVerifiedMember || effectiveUid);

  const [activeCalls, setActiveCalls] = useState<SamvadCallSession[]>([]);
  const [currentCall, setCurrentCall] = useState<SamvadCallSession | null>(null);
  const [callHistory, setCallHistory] = useState<SamvadCallHistoryItem[]>(() => loadCallHistory());
  const [selectedCircleId, setSelectedCircleId] = useState<string>(
    circles[0]?.id || 'direct-samvad-call'
  );
  const [busyStarting, setBusyStarting] = useState(false);

  // Direct Number Dialer & Contact Search
  const [dialPhoneInput, setDialPhoneInput] = useState('');
  const [contactFilter, setContactFilter] = useState('');

  // Optional Personal Calling Number Sync (so incoming direct calls ring on this device)
  const initialPhone = loadMyStoredPhone();
  const [myPhoneDisplay, setMyPhoneDisplay] = useState<string>(initialPhone.phone);
  const [myPhoneDigits, setMyPhoneDigits] = useState<string>(initialPhone.digits);
  const [editingMyPhone, setEditingMyPhone] = useState(false);
  const [myPhoneDraft, setMyPhoneDraft] = useState<string>(initialPhone.phone);
  const [savingMyPhone, setSavingMyPhone] = useState(false);

  // Active WebRTC Media State
  const [micMuted, setMicMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [callMinimized, setCallMinimized] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [peerConnected, setPeerConnected] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [dismissedIncomingIds, setDismissedIncomingIds] = useState<string[]>([]);
  const [callBridgePrompt, setCallBridgePrompt] = useState<{
    targetName: string;
    targetPhone: string;
    callType: 'audio' | 'video';
    reason: string;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentCallRef = useRef<SamvadCallSession | null>(null);
  const lastSignalTsRef = useRef<number>(0);
  const processedSignalIdsRef = useRef<Set<string>>(new Set());
  const announcedCallIdsRef = useRef<Set<string>>(new Set());
  const handledLaunchSeqRef = useRef<number>(0);
  const handledJoinSeqRef = useRef<number>(0);
  const remotePeerUidRef = useRef<string>('');
  const callStartedAtMsRef = useRef<number>(0);
  const syncSeqRef = useRef<number>(0);
  const missingSyncCountRef = useRef<number>(0);

  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const tRef = useRef(t);
  tRef.current = t;
  const myUidRef = useRef(effectiveUid);
  myUidRef.current = effectiveUid;
  const notifEnabledRef = useRef(notificationsEnabled);
  notifEnabledRef.current = notificationsEnabled;
  const myPhoneDigitsRef = useRef(myPhoneDigits);
  myPhoneDigitsRef.current = myPhoneDigits;

  useEffect(() => {
    currentCallRef.current = currentCall;
  }, [currentCall]);

  useEffect(() => {
    if (!circles.some((c) => c.id === selectedCircleId) && circles[0]) {
      setSelectedCircleId(circles[0].id);
    }
  }, [circles, selectedCircleId]);

  // Sync user's registered calling number from backend or signup profile when signed in
  useEffect(() => {
    if (!canPlaceServerCalls) return;
    let active = true;
    void (async () => {
      try {
        const headers = await buildAuthHeaders();
        const res = await fetch('/api/samvad/my-phone', { headers });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { ok?: boolean; phone?: string; digits?: string };
        if (data.phone) {
          setMyPhoneDisplay(data.phone);
          setMyPhoneDigits(data.digits || '');
          setMyPhoneDraft(data.phone);
          saveMyStoredPhone(data.phone, data.digits || '');
        } else if (accountIdentity?.phone) {
          const digits = accountIdentity.phone.replace(/\D/g, '');
          if (digits.length >= 10) {
            saveMyStoredPhone(accountIdentity.phone, digits);
            await fetch('/api/samvad/my-phone', {
              method: 'POST',
              headers,
              body: JSON.stringify({ phone: accountIdentity.phone }),
            }).catch(() => {});
          }
        }
      } catch {
        // ignore offline
      }
    })();
    return () => {
      active = false;
    };
  }, [accountIdentity?.phone, canPlaceServerCalls]);

  const handleSaveMyPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = myPhoneDraft.replace(/[^\d+\s()-]/g, '').trim();
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length > 0 && (digits.length < 7 || digits.length > 15)) {
      onToast(t('सही मोबाइल नंबर (7–15 अंक) डालें।', 'Enter a valid mobile number (7–15 digits).'));
      return;
    }
    setSavingMyPhone(true);
    try {
      saveMyStoredPhone(cleaned, digits);
      setMyPhoneDisplay(cleaned);
      setMyPhoneDigits(digits);

      if (canPlaceServerCalls) {
        const headers = await buildAuthHeaders();
        await fetch('/api/samvad/my-phone', {
          method: 'POST',
          headers,
          body: JSON.stringify({ phone: cleaned }),
        }).catch(() => {});
      }
      setEditingMyPhone(false);
      onToast(
        digits
          ? t(
              `आपका कॉलिंग नंबर ${cleaned} सेव हो गया — डायरेक्ट इनकमिंग कॉल्स अब यहाँ बजेंगी।`,
              `Your calling number ${cleaned} is saved — direct incoming calls will ring here.`
            )
          : t('कॉलिंग नंबर हटाया गया।', 'Calling number cleared.')
      );
    } finally {
      setSavingMyPhone(false);
    }
  };

  const recordHistory = useCallback(
    (
      session: SamvadCallSession,
      direction: 'outgoing' | 'incoming' | 'missed',
      durationSec: number
    ) => {
      const peer =
        session.targetName ||
        session.participants.find((p) => p.uid !== myUid)?.name ||
        (session.hostUid === myUid ? session.circleName : session.hostName);
      const entry: SamvadCallHistoryItem = {
        id: `${session.id}-${Date.now()}`,
        roomCode: session.roomCode,
        circleId: session.circleId,
        circleName: session.circleName,
        callType: session.callType,
        peerName: peer,
        ...(session.targetPhone ? { targetPhone: session.targetPhone } : {}),
        direction,
        durationSec,
        timestampLabel: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: Date.now(),
      };
      setCallHistory((prev) => {
        const next = [
          entry,
          ...prev.filter((h) => h.roomCode !== session.roomCode || Date.now() - h.createdAtMs > 10_000),
        ].slice(0, 30);
        saveCallHistory(next);
        return next;
      });
    },
    [myUid]
  );

  const stopLocalAndPeerMedia = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    remotePeerUidRef.current = '';
    callStartedAtMsRef.current = 0;
    missingSyncCountRef.current = 0;
    setPeerConnected(false);
    setMediaNotice(null);
  }, []);

  const sendSignalPacket = useCallback(
    async (
      callId: string,
      toUid: string,
      signalType: 'offer' | 'answer' | 'ice',
      payload: unknown
    ) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'call:signal',
            callId,
            toUid,
            signalType,
            payload,
          })
        );
        return;
      }
      try {
        const headers = await buildAuthHeaders();
        await fetch(`/api/samvad/calls/${encodeURIComponent(callId)}/signal`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ toUid, signalType, payload }),
        });
      } catch {
        // ignore transient relay errors
      }
    },
    []
  );

  const attachStreamsToElements = useCallback(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
      remoteAudioRef.current.volume = speakerOn ? 1 : 0.25;
    }
  }, [speakerOn]);

  useEffect(() => {
    attachStreamsToElements();
  }, [currentCall, callMinimized, videoOff, peerConnected, speakerOn, attachStreamsToElements]);

  const initPeerConnection = useCallback(
    (callId: string, targetUid: string) => {
      if (pcRef.current) return pcRef.current;
      const pc = new RTCPeerConnection(ICE_SERVERS);
      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remoteStream.addTrack(track);
        });
        if (event.track) {
          remoteStream.addTrack(event.track);
        }
        setPeerConnected(true);
        attachStreamsToElements();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignalPacket(callId, targetUid, 'ice', event.candidate.toJSON());
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setPeerConnected(true);
        } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          setPeerConnected(false);
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [attachStreamsToElements, sendSignalPacket]
  );

  const handleIncomingSignal = useCallback(
    async (sig: SignalPacket) => {
      const active = currentCallRef.current;
      if (!active || sig.callId !== active.id || sig.fromUid === effectiveUid) return;
      if (processedSignalIdsRef.current.has(sig.id)) return;
      processedSignalIdsRef.current.add(sig.id);
      if (sig.ts > lastSignalTsRef.current) {
        lastSignalTsRef.current = sig.ts;
      }

      const pc = initPeerConnection(active.id, sig.fromUid);
      remotePeerUidRef.current = sig.fromUid;

      try {
        if (sig.signalType === 'offer') {
          await pc.setRemoteDescription(
            new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
          );
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignalPacket(active.id, sig.fromUid, 'answer', answer);
        } else if (sig.signalType === 'answer') {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(
              new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
            );
          }
        } else if (sig.signalType === 'ice') {
          await pc.addIceCandidate(new RTCIceCandidate(sig.payload as RTCIceCandidateInit));
        }
      } catch {
        // ignore transient WebRTC state race
      }
    },
    [effectiveUid, initPeerConnection, sendSignalPacket]
  );

  // Trigger WebRTC offer when a 2nd participant picks up the direct call
  useEffect(() => {
    if (!currentCall || !effectiveUid) return;
    const other = currentCall.participants.find((p) => p.uid !== effectiveUid);
    if (!other) return;
    if (remotePeerUidRef.current === other.uid && pcRef.current) return;

    remotePeerUidRef.current = other.uid;
    const isCallerInitiator = effectiveUid < other.uid || currentCall.hostUid === effectiveUid;
    const pc = initPeerConnection(currentCall.id, other.uid);

    if (isCallerInitiator && pc.signalingState === 'stable') {
      void (async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendSignalPacket(currentCall.id, other.uid, 'offer', offer);
        } catch {
          // ignore
        }
      })();
    }
  }, [currentCall, effectiveUid, initPeerConnection, sendSignalPacket]);

  // Call duration timer
  useEffect(() => {
    if (!currentCall) {
      setElapsedSec(0);
      return;
    }
    if (!callStartedAtMsRef.current) {
      callStartedAtMsRef.current = Date.now();
    }
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - callStartedAtMsRef.current) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [currentCall]);

  // Subtle copyright-free synthetic ringback every 4s while outgoing call is ringing
  useEffect(() => {
    if (!currentCall || peerConnected || currentCall.participants.length >= 2) return;
    const timer = window.setInterval(() => {
      playSyntheticRingBurst('ringing');
    }, 4200);
    return () => window.clearInterval(timer);
  }, [currentCall, peerConnected]);

  const handleIncomingSignalRef = useRef(handleIncomingSignal);
  handleIncomingSignalRef.current = handleIncomingSignal;
  const stopMediaRef = useRef(stopLocalAndPeerMedia);
  stopMediaRef.current = stopLocalAndPeerMedia;
  const recordHistoryRef = useRef(recordHistory);
  recordHistoryRef.current = recordHistory;

  // Real-time WebSocket signaling connection + auto-reconnect + REST fallback
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connectWs = async () => {
      if (closed || typeof window === 'undefined') return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/samvad-calls`;
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = async () => {
          const phoneDigits = myPhoneDigitsRef.current;
          if (canPlaceServerCalls) {
            try {
              const token = isVerifiedMember ? await auth.currentUser?.getIdToken() : '';
              if (token && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'auth', token, handle: myHandle, phoneDigits }));
              } else if (effectiveUid && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'auth',
                    accountUid: effectiveUid,
                    accountName: effectiveName,
                    accountEmail: accountIdentity?.email || '',
                    handle: myHandle,
                    phoneDigits,
                  })
                );
              }
              if (
                currentCallRef.current &&
                !currentCallRef.current.id.startsWith('local-call-') &&
                ws.readyState === WebSocket.OPEN
              ) {
                ws.send(JSON.stringify({ type: 'call:bind', callId: currentCallRef.current.id }));
              }
            } catch {
              // ignore
            }
          } else if (phoneDigits && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'presence:ping', phoneDigits }));
          }
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data || '{}')) as {
              type?: string;
              calls?: SamvadCallSession[];
              call?: SamvadCallSession;
              callId?: string;
              endedByUid?: string;
              declinedByName?: string;
              signal?: SignalPacket;
            };
            if (msg.type === 'calls:snapshot' && Array.isArray(msg.calls)) {
              setActiveCalls(msg.calls);
              const curr = currentCallRef.current;
              if (curr && !curr.id.startsWith('local-call-')) {
                const updated = msg.calls.find((c) => c.id === curr.id);
                if (updated) {
                  missingSyncCountRef.current = 0;
                  setCurrentCall(updated);
                }
              }
            } else if (msg.type === 'call:incoming' && msg.call) {
              const incomingCall = msg.call;
              const isDirectForMe =
                Boolean(myPhoneDigitsRef.current) &&
                phoneDigitsMatch(myPhoneDigitsRef.current, incomingCall.targetPhoneDigits);
              const isBroadcastAllowed =
                !incomingCall.targetPhoneDigits || isDirectForMe;

              if (
                incomingCall.hostUid !== myUidRef.current &&
                isBroadcastAllowed &&
                !announcedCallIdsRef.current.has(incomingCall.id)
              ) {
                announcedCallIdsRef.current.add(incomingCall.id);
                if (notifEnabledRef.current) {
                  playSyntheticRingBurst('incoming');
                  void sendSystemNotification({
                    title:
                      incomingCall.callType === 'video'
                        ? tRef.current('📹 DarshanSamvad वीडियो कॉल आ रही है', '📹 Incoming DarshanSamvad Video Call')
                        : tRef.current('📞 DarshanSamvad ऑडियो कॉल आ रही है', '📞 Incoming DarshanSamvad Audio Call'),
                    body: incomingCall.targetPhone
                      ? `${incomingCall.hostName} → ${incomingCall.targetPhone}`
                      : `${incomingCall.hostName} (${incomingCall.circleName})`,
                    tag: `samvad-call-${incomingCall.id}`,
                    source: 'samvad',
                  });
                }
              }
            } else if (msg.type === 'call:declined' && msg.callId) {
              const curr = currentCallRef.current;
              if (curr && curr.id === msg.callId && msg.endedByUid !== myUidRef.current) {
                recordHistoryRef.current(curr, 'outgoing', 0);
                stopMediaRef.current();
                setCurrentCall(null);
                playSyntheticRingBurst('ended');
                onToastRef.current(
                  tRef.current(
                    `${msg.declinedByName || 'प्राप्तकर्ता'} ने कॉल काट दी।`,
                    `${msg.declinedByName || 'Recipient'} declined the call.`
                  )
                );
              }
            } else if (msg.type === 'call:ended' && msg.callId) {
              const curr = currentCallRef.current;
              if (curr && curr.id === msg.callId && msg.endedByUid !== myUidRef.current) {
                stopMediaRef.current();
                setCurrentCall(null);
                playSyntheticRingBurst('ended');
                onToastRef.current(tRef.current('कॉल समाप्त हो गई।', 'Call ended.'));
              }
            } else if (msg.type === 'call:signal' && msg.signal) {
              void handleIncomingSignalRef.current(msg.signal);
            }
          } catch {
            // ignore
          }
        };

        ws.onclose = () => {
          if (wsRef.current === ws) wsRef.current = null;
          if (!closed) {
            reconnectTimer = window.setTimeout(() => {
              void connectWs();
            }, 3000);
          }
        };
      } catch {
        // REST fallback polling handles state if WebSocket cannot connect
      }
    };

    void connectWs();

    const pingTimer = window.setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN && myPhoneDigitsRef.current) {
        wsRef.current.send(
          JSON.stringify({ type: 'presence:ping', phoneDigits: myPhoneDigitsRef.current })
        );
      }
    }, 10_000);

    return () => {
      closed = true;
      window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [accountIdentity?.email, canPlaceServerCalls, effectiveName, effectiveUid, isVerifiedMember, myHandle]);

  useEffect(() => {
    if (myPhoneDigits && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'presence:ping', phoneDigits: myPhoneDigits }));
    }
  }, [myPhoneDigits]);

  const currentCallId = currentCall?.id || '';

  // Lightweight HTTP signaling + presence sync fallback (strictly guarded against stale race conditions)
  useEffect(() => {
    const syncState = async () => {
      const reqSeq = ++syncSeqRef.current;
      try {
        const headers = canPlaceServerCalls ? await buildAuthHeaders() : {};
        const activeId =
          currentCallRef.current && !currentCallRef.current.id.startsWith('local-call-')
            ? currentCallRef.current.id
            : '';
        const params = new URLSearchParams();
        if (activeId) {
          params.set('callId', activeId);
          params.set('since', String(lastSignalTsRef.current));
        }
        if (myPhoneDigitsRef.current) {
          params.set('myPhone', myPhoneDigitsRef.current);
        }
        const qsStr = params.toString();
        const qs = qsStr ? `?${qsStr}` : '';
        const res = await fetch(`/api/samvad/calls/state${qs}`, { headers, cache: 'no-store' });
        if (!res.ok || reqSeq !== syncSeqRef.current) return;
        const data = (await res.json()) as {
          calls?: SamvadCallSession[];
          signals?: SignalPacket[];
        };
        if (reqSeq !== syncSeqRef.current) return;

        if (Array.isArray(data.calls)) {
          setActiveCalls(data.calls);
          const curr = currentCallRef.current;
          if (curr && !curr.id.startsWith('local-call-')) {
            const match = data.calls.find((c) => c.id === curr.id);
            if (match) {
              missingSyncCountRef.current = 0;
              setCurrentCall(match);
            } else if (
              callStartedAtMsRef.current > 0 &&
              Date.now() - callStartedAtMsRef.current > 15_000 &&
              curr.hostUid !== myUidRef.current
            ) {
              missingSyncCountRef.current += 1;
              if (missingSyncCountRef.current >= 3) {
                stopMediaRef.current();
                setCurrentCall(null);
              }
            }
          }
        }
        if (Array.isArray(data.signals)) {
          for (const sig of data.signals) {
            await handleIncomingSignalRef.current(sig);
          }
        }
      } catch {
        // ignore offline polling error
      }
    };

    void syncState();
    const intervalMs = currentCallId && !currentCallId.startsWith('local-call-') ? 2000 : 3500;
    const timer = window.setInterval(() => {
      if (currentCallRef.current?.id.startsWith('local-call-')) return;
      void syncState();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [canPlaceServerCalls, currentCallId, myPhoneDigits]);

  const acquireUserMedia = useCallback(
    async (callType: 'audio' | 'video', facing: 'user' | 'environment' = 'user') => {
      setMediaNotice(null);
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setMediaNotice(
          t(
            'इस ब्राउज़र में माइक/कैमरा उपलब्ध नहीं है — डायरेक्ट कॉल स्क्रीन चालू रहेगी।',
            'Camera/Microphone unavailable in this browser — Direct Call remains active.'
          )
        );
        return null;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: callType === 'video' ? { facingMode: facing } : false,
        });
        localStreamRef.current = stream;
        setMicMuted(false);
        setVideoOff(callType === 'audio');
        attachStreamsToElements();
        return stream;
      } catch {
        setMediaNotice(
          t(
            'कैमरा या माइक की अनुमति नहीं मिली — कृपया ब्राउज़र में Allow करें।',
            'Camera/Mic permission was blocked — please allow access in browser settings.'
          )
        );
        return null;
      }
    },
    [attachStreamsToElements, t]
  );

  const handleStartCall = useCallback(
    async (
      callType: 'audio' | 'video',
      circleId: string,
      circleName: string,
      targetOpts?: { targetName?: string; targetPhone?: string }
    ) => {
      if (isBannedUser) {
        onToast(t('आपका अकाउंट प्रतिबंधित है।', 'Your account is suspended.'));
        return;
      }
      if (!canPlaceServerCalls) {
        onToast(
          t(
            'ऑडियो/वीडियो कॉल के लिए पहले Login / Sign Up पूरा करें।',
            'Please complete Login / Sign Up to start an Audio/Video Call.'
          )
        );
        onSignIn();
        return;
      }
      if (busyStarting) return;
      setBusyStarting(true);
      try {
        const headers = await buildAuthHeaders();
        const res = await fetch('/api/samvad/calls', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            callType,
            circleId,
            circleName,
            targetName: targetOpts?.targetName,
            targetPhone: targetOpts?.targetPhone,
            handle: myHandle,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          call?: SamvadCallSession;
          error?: string;
        };
        if (!res.ok || !data.call) {
          if (targetOpts?.targetPhone) {
            setCallBridgePrompt({
              targetName: targetOpts.targetName || targetOpts.targetPhone,
              targetPhone: targetOpts.targetPhone,
              callType,
              reason:
                data.error ||
                t(
                  'इन-ऐप लाइव कॉल सर्वर अभी कनेक्ट नहीं है — आप सीधे मोबाइल SIM कॉल या WhatsApp पर कॉल लिंक भेजकर बात कर सकते हैं।',
                  'Live in-app call server is not connected on this link — use Direct SIM Call or send a 1-tap Call Invite on WhatsApp.'
                ),
            });
            return;
          }
          onToast(data.error || t('कॉल शुरू नहीं हो सकी।', 'Could not start call.'));
          return;
        }
        await acquireUserMedia(callType, facingMode);
        syncSeqRef.current += 1;
        missingSyncCountRef.current = 0;
        processedSignalIdsRef.current.clear();
        lastSignalTsRef.current = 0;
        callStartedAtMsRef.current = Date.now();
        setCurrentCall(data.call);
        setCallMinimized(false);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'call:bind', callId: data.call.id }));
        }
        playSyntheticRingBurst('ringing');
        onToast(
          targetOpts?.targetPhone
            ? data.call.receiverOnline
              ? t(
                  `सामने वाले (${targetOpts.targetName || targetOpts.targetPhone}) का ऐप ऑनलाइन है — रिंग जा रही है!`,
                  `${targetOpts.targetName || targetOpts.targetPhone} is online on DarshanSamvad — ringing now!`
                )
              : t(
                  `${targetOpts.targetName || targetOpts.targetPhone} अभी ऐप पर ऑनलाइन नहीं जुड़े — ऐप खुलने का इंतज़ार करें या WhatsApp लिंक भेजें।`,
                  `${targetOpts.targetName || targetOpts.targetPhone} isn't online on the app yet — wait or send a WhatsApp Call Link.`
                )
            : t(
                `${circleName} में ${callType === 'video' ? 'वीडियो' : 'ऑडियो'} कॉल शुरू हुई।`,
                `${callType === 'video' ? 'Video' : 'Audio'} Call started for ${circleName}.`
              )
        );
      } catch {
        if (targetOpts?.targetPhone) {
          setCallBridgePrompt({
            targetName: targetOpts.targetName || targetOpts.targetPhone,
            targetPhone: targetOpts.targetPhone,
            callType,
            reason: t(
              'लाइव कॉल सर्वर से संपर्क नहीं हो पाया — सीधे SIM कॉल लगाएं या WhatsApp पर कॉल लिंक भेजें।',
              'Could not reach live call server — use Direct SIM Call or share a Call Link on WhatsApp.'
            ),
          });
        } else {
          stopLocalAndPeerMedia();
          onToast(t('कॉल कनेक्ट नहीं हो सकी।', 'Unable to connect call.'));
        }
      } finally {
        setBusyStarting(false);
      }
    },
    [
      acquireUserMedia,
      busyStarting,
      canPlaceServerCalls,
      facingMode,
      isBannedUser,
      myHandle,
      onSignIn,
      onToast,
      stopLocalAndPeerMedia,
      t,
    ]
  );

  // Triggered when user taps Audio / Video Call inside an active Chat header OR Contact List
  useEffect(() => {
    if (!pendingLaunch || pendingLaunch.seq === handledLaunchSeqRef.current) return;
    handledLaunchSeqRef.current = pendingLaunch.seq;
    void handleStartCall(
      pendingLaunch.callType,
      pendingLaunch.circleId,
      pendingLaunch.circleName,
      pendingLaunch.targetPhone || pendingLaunch.targetName
        ? {
            targetName: pendingLaunch.targetName,
            targetPhone: pendingLaunch.targetPhone,
          }
        : undefined
    );
  }, [pendingLaunch, handleStartCall]);

  const handleAcceptCall = useCallback(
    async (callIdOrCode: { callId?: string; roomCode?: string }, preferredType?: 'audio' | 'video') => {
      if (isBannedUser) return;
      if (!canPlaceServerCalls) {
        onSignIn();
        return;
      }
      if (busyStarting) return;
      setBusyStarting(true);
      try {
        const headers = await buildAuthHeaders();
        const res = await fetch('/api/samvad/calls/join', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ...(callIdOrCode.callId ? { callId: callIdOrCode.callId } : {}),
            ...(callIdOrCode.roomCode ? { roomCode: callIdOrCode.roomCode } : {}),
            handle: myHandle,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          call?: SamvadCallSession;
          error?: string;
        };
        if (!res.ok || !data.call) {
          onToast(data.error || t('कॉल अब उपलब्ध नहीं है।', 'This call is no longer active.'));
          return;
        }
        const mode = preferredType || data.call.callType;
        await acquireUserMedia(mode, facingMode);
        syncSeqRef.current += 1;
        missingSyncCountRef.current = 0;
        processedSignalIdsRef.current.clear();
        lastSignalTsRef.current = 0;
        callStartedAtMsRef.current = Date.now();
        setCurrentCall(data.call);
        setCallMinimized(false);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'call:bind', callId: data.call.id }));
        }
      } catch {
        onToast(t('कॉल रिसीव नहीं हो सकी।', 'Could not answer call.'));
      } finally {
        setBusyStarting(false);
      }
    },
    [
      acquireUserMedia,
      busyStarting,
      canPlaceServerCalls,
      facingMode,
      isBannedUser,
      myHandle,
      onSignIn,
      onToast,
      t,
    ]
  );

  // Auto-join when accepted from Global App Watcher OR opened via ?callCode=XXXXXX WhatsApp invite link
  useEffect(() => {
    if (!pendingJoinCall || pendingJoinCall.seq === handledJoinSeqRef.current) return;
    if (!canPlaceServerCalls) return;
    if (!pendingJoinCall.callId && !pendingJoinCall.roomCode) return;
    handledJoinSeqRef.current = pendingJoinCall.seq;
    void handleAcceptCall(
      {
        callId: pendingJoinCall.callId,
        roomCode: pendingJoinCall.roomCode,
      },
      pendingJoinCall.callType
    );
  }, [canPlaceServerCalls, handleAcceptCall, pendingJoinCall]);

  const handleDeclineIncoming = useCallback(
    async (inc: SamvadCallSession) => {
      setDismissedIncomingIds((prev) => [...prev, inc.id]);
      recordHistory(inc, 'missed', 0);
      playSyntheticRingBurst('ended');
      if (canPlaceServerCalls && !inc.id.startsWith('local-call-')) {
        try {
          const headers = await buildAuthHeaders();
          await fetch(`/api/samvad/calls/${encodeURIComponent(inc.id)}/decline`, {
            method: 'POST',
            headers,
          });
        } catch {
          // ignore
        }
      }
    },
    [canPlaceServerCalls, recordHistory]
  );

  const handleEndCall = useCallback(async () => {
    const active = currentCallRef.current;
    const duration = elapsedSec;
    stopLocalAndPeerMedia();
    setCurrentCall(null);
    playSyntheticRingBurst('ended');
    if (!active) return;

    recordHistory(
      active,
      active.hostUid === effectiveUid ? 'outgoing' : 'incoming',
      duration
    );

    if (!active.id.startsWith('local-call-')) {
      try {
        const headers = await buildAuthHeaders();
        await fetch(`/api/samvad/calls/${encodeURIComponent(active.id)}/leave`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ endForAll: active.hostUid === effectiveUid }),
        });
      } catch {
        // ignore
      }
    }
    onToast(
      t(
        `कॉल समाप्त (${formatDuration(duration)})।`,
        `Call ended (${formatDuration(duration)}).`
      )
    );
  }, [elapsedSec, effectiveUid, onToast, recordHistory, stopLocalAndPeerMedia, t]);

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((tr) => {
        tr.enabled = !next;
      });
    }
    if (wsRef.current?.readyState === WebSocket.OPEN && currentCall) {
      wsRef.current.send(
        JSON.stringify({
          type: 'call:media_state',
          callId: currentCall.id,
          micMuted: next,
          videoOff,
        })
      );
    }
  };

  const toggleVideo = async () => {
    const nextOff = !videoOff;
    if (!nextOff && localStreamRef.current && localStreamRef.current.getVideoTracks().length === 0) {
      // Upgrade an audio call to live camera video
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
        });
        const vTrack = camStream.getVideoTracks()[0];
        if (vTrack) {
          localStreamRef.current.addTrack(vTrack);
          if (pcRef.current) {
            pcRef.current.addTrack(vTrack, localStreamRef.current);
          }
          attachStreamsToElements();
        }
      } catch {
        onToast(t('कैमरा चालू नहीं हो सका।', 'Could not enable camera.'));
        return;
      }
    }
    setVideoOff(nextOff);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((tr) => {
        tr.enabled = !nextOff;
      });
    }
    if (wsRef.current?.readyState === WebSocket.OPEN && currentCall) {
      wsRef.current.send(
        JSON.stringify({
          type: 'call:media_state',
          callId: currentCall.id,
          micMuted,
          videoOff: nextOff,
        })
      );
    }
  };

  const handleFlipCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (!localStreamRef.current) return;
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
      });
      const newVideoTrack = nextStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      const oldTracks = localStreamRef.current.getVideoTracks();
      oldTracks.forEach((tr) => {
        localStreamRef.current?.removeTrack(tr);
        tr.stop();
      });
      localStreamRef.current.addTrack(newVideoTrack);
      const sender = pcRef.current
        ?.getSenders()
        .find((s) => s.track && s.track.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newVideoTrack);
      }
      attachStreamsToElements();
    } catch {
      onToast(t('दूसरा कैमरा उपलब्ध नहीं है।', 'Alternate camera unavailable.'));
    }
  };

  // Match incoming calls targeted directly to user's number OR open group circle calls
  const incomingCalls = useMemo(
    () =>
      activeCalls.filter((c) => {
        if (
          c.id === currentCall?.id ||
          c.hostUid === effectiveUid ||
          dismissedIncomingIds.includes(c.id)
        ) {
          return false;
        }
        if (c.targetPhoneDigits) {
          return myPhoneDigits ? phoneDigitsMatch(myPhoneDigits, c.targetPhoneDigits) : false;
        }
        return true;
      }),
    [activeCalls, currentCall?.id, dismissedIncomingIds, effectiveUid, myPhoneDigits]
  );

  // Looping incoming ringtone every 2.4s + notification when incoming call banner is open
  useEffect(() => {
    if (currentCall || incomingCalls.length === 0) return;
    const first = incomingCalls[0];
    if (!announcedCallIdsRef.current.has(first.id)) {
      announcedCallIdsRef.current.add(first.id);
      if (notificationsEnabled) {
        void sendSystemNotification({
          title:
            first.callType === 'video'
              ? t('📹 DarshanSamvad वीडियो कॉल आ रही है', '📹 Incoming DarshanSamvad Video Call')
              : t('📞 DarshanSamvad ऑडियो कॉल आ रही है', '📞 Incoming DarshanSamvad Audio Call'),
          body: first.targetPhone ? `${first.hostName} → ${first.targetPhone}` : first.hostName,
          tag: `samvad-call-${first.id}`,
          source: 'samvad',
        });
      }
    }
    if (notificationsEnabled) {
      playSyntheticRingBurst('incoming');
    }
    const timer = window.setInterval(() => {
      if (notificationsEnabled) {
        playSyntheticRingBurst('incoming');
      }
    }, 2400);
    return () => window.clearInterval(timer);
  }, [currentCall, incomingCalls, notificationsEnabled, t]);

  const filteredContacts = useMemo(() => {
    const q = contactFilter.trim().toLowerCase();
    if (!q) return savedContacts;
    const digitsQ = q.replace(/\D/g, '');
    return savedContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (digitsQ && c.phoneDigits.includes(digitsQ))
    );
  }, [contactFilter, savedContacts]);

  const selectedCircle = useMemo(
    () => circles.find((c) => c.id === selectedCircleId) || circles[0],
    [circles, selectedCircleId]
  );

  const openWhatsAppCallInvite = useCallback(
    (phoneDigitsOrDisplay: string, targetName: string, mode: 'audio' | 'video', roomCode?: string) => {
      const digits = phoneDigitsOrDisplay.replace(/\D/g, '');
      const waDigits = digits.length === 10 ? `91${digits}` : digits;
      // When an active call room exists, share the live app host + ?callCode=XXXXXX so Phone 2 joins this exact call server in 1 tap
      const joinUrl =
        roomCode && typeof window !== 'undefined' && !window.location.hostname.includes('vercel.app')
          ? `${window.location.origin}/?tab=samvad&callCode=${encodeURIComponent(roomCode)}`
          : roomCode
            ? `${getAppShareUrl()}?tab=samvad&callCode=${encodeURIComponent(roomCode)}`
            : getAppShareUrl();
      const msg = t(
        `नमस्ते ${targetName}! मैं आपको DarshanSamvad पर ${mode === 'video' ? 'वीडियो' : 'ऑडियो'} कॉल कर रहा हूँ। कॉल Receive करने के लिए अभी यह लिंक खोलें:\n${joinUrl}`,
        `Namaste ${targetName}! Calling you on DarshanSamvad (${mode === 'video' ? 'Video' : 'Audio'} Call). Open this link now to Receive:\n${joinUrl}`
      );
      const waUrl = waDigits
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      const a = document.createElement('a');
      a.href = waUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    },
    [t]
  );

  const handleQuickDial = (mode: 'audio' | 'video' | 'sim') => {
    const cleaned = dialPhoneInput.replace(/[^\d+\s()-]/g, '').trim();
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      onToast(t('कृपया 7–15 अंकों का सही मोबाइल नंबर डालें।', 'Please enter a valid 7–15 digit phone number.'));
      return;
    }
    if (mode === 'sim') {
      const telTarget = cleaned.replace(/[^\d+]/g, '');
      const a = document.createElement('a');
      a.href = `tel:${telTarget}`;
      a.click();
      return;
    }
    const matched = savedContacts.find((c) => phoneDigitsMatch(c.phoneDigits, digits));
    void handleStartCall(mode, `contact-${digits}`, matched?.name || cleaned, {
      targetName: matched?.name || cleaned,
      targetPhone: cleaned,
    });
  };

  const activePeerName = currentCall
    ? currentCall.targetName ||
      currentCall.participants.find((p) => p.uid !== effectiveUid)?.name ||
      currentCall.circleName
    : '';

  return (
    <>
      {/* Hidden audio element ensures remote voice plays clearly even during audio-only or minimized calls */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* FLOATING INCOMING CALL BANNER (Direct Call Alert) */}
      {!currentCall && incomingCalls.length > 0 && (
        <div className="fixed top-20 right-3 left-3 sm:left-auto sm:w-96 z-[9965] rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#111B21] text-white border-2 border-emerald-300/80 shadow-2xl p-4 space-y-3">
          {(() => {
            const inc = incomingCalls[0];
            const isDirectMatch =
              Boolean(myPhoneDigits) && phoneDigitsMatch(myPhoneDigits, inc.targetPhoneDigits);
            return (
              <>
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-12 h-12 rounded-full bg-emerald-400 text-[#064E3B] flex items-center justify-center shrink-0 animate-pulse shadow-lg">
                      {inc.callType === 'video' ? (
                        <Video className="w-5 h-5" />
                      ) : (
                        <PhoneIncoming className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                        {inc.callType === 'video'
                          ? t('आने वाली वीडियो कॉल', 'Incoming Video Call')
                          : t('आने वाली ऑडियो कॉल', 'Incoming Audio Call')}
                        {isDirectMatch ? ` · ${t('डायरेक्ट', 'Direct')}` : ''}
                      </div>
                      <div className="font-display text-base font-black truncate">
                        {inc.hostName}
                      </div>
                      <div className="text-[11px] text-emerald-100/90 truncate">
                        {inc.targetPhone ? `${inc.targetPhone}` : inc.circleName}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleDeclineIncoming(inc)}
                    className="min-h-[42px] px-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>{t('काटें', 'Decline')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAcceptCall({ callId: inc.id })}
                    className="min-h-[42px] px-3 rounded-full bg-emerald-400 hover:bg-emerald-300 text-[#064E3B] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {inc.callType === 'video' ? (
                      <Video className="w-4 h-4" />
                    ) : (
                      <Phone className="w-4 h-4" />
                    )}
                    <span>{t('उठाएं', 'Accept')}</span>
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ACTIVE DIRECT AUDIO / VIDEO CALL OVERLAY (Fullscreen or Minimized PiP Pill) */}
      {currentCall &&
        (callMinimized ? (
          <div className="fixed bottom-24 right-3 z-[9965] rounded-full bg-[#064E3B] text-white border-2 border-emerald-300 shadow-2xl px-4 py-2 flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate max-w-[140px]">
                {activePeerName}
              </div>
              <div className="font-mono-num text-[10px] text-emerald-200">
                {peerConnected
                  ? formatDuration(elapsedSec)
                  : t('रिंग हो रही है...', 'Ringing...')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCallMinimized(false)}
              aria-label={t('कॉल बड़ा करें', 'Expand call')}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleEndCall()}
              aria-label={t('कॉल काटें', 'End call')}
              className="w-8 h-8 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="fixed inset-0 z-[9985] bg-gradient-to-b from-[#0B141A] via-[#0B221D] to-[#081210] text-white flex flex-col justify-between p-4 sm:p-6">
            {/* Call Top Header */}
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => setCallMinimized(true)}
                aria-label={t('छोटा करें', 'Minimize call')}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>

              <div className="text-center min-w-0 flex-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300/90">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {t('सुरक्षित · कॉपीराइट-फ्री सीधी कॉल', 'Encrypted · Copyright-Free Direct Call')}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-black mt-1 truncate">
                  {activePeerName}
                </h2>
                {currentCall.targetPhone && (
                  <p className="font-mono-num text-xs font-bold text-emerald-200/90 mt-0.5">
                    {currentCall.targetPhone}
                  </p>
                )}
                <p
                  className={`text-xs font-mono-num mt-0.5 font-bold ${
                    !peerConnected && currentCall.targetPhone && currentCall.receiverOnline === false
                      ? 'text-amber-300'
                      : 'text-emerald-200'
                  }`}
                >
                  {peerConnected
                    ? formatDuration(elapsedSec)
                    : currentCall.targetPhone && currentCall.receiverOnline === false
                      ? t('सामने वाला अभी ऐप पर ऑनलाइन नहीं है', 'Recipient offline on app right now')
                      : currentCall.targetPhone && currentCall.receiverOnline
                        ? t('सामने वाले का मोबाइल ऑनलाइन — घंटी बज रही है!', 'Recipient online — Ringing!')
                        : elapsedSec < 2
                          ? t('कॉल लग रही है...', 'Calling...')
                          : t('घंटी बज रही है...', 'Ringing...')}
                </p>
              </div>

              <div className="w-10 shrink-0" />
            </div>

            {mediaNotice && (
              <div className="mx-auto max-w-md rounded-xl bg-amber-500/20 border border-amber-300/50 px-3.5 py-2 text-xs font-bold text-amber-100 text-center">
                {mediaNotice}
              </div>
            )}

            {/* Center Video / Audio Stage */}
            <div className="relative flex-1 my-4 rounded-3xl overflow-hidden border border-white/10 bg-black/35 flex items-center justify-center">
              {currentCall.callType === 'video' || !videoOff ? (
                <>
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className={`w-full h-full object-cover ${peerConnected ? 'block' : 'hidden'}`}
                  />
                  {!peerConnected && (
                    <div className="flex flex-col items-center justify-center text-center p-6 space-y-4 max-w-sm">
                      <div className="relative">
                        <span className="absolute -inset-3 rounded-full bg-emerald-400/25 animate-ping" />
                        <span className="relative w-24 h-24 rounded-full bg-gradient-to-br from-emerald-600 to-teal-900 flex items-center justify-center text-3xl font-black ring-4 ring-emerald-300/50 shadow-2xl">
                          {activePeerName.slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="font-display text-lg font-extrabold">
                          {activePeerName}
                        </div>
                        <div
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${
                            currentCall.targetPhone && currentCall.receiverOnline === false
                              ? 'bg-amber-500/20 border-amber-300/40 text-amber-100'
                              : 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                          }`}
                        >
                          {currentCall.targetPhone && currentCall.receiverOnline === false
                            ? t(
                                'सामने वाला अभी इस ऐप लिंक पर ऑनलाइन नहीं है — घंटी जाने के लिए नीचे WhatsApp Call Link भेजें या SIM कॉल करें:',
                                'Recipient is not open on this app link yet — send a 1-tap WhatsApp Call Link or use SIM Call:'
                              )
                            : currentCall.targetPhone && currentCall.receiverOnline
                              ? t(
                                  '✅ सामने वाले के फ़ोन पर Receive स्क्रीन भेज दी गई है!',
                                  '✅ Ringing on recipient device right now!'
                                )
                              : t('वीडियो कॉल कनेक्ट हो रही है...', 'Ringing on recipient device...')}
                        </div>
                      </div>
                      {currentCall.targetPhone && (
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              openWhatsAppCallInvite(
                                currentCall.targetPhone || '',
                                activePeerName,
                                currentCall.callType,
                                currentCall.roomCode
                              )
                            }
                            className="px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-[#052E16] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>{t('WhatsApp लिंक भेजें', 'WhatsApp Invite')}</span>
                          </button>
                          <a
                            href={`tel:${currentCall.targetPhone.replace(/[^\d+]/g, '')}`}
                            className="px-3.5 py-2 rounded-xl bg-white text-[#064E3B] text-xs font-extrabold inline-flex items-center gap-1.5 shadow"
                          >
                            <Smartphone className="w-4 h-4" />
                            <span>{t('SIM कॉल', 'SIM Call')}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Local Self-Camera Preview (Corner PiP) */}
                  {!videoOff && (
                    <div className="absolute bottom-3 right-3 w-28 sm:w-40 aspect-[3/4] rounded-2xl overflow-hidden bg-black border-2 border-white/40 shadow-2xl">
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-bold">
                        {t('आप', 'You')}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                /* Pure Audio Call Stage */
                <div className="flex flex-col items-center justify-center text-center p-6 space-y-5">
                  <div className="relative">
                    <span
                      className={`absolute -inset-4 rounded-full ${
                        peerConnected ? 'bg-emerald-400/20' : 'bg-emerald-400/30 animate-ping'
                      }`}
                    />
                    <span className="relative w-28 h-28 rounded-full bg-gradient-to-br from-emerald-500 to-teal-900 flex items-center justify-center text-3xl font-black ring-4 ring-emerald-300/60 shadow-2xl">
                      {activePeerName.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-display text-xl font-black">{activePeerName}</div>
                    {currentCall.targetPhone && (
                      <div className="font-mono-num text-xs text-emerald-200/90">
                        {currentCall.targetPhone}
                      </div>
                    )}
                    <div className="text-xs flex flex-col items-center justify-center gap-2.5 pt-1 max-w-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold ${
                          peerConnected || currentCall.receiverOnline
                            ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                            : currentCall.targetPhone && currentCall.receiverOnline === false
                              ? 'bg-amber-500/25 text-amber-200 border border-amber-300/50'
                              : 'text-emerald-200'
                        }`}
                      >
                        <Volume2 className="w-4 h-4 shrink-0" />
                        <span>
                          {peerConnected
                            ? t('HD वॉइस कॉल लाइव है', 'HD Voice Call Connected')
                            : currentCall.targetPhone && currentCall.receiverOnline
                              ? t('✅ सामने वाले का मोबाइल ऑनलाइन है — रिंग जा रही है!', '✅ Online — Ringing inside DarshanSamvad!')
                              : currentCall.targetPhone && currentCall.receiverOnline === false
                                ? t('सामने वाला अभी ऐप पर ऑनलाइन नहीं जुड़ा है', 'Recipient not online on this app link yet')
                                : t('इन-ऐप घंटी बज रही है...', 'Ringing inside DarshanSamvad...')}
                        </span>
                      </span>
                      {!peerConnected && currentCall.targetPhone && (
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-[11px] leading-snug space-y-2.5 border ${
                            currentCall.receiverOnline === false
                              ? 'bg-amber-500/15 border-amber-300/40 text-amber-100'
                              : 'bg-white/10 border-white/15 text-emerald-100'
                          }`}
                        >
                          <p>
                            {currentCall.receiverOnline === false
                              ? t(
                                  'दूसरे मोबाइल में घंटी बजने के लिए उसमें यही ऐप लिंक खुला होना ज़रूरी है। अभी 1-टैप WhatsApp लिंक भेजें या नॉर्मल SIM कॉल करें:',
                                  'To ring inside the app, the other phone must open this same app link. Send a 1-tap WhatsApp join link or place a SIM Call:'
                                )
                              : t(
                                  'अगर वे तुरंत कॉल न उठाएं तो आप WhatsApp Call Link या SIM Call भी कर सकते हैं:',
                                  'You can also ping them via WhatsApp Call Link or direct SIM Call:'
                                )}
                          </p>
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openWhatsAppCallInvite(
                                  currentCall.targetPhone || '',
                                  activePeerName,
                                  currentCall.callType,
                                  currentCall.roomCode
                                )
                              }
                              className="px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-[#052E16] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{t('WhatsApp लिंक भेजें', 'WhatsApp Invite')}</span>
                            </button>
                            <a
                              href={`tel:${currentCall.targetPhone.replace(/[^\d+]/g, '')}`}
                              className="px-3.5 py-2 rounded-xl bg-white text-[#064E3B] text-[11px] font-extrabold inline-flex items-center gap-1 shadow"
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              <span>{t('SIM कॉल', 'SIM Call')}</span>
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Circular Messenger Call Controls Dock */}
            <div className="mx-auto w-full max-w-md rounded-3xl bg-[#1F2C34]/95 border border-white/10 px-4 py-3.5 flex items-center justify-around gap-2 shadow-2xl">
              <button
                type="button"
                onClick={() => setSpeakerOn((s) => !s)}
                aria-label={t('स्पीकर', 'Speaker')}
                title={t('स्पीकर', 'Speaker')}
                className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition ${
                  speakerOn
                    ? 'bg-white text-[#111B21]'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {speakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={() => void toggleVideo()}
                aria-label={videoOff ? t('कैमरा ऑन', 'Camera On') : t('कैमरा ऑफ', 'Camera Off')}
                title={videoOff ? t('कैमरा ऑन', 'Camera On') : t('कैमरा ऑफ', 'Camera Off')}
                className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition ${
                  !videoOff
                    ? 'bg-white text-[#111B21]'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {videoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>

              {!videoOff && (
                <button
                  type="button"
                  onClick={() => void handleFlipCamera()}
                  aria-label={t('कैमरा पलटें', 'Flip Camera')}
                  title={t('कैमरा पलटें', 'Flip Camera')}
                  className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleMic}
                aria-label={micMuted ? t('माइक ऑन', 'Unmute') : t('माइक म्यूट', 'Mute')}
                title={micMuted ? t('माइक ऑन', 'Unmute') : t('माइक म्यूट', 'Mute')}
                className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition ${
                  micMuted
                    ? 'bg-amber-400 text-[#111B21]'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {currentCall.targetPhone && (
                <a
                  href={`tel:${currentCall.targetPhone.replace(/[^\d+]/g, '')}`}
                  aria-label={t('SIM फ़ोन कॉल', 'SIM Dial')}
                  title={t('SIM फ़ोन कॉल', 'SIM Dial')}
                  className="w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-sm"
                >
                  <Smartphone className="w-5 h-5" />
                </a>
              )}

              <button
                type="button"
                onClick={() => void handleEndCall()}
                aria-label={t('कॉल काटें', 'End Call')}
                title={t('कॉल काटें', 'End Call')}
                className="w-14 h-12 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))}

      {/* CALL DELIVERY BRIDGE MODAL (When server signaling isn't reachable on static link) */}
      {callBridgePrompt && (
        <div
          className="fixed inset-0 z-[9990] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCallBridgePrompt(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-emerald-200 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  {t('कॉल डिलीवरी विकल्प', 'Direct Call Options')}
                </div>
                <h3 className="font-display text-lg font-black text-[#064E3B] mt-0.5">
                  {callBridgePrompt.targetName}
                </h3>
                <p className="text-xs font-mono-num font-bold text-slate-600">
                  {callBridgePrompt.targetPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCallBridgePrompt(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                aria-label={t('बंद करें', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 font-semibold leading-relaxed">
              {callBridgePrompt.reason}
            </div>

            <div className="space-y-2.5">
              <a
                href={`tel:${callBridgePrompt.targetPhone.replace(/[^\d+]/g, '')}`}
                onClick={() => setCallBridgePrompt(null)}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
              >
                <Smartphone className="w-4 h-4" />
                <span>{t('📞 नॉर्मल SIM फ़ोन कॉल लगाएं', '📞 Direct Mobile SIM Call')}</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  openWhatsAppCallInvite(
                    callBridgePrompt.targetPhone,
                    callBridgePrompt.targetName,
                    callBridgePrompt.callType
                  );
                  setCallBridgePrompt(null);
                }}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#25D366] hover:bg-[#1EBE5D] text-[#052E16] text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  {t(
                    '📲 WhatsApp पर कॉल लिंक भेजें (Receive के लिए)',
                    '📲 Send Call Join Link on WhatsApp'
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED DIRECT CALLS TAB VIEW */}
      {visible && (
        <div className="space-y-4">
          {/* DIRECT DIAL & MY CALLING NUMBER CARD */}
          <section className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-[#FFF5F7] border border-emerald-200 p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {t(
                      '100% कॉपीराइट-फ्री · सीधी ऑडियो व वीडियो कॉल',
                      '100% Copyright-Free · Direct Audio & Video Calling'
                    )}
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#064E3B] mt-1">
                  {t('डायरेक्ट कॉल (सीधे नाम या नंबर से)', 'Direct Calling (1-Tap Audio & Video)')}
                </h2>
                <p className="text-xs text-[#334155] mt-0.5">
                  {t(
                    'नंबर डालकर ऐप कॉल या सीधे नॉर्मल SIM कॉल लगाएं (इन-ऐप कॉल तभी बजेगी जब सामने वाले में भी DarshanDhana खुला हो)।',
                    'Dial a number for In-App Call or Direct SIM Call (In-App calls ring when the recipient also has DarshanDhana open).'
                  )}
                </p>
              </div>
            </div>

            {/* Quick Mobile Number Dialer Row (Receiver Number) */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-[#064E3B] flex items-center gap-1.5">
                <PhoneOutgoing className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {t(
                    'जिसको कॉल करना है उसका मोबाइल नंबर डालें (Receiver Number):',
                    'Enter Receiver Mobile Number to Call:'
                  )}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <PhoneCall className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={dialPhoneInput}
                    onChange={(e) => setDialPhoneInput(e.target.value)}
                    placeholder={t(
                      'कॉल करने के लिए नंबर डालें (उदा. 9876543210)...',
                      'Enter number to call (e.g. 9876543210)...'
                    )}
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-white border border-emerald-300 text-xs font-mono-num font-bold text-[#0F172A]"
                  />
                </div>
                <div className="grid grid-cols-3 sm:flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyStarting || isBannedUser}
                    onClick={() => handleQuickDial('audio')}
                    className="h-11 px-3 sm:px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{t('ऑडियो', 'Audio')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyStarting || isBannedUser}
                    onClick={() => handleQuickDial('video')}
                    className="h-11 px-3 sm:px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{t('वीडियो', 'Video')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyStarting}
                    onClick={() => handleQuickDial('sim')}
                    className="h-11 px-3 sm:px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{t('SIM कॉल', 'SIM Call')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* My Own Calling Number Sync Strip (Clearly marked as Receiver Identity, not a second dialer) */}
            <div className="pt-2.5 border-t border-emerald-200/80">
              {!editingMyPhone ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[#064E3B] font-bold">
                    <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      {myPhoneDisplay
                        ? t(
                            `आपका खुद का नंबर (जिस पर आपको कॉल आएगी): ${myPhoneDisplay}`,
                            `Your Own Number (To Receive Calls Here): ${myPhoneDisplay}`
                          )
                        : t(
                            'आपका खुद का नंबर सेव नहीं है (इनकमिंग कॉल पाने के लिए जोड़ें)',
                            'Your own number not set (add once to receive incoming app calls)'
                          )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMyPhoneDraft(myPhoneDisplay);
                      setEditingMyPhone(true);
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-extrabold cursor-pointer"
                  >
                    {myPhoneDisplay ? t('बदलें', 'Edit My Number') : t('+ अपना नंबर जोड़ें', '+ Set My Own Number')}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSaveMyPhone(e)}
                  className="space-y-1.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3"
                >
                  <div className="text-[11px] font-extrabold text-[#064E3B]">
                    {t(
                      'यह आपका खुद का नंबर है (ताकि कोई आपको कॉल करे तो यहाँ रिंग बजे — डायल करने के लिए ऊपर वाला बॉक्स है):',
                      'Save YOUR OWN number here (so incoming calls ring on your screen — use the top box to dial others):'
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="tel"
                      inputMode="tel"
                      value={myPhoneDraft}
                      onChange={(e) => setMyPhoneDraft(e.target.value)}
                      placeholder={t('आपका अपना 10-अंकों का नंबर...', 'Your own 10-digit number...')}
                      className="flex-1 min-w-[180px] h-9 px-3 rounded-lg bg-white border border-emerald-300 text-xs font-mono-num font-bold text-[#0F172A]"
                    />
                    <button
                      type="submit"
                      disabled={savingMyPhone}
                      className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('सेव करें', 'Save')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMyPhone(false)}
                      className="h-9 px-3 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      {t('बंद करें', 'Cancel')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

          {/* SAVED CONTACTS — 1-TAP DIRECT AUDIO / VIDEO CALL */}
          <section className="rounded-3xl bg-white border border-[#FECDD3] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519] flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700" />
                <span>
                  {t(
                    `सेव्ड कॉन्टैक्ट्स — 1-टैप कॉल (${savedContacts.length})`,
                    `Saved Contacts — 1-Tap Call (${savedContacts.length})`
                  )}
                </span>
              </h3>
              {onOpenContacts && (
                <button
                  type="button"
                  onClick={onOpenContacts}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t('नया नंबर जोड़ें', '+ Add Contact')}</span>
                </button>
              )}
            </div>

            {savedContacts.length > 0 && (
              <div className="relative">
                <Search className="w-4 h-4 text-[#9F1239] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={contactFilter}
                  onChange={(e) => setContactFilter(e.target.value)}
                  placeholder={t('नाम या मोबाइल नंबर खोजें...', 'Search saved contacts...')}
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#FFF5F7] border border-[#FECDD3] text-xs font-bold text-[#4C0519]"
                />
              </div>
            )}

            {savedContacts.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#881337]">
                  {t(
                    'अभी कोई नंबर सेव नहीं है — "Add Contact" से नाम व नंबर सेव करें और सीधे 1 टैप में कॉल लगाएं।',
                    'No contacts saved yet — add Name & Mobile Number to call directly in 1 tap.'
                  )}
                </p>
                {onOpenContacts && (
                  <button
                    type="button"
                    onClick={onOpenContacts}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#4C0519] text-white text-xs font-extrabold cursor-pointer"
                  >
                    {t('+ नंबर जोड़ें', '+ Add Contact')}
                  </button>
                )}
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 text-xs text-[#881337]">
                {t('कोई मैचिंग कॉन्टैक्ट नहीं मिला।', 'No matching contact found.')}
              </div>
            ) : (
              <div className="divide-y divide-[#FFE4E8] rounded-2xl border border-[#FECDD3] overflow-hidden">
                {filteredContacts.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 bg-white hover:bg-[#FFF9FA] flex items-center justify-between gap-2.5 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-full text-white font-display text-xs font-black flex items-center justify-center shrink-0"
                        style={{ backgroundColor: c.avatarColor || '#047857' }}
                      >
                        {c.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
                          {c.name}
                        </div>
                        <div className="font-mono-num text-[11px] font-bold text-[#881337] truncate">
                          {c.phone}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBannedUser || busyStarting}
                        onClick={() =>
                          void handleStartCall('audio', `contact-${c.phoneDigits}`, c.name, {
                            targetName: c.name,
                            targetPhone: c.phone,
                          })
                        }
                        aria-label={`${t('ऑडियो कॉल', 'Audio Call')} ${c.name}`}
                        title={t('ऑडियो कॉल', 'Audio Call')}
                        className="w-10 h-10 rounded-full bg-emerald-100 hover:bg-emerald-700 text-emerald-800 hover:text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isBannedUser || busyStarting}
                        onClick={() =>
                          void handleStartCall('video', `contact-${c.phoneDigits}`, c.name, {
                            targetName: c.name,
                            targetPhone: c.phone,
                          })
                        }
                        aria-label={`${t('वीडियो कॉल', 'Video Call')} ${c.name}`}
                        title={t('वीडियो कॉल', 'Video Call')}
                        className="w-10 h-10 rounded-full bg-rose-100 hover:bg-[#E11D48] text-[#BE123C] hover:text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* RECENT CALL HISTORY */}
          <section className="rounded-3xl bg-white border border-[#FECDD3] p-5 space-y-3">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#BE123C]" />
              <span>{t('हाल की कॉल्स (Recent Calls)', 'Recent Calls')}</span>
            </h3>

            {callHistory.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 text-xs text-[#881337]">
                {t(
                  'आपकी ऑडियो और वीडियो कॉल्स का इतिहास यहाँ दिखाई देगा।',
                  'Your direct Audio & Video Call history will appear here.'
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#FFE4E8] rounded-2xl border border-[#FECDD3] overflow-hidden">
                {callHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-white flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          item.direction === 'missed'
                            ? 'bg-red-50 text-red-700'
                            : item.callType === 'video'
                              ? 'bg-rose-50 text-[#BE123C]'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.direction === 'missed' ? (
                          <PhoneMissed className="w-4 h-4" />
                        ) : item.direction === 'outgoing' ? (
                          <PhoneOutgoing className="w-4 h-4" />
                        ) : (
                          <PhoneIncoming className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-xs sm:text-sm font-extrabold text-[#4C0519] truncate">
                          {item.peerName}
                        </div>
                        <div className="text-[11px] text-[#881337] truncate">
                          {item.direction === 'missed'
                            ? t('मिस्ड कॉल', 'Missed')
                            : item.direction === 'outgoing'
                              ? t('आउटगोइंग', 'Outgoing')
                              : t('इनकमिंग', 'Incoming')}{' '}
                          {item.targetPhone ? `· ${item.targetPhone}` : ''} ·{' '}
                          {item.durationSec > 0 ? formatDuration(item.durationSec) : '00:00'} ·{' '}
                          {item.timestampLabel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBannedUser || busyStarting}
                        onClick={() =>
                          void handleStartCall('audio', item.circleId, item.circleName, {
                            targetName: item.peerName,
                            targetPhone: item.targetPhone,
                          })
                        }
                        aria-label={`${t('ऑडियो कॉल', 'Audio Call')} ${item.peerName}`}
                        className="w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-700 text-emerald-800 hover:text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isBannedUser || busyStarting}
                        onClick={() =>
                          void handleStartCall('video', item.circleId, item.circleName, {
                            targetName: item.peerName,
                            targetPhone: item.targetPhone,
                          })
                        }
                        aria-label={`${t('वीडियो कॉल', 'Video Call')} ${item.peerName}`}
                        className="w-9 h-9 rounded-full bg-rose-50 hover:bg-[#E11D48] text-[#BE123C] hover:text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* COMPACT CIRCLE GROUP CALL OPTION (NO ROOM CODE) */}
          {circles.length > 0 && (
            <section className="rounded-3xl bg-white border border-[#FECDD3] p-5 space-y-3">
              <div className="text-xs font-extrabold text-[#4C0519]">
                {t('सर्किल ग्रुप कॉल (चैट ग्रुप में सीधे कॉल)', 'Circle Group Call (Call Active Circle)')}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                <div className="md:col-span-6">
                  <select
                    value={selectedCircleId}
                    onChange={(e) => setSelectedCircleId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FFF5F7] border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                  >
                    {circles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'hi' && c.nameHi ? c.nameHi : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <button
                    type="button"
                    disabled={busyStarting || isBannedUser}
                    onClick={() =>
                      void handleStartCall(
                        'audio',
                        selectedCircleId,
                        lang === 'hi' && selectedCircle?.nameHi
                          ? selectedCircle.nameHi
                          : selectedCircle?.name || 'DarshanSamvad Group'
                      )
                    }
                    className="w-full h-10 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{t('ग्रुप ऑडियो', 'Group Audio')}</span>
                  </button>
                </div>
                <div className="md:col-span-3">
                  <button
                    type="button"
                    disabled={busyStarting || isBannedUser}
                    onClick={() =>
                      void handleStartCall(
                        'video',
                        selectedCircleId,
                        lang === 'hi' && selectedCircle?.nameHi
                          ? selectedCircle.nameHi
                          : selectedCircle?.name || 'DarshanSamvad Group'
                      )
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{t('ग्रुप वीडियो', 'Group Video')}</span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
