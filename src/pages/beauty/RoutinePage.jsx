import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { Check, Lightbulb, Package, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  Button, Card, Checkbox, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, ProgressRing, Tabs,
} from '../../components/ui';
import { useCollection, useForm, usePersistentState } from '../../lib/hooks';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { EMPTY_OBJ } from '../../lib/defaults';
import { relativeDay, toKey, todayKey, uid } from '../../lib/utils';

export default function RoutinePage({ config }) {
  const [steps, setSteps] = usePersistentState(config.stepsKey, config.defaultSteps);
  const [checks, setChecks] = usePersistentState(config.checksKey, EMPTY_OBJ);
  const products = useCollection(config.productsKey);
  const [tab, setTab] = useState('routine');
  const [editingProduct, setEditingProduct] = useState(null);
  const today = todayKey();

  const toggle = (stepId) =>
    setChecks((c) => ({ ...c, [today]: { ...(c[today] || {}), [stepId]: !c[today]?.[stepId] } }));

  return (
    <Page>
      <PageHeader
        eyebrow="Self-care"
        title={config.title}
        subtitle={config.subtitle}
        actions={
          <>
            <Tabs id={config.id} value={tab} onChange={setTab} tabs={[{ value: 'routine', label: 'Routine' }, { value: 'products', label: 'Product shelf' }]} />
            {tab === 'products' && <Button icon={Plus} onClick={() => setEditingProduct({})}>Add product</Button>}
          </>
        }
      />

      <AnimatePresence mode="wait">
        {tab === 'routine' ? (
          <motion.div key="routine" className="stack" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <div className="grid cols-2">
              {config.routines.map((r) => (
                <RoutineCard
                  key={r.id}
                  routine={r}
                  steps={steps[r.id] || []}
                  checks={checks}
                  onToggle={toggle}
                  onChangeSteps={(list) => setSteps((s) => ({ ...s, [r.id]: list }))}
                />
              ))}
            </div>
            <Card title={<span className="row"><Lightbulb size={18} color="var(--gold)" /> Good to know</span>} className="soft">
              <ul className="list">
                {config.tips.map((t) => (
                  <li key={t} className="row small"><Check size={14} color="var(--rose)" /> {t}</li>
                ))}
              </ul>
            </Card>
          </motion.div>
        ) : (
          <motion.div key="products" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            {products.items.length ? (
              <div className="grid cols-3">
                <AnimatePresence>
                  {products.items.map((p) => <ProductCard key={p.id} product={p} onEdit={() => setEditingProduct(p)} onDelete={() => products.remove(p.id)} />)}
                </AnimatePresence>
              </div>
            ) : (
              <Card>
                <EmptyState icon={Package} title="Your shelf is empty" text="Add the products you use to track when you opened them and when they expire." action={<Button icon={Plus} onClick={() => setEditingProduct({})}>Add product</Button>} />
              </Card>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Modal open={!!editingProduct} onClose={() => setEditingProduct(null)} title={editingProduct?.id ? 'Edit product' : 'Add product'}>
        {editingProduct && (
          <ProductForm
            types={config.productTypes}
            initial={editingProduct}
            onCancel={() => setEditingProduct(null)}
            onSave={(p) => {
              if (editingProduct.id) products.update(editingProduct.id, p);
              else products.add(p);
              setEditingProduct(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function RoutineCard({ routine, steps, checks, onToggle, onChangeSteps }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const today = todayKey();
  const done = steps.filter((s) => checks[today]?.[s.id]).length;
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6));
  const lastDone = Object.keys(checks)
    .filter((k) => steps.some((s) => checks[k]?.[s.id]))
    .sort()
    .at(-1);

  const addStep = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onChangeSteps([...steps, { id: uid(), name: draft.trim() }]);
    setDraft('');
  };

  return (
    <Card
      title={<span className="row"><routine.icon size={18} color="var(--rose)" /> {routine.label}</span>}
      action={<IconButton icon={editing ? X : Pencil} label={editing ? 'Done editing' : 'Edit steps'} className="plain" onClick={() => setEditing((v) => !v)} />}
    >
      <div className="row between" style={{ marginBottom: 16 }}>
        <div className="mini-days">
          {last7.map((d) => {
            const k = toKey(d);
            const n = steps.filter((s) => checks[k]?.[s.id]).length;
            return (
              <div key={k} className="mini-day" title={format(d, 'EEE d MMM')}>
                <i className={n && n === steps.length ? 'full' : n ? 'part' : ''} />
                {format(d, 'EEEEE')}
              </div>
            );
          })}
        </div>
        <ProgressRing value={done} max={steps.length || 1} size={64} stroke={7}>
          <span className="small" style={{ fontWeight: 700 }}>{done}/{steps.length}</span>
        </ProgressRing>
      </div>
      <ul className="list">
        <AnimatePresence initial={false}>
          {steps.map((s, i) => {
            const checked = !!checks[today]?.[s.id];
            return (
              <motion.li key={s.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={`routine-step ${checked ? 'done' : ''}`}>
                {editing ? <span className="step-num">{i + 1}</span> : <Checkbox checked={checked} onChange={() => onToggle(s.id)} label={s.name} />}
                <span className="grow step-name">{s.name}</span>
                <IconButton icon={Trash2} label="Remove step" className="plain danger" size={14} onClick={() => onChangeSteps(steps.filter((x) => x.id !== s.id))} />
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {editing && (
        <form className="inline-add mt" onSubmit={addStep}>
          <input className="input" placeholder="Add a step…" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          <Button type="submit" variant="soft" icon={Plus}>Add</Button>
        </form>
      )}
      <p className="muted small mt">
        {done === steps.length && steps.length ? 'Routine complete. You’re glowing ✨' : lastDone ? `Last done: ${relativeDay(lastDone).toLowerCase()}` : 'Not started yet'}
      </p>
    </Card>
  );
}

function ProductCard({ product: p, onEdit, onDelete }) {
  const daysLeft = p.expiry ? differenceInCalendarDays(parseISO(p.expiry), new Date()) : null;
  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="card product-card hover">
      <div className="row between">
        <span className="tag">{p.type}</span>
        <div className="row" style={{ gap: 2 }}>
          <IconButton icon={Pencil} label="Edit" className="plain" onClick={onEdit} />
          <IconButton icon={Trash2} label="Delete" className="plain danger" onClick={onDelete} />
        </div>
      </div>
      <h4 className="display" style={{ fontSize: '1.1rem' }}>{p.name}</h4>
      {p.brand && <span className="muted small">{p.brand}</span>}
      <div className="item-meta">
        {p.opened && <span>Opened {format(parseISO(p.opened), 'd MMM yyyy')}</span>}
        {daysLeft !== null && (
          <span className={`tag ${daysLeft < 0 ? 'red' : daysLeft < 30 ? 'gold' : 'sage'}`}>
            {daysLeft < 0 ? 'Expired' : `Expires in ${daysLeft} days`}
          </span>
        )}
      </div>
      {p.notes && <p className="muted small">{p.notes}</p>}
      <AttachmentStrip items={p.attachments} max={5} />
    </motion.div>
  );
}

function ProductForm({ types, initial, onSave, onCancel }) {
  const { values, bind, set } = useForm({ name: '', brand: '', type: types[0], opened: '', expiry: '', notes: '', ...initial });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    onSave({ name: values.name.trim(), brand: values.brand.trim(), type: values.type, opened: values.opened, expiry: values.expiry, notes: values.notes.trim(), attachments: draft.commit() });
  };
  return (
    <form className="form" onSubmit={submit}>
      <div className="form-row">
        <Field label="Product name"><input className="input" required autoFocus {...bind('name')} /></Field>
        <Field label="Brand"><input className="input" {...bind('brand')} /></Field>
      </div>
      <Field label="Type"><Chips options={types} value={values.type} onChange={(v) => set('type', v)} /></Field>
      <div className="form-row">
        <Field label="Opened on"><input className="input" type="date" {...bind('opened')} /></Field>
        <Field label="Expires on" hint="Check the jar symbol (e.g. 12M)"><input className="input" type="date" {...bind('expiry')} /></Field>
      </div>
      <Field label="Notes"><textarea className="input" rows={2} placeholder="How does it work for you?" {...bind('notes')} /></Field>
      <AttachmentField draft={draft} label="Photos (product, before/after, receipt)" />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div></div>
    </form>
  );
}
