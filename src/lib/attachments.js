/**
 * Photo and document attachments.
 *
 * Records keep only a small descriptor ({ id, name, type, size, store, driveId?, enc? }); the file itself lives in
 *  - the user's own Google Drive ("bloomjournal" folder, drive.file scope) when signed in. The bytes are
 *    AES-GCM encrypted in the browser first (key protected by the PIN), so Drive only holds unreadable
 *    "<id>.enc" files; or
 *  - IndexedDB in this browser in guest mode (those files stay on this device).
 */
import { driveDelete, driveDownload, driveUpload } from './drive';
import { loadToken } from './driveAuth';
import { decryptFile, encryptFile, getFileKey, onFileKeyChange } from './fileKey';
import { getUserId } from './storage';
import { uid } from './utils';

export const MAX_ATTACHMENT_BYTES = 1024 * 1024;

const DB_NAME = 'bloom-files';
const STORE = 'files';
const urlCache = new Map();
const driveIds = new Set();

// Decrypted previews must not outlive the PIN unlock
onFileKeyChange(() => {
  if (getFileKey()) return;
  driveIds.forEach((id) => {
    urlCache.get(id)?.then((u) => URL.revokeObjectURL(u)).catch(() => {});
    urlCache.delete(id);
  });
  driveIds.clear();
});

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb(mode, run) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const isImage = (att) => att?.type?.startsWith('image/');

export function formatSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export async function uploadAttachment(file) {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(`“${file.name}” is larger than ${formatSize(MAX_ATTACHMENT_BYTES)}.`);
  }
  const meta = { id: uid(), name: file.name, type: file.type || 'application/octet-stream', size: file.size };
  const owner = getUserId();
  let unreachable = false;
  if (owner) {
    const token = loadToken(owner);
    if (!token) throw new Error('Connect Google Drive to add files.');
    if (!getFileKey()) throw new Error('Unlock with your PIN to add files.');
    try {
      const encrypted = await encryptFile(file);
      const { id } = await driveUpload(token, encrypted, { name: `${meta.id}.enc`, type: 'application/octet-stream' });
      return { ...meta, store: 'drive', driveId: id, enc: 1 };
    } catch (err) {
      // "Failed to fetch": the request never reached Google (blocked network, proxy or extension)
      if (!(err instanceof TypeError)) throw err;
      console.warn('Bloom: Google Drive is unreachable, saving on this device instead', err);
      unreachable = true;
    }
  }
  await idb('readwrite', (s) => s.put(file, meta.id));
  return { ...meta, store: 'local', ...(unreachable ? { unreachable } : {}) };
}

/** Best effort: a failed delete only leaves an orphaned file behind (in Drive's "bloomjournal" folder). */
export async function removeAttachment(att) {
  try {
    const cached = urlCache.get(att.id);
    urlCache.delete(att.id);
    if (att.store === 'local') {
      await idb('readwrite', (s) => s.delete(att.id));
      if (cached) cached.then((u) => URL.revokeObjectURL(u)).catch(() => {});
    } else if (att.store === 'drive') {
      const token = loadToken(getUserId());
      if (token) await driveDelete(token, att.driveId);
    }
  } catch (err) {
    console.warn('Bloom: could not delete attachment', err);
  }
}

/** Blob URL for previews; rejects when the file can't be read right now (e.g. Drive not connected). */
export function getAttachmentUrl(att) {
  if (!urlCache.has(att.id)) {
    let promise;
    if (att.store === 'local') {
      promise = idb('readonly', (s) => s.get(att.id)).then((blob) => {
        if (!blob) throw new Error('This file is only available on the device where it was added.');
        return URL.createObjectURL(blob);
      });
    } else {
      const token = loadToken(getUserId());
      if (!token) promise = Promise.reject(new Error('Connect Google Drive to preview this file.'));
      else if (att.enc && !getFileKey()) promise = Promise.reject(new Error('Unlock with your PIN to view this file.'));
      else {
        promise = driveDownload(token, att.driveId)
          .then((blob) => (att.enc ? decryptFile(blob, att.type) : blob))
          .then((blob) => URL.createObjectURL(blob));
        driveIds.add(att.id);
      }
    }
    promise.catch(() => urlCache.delete(att.id));
    urlCache.set(att.id, promise);
  }
  return urlCache.get(att.id);
}

export async function openAttachment(att) {
  // Open the tab synchronously so the pop-up blocker allows it, then point it at the file
  const tab = window.open('', '_blank');
  const go = (url) => {
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  };
  try {
    go(await getAttachmentUrl(att));
  } catch (err) {
    // Files saved before encryption was added can still be opened in Drive's own viewer; encrypted ones can't
    if (att.store === 'drive' && att.link && !att.enc) go(att.link);
    else {
      tab?.close();
      window.alert(err.message || 'Couldn’t open this file.');
    }
  }
}
