import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import { ArrowRightLeft, Clock, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, Checkbox, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, ProgressRing, Stepper } from '../../components/ui';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { StatusChips, StatusSelect, StepsBadge, StepsChecklist, StepsField } from '../../components/TaskParts';
import { useCollection, useForm, useQuickAdd } from '../../lib/hooks';
import { KEYS } from '../../lib/defaults';
import { isClosed, taskStatus } from '../../lib/status';
import { relativeDay, shiftKey, toKey, todayKey } from '../../lib/utils';

const PRIORITIES = [
  { value: 'high', label: 'High', color: '#D95C6A' },
  { value: 'medium', label: 'Medium', color: '#E0A040' },
  { value: 'low', label: 'Low', color: '#4FAE86' },
];
const RANK = { high: 0, medium: 1, low: 2 };
const TAGS = ['Personal', 'Work', 'Health', 'Errands', 'Self-care', 'Home'];

/** `done` is kept in step with the status so other pages that only know about `done` keep working. */
const statusPatch = (status) => ({ status, done: status === 'done' });

export default function DailyPlanner() {
  const { items: tasks, add, update, remove, setItems } = useCollection(KEYS.tasks);
  const [date, setDate] = useState(todayKey());
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState(null);
  const today = todayKey();
  useQuickAdd(() => setEditing({ title: '', date: todayKey() }));

  const dayTasks = tasks
    .filter((t) => t.date === date)
    .sort((a, b) => Number(isClosed(taskStatus(a))) - Number(isClosed(taskStatus(b))) || (a.time || '99').localeCompare(b.time || '99') || RANK[a.priority] - RANK[b.priority]);
  const counted = dayTasks;
  const doneCount = counted.filter((t) => taskStatus(t) === 'done').length;
  const overdue = date === today ? tasks.filter((t) => t.date < today && !isClosed(taskStatus(t))) : [];

  const weekStart = startOfWeek(parseISO(date), { weekStartsOn: 1 });
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // Typing a title and pressing Enter (or Add task) opens the details pop-up for the selected day
  const submit = (e) => {
    e.preventDefault();
    setEditing({ title: title.trim(), date });
    setTitle('');
  };

  const carryOver = () => {
    const ids = new Set(overdue.map((t) => t.id));
    setItems((list) => list.map((t) => (ids.has(t.id) ? { ...t, date: today } : t)));
  };

  return (
    <Page>
      <PageHeader
        eyebrow="Planner"
        title="Daily planner"
        subtitle="One day at a time. Break tasks into steps, track their progress and celebrate every tick."
        actions={
          <Stepper
            label={`${relativeDay(date)} · ${format(parseISO(date), 'd MMM')}`}
            onPrev={() => setDate((d) => shiftKey(d, -1))}
            onNext={() => setDate((d) => shiftKey(d, 1))}
            showReset={date !== today}
            onReset={() => setDate(today)}
          />
        }
      />

      <div className="week-strip">
        {week.map((d) => {
          const k = toKey(d);
          const count = tasks.filter((t) => t.date === k).length;
          return (
            <motion.button type="button" key={k} whileTap={{ scale: 0.94 }} whileHover={{ y: -2 }} className={`week-day ${k === date ? 'active' : ''} ${k === today ? 'is-today' : ''}`} onClick={() => setDate(k)}>
              <span>{format(d, 'EEE')}</span>
              <strong>{format(d, 'd')}</strong>
              <span className="dots">{Array.from({ length: Math.min(count, 4) }, (_, i) => <i key={i} />)}</span>
            </motion.button>
          );
        })}
      </div>

      <Card className="task-composer">
        <form onSubmit={submit}>
          <p className="eyebrow">{relativeDay(date)} · {format(parseISO(date), 'EEEE, d MMMM')}</p>
          <div className="composer-row">
            <input className="input composer-input" placeholder="What would you like to do?" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="New task" />
            <Button type="submit" icon={Plus}>Add task</Button>
          </div>
          <p className="muted small">Press Enter to fill in the details: time, priority, steps, notes and photos.</p>
        </form>
      </Card>

      <div className="side-layout">
        <Card>
          <AnimatePresence>
            {overdue.length > 0 && (
              <motion.div className="insight mt" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                <ArrowRightLeft size={18} color="var(--rose)" />
                <div className="grow small">You have {overdue.length} unfinished task{overdue.length > 1 ? 's' : ''} from earlier days.</div>
                <Button size="sm" variant="soft" onClick={carryOver}>Move to today</Button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt">
            {dayTasks.length ? (
              <ul className="list">
                <AnimatePresence initial={false}>
                  {dayTasks.map((t) => {
                    const status = taskStatus(t);
                    return (
                      <motion.li
                        key={t.id}
                        layout
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 30 }}
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className={`list-item ${isClosed(status) ? 'done' : ''}`}
                      >
                        <Checkbox checked={status === 'done'} onChange={(v) => update(t.id, statusPatch(v ? 'done' : 'todo'))} label={t.title} />
                        <span className="dot" style={{ background: PRIORITIES.find((p) => p.value === t.priority)?.color }} title={`${t.priority} priority`} />
                        <div className="grow">
                          <div className="item-title">{t.title}</div>
                          <div className="item-meta">
                            <StatusSelect value={status} onChange={(s) => update(t.id, statusPatch(s))} />
                            {t.time && <span className="row" style={{ gap: 4 }}><Clock size={12} /> {t.time}</span>}
                            {t.tag && <span className="tag">{t.tag}</span>}
                            <StepsBadge steps={t.steps} />
                          </div>
                          {t.notes && <p className="muted small" style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{t.notes}</p>}
                          <AttachmentStrip items={t.attachments} />
                          <StepsChecklist steps={t.steps} onChange={(steps) => update(t.id, { steps })} />
                        </div>
                        <IconButton icon={Pencil} label="Edit task" className="plain reveal" onClick={() => setEditing(t)} />
                        <IconButton icon={Trash2} label="Delete" className="plain danger reveal" onClick={() => remove(t.id)} />
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            ) : (
              <EmptyState icon={ListTodo} title="A blank page" text="Add a few intentions for this day." />
            )}
          </div>
        </Card>

        <Card className="soft">
          <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
            <ProgressRing value={doneCount} max={counted.length || 1} size={150} stroke={12}>
              <span className="ring-value">{counted.length ? Math.round((doneCount / counted.length) * 100) : 0}%</span>
              <span className="ring-label">{doneCount} of {counted.length} done</span>
            </ProgressRing>
            <p className="display" style={{ fontSize: '1.1rem' }}>
              {!counted.length ? 'Plan something lovely ✨' : doneCount === counted.length ? 'All done! Time to rest 💕' : 'You’ve got this 💪'}
            </p>
            <div className="stack tight" style={{ width: '100%' }}>
              {PRIORITIES.map((p) => {
                const n = counted.filter((t) => t.priority === p.value && taskStatus(t) !== 'done').length;
                return (
                  <div key={p.value} className="row between small">
                    <span className="row"><span className="dot" style={{ background: p.color }} /> {p.label} priority</span>
                    <span className="muted">{n} open</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit task' : 'New task'} width={560}>
        {editing && (
          <TaskForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSave={(patch) => {
              if (editing.id) update(editing.id, patch);
              else add(patch);
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function TaskForm({ initial, onSave, onCancel }) {
  const { values, bind, set } = useForm({ title: '', notes: '', time: '', date: todayKey(), priority: 'medium', tag: 'Personal', ...initial });
  const [status, setStatus] = useState(taskStatus(initial));
  const [steps, setSteps] = useState(initial.steps ?? []);
  const draft = useAttachmentDraft(initial.attachments);

  const submit = (e) => {
    e.preventDefault();
    onSave({
      title: values.title.trim(),
      notes: values.notes.trim(),
      time: values.time,
      date: values.date,
      priority: values.priority,
      tag: values.tag,
      steps,
      attachments: draft.commit(),
      ...statusPatch(status),
    });
  };

  return (
    <form className="form" onSubmit={submit}>
      <Field label="Task"><input className="input" required autoFocus {...bind('title')} /></Field>
      <Field label="Status"><StatusChips value={status} onChange={setStatus} /></Field>
      <div className="form-row">
        <Field label="Date"><input className="input" type="date" required {...bind('date')} /></Field>
        <Field label="Time"><input className="input" type="time" {...bind('time')} /></Field>
      </div>
      <Field label="Priority"><Chips options={PRIORITIES} value={values.priority} onChange={(v) => set('priority', v)} /></Field>
      <Field label="Tag"><Chips options={TAGS} value={values.tag} onChange={(v) => set('tag', v)} /></Field>
      <Field label="Notes"><textarea className="input" rows={3} {...bind('notes')} /></Field>
      <StepsField steps={steps} onChange={setSteps} />
      <AttachmentField draft={draft} />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div></div>
    </form>
  );
}
