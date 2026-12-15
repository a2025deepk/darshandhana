export interface LocalSamvadReport {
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

export interface LocalSamvadBannedUser {
  uid: string;
  email: string;
  name: string;
  handle: string;
  reason: string;
  bannedAt: string;
  bannedAtMs: number;
}

export interface LocalSamvadAuditEntry {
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

export interface LocalSamvadSafetyVault {
  reports: LocalSamvadReport[];
  bannedUsers: LocalSamvadBannedUser[];
  safetyAuditLog: LocalSamvadAuditEntry[];
  /** Private email map by post/moment ID — visible only inside Admin Safety Vault */
  authorEmailsByTargetId: Record<string, string>;
}

const VAULT_STORAGE_KEY = 'darshandhana_samvad_safety_vault_v1';

export function isBackendRouteMissing(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (res.status === 404 || res.status === 405) return true;
  // Static SPA hosts often serve index.html (200 text/html) for unknown /api/* paths
  if (res.status === 200 && !ct.includes('application/json')) return true;
  return false;
}

export function formatSamvadTimestamp(now = Date.now()): string {
  return new Date(now).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generateSecureSixDigitCode(): string {
  try {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  } catch {
    return String(100000 + Math.floor(Math.random() * 900000));
  }
}

export function loadLocalSafetyVault(): LocalSamvadSafetyVault {
  if (typeof window === 'undefined') {
    return { reports: [], bannedUsers: [], safetyAuditLog: [], authorEmailsByTargetId: {} };
  }
  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) {
      return { reports: [], bannedUsers: [], safetyAuditLog: [], authorEmailsByTargetId: {} };
    }
    const parsed = JSON.parse(raw) as Partial<LocalSamvadSafetyVault>;
    return {
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      bannedUsers: Array.isArray(parsed.bannedUsers) ? parsed.bannedUsers : [],
      safetyAuditLog: Array.isArray(parsed.safetyAuditLog) ? parsed.safetyAuditLog : [],
      authorEmailsByTargetId:
        parsed.authorEmailsByTargetId && typeof parsed.authorEmailsByTargetId === 'object'
          ? parsed.authorEmailsByTargetId
          : {},
    };
  } catch {
    return { reports: [], bannedUsers: [], safetyAuditLog: [], authorEmailsByTargetId: {} };
  }
}

export function saveLocalSafetyVault(vault: LocalSamvadSafetyVault): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
  } catch {
    // ignore storage quota issues
  }
}

export function findLocalBan(
  uid?: string | null,
  email?: string | null
): LocalSamvadBannedUser | null {
  const vault = loadLocalSafetyVault();
  const cleanUid = (uid || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  return (
    vault.bannedUsers.find(
      (b) =>
        (cleanUid && b.uid && b.uid === cleanUid) ||
        (cleanEmail && b.email && b.email.toLowerCase() === cleanEmail)
    ) || null
  );
}

export function recordTargetAuthorEmail(targetId: string, email: string): void {
  if (!targetId || !email) return;
  const vault = loadLocalSafetyVault();
  vault.authorEmailsByTargetId[targetId] = email.trim().toLowerCase();
  saveLocalSafetyVault(vault);
}

export function appendLocalSafetyAudit(
  entry: Omit<LocalSamvadAuditEntry, 'id' | 'createdAt' | 'createdAtMs'>
): void {
  const vault = loadLocalSafetyVault();
  const now = Date.now();
  const next: LocalSamvadAuditEntry = {
    ...entry,
    id: `laud-${now}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: formatSamvadTimestamp(now),
    createdAtMs: now,
  };
  vault.safetyAuditLog = [next, ...vault.safetyAuditLog].slice(0, 200);
  saveLocalSafetyVault(vault);
}

export function submitLocalSafetyReport(params: {
  targetType: 'message' | 'moment';
  targetId: string;
  targetAuthorUid: string;
  targetAuthorName: string;
  targetAuthorHandle: string;
  targetSnippet: string;
  reason: LocalSamvadReport['reason'];
  details: string;
  reporterUid: string;
  reporterEmail: string;
  reporterName: string;
}): { alreadyReported: boolean; autoHidden: boolean; reportCount: number } {
  const vault = loadLocalSafetyVault();
  const existing = vault.reports.find(
    (r) =>
      r.targetType === params.targetType &&
      r.targetId === params.targetId &&
      r.reporterUid === params.reporterUid
  );
  const existingCount = vault.reports.filter(
    (r) => r.targetType === params.targetType && r.targetId === params.targetId
  ).length;

  if (existing) {
    return { alreadyReported: true, autoHidden: false, reportCount: existingCount };
  }

  const now = Date.now();
  const report: LocalSamvadReport = {
    id: `lrep-${now}-${Math.random().toString(36).slice(2, 6)}`,
    targetType: params.targetType,
    targetId: params.targetId,
    targetAuthorUid: params.targetAuthorUid,
    targetAuthorName: params.targetAuthorName,
    targetAuthorHandle: params.targetAuthorHandle,
    targetAuthorEmail: vault.authorEmailsByTargetId[params.targetId],
    targetSnippet: params.targetSnippet.slice(0, 140),
    reason: params.reason,
    details: params.details.slice(0, 300),
    reporterUid: params.reporterUid,
    reporterEmail: params.reporterEmail,
    reporterName: params.reporterName,
    status: 'open',
    createdAt: formatSamvadTimestamp(now),
    createdAtMs: now,
  };

  vault.reports = [report, ...vault.reports].slice(0, 200);
  const reportCount = existingCount + 1;
  const autoHidden = reportCount >= 3;

  const auditEntry: LocalSamvadAuditEntry = {
    id: `laud-${now}-${Math.random().toString(36).slice(2, 6)}`,
    action: autoHidden ? 'auto_hidden_by_reports' : 'user_reported',
    actorUid: params.reporterUid,
    actorEmail: params.reporterEmail,
    actorHandle: params.reporterName,
    targetId: params.targetId,
    reason: autoHidden
      ? `Auto-hidden after ${reportCount} user reports (${params.reason})`
      : `Reported ${params.targetType}: ${params.reason}`,
    snippet: params.targetSnippet.slice(0, 140),
    createdAt: formatSamvadTimestamp(now),
    createdAtMs: now,
  };
  vault.safetyAuditLog = [auditEntry, ...vault.safetyAuditLog].slice(0, 200);

  saveLocalSafetyVault(vault);
  return { alreadyReported: false, autoHidden, reportCount };
}
