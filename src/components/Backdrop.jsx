import { motion } from 'framer-motion';

const PETALS = [
  { left: '6%', top: '14%', size: 26, rotate: 20, delay: 0, duration: 9 },
  { left: '44%', top: '8%', size: 18, rotate: -30, delay: 1.5, duration: 11 },
  { left: '30%', top: '78%', size: 22, rotate: 60, delay: 0.8, duration: 10 },
  { left: '88%', top: '82%', size: 20, rotate: -10, delay: 2.2, duration: 12 },
  { left: '92%', top: '12%', size: 16, rotate: 45, delay: 3, duration: 9 },
  { left: '56%', top: '90%', size: 14, rotate: 10, delay: 1, duration: 8 },
];

function Petal({ size, rotate }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ transform: `rotate(${rotate}deg)` }} aria-hidden="true">
      <path d="M12 2C7 7 6 13 12 22C18 13 17 7 12 2Z" fill="url(#petalGrad)" />
    </svg>
  );
}

const SPARKLES = [
  { left: '38%', top: '16%', size: 18, delay: 0 },
  { left: '8%', top: '56%', size: 14, delay: 1.2 },
  { left: '48%', top: '62%', size: 22, delay: 0.6 },
  { left: '62%', top: '30%', size: 12, delay: 1.8 },
  { left: '30%', top: '88%', size: 16, delay: 2.4 },
];

const RINGS = [
  { left: '3%', top: '8%', size: 90, delay: 0 },
  { left: '52%', top: '74%', size: 60, delay: 2 },
  { left: '66%', top: '6%', size: 46, delay: 1 },
];

function Sparkle({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1C12.8 8 16 11.2 23 12C16 12.8 12.8 16 12 23C11.2 16 8 12.8 1 12C8 11.2 11.2 8 12 1Z" fill="#D9A68A" />
    </svg>
  );
}

/** A leafy sprig drawn in the same line-art style as the flower */
function Sprig({ className }) {
  return (
    <svg className={className} viewBox="0 0 160 220" fill="none" stroke="#B8736C" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <path d="M80 215 C82 160 74 110 86 20" />
      {[[70, 190, -1], [90, 160, 1], [72, 130, -1], [92, 100, 1], [76, 72, -1], [90, 46, 1]].map(([y, x, dir], i) => (
        <path key={i} d={`M${x} ${y} C${x + dir * 34} ${y - 22} ${x + dir * 52} ${y - 4} ${x + dir * 46} ${y + 14} C${x + dir * 26} ${y + 20} ${x + dir * 8} ${y + 12} ${x} ${y}Z`} />
      ))}
    </svg>
  );
}

/** Decorative background: soft blobs, dotted texture, floating petals and a line-art flower. Fills its positioned parent. */
export default function Backdrop({ className = '', rich = false }) {
  return (
    <div className={`welcome-bg ${className}`} aria-hidden="true">
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          <linearGradient id="petalGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0CFC8" />
            <stop offset="100%" stopColor="#B8736C" />
          </linearGradient>
        </defs>
      </svg>

      <motion.svg className="blob blob-a" viewBox="0 0 200 200" animate={{ rotate: [0, 8, 0], scale: [1, 1.05, 1] }} transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}>
        <path fill="#F2D5CF" d="M44.7,-58.4C57.5,-47.6,67,-33.3,71.3,-17.1C75.6,-0.9,74.7,17.2,66.6,31.2C58.5,45.2,43.2,55.1,26.8,61.8C10.4,68.5,-7.1,72,-24.3,68.1C-41.5,64.2,-58.4,52.9,-67.3,37.1C-76.2,21.3,-77.1,1,-71.4,-16.5C-65.7,-34,-53.4,-48.7,-38.8,-59.3C-24.2,-69.9,-7.3,-76.4,7.9,-75.6C23.1,-74.8,31.9,-69.2,44.7,-58.4Z" transform="translate(100 100)" />
      </motion.svg>
      <motion.svg className="blob blob-b" viewBox="0 0 200 200" animate={{ rotate: [0, -10, 0], scale: [1.05, 1, 1.05] }} transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}>
        <path fill="#F3DCCB" d="M39.9,-51.6C51.2,-41.9,59.5,-29.1,63.6,-14.6C67.7,-0.1,67.6,16.1,60.6,28.9C53.6,41.7,39.7,51.1,24.6,57.6C9.5,64.1,-6.8,67.7,-22.6,64.2C-38.4,60.7,-53.7,50.1,-62.1,35.6C-70.5,21.1,-72,2.7,-67.4,-13.4C-62.8,-29.5,-52.1,-43.3,-38.9,-52.7C-25.7,-62.1,-12.9,-67.1,0.9,-68.2C14.7,-69.3,28.6,-61.3,39.9,-51.6Z" transform="translate(100 100)" />
      </motion.svg>
      <div className="dots" />

      <svg className="line-flower" viewBox="0 0 220 260" fill="none" stroke="#B8736C" strokeWidth="1.4" strokeLinecap="round">
        <path d="M110 250 C110 200 104 160 110 110" />
        <path d="M108 190 C88 178 72 182 62 196 C80 204 96 200 108 190Z" />
        <path d="M110 160 C130 146 148 150 158 164 C140 172 124 170 110 160Z" />
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse key={deg} cx="110" cy="72" rx="16" ry="30" transform={`rotate(${deg} 110 100)`} />
        ))}
        <circle cx="110" cy="100" r="8" fill="#D9A68A" />
      </svg>

      {PETALS.map((p, i) => (
        <motion.span
          key={i}
          className="petal"
          style={{ left: p.left, top: p.top }}
          animate={{ y: [0, -18, 0], rotate: [0, 25, 0], opacity: [0.55, 0.9, 0.55] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Petal size={p.size} rotate={p.rotate} />
        </motion.span>
      ))}

      {rich && (
        <>
          <Sprig className="sprig sprig-a" />
          <Sprig className="sprig sprig-b" />
          {RINGS.map((r, i) => (
            <motion.i
              key={i}
              className="ring-deco"
              style={{ left: r.left, top: r.top, width: r.size, height: r.size }}
              animate={{ scale: [1, 1.15, 1], opacity: [0.35, 0.65, 0.35] }}
              transition={{ duration: 7 + i, delay: r.delay, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
          {SPARKLES.map((s, i) => (
            <motion.span
              key={i}
              className="petal"
              style={{ left: s.left, top: s.top }}
              animate={{ scale: [0.7, 1.15, 0.7], opacity: [0.25, 0.95, 0.25], rotate: [0, 45, 0] }}
              transition={{ duration: 4 + i * 0.6, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Sparkle size={s.size} />
            </motion.span>
          ))}
        </>
      )}
    </div>
  );
}
