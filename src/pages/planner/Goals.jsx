import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatDistanceToNowStrict, parseISO } from 'date-fns';
import { CalendarClock, Pencil, Plus, Target, Trash2, Trophy } from 'lucide-react';
import { Button, Card, Checkbox, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, ProgressBar, Stat, Tabs } from '../../components/ui';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { StatusChips, StatusSelect } from '../../components/TaskParts';
import { useCollection, useForm, useQuickAdd } from '../../lib/hooks';
import { KEYS } from '../../lib/defaults';
import { goalStatus, isClosed, normalizeStatus } from '../../lib/status';
import { todayKey, uid } from '../../lib/utils';

const CATEGORIES = ['Career', 'Health', 'Fitness', 'Finance', 'Learning', 'Personal', 'Travel'];

const progressOf = (g) => (g.milestones?.length ? Math.round((g.milestones.filter((m) => m.done).length / g.milestones.length) * 100) : 0);

export default function Goals() {
  const { items, add, update, remove } = useCollection(KEYS.goals);
  const [filter, setFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  useQuickAdd(() => setEditing({}));

  const goals = items.map((g) => {
    const pct = progressOf(g);
    return { ...g, pct, state: goalStatus(g, pct) };
  });
  const shown = goals
    .filter((g) => filter === 'All' || g.category === filter)
    .sort((a, b) => Number(isClosed(a.state)) - Number(isClosed(b.state)) || (a.targetDate || '9999').localeCompare(b.targetDate || '9999'));
  const active = goals.filter((g) => !isClosed(g.state));
  const usedCategories = ['All', ...CATEGORIES.filter((c) => goals.some((g) => g.category === c))];

  const setMilestones = (goal, fn) => update(goal.id, (g) => ({ milestones: fn(g.milestones || []) }));

  return (
    <Page>
      <PageHeader
        eyebrow="Planner"
        title="Vision board"
        subtitle="Job switch, a new gym routine, a savings target: turn big dreams into steps you can tick off."
        actions={<Button icon={Plus} onClick={() => setEditing({})}>New goal</Button>}
      />

      <div className="grid cols-3">
        <Stat label="Active goals" value={active.length} icon={Target} />
        <Stat label="Achieved" value={goals.filter((g) => g.state === 'done').length} icon={Trophy} />
        <Stat label="Average progress" value={`${active.length ? Math.round(active.reduce((s, g) => s + g.pct, 0) / active.length) : 0}%`} icon={CalendarClock} />
      </div>

      {usedCategories.length > 2 && <Tabs id="goal-filter" value={filter} onChange={setFilter} tabs={usedCategories} />}

      {shown.length ? (
        <div className="grid cols-2">
          <AnimatePresence>
            {shown.map((g) => (
              <GoalCard
                key={g.id}
                goal={g}
                onEdit={() => setEditing(g)}
                onDelete={() => remove(g.id)}
                onStatus={(status) => update(g.id, { status })}
                onToggle={(mid) => setMilestones(g, (ms) => ms.map((m) => (m.id === mid ? { ...m, done: !m.done } : m)))}
                onAdd={(title) => setMilestones(g, (ms) => [...ms, { id: uid(), title, done: false }])}
                onRemove={(mid) => setMilestones(g, (ms) => ms.filter((m) => m.id !== mid))}
              />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Target}
            title="What are you working towards?"
            text="Add a goal to your vision board and break it into steps you can tick off."
            action={<Button icon={Plus} onClick={() => setEditing({})}>Add your first goal</Button>}
          />
        </Card>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit goal' : 'New goal'} width={560}>
        {editing && (
          <GoalForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSave={(g) => {
              if (editing.id) update(editing.id, g);
              else add(g);
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function GoalCard({ goal: g, onEdit, onDelete, onStatus, onToggle, onAdd, onRemove }) {
  const [draft, setDraft] = useState('');
  const complete = g.state === 'done';
  const closed = isClosed(g.state);
  const due = g.targetDate ? parseISO(g.targetDate) : null;
  const overdue = due && !closed && g.targetDate < todayKey();

  return (
    <motion.div layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className={`card goal-card ${complete ? 'complete' : ''}`}>
      <div className="row between">
        <div className="row wrap">
          <span className="tag">{g.category}</span>
          <StatusSelect value={g.state} onChange={onStatus} />
          {due && (
            <span className={`tag ${overdue ? 'red' : 'gold'}`}>
              {complete ? 'Achieved 🎉' : closed ? `Target ${g.targetDate}` : overdue ? `Overdue by ${formatDistanceToNowStrict(due)}` : `Due in ${formatDistanceToNowStrict(due)}`}
            </span>
          )}
        </div>
        <div className="row" style={{ gap: 2 }}>
          <IconButton icon={Pencil} label="Edit goal" className="plain" onClick={onEdit} />
          <IconButton icon={Trash2} label="Delete goal" className="plain danger" onClick={onDelete} />
        </div>
      </div>
      <div>
        <h3 className="display" style={{ fontSize: '1.3rem' }}>{g.title}</h3>
        {g.why && <p className="muted small" style={{ marginTop: 4 }}>{g.why}</p>}
      </div>
      <AttachmentStrip items={g.attachments} max={6} />
      <div className="row">
        <div className="grow"><ProgressBar value={g.pct} /></div>
        <strong className="small">{g.pct}%</strong>
      </div>
      <ul className="list" style={{ gap: 6 }}>
        <AnimatePresence initial={false}>
          {(g.milestones || []).map((m) => (
            <motion.li key={m.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={`milestone ${m.done ? 'done' : ''}`}>
              <Checkbox checked={!!m.done} onChange={() => onToggle(m.id)} label={m.title} />
              <span className="grow">{m.title}</span>
              <IconButton icon={Trash2} label="Remove step" className="plain danger" size={14} onClick={() => onRemove(m.id)} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <form
        className="inline-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) onAdd(draft.trim());
          setDraft('');
        }}
      >
        <input className="input" placeholder="Add a step…" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <IconButton icon={Plus} label="Add step" type="submit" />
      </form>
    </motion.div>
  );
}

function GoalForm({ initial, onSave, onCancel }) {
  const isNew = !initial.id;
  const { values, bind, set } = useForm({ title: '', category: 'Career', targetDate: '', why: '', milestonesText: '', ...initial, status: normalizeStatus(initial.status) ?? 'in-progress' });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    const goal = { title: values.title.trim(), category: values.category, targetDate: values.targetDate, why: values.why.trim(), status: values.status, attachments: draft.commit() };
    if (isNew) {
      goal.milestones = values.milestonesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((title) => ({ id: uid(), title, done: false }));
    }
    onSave(goal);
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Goal"><input className="input" required autoFocus placeholder="e.g. Switch to a product design role" {...bind('title')} /></Field>
      <Field label="Category"><Chips options={CATEGORIES} value={values.category} onChange={(v) => set('category', v)} /></Field>
      <Field label="Status"><StatusChips value={values.status} onChange={(v) => set('status', v)} /></Field>
      <Field label="Target date"><input className="input" type="date" {...bind('targetDate')} /></Field>
      <Field label="Why does this matter to you?"><textarea className="input" rows={2} {...bind('why')} /></Field>
      {isNew && (
        <Field label="Steps" hint="One per line. You can add more later.">
          <textarea className="input" rows={4} placeholder={'Update resume\nBuild portfolio\nApply to 10 companies'} {...bind('milestonesText')} />
        </Field>
      )}
      <AttachmentField draft={draft} label="Inspiration photos & documents" />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save goal</Button></div></div>
    </form>
  );
}
