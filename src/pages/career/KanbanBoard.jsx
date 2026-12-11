import { useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, CircleCheck, CircleDot, CirclePause, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, Chips, Field, IconButton, Modal, Page, PageHeader, Stat } from '../../components/ui';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { StatusChips, StepsBadge, StepsChecklist, StepsField } from '../../components/TaskParts';
import { useCollection, useForm } from '../../lib/hooks';
import { isClosed, STATUSES, taskStatus } from '../../lib/status';
import { todayKey } from '../../lib/utils';

const PRIORITIES = ['Low', 'Medium', 'High'];

export default function KanbanBoard({ storageKey, eyebrow, title, subtitle, tags }) {
  const { items, add, update, remove } = useCollection(storageKey);
  const [editing, setEditing] = useState(null);
  const today = todayKey();

  const tasks = items.map((i) => ({ ...i, status: taskStatus(i) }));
  const count = (...ids) => tasks.filter((i) => ids.includes(i.status)).length;

  const move = (item, dir) => {
    const idx = STATUSES.findIndex((c) => c.id === item.status) + dir;
    if (STATUSES[idx]) update(item.id, { status: STATUSES[idx].id });
  };

  const overdue = tasks.filter((i) => !isClosed(i.status) && i.due && i.due < today).length;

  return (
    <Page>
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} actions={<Button icon={Plus} onClick={() => setEditing({ status: 'todo' })}>Add task</Button>} />

      <div className="grid cols-4 keep-2">
        <Stat label="In progress" value={count('in-progress')} icon={CircleDot} />
        <Stat label="Blocked / on hold" value={count('blocked', 'on-hold')} icon={CirclePause} />
        <Stat label="Done" value={count('done')} icon={CircleCheck} />
        <Stat label="Overdue" value={overdue} tone={overdue ? 'negative' : undefined} />
      </div>

      <LayoutGroup>
        <div className="kanban wide">
          {STATUSES.map((col, colIdx) => {
            const colItems = tasks
              .filter((i) => i.status === col.id)
              .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
            return (
              <Card key={col.id} className="kanban-col">
                <div className="kanban-col-head">
                  <h3><col.icon size={16} color={col.color} /> {col.label}</h3>
                  <span className="kanban-count">{colItems.length}</span>
                </div>
                <div className="kanban-list">
                  <AnimatePresence>
                    {colItems.map((item) => {
                      const late = !isClosed(item.status) && item.due && item.due < today;
                      return (
                        <motion.div
                          key={item.id}
                          layoutId={item.id}
                          layout
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className={`kanban-card ${isClosed(item.status) ? 'closed' : ''}`}
                        >
                          <div className="row between">
                            <div className="row wrap" style={{ gap: 6 }}>
                              {item.tag && <span className="tag">{item.tag}</span>}
                              {item.priority === 'High' && <span className="tag red">High</span>}
                              <StepsBadge steps={item.steps} />
                            </div>
                            <div className="row" style={{ gap: 0 }}>
                              <IconButton icon={Pencil} label="Edit" className="plain" size={14} onClick={() => setEditing(item)} />
                              <IconButton icon={Trash2} label="Delete" className="plain danger" size={14} onClick={() => remove(item.id)} />
                            </div>
                          </div>
                          <strong>{item.title}</strong>
                          {item.notes && <p>{item.notes}</p>}
                          <AttachmentStrip items={item.attachments} />
                          <StepsChecklist steps={item.steps} onChange={(steps) => update(item.id, { steps })} />
                          <div className="kanban-actions">
                            <span className={`small ${late ? 'negative' : 'muted'}`}>
                              {item.due ? `${late ? 'Overdue · ' : 'Due '}${format(parseISO(item.due), 'd MMM')}` : ''}
                            </span>
                            <div className="row" style={{ gap: 4 }}>
                              {colIdx > 0 && <IconButton icon={ChevronLeft} label={`Move to ${STATUSES[colIdx - 1].label}`} size={14} onClick={() => move(item, -1)} />}
                              {colIdx < STATUSES.length - 1 && <IconButton icon={ChevronRight} label={`Move to ${STATUSES[colIdx + 1].label}`} size={14} onClick={() => move(item, 1)} />}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  <Button variant="ghost" size="sm" icon={Plus} onClick={() => setEditing({ status: col.id })}>Add</Button>
                </div>
              </Card>
            );
          })}
        </div>
      </LayoutGroup>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit task' : 'New task'} width={560}>
        {editing && (
          <TaskForm
            tags={tags}
            initial={editing}
            onCancel={() => setEditing(null)}
            onSave={(t) => {
              if (editing.id) update(editing.id, t);
              else add(t);
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function TaskForm({ tags, initial, onSave, onCancel }) {
  const { values, bind, set } = useForm({ title: '', notes: '', tag: tags[0], priority: 'Medium', due: '', ...initial });
  const [status, setStatus] = useState(taskStatus(initial));
  const [steps, setSteps] = useState(initial.steps ?? []);
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    onSave({ title: values.title.trim(), notes: values.notes.trim(), tag: values.tag, priority: values.priority, due: values.due, status, steps, attachments: draft.commit() });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Task"><input className="input" required autoFocus {...bind('title')} /></Field>
      <Field label="Status"><StatusChips value={status} onChange={setStatus} /></Field>
      <Field label="Notes"><textarea className="input" rows={3} {...bind('notes')} /></Field>
      <Field label="Tag"><Chips options={tags} value={values.tag} onChange={(v) => set('tag', v)} /></Field>
      <div className="form-row">
        <Field label="Priority"><Chips options={PRIORITIES} value={values.priority} onChange={(v) => set('priority', v)} /></Field>
        <Field label="Due date"><input className="input" type="date" {...bind('due')} /></Field>
      </div>
      <StepsField steps={steps} onChange={setSteps} />
      <AttachmentField draft={draft} />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div></div>
    </form>
  );
}
