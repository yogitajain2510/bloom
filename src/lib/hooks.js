import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getStatus, read, subscribe, subscribeStatus, write } from './storage';
import { uid, formatMoney } from './utils';
import { removeAttachment } from './attachments';
import { DEFAULT_PAYMENT_MODES, DEFAULT_SETTINGS, KEYS } from './defaults';

const EMPTY_LIST = [];

export function usePersistentState(key, fallback) {
  const sub = useCallback((cb) => subscribe(key, cb), [key]);
  const value = useSyncExternalStore(sub, () => read(key, fallback));
  const setValue = useCallback(
    (next) => {
      const current = read(key, fallback);
      write(key, typeof next === 'function' ? next(current) : next);
    },
    [key, fallback],
  );
  return [value, setValue];
}

/** { mode: 'local' | 'cloud', ready, error } */
export function useStorageStatus() {
  return useSyncExternalStore(subscribeStatus, getStatus);
}

export function useCollection(key) {
  const [items, setItems] = usePersistentState(key, EMPTY_LIST);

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
      setItems((list) =>
        list.map((it) => (it.id === id ? { ...it, ...(typeof patch === 'function' ? patch(it) : patch) } : it)),
      ),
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

export function useSettings() {
  const [raw, setRaw] = usePersistentState(KEYS.settings, DEFAULT_SETTINGS);
  const settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...raw }), [raw]);
  return [settings, setRaw];
}

export function useMoney() {
  const [{ currency }] = useSettings();
  return useCallback((n) => formatMoney(n, currency), [currency]);
}

export function usePaymentModes() {
  return usePersistentState(KEYS.paymentModes, DEFAULT_PAYMENT_MODES);
}

/** Opens a page's "add" dialog when it's reached with ?new=1 (used by the home page's quick tasks). */
export function useQuickAdd(open) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('new') === '1';
  useEffect(() => {
    if (!wanted) return;
    open();
    setParams({}, { replace: true });
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const bind = (name) => ({
    name,
    value: values[name] ?? '',
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }));
  return { values, setValues, bind, set, reset: (next = initial) => setValues(next) };
}
