import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { startOfWeek } from 'date-fns';
import { Clock, Flame, Pause, Play, RotateCcw, Square, Trash2, Wind } from 'lucide-react';
import { Button, Card, Chips, IconButton, Page, PageHeader, Stat } from '../../components/ui';
import { useCollection } from '../../lib/hooks';
import { KEYS } from '../../lib/defaults';
import { relativeDay, streak, sum, toKey, todayKey } from '../../lib/utils';

const PATTERNS = [
  { value: 'calm', label: 'Calm breath', steps: [['Breathe in', 4, 'in'], ['Breathe out', 6, 'out']] },
  { value: 'box', label: 'Box breathing', steps: [['Breathe in', 4, 'in'], ['Hold', 4, 'hold'], ['Breathe out', 4, 'out'], ['Hold', 4, 'hold']] },
  { value: 'sleep', label: '4-7-8 for sleep', steps: [['Breathe in', 4, 'in'], ['Hold', 7, 'hold'], ['Breathe out', 8, 'out']] },
];
const DURATIONS = [3, 5, 10, 15, 20].map((m) => ({ value: m, label: `${m} min` }));

function currentStep(pattern, elapsed) {
  const cycle = sum(pattern.steps, (s) => s[1]);
  let t = elapsed % cycle;
  for (let i = 0; i < pattern.steps.length; i++) {
    const [label, secs, kind] = pattern.steps[i];
    if (t < secs) {
      const prevKind = pattern.steps[(i - 1 + pattern.steps.length) % pattern.steps.length][2];
      const expanded = kind === 'in' || (kind === 'hold' && prevKind === 'in');
      return { label, secs, left: secs - t, kind, expanded };
    }
    t -= secs;
  }
  return null;
}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function Meditation() {
  const { items: sessions, add, remove } = useCollection(KEYS.meditation);
  const [patternId, setPatternId] = useState('calm');
  const [minutes, setMinutes] = useState(5);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [message, setMessage] = useState('');

  const pattern = PATTERNS.find((p) => p.value === patternId);
  const total = minutes * 60;
  const active = running || elapsed > 0;
  const step = active ? currentStep(pattern, elapsed) : null;
  const elapsedRef = useRef(0);
  const finishRef = useRef(null);

  const setTime = (secs) => {
    elapsedRef.current = secs;
    setElapsed(secs);
  };

  const finish = (secs) => {
    setRunning(false);
    setTime(0);
    if (secs >= 30) {
      add({ date: todayKey(), minutes: Math.max(1, Math.round(secs / 60)), pattern: pattern.label });
      setMessage(`Beautiful. ${Math.max(1, Math.round(secs / 60))} mindful minutes saved 🌸`);
    } else {
      setMessage('');
    }
  };
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const next = elapsedRef.current + 1;
      if (next >= total) finishRef.current(next);
      else setTime(next);
    }, 1000);
    return () => clearInterval(id);
  }, [running, total]);

  const weekStart = toKey(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const recent = [...sessions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);

  return (
    <Page>
      <PageHeader eyebrow="Mind" title="Meditation" subtitle="Follow the circle. Breathe in as it grows, breathe out as it softens." />

      <div className="grid cols-3">
        <Stat label="This week" value={`${sum(sessions.filter((s) => s.date >= weekStart), (s) => s.minutes)} min`} icon={Clock} />
        <Stat label="Streak" value={`${streak(sessions.map((s) => s.date))} days`} icon={Flame} />
        <Stat label="All-time sessions" value={sessions.length} icon={Wind} />
      </div>

      <div className="side-layout">
        <Card>
          <div className="stack" style={{ alignItems: 'center' }}>
            {!active && (
              <div className="stack" style={{ alignItems: 'center', width: '100%' }}>
                <Chips options={PATTERNS} value={patternId} onChange={setPatternId} />
                <Chips options={DURATIONS} value={minutes} onChange={setMinutes} />
              </div>
            )}
            <div className="breath-stage">
              <div className="breath-wrap">
                <motion.div
                  className="breath-halo"
                  animate={step ? { scale: step.expanded ? 1.1 : 0.75, opacity: step.expanded ? 1 : 0.5 } : { scale: [0.85, 0.95, 0.85] }}
                  transition={step ? { duration: step.kind === 'hold' ? 0.4 : step.secs, ease: 'easeInOut' } : { duration: 4, repeat: Infinity }}
                />
                <motion.div
                  className="breath-circle"
                  animate={step ? { scale: step.expanded ? 1 : 0.62 } : { scale: [0.72, 0.8, 0.72] }}
                  transition={step ? { duration: step.kind === 'hold' ? 0.4 : step.secs, ease: 'easeInOut' } : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <AnimatePresence mode="wait">
                    <motion.div key={step ? `${step.label}-${step.kind}` : 'idle'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <div className="breath-text">{step ? step.label : 'Ready?'}</div>
                      {step && <div className="small" style={{ opacity: 0.85 }}>{step.left}</div>}
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
              </div>
            </div>
            <div className="breath-timer">{fmt(Math.max(total - elapsed, 0))}</div>
            <div className="row wrap" style={{ justifyContent: 'center' }}>
              {running ? (
                <Button variant="soft" icon={Pause} onClick={() => setRunning(false)}>Pause</Button>
              ) : (
                <Button icon={Play} onClick={() => { setMessage(''); setRunning(true); }}>{elapsed ? 'Resume' : 'Begin'}</Button>
              )}
              {active && (
                <>
                  <Button variant="ghost" icon={Square} onClick={() => finish(elapsed)}>End & save</Button>
                  <IconButton icon={RotateCcw} label="Reset" onClick={() => { setRunning(false); setTime(0); }} />
                </>
              )}
            </div>
            <AnimatePresence>
              {message && (
                <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ color: 'var(--rose-deep)' }}>
                  {message}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </Card>

        <Card title="Recent sessions">
          {recent.length ? (
            <ul className="list">
              <AnimatePresence initial={false}>
                {recent.map((s) => (
                  <motion.li key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -20 }} className="list-item">
                    <span className="icon-badge"><Wind size={18} /></span>
                    <div className="grow">
                      <div className="item-title">{s.minutes} min · {s.pattern}</div>
                      <div className="item-meta">{relativeDay(s.date)}</div>
                    </div>
                    <IconButton icon={Trash2} label="Delete" className="plain danger reveal" onClick={() => remove(s.id)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="muted small">Your sessions will appear here. Even 3 minutes makes a difference.</p>
          )}
        </Card>
      </div>
    </Page>
  );
}
