import { addDays, differenceInCalendarDays, eachDayOfInterval, parseISO } from 'date-fns';
import { toKey } from './utils';

export const DEFAULT_CYCLE = { cycleLength: 28, periodLength: 5 };

export const PHASES = {
  menstrual: {
    label: 'Menstrual',
    color: '#D95C6A',
    mood: 'Energy may be lower. Be gentle with yourself and rest more.',
    eat: 'Iron-rich foods like spinach, lentils, dates and dark chocolate. Warm soups and ginger tea help with cramps.',
    move: 'Gentle yoga, stretching and slow walks.',
    care: 'Skin can be sensitive. Stick to hydrating, calming products.',
  },
  follicular: {
    label: 'Follicular',
    color: '#E39A7C',
    mood: 'Rising energy and creativity. A great time to start new things.',
    eat: 'Fresh, light foods: leafy greens, sprouts, fermented foods and lean protein.',
    move: 'Try new workouts. Cardio, strength and dance all work well.',
    care: 'Skin is usually at its best. A good time for active ingredients.',
  },
  ovulation: {
    label: 'Ovulation',
    color: '#E0A040',
    mood: 'Peak energy and confidence. Schedule big conversations now.',
    eat: 'Fibre-rich vegetables, berries, whole grains and plenty of water.',
    move: 'HIIT, heavy lifts and challenging classes. Go for those PRs!',
    care: 'Oil can increase. Use a light moisturiser and a gentle exfoliant.',
  },
  luteal: {
    label: 'Luteal',
    color: '#A78BB0',
    mood: 'Energy winds down and cravings may rise. Slow down and nest.',
    eat: 'Complex carbs and magnesium: sweet potato, pumpkin seeds, bananas, dark chocolate.',
    move: 'Moderate strength, pilates, swimming and long walks.',
    care: 'Breakouts are common. Try clay masks and salicylic acid.',
  },
};

const avg = (arr) => Math.round(arr.reduce((s, x) => s + x, 0) / arr.length);

export function analyzeCycle(periods, settings, today = new Date()) {
  const cfg = { ...DEFAULT_CYCLE, ...settings };
  const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start));

  const gaps = [];
  for (let i = 1; i < sorted.length; i++) {
    const gap = differenceInCalendarDays(parseISO(sorted[i].start), parseISO(sorted[i - 1].start));
    if (gap >= 18 && gap <= 60) gaps.push(gap);
  }
  const lengths = sorted
    .filter((p) => p.end)
    .map((p) => differenceInCalendarDays(parseISO(p.end), parseISO(p.start)) + 1)
    .filter((n) => n > 0 && n <= 12);

  const avgCycle = gaps.length ? avg(gaps.slice(-6)) : Number(cfg.cycleLength) || 28;
  const avgPeriod = lengths.length ? avg(lengths.slice(-6)) : Number(cfg.periodLength) || 5;

  const last = sorted.at(-1);
  if (!last) return { hasData: false, sorted, avgCycle, avgPeriod };

  const lastStart = parseISO(last.start);
  const nextStart = addDays(lastStart, avgCycle);
  const ovulation = addDays(nextStart, -14);
  const fertileStart = addDays(ovulation, -5);
  const fertileEnd = addDays(ovulation, 1);
  const periodEnd = last.end ? parseISO(last.end) : addDays(lastStart, avgPeriod - 1);
  const cycleDay = differenceInCalendarDays(today, lastStart) + 1;
  const daysUntilNext = differenceInCalendarDays(nextStart, today);
  const fromToday = (d) => differenceInCalendarDays(d, today);

  let phase;
  if (fromToday(periodEnd) >= 0) phase = 'menstrual';
  else if (fromToday(fertileStart) <= 0 && fromToday(fertileEnd) >= 0) phase = 'ovulation';
  else if (fromToday(fertileStart) > 0) phase = 'follicular';
  else phase = 'luteal';

  return {
    hasData: true,
    sorted,
    last,
    avgCycle,
    avgPeriod,
    lastStart,
    nextStart,
    ovulation,
    fertileStart,
    fertileEnd,
    cycleDay,
    daysUntilNext,
    phase,
    ongoing: !last.end && cycleDay >= 1 && cycleDay <= 10,
    late: daysUntilNext < 0 ? -daysUntilNext : 0,
  };
}

/** Map of yyyy-MM-dd → 'period' | 'predicted' | 'fertile' | 'ovulation' */
export function buildCycleMap(a) {
  const map = new Map();
  if (!a.hasData) return map;
  const mark = (date, status, overwrite = false) => {
    const k = toKey(date);
    if (overwrite || !map.has(k)) map.set(k, status);
  };

  a.sorted.forEach((p) => {
    const s = parseISO(p.start);
    const e = p.end ? parseISO(p.end) : addDays(s, a.avgPeriod - 1);
    eachDayOfInterval({ start: s, end: e < s ? s : e }).forEach((d) => mark(d, 'period', true));
  });

  // If the period is late, project future cycles from today instead of the past
  const base = a.late ? new Date() : a.nextStart;
  for (let k = 0; k < 3; k++) {
    const s = addDays(base, k * a.avgCycle);
    const ov = addDays(s, -14);
    for (let i = -5; i <= 1; i++) mark(addDays(ov, i), i === 0 ? 'ovulation' : 'fertile');
    for (let i = 0; i < a.avgPeriod; i++) mark(addDays(s, i), 'predicted');
  }
  return map;
}
