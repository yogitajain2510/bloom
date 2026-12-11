import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../lib/auth';
import { DEFAULT_PAYMENT_MODES, EMPTY_OBJ, KEYS } from '../lib/defaults';
import { clearToken, loadToken, onDriveToken, refreshDriveTokenSilently, requestDriveToken, tokenRenewAt } from '../lib/driveAuth';
import { gisEnabled } from '../lib/googleIdentity';
import { usePersistentState, useStorageStatus } from '../lib/hooks';
import { read, subscribe, write } from '../lib/storage';
import { createSpreadsheet, SheetsAuthError, syncSheets } from '../lib/sheets';
import { SheetsContext } from '../lib/sheetsContext';

const AUTO_SYNC_MS = 5 * 60 * 1000;
const CHANGE_DEBOUNCE_MS = 4000;
const WATCHED_KEYS = [KEYS.expenses, KEYS.earnings, KEYS.investments, KEYS.paymentModes];
const EMPTY_LIST = [];

function friendlyError(err) {
  if (err.code === 'api-disabled') return 'The Google Sheets API isn’t enabled for this Firebase project yet (see README).';
  if (err.code === 'not-found') return 'Bloom can’t find the connected sheet. It may have been deleted. Disconnect and create a new one.';
  if (err.code === 'auth/user-mismatch') return 'Please choose the same Google account you’re signed in to Bloom with.';
  if (err.code === 'auth/popup-blocked') return 'Your browser blocked the Google pop-up. Allow pop-ups for this site and try again.';
  return err.message || 'Something went wrong while syncing.';
}

const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

export default function SheetsSyncProvider({ children }) {
  const { enabled, user } = useAuth();
  const storage = useStorageStatus();
  const [state] = usePersistentState(KEYS.sheetsSync, EMPTY_OBJ);
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState('');
  const [tokenVersion, setTokenVersion] = useState(0);

  const uid = user?.uid ?? null;
  const cloudReady = Boolean(uid) && storage.mode === 'cloud' && storage.ready;
  const connected = cloudReady && Boolean(state.spreadsheetId);
  // tokenVersion re-renders this after the token is saved or cleared
  const hasToken = tokenVersion >= 0 && Boolean(uid && loadToken(uid));

  const running = useRef(false);
  const queued = useRef(false);
  const applying = useRef(false);
  const syncRef = useRef(null);

  const requestToken = useCallback(() => requestDriveToken(), []);

  // The Drive token is shared with file attachments, so re-render when it's saved or cleared elsewhere
  useEffect(() => onDriveToken(() => setTokenVersion((v) => v + 1)), []);

  const syncNow = useCallback(async () => {
    if (!uid) return;
    if (running.current) {
      queued.current = true;
      return;
    }
    const current = read(KEYS.sheetsSync, EMPTY_OBJ);
    if (!current.spreadsheetId) return;
    const token = loadToken(uid);
    if (!token) {
      setPhase('reconnect');
      return;
    }

    running.current = true;
    setPhase('syncing');
    try {
      const data = Object.fromEntries([KEYS.expenses, KEYS.earnings, KEYS.investments].map((k) => [k, read(k, EMPTY_LIST)]));
      const modes = read(KEYS.paymentModes, DEFAULT_PAYMENT_MODES);
      const result = await syncSheets({ token, state: current, data, modes });

      applying.current = true;
      Object.entries(result.appUpdates).forEach(([key, list]) => write(key, list));
      if (result.newModes.length) write(KEYS.paymentModes, [...modes, ...result.newModes]);
      write(KEYS.sheetsSync, {
        ...read(KEYS.sheetsSync, EMPTY_OBJ),
        base: result.base,
        validationHash: result.validationHash,
        lastSync: new Date().toISOString(),
      });
      setError('');
      setPhase('idle');
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        clearToken();
        setTokenVersion((v) => v + 1);
        setPhase('reconnect');
      } else {
        console.error('Bloom: Google Sheets sync failed', err);
        setError(friendlyError(err));
        setPhase('error');
      }
    } finally {
      applying.current = false;
      running.current = false;
      if (queued.current) {
        queued.current = false;
        setTimeout(() => syncRef.current(), 500);
      }
    }
  }, [uid]);

  useEffect(() => {
    syncRef.current = syncNow;
  }, [syncNow]);

  const connect = useCallback(async () => {
    setError('');
    try {
      const token = await requestToken();
      if (!read(KEYS.sheetsSync, EMPTY_OBJ).spreadsheetId) {
        setPhase('syncing');
        const sheet = await createSpreadsheet(token, read(KEYS.paymentModes, DEFAULT_PAYMENT_MODES));
        write(KEYS.sheetsSync, { ...sheet, base: {}, connectedAt: new Date().toISOString() });
      }
      await syncNow();
    } catch (err) {
      if (SILENT.has(err.code)) return;
      console.error('Bloom: could not connect Google Sheets', err);
      setError(friendlyError(err));
      setPhase('error');
    }
  }, [requestToken, syncNow]);

  const disconnect = useCallback(() => {
    write(KEYS.sheetsSync, {});
    clearToken();
    setTokenVersion((v) => v + 1);
    setError('');
    setPhase('idle');
  }, []);

  useEffect(() => {
    if (!uid) clearToken();
  }, [uid]);

  // Keep Google Drive/Sheets connected for as long as the user stays signed in: renew the token quietly
  // when it's missing (new tab, reload after expiry) and again shortly before it runs out
  useEffect(() => {
    if (!uid || !gisEnabled) return undefined;
    let cancelled = false;
    let timer;
    const schedule = () => {
      const at = tokenRenewAt(uid);
      // Retry in a minute if there is no token to base the next renewal on
      const delay = at ? Math.max(at - Date.now(), 5000) : 60 * 1000;
      timer = setTimeout(renew, delay);
    };
    const renew = async () => {
      if (cancelled) return;
      if (!loadToken(uid) || tokenRenewAt(uid) - Date.now() < 5000) await refreshDriveTokenSilently();
      if (!cancelled) schedule();
    };
    // Give a fresh sign-in a moment to store its own token before checking
    timer = setTimeout(renew, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [uid]);

  // Auto-sync: on open, every few minutes, when returning to the tab, and shortly after any finance change
  useEffect(() => {
    if (!connected || !hasToken) return undefined;
    const initial = setTimeout(syncNow, 0);
    const interval = setInterval(syncNow, AUTO_SYNC_MS);

    const onFocus = () => {
      const last = Date.parse(read(KEYS.sheetsSync, EMPTY_OBJ).lastSync || 0);
      if (Date.now() - last > 60 * 1000) syncNow();
    };
    window.addEventListener('focus', onFocus);

    let timer;
    const onChange = () => {
      if (applying.current) return;
      clearTimeout(timer);
      timer = setTimeout(syncNow, CHANGE_DEBOUNCE_MS);
    };
    const unsubscribers = WATCHED_KEYS.map((k) => subscribe(k, onChange));

    return () => {
      clearTimeout(initial);
      clearInterval(interval);
      clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
      unsubscribers.forEach((u) => u());
    };
  }, [connected, hasToken, syncNow]);

  const value = useMemo(
    () => ({
      available: enabled && Boolean(uid),
      connected,
      phase: connected && !hasToken && phase !== 'syncing' ? 'reconnect' : phase,
      error,
      state,
      connect,
      reconnect: connect,
      syncNow,
      disconnect,
    }),
    [enabled, uid, connected, hasToken, phase, error, state, connect, syncNow, disconnect],
  );

  return <SheetsContext.Provider value={value}>{children}</SheetsContext.Provider>;
}
