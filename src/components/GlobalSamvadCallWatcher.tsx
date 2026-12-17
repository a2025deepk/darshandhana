import { Phone, PhoneIncoming, PhoneOff, ShieldCheck, Video } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppLanguage } from '../context/LanguageContext';
import { auth } from '../firebase';
import { sendSystemNotification } from '../services/pushNotifications';
import type { SamvadCallSession } from './SamvadCallsPanel';

interface GlobalSamvadCallWatcherProps {
  active: boolean;
  myUid: string;
  myName: string;
  myEmail: string;
  myPhoneHint?: string;
  notificationsEnabled: boolean;
  onAcceptCall: (call: SamvadCallSession) => void;
}

const MY_PHONE_STORAGE_KEY = 'darshandhana_samvad_my_phone_v1';
const COMPLETED_AUTH_KEY = 'darshandhana_completed_auth_v1';

interface StoredAuthShape {
  uid?: string;
  name?: string;
  email?: string;
  phone?: string;
}

function readStoredPhoneDigits(phoneHint?: string): string {
  if (phoneHint) {
    const d = phoneHint.replace(/\D/g, '');
    if (d.length >= 7) return d;
  }
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(MY_PHONE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { phone?: string; digits?: string };
      const d = (parsed?.digits || parsed?.phone || '').replace(/\D/g, '');
      if (d.length >= 7) return d;
    }
    const acctRaw =
      window.localStorage.getItem(COMPLETED_AUTH_KEY) ||
      window.sessionStorage.getItem(COMPLETED_AUTH_KEY);
    if (acctRaw) {
      const acct = JSON.parse(acctRaw) as StoredAuthShape;
      const d = (acct?.phone || '').replace(/\D/g, '');
      if (d.length >= 7) return d;
    }
  } catch {
    // ignore storage limits
  }
  return '';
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

function playIncomingRingTone(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 987.77].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      gain.gain.setValueAtTime(0.001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.085, now + idx * 0.13 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.26);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 950);
  } catch {
    // ignore audio block
  }
}

async function buildWatcherHeaders(
  uid: string,
  name: string,
  email: string
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) headers['X-Firebase-Auth'] = token;
  } catch {
    // ignore
  }
  if (uid) {
    headers['X-App-Account-Uid'] = uid;
    headers['X-App-Account-Name'] = name || 'Darshan Member';
    headers['X-App-Account-Email'] = email || '';
  }
  return headers;
}

export function GlobalSamvadCallWatcher({
  active,
  myUid,
  myName,
  myEmail,
  myPhoneHint,
  notificationsEnabled,
  onAcceptCall,
}: GlobalSamvadCallWatcherProps) {
  const { t } = useAppLanguage();
  const [myPhoneDigits, setMyPhoneDigits] = useState<string>(() =>
    readStoredPhoneDigits(myPhoneHint)
  );
  const [activeCalls, setActiveCalls] = useState<SamvadCallSession[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const myUidRef = useRef(myUid);
  myUidRef.current = myUid;
  const myPhoneDigitsRef = useRef(myPhoneDigits);
  myPhoneDigitsRef.current = myPhoneDigits;
  const notifEnabledRef = useRef(notificationsEnabled);
  notifEnabledRef.current = notificationsEnabled;
  const announcedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const next = readStoredPhoneDigits(myPhoneHint);
    if (next) setMyPhoneDigits(next);
  }, [myPhoneHint, myUid]);

  // Sync saved calling number from backend once user is logged in
  useEffect(() => {
    if (!active || !myUid) return;
    let cancelled = false;
    void (async () => {
      try {
        const headers = await buildWatcherHeaders(myUid, myName, myEmail);
        const res = await fetch('/api/samvad/my-phone', { headers });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { phone?: string; digits?: string };
        const d = (data.digits || data.phone || '').replace(/\D/g, '');
        if (d.length >= 7) {
          setMyPhoneDigits(d);
        } else {
          const fallback = readStoredPhoneDigits(myPhoneHint);
          if (fallback.length >= 7) {
            setMyPhoneDigits(fallback);
            await fetch('/api/samvad/my-phone', {
              method: 'POST',
              headers,
              body: JSON.stringify({ phone: myPhoneHint || fallback }),
            }).catch(() => {});
          }
        }
      } catch {
        // ignore offline
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [active, myEmail, myName, myPhoneHint, myUid]);

  // Global WebSocket + Polling listener whenever user is outside DarshanSamvad tab
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const connectWs = async () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/samvad-calls`;
      try {
        ws = new WebSocket(wsUrl);
        ws.onopen = async () => {
          if (!ws || ws.readyState !== WebSocket.OPEN) return;
          const phoneDigits = myPhoneDigitsRef.current;
          try {
            const token = await auth.currentUser?.getIdToken();
            if (token && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'auth', token, phoneDigits }));
            } else if (myUidRef.current && ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'auth',
                  accountUid: myUidRef.current,
                  accountName: myName,
                  accountEmail: myEmail,
                  phoneDigits,
                })
              );
            } else if (phoneDigits && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'presence:ping', phoneDigits }));
            }
          } catch {
            // ignore
          }
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data || '{}')) as {
              type?: string;
              calls?: SamvadCallSession[];
              call?: SamvadCallSession;
            };
            if (msg.type === 'calls:snapshot' && Array.isArray(msg.calls)) {
              setActiveCalls(msg.calls);
            } else if (msg.type === 'call:incoming' && msg.call) {
              const inc = msg.call;
              setActiveCalls((prev) =>
                prev.some((c) => c.id === inc.id) ? prev : [inc, ...prev]
              );
            }
          } catch {
            // ignore
          }
        };

        ws.onclose = () => {
          if (!closed) {
            reconnectTimer = window.setTimeout(() => void connectWs(), 3000);
          }
        };
      } catch {
        // polling fallback continues below
      }
    };

    void connectWs();

    const syncPolling = async () => {
      try {
        const headers = await buildWatcherHeaders(myUidRef.current, myName, myEmail);
        const myPhone = myPhoneDigitsRef.current;
        const qs = myPhone ? `?myPhone=${encodeURIComponent(myPhone)}` : '';
        const res = await fetch(`/api/samvad/calls/state${qs}`, { headers, cache: 'no-store' });
        if (!res.ok || closed) return;
        const data = (await res.json()) as { calls?: SamvadCallSession[] };
        if (Array.isArray(data.calls)) {
          setActiveCalls(data.calls);
        }
      } catch {
        // ignore network error
      }
    };

    void syncPolling();
    const pollInterval = window.setInterval(() => void syncPolling(), 2800);
    pingTimer = window.setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN && myPhoneDigitsRef.current) {
        ws.send(JSON.stringify({ type: 'presence:ping', phoneDigits: myPhoneDigitsRef.current }));
      }
    }, 10_000);

    return () => {
      closed = true;
      window.clearInterval(pollInterval);
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [active, myEmail, myName, myPhoneDigits]);

  const incomingCalls = useMemo(() => {
    if (!active) return [];
    return activeCalls.filter((c) => {
      if (c.status === 'ended' || c.hostUid === myUid || dismissedIds.includes(c.id)) {
        return false;
      }
      if (c.targetPhoneDigits) {
        return myPhoneDigits ? phoneDigitsMatch(myPhoneDigits, c.targetPhoneDigits) : false;
      }
      return Boolean(myUid);
    });
  }, [active, activeCalls, dismissedIds, myPhoneDigits, myUid]);

  const topIncoming = incomingCalls[0] || null;

  // Looping ringtone + system notification while incoming call popup is visible
  useEffect(() => {
    if (!topIncoming) return;
    if (!announcedRef.current.has(topIncoming.id)) {
      announcedRef.current.add(topIncoming.id);
      if (notifEnabledRef.current) {
        void sendSystemNotification({
          title:
            topIncoming.callType === 'video'
              ? t('📹 DarshanSamvad वीडियो कॉल आ रही है', '📹 Incoming Video Call')
              : t('📞 DarshanSamvad ऑडियो कॉल आ रही है', '📞 Incoming Audio Call'),
          body: `${topIncoming.hostName}${topIncoming.targetPhone ? ` → ${topIncoming.targetPhone}` : ''}`,
          tag: `samvad-call-${topIncoming.id}`,
          source: 'samvad',
        });
      }
    }
    if (notifEnabledRef.current) {
      playIncomingRingTone();
    }
    const timer = window.setInterval(() => {
      if (notifEnabledRef.current) {
        playIncomingRingTone();
      }
    }, 2400);
    return () => window.clearInterval(timer);
  }, [t, topIncoming]);

  const handleDecline = async (call: SamvadCallSession) => {
    setDismissedIds((prev) => [...prev, call.id]);
    try {
      const headers = await buildWatcherHeaders(myUid, myName, myEmail);
      await fetch(`/api/samvad/calls/${encodeURIComponent(call.id)}/decline`, {
        method: 'POST',
        headers,
      });
    } catch {
      // ignore
    }
  };

  if (!active || !topIncoming) return null;

  return (
    <div className="fixed inset-0 z-[9992] bg-gradient-to-b from-[#064E3B]/98 via-[#0B221D]/98 to-[#081210]/98 backdrop-blur-md text-white flex flex-col items-center justify-between p-6">
      <div className="text-center space-y-1.5 pt-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/40 text-[11px] font-extrabold text-emerald-200 uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>
            {topIncoming.callType === 'video'
              ? t('आने वाली वीडियो कॉल · DarshanSamvad', 'Incoming Video Call · DarshanSamvad')
              : t('आने वाली ऑडियो कॉल · DarshanSamvad', 'Incoming Audio Call · DarshanSamvad')}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center text-center space-y-5 my-auto">
        <div className="relative">
          <span className="absolute -inset-5 rounded-full bg-emerald-400/30 animate-ping" />
          <span className="relative w-28 h-28 rounded-full bg-gradient-to-br from-emerald-400 to-teal-700 text-[#052E16] flex items-center justify-center text-3xl font-black ring-4 ring-emerald-200/70 shadow-2xl">
            {topIncoming.callType === 'video' ? (
              <Video className="w-11 h-11" />
            ) : (
              <PhoneIncoming className="w-11 h-11" />
            )}
          </span>
        </div>

        <div className="space-y-1 max-w-xs">
          <h2 className="font-display text-2xl sm:text-3xl font-black truncate">
            {topIncoming.hostName}
          </h2>
          <p className="font-mono-num text-sm font-bold text-emerald-200">
            {topIncoming.targetPhone || topIncoming.circleName}
          </p>
          <p className="text-xs text-white/80 font-semibold pt-1 animate-pulse">
            {t('कॉल आ रही है — उठाने के लिए हरा बटन दबाएं...', 'Ringing — tap Accept to answer...')}
          </p>
        </div>
      </div>

      <div className="w-full max-w-sm grid grid-cols-2 gap-4 pb-6">
        <button
          type="button"
          onClick={() => void handleDecline(topIncoming)}
          className="min-h-[56px] rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-xl cursor-pointer active:scale-95 transition"
        >
          <PhoneOff className="w-5 h-5" />
          <span>{t('काटें', 'Decline')}</span>
        </button>
        <button
          type="button"
          onClick={() => onAcceptCall(topIncoming)}
          className="min-h-[56px] rounded-full bg-emerald-400 hover:bg-emerald-300 text-[#052E16] text-sm font-extrabold flex items-center justify-center gap-2 shadow-xl cursor-pointer active:scale-95 transition"
        >
          {topIncoming.callType === 'video' ? (
            <Video className="w-5 h-5" />
          ) : (
            <Phone className="w-5 h-5" />
          )}
          <span>{t('उठाएं', 'Accept')}</span>
        </button>
      </div>
    </div>
  );
}
