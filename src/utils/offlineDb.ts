import {PendingOfflineActivity, PendingOfflineAttendance} from '../types';

const DB_NAME = 'smart_time_pro_offline_v1';
const DB_VERSION = 1;
const STORE_ATTENDANCE = 'pending_attendance';
const STORE_ACTIVITIES = 'pending_activities';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ATTENDANCE)) {
        db.createObjectStore(STORE_ATTENDANCE, {keyPath: 'localId'});
      }
      if (!db.objectStoreNames.contains(STORE_ACTIVITIES)) {
        db.createObjectStore(STORE_ACTIVITIES, {keyPath: 'localId'});
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function enqueueOfflineAttendance(item: PendingOfflineAttendance): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ATTENDANCE, 'readwrite');
    tx.objectStore(STORE_ATTENDANCE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingAttendance(): Promise<PendingOfflineAttendance[]> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ATTENDANCE, 'readonly');
    const req = tx.objectStore(STORE_ATTENDANCE).getAll();
    req.onsuccess = () => resolve((req.result as PendingOfflineAttendance[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removePendingAttendance(localId: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ATTENDANCE, 'readwrite');
    tx.objectStore(STORE_ATTENDANCE).delete(localId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function enqueueOfflineActivity(item: PendingOfflineActivity): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, 'readwrite');
    tx.objectStore(STORE_ACTIVITIES).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingActivities(): Promise<PendingOfflineActivity[]> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, 'readonly');
    const req = tx.objectStore(STORE_ACTIVITIES).getAll();
    req.onsuccess = () => resolve((req.result as PendingOfflineActivity[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removePendingActivity(localId: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, 'readwrite');
    tx.objectStore(STORE_ACTIVITIES).delete(localId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
