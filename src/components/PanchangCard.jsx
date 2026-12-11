import { useEffect, useId, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { getPanchang, litPath } from '../lib/panchang';

const STARS = [
  { x: 12, y: 16, s: 2, d: 0 },
  { x: 84, y: 12, s: 1.5, d: 0.8 },
  { x: 18, y: 80, s: 1.5, d: 1.5 },
  { x: 86, y: 74, s: 2, d: 0.4 },
  { x: 50, y: 6, s: 1.5, d: 1.1 },
  { x: 92, y: 44, s: 1.5, d: 1.9 },
];

function Moon({ elongation }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = 36;
  const path = useMemo(() => litPath(elongation, 44, 44, r), [elongation]);
  return (
    <motion.svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true" animate={{ y: [0, -4, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
      <defs>
        <radialGradient id={`${id}lit`} cx="40%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="100%" stopColor="#f0d9a8" />
        </radialGradient>
        <clipPath id={`${id}disc`}><circle cx="44" cy="44" r={r} /></clipPath>
      </defs>
      <circle cx="44" cy="44" r={r} fill="#241a22" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
      <g clipPath={`url(#${id}disc)`} opacity="0.5">
        <circle cx="32" cy="34" r="5" fill="#3a2c36" />
        <circle cx="54" cy="54" r="7" fill="#3a2c36" />
        <circle cx="49" cy="27" r="3" fill="#3a2c36" />
      </g>
      <motion.path d={path} fill={`url(#${id}lit)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.4, delay: 0.3 }} />
    </motion.svg>
  );
}

const when = (d) => (d ? format(d, 'EEE, d MMM') : '—');

/** Hindi panchang for today: month, paksha and tithi, plus the moon's phase and the next full/new moon. */
export default function PanchangCard() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  // Recompute only when the minute changes; the next-phase search scans a month of hours
  const minute = Math.floor(now.getTime() / 60000);
  const p = useMemo(() => getPanchang(new Date(minute * 60000)), [minute]);

  return (
    <motion.section
      className="card panchang"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 160, damping: 20, delay: 0.15 }}
      aria-label="Hindi panchang"
    >
      <div className="pc-sky">
        {STARS.map((s, i) => (
          <motion.i
            key={i}
            className="pc-star"
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s }}
            animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.4, 0.8] }}
            transition={{ duration: 3 + i * 0.5, repeat: Infinity, delay: s.d, ease: 'easeInOut' }}
          />
        ))}
        <motion.span className="pc-glow" animate={{ scale: [1, 1.25, 1], opacity: [0.35, 0.7, 0.35] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} />
        <Moon elongation={p.elongation} />
      </div>

      <div className="pc-main">
        <p className="eyebrow">Today’s Panchang · {format(now, 'EEEE, d MMMM yyyy')}</p>
        <h2 className="pc-title">{p.month} · {p.paksha} · {p.tithi}</h2>
        <p className="muted small">{p.weekday} · Vikram Samvat {p.samvat} · Tithi {p.tithiNumber} of 15</p>
      </div>

      <div className="pc-facts">
        <div className="pc-fact"><strong>{p.phase}</strong><span>moon phase · {p.illumination}% lit</span></div>
        <div className="pc-fact"><strong>{when(p.nextFull)}</strong><span>next Purnima (full moon)</span></div>
        <div className="pc-fact"><strong>{when(p.nextNew)}</strong><span>next Amavasya (new moon)</span></div>
      </div>
    </motion.section>
  );
}
