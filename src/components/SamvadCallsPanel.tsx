import {
  Check,
  Clock,
  Copy,
  KeyRound,
  LogIn,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  Users,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppLanguage } from '../context/LanguageContext';
import { auth } from '../firebase';
import { sendSystemNotification } from '../services/pushNotifications';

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
}

interface SamvadCallHistoryItem {
  id: string;
  roomCode: string;
  circleId: string;
  circleName: string;
  callType: 'audio' | 'video';
  peerName: string;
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
  notificationsEnabled: boolean;
  pendingLaunch: CallLaunchRequest | null;
  onSignIn: () => void;
  onToast: (msg: string) => void;
}

const CALL_HISTORY_KEY = 'darshandhana_samvad_call_history_v1';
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

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// 100% Copyright-Free Synthetic Web Audio API Ringtone & Dial Tone (Zero External Audio Files)
function playSyntheticRingBurst(kind: 'ringing' | 'incoming'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = kind === 'incoming' ? [523.25, 659.25, 783.99] : [440, 554.37];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.14 + 0.03);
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
  notificationsEnabled,
  pendingLaunch,
  onSignIn,
  onToast,
}: SamvadCallsPanelProps) {
  const { lang, t } = useAppLanguage();

  const [activeCalls, setActiveCalls] = useState<SamvadCallSession[]>([]);
  const [currentCall, setCurrentCall] = useState<SamvadCallSession | null>(null);
  const [callHistory, setCallHistory] = useState<SamvadCallHistoryItem[]>(() => loadCallHistory());
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [selectedCircleId, setSelectedCircleId] = useState<string>(
    circles[0]?.id || 'direct-samvad-call'
  );
  const [busyStarting, setBusyStarting] = useState(false);

  // Active WebRTC Media State
  const [micMuted, setMicMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [callMinimized, setCallMinimized] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [peerConnected, setPeerConnected] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [dismissedIncomingIds, setDismissedIncomingIds] = useState<string[]>([]);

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
  const remotePeerUidRef = useRef<string>('');
  const callStartedAtMsRef = useRef<number>(0);

  useEffect(() => {
    currentCallRef.current = currentCall;
  }, [currentCall]);

  useEffect(() => {
    if (!circles.some((c) => c.id === selectedCircleId) && circles[0]) {
      setSelectedCircleId(circles[0].id);
    }
  }, [circles, selectedCircleId]);

  const recordHistory = useCallback(
    (
      session: SamvadCallSession,
      direction: 'outgoing' | 'incoming' | 'missed',
      durationSec: number
    ) => {
      const peer =
        session.participants.find((p) => p.uid !== myUid)?.name ||
        (session.hostUid === myUid ? session.circleName : session.hostName);
      const entry: SamvadCallHistoryItem = {
        id: `${session.id}-${Date.now()}`,
        roomCode: session.roomCode,
        circleId: session.circleId,
        circleName: session.circleName,
        callType: session.callType,
        peerName: peer,
        direction,
        durationSec,
        timestampLabel: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        createdAtMs: Date.now(),
      };
      setCallHistory((prev) => {
        const next = [entry, ...prev.filter((h) => h.roomCode !== session.roomCode || Date.now() - h.createdAtMs > 10_000)].slice(0, 30);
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
    }
  }, []);

  useEffect(() => {
    attachStreamsToElements();
  }, [currentCall, callMinimized, videoOff, peerConnected, attachStreamsToElements]);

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
      if (!active || sig.callId !== active.id || sig.fromUid === myUid) return;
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
    [initPeerConnection, myUid, sendSignalPacket]
  );

  // Trigger WebRTC offer when a 2nd participant joins the active call
  useEffect(() => {
    if (!currentCall || !myUid) return;
    const other = currentCall.participants.find((p) => p.uid !== myUid);
    if (!other) return;
    if (remotePeerUidRef.current === other.uid && pcRef.current) return;

    remotePeerUidRef.current = other.uid;
    const isCallerInitiator = myUid < other.uid || currentCall.hostUid === myUid;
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
  }, [currentCall, initPeerConnection, myUid, sendSignalPacket]);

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
          if (isVerifiedMember) {
            try {
              const token = await auth.currentUser?.getIdToken();
              if (token && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'auth', token, handle: myHandle }));
              }
              if (currentCallRef.current && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'call:bind', callId: currentCallRef.current.id }));
              }
            } catch {
              // ignore
            }
          }
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data || '{}')) as {
              type?: string;
              calls?: SamvadCallSession[];
              call?: SamvadCallSession;
              callId?: string;
              signal?: SignalPacket;
            };
            if (msg.type === 'calls:snapshot' && Array.isArray(msg.calls)) {
              setActiveCalls(msg.calls);
              const curr = currentCallRef.current;
              if (curr) {
                const updated = msg.calls.find((c) => c.id === curr.id);
                if (updated) {
                  setCurrentCall(updated);
                } else {
                  // Remote ended the call
                  stopLocalAndPeerMedia();
                  setCurrentCall(null);
                  onToast(t('कॉल समाप्त हो गई।', 'Call ended.'));
                }
              }
            } else if (msg.type === 'call:incoming' && msg.call) {
              const incomingCall = msg.call;
              if (
                incomingCall.hostUid !== myUid &&
                !announcedCallIdsRef.current.has(incomingCall.id)
              ) {
                announcedCallIdsRef.current.add(incomingCall.id);
                if (notificationsEnabled) {
                  playSyntheticRingBurst('incoming');
                  void sendSystemNotification({
                    title:
                      incomingCall.callType === 'video'
                        ? t('📹 DarshanSamvad वीडियो कॉल आ रही है', '📹 Incoming DarshanSamvad Video Call')
                        : t('📞 DarshanSamvad ऑडियो कॉल आ रही है', '📞 Incoming DarshanSamvad Audio Call'),
                    body: `${incomingCall.hostName} (${incomingCall.circleName}) · Code ${incomingCall.roomCode}`,
                    tag: `samvad-call-${incomingCall.id}`,
                    source: 'samvad',
                  });
                }
              }
            } else if (msg.type === 'call:ended' && msg.callId) {
              if (currentCallRef.current?.id === msg.callId) {
                stopLocalAndPeerMedia();
                setCurrentCall(null);
                onToast(t('कॉल समाप्त हो गई।', 'Call ended.'));
              }
            } else if (msg.type === 'call:signal' && msg.signal) {
              void handleIncomingSignal(msg.signal);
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

    return () => {
      closed = true;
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
  }, [handleIncomingSignal, isVerifiedMember, myHandle, myUid, notificationsEnabled, onToast, stopLocalAndPeerMedia, t]);

  // Lightweight HTTP signaling + presence sync fallback
  useEffect(() => {
    const syncState = async () => {
      try {
        const headers = isVerifiedMember ? await buildAuthHeaders() : {};
        const activeId = currentCallRef.current?.id || '';
        const qs = activeId
          ? `?callId=${encodeURIComponent(activeId)}&since=${lastSignalTsRef.current}`
          : '';
        const res = await fetch(`/api/samvad/calls/state${qs}`, { headers });
        if (!res.ok) return;
        const data = (await res.json()) as {
          calls?: SamvadCallSession[];
          signals?: SignalPacket[];
        };
        if (Array.isArray(data.calls)) {
          setActiveCalls(data.calls);
          if (currentCallRef.current) {
            const match = data.calls.find((c) => c.id === currentCallRef.current!.id);
            if (match) {
              setCurrentCall(match);
            } else {
              stopLocalAndPeerMedia();
              setCurrentCall(null);
            }
          }
        }
        if (Array.isArray(data.signals)) {
          for (const sig of data.signals) {
            await handleIncomingSignal(sig);
          }
        }
      } catch {
        // ignore offline polling error
      }
    };

    void syncState();
    const intervalMs = currentCall ? 1500 : 6000;
    const timer = window.setInterval(() => {
      void syncState();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [currentCall, handleIncomingSignal, isVerifiedMember, stopLocalAndPeerMedia]);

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
            'इस ब्राउज़र में माइक/कैमरा उपलब्ध नहीं है — रूम लिंक व कॉल स्टेटस चालू रहेगा।',
            'Camera/Microphone unavailable in this browser — Call Room remains active.'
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
    async (callType: 'audio' | 'video', circleId: string, circleName: string) => {
      if (isBannedUser) {
        onToast(t('आपका अकाउंट प्रतिबंधित है।', 'Your account is suspended.'));
        return;
      }
      if (!isVerifiedMember) {
        onToast(
          t(
            'कॉपीराइट-फ्री ऑडियो/वीडियो कॉल के लिए Google Login करें।',
            'Please sign in with Google to start an Audio/Video Call.'
          )
        );
        onSignIn();
        return;
      }
      if (busyStarting) return;
      setBusyStarting(true);
      try {
        await acquireUserMedia(callType, facingMode);
        const headers = await buildAuthHeaders();
        const res = await fetch('/api/samvad/calls', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            callType,
            circleId,
            circleName,
            handle: myHandle,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          call?: SamvadCallSession;
          error?: string;
        };
        if (!res.ok || !data.call) {
          stopLocalAndPeerMedia();
          onToast(data.error || t('कॉल शुरू नहीं हो सकी।', 'Could not start call.'));
          return;
        }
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
          t(
            `${callType === 'video' ? 'वीडियो' : 'ऑडियो'} कॉल शुरू! रूम कोड: ${data.call.roomCode}`,
            `${callType === 'video' ? 'Video' : 'Audio'} Call started! Room Code: ${data.call.roomCode}`
          )
        );
      } catch {
        stopLocalAndPeerMedia();
        onToast(t('कॉल कनेक्ट नहीं हो सकी।', 'Unable to connect call.'));
      } finally {
        setBusyStarting(false);
      }
    },
    [
      acquireUserMedia,
      busyStarting,
      facingMode,
      isBannedUser,
      isVerifiedMember,
      myHandle,
      onSignIn,
      onToast,
      stopLocalAndPeerMedia,
      t,
    ]
  );

  // Triggered when user taps Audio / Video Call inside an active Chat header
  useEffect(() => {
    if (!pendingLaunch || pendingLaunch.seq === handledLaunchSeqRef.current) return;
    handledLaunchSeqRef.current = pendingLaunch.seq;
    void handleStartCall(
      pendingLaunch.callType,
      pendingLaunch.circleId,
      pendingLaunch.circleName
    );
  }, [pendingLaunch, handleStartCall]);

  const handleJoinCall = useCallback(
    async (opts: { callId?: string; roomCode?: string; preferredType?: 'audio' | 'video' }) => {
      if (isBannedUser) return;
      if (!isVerifiedMember) {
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
            callId: opts.callId,
            roomCode: opts.roomCode,
            handle: myHandle,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          call?: SamvadCallSession;
          error?: string;
        };
        if (!res.ok || !data.call) {
          onToast(data.error || t('कॉल रूम नहीं मिला।', 'Call room not found.'));
          return;
        }
        const mode = opts.preferredType || data.call.callType;
        await acquireUserMedia(mode, facingMode);
        processedSignalIdsRef.current.clear();
        lastSignalTsRef.current = 0;
        callStartedAtMsRef.current = Date.now();
        setCurrentCall(data.call);
        setCallMinimized(false);
        setJoinCodeInput('');
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'call:bind', callId: data.call.id }));
        }
      } catch {
        onToast(t('कॉल जॉइन नहीं हो पाई।', 'Could not join call.'));
      } finally {
        setBusyStarting(false);
      }
    },
    [
      acquireUserMedia,
      busyStarting,
      facingMode,
      isBannedUser,
      isVerifiedMember,
      myHandle,
      onSignIn,
      onToast,
      t,
    ]
  );

  const handleEndCall = useCallback(async () => {
    const active = currentCallRef.current;
    const duration = elapsedSec;
    stopLocalAndPeerMedia();
    setCurrentCall(null);
    if (!active) return;

    recordHistory(
      active,
      active.hostUid === myUid ? 'outgoing' : 'incoming',
      duration
    );

    try {
      const headers = await buildAuthHeaders();
      await fetch(`/api/samvad/calls/${encodeURIComponent(active.id)}/leave`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ endForAll: active.hostUid === myUid }),
      });
    } catch {
      // ignore
    }
    onToast(
      t(
        `कॉल समाप्त (${formatDuration(duration)})।`,
        `Call ended (${formatDuration(duration)}).`
      )
    );
  }, [elapsedSec, myUid, onToast, recordHistory, stopLocalAndPeerMedia, t]);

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

  const incomingCalls = useMemo(
    () =>
      activeCalls.filter(
        (c) =>
          c.id !== currentCall?.id &&
          c.hostUid !== myUid &&
          !dismissedIncomingIds.includes(c.id)
      ),
    [activeCalls, currentCall?.id, dismissedIncomingIds, myUid]
  );

  const selectedCircle = useMemo(
    () => circles.find((c) => c.id === selectedCircleId) || circles[0],
    [circles, selectedCircleId]
  );

  return (
    <>
      {/* Hidden audio element ensures remote voice plays clearly even during audio-only or minimized calls */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* FLOATING INCOMING CALL ALERT (visible anywhere inside Samvad!) */}
      {!currentCall && incomingCalls.length > 0 && (
        <div className="fixed top-20 right-3 left-3 sm:left-auto sm:w-96 z-[9965] rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#4C0519] text-white border-2 border-amber-300/80 shadow-2xl p-4 space-y-3">
          {(() => {
            const inc = incomingCalls[0];
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-11 h-11 rounded-2xl bg-amber-400 text-[#1C040B] flex items-center justify-center shrink-0 animate-pulse">
                      {inc.callType === 'video' ? (
                        <Video className="w-5 h-5" />
                      ) : (
                        <PhoneIncoming className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                        {inc.callType === 'video'
                          ? t('आने वाली वीडियो कॉल', 'Incoming Video Call')
                          : t('आने वाली ऑडियो कॉल', 'Incoming Audio Call')}
                      </div>
                      <div className="font-display text-sm font-black truncate">
                        {inc.hostName}
                      </div>
                      <div className="text-[11px] text-emerald-100 truncate">
                        {inc.circleName} · {t('कोड:', 'Code:')} {inc.roomCode}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDismissedIncomingIds((prev) => [...prev, inc.id]);
                      recordHistory(inc, 'missed', 0);
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>{t('अस्वीकार', 'Decline')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleJoinCall({ callId: inc.id })}
                    className="min-h-[40px] px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#064E3B] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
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

      {/* ACTIVE AUDIO / VIDEO CALL OVERLAY (Fullscreen or Minimized PiP Pill) */}
      {currentCall &&
        (callMinimized ? (
          <div className="fixed bottom-24 right-3 z-[9965] rounded-2xl bg-[#064E3B] text-white border-2 border-amber-300 shadow-2xl px-3.5 py-2.5 flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate max-w-[140px]">
                {currentCall.circleName}
              </div>
              <div className="font-mono-num text-[10px] text-amber-200">
                {currentCall.callType === 'video' ? 'Video' : 'Audio'} · {formatDuration(elapsedSec)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCallMinimized(false)}
              aria-label={t('कॉल बड़ा करें', 'Expand call')}
              className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleEndCall()}
              aria-label={t('कॉल काटें', 'End call')}
              className="w-8 h-8 rounded-xl bg-red-600 hover:bg-red-700 flex items-center justify-center cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="fixed inset-0 z-[9985] bg-gradient-to-b from-[#1a0208] via-[#0B1F1A] to-[#081210] text-white flex flex-col justify-between p-4 sm:p-6">
            {/* Call Top Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {t(
                      '100% कॉपीराइट-फ्री सुरक्षित WebRTC कॉल',
                      '100% Copyright-Free Encrypted WebRTC Call'
                    )}
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-black mt-1 truncate">
                  {currentCall.circleName}
                </h2>
                <p className="text-xs text-amber-200 font-mono-num">
                  {peerConnected
                    ? t(`कनेक्टेड · ${formatDuration(elapsedSec)}`, `Connected · ${formatDuration(elapsedSec)}`)
                    : t(
                        `रूम कोड: ${currentCall.roomCode} · साथी के जुड़ने का इंतज़ार (${formatDuration(elapsedSec)})`,
                        `Room Code: ${currentCall.roomCode} · Waiting for peer (${formatDuration(elapsedSec)})`
                      )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(currentCall.roomCode).catch(() => {});
                    setCopiedCode(true);
                    onToast(
                      t(
                        `कॉल रूम कोड ${currentCall.roomCode} कॉपी हो गया!`,
                        `Call Room Code ${currentCall.roomCode} copied!`
                      )
                    );
                    window.setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span className="font-mono-num">
                    {t('कोड:', 'Code:')} {currentCall.roomCode}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCallMinimized(true)}
                  aria-label={t('छोटा करें', 'Minimize call')}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {mediaNotice && (
              <div className="mx-auto max-w-md rounded-xl bg-amber-500/20 border border-amber-300/50 px-3.5 py-2 text-xs font-bold text-amber-100 text-center">
                {mediaNotice}
              </div>
            )}

            {/* Center Video / Audio Stage */}
            <div className="relative flex-1 my-4 rounded-3xl overflow-hidden border border-white/15 bg-black/45 flex items-center justify-center">
              {currentCall.callType === 'video' || !videoOff ? (
                <>
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className={`w-full h-full object-cover ${peerConnected ? 'block' : 'hidden'}`}
                  />
                  {!peerConnected && (
                    <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
                      <span className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500 to-[#4C0519] flex items-center justify-center text-2xl font-black ring-4 ring-amber-300/60 animate-pulse">
                        {myName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="font-display text-base font-extrabold">
                        {t(
                          'रूम कोड शेयर करें ताकि मित्र कॉल में जुड़ सकें',
                          'Share this Room Code so others can join live'
                        )}
                      </div>
                      <div className="px-4 py-2 rounded-2xl bg-white/10 border border-amber-300/50 font-mono-num text-2xl font-black tracking-widest text-amber-300">
                        {currentCall.roomCode}
                      </div>
                      <div className="text-xs text-white/75 flex items-center gap-1.5">
                        <Users className="w-4 h-4" />
                        <span>
                          {currentCall.participants.length}{' '}
                          {t('सदस्य रूम में हैं', 'participant(s) in room')}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Local Self-Camera Preview (Corner PiP) */}
                  {!videoOff && (
                    <div className="absolute bottom-3 right-3 w-28 sm:w-40 aspect-[3/4] rounded-2xl overflow-hidden bg-black border-2 border-amber-300/80 shadow-xl">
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
                <div className="flex flex-col items-center justify-center text-center p-6 space-y-4">
                  <div className="relative">
                    <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" />
                    <span className="relative w-24 h-24 rounded-full bg-gradient-to-br from-emerald-600 to-[#4C0519] flex items-center justify-center text-3xl font-black ring-4 ring-amber-300 shadow-2xl">
                      <PhoneCall className="w-10 h-10 text-amber-200" />
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="font-display text-lg font-black">
                      {peerConnected
                        ? currentCall.participants.find((p) => p.uid !== myUid)?.name ||
                          currentCall.circleName
                        : currentCall.circleName}
                    </div>
                    <div className="text-xs text-emerald-200 flex items-center justify-center gap-1.5">
                      <Volume2 className="w-4 h-4" />
                      <span>
                        {peerConnected
                          ? t('HD वॉइस कॉल लाइव है', 'HD Voice Call Live')
                          : t(
                              `रूम कोड ${currentCall.roomCode} पर कॉल रिंग हो रही है...`,
                              `Calling on Room Code ${currentCall.roomCode}...`
                            )}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Call Controls Dock */}
            <div className="flex flex-wrap items-center justify-center gap-3 pb-2">
              <button
                type="button"
                onClick={toggleMic}
                className={`h-12 px-4 rounded-2xl text-xs font-extrabold flex items-center gap-2 cursor-pointer ${
                  micMuted
                    ? 'bg-amber-400 text-[#1C040B]'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                <span>{micMuted ? t('म्यूट', 'Muted') : t('माइक', 'Mic')}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleVideo()}
                className={`h-12 px-4 rounded-2xl text-xs font-extrabold flex items-center gap-2 cursor-pointer ${
                  videoOff
                    ? 'bg-white/15 hover:bg-white/25 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {videoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                <span>{videoOff ? t('कैमरा ऑन', 'Camera On') : t('कैमरा ऑफ', 'Camera Off')}</span>
              </button>

              {!videoOff && (
                <button
                  type="button"
                  onClick={() => void handleFlipCamera()}
                  className="h-12 px-4 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{t('कैमरा पलटें', 'Flip')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleEndCall()}
                className="h-12 px-6 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
                <span>{t('कॉल काटें', 'End Call')}</span>
              </button>
            </div>
          </div>
        ))}

      {/* DEDICATED CALLS TAB VIEW */}
      {visible && (
        <div className="space-y-4">
          {/* Quick Start Audio & Video Calling Studio */}
          <section className="rounded-3xl bg-gradient-to-br from-[#FFF5F7] via-white to-emerald-50/70 border border-[#FECDD3] p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {t(
                      '100% कॉपीराइट-फ्री · बिना फोन नंबर प्राइवेट कॉलिंग',
                      '100% Copyright-Free · Zero Phone-Number Private Calling'
                    )}
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#4C0519] mt-1">
                  {t('संवाद ऑडियो व वीडियो कॉल हब', 'Samvad Audio & Video Calling Hub')}
                </h2>
                <p className="text-xs text-[#881337] mt-0.5">
                  {t(
                    'किसी भी चैट सर्किल से सीधे HD ऑडियो/वीडियो कॉल शुरू करें या 6-अंकों के रूम कोड से कॉल जॉइन करें।',
                    'Start an instant HD Audio or Video Call in any Samvad circle, or join live with a 6-digit Room Code.'
                  )}
                </p>
              </div>

              {!isVerifiedMember && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#FDE047]" />
                  <span>{t('कॉल के लिए Google Login करें', 'Google Sign In to Call')}</span>
                </button>
              )}
            </div>

            {/* Choose Circle/Room + Instant Video / Audio Call Buttons */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
              <div className="md:col-span-6 space-y-1.5">
                <label className="text-[11px] font-extrabold text-[#4C0519] block">
                  {t('कॉल के लिए सर्किल या रूम चुनें', 'Choose Circle / Secret Room to Call')}
                </label>
                <select
                  value={selectedCircleId}
                  onChange={(e) => setSelectedCircleId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-bold text-[#4C0519]"
                >
                  {circles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'hi' && c.nameHi ? c.nameHi : c.name}
                    </option>
                  ))}
                  <option value="direct-samvad-call">
                    {t('प्राइवेट 1-टू-1 कॉल रूम (कोड शेयर)', 'Private 1-to-1 Call Room (Share Code)')}
                  </option>
                </select>
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="button"
                  disabled={busyStarting || isBannedUser}
                  onClick={() =>
                    void handleStartCall(
                      'audio',
                      selectedCircleId,
                      selectedCircleId === 'direct-samvad-call'
                        ? t('प्राइवेट ऑडियो कॉल रूम', 'Private Audio Call Room')
                        : lang === 'hi' && selectedCircle?.nameHi
                          ? selectedCircle.nameHi
                          : selectedCircle?.name || 'DarshanSamvad Call'
                    )
                  }
                  className="w-full h-11 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  <span>{t('ऑडियो कॉल करें', 'Start Audio Call')}</span>
                </button>
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="button"
                  disabled={busyStarting || isBannedUser}
                  onClick={() =>
                    void handleStartCall(
                      'video',
                      selectedCircleId,
                      selectedCircleId === 'direct-samvad-call'
                        ? t('प्राइवेट वीडियो कॉल रूम', 'Private Video Call Room')
                        : lang === 'hi' && selectedCircle?.nameHi
                          ? selectedCircle.nameHi
                          : selectedCircle?.name || 'DarshanSamvad Call'
                    )
                  }
                  className="w-full h-11 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>{t('वीडियो कॉल करें', 'Start Video Call')}</span>
                </button>
              </div>
            </div>

            {/* Join Existing Call by 6-Digit Room Code */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!/^\d{6}$/.test(joinCodeInput.trim())) {
                  onToast(t('कृपया सही 6-अंकों का कॉल रूम कोड डालें।', 'Please enter a valid 6-digit Call Room Code.'));
                  return;
                }
                void handleJoinCall({ roomCode: joinCodeInput.trim() });
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-[#FECDD3]"
            >
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-[#9F1239] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={t(
                    'चल रही कॉल में जुड़ने के लिए 6-अंकों का कोड डालें...',
                    'Enter 6-digit Call Room Code to join live...'
                  )}
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-white border border-[#FDA4AF] text-xs font-mono-num text-[#4C0519]"
                />
              </div>
              <button
                type="submit"
                disabled={busyStarting || isBannedUser}
                className="h-11 px-5 rounded-xl bg-[#4C0519] hover:bg-[#3A0413] disabled:opacity-50 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                {t('कॉल जॉइन करें', 'Join Call')}
              </button>
            </form>
          </section>

          {/* LIVE ACTIVE CALL ROOMS RIGHT NOW */}
          <section className="rounded-3xl bg-white border border-[#FECDD3] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519] flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>
                  {t(
                    `लाइव एक्टिव कॉल रूम्स (${activeCalls.length})`,
                    `Live Active Call Rooms (${activeCalls.length})`
                  )}
                </span>
              </h3>
            </div>

            {activeCalls.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 text-xs text-[#881337]">
                {t(
                  'अभी कोई लाइव कॉल नहीं चल रही है — ऊपर से ऑडियो या वीडियो कॉल शुरू करें!',
                  'No active call rooms right now — tap Start Audio Call or Start Video Call above!'
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeCalls.map((call) => (
                  <div
                    key={call.id}
                    className="rounded-2xl bg-[#FFF5F7] border border-[#FDA4AF] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${
                          call.callType === 'video' ? 'bg-[#E11D48]' : 'bg-emerald-700'
                        }`}
                      >
                        {call.callType === 'video' ? (
                          <Video className="w-5 h-5" />
                        ) : (
                          <PhoneCall className="w-5 h-5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-extrabold text-[#4C0519] truncate">
                          {call.circleName}
                        </div>
                        <div className="text-[11px] text-[#881337] truncate">
                          {call.hostName} ·{' '}
                          <span className="font-mono-num font-bold">
                            {t('कोड:', 'Code:')} {call.roomCode}
                          </span>
                        </div>
                        <div className="text-[10px] font-bold text-emerald-800">
                          {call.participants.length} {t('जुड़े हैं', 'connected')} · {call.createdAtLabel}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleJoinCall({ callId: call.id })}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold shrink-0 cursor-pointer"
                    >
                      {currentCall?.id === call.id ? t('चालू है', 'In Call') : t('जॉइन', 'Join')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* RECENT CALL HISTORY */}
          <section className="rounded-3xl bg-white border border-[#FECDD3] p-5 space-y-3">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#4C0519] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#BE123C]" />
              <span>{t('हाल की कॉल्स (Call History)', 'Recent Call History')}</span>
            </h3>

            {callHistory.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF5F7] border border-[#FECDD3] p-4 text-xs text-[#881337]">
                {t(
                  'आपकी ऑडियो और वीडियो कॉल्स का इतिहास यहाँ दिखाई देगा।',
                  'Your Audio & Video Call history will appear here.'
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
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          item.direction === 'missed'
                            ? 'bg-red-50 text-red-700'
                            : item.callType === 'video'
                              ? 'bg-rose-50 text-[#BE123C]'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.callType === 'video' ? (
                          <Video className="w-4 h-4" />
                        ) : (
                          <Phone className="w-4 h-4" />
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
                          · {item.durationSec > 0 ? formatDuration(item.durationSec) : '00:00'} ·{' '}
                          {item.timestampLabel}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void handleStartCall(item.callType, item.circleId, item.circleName)
                      }
                      aria-label={t('वापस कॉल करें', 'Call back')}
                      className="min-h-[38px] px-3 rounded-xl bg-[#FFE4E8] hover:bg-[#FECDD3] text-[#4C0519] text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {item.callType === 'video' ? (
                        <Video className="w-3.5 h-3.5" />
                      ) : (
                        <Phone className="w-3.5 h-3.5" />
                      )}
                      <span>{t('कॉल', 'Call')}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
