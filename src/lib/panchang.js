/**
 * Approximate Hindu panchang (tithi, month, moon phase) from the Sun–Moon elongation (low-precision astronomical series,
 * good to well under a degree, so a tithi can differ from a printed panchang only near its start/end time).
 */

const RAD = Math.PI / 180;
const norm = (deg) => ((deg % 360) + 360) % 360;
const sin = (deg) => Math.sin(deg * RAD);

const TITHIS = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
];

const PHASES = [
  'New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous',
  'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent',
];

function longitudes(date) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545.0; // days since J2000
  const sunMean = 357.529 + 0.98560028 * d;
  const sun = norm(280.459 + 0.98564736 * d + 1.915 * sin(sunMean) + 0.02 * sin(2 * sunMean));

  const meanLon = 218.316 + 13.176396 * d;
  const anomaly = 134.963 + 13.064993 * d;
  const elong = 297.85 + 12.190749 * d;
  const node = 93.272 + 13.22935 * d;
  const moon = norm(
    meanLon
      + 6.289 * sin(anomaly)
      + 1.274 * sin(2 * elong - anomaly)
      + 0.658 * sin(2 * elong)
      + 0.214 * sin(2 * anomaly)
      - 0.186 * sin(sunMean)
      - 0.114 * sin(2 * node),
  );
  return { sun, moon };
}

export function getSky(date = new Date()) {
  const { sun, moon } = longitudes(date);
  const elongation = norm(moon - sun);
  const tithiIndex = Math.floor(elongation / 12); // 0..29
  const waxing = tithiIndex < 15;
  const inPaksha = tithiIndex % 15; // 0..14

  let tithi;
  if (inPaksha === 14) tithi = waxing ? 'Purnima' : 'Amavasya';
  else tithi = TITHIS[inPaksha];

  const phase = PHASES[Math.round(elongation / 45) % 8];
  return {
    elongation,
    illumination: Math.round(((1 - Math.cos(elongation * RAD)) / 2) * 100),
    tithi,
    tithiNumber: inPaksha + 1,
    paksha: waxing ? 'Shukla Paksha' : 'Krishna Paksha',
    phase,
  };
}

const elongationAt = (date) => {
  const { sun, moon } = longitudes(date);
  return norm(moon - sun);
};

/** Lahiri ayanamsa (tropical → sidereal), accurate to a few arc-minutes for the coming decades. */
const ayanamsa = (date) => 23.853 + (date.getUTCFullYear() + date.getUTCMonth() / 12 - 2000) * 0.013969;

/** Most recent new moon at or before `date` (refined from the mean synodic rate). */
function previousNewMoon(date) {
  let t = new Date(date.getTime() - (elongationAt(date) / 12.1908) * 86400000);
  for (let i = 0; i < 4; i++) {
    let e = elongationAt(t);
    if (e > 180) e -= 360; // signed offset from the exact conjunction
    t = new Date(t.getTime() - (e / 12.1908) * 86400000);
  }
  return t;
}

/** First time after `date` when the elongation reaches `target` degrees (0 = new moon, 180 = full moon). */
function nextPhaseTime(date, target) {
  let t = date.getTime();
  let prev = norm(elongationAt(date) - target);
  for (let i = 0; i < 24 * 31; i++) {
    t += 3600000;
    const cur = norm(elongationAt(new Date(t)) - target);
    if (cur < prev) return new Date(t); // wrapped past the target
    prev = cur;
  }
  return null;
}

const HINDI_MONTHS = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashwin', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];
const HINDI_WEEKDAYS = ['Ravivar', 'Somvar', 'Mangalvar', 'Budhvar', 'Guruvar', 'Shukravar', 'Shanivar'];

/**
 * Hindi (north Indian, purnimanta) panchang details for a moment in time.
 * The lunar month is named from the sign the Sun is in at the preceding new moon (amanta month); in the
 * dark fortnight the purnimanta name is the next month's. Adhika (leap) months aren't detected.
 */
export function getPanchang(date = new Date()) {
  const sky = getSky(date);
  const newMoon = previousNewMoon(date);
  const rashi = Math.floor(norm(longitudes(newMoon).sun - ayanamsa(newMoon)) / 30);
  const amantaIdx = (rashi + 1) % 12;
  const waxing = sky.paksha === 'Shukla Paksha';
  const monthIdx = waxing ? amantaIdx : (amantaIdx + 1) % 12;

  const gYear = date.getFullYear();
  const earlyYear = date.getMonth() < 4 && (amantaIdx === 10 || amantaIdx === 11);
  const nextFull = nextPhaseTime(date, 180);
  const nextNew = nextPhaseTime(date, 0);

  return {
    ...sky,
    month: HINDI_MONTHS[monthIdx],
    samvat: gYear + (earlyYear ? 56 : 57),
    weekday: HINDI_WEEKDAYS[date.getDay()],
    nextFull,
    nextNew,
  };
}

/** SVG path of the lit part of the moon disc (radius r, centred on cx, cy) for a given elongation. */
export function litPath(elongation, cx, cy, r) {
  const rx = Math.abs(Math.cos(elongation * RAD)) * r;
  const waxing = elongation < 180;
  const crescent = Math.cos(elongation * RAD) > 0;
  const outerSweep = waxing ? 1 : 0;
  const innerSweep = waxing === crescent ? 0 : 1;
  return `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
}
