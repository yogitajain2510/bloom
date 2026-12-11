import { useMemo } from 'react';
import { addMonths, format, startOfMonth } from 'date-fns';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Lightbulb, PiggyBank, Receipt, TrendingUp, Wallet } from 'lucide-react';
import { Card, Page, PageHeader, Stat } from '../../components/ui';
import { Donut, LegendList } from '../../components/charts';
import { useCollection, useMoney } from '../../lib/hooks';
import { EXPENSE_CATEGORIES, isSpend, KEYS } from '../../lib/defaults';
import { colorFor, groupBy, sum } from '../../lib/utils';

const compact = (n) => (Math.abs(n) >= 100000 ? `${(n / 100000).toFixed(1)}L` : Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(0)}k` : `${n}`);

export default function Reports() {
  const money = useMoney();
  const { items: expenses } = useCollection(KEYS.expenses);
  const { items: earnings } = useCollection(KEYS.earnings);
  const { items: investments } = useCollection(KEYS.investments);

  const months = useMemo(() => {
    const start = startOfMonth(new Date());
    return Array.from({ length: 6 }, (_, i) => {
      const m = addMonths(start, i - 5);
      const key = format(m, 'yyyy-MM');
      const income = sum(earnings.filter((e) => e.date.startsWith(key)), (e) => e.amount);
      const spent = sum(expenses.filter((e) => e.date.startsWith(key) && isSpend(e)), (e) => e.amount);
      return { key, label: format(m, 'MMM'), income, spent, saved: income - spent };
    });
  }, [expenses, earnings]);

  const current = months.at(-1);
  const previous = months.at(-2);
  const savingsRate = current.income ? Math.round((current.saved / current.income) * 100) : null;
  const totalIncome = sum(months, (m) => m.income);
  const totalSpent = sum(months, (m) => m.spent);
  const portfolio = sum(investments, (i) => i.current);
  const firstKey = months[0].key;

  const topCategories = Object.entries(groupBy(expenses.filter((e) => e.date.slice(0, 7) >= firstKey && isSpend(e)), (e) => e.category))
    .map(([name, list]) => ({ name, value: sum(list, (e) => e.amount), color: colorFor(EXPENSE_CATEGORIES, name) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);

  const insights = [];
  if (previous.spent && current.spent) {
    const diff = Math.round(((current.spent - previous.spent) / previous.spent) * 100);
    insights.push(diff <= 0 ? `You’ve spent ${-diff}% less than last month so far. Well done! 🌷` : `Spending is up ${diff}% compared to last month.`);
  }
  if (savingsRate !== null) {
    insights.push(savingsRate >= 20 ? `You’re saving ${savingsRate}% of your income this month. That’s above the 20% guideline!` : `You’re saving ${savingsRate}% this month. Aim for 20% or more if you can.`);
  }
  if (topCategories[0]) insights.push(`${topCategories[0].name} is your biggest spend over the last 6 months (${money(topCategories[0].value)}).`);
  if (!insights.length) insights.push('Add a few earnings and expenses to unlock personalised insights.');

  return (
    <Page>
      <PageHeader eyebrow="Finance" title="Reports" subtitle="The big picture of your money over the last six months." />

      <div className="grid cols-4 keep-2">
        <Stat label="Savings rate" value={savingsRate === null ? '—' : `${savingsRate}%`} hint={format(new Date(), 'MMMM')} icon={PiggyBank} tone={savingsRate === null ? undefined : savingsRate >= 0 ? 'positive' : 'negative'} />
        <Stat label="6-month income" value={money(totalIncome)} icon={Wallet} />
        <Stat label="6-month spend" value={money(totalSpent)} icon={Receipt} />
        <Stat label="Portfolio value" value={money(portfolio)} icon={TrendingUp} />
      </div>

      <div className="grid cols-2">
        <Card title="Income vs expenses">
          <div className="chart-wrap">
            <ResponsiveContainer>
              <BarChart data={months} barGap={4}>
                <CartesianGrid vertical={false} stroke="rgba(138, 107, 112, 0.25)" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={compact} width={44} />
                <Tooltip cursor={{ fill: 'rgba(162, 91, 104, 0.1)' }} formatter={(v) => money(v)} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                <Bar name="Income" dataKey="income" fill="#D9A68A" radius={[8, 8, 0, 0]} maxBarSize={26} />
                <Bar name="Expenses" dataKey="spent" fill="#A25B68" radius={[8, 8, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Monthly savings">
          <div className="chart-wrap">
            <ResponsiveContainer>
              <AreaChart data={months}>
                <defs>
                  <linearGradient id="savedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4FAE86" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#4FAE86" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(138, 107, 112, 0.25)" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={compact} width={44} />
                <Tooltip formatter={(v) => money(v)} />
                <Area name="Saved" type="monotone" dataKey="saved" stroke="#4FAE86" strokeWidth={2.5} fill="url(#savedFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Top spending categories (6 months)">
          {topCategories.length ? (
            <div className="grid cols-2" style={{ alignItems: 'center' }}>
              <Donut data={topCategories} format={money} height={200} />
              <LegendList data={topCategories.slice(0, 6)} format={money} />
            </div>
          ) : (
            <p className="muted small">No expenses logged yet.</p>
          )}
        </Card>

        <Card title="Insights" className="soft">
          <div className="stack tight">
            {insights.map((t) => (
              <div key={t} className="insight" style={{ background: 'var(--blush-2)' }}>
                <Lightbulb size={18} color="var(--gold)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span className="small">{t}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </Page>
  );
}
