import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const spring = { type: 'spring', stiffness: 260, damping: 26 };
const fadeUp = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: spring } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };

export function Page({ children, className = '' }) {
  return (
    <motion.div className={`page ${className}`} variants={stagger} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <motion.div className="page-header" variants={fadeUp}>
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </motion.div>
  );
}

export function Card({ children, className = '', title, action, ...rest }) {
  return (
    <motion.section variants={fadeUp} className={`card ${className}`} {...rest}>
      {(title || action) && (
        <header className="card-head">
          {title && <h3>{title}</h3>}
          {action}
        </header>
      )}
      {children}
    </motion.section>
  );
}

export function Button({ variant = 'primary', size, icon: Icon, children, className = '', ...rest }) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.96 }}
      className={`btn btn-${variant} ${size ? `btn-${size}` : ''} ${className}`}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} />}
      {children}
    </motion.button>
  );
}

export function IconButton({ icon: Icon, label, className = '', size = 16, ...rest }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.88 }}
      className={`icon-btn ${className}`}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon size={size} />
    </motion.button>
  );
}

export function Modal({ open, onClose, title, children, width = 480 }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={onClose}
        >
          <motion.div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            style={{ maxWidth: width }}
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="modal-head">
              <h3>{title}</h3>
              <IconButton icon={X} label="Close" onClick={onClose} />
            </header>
            <div className="modal-body">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Field({ label, children, hint, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Tabs({ tabs, value, onChange, id = 'tabs' }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => {
        const v = t.value ?? t;
        const label = t.label ?? t;
        const active = value === v;
        return (
          <button key={v} type="button" role="tab" aria-selected={active} className={`tab ${active ? 'active' : ''}`} onClick={() => onChange(v)}>
            {active && <motion.span layoutId={`${id}-pill`} className="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="tab-label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Chips({ options, value, onChange, multiple = false }) {
  const selected = multiple ? value || [] : [value];
  const toggle = (v) => {
    if (!multiple) return onChange(v);
    return onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  };
  return (
    <div className="chips">
      {options.map((o) => {
        const v = o.value ?? o;
        const label = o.label ?? o;
        const active = selected.includes(v);
        return (
          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            key={v}
            className={`chip ${active ? 'active' : ''}`}
            onClick={() => toggle(v)}
            style={active && o.color ? { background: o.color, borderColor: o.color } : undefined}
          >
            {label}
          </motion.button>
        );
      })}
    </div>
  );
}

export function Checkbox({ checked, onChange, label }) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={`check ${checked ? 'checked' : ''}`}
      onClick={() => onChange(!checked)}
      whileTap={{ scale: 0.82 }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        />
      </svg>
    </motion.button>
  );
}

export function ProgressRing({ value = 0, max = 100, size = 120, stroke = 10, color, children }) {
  const gradId = `ring${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E8A6B0" />
            <stop offset="55%" stopColor="#A25B68" />
            <stop offset="100%" stopColor="#D9A68A" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? `url(#${gradId})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

export function ProgressBar({ value = 0, max = 100, color, thin = false }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`bar ${thin ? 'thin' : ''}`}>
      <motion.div
        className="bar-fill"
        style={color ? { background: color } : undefined}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      {Icon && (
        <motion.div className="empty-icon" animate={{ y: [0, -4, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
          <Icon size={24} />
        </motion.div>
      )}
      <h4>{title}</h4>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}

export function Stat({ label, value, hint, icon: Icon, tone }) {
  return (
    <Card className={`stat ${tone ? `tone-${tone}` : ''}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {Icon && (
          <span className="stat-icon">
            <Icon size={16} />
          </span>
        )}
      </div>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </Card>
  );
}

export function Stepper({ label, onPrev, onNext, onReset, showReset, resetLabel = 'Today' }) {
  return (
    <div className="stepper">
      <IconButton icon={ChevronLeft} label="Previous" onClick={onPrev} />
      <AnimatePresence mode="wait" initial={false}>
        {label && (
          <motion.span
            key={label}
            className="stepper-label"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
      <IconButton icon={ChevronRight} label="Next" onClick={onNext} />
      {showReset && (
        <Button variant="soft" size="sm" onClick={onReset}>
          {resetLabel}
        </Button>
      )}
    </div>
  );
}
