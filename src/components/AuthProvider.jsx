import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signInWithRedirect, signOut as fbSignOut,
} from 'firebase/auth';
import { auth, firebaseEnabled, googleProvider } from '../lib/firebase';
import { gisEnabled, requestGoogleToken } from '../lib/googleIdentity';
import { DRIVE_SCOPE, saveSignInToken, saveToken } from '../lib/driveAuth';
import { AuthContext } from '../lib/auth';
import { connectUser } from '../lib/storage';

const SILENT_ERRORS = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);
const GUEST_KEY = 'bloom:guest';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!firebaseEnabled);
  const [error, setError] = useState('');
  // Whether the visitor chose to skip the welcome page and use Bloom without an account
  const [guest, setGuest] = useState(() => localStorage.getItem(GUEST_KEY) === '1');

  const continueAsGuest = useCallback(() => {
    localStorage.setItem(GUEST_KEY, '1');
    setGuest(true);
  }, []);

  useEffect(() => {
    if (!firebaseEnabled) return undefined;
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setReady(true);
      connectUser(next);
    });
  }, []);

  const signIn = useCallback(async () => {
    if (!firebaseEnabled) return;
    setError('');
    try {
      if (gisEnabled) {
        // One consent covers sign-in plus Google Drive/Sheets, so there's no second pop-up later
        const res = await requestGoogleToken({ scope: `openid email profile ${DRIVE_SCOPE}`, prompt: 'select_account' });
        const result = await signInWithCredential(auth, GoogleAuthProvider.credential(null, res.access_token));
        saveSignInToken(result.user.uid, res);
      } else {
        const result = await signInWithPopup(auth, googleProvider);
        const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
        if (token) saveToken(result.user.uid, token);
      }
    } catch (err) {
      if (err.code === 'auth/popup-blocked' && !gisEnabled) {
        await signInWithRedirect(auth, googleProvider);
      } else if (err.code === 'auth/popup-blocked') {
        setError('Your browser blocked the Google pop-up. Allow pop-ups for this site and try again.');
      } else if (!SILENT_ERRORS.has(err.code)) {
        console.error('Bloom: sign-in failed', err);
        setError(
          err.code === 'gis/load-failed'
            ? err.message
            : err.code?.startsWith('gis/')
              ? `Google sign-in error: ${err.message}`
              : 'Sign-in didn’t work. Please try again.',
        );
      }
    }
  }, []);

  const signOut = useCallback(async () => {
    // Back to the welcome page after signing out
    localStorage.removeItem(GUEST_KEY);
    setGuest(false);
    if (firebaseEnabled) await fbSignOut(auth);
  }, []);

  const value = useMemo(
    () => ({ enabled: firebaseEnabled, ready, user, error, guest, signIn, signOut, continueAsGuest }),
    [ready, user, error, guest, signIn, signOut, continueAsGuest],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
