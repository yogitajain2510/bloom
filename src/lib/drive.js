/** Minimal Google Drive v3 client for Bloom's attachments (drive.file scope). */
import { clearToken } from './driveAuth';
import { KEYS } from './defaults';
import { read, write } from './storage';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_NAME = 'bloomjournal';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

export class DriveAuthError extends Error {}

async function check(res) {
  if (res.ok) return res;
  const body = await res.json().catch(() => ({}));
  const message = body.error?.message || `Google Drive error (${res.status})`;
  if (res.status === 401) {
    clearToken();
    throw new DriveAuthError('Your Google Drive connection expired. Connect it again to continue.');
  }
  if (res.status === 403 && /not been used|disabled|accessNotConfigured/i.test(JSON.stringify(body))) {
    throw new Error('The Google Drive API isn’t enabled for this Firebase/Google Cloud project yet (see README).');
  }
  throw Object.assign(new Error(message), { status: res.status });
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function createFolder(token) {
  const res = await check(
    await fetch(`${API}/files?fields=id`, {
      method: 'POST',
      headers: { ...auth(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME }),
    }),
  );
  return (await res.json()).id;
}

async function ensureFolder(token, { fresh = false } = {}) {
  const saved = fresh ? '' : read(KEYS.driveFolder, '');
  if (saved) return saved;
  const q = encodeURIComponent(`name = '${FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`);
  const found = await (await check(await fetch(`${API}/files?q=${q}&fields=files(id)&pageSize=1`, { headers: auth(token) }))).json();
  const id = found.files?.[0]?.id || (await createFolder(token));
  write(KEYS.driveFolder, id);
  return id;
}

async function upload(token, file, name, type, folderId) {
  const boundary = `bloom${Math.random().toString(36).slice(2)}`;
  const metadata = { name, parents: [folderId] };
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\nContent-Type: ${type}\r\n\r\n`,
    file,
    `\r\n--${boundary}--`,
  ]);
  const res = await check(
    await fetch(`${UPLOAD}/files?uploadType=multipart&fields=id,webViewLink`, {
      method: 'POST',
      headers: { ...auth(token), 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    }),
  );
  return res.json();
}

/** Uploads into the "Bloom Files" folder (recreated if it was deleted); resolves { id, webViewLink }. */
export async function driveUpload(token, file, { name, type }) {
  let folderId = await ensureFolder(token);
  try {
    return await upload(token, file, name, type, folderId);
  } catch (err) {
    if (err.status !== 404) throw err;
    folderId = await ensureFolder(token, { fresh: true });
    return upload(token, file, name, type, folderId);
  }
}

export async function driveDownload(token, id) {
  const res = await check(await fetch(`${API}/files/${id}?alt=media`, { headers: auth(token) }));
  return res.blob();
}

export async function driveDelete(token, id) {
  const res = await fetch(`${API}/files/${id}`, { method: 'DELETE', headers: auth(token) });
  if (res.status === 401) clearToken();
  if (!res.ok && res.status !== 404) throw new Error(`Couldn’t delete the file from Google Drive (${res.status}).`);
}
