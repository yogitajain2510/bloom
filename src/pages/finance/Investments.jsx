import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { Coins, PiggyBank, Pencil, Plus, Repeat, Trash2, TrendingUp } from 'lucide-react';
import { Button, Card, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, Stat } from '../../components/ui';
import { Donut, LegendList } from '../../components/charts';
import { SheetsBadge } from '../../components/SheetsPanel';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useCollection, useForm, useMoney } from '../../lib/hooks';
import { INVESTMENT_TYPES, KEYS } from '../../lib/defaults';
import { colorFor, groupBy, sum } from '../../lib/utils';

export default function Investments() {
  const { items, add, update, remove } = useCollection(KEYS.investments);
  const money = useMoney();
  const [editing, setEditing] = useState(null);

  const invested = sum(items, (i) => i.invested);
  const current = sum(items, (i) => i.current);
  const gain = current - invested;
  const gainPct = invested ? (gain / invested) * 100 : 0;
  const monthlySip = sum(items, (i) => i.sip);

  const allocation = Object.entries(groupBy(items, (i) => i.type))
    .map(([name, list]) => ({ name, value: sum(list, (i) => i.current), color: colorFor(INVESTMENT_TYPES, name) }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  return (
    <Page>
      <PageHeader
        eyebrow="Finance"
        title="Investments"
        subtitle="Watch your money grow. Update current values whenever you check your portfolio."
        actions={<><SheetsBadge /><Button icon={Plus} onClick={() => setEditing({})}>Add investment</Button></>}
      />

      <div className="grid cols-4 keep-2">
        <Stat label="Invested" value={money(invested)} icon={PiggyBank} />
        <Stat label="Current value" value={money(current)} icon={Coins} />
        <Stat label="Returns" value={`${gain >= 0 ? '+' : ''}${money(gain)}`} hint={`${gainPct >= 0 ? '+' : ''}${gainPct.toFixed(1)}%`} icon={TrendingUp} tone={gain >= 0 ? 'positive' : 'negative'} />
        <Stat label="Monthly SIPs" value={money(monthlySip)} icon={Repeat} />
      </div>

      <div className="side-layout">
        <Card title="Holdings">
          {items.length ? (
            <ul className="list">
              <AnimatePresence initial={false}>
                {items.map((i) => {
                  const g = (i.current || 0) - (i.invested || 0);
                  const pct = i.invested ? (g / i.invested) * 100 : 0;
                  return (
                    <motion.li key={i.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="list-item">
                      <span className="icon-badge" style={{ background: `${colorFor(INVESTMENT_TYPES, i.type)}22`, color: colorFor(INVESTMENT_TYPES, i.type) }}>
                        <TrendingUp size={18} />
                      </span>
                      <div className="grow">
                        <div className="item-title">{i.name}</div>
                        <div className="item-meta">
                          <span>{i.type}</span>
                          <span>• Invested {money(i.invested)}</span>
                          {i.sip ? <span>• SIP {money(i.sip)}/mo</span> : null}
                          {i.startDate && <span>• Since {format(parseISO(i.startDate), 'MMM yyyy')}</span>}
                        </div>
                        <AttachmentStrip items={i.attachments} />
                      </div>
                      <div className="right">
                        <div className="money">{money(i.current)}</div>
                        <div className={`small ${g >= 0 ? 'positive' : 'negative'}`}>{g >= 0 ? '+' : ''}{pct.toFixed(1)}%</div>
                      </div>
                      <IconButton icon={Pencil} label="Edit" className="plain reveal" onClick={() => setEditing(i)} />
                      <IconButton icon={Trash2} label="Delete" className="plain danger reveal" onClick={() => remove(i.id)} />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          ) : (
            <EmptyState icon={TrendingUp} title="Start your portfolio" text="Add mutual funds, stocks, FDs, gold and more to see your allocation." action={<Button icon={Plus} onClick={() => setEditing({})}>Add investment</Button>} />
          )}
        </Card>

        <Card title="Allocation">
          {allocation.length ? (
            <div className="stack">
              <Donut data={allocation} format={money} center={<><span className="ring-label">Portfolio</span><strong className="display" style={{ fontSize: '1.2rem' }}>{money(current)}</strong></>} />
              <LegendList data={allocation} format={money} />
            </div>
          ) : (
            <p className="muted small">A healthy mix helps balance risk. Your allocation will show here.</p>
          )}
        </Card>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Update investment' : 'Add investment'}>
        {editing && (
          <InvestmentForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSave={(inv) => {
              if (editing.id) update(editing.id, inv);
              else add(inv);
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function InvestmentForm({ initial, onSave, onCancel }) {
  const { values, bind, set } = useForm({ name: '', type: INVESTMENT_TYPES[0].value, invested: '', current: '', sip: '', startDate: '', ...initial });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    const invested = Number(values.invested) || 0;
    onSave({
      name: values.name.trim(),
      type: values.type,
      invested,
      current: values.current === '' ? invested : Number(values.current) || 0,
      sip: Number(values.sip) || 0,
      startDate: values.startDate,
      attachments: draft.commit(),
    });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Name"><input className="input" required autoFocus placeholder="e.g. Nifty 50 index fund" {...bind('name')} /></Field>
      <Field label="Type"><Chips options={INVESTMENT_TYPES} value={values.type} onChange={(v) => set('type', v)} /></Field>
      <div className="form-row">
        <Field label="Amount invested"><input className="input" type="number" min="0" required {...bind('invested')} /></Field>
        <Field label="Current value" hint="Leave blank to use invested amount"><input className="input" type="number" min="0" {...bind('current')} /></Field>
      </div>
      <div className="form-row">
        <Field label="Monthly SIP" hint="Optional"><input className="input" type="number" min="0" {...bind('sip')} /></Field>
        <Field label="Started on"><input className="input" type="date" {...bind('startDate')} /></Field>
      </div>
      <AttachmentField draft={draft} label="Statements & documents" />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div></div>
    </form>
  );
}
