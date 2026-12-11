import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'bloom-theme';
const EVENT = 'bloom-theme-change';

function current() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#E9CAC2');
}

const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

/** Light is the default. The saved choice is applied before first paint by a script in index.html. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current);
  const setTheme = useCallback((next) => {
    apply(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // the choice just won't persist
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [theme, setTheme];
}
