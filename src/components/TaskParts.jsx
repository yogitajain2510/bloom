import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ListChecks, Plus, Trash2 } from 'lucide-react';
import { Checkbox, Chips, IconButton, ProgressBar } from './ui';
import { STATUSES, statusMeta, stepProgress } from '../lib/status';
import { uid } from '../lib/utils';

/** Compact status dropdown styled as a pill; used to change a status without opening the editor. */
export function StatusSelect({ value, onChange, options = STATUSES, label = 'Status' }) {
  const meta = statusMeta(value);
  return (
    <select
      className="status-select"
      aria-label={label}
      value={value}
      style={{ color: meta.color, background: `${meta.color}1f`, borderColor: `${meta.color}55` }}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
    </select>
  );
}

export function StatusChips({ value, onChange, options = STATUSES }) {
  return <Chips options={options.map((s) => ({ value: s.id, label: s.label, color: s.color }))} value={value} onChange={onChange} />;
}

/** Steps listed on a task row or card so they can be ticked in place; `onChange` receives the updated steps. */
export function StepsChecklist({ steps, onChange }) {
  if (!steps?.length) return null;
  return (
    <ul className="steps-checklist" onClick={(e) => e.stopPropagation()}>
      {steps.map((s) => (
        <li key={s.id} className={s.done ? 'done' : ''}>
          <Checkbox checked={!!s.done} onChange={(v) => onChange(steps.map((x) => (x.id === s.id ? { ...x, done: v } : x)))} label={s.title} />
          <span>{s.title}</span>
        </li>
      ))}
    </ul>
  );
}

/** Small "2/5" badge with a mini progress bar for list rows and cards. */
export function StepsBadge({ steps }) {
  const { done, total, pct } = stepProgress(steps);
  if (!total) return null;
  return (
    <span className="steps-badge" title={`${done} of ${total} steps done`}>
      <ListChecks size={12} /> {done}/{total}
      <span className="steps-mini"><i style={{ width: `${pct}%` }} /></span>
    </span>
  );
}

/** Editable checklist of steps inside a form. */
export function StepsField({ steps, onChange, label = 'Steps' }) {
  const [draft, setDraft] = useState('');
  const { done, total, pct } = stepProgress(steps);

  const addStep = () => {
    const title = draft.trim();
    if (!title) return;
    onChange([...steps, { id: uid(), title, done: false }]);
    setDraft('');
  };

  return (
    <div className="field">
      <span className="field-label">{label}{total > 0 && <span className="muted"> · {done}/{total} done</span>}</span>
      {total > 0 && <ProgressBar value={pct} thin />}
      <ul className="list" style={{ gap: 6 }}>
        <AnimatePresence initial={false}>
          {steps.map((s) => (
            <motion.li key={s.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={`milestone ${s.done ? 'done' : ''}`}>
              <Checkbox checked={!!s.done} onChange={(v) => onChange(steps.map((x) => (x.id === s.id ? { ...x, done: v } : x)))} label={s.title} />
              <span className="grow">{s.title}</span>
              <IconButton icon={Trash2} label="Remove step" className="plain danger" size={14} onClick={() => onChange(steps.filter((x) => x.id !== s.id))} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <div className="inline-add">
        <input
          className="input"
          placeholder="Add a step…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addStep();
            }
          }}
        />
        <IconButton icon={Plus} label="Add step" onClick={addStep} />
      </div>
    </div>
  );
}
