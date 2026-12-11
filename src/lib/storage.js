/**
 * Storage adapter. Every read/write in the app goes through this module.
 *
 * - Guest mode: data lives in localStorage (keys prefixed with "bloom:").
 * - Cloud mode (signed in): data lives in Firestore at users/{uid}/data/{key} as { value, updatedAt }.
 *   Long lists are split across {key}, {key}~1, {key}~2… (with `parts` on the first document) to stay
 *   well under Firestore's 1 MB document limit.
 *   An in-memory cache serves synchronous reads; a live snapshot listener keeps it in sync.
 */
import { collection, doc, getDoc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './firebase';

const PREFIX = 'bloom:';
const STATUS_KEY = '__status__';
const CHUNK_SIZE = 1500;
const cache = new Map();
const listeners = new Map();
const remoteKeys = new Set();
const remoteDocs = new Map();

let uid = null;
let unsubscribeRemote = null;
let status = { mode: 'local', ready: true, error: null };

const fullKey = (key) => PREFIX + key;
const dataDoc = (key, owner = uid) => doc(db, 'users', owner, 'data', key);
const partId = (key, i) => `${key}~${i}`;
const baseKey = (id) => id.split('~')[0];

/** Adds the document writes for one key to a batch, splitting long arrays into parts. */
function batchValue(batch, owner, key, value, previousParts = 1) {
  const parts = Array.isArray(value) && value.length > CHUNK_SIZE
    ? Array.from({ length: Math.ceil(value.length / CHUNK_SIZE) }, (_, i) => value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE))
    : [value];
  const updatedAt = serverTimestamp();
  batch.set(dataDoc(key, owner), parts.length > 1 ? { value: parts[0], parts: parts.length, updatedAt } : { value, updatedAt });
  for (let i = 1; i < parts.length; i++) batch.set(dataDoc(partId(key, i), owner), { value: parts[i], updatedAt });
  for (let i = parts.length; i < previousParts; i++) batch.delete(dataDoc(partId(key, i), owner));
}

/** Rebuilds a key's value from its parts; returns undefined while parts are still arriving. */
function assemble(key) {
  const main = remoteDocs.get(key);
  if (!main) return undefined;
  const count = main.parts ?? 1;
  if (count === 1) return main.value;
  const chunks = [main.value];
  for (let i = 1; i < count; i++) {
    const part = remoteDocs.get(partId(key, i));
    if (!part) return undefined;
    chunks.push(part.value);
  }
  return chunks.flat();
}

function emit(key) {
  listeners.get(key)?.forEach((cb) => cb());
}

function emitAll() {
  listeners.forEach((set) => set.forEach((cb) => cb()));
}

function setStatus(patch) {
  status = { ...status, ...patch };
  emit(STATUS_KEY);
}

export const getUserId = () => uid;
export const getStatus = () => status;
export const subscribeStatus = (cb) => subscribe(STATUS_KEY, cb);

function readLocal(key) {
  try {
    const raw = localStorage.getItem(fullKey(key));
    return raw == null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function readAllLocal() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(PREFIX)) continue;
    const value = readLocal(k.slice(PREFIX.length));
    if (value !== undefined) data[k.slice(PREFIX.length)] = value;
  }
  return data;
}

export function read(key, fallback) {
  if (cache.has(key)) return cache.get(key);
  const value = uid ? fallback : (readLocal(key) ?? fallback);
  cache.set(key, value);
  return value;
}

export function write(key, value) {
  cache.set(key, value);
  if (uid) {
    remoteKeys.add(key);
    const batch = writeBatch(db);
    batchValue(batch, uid, key, value, remoteDocs.get(key)?.parts ?? 1);
    batch.commit().catch((err) => {
      console.error(`Bloom: failed to sync "${key}"`, err);
      setStatus({ error: 'Some changes couldn’t be saved to the cloud.' });
    });
  } else {
    try {
      localStorage.setItem(fullKey(key), JSON.stringify(value));
    } catch (err) {
      console.error(`Bloom: failed to save "${key}"`, err);
    }
  }
  emit(key);
}

export function subscribe(key, cb) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(cb);
  return () => listeners.get(key)?.delete(cb);
}

// Keep multiple open tabs in sync (guest mode; Firestore handles this in cloud mode)
window.addEventListener('storage', (e) => {
  if (uid || !e.key?.startsWith(PREFIX)) return;
  const key = e.key.slice(PREFIX.length);
  cache.delete(key);
  emit(key);
});

/**
 * Switch storage to the given Firebase user (or back to guest mode with null).
 * On a user's very first sign-in, data saved in this browser is copied to their account.
 */
export async function connectUser(user, { importLocal = true } = {}) {
  unsubscribeRemote?.();
  unsubscribeRemote = null;
  cache.clear();
  remoteKeys.clear();
  remoteDocs.clear();
  uid = user?.uid ?? null;

  if (!uid) {
    setStatus({ mode: 'local', ready: true, error: null });
    emitAll();
    return;
  }

  const currentUid = uid;
  setStatus({ mode: 'cloud', ready: false, error: null });
  emitAll();

  try {
    const profileRef = doc(db, 'users', currentUid);
    const profile = await getDoc(profileRef);
    if (uid !== currentUid) return;
    if (!profile.exists()) {
      const batch = writeBatch(db);
      if (importLocal) {
        Object.entries(readAllLocal()).forEach(([key, value]) => batchValue(batch, currentUid, key, value));
      }
      batch.set(profileRef, { email: user.email ?? null, name: user.displayName ?? null, createdAt: serverTimestamp() });
      await batch.commit();
    }
  } catch (err) {
    // Usually offline on first sign-in: skip the import for now, it will be retried next time
    console.warn('Bloom: could not prepare cloud profile', err);
  }
  if (uid !== currentUid) return;

  await new Promise((resolve) => {
    unsubscribeRemote = onSnapshot(
      collection(db, 'users', currentUid, 'data'),
      (snap) => {
        if (uid !== currentUid) return;
        const changed = new Set();
        snap.docChanges().forEach((change) => {
          if (change.type === 'removed') remoteDocs.delete(change.doc.id);
          else remoteDocs.set(change.doc.id, change.doc.data());
          changed.add(baseKey(change.doc.id));
        });
        changed.forEach((key) => {
          if (!remoteDocs.has(key)) {
            remoteKeys.delete(key);
            cache.delete(key);
            emit(key);
            return;
          }
          const value = assemble(key);
          if (value === undefined) return;
          remoteKeys.add(key);
          cache.set(key, value);
          emit(key);
        });
        if (!status.ready) setStatus({ ready: true });
        resolve();
      },
      (err) => {
        console.error('Bloom: cloud sync failed', err);
        setStatus({ ready: true, error: 'Couldn’t load your cloud data. Check your connection and Firestore rules.' });
        resolve();
      },
    );
  });
}

export function exportAll() {
  if (uid) return Object.fromEntries([...remoteKeys].map((k) => [k, cache.get(k)]));
  return readAllLocal();
}

export function importAll(data) {
  Object.entries(data).forEach(([key, value]) => write(key, value));
}

export async function clearAll() {
  if (uid) {
    const batch = writeBatch(db);
    remoteDocs.forEach((_, id) => batch.delete(dataDoc(id)));
    cache.clear();
    remoteKeys.clear();
    remoteDocs.clear();
    emitAll();
    await batch.commit();
    return;
  }
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
  cache.clear();
  emitAll();
}
