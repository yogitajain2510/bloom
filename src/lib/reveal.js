import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'bloom:reveal-personal';
const EVENT = 'bloom-reveal-personal';

const read = () => {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

/** Whether the home page's personal details (cycle, money, journal) are showing. Hidden again for each new browser session. */
export function useReveal() {
  const revealed = useSyncExternalStore(subscribe, read);
  const set = useCallback((value) => {
    try {
      sessionStorage.setItem(KEY, value ? '1' : '0');
    } catch {
      // not persisted
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [revealed, set];
}
