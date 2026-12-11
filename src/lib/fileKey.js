/**
 * In-memory key used to encrypt files before they are uploaded to Google Drive.
 *
 * The key is random, generated once per account and stored only in wrapped form (encrypted with the key
 * derived from the journal PIN, see vault.js). It exists in memory only while the PIN is unlocked.
 */
import { useSyncExternalStore } from 'react';

let key = null;
const listeners = new Set();

export const getFileKey = () => key;

export function setFileKey(next) {
  key = next;
  listeners.forEach((cb) => cb());
}

export const onFileKeyChange = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** True while the PIN is unlocked and files can be encrypted or decrypted. */
export const useFileKeyReady = () => useSyncExternalStore(onFileKeyChange, () => key !== null);

export const importFileKey = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

/** AES-GCM: the result is a 12-byte IV followed by the ciphertext. */
export async function encryptFile(file) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await file.arrayBuffer());
  return new Blob([iv, ciphertext], { type: 'application/octet-stream' });
}

export async function decryptFile(blob, type) {
  const bytes = await blob.arrayBuffer();
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return new Blob([plain], { type });
}
