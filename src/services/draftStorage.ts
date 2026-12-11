import { VideoFormat } from '../types';

export interface VideoEditConfig {
  trimStart: number;
  trimEnd: number; // 0 means full duration
  speed: number;
  filter: 'none' | 'warm' | 'vivid' | 'bw' | 'bright' | 'vintage';
  videoVolume: number; // 0..1
  videoMuted: boolean;
  audioVolume: number; // 0..1
  audioOffset: number; // seconds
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
};

export interface CreatorDraft {
  id: string;
  savedAt: string;
  format: VideoFormat;
  title: string;
  caption: string;
  category: string;
  creatorAge: string;
  city: string;
  stateName: string;
  country: string;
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

function openDraftsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open drafts DB'));
  });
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
