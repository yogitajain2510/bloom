import { Link } from 'react-router-dom';
import { differenceInCalendarDays, parseISO, startOfWeek } from 'date-fns';
import {
  ArrowRight, CalendarCheck, CircleCheck, CircleDot, Droplet, Dumbbell, Flame, Lock, PiggyBank, Salad, Sparkles, Target, TrendingUp, Wallet, Wind,
} from 'lucide-react';
import { Card, Page, PageHeader, Stat } from '../components/ui';
import { useCollection, useMoney, usePersistentState } from '../lib/hooks';
import { useVault, useVaultCollection } from '../lib/vault';
import { DEFAULT_DIET_GOALS, EMPTY_OBJ, isSpend, KEYS } from '../lib/defaults';
import { analyzeCycle, DEFAULT_CYCLE, PHASES } from '../lib/cycle';
import { goalStatus, isClosed, taskStatus } from '../lib/status';
import { groupBy, streak, sum, toKey, todayKey } from '../lib/utils';
import { HAIRCARE, SKINCARE } from './beauty/routines';

/* ---------- Shared layout ---------- */

/** summary: headline stats at the top. details: { [subsection path]: [{ label, value }] } shown on each card. */
function OverviewLayout({ category, summary, details }) {
  return (
    <Page>
      <PageHeader eyebrow="Space" title={category.label} subtitle={category.description} />

      <div className="grid cols-4 keep-2">
        {summary.map((s) => <Stat key={s.label} {...s} />)}
      </div>

      <div className="grid cols-2">
        {category.items.map((item) => (
          <Card key={item.path} className="hover overview-card" whileHover={{ y: -4 }}>
            <Link to={item.path} className="card-link">
              <div className="row between">
                <div className="row">
                  <span className="icon-badge"><item.icon size={22} /></span>
                  <div>
                    <h3 className="display" style={{ fontSize: '1.2rem' }}>{item.label}</h3>
                    <p className="muted small">{item.description}</p>
                  </div>
                </div>
                <span className="arrow">Open <ArrowRight size={15} /></span>
              </div>
              <div className="ov-stats">
                {(details[item.path] ?? []).map((d) => (
                  <div key={d.label} className="ov-stat">
                    <strong className={d.tone ? `tone-${d.tone}-text` : ''}>{d.value}</strong>
                    <span>{d.label}</span>
                  </div>
                ))}
              </div>
            </Link>
          </Card>
        ))}
      </div>
    </Page>
  );
}

const topOf = (list, key) => {
  const entries = Object.entries(groupBy(list, key)).map(([name, items]) => ({ name, total: sum(items, (i) => i.amount) }));
  return entries.sort((a, b) => b.total - a.total)[0]?.name ?? '—';
};

/* ---------- Planner ---------- */

function PlannerOverview({ category }) {
  const { items: tasks } = useCollection(KEYS.tasks);
  const { items: goalItems } = useCollection(KEYS.goals);
  const today = todayKey();

  const todays = tasks.filter((t) => t.date === today);
  const doneToday = todays.filter((t) => taskStatus(t) === 'done').length;
  const open = (t) => !isClosed(taskStatus(t));
  const overdue = tasks.filter((t) => t.date < today && open(t)).length;
  const upcoming = tasks.filter((t) => t.date > today && open(t)).length;
  const inProgress = tasks.filter((t) => taskStatus(t) === 'in-progress').length;

  const goals = goalItems.map((g) => {
    const p = g.milestones?.length ? (g.milestones.filter((m) => m.done).length / g.milestones.length) * 100 : 0;
    return { ...g, p, state: goalStatus(g, p) };
  });
  const active = goals.filter((g) => !isClosed(g.state));
  const achieved = goals.filter((g) => g.state === 'done').length;
  const avg = active.length ? Math.round(sum(active, (g) => g.p) / active.length) : 0;
  const steps = sum(goals, (g) => g.milestones?.length ?? 0);
  const stepsDone = sum(goals, (g) => g.milestones?.filter((m) => m.done).length ?? 0);

  return (
    <OverviewLayout
      category={category}
      summary={[
        { label: 'Today’s tasks done', value: `${doneToday}/${todays.length}`, icon: CircleCheck },
        { label: 'Overdue tasks', value: overdue, icon: CalendarCheck, tone: overdue ? 'negative' : undefined },
        { label: 'Active goals', value: active.length, icon: Target },
        { label: 'Average goal progress', value: `${avg}%`, icon: Sparkles },
      ]}
      details={{
        '/planner/daily': [
          { label: 'due today', value: todays.length - doneToday },
          { label: 'in progress', value: inProgress },
          { label: 'upcoming', value: upcoming },
          { label: 'overdue', value: overdue, tone: overdue ? 'negative' : undefined },
        ],
        '/planner/goals': [
          { label: 'active', value: active.length },
          { label: 'achieved', value: achieved },
          { label: 'steps done', value: `${stepsDone}/${steps}` },
          { label: 'avg progress', value: `${avg}%` },
        ],
      }}
    />
  );
}

/* ---------- Finance ---------- */

function FinanceOverview({ category }) {
  const money = useMoney();
  const { items: expenses } = useCollection(KEYS.expenses);
  const { items: earnings } = useCollection(KEYS.earnings);
  const { items: investments } = useCollection(KEYS.investments);
  const { items: docs } = useCollection(KEYS.financeDocs);
  const month = todayKey().slice(0, 7);

  const monthExpenses = expenses.filter((e) => e.date.startsWith(month));
  const spendList = monthExpenses.filter(isSpend);
  const spent = sum(spendList, (e) => e.amount);
  const monthEarnings = earnings.filter((e) => e.date.startsWith(month));
  const earned = sum(monthEarnings, (e) => e.amount);
  const saved = earned - spent;
  const invested = sum(investments, (i) => i.invested);
  const current = sum(investments, (i) => i.current);
  const gain = current - invested;
  const files = sum(docs, (d) => d.attachments?.length ?? 0);
  const rate = earned > 0 ? `${Math.round((saved / earned) * 100)}%` : '—';

  return (
    <OverviewLayout
      category={category}
      summary={[
        { label: 'Earned this month', value: money(earned), icon: Wallet },
        { label: 'Spent this month', value: money(spent), icon: Wallet },
        { label: 'Saved this month', value: money(saved), icon: PiggyBank, tone: saved < 0 ? 'negative' : saved > 0 ? 'positive' : undefined },
        { label: 'Portfolio value', value: money(current), icon: TrendingUp },
      ]}
      details={{
        '/finance/expenses': [
          { label: 'spent this month', value: money(spent) },
          { label: 'transactions', value: monthExpenses.length },
          { label: 'top category', value: topOf(spendList, (e) => e.category) },
        ],
        '/finance/earnings': [
          { label: 'earned this month', value: money(earned) },
          { label: 'entries', value: monthEarnings.length },
          { label: 'top source', value: topOf(monthEarnings, (e) => e.category) },
        ],
        '/finance/investments': [
          { label: 'current value', value: money(current) },
          { label: 'returns', value: `${gain >= 0 ? '+' : ''}${money(gain)}`, tone: gain < 0 ? 'negative' : gain > 0 ? 'positive' : undefined },
          { label: 'holdings', value: investments.length },
        ],
        '/finance/reports': [
          { label: 'savings rate', value: rate },
          { label: 'saved this month', value: money(saved), tone: saved < 0 ? 'negative' : undefined },
          { label: 'monthly SIPs', value: money(sum(investments, (i) => i.sip)) },
        ],
        '/finance/documents': [
          { label: 'documents', value: docs.length },
          { label: 'files stored', value: files },
        ],
      }}
    />
  );
}

/* ---------- Self-care ---------- */

function useRoutineStats(config) {
  const [steps] = usePersistentState(config.stepsKey, config.defaultSteps);
  const [checks] = usePersistentState(config.checksKey, EMPTY_OBJ);
  const { items: products } = useCollection(config.productsKey);
  const today = todayKey();
  const all = config.routines.flatMap((r) => steps[r.id] || []);
  const done = all.filter((s) => checks[today]?.[s.id]).length;
  const daysLeft = (p) => (p.expiry ? differenceInCalendarDays(parseISO(p.expiry), new Date()) : null);
  const expired = products.filter((p) => daysLeft(p) !== null && daysLeft(p) < 0).length;
  const expiring = products.filter((p) => daysLeft(p) !== null && daysLeft(p) >= 0 && daysLeft(p) < 30).length;
  const activeDays = Object.keys(checks).filter((k) => all.some((s) => checks[k]?.[s.id]));
  return { done, total: all.length, products: products.length, expired, expiring, streak: streak(activeDays) };
}

function SelfCareOverview({ category }) {
  const skin = useRoutineStats(SKINCARE);
  const hair = useRoutineStats(HAIRCARE);
  const attention = skin.expired + skin.expiring + hair.expired + hair.expiring;

  const detail = (s) => [
    { label: 'steps done today', value: `${s.done}/${s.total}` },
    { label: 'day streak', value: s.streak },
    { label: 'products', value: s.products },
    { label: 'expiring / expired', value: `${s.expiring} / ${s.expired}`, tone: s.expired ? 'negative' : undefined },
  ];

  return (
    <OverviewLayout
      category={category}
      summary={[
        { label: 'Skincare today', value: `${skin.done}/${skin.total}`, icon: Sparkles },
        { label: 'Haircare today', value: `${hair.done}/${hair.total}`, icon: Sparkles },
        { label: 'Products on shelf', value: skin.products + hair.products, icon: Wallet },
        { label: 'Need attention', value: attention, hint: 'expiring within 30 days or expired', icon: Droplet, tone: attention ? 'negative' : undefined },
      ]}
      details={{ '/self-care/skincare': detail(skin), '/self-care/haircare': detail(hair) }}
    />
  );
}

/* ---------- Career ---------- */

function boardStats(items) {
  const today = todayKey();
  const tasks = items.map((i) => ({ ...i, status: taskStatus(i) }));
  const open = tasks.filter((t) => !isClosed(t.status));
  return {
    open: open.length,
    inProgress: tasks.filter((t) => t.status === 'in-progress').length,
    stuck: tasks.filter((t) => t.status === 'blocked' || t.status === 'on-hold').length,
    overdue: open.filter((t) => t.due && t.due < today).length,
    done: tasks.filter((t) => t.status === 'done').length,
    steps: sum(open, (t) => t.steps?.length ?? 0),
    stepsDone: sum(open, (t) => t.steps?.filter((s) => s.done).length ?? 0),
  };
}

function CareerOverview({ category }) {
  const { items: office } = useCollection(KEYS.office);
  const { items: growth } = useCollection(KEYS.growth);
  const o = boardStats(office);
  const g = boardStats(growth);

  const detail = (s) => [
    { label: 'open', value: s.open },
    { label: 'in progress', value: s.inProgress },
    { label: 'blocked / on hold', value: s.stuck, tone: s.stuck ? 'negative' : undefined },
    { label: 'overdue', value: s.overdue, tone: s.overdue ? 'negative' : undefined },
    { label: 'done', value: s.done },
    { label: 'steps done', value: `${s.stepsDone}/${s.steps}` },
  ];

  return (
    <OverviewLayout
      category={category}
      summary={[
        { label: 'Open tasks', value: o.open + g.open, icon: CircleDot },
        { label: 'In progress', value: o.inProgress + g.inProgress, icon: Flame },
        { label: 'Overdue', value: o.overdue + g.overdue, icon: CalendarCheck, tone: o.overdue + g.overdue ? 'negative' : undefined },
        { label: 'Completed', value: o.done + g.done, icon: CircleCheck },
      ]}
      details={{ '/career/office': detail(o), '/career/growth': detail(g) }}
    />
  );
}

/* ---------- Health ---------- */

function HealthOverview({ category }) {
  const today = todayKey();
  const { items: periods } = useCollection(KEYS.periods);
  const [cycleCfg] = usePersistentState(KEYS.cycleSettings, DEFAULT_CYCLE);
  const cycle = analyzeCycle(periods, cycleCfg);
  const { items: meals } = useCollection(KEYS.meals);
  const [water] = usePersistentState(KEYS.water, EMPTY_OBJ);
  const [goals] = usePersistentState(KEYS.dietGoals, DEFAULT_DIET_GOALS);
  const { items: logs } = useCollection(KEYS.workouts);

  const todayMeals = meals.filter((m) => m.date === today);
  const calories = sum(todayMeals, (m) => m.calories);
  const protein = sum(todayMeals, (m) => m.protein);
  const glasses = water[today] || 0;
  const weekStart = toKey(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const week = logs.filter((l) => l.date >= weekStart);
  const phase = cycle.hasData ? PHASES[cycle.phase].label : '—';
  const nextIn = !cycle.hasData ? '—' : cycle.late ? `${cycle.late}d late` : cycle.daysUntilNext === 0 ? 'Today' : `${cycle.daysUntilNext} days`;

  return (
    <OverviewLayout
      category={category}
      summary={[
        { label: 'Cycle phase', value: phase, icon: Droplet },
        { label: 'Calories today', value: `${calories}/${goals.calories}`, icon: Salad },
        { label: 'Water today', value: `${glasses}/${goals.water}`, icon: Droplet },
        { label: 'Workouts this week', value: week.length, icon: Dumbbell },
      ]}
      details={{
        '/health/cycle': [
          { label: 'cycle day', value: cycle.hasData ? cycle.cycleDay : '—' },
          { label: 'next period', value: nextIn, tone: cycle.late ? 'negative' : undefined },
          { label: 'avg cycle', value: `${cycle.avgCycle} days` },
        ],
        '/health/diet': [
          { label: 'kcal left', value: Math.max(goals.calories - calories, 0) },
          { label: 'protein', value: `${protein}/${goals.protein} g` },
          { label: 'meals logged', value: todayMeals.length },
        ],
        '/health/fitness': [
          { label: 'workouts this week', value: week.length },
          { label: 'minutes this week', value: sum(week, (l) => l.duration) },
          { label: 'active streak', value: `${streak(logs.map((l) => l.date))} days` },
        ],
      }}
    />
  );
}

/* ---------- Mind ---------- */

function MindOverview({ category }) {
  const vault = useVault();
  const { items: sessions } = useCollection(KEYS.meditation);
  const { items: entries } = useVaultCollection(KEYS.journal);
  const { items: learnings } = useVaultCollection(KEYS.learnings);
  const { items: events } = useVaultCollection(KEYS.events);
  const today = todayKey();
  const weekStart = toKey(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const month = today.slice(0, 7);

  const week = sessions.filter((s) => s.date >= weekStart);
  const mindStreak = streak(sessions.map((s) => s.date));
  const unlocked = vault.status === 'unlocked';
  const hidden = (v) => (unlocked ? v : '🔒');

  return (
    <OverviewLayout
      category={category}
      summary={[
        { label: 'Mindful minutes this week', value: sum(week, (s) => s.minutes), icon: Wind },
        { label: 'Meditation streak', value: `${mindStreak} days`, icon: Flame },
        { label: 'Journal entries', value: hidden(entries.length), hint: unlocked ? undefined : 'Unlock the journal to see these', icon: unlocked ? Sparkles : Lock },
        { label: 'Journal streak', value: hidden(`${streak(entries.map((e) => e.date))} days`), icon: Flame },
      ]}
      details={{
        '/mind/meditation': [
          { label: 'minutes this week', value: sum(week, (s) => s.minutes) },
          { label: 'sessions', value: sessions.length },
          { label: 'day streak', value: mindStreak },
        ],
        '/mind/journal': [
          { label: 'diary entries', value: hidden(entries.length) },
          { label: 'learnings', value: hidden(learnings.length) },
          { label: 'events', value: hidden(events.length) },
          { label: 'entries this month', value: hidden(entries.filter((e) => e.date.startsWith(month)).length) },
        ],
      }}
    />
  );
}

const OVERVIEWS = {
  planner: PlannerOverview,
  finance: FinanceOverview,
  'self-care': SelfCareOverview,
  career: CareerOverview,
  health: HealthOverview,
  mind: MindOverview,
};

export default function CategoryOverview({ category }) {
  const Overview = OVERVIEWS[category.id];
  return <Overview key={category.id} category={category} />;
}
