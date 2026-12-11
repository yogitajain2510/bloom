/**
 * PIN vault for the journal (diary, learnings and events).
 *
 * Each record is encrypted on its own with AES-GCM before it reaches storage, so neither this device's
 * localStorage nor Firestore ever sees the text. The key is derived from the PIN with PBKDF2 and lives
 * only in memory: it is dropped when the journal is locked, after a few idle minutes, and when the
 * signed-in account changes. A forgotten PIN cannot be recovered.
 *
 * Storage format: the value under each journal key is an array of { enc: 1, iv, ct } envelopes.
 * KEYS.journalVault holds the salt, an encrypted check value used to verify the PIN, and the random key that
 * encrypts files sent to Google Drive (wrapped with the PIN-derived key).
 */
import { useCallback, useSyncExternalStore } from 'react';
import { getStatus, read, subscribe, subscribeStatus, write } from './storage';
import { usePersistentState } from './hooks';
import { removeAttachment } from './attachments';
import { importFileKey, setFileKey } from './fileKey';
import { KEYS } from './defaults';
import { uid } from './utils';

const ITERATIONS = 250000;
const IDLE_MS = 5 * 60 * 1000;
const CHECK = 'bloom-journal';
const VAULT_KEYS = [KEYS.journal, KEYS.learnings, KEYS.events];
const EMPTY = [];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let cryptoKey = null;
let data = {};
let signatures = {};
let sealed = new WeakMap();
let version = 0;
let idleTimer = null;
let unwatch = [];
const queues = {};
const listeners = new Set();

const emit = () => {
  version += 1;
  listeners.forEach((cb) => cb());
};
const subscribeVault = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

function b64(buffer) {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(pin, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function seal(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value)));
  return { enc: 1, iv: b64(iv), ct: b64(ct) };
}

async function open(key, envelope) {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(envelope.iv) }, key, unb64(envelope.ct));
  return JSON.parse(decoder.decode(plain));
}

const isEnvelope = (x) => Boolean(x) && x.enc === 1 && typeof x.ct === 'string';
const signature = (envelopes) => envelopes.map((e) => e.iv).join('|');

async function sealItem(key, item) {
  let envelope = sealed.get(item);
  if (!envelope) {
    envelope = await seal(key, item);
    sealed.set(item, envelope);
  }
  return envelope;
}

/** Encrypts and saves a key's records; saves are queued so they always land in order. */
function persist(storageKey) {
  const items = data[storageKey] ?? EMPTY;
  const key = cryptoKey;
  if (!key) return;
  queues[storageKey] = (queues[storageKey] ?? Promise.resolve()).then(async () => {
    const envelopes = await Promise.all(items.map((item) => sealItem(key, item)));
    signatures[storageKey] = signature(envelopes);
    write(storageKey, envelopes);
  });
}

async function loadKey(storageKey) {
  const raw = read(storageKey, EMPTY);
  const list = Array.isArray(raw) ? raw : EMPTY;
  let migrate = false;
  const items = (
    await Promise.all(
      list.map(async (el) => {
        if (!isEnvelope(el)) {
          migrate = true; // saved before the PIN was set: encrypt it now
          return el;
        }
        return open(cryptoKey, el).catch(() => null);
      }),
    )
  ).filter(Boolean);
  data = { ...data, [storageKey]: items };
  signatures[storageKey] = signature(list.filter(isEnvelope));
  if (migrate) persist(storageKey);
}

async function loadAll() {
  data = {};
  await Promise.all(VAULT_KEYS.map(loadKey));
}

function onRemoteChange(storageKey) {
  if (!cryptoKey) return;
  const raw = read(storageKey, EMPTY);
  const envelopes = Array.isArray(raw) ? raw.filter(isEnvelope) : [];
  if (signature(envelopes) === signatures[storageKey]) return;
  loadKey(storageKey).then(emit);
}

function touch() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(lock, IDLE_MS);
}

function stopWatching() {
  unwatch.forEach((off) => off());
  unwatch = [];
  ['pointerdown', 'keydown'].forEach((name) => window.removeEventListener(name, touch));
  clearTimeout(idleTimer);
}

function startWatching() {
  stopWatching();
  unwatch = VAULT_KEYS.map((k) => subscribe(k, () => onRemoteChange(k)));
  ['pointerdown', 'keydown'].forEach((name) => window.addEventListener(name, touch, { passive: true }));
  touch();
}

export function lock() {
  stopWatching();
  cryptoKey = null;
  setFileKey(null);
  data = {};
  signatures = {};
  sealed = new WeakMap();
  emit();
}

const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

export async function setupPin(pin) {
  const salt = randomBytes(16);
  const key = await derive(pin, salt, ITERATIONS);
  const check = await seal(key, CHECK);
  const fileKey = randomBytes(32);
  const fk = await seal(key, b64(fileKey));
  cryptoKey = key;
  sealed = new WeakMap();
  write(KEYS.journalVault, { v: 1, salt: b64(salt), iter: ITERATIONS, check, fk });
  setFileKey(await importFileKey(fileKey));
  await loadAll();
  startWatching();
  emit();
}

export async function unlock(pin) {
  const meta = read(KEYS.journalVault, null);
  if (!meta) throw new Error('No PIN has been set.');
  const key = await derive(pin, unb64(meta.salt), meta.iter);
  const ok = await open(key, meta.check).then((v) => v === CHECK, () => false);
  if (!ok) throw new Error('That PIN isn’t right.');

  let fileKey;
  if (meta.fk) {
    fileKey = unb64(await open(key, meta.fk));
  } else {
    // Vault created before file encryption existed: add the file key now
    fileKey = randomBytes(32);
    write(KEYS.journalVault, { ...meta, fk: await seal(key, b64(fileKey)) });
  }
  cryptoKey = key;
  sealed = new WeakMap();
  setFileKey(await importFileKey(fileKey));
  await loadAll();
  startWatching();
  emit();
}

/** Forgotten PIN: erases the journal for good and lets a new PIN be set. */
export function resetJournal() {
  lock();
  write(KEYS.journalVault, null);
  VAULT_KEYS.forEach((k) => write(k, []));
  emit();
}

// Drop the key whenever storage switches account or reloads
subscribeStatus(() => {
  if (!getStatus().ready) lock();
});

export function useVault() {
  useSyncExternalStore(subscribeVault, () => version);
  const [meta] = usePersistentState(KEYS.journalVault, null);
  const status = !meta ? 'unset' : cryptoKey ? 'unlocked' : 'locked';
  return { status, setup: setupPin, unlock, lock, reset: resetJournal };
}

/** Same shape as useCollection, but the records are only ever stored encrypted. */
export function useVaultCollection(storageKey) {
  const items = useSyncExternalStore(subscribeVault, () => data[storageKey] ?? EMPTY);

  const setItems = useCallback(
    (next) => {
      if (!cryptoKey) return;
      const current = data[storageKey] ?? EMPTY;
      data = { ...data, [storageKey]: typeof next === 'function' ? next(current) : next };
      persist(storageKey);
      emit();
    },
    [storageKey],
  );

  const add = useCallback(
    (item) => {
      const record = { id: uid(), createdAt: new Date().toISOString(), ...item };
      setItems((list) => [record, ...list]);
      return record;
    },
    [setItems],
  );

  const update = useCallback(
    (id, patch) =>
      setItems((list) => list.map((it) => (it.id === id ? { ...it, ...(typeof patch === 'function' ? patch(it) : patch) } : it))),
    [setItems],
  );

  const remove = useCallback(
    (id) =>
      setItems((list) => {
        list.find((it) => it.id === id)?.attachments?.forEach(removeAttachment);
        return list.filter((it) => it.id !== id);
      }),
    [setItems],
  );

  return { items, add, update, remove, setItems };
}
