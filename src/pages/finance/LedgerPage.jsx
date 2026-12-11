import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { addMonths, format, getDaysInMonth, isSameMonth, parseISO, startOfMonth } from 'date-fns';
import { CalendarDays, CreditCard, Hash, Pencil, Plus, Receipt, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { Button, Card, EmptyState, Field, IconButton, Modal, Page, PageHeader, Stat, Stepper } from '../../components/ui';
import { Donut, LegendList } from '../../components/charts';
import { SheetsBadge } from '../../components/SheetsPanel';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useCollection, useForm, useMoney, usePaymentModes, useQuickAdd } from '../../lib/hooks';
import { isSpend } from '../../lib/defaults';
import { colorFor, groupBy, relativeDay, sum, todayKey } from '../../lib/utils';

/**
 * Shared month-by-month ledger used by Expenses and Earnings.
 * config: { storageKey, kind: 'expense' | 'income', title, subtitle, categories, addLabel }
 */
export default function LedgerPage({ config }) {
  const { items, add, update, remove } = useCollection(config.storageKey);
  const money = useMoney();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [editing, setEditing] = useState(null);
  useQuickAdd(() => setEditing({}));
  const [modes] = usePaymentModes();
  const isExpense = config.kind === 'expense';
  const isCard = (method) => modes.some((m) => m.card && m.name === method);

  const monthKey = format(month, 'yyyy-MM');
  const prevKey = format(addMonths(month, -1), 'yyyy-MM');
  const monthItems = useMemo(
    () => items.filter((i) => i.date.startsWith(monthKey)).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    [items, monthKey],
  );
  // Card bills, investments and transfers are listed but don't count as spending
  const counts = (i) => !isExpense || isSpend(i);
  const total = sum(monthItems.filter(counts), (i) => i.amount);
  const prevTotal = sum(items.filter((i) => i.date.startsWith(prevKey) && counts(i)), (i) => i.amount);
  const change = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;
  const daysElapsed = isSameMonth(month, new Date()) ? new Date().getDate() : getDaysInMonth(month);

  const byCategory = Object.entries(groupBy(monthItems.filter(counts), (i) => i.category))
    .map(([name, list]) => ({ name, value: sum(list, (i) => i.amount), color: colorFor(config.categories, name) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const grouped = Object.entries(groupBy(monthItems, (i) => i.date));

  const changeGood = change !== null && (isExpense ? change <= 0 : change >= 0);

  return (
    <Page>
      <PageHeader
        eyebrow="Finance"
        title={config.title}
        subtitle={config.subtitle}
        actions={
          <>
            <SheetsBadge />
            <Stepper
              label={format(month, 'MMMM yyyy')}
              onPrev={() => setMonth((m) => addMonths(m, -1))}
              onNext={() => setMonth((m) => addMonths(m, 1))}
              showReset={!isSameMonth(month, new Date())}
              onReset={() => setMonth(startOfMonth(new Date()))}
              resetLabel="This month"
            />
            <Button icon={Plus} onClick={() => setEditing({})}>{config.addLabel}</Button>
          </>
        }
      />

      <div className="grid cols-4 keep-2">
        <Stat label={`Total ${isExpense ? 'spent' : 'earned'}`} value={money(total)} icon={Receipt} />
        <Stat
          label="vs last month"
          value={change === null ? '—' : `${change > 0 ? '+' : ''}${change}%`}
          hint={`${money(prevTotal)} in ${format(addMonths(month, -1), 'MMM')}`}
          icon={change !== null && change > 0 ? TrendingUp : TrendingDown}
          tone={change === null ? undefined : changeGood ? 'positive' : 'negative'}
        />
        {isExpense ? (
          <Stat label="Daily average" value={money(total / daysElapsed)} icon={CalendarDays} />
        ) : (
          <Stat label="Top source" value={byCategory[0]?.name || '—'} icon={TrendingUp} />
        )}
        <Stat label="Transactions" value={monthItems.length} icon={Hash} />
      </div>

      <div className="side-layout">
        <Card title="Transactions">
          {grouped.length ? (
            grouped.map(([date, list]) => (
              <div key={date} className="date-group">
                <div className="row between section-title">
                  <span>{relativeDay(date) === 'Today' || relativeDay(date) === 'Yesterday' ? relativeDay(date) : format(parseISO(date), 'EEE, d MMM')}</span>
                  <span>{money(sum(list.filter(counts), (i) => i.amount))}</span>
                </div>
                <ul className="list">
                  <AnimatePresence initial={false}>
                    {list.map((i) => (
                      <motion.li key={i.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="list-item">
                        <span className="icon-badge" style={{ background: `${colorFor(config.categories, i.category)}22`, color: colorFor(config.categories, i.category) }}>
                          <Receipt size={18} />
                        </span>
                        <div className="grow">
                          <div className="item-title">{i.note || i.category}</div>
                          <div className="item-meta">
                            <span>{i.category}</span>
                            {i.method && <span>• {i.method}</span>}
                            {isExpense && isCard(i.method) && <span className="tag lav"><CreditCard size={11} /> Credit card</span>}
                            {!counts(i) && <span className="tag" title="Kept for your records; not counted as spending">Not spending</span>}
                          </div>
                          <AttachmentStrip items={i.attachments} />
                        </div>
                        <span className={`money ${!counts(i) ? 'muted' : (isExpense ? i.amount < 0 : i.amount > 0) ? 'positive' : ''}`}>
                          {(isExpense ? i.amount > 0 : i.amount < 0) ? '−' : '+'}{money(Math.abs(i.amount))}
                        </span>
                        <IconButton icon={Pencil} label="Edit" className="plain reveal" onClick={() => setEditing(i)} />
                        <IconButton icon={Trash2} label="Delete" className="plain danger reveal" onClick={() => remove(i.id)} />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            ))
          ) : (
            <EmptyState icon={Receipt} title={`No ${isExpense ? 'expenses' : 'earnings'} this month`} text="Add one to start seeing your patterns." action={<Button icon={Plus} onClick={() => setEditing({})}>{config.addLabel}</Button>} />
          )}
        </Card>

        <Card title={isExpense ? 'Where it went' : 'Where it came from'}>
          {byCategory.length ? (
            <div className="stack">
              <Donut
                data={byCategory}
                format={money}
                center={<><span className="ring-label">Total</span><strong className="display" style={{ fontSize: '1.2rem' }}>{money(total)}</strong></>}
              />
              <LegendList data={byCategory} format={money} />
            </div>
          ) : (
            <p className="muted small">Your category breakdown will appear here.</p>
          )}
        </Card>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit entry' : config.addLabel}>
        {editing && (
          <EntryForm
            config={config}
            initial={editing}
            onCancel={() => setEditing(null)}
            onSave={(entry) => {
              if (editing.id) update(editing.id, entry);
              else add(entry);
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function EntryForm({ config, initial, onSave, onCancel }) {
  const isExpense = config.kind === 'expense';
  const [modes] = usePaymentModes();
  const { values, bind } = useForm({
    amount: '',
    category: config.categories[0].value,
    date: todayKey(),
    note: '',
    method: isExpense ? (modes[0]?.name ?? '') : '',
    ...initial,
  });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    const amount = Number(values.amount);
    if (!Number.isFinite(amount) || amount === 0) return;
    onSave({ amount, category: values.category, date: values.date, note: values.note.trim(), attachments: draft.commit(), ...(isExpense ? { method: values.method } : {}) });
  };
  return (
    <form className="form" onSubmit={submit}>
      <div className="form-row">
        <Field label="Amount" hint={isExpense ? 'Use a minus sign for refunds and paybacks' : undefined}>
          <input className="input" type="number" step="0.01" required autoFocus placeholder="0" {...bind('amount')} />
        </Field>
        <Field label="Date"><input className="input" type="date" required {...bind('date')} /></Field>
      </div>
      <Field label={isExpense ? 'Category' : 'Source'}>
        <select className="input" {...bind('category')}>
          {config.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </Field>
      <Field label="Note"><input className="input" placeholder={isExpense ? 'e.g. Coffee with Priya' : 'e.g. December salary'} {...bind('note')} /></Field>
      {isExpense && (
        <Field label="Payment mode" hint="Manage payment modes in your Profile">
          <select className="input" {...bind('method')}>
            {[...new Set([...modes.map((m) => m.name), values.method].filter(Boolean))].map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </Field>
      )}
      <AttachmentField draft={draft} label="Receipts, bills & documents" />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div></div>
    </form>
  );
}
