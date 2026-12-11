/**
 * Google Drive access token, shared with the Google Sheets sync (both use the drive.file scope, which only
 * lets Bloom see files it created itself). The token lasts an hour and is kept for this browser tab only.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import { auth } from './firebase';
import { gisEnabled, grantedScope, requestGoogleToken } from './googleIdentity';
import { SHEETS_SCOPE } from './sheets';
import { useAuth } from './auth';

export const DRIVE_SCOPE = SHEETS_SCOPE;

const TOKEN_KEY = 'bloom:sheets-token';
const EVENT = 'bloom-drive-token';

export function loadToken(uid) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY));
    return saved && saved.uid === uid && saved.exp > Date.now() ? saved.token : null;
  } catch {
    return null;
  }
}

export function saveToken(uid, token, expiresInSec = 3600) {
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ uid, token, exp: Date.now() + (expiresInSec - 300) * 1000 }));
  window.dispatchEvent(new Event(EVENT));
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(EVENT));
}

/** When the saved token should be renewed (a minute before it stops being used), or 0 when there is none. */
export function tokenRenewAt(uid) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY));
    return saved && saved.uid === uid ? saved.exp - 60 * 1000 : 0;
  } catch {
    return 0;
  }
}

/** Saves the Drive token handed out together with the Google sign-in, if the user granted Drive access. */
export function saveSignInToken(uid, res) {
  if (res && grantedScope(res, DRIVE_SCOPE)) saveToken(uid, res.access_token, Number(res.expires_in) || 3600);
}

/**
 * Renews the token without any pop-up. Works while the user is still signed in to Google in this browser and
 * has already allowed Bloom; resolves null when Google needs the user to interact again.
 */
export async function refreshDriveTokenSilently() {
  const current = auth.currentUser;
  if (!current || !gisEnabled) return null;
  try {
    const res = await requestGoogleToken({ scope: DRIVE_SCOPE, prompt: 'none', loginHint: current.email ?? '' });
    if (!grantedScope(res, DRIVE_SCOPE)) return null;
    saveToken(current.uid, res.access_token, Number(res.expires_in) || 3600);
    return res.access_token;
  } catch {
    return null;
  }
}

/** Opens Google's consent pop-up; must run from a click handler. */
export async function requestDriveToken() {
  const current = auth.currentUser;
  if (!current) throw new Error('Sign in to Bloom first.');
  if (gisEnabled) {
    const res = await requestGoogleToken({ scope: DRIVE_SCOPE, loginHint: current.email ?? '' });
    if (!grantedScope(res, DRIVE_SCOPE)) {
      throw new Error('Please allow Bloom to “See, edit, create and delete only the Google Drive files you use with this app”.');
    }
    saveToken(current.uid, res.access_token, Number(res.expires_in) || 3600);
    return res.access_token;
  }
  const provider = new GoogleAuthProvider();
  provider.addScope(DRIVE_SCOPE);
  provider.setCustomParameters({ login_hint: current.email ?? '' });
  const result = await reauthenticateWithPopup(current, provider);
  const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
  if (!token) throw new Error('Google didn’t grant access to Drive. Please try again.');
  saveToken(result.user.uid, token);
  return token;
}

const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
export const onDriveToken = subscribe;

/** { signedIn, connected, connect } for the current account. */
export function useDrive() {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const token = useSyncExternalStore(subscribe, () => (uid ? loadToken(uid) : null));
  const connect = useCallback(() => requestDriveToken(), []);
  return { signedIn: Boolean(uid), connected: Boolean(token), connect };
}
