import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);

export const toKey = (date) => format(date, 'yyyy-MM-dd');
export const todayKey = () => toKey(new Date());
export const fromKey = (key) => parseISO(key);
export const shiftKey = (key, days) => toKey(addDays(parseISO(key), days));

export const sum = (arr, fn = (x) => x) => arr.reduce((total, x) => total + (Number(fn(x)) || 0), 0);

export function formatMoney(n, currency = 'INR') {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(n || 0);
  } catch {
    return `${currency} ${Math.round(n || 0)}`;
  }
}

export function relativeDay(key) {
  const diff = differenceInCalendarDays(parseISO(key), new Date());
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return diff < 0 ? `${-diff} days ago` : `In ${diff} days`;
}

/** Consecutive-day streak ending today (or yesterday if today isn't logged yet). */
export function streak(dateKeys) {
  const set = new Set(dateKeys);
  let day = new Date();
  if (!set.has(toKey(day))) day = addDays(day, -1);
  let count = 0;
  while (set.has(toKey(day))) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

export function groupBy(arr, fn) {
  return arr.reduce((acc, item) => {
    const k = fn(item);
    (acc[k] ||= []).push(item);
    return acc;
  }, {});
}

export const colorFor = (list, value) => list.find((x) => x.value === value)?.color ?? '#9C8A8E';

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
