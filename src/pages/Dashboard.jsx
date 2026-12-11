import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { addDays, format, getDayOfYear, startOfWeek } from 'date-fns';
import {
  ArrowRight, Coins, Droplet, Dumbbell, Eye, EyeOff, GlassWater, ListTodo, Lock, NotebookPen, Plus, Receipt, Sparkles, Target, Wallet, Wind,
} from 'lucide-react';
import { Button, Card, Checkbox, Page, ProgressBar, ProgressRing } from '../components/ui';
import PanchangCard from '../components/PanchangCard';
import Backdrop from '../components/Backdrop';
import Logo from '../components/Logo';
import { useCollection, useMoney, usePersistentState, useSettings } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { AFFIRMATIONS, DEFAULT_DIET_GOALS, EMPTY_OBJ, isSpend, KEYS } from '../lib/defaults';
import { analyzeCycle, DEFAULT_CYCLE, PHASES } from '../lib/cycle';
import { useReveal } from '../lib/reveal';
import { goalStatus, isClosed, taskStatus } from '../lib/status';
import { useVault, useVaultCollection } from '../lib/vault';
import { greeting, streak, sum, toKey, todayKey } from '../lib/utils';
import { HAIRCARE, SKINCARE } from './beauty/routines';

const REASSURANCES = [
  'You’re doing better than you think.',
  'One small step today is still a step forward.',
  'Rest is productive too. Be gentle with yourself.',
  'You don’t have to do it all today.',
  'Progress, not perfection.',
  'Breathe in calm, breathe out doubt.',
  'You’ve handled every hard day so far. You’ve got this.',
  'Your pace is the right pace.',
  'Small habits, big bloom.',
  'Be proud of how far you’ve come.',
  'Today is a fresh page. Write something kind.',
  'You are allowed to take up space and take your time.',
];
const ROTATE_MS = 5000;

/** A one-line reassurance below the greeting that changes every few seconds. */
function Reassurance() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * REASSURANCES.length));
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % REASSURANCES.length), ROTATE_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className="greet-rotator" aria-live="off">
      <AnimatePresence mode="wait">
        <motion.span
          key={index}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.45 }}
        >
          {REASSURANCES[index]}
        </motion.span>
      </AnimatePresence>
    </p>
  );
}

const WEEKLY_EXERCISE_GOAL_MIN = 150;

function routineGroups(config, steps, checks, today) {
  return config.routines.map((r) => {
    const list = steps[r.id] || [];
    return { ...r, done: list.filter((s) => checks[today]?.[s.id]).length, total: list.length };
  });
}

export default function Dashboard() {
  const [settings] = useSettings();
  const { user } = useAuth();
  const money = useMoney();
  const [revealed, setRevealed] = useReveal();
  const today = todayKey();
  const month = today.slice(0, 7);
  const weekStart = toKey(startOfWeek(new Date(), { weekStartsOn: 1 }));

  /* Planner */
  const { items: tasks, update: updateTask } = useCollection(KEYS.tasks);
  const todays = tasks.filter((t) => t.date === today);
  const doneCount = todays.filter((t) => taskStatus(t) === 'done').length;
  const openTasks = todays.filter((t) => taskStatus(t) !== 'done').slice(0, 5);

  /* Vision board */
  const { items: goalItems } = useCollection(KEYS.goals);
  const goals = goalItems.map((g) => {
    const total = g.milestones?.length ?? 0;
    const done = g.milestones?.filter((m) => m.done).length ?? 0;
    const pct = total ? (done / total) * 100 : 0;
    return { ...g, pct, done, total, state: goalStatus(g, pct) };
  });
  const activeGoals = goals.filter((g) => !isClosed(g.state));
  const topGoals = [...activeGoals].sort((a, b) => b.pct - a.pct).slice(0, 4);
  const avgGoal = activeGoals.length ? Math.round(sum(activeGoals, (g) => g.pct) / activeGoals.length) : 0;

  /* Exercise */
  const { items: workouts } = useCollection(KEYS.workouts);
  const weekWorkouts = workouts.filter((w) => w.date >= weekStart);
  const weekMinutes = sum(weekWorkouts, (w) => w.duration);
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i - 6);
    const key = toKey(d);
    return { label: format(d, 'EEEEE'), day: format(d, 'EEE'), minutes: sum(workouts.filter((w) => w.date === key), (w) => w.duration) };
  });
  const maxMinutes = Math.max(30, ...last7.map((d) => d.minutes));

  /* Nutrition and water */
  const { items: meals } = useCollection(KEYS.meals);
  const [water, setWater] = usePersistentState(KEYS.water, EMPTY_OBJ);
  const [dietGoals] = usePersistentState(KEYS.dietGoals, DEFAULT_DIET_GOALS);
  const todayMeals = meals.filter((m) => m.date === today);
  const calories = sum(todayMeals, (m) => m.calories);
  const protein = sum(todayMeals, (m) => m.protein);
  const glasses = water[today] || 0;
  const addGlass = () => setWater((w) => ({ ...w, [today]: (w[today] || 0) + 1 }));

  /* Self-care */
  const [skinSteps] = usePersistentState(SKINCARE.stepsKey, SKINCARE.defaultSteps);
  const [skinChecks] = usePersistentState(SKINCARE.checksKey, EMPTY_OBJ);
  const [hairSteps] = usePersistentState(HAIRCARE.stepsKey, HAIRCARE.defaultSteps);
  const [hairChecks] = usePersistentState(HAIRCARE.checksKey, EMPTY_OBJ);
  const skin = routineGroups(SKINCARE, skinSteps, skinChecks, today);
  const hair = routineGroups(HAIRCARE, hairSteps, hairChecks, today);

  /* Mind */
  const { items: sessions } = useCollection(KEYS.meditation);
  const mindMinutes = sum(sessions.filter((s) => s.date >= weekStart), (s) => s.minutes);
  const mindStreak = streak(sessions.map((s) => s.date));

  /* Career */
  const { items: office } = useCollection(KEYS.office);
  const { items: growth } = useCollection(KEYS.growth);
  const board = [...office, ...growth].map((i) => ({ ...i, status: taskStatus(i) }));
  const careerOpen = board.filter((i) => !isClosed(i.status));
  const careerProgress = careerOpen.filter((i) => i.status === 'in-progress').length;
  const careerOverdue = careerOpen.filter((i) => i.due && i.due < today).length;
  const careerDone = board.filter((i) => i.status === 'done').length;

  /* Personal (hidden until revealed) */
  const { items: periods } = useCollection(KEYS.periods);
  const [cycleCfg] = usePersistentState(KEYS.cycleSettings, DEFAULT_CYCLE);
  const cycle = useMemo(() => analyzeCycle(periods, cycleCfg), [periods, cycleCfg]);
  const phase = cycle.hasData ? PHASES[cycle.phase] : null;
  const { items: expenses } = useCollection(KEYS.expenses);
  const { items: earnings } = useCollection(KEYS.earnings);
  const spent = sum(expenses.filter((e) => e.date.startsWith(month) && isSpend(e)), (e) => e.amount);
  const earned = sum(earnings.filter((e) => e.date.startsWith(month)), (e) => e.amount);
  const vault = useVault();
  const { items: entries } = useVaultCollection(KEYS.journal);
  const journalUnlocked = vault.status === 'unlocked';

  const affirmation = AFFIRMATIONS[getDayOfYear(new Date()) % AFFIRMATIONS.length];
  const name = settings.name || user?.displayName?.split(' ')[0] || 'lovely';

  const heroStats = [
    { label: 'Today’s tasks done', value: `${doneCount}/${todays.length}` },
    { label: 'Water today', value: `${glasses}/${dietGoals.water}` },
    { label: 'Vision board progress', value: `${avgGoal}%` },
    { label: 'Workouts this week', value: weekWorkouts.length },
    ...(revealed
      ? [
          { label: 'Saved this month', value: money(earned - spent) },
          { label: 'Cycle', value: cycle.hasData ? `Day ${cycle.cycleDay} · ${phase.label}` : 'Not tracking yet' },
        ]
      : []),
  ];

  const quick = [
    { to: '/planner/daily?new=1', label: 'Add a task', hint: 'Plan something for today', icon: ListTodo },
    { to: '/finance/expenses?new=1', label: 'Add an expense', hint: 'Log what you spent', icon: Receipt },
    { to: '/finance/earnings?new=1', label: 'Add an earning', hint: 'Salary, freelance, other', icon: Coins },
    { to: '/health/fitness?new=1', label: 'Log a workout', hint: 'Keep your streak going', icon: Dumbbell },
    { to: '/mind/journal?new=1', label: 'Write in journal', hint: journalUnlocked ? 'A new diary entry' : 'Needs your PIN', icon: NotebookPen },
    { to: '/planner/goals?new=1', label: 'Add a goal', hint: 'Grow your vision board', icon: Target },
  ];

  return (
    <Page className="home">
      <section className="landing">
        <Backdrop className="landing-bg" rich />
        <div className="landing-story">
          <motion.div className="welcome-brand" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <Logo size={38} />
            <span>Bloom</span>
          </motion.div>
          <motion.h1 className="greet" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
            <span className="greet-line">{greeting()},</span>
            <span className="greet-name">{name}</span>
          </motion.h1>
          <Reassurance />
        </div>

        <div className="landing-side">
          <PanchangCard />
          <motion.figure className="quote-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <span className="quote-mark" aria-hidden="true">“</span>
            <svg className="quote-flower" viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse key={deg} cx="60" cy="34" rx="12" ry="24" transform={`rotate(${deg} 60 60)`} />
              ))}
              <circle cx="60" cy="60" r="6" />
            </svg>
            <blockquote>{affirmation}</blockquote>
            <figcaption>Today’s affirmation</figcaption>
          </motion.figure>
        </div>
      </section>

      <Card title="Quick actions" className="quick-card">
        <div className="quick-grid">
          {quick.map((q) => (
            <Link key={q.label} to={q.to} className="quick-tile">
              <span className="icon-badge"><q.icon size={24} /></span>
              <strong>{q.label}</strong>
              <small>{q.hint}</small>
            </Link>
          ))}
        </div>
      </Card>

      {revealed ? (
      <div className="stack">
      <div className="row between wrap">
        <div>
          <p className="eyebrow">Personal details</p>
          <h2 className="display" style={{ fontSize: '1.5rem' }}>Your day at a glance</h2>
        </div>
        <Button variant="ghost" icon={EyeOff} onClick={() => setRevealed(false)}>Hide personal details</Button>
      </div>
      <div className="hero-stats">
        {heroStats.map((s) => (
          <div key={s.label} className="hero-stat">
            <strong>{s.value}</strong>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      <div className="grid cols-2">
        <Card title="Today’s plan" action={<Link to="/planner/daily" className="icon-btn" aria-label="Open planner"><ArrowRight size={16} /></Link>}>
          <div className="big-row">
            <ProgressRing value={doneCount} max={todays.length || 1} size={150} stroke={13}>
              <span className="ring-value">{todays.length ? Math.round((doneCount / todays.length) * 100) : 0}%</span>
              <span className="ring-label">{doneCount} of {todays.length} done</span>
            </ProgressRing>
            <ul className="list grow">
              {openTasks.map((t) => (
                <li key={t.id} className="row">
                  <Checkbox checked={taskStatus(t) === 'done'} onChange={(v) => updateTask(t.id, { done: v, status: v ? 'done' : 'todo' })} label={t.title} />
                  <span className="grow">{t.title}</span>
                  {t.time && <span className="muted small">{t.time}</span>}
                </li>
              ))}
              {!openTasks.length && (
                <li className="muted">{todays.length ? 'All done for today. Lovely work ✨' : 'Nothing planned for today yet.'}</li>
              )}
              <li><Link to="/planner/daily?new=1" className="btn btn-primary btn-sm"><Plus size={14} /> Add a task</Link></li>
            </ul>
          </div>
        </Card>

        <Card title="Vision board" action={<Link to="/planner/goals" className="icon-btn" aria-label="Open vision board"><ArrowRight size={16} /></Link>}>
          {topGoals.length ? (
            <div className="stack">
              {topGoals.map((g) => (
                <div key={g.id} className="stack tight">
                  <div className="row between">
                    <strong>{g.title}</strong>
                    <span className="muted small">{Math.round(g.pct)}%</span>
                  </div>
                  <ProgressBar value={g.pct} />
                  <span className="muted small">{g.category}{g.total ? ` · ${g.done} of ${g.total} steps` : ''}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyHint icon={Target} text="Dream big: add a goal like a job switch or a new gym routine." to="/planner/goals?new=1" cta="Add a goal" />
          )}
        </Card>

        <Card title="Exercise progress" action={<Link to="/health/fitness" className="icon-btn" aria-label="Open fitness"><ArrowRight size={16} /></Link>}>
          <div className="big-row">
            <ProgressRing value={weekMinutes} max={WEEKLY_EXERCISE_GOAL_MIN} size={150} stroke={13}>
              <span className="ring-value">{weekMinutes}</span>
              <span className="ring-label">of {WEEKLY_EXERCISE_GOAL_MIN} min this week</span>
            </ProgressRing>
            <div className="grow stack">
              <div className="mini-bars" aria-label="Minutes exercised in the last 7 days">
                {last7.map((d) => (
                  <div key={d.day} className="mini-bar" title={`${d.day}: ${d.minutes} min`}>
                    <i style={{ height: `${Math.max(6, (d.minutes / maxMinutes) * 100)}%` }} className={d.minutes ? 'on' : ''} />
                    <span>{d.label}</span>
                  </div>
                ))}
              </div>
              <div className="row between small">
                <span><strong>{weekWorkouts.length}</strong> workouts this week</span>
                <span><strong>{streak(workouts.map((w) => w.date))}</strong> day streak</span>
              </div>
            </div>
          </div>
        </Card>

        <Card title="Nutrition & hydration" action={<Link to="/health/diet" className="icon-btn" aria-label="Open diet"><ArrowRight size={16} /></Link>}>
          <div className="big-row">
            <ProgressRing value={calories} max={dietGoals.calories} size={150} stroke={13}>
              <span className="ring-value">{calories}</span>
              <span className="ring-label">of {dietGoals.calories} kcal</span>
            </ProgressRing>
            <div className="grow stack">
              <div className="stack tight">
                <div className="row between small"><span className="muted">Protein</span><strong>{protein} / {dietGoals.protein} g</strong></div>
                <ProgressBar value={protein} max={dietGoals.protein} thin />
              </div>
              <div className="stack tight">
                <div className="row between small"><span className="muted">Water</span><strong>{glasses} / {dietGoals.water} glasses</strong></div>
                <ProgressBar value={glasses} max={dietGoals.water} thin />
              </div>
              <Button size="sm" icon={GlassWater} onClick={addGlass} className="self-start">Add a glass</Button>
            </div>
          </div>
        </Card>

        <Card title="Glow routine" action={<Link to="/self-care/skincare" className="icon-btn" aria-label="Open skincare"><ArrowRight size={16} /></Link>}>
          <div className="stack">
            {[{ title: 'Skincare', groups: skin }, { title: 'Haircare', groups: hair }].map((section) => (
              <div key={section.title} className="stack tight">
                <span className="section-title">{section.title}</span>
                {section.groups.map((r) => (
                  <div key={r.id} className="stack tight">
                    <div className="row between small">
                      <span className="row"><r.icon size={15} color="var(--rose)" /> {r.label}</span>
                      <span className="muted">{r.done}/{r.total}</span>
                    </div>
                    <ProgressBar value={r.done} max={r.total || 1} thin />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>

        <div className="stack">
          <Card title="Mindfulness" action={<Link to="/mind/meditation" className="icon-btn" aria-label="Open meditation"><ArrowRight size={16} /></Link>}>
            <div className="row" style={{ gap: 14 }}>
              <MiniStat icon={Wind} value={`${mindMinutes}m`} label="mindful this week" />
              <MiniStat icon={Sparkles} value={`${mindStreak}d`} label="meditation streak" />
            </div>
          </Card>
          <Card title="Career focus" action={<Link to="/career" className="icon-btn" aria-label="Open career"><ArrowRight size={16} /></Link>}>
            <div className="row" style={{ gap: 14 }}>
              <MiniStat icon={ListTodo} value={careerOpen.length} label="open tasks" />
              <MiniStat icon={Sparkles} value={careerProgress} label="in progress" />
              <MiniStat icon={Target} value={careerOverdue} label={careerOverdue ? 'overdue' : `${careerDone} done`} />
            </div>
          </Card>
        </div>
      </div>

            <div className="grid cols-3">
              <div className="personal-tile">
                <span className="section-title">Your cycle</span>
                {cycle.hasData ? (
                  <>
                    <strong className="display">{phase.label} phase · day {cycle.cycleDay}</strong>
                    <span className="muted small">
                      {cycle.late
                        ? `Period is ${cycle.late} day${cycle.late > 1 ? 's' : ''} late`
                        : cycle.daysUntilNext === 0 ? 'Period expected today' : `Next period in ${cycle.daysUntilNext} days`}
                    </span>
                  </>
                ) : (
                  <EmptyHint icon={Droplet} text="Log your last period to see predictions." to="/health/cycle" cta="Start tracking" />
                )}
              </div>
              <div className="personal-tile">
                <span className="section-title">{format(new Date(), 'MMMM')} money</span>
                <div className="row between"><span className="muted">Earned</span><strong className="money">{money(earned)}</strong></div>
                <div className="row between"><span className="muted">Spent</span><strong className="money">{money(spent)}</strong></div>
                <div className="row between"><span className="muted">Saved</span><strong className="money">{money(earned - spent)}</strong></div>
                <ProgressBar value={spent} max={earned || spent || 1} thin />
              </div>
              <div className="personal-tile">
                <span className="section-title">Journal</span>
                {journalUnlocked ? (
                  <>
                    <strong className="display">{streak(entries.map((e) => e.date))} day writing streak</strong>
                    <span className="muted small">{entries.length} diary entries</span>
                  </>
                ) : (
                  <>
                    <strong className="display"><Lock size={16} /> Locked</strong>
                    <Link to="/mind/journal" className="btn btn-primary btn-sm">Unlock journal</Link>
                  </>
                )}
              </div>
            </div>
      </div>
      ) : (
        <Card className="personal" title="Personal details">
          <div className="personal-hidden">
            <span className="icon-badge"><Lock size={26} /></span>
            <div className="grow">
              <h3 className="display" style={{ fontSize: '1.3rem' }}>Your personal details are hidden</h3>
              <p className="muted">Your progress, plan, cycle, money and journal information stay out of sight until you choose to show them. They’re hidden again each new session.</p>
            </div>
            <Button icon={Eye} onClick={() => setRevealed(true)}>Reveal personal details</Button>
          </div>
        </Card>
      )}
    </Page>
  );
}

function MiniStat({ icon: Icon, value, label }) {
  return (
    <div className="stack tight mini-stat">
      <Icon size={20} color="var(--rose)" />
      <strong className="display" style={{ fontSize: '1.8rem' }}>{value}</strong>
      <span className="muted small">{label}</span>
    </div>
  );
}

function EmptyHint({ icon: Icon = Wallet, text, to, cta }) {
  return (
    <div className="stack tight" style={{ alignItems: 'flex-start' }}>
      <span className="icon-badge"><Icon size={18} /></span>
      <span className="muted small">{text}</span>
      <Link to={to} className="btn btn-primary btn-sm">{cta}</Link>
    </div>
  );
}
