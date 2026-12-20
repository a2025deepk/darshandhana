export interface RealEngagementComment {
  id: string;
  author: string;
  handle: string;
  text: string;
  time: string;
  likes: number;
  avatarBg: string;
}

export interface RealEngagementVideoStats {
  views: number;
  likes: number;
  dislikes: number;
  comments: RealEngagementComment[];
}

export interface RealEngagementSnapshot {
  loaded: boolean;
  videos: Record<string, RealEngagementVideoStats>;
  channels: Record<string, number>;
  likedIds: Set<string>;
  dislikedIds: Set<string>;
  subscribedHandles: Set<string>;
}

export const ENGAGEMENT_WS_EVENT = 'darshandhana_engagement_event';
const ENGAGEMENT_LOCAL_CHANGE_EVENT = 'darshandhana_engagement_store_changed';
const VOTER_STORAGE_KEY = 'dd_device_voter_id_v1';
const ENGAGEMENT_BACKUP_KEY = 'darshandhana_engagement_backup_v1';

export function getSharedVoterId(): string {
  if (typeof window === 'undefined') return 'dev_guest';
  try {
    const existing = window.localStorage.getItem(VOTER_STORAGE_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VOTER_STORAGE_KEY, created);
    return created;
  } catch {
    return `dev_mem_${Math.random().toString(36).slice(2, 10)}`;
  }
}

const store: RealEngagementSnapshot = {
  loaded: false,
  videos: {},
  channels: {},
  likedIds: new Set(),
  dislikedIds: new Set(),
  subscribedHandles: new Set(),
};

function hydrateBackupOnce() {
  if (typeof window === 'undefined' || store.loaded) return;
  try {
    const raw = window.localStorage.getItem(ENGAGEMENT_BACKUP_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      videos?: Record<string, RealEngagementVideoStats>;
      channels?: Record<string, number>;
      likedIds?: string[];
      dislikedIds?: string[];
      subscribedHandles?: string[];
    };
    if (parsed.videos && typeof parsed.videos === 'object') {
      store.videos = { ...parsed.videos };
    }
    if (parsed.channels && typeof parsed.channels === 'object') {
      store.channels = { ...parsed.channels };
    }
    if (Array.isArray(parsed.likedIds)) store.likedIds = new Set(parsed.likedIds);
    if (Array.isArray(parsed.dislikedIds)) store.dislikedIds = new Set(parsed.dislikedIds);
    if (Array.isArray(parsed.subscribedHandles)) {
      store.subscribedHandles = new Set(parsed.subscribedHandles.map((h) => h.toLowerCase()));
    }
  } catch {
    // ignore corrupt backup
  }
}

function persistBackup() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ENGAGEMENT_BACKUP_KEY,
      JSON.stringify({
        videos: store.videos,
        channels: store.channels,
        likedIds: Array.from(store.likedIds),
        dislikedIds: Array.from(store.dislikedIds),
        subscribedHandles: Array.from(store.subscribedHandles),
      })
    );
  } catch {
    // ignore quota errors
  }
}

hydrateBackupOnce();

let inflightFetch: Promise<void> | null = null;
let listenersBound = false;

function emitStoreChange() {
  persistBackup();
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(ENGAGEMENT_LOCAL_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

function ensureVideoEntry(videoId: string): RealEngagementVideoStats {
  if (!store.videos[videoId]) {
    store.videos[videoId] = { views: 0, likes: 0, dislikes: 0, comments: [] };
  }
  return store.videos[videoId];
}

function bindGlobalWsListener() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  window.addEventListener(ENGAGEMENT_WS_EVENT, (ev: Event) => {
    const msg = (ev as CustomEvent<{
      kind?: 'view' | 'vote' | 'subscribe' | 'comment';
      videoId?: string;
      handle?: string;
      views?: number;
      likes?: number;
      dislikes?: number;
      subscribers?: number;
      comment?: RealEngagementComment;
    }>).detail;
    if (!msg?.kind) return;
    if (msg.kind === 'view' && msg.videoId && typeof msg.views === 'number') {
      ensureVideoEntry(msg.videoId).views = Math.max(0, msg.views);
      emitStoreChange();
    } else if (
      msg.kind === 'vote' &&
      msg.videoId &&
      typeof msg.likes === 'number' &&
      typeof msg.dislikes === 'number'
    ) {
      const entry = ensureVideoEntry(msg.videoId);
      entry.likes = Math.max(0, msg.likes);
      entry.dislikes = Math.max(0, msg.dislikes);
      emitStoreChange();
    } else if (msg.kind === 'subscribe' && msg.handle && typeof msg.subscribers === 'number') {
      store.channels[msg.handle.toLowerCase()] = Math.max(0, msg.subscribers);
      emitStoreChange();
    } else if (msg.kind === 'comment' && msg.videoId && msg.comment) {
      const entry = ensureVideoEntry(msg.videoId);
      entry.comments = [
        msg.comment,
        ...entry.comments.filter((c) => c.id !== msg.comment!.id),
      ].slice(0, 200);
      emitStoreChange();
    }
  });
}

export async function ensureEngagementLoaded(voterId?: string): Promise<void> {
  bindGlobalWsListener();
  if (store.loaded) return;
  if (inflightFetch) return inflightFetch;
  const activeVoter = voterId || getSharedVoterId();
  inflightFetch = (async () => {
    try {
      const res = await fetch(`/api/engagement?voterId=${encodeURIComponent(activeVoter)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        videos?: Record<string, RealEngagementVideoStats>;
        channels?: Record<string, number>;
        viewer?: {
          likedIds?: string[];
          dislikedIds?: string[];
          subscribedHandles?: string[];
        };
      };
      if (data.videos) {
        store.videos = { ...store.videos, ...data.videos };
      }
      if (data.channels) {
        store.channels = { ...store.channels, ...data.channels };
      }
      if (data.viewer) {
        if (Array.isArray(data.viewer.likedIds)) {
          data.viewer.likedIds.forEach((id) => store.likedIds.add(id));
        }
        if (Array.isArray(data.viewer.dislikedIds)) {
          data.viewer.dislikedIds.forEach((id) => store.dislikedIds.add(id));
        }
        if (Array.isArray(data.viewer.subscribedHandles)) {
          data.viewer.subscribedHandles.forEach((h) =>
            store.subscribedHandles.add(h.toLowerCase())
          );
        }
      }
      store.loaded = true;
      emitStoreChange();
    } catch {
      // non-blocking
    } finally {
      inflightFetch = null;
    }
  })();
  return inflightFetch;
}

export function getEngagementSnapshot(): RealEngagementSnapshot {
  bindGlobalWsListener();
  return {
    loaded: store.loaded,
    videos: store.videos,
    channels: store.channels,
    likedIds: new Set(store.likedIds),
    dislikedIds: new Set(store.dislikedIds),
    subscribedHandles: new Set(store.subscribedHandles),
  };
}

export function subscribeEngagementStore(listener: () => void): () => void {
  bindGlobalWsListener();
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(ENGAGEMENT_LOCAL_CHANGE_EVENT, listener);
  return () => window.removeEventListener(ENGAGEMENT_LOCAL_CHANGE_EVENT, listener);
}

export async function toggleEngagementVote(
  contentId: string,
  vote: 'like' | 'dislike',
  voterId?: string
): Promise<{ likes: number; dislikes: number; isLiked: boolean; isDisliked: boolean }> {
  const activeVoter = voterId || getSharedVoterId();
  const wasLiked = store.likedIds.has(contentId);
  const wasDisliked = store.dislikedIds.has(contentId);
  const nextVote: 'like' | 'dislike' | 'none' =
    vote === 'like' ? (wasLiked ? 'none' : 'like') : wasDisliked ? 'none' : 'dislike';

  const entry = ensureVideoEntry(contentId);
  if (wasLiked) {
    store.likedIds.delete(contentId);
    entry.likes = Math.max(0, entry.likes - 1);
  }
  if (wasDisliked) {
    store.dislikedIds.delete(contentId);
    entry.dislikes = Math.max(0, entry.dislikes - 1);
  }
  if (nextVote === 'like') {
    store.likedIds.add(contentId);
    entry.likes += 1;
  } else if (nextVote === 'dislike') {
    store.dislikedIds.add(contentId);
    entry.dislikes += 1;
  }
  emitStoreChange();

  try {
    const res = await fetch('/api/engagement/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId: contentId, voterId: activeVoter, vote: nextVote }),
    });
    if (res.ok) {
      const data = (await res.json()) as { likes?: number; dislikes?: number };
      if (typeof data.likes === 'number') entry.likes = Math.max(0, data.likes);
      if (typeof data.dislikes === 'number') entry.dislikes = Math.max(0, data.dislikes);
      emitStoreChange();
    }
  } catch {
    // keep optimistic update
  }

  return {
    likes: entry.likes,
    dislikes: entry.dislikes,
    isLiked: store.likedIds.has(contentId),
    isDisliked: store.dislikedIds.has(contentId),
  };
}

export async function toggleEngagementSubscribe(
  handle: string,
  voterId?: string
): Promise<{ subscribed: boolean; subscribers: number }> {
  const activeVoter = voterId || getSharedVoterId();
  const key = handle.trim().toLowerCase();
  const wasSub = store.subscribedHandles.has(key);
  const nextSub = !wasSub;

  if (nextSub) {
    store.subscribedHandles.add(key);
    store.channels[key] = Math.max(0, (store.channels[key] || 0) + 1);
  } else {
    store.subscribedHandles.delete(key);
    store.channels[key] = Math.max(0, (store.channels[key] || 0) - 1);
  }
  emitStoreChange();

  try {
    const res = await fetch('/api/engagement/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: key, voterId: activeVoter, subscribed: nextSub }),
    });
    if (res.ok) {
      const data = (await res.json()) as { subscribers?: number };
      if (typeof data.subscribers === 'number') {
        store.channels[key] = Math.max(0, data.subscribers);
        emitStoreChange();
      }
    }
  } catch {
    // keep optimistic state
  }

  return {
    subscribed: store.subscribedHandles.has(key),
    subscribers: store.channels[key] || 0,
  };
}

export async function postEngagementComment(
  contentId: string,
  text: string,
  authorName?: string,
  authorHandle?: string
): Promise<RealEngagementComment | null> {
  const cleanText = text.trim().slice(0, 500);
  if (!cleanText) return null;
  const author = (authorName || 'DarshanDhana Viewer').trim().slice(0, 60);
  const handle = (
    authorHandle ||
    `@${author
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 18) || 'viewer'}`
  ).slice(0, 60);
  const comment: RealEngagementComment = {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author,
    handle,
    text: cleanText,
    time: 'Just now',
    likes: 0,
    avatarBg: '#E11D48',
  };

  const entry = ensureVideoEntry(contentId);
  entry.comments = [comment, ...entry.comments.filter((c) => c.id !== comment.id)].slice(0, 200);
  emitStoreChange();

  try {
    const res = await fetch('/api/engagement/comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId: contentId, comment }),
    });
    if (res.ok) {
      const data = (await res.json()) as { comment?: RealEngagementComment };
      if (data.comment) {
        entry.comments = [
          data.comment,
          ...entry.comments.filter((c) => c.id !== data.comment!.id && c.id !== comment.id),
        ].slice(0, 200);
        emitStoreChange();
        return data.comment;
      }
    }
  } catch {
    // keep optimistic comment
  }
  return comment;
}
