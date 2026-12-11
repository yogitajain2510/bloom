export default function Logo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="bloomLogo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F0CFC8" />
          <stop offset="55%" stopColor="#B8736C" />
          <stop offset="100%" stopColor="#A25B68" />
        </linearGradient>
      </defs>
      <g fill="url(#bloomLogo)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse key={deg} cx="24" cy="13" rx="7" ry="11" transform={`rotate(${deg} 24 24)`} opacity="0.85" />
        ))}
      </g>
      <circle cx="24" cy="24" r="5" fill="#fff" />
      <circle cx="24" cy="24" r="3" fill="#D4A373" />
    </svg>
  );
}
