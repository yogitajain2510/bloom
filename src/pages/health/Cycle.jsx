import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek,
  differenceInCalendarDays,
} from 'date-fns';
import { CalendarPlus, Droplet, Dumbbell, Heart, Salad, Sparkles, Trash2 } from 'lucide-react';
import {
  Button, Card, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, ProgressRing, Stat, Stepper,
} from '../../components/ui';
import { useCollection, usePersistentState } from '../../lib/hooks';
import { AttachmentField } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { EMPTY_OBJ, KEYS } from '../../lib/defaults';
import { analyzeCycle, buildCycleMap, DEFAULT_CYCLE, PHASES } from '../../lib/cycle';
import { toKey, todayKey } from '../../lib/utils';

const FLOWS = ['None', 'Spotting', 'Light', 'Medium', 'Heavy'];
const MOODS = ['Happy', 'Calm', 'Energetic', 'Sensitive', 'Irritable', 'Anxious', 'Sad'];
const SYMPTOMS = ['Cramps', 'Bloating', 'Headache', 'Acne', 'Tender breasts', 'Fatigue', 'Cravings', 'Back pain', 'Nausea', 'Insomnia'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Cycle() {
  const { items: periods, add, update, remove } = useCollection(KEYS.periods);
  const [cfg] = usePersistentState(KEYS.cycleSettings, DEFAULT_CYCLE);
  const [logs, setLogs] = usePersistentState(KEYS.cycleLogs, EMPTY_OBJ);
  const a = useMemo(() => analyzeCycle(periods, cfg), [periods, cfg]);
  const map = useMemo(() => buildCycleMap(a), [a]);
  const today = todayKey();

  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [direction, setDirection] = useState(0);
  const [selected, setSelected] = useState(null);
  const [pastOpen, setPastOpen] = useState(false);

  const phase = a.hasData ? PHASES[a.phase] : null;

  const changeMonth = (delta) => {
    setDirection(delta);
    setMonth((m) => addMonths(m, delta));
  };

  const days = eachDayOfInterval({
    start: startOfWeek(month, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });

  const history = [...a.sorted].reverse();

  return (
    <Page>
      <PageHeader
        eyebrow="Health"
        title="Cycle tracker"
        subtitle="Log your period and symptoms. Bloom learns your rhythm and predicts what’s coming."
        actions={
          <>
            <Button variant="ghost" icon={CalendarPlus} onClick={() => setPastOpen(true)}>Log a period</Button>
            {a.ongoing ? (
              <Button icon={Droplet} onClick={() => update(a.last.id, { end: today })}>Period ended today</Button>
            ) : (
              <Button icon={Droplet} onClick={() => add({ start: today })}>Period started today</Button>
            )}
          </>
        }
      />

      {!a.hasData ? (
        <Card>
          <EmptyState
            icon={Droplet}
            title="Let’s get to know your cycle"
            text="Log the first day of your most recent period. The more cycles you log, the smarter your predictions get."
            action={<Button icon={CalendarPlus} onClick={() => setPastOpen(true)}>Log my last period</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="grid cols-4 keep-2">
            <Stat label="Cycle day" value={a.cycleDay} hint={`${phase.label} phase`} icon={Heart} />
            <Stat
              label={a.late ? 'Period late by' : 'Next period'}
              value={a.late ? `${a.late} days` : a.daysUntilNext === 0 ? 'Today' : `${a.daysUntilNext} days`}
              hint={format(a.nextStart, 'EEE, d MMM')}
              icon={Droplet}
              tone={a.late ? 'negative' : undefined}
            />
            <Stat label="Avg. cycle" value={`${a.avgCycle} days`} hint={`${a.sorted.length} period${a.sorted.length > 1 ? 's' : ''} logged`} icon={CalendarPlus} />
            <Stat label="Fertile window" value={format(a.fertileStart, 'd MMM')} hint={`to ${format(a.fertileEnd, 'd MMM')}`} icon={Sparkles} />
          </div>

          <div className="side-layout">
            <Card
              title={format(month, 'MMMM yyyy')}
              action={
                <Stepper
                  label=""
                  onPrev={() => changeMonth(-1)}
                  onNext={() => changeMonth(1)}
                  showReset={!isSameMonth(month, new Date())}
                  onReset={() => { setDirection(0); setMonth(startOfMonth(new Date())); }}
                />
              }
            >
              <div className="cal-head">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
              <AnimatePresence mode="wait" initial={false} custom={direction}>
                <motion.div
                  key={toKey(month)}
                  className="cal-grid"
                  initial={{ opacity: 0, x: direction * 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -30 }}
                  transition={{ duration: 0.2 }}
                >
                  {days.map((d) => {
                    const k = toKey(d);
                    const status = map.get(k);
                    const cls = ['cal-day', status, !isSameMonth(d, month) && 'outside', k === today && 'today'].filter(Boolean).join(' ');
                    return (
                      <motion.button type="button" key={k} className={cls} whileTap={{ scale: 0.9 }} onClick={() => setSelected(k)}>
                        {format(d, 'd')}
                        {logs[k] && <span className="logged" />}
                      </motion.button>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
              <div className="legend">
                <span><i style={{ background: 'rgba(217, 92, 106, 0.45)' }} /> Period</span>
                <span><i style={{ background: 'repeating-linear-gradient(45deg, rgba(217,92,106,0.35), rgba(217,92,106,0.35) 3px, var(--surface) 3px, var(--surface) 6px)', border: '1px solid rgba(217,92,106,0.55)' }} /> Predicted</span>
                <span><i style={{ background: 'rgba(224, 160, 64, 0.4)' }} /> Fertile</span>
                <span><i style={{ background: 'var(--gold)' }} /> Ovulation</span>
                <span><i style={{ background: 'var(--rose-deep)', borderRadius: '50%', width: 6, height: 6 }} /> Symptoms logged</span>
              </div>
            </Card>

            <div className="stack">
              <Card className="soft">
                <div className="row" style={{ gap: 18 }}>
                  <ProgressRing value={Math.min(a.cycleDay, a.avgCycle)} max={a.avgCycle} size={104} color={phase.color}>
                    <span className="ring-value">{a.cycleDay}</span>
                    <span className="ring-label">of {a.avgCycle}</span>
                  </ProgressRing>
                  <div className="stack tight">
                    <span className="eyebrow" style={{ margin: 0, color: phase.color }}>{phase.label} phase</span>
                    <span className="small">{phase.mood}</span>
                  </div>
                </div>
              </Card>
              <Card title="Phase guide">
                <div className="phase-tips">
                  <Tip icon={Salad} title="Eat" text={phase.eat} />
                  <Tip icon={Dumbbell} title="Move" text={phase.move} />
                  <Tip icon={Sparkles} title="Glow" text={phase.care} />
                </div>
              </Card>
              <Button variant="soft" className="btn-block" onClick={() => setSelected(today)}>Log today’s symptoms</Button>
            </div>
          </div>

          <Card title="Period history">
            <ul className="list">
              <AnimatePresence initial={false}>
                {history.map((p, i) => {
                  const prev = history[i + 1];
                  const length = p.end ? differenceInCalendarDays(parseISO(p.end), parseISO(p.start)) + 1 : null;
                  const gap = prev ? differenceInCalendarDays(parseISO(p.start), parseISO(prev.start)) : null;
                  return (
                    <motion.li key={p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="list-item">
                      <span className="icon-badge"><Droplet size={18} /></span>
                      <div className="grow">
                        <div className="item-title">
                          {format(parseISO(p.start), 'd MMM yyyy')}
                          {p.end && ` → ${format(parseISO(p.end), 'd MMM')}`}
                        </div>
                        <div className="item-meta">
                          <span>{length ? `${length} days` : 'Ongoing / no end logged'}</span>
                          {gap && <span>• {gap}-day cycle</span>}
                        </div>
                      </div>
                      <IconButton icon={Trash2} label="Delete period" className="plain danger reveal" onClick={() => remove(p.id)} />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </Card>
          <p className="muted small">Predictions are estimates based on your logs and are not medical advice or a form of contraception.</p>
        </>
      )}

      <PastPeriodModal open={pastOpen} onClose={() => setPastOpen(false)} onSave={(p) => { add(p); setPastOpen(false); }} />
      <DayLogModal
        dateKey={selected}
        onClose={() => setSelected(null)}
        log={selected ? logs[selected] : null}
        onSave={(entry) => {
          setLogs((l) => {
            const next = { ...l };
            if (entry) next[selected] = entry;
            else delete next[selected];
            return next;
          });
          setSelected(null);
        }}
        periods={a.sorted}
        onStartPeriod={() => { add({ start: selected }); setSelected(null); }}
        onEndPeriod={(id) => { update(id, { end: selected }); setSelected(null); }}
      />
    </Page>
  );
}

function Tip({ icon: Icon, title, text }) {
  return (
    <div className="phase-tip">
      <span className="icon-badge"><Icon size={16} /></span>
      <div>
        <strong className="small">{title}</strong>
        <p className="muted small">{text}</p>
      </div>
    </div>
  );
}

function PastPeriodModal({ open, onClose, onSave }) {
  const [start, setStart] = useState(todayKey());
  const [end, setEnd] = useState('');
  const submit = (e) => {
    e.preventDefault();
    onSave({ start, ...(end && end >= start ? { end } : {}) });
    setEnd('');
  };
  return (
    <Modal open={open} onClose={onClose} title="Log a period">
      <form className="form" onSubmit={submit}>
        <div className="form-row">
          <Field label="First day">
            <input className="input" type="date" required max={todayKey()} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Last day" hint="Optional">
            <input className="input" type="date" min={start} max={todayKey()} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <div className="form-actions">
          <div className="row">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function DayLogModal({ dateKey, log, onClose, onSave, periods, onStartPeriod, onEndPeriod }) {
  return (
    <Modal open={!!dateKey} onClose={onClose} title={dateKey ? format(parseISO(dateKey), 'EEEE, d MMMM') : ''} width={540}>
      {dateKey && (
        <DayLogForm
          key={dateKey}
          dateKey={dateKey}
          log={log}
          onSave={onSave}
          periods={periods}
          onStartPeriod={onStartPeriod}
          onEndPeriod={onEndPeriod}
        />
      )}
    </Modal>
  );
}

function DayLogForm({ dateKey, log, onSave, periods, onStartPeriod, onEndPeriod }) {
  const [flow, setFlow] = useState(log?.flow ?? 'None');
  const [moods, setMoods] = useState(log?.moods ?? []);
  const [symptoms, setSymptoms] = useState(log?.symptoms ?? []);
  const [notes, setNotes] = useState(log?.notes ?? '');
  const draft = useAttachmentDraft(log?.attachments);

  const isFuture = dateKey > todayKey();
  const openPeriod = [...periods].reverse().find((p) => !p.end && p.start <= dateKey && differenceInCalendarDays(parseISO(dateKey), parseISO(p.start)) <= 12);
  const insideLogged = periods.some((p) => p.start <= dateKey && (p.end ? dateKey <= p.end : p.start === dateKey));

  const save = () => {
    const attachments = draft.commit();
    const empty = flow === 'None' && !moods.length && !symptoms.length && !notes.trim() && !attachments.length;
    onSave(empty ? null : { flow, moods, symptoms, notes: notes.trim(), attachments });
  };

  return (
    <div className="form">
      {!isFuture && (
        <div className="row wrap">
          {openPeriod && openPeriod.start !== dateKey ? (
            <Button variant="soft" size="sm" icon={Droplet} onClick={() => onEndPeriod(openPeriod.id)}>Mark as last day of period</Button>
          ) : (
            !insideLogged && <Button variant="soft" size="sm" icon={Droplet} onClick={onStartPeriod}>Period started this day</Button>
          )}
        </div>
      )}
      <Field label="Flow"><Chips options={FLOWS} value={flow} onChange={setFlow} /></Field>
      <Field label="Mood"><Chips options={MOODS} value={moods} onChange={setMoods} multiple /></Field>
      <Field label="Symptoms"><Chips options={SYMPTOMS} value={symptoms} onChange={setSymptoms} multiple /></Field>
      <Field label="Notes">
        <textarea className="input" rows={3} value={notes} placeholder="How are you feeling?" onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <AttachmentField draft={draft} label="Reports & photos (lab results, prescriptions)" />
      <div className="form-actions">
        <div className="row">
          <Button onClick={save} disabled={draft.busy}>Save</Button>
        </div>
      </div>
    </div>
  );
}
