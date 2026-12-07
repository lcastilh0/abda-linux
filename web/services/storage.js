import { onOsc777, onVmReady, sendCommand, isVmReady } from '../core/runtime.js';
import { showToast } from '../core/utils.js';

const DB_NAME = 'abda-linux-persistence';
const STORE_NAME = 'snapshots';
const KEY_ROOT = 'root_tar_gz_b64';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBackupToDb(b64) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ b64, updatedAt: Date.now() }, KEY_ROOT);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadBackupFromDb() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(KEY_ROOT);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function clearBackupFromDb() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(KEY_ROOT);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function triggerBackup() {
  if (!isVmReady()) return;
  sendCommand(' /usr/local/bin/abda-sync backup', false);
}

export function initPersistenceService() {
  onOsc777((payload) => {
    if (!payload.startsWith('BACKUP:')) return false;
    const b64 = payload.slice(7).trim();
    if (!b64) return true;
    saveBackupToDb(b64)
      .then(() => showToast('Saved /root files to browser storage!'))
      .catch((err) => console.error('Persistence save error:', err));
    return true;
  });

  // Automatically restore saved /root files after boot
  onVmReady(() => {
    setTimeout(async () => {
      try {
        const record = await loadBackupFromDb();
        if (record && record.b64) {
          sendCommand(
            ` echo '${record.b64}' | base64 -d | tar -xzf - -C /root 2>/dev/null && /usr/local/bin/abda-sync tree /root`,
            false
          );
          showToast('Restored your saved files!');
        }
      } catch (err) {
        console.error('Persistence restore error:', err);
      }
    }, 1800);
  });
}
