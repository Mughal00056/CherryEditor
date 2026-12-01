import { AppSettings, MediaAsset, VideoProject } from '../types/editor';

const DB_NAME = 'cherry_editor_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_MEDIA = 'media_blobs';
const SETTINGS_KEY = 'cherry_editor_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultFps: 30,
  defaultResolution: '1080P',
  autoSave: true,
  hardwareAcceleration: true,
  previewQuality: 'high',
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export async function getAllProjects(): Promise<VideoProject[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as VideoProject[]) || [];
        resolve(list.sort((a, b) => b.updatedAt - a.updatedAt));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveProjectToDB(project: VideoProject): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      store.put({ ...project, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback ignored
  }
}

export async function deleteProjectFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback ignored
  }
}

interface StoredMediaRecord {
  id: string;
  name: string;
  type: 'video' | 'image' | 'audio';
  blob: Blob;
  thumbnailUrl: string;
  duration: number;
  width?: number;
  height?: number;
  waveform?: number[];
}

export async function saveMediaAssetToDB(
  asset: MediaAsset,
  blob: Blob
): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      const record: StoredMediaRecord = {
        id: asset.id,
        name: asset.name,
        type: asset.type,
        blob,
        thumbnailUrl: asset.thumbnailUrl,
        duration: asset.duration,
        width: asset.width,
        height: asset.height,
        waveform: asset.waveform,
      };
      tx.objectStore(STORE_MEDIA).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error
  }
}

export async function getAllUserMediaAssets(): Promise<MediaAsset[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredMediaRecord[]) || [];
        const assets: MediaAsset[] = records.map((rec) => {
          const url = URL.createObjectURL(rec.blob);
          return {
            id: rec.id,
            name: rec.name,
            type: rec.type,
            src: url,
            thumbnailUrl: rec.type === 'image' ? url : rec.thumbnailUrl,
            duration: rec.duration,
            width: rec.width,
            height: rec.height,
            waveform: rec.waveform,
            isSample: false,
          };
        });
        resolve(assets);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function estimateStorageUsageMB(): Promise<string> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      const mb = (est.usage || 0) / (1024 * 1024);
      return `${mb.toFixed(1)} MB`;
    }
  } catch {
    // Ignore
  }
  return '2.4 MB';
}

export async function clearEditorCache(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_MEDIA], 'readwrite');
      tx.objectStore(STORE_MEDIA).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}
