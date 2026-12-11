import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { FileText, FolderOpen, Paperclip, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button, Card, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, Stat, Tabs } from '../../components/ui';
import { AttachmentField, AttachmentGrid } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useCollection, useForm } from '../../lib/hooks';
import { KEYS } from '../../lib/defaults';
import { todayKey } from '../../lib/utils';

const CATEGORIES = ['Bank statements', 'Tax', 'Insurance', 'Invoices & receipts', 'Salary slips', 'Investments', 'Loans', 'ID & legal', 'Other'];

/** A library for finance paperwork: statements, tax papers, insurance, receipts and so on. */
export default function Documents() {
  const { items, add, update, remove } = useCollection(KEYS.financeDocs);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);

  const used = ['All', ...CATEGORIES.filter((c) => items.some((i) => i.category === c))];
  const shown = useMemo(
    () =>
      [...items]
        .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
        .filter((i) => category === 'All' || i.category === category)
        .filter((i) => !query || `${i.title} ${i.notes} ${i.category} ${(i.attachments || []).map((a) => a.name).join(' ')}`.toLowerCase().includes(query.toLowerCase())),
    [items, category, query],
  );
  const fileCount = items.reduce((n, i) => n + (i.attachments?.length || 0), 0);

  return (
    <Page>
      <PageHeader
        eyebrow="Finance"
        title="Documents"
        subtitle="Keep statements, tax papers, insurance policies and receipts safe and easy to find."
        actions={<Button icon={Plus} onClick={() => setEditing({})}>Add document</Button>}
      />

      <div className="grid cols-3">
        <Stat label="Documents saved" value={items.length} icon={FolderOpen} />
        <Stat label="Files stored" value={fileCount} icon={Paperclip} />
        <Stat label="Categories" value={used.length - 1} icon={FileText} />
      </div>

      {used.length > 2 && <Tabs id="doc-categories" value={category} onChange={setCategory} tabs={used} />}

      <div className="row">
        <div className="grow" style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: 13, color: 'var(--muted)' }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search by title, note or file name…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {shown.length ? (
        <div className="grid cols-2">
          <AnimatePresence>
            {shown.map((d) => (
              <motion.div key={d.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} className="card journal-card">
                <div className="row between">
                  <div className="row wrap">
                    <span className="tag">{d.category}</span>
                    <span className="muted small">{format(parseISO(d.date), 'd MMM yyyy')}</span>
                  </div>
                  <div className="row" style={{ gap: 2 }}>
                    <IconButton icon={Pencil} label="Edit" className="plain" onClick={() => setEditing(d)} />
                    <IconButton icon={Trash2} label="Delete" className="plain danger" onClick={() => remove(d.id)} />
                  </div>
                </div>
                <h4 className="display" style={{ fontSize: '1.1rem' }}>{d.title}</h4>
                {d.notes && <p className="excerpt">{d.notes}</p>}
                <AttachmentGrid items={d.attachments} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={FolderOpen}
            title={query || category !== 'All' ? 'No matching documents' : 'No documents yet'}
            text={query || category !== 'All' ? 'Try a different word or category.' : 'Upload a bank statement, tax return, policy or receipt to get started.'}
            action={!query && category === 'All' && <Button icon={Plus} onClick={() => setEditing({})}>Add your first document</Button>}
          />
        </Card>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit document' : 'Add document'} width={560}>
        {editing && (
          <DocumentForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSave={(doc) => {
              if (editing.id) update(editing.id, doc);
              else add(doc);
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </Page>
  );
}

function DocumentForm({ initial, onSave, onCancel }) {
  const { values, bind, set } = useForm({ title: '', category: CATEGORIES[0], date: todayKey(), notes: '', ...initial });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    onSave({ title: values.title.trim(), category: values.category, date: values.date, notes: values.notes.trim(), attachments: draft.commit() });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Title"><input className="input" required autoFocus placeholder="e.g. HDFC statement, Nov 2026" {...bind('title')} /></Field>
      <Field label="Category"><Chips options={CATEGORIES} value={values.category} onChange={(v) => set('category', v)} /></Field>
      <Field label="Date"><input className="input" type="date" required {...bind('date')} /></Field>
      <Field label="Notes"><textarea className="input" rows={3} placeholder="Account number (last 4 digits), policy details, what it’s for…" {...bind('notes')} /></Field>
      <AttachmentField draft={draft} label="Files" />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div></div>
    </form>
  );
}
