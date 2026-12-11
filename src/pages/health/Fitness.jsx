import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { addDays, format, startOfWeek } from 'date-fns';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Clock, Dumbbell, Flame, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import { Button, Card, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, Stat, Tabs } from '../../components/ui';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useCollection, useForm, usePersistentState, useQuickAdd } from '../../lib/hooks';
import { DEFAULT_WEEK_PLAN, KEYS } from '../../lib/defaults';
import { relativeDay, streak, sum, toKey, todayKey } from '../../lib/utils';

const TYPES = ['Strength', 'Cardio', 'Yoga', 'Pilates', 'HIIT', 'Walk', 'Dance', 'Other'];
const INTENSITY = ['Easy', 'Moderate', 'Hard'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Fitness() {
  const [tab, setTab] = useState('log');
  const { items: logs, add, update, remove } = useCollection(KEYS.workouts);
  const [plan, setPlan] = usePersistentState(KEYS.weekPlan, DEFAULT_WEEK_PLAN);
  const [editing, setEditing] = useState(null);
  useQuickAdd(() => setEditing({}));
  const [planDay, setPlanDay] = useState(null);

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStartKey = toKey(weekStart);
  const thisWeek = logs.filter((l) => l.date >= weekStartKey);
  const todayName = format(new Date(), 'EEE');
  const chart = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i - 6);
    const k = toKey(d);
    return { day: format(d, 'EEE'), minutes: sum(logs.filter((l) => l.date === k), (l) => l.duration) };
  });
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Page>
      <PageHeader
        eyebrow="Health"
        title="Gym & exercise"
        subtitle="Plan your week, log your workouts and watch your strength grow."
        actions={
          <>
            <Tabs id="fitness" value={tab} onChange={setTab} tabs={[{ value: 'log', label: 'Workouts' }, { value: 'plan', label: 'Weekly plan' }]} />
            <Button icon={Plus} onClick={() => setEditing({})}>Log workout</Button>
          </>
        }
      />

      <div className="grid cols-4 keep-2">
        <Stat label="Today’s focus" value={plan[todayName]?.focus || 'Rest'} icon={Dumbbell} hint="From your weekly plan" />
        <Stat label="Workouts this week" value={thisWeek.length} icon={Zap} />
        <Stat label="Minutes this week" value={sum(thisWeek, (l) => l.duration)} icon={Clock} />
        <Stat label="Active streak" value={`${streak(logs.map((l) => l.date))} days`} icon={Flame} />
      </div>

      <AnimatePresence mode="wait">
        {tab === 'log' ? (
          <motion.div key="log" className="side-layout" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <Card title="Workout log">
              {sorted.length ? (
                <ul className="list">
                  <AnimatePresence initial={false}>
                    {sorted.map((l) => (
                      <motion.li key={l.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="list-item">
                        <span className="icon-badge"><Dumbbell size={18} /></span>
                        <div className="grow">
                          <div className="item-title">{l.title || l.type}</div>
                          <div className="item-meta">
                            <span>{relativeDay(l.date)}</span>
                            <span>• {l.duration} min</span>
                            <span className={`tag ${l.intensity === 'Hard' ? 'red' : l.intensity === 'Easy' ? 'sage' : 'gold'}`}>{l.intensity}</span>
                            <span className="tag">{l.type}</span>
                          </div>
                          {l.notes && <p className="muted small" style={{ marginTop: 4 }}>{l.notes}</p>}
                          <AttachmentStrip items={l.attachments} />
                        </div>
                        <IconButton icon={Pencil} label="Edit" className="plain reveal" onClick={() => setEditing(l)} />
                        <IconButton icon={Trash2} label="Delete" className="plain danger reveal" onClick={() => remove(l.id)} />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              ) : (
                <EmptyState icon={Dumbbell} title="No workouts yet" text="Every rep counts. Log your first session!" action={<Button icon={Plus} onClick={() => setEditing({})}>Log workout</Button>} />
              )}
            </Card>
            <Card title="Last 7 days">
              <div className="chart-wrap" style={{ height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={chart}>
                    <defs>
                      <linearGradient id="fitBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A25B68" />
                        <stop offset="100%" stopColor="#D9A0A8" />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="day" axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'rgba(162, 91, 104, 0.1)' }} formatter={(v) => [`${v} min`, 'Active']} />
                    <Bar dataKey="minutes" fill="url(#fitBar)" radius={[10, 10, 10, 10]} maxBarSize={34} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </motion.div>
        ) : (
          <motion.div key="plan" className="grid cols-4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            {DAYS.map((d, i) => {
              const p = plan[d] || { focus: '', details: '' };
              return (
                <Card
                  key={d}
                  className={d === todayName ? 'soft' : ''}
                  title={<span className="row">{d}{d === todayName && <span className="tag">Today</span>}</span>}
                  action={<IconButton icon={Pencil} label={`Edit ${d}`} className="plain" onClick={() => setPlanDay(d)} />}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <strong className="display" style={{ fontSize: '1.1rem' }}>{p.focus || 'Not planned'}</strong>
                  <p className="muted small" style={{ whiteSpace: 'pre-line', marginTop: 8 }}>{p.details}</p>
                </Card>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit workout' : 'Log workout'}>
        {editing && (
          <WorkoutForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSave={(w) => {
              if (editing.id) update(editing.id, w);
              else add(w);
              setEditing(null);
            }}
          />
        )}
      </Modal>
      <Modal open={!!planDay} onClose={() => setPlanDay(null)} title={`Plan for ${planDay ?? ''}`}>
        {planDay && (
          <PlanForm
            initial={plan[planDay] || { focus: '', details: '' }}
            onCancel={() => setPlanDay(null)}
            onSave={(p) => {
              setPlan((all) => ({ ...all, [planDay]: p }));
              setPlanDay(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function WorkoutForm({ initial, onSave, onCancel }) {
  const { values, bind, set } = useForm({ type: 'Strength', intensity: 'Moderate', title: '', duration: 45, date: todayKey(), notes: '', ...initial });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    onSave({ type: values.type, intensity: values.intensity, title: values.title.trim(), duration: Number(values.duration) || 0, date: values.date, notes: values.notes.trim(), attachments: draft.commit() });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Type"><Chips options={TYPES} value={values.type} onChange={(v) => set('type', v)} /></Field>
      <Field label="Title"><input className="input" placeholder="e.g. Leg day" {...bind('title')} /></Field>
      <div className="form-row">
        <Field label="Duration (min)"><input className="input" type="number" min="1" required {...bind('duration')} /></Field>
        <Field label="Date"><input className="input" type="date" required max={todayKey()} {...bind('date')} /></Field>
      </div>
      <Field label="Intensity"><Chips options={INTENSITY} value={values.intensity} onChange={(v) => set('intensity', v)} /></Field>
      <Field label="Notes"><textarea className="input" rows={2} placeholder="Weights, PRs, how it felt…" {...bind('notes')} /></Field>
      <AttachmentField draft={draft} label="Photos & documents (progress pics, plans)" />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div></div>
    </form>
  );
}

function PlanForm({ initial, onSave, onCancel }) {
  const { values, bind } = useForm(initial);
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave({ focus: values.focus.trim(), details: values.details }); }}>
      <Field label="Focus"><input className="input" placeholder="e.g. Upper body" {...bind('focus')} /></Field>
      <Field label="Exercises" hint="One per line"><textarea className="input" rows={6} {...bind('details')} /></Field>
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit">Save</Button></div></div>
    </form>
  );
}
