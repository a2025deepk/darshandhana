import { VideoFormat, VideoItem } from '../types';

export interface VideoEditConfig {
  trimStart: number;
  trimEnd: number; // 0 means full duration
  speed: number;
  filter:
    | 'none'
    | 'movie_trend'
    | 'cinema_gold'
    | 'noir_drama'
    | 'warm'
    | 'vivid'
    | 'bw'
    | 'bright'
    | 'vintage';
  videoVolume: number; // 0..1
  videoMuted: boolean;
  audioVolume: number; // 0..1
  audioOffset: number; // seconds
  brightness?: number; // 50..150
  contrast?: number; // 50..150
  saturation?: number; // 0..200
  aspectRatio?: '16:9' | '9:16' | '1:1';
  textOverlay?: string;
  textOverlayColor?: string;
  textOverlayPos?: 'top' | 'center' | 'bottom';
  audioPreset?: 'normal' | 'bass' | 'clarity' | 'echo';
  audioFade?: boolean;
  designBgUrl?: string;
}

export const DEFAULT_EDIT_CONFIG: VideoEditConfig = {
  trimStart: 0,
  trimEnd: 0,
  speed: 1,
  filter: 'none',
  videoVolume: 1,
  videoMuted: false,
  audioVolume: 0.85,
  audioOffset: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  aspectRatio: '9:16',
  textOverlay: '',
  textOverlayColor: '#FFFFFF',
  textOverlayPos: 'bottom',
  audioPreset: 'normal',
  audioFade: false,
  designBgUrl: '',
};

export interface CreatorDraft {
  id: string;
  savedAt: string;
  format: VideoFormat;
  mediaKind?: 'video' | 'audio';
  title: string;
  caption: string;
  category: string;
  creatorAge: string;
  city: string;
  stateName: string;
  country: string;
  language?: string;
  coverIdx: number;
  customThumbnail?: string;
  fileName?: string | null;
  audioFileName?: string | null;
  videoBlob?: Blob | null;
  audioBlob?: Blob | null;
  durationSec: number;
  editConfig: VideoEditConfig;
}

const DB_NAME = 'darshandhana_drafts_db_v1';
const STORE_NAME = 'drafts';
const MEDIA_DB_NAME = 'darshandhana_published_media_v1';
const MEDIA_STORE_NAME = 'publishedMedia';
const PUBLISHED_RECORDS_DB_NAME = 'darshandhana_published_records_v1';
const PUBLISHED_RECORDS_STORE_NAME = 'publishedRecords';

function openIdbWithGuard(
  dbName: string,
  storeName: string,
  timeoutMs = 15000
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('IndexedDB open timeout'));
      }
    }, timeoutMs);

    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName, { keyPath: 'id' });
      }
    };
    req.onblocked = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(new Error('IndexedDB blocked'));
      }
    };
    req.onsuccess = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(req.result);
      } else {
        req.result.close();
      }
    };
    req.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(req.error ?? new Error('Failed to open DB'));
      }
    };
  });
}

function openDraftsDb(): Promise<IDBDatabase> {
  return openIdbWithGuard(DB_NAME, STORE_NAME);
}

function openMediaDb(): Promise<IDBDatabase> {
  return openIdbWithGuard(MEDIA_DB_NAME, MEDIA_STORE_NAME);
}

export async function saveCreatorDraft(draft: CreatorDraft): Promise<void> {
  const db = await openDraftsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(draft);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save draft'));
    };
  });
}

export async function loadAllCreatorDrafts(): Promise<CreatorDraft[]> {
  try {
    const db = await openDraftsDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        db.close();
        const list = (req.result as CreatorDraft[]) || [];
        list.sort((a, b) => b.id.localeCompare(a.id));
        resolve(list);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to load drafts'));
      };
    });
  } catch {
    return [];
  }
}

export async function deleteCreatorDraft(draftId: string): Promise<void> {
  const db = await openDraftsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(draftId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete draft'));
    };
  });
}

export async function savePublishedMediaBlob(videoId: string, blob: Blob): Promise<void> {
  try {
    const buffer = await blob.arrayBuffer();
    const mimeType = blob.type || 'video/mp4';
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).put({ id: videoId, buffer, mimeType });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore IndexedDB quota/availability errors
  }
}

export async function loadAllPublishedMediaUrls(): Promise<Record<string, string>> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
      const req = tx.objectStore(MEDIA_STORE_NAME).getAll();
      req.onsuccess = () => {
        db.close();
        const rows =
          (req.result as Array<{
            id: string;
            blob?: Blob;
            buffer?: ArrayBuffer;
            mimeType?: string;
          }>) || [];
        const map: Record<string, string> = {};
        for (const row of rows) {
          if (!row?.id) continue;
          if (row.buffer instanceof ArrayBuffer && row.buffer.byteLength > 0) {
            const restored = new Blob([row.buffer], { type: row.mimeType || 'video/mp4' });
            map[row.id] = URL.createObjectURL(restored);
          } else if (row.blob instanceof Blob && row.blob.size > 0) {
            map[row.id] = URL.createObjectURL(row.blob);
          }
        }
        resolve(map);
      };
      req.onerror = () => {
        db.close();
        resolve({});
      };
    });
  } catch {
    return {};
  }
}

export async function deletePublishedMediaBlob(videoId: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).delete(videoId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore
  }
}

export async function savePublishedVideoRecord(
  video: VideoItem,
  blob?: Blob | null
): Promise<void> {
  try {
    const buffer = blob && blob.size > 0 ? await blob.arrayBuffer() : null;
    const mimeType = blob?.type || 'video/mp4';
    const db = await openIdbWithGuard(PUBLISHED_RECORDS_DB_NAME, PUBLISHED_RECORDS_STORE_NAME);
    const cleanVideo: VideoItem = {
      ...video,
      videoUrl: video.videoUrl?.startsWith('blob:') ? undefined : video.videoUrl,
    };
    await new Promise<void>((resolve) => {
      const tx = db.transaction(PUBLISHED_RECORDS_STORE_NAME, 'readwrite');
      tx.objectStore(PUBLISHED_RECORDS_STORE_NAME).put({
        id: video.id,
        video: cleanVideo,
        buffer,
        mimeType,
        savedAtMs: Date.now(),
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore IndexedDB quota/availability errors
  }
}

export async function loadAllPublishedVideoRecords(): Promise<
  Array<{ video: VideoItem; blobUrl?: string }>
> {
  try {
    const db = await openIdbWithGuard(PUBLISHED_RECORDS_DB_NAME, PUBLISHED_RECORDS_STORE_NAME);
    return await new Promise((resolve) => {
      const tx = db.transaction(PUBLISHED_RECORDS_STORE_NAME, 'readonly');
      const req = tx.objectStore(PUBLISHED_RECORDS_STORE_NAME).getAll();
      req.onsuccess = () => {
        db.close();
        const rows =
          (req.result as Array<{
            id: string;
            video?: VideoItem;
            blob?: Blob | null;
            buffer?: ArrayBuffer | null;
            mimeType?: string;
            savedAtMs?: number;
          }>) || [];
        rows.sort((a, b) => (b.savedAtMs ?? 0) - (a.savedAtMs ?? 0));
        const list: Array<{ video: VideoItem; blobUrl?: string }> = [];
        for (const row of rows) {
          if (!row?.video?.id) continue;
          let blobUrl: string | undefined;
          if (row.buffer instanceof ArrayBuffer && row.buffer.byteLength > 0) {
            const restored = new Blob([row.buffer], { type: row.mimeType || 'video/mp4' });
            blobUrl = URL.createObjectURL(restored);
          } else if (row.blob instanceof Blob && row.blob.size > 0) {
            blobUrl = URL.createObjectURL(row.blob);
          }
          list.push({ video: row.video, blobUrl });
        }
        resolve(list);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

export async function deletePublishedVideoRecord(videoId: string): Promise<void> {
  try {
    const db = await openIdbWithGuard(PUBLISHED_RECORDS_DB_NAME, PUBLISHED_RECORDS_STORE_NAME);
    await new Promise<void>((resolve) => {
      const tx = db.transaction(PUBLISHED_RECORDS_STORE_NAME, 'readwrite');
      tx.objectStore(PUBLISHED_RECORDS_STORE_NAME).delete(videoId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore
  }
}
