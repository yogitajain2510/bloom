import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { ExternalLink, Lightbulb, Plus, Search, Tag, Trash2 } from 'lucide-react';
import { Button, Card, EmptyState, Field, IconButton, Modal, Page, PageHeader, Stat, Tabs } from '../../components/ui';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useForm } from '../../lib/hooks';
import { useVaultCollection } from '../../lib/vault';
import { KEYS } from '../../lib/defaults';
import { todayKey } from '../../lib/utils';

const TOPICS = ['Work', 'Tech', 'Health', 'Money', 'Relationships', 'Life', 'Other'];

const asUrl = (s) => (/^https?:\/\//i.test(s) ? s : null);

/** A running log of things you've learned: what, when, where it came from. */
export default function LearningsLog({ tabs }) {
  const { items, add, update, remove } = useVaultCollection(KEYS.learnings);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('All');
  const [editing, setEditing] = useState(null);

  const topics = useMemo(() => ['All', ...new Set(items.map((i) => i.topic).filter(Boolean))], [items]);
  const shown = useMemo(
    () =>
      [...items]
        .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
        .filter((i) => topic === 'All' || i.topic === topic)
        .filter((i) => !query || `${i.title} ${i.details} ${i.topic} ${i.source}`.toLowerCase().includes(query.toLowerCase())),
    [items, topic, query],
  );
  const month = todayKey().slice(0, 7);

  return (
    <Page>
      <PageHeader
        eyebrow="Mind"
        title="Learnings log"
        subtitle="Capture what you learn, big or small, so it sticks and you can find it later."
        actions={<>{tabs}<Button icon={Plus} onClick={() => setEditing({})}>Add learning</Button></>}
      />

      <div className="grid cols-3">
        <Stat label="Learnings logged" value={items.length} icon={Lightbulb} />
        <Stat label="This month" value={items.filter((i) => i.date.startsWith(month)).length} icon={Plus} />
        <Stat label="Topics" value={topics.length - 1} icon={Tag} />
      </div>

      {topics.length > 2 && <Tabs id="learning-topics" value={topic} onChange={setTopic} tabs={topics} />}

      <div className="row">
        <div className="grow" style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: 13, color: 'var(--muted)' }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search your learnings…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {shown.length ? (
        <div className="grid cols-2">
          <AnimatePresence>
            {shown.map((i) => (
              <motion.div key={i.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}>
                <motion.div className="card journal-card hover" whileHover={{ y: -3 }} onClick={() => setEditing(i)} role="button" tabIndex={0} onKeyDown={(ev) => ev.key === 'Enter' && setEditing(i)}>
                  <div className="row between">
                    <span className="muted small">{format(parseISO(i.date), 'EEE, d MMM yyyy')}</span>
                    <div className="row" style={{ gap: 4 }}>
                      {i.topic && <span className="tag">{i.topic}</span>}
                      <IconButton icon={Trash2} label="Delete learning" className="plain danger" size={15} onClick={(ev) => { ev.stopPropagation(); remove(i.id); }} />
                    </div>
                  </div>
                  <h4 className="display" style={{ fontSize: '1.1rem' }}>{i.title}</h4>
                  {i.details && <p className="excerpt">{i.details}</p>}
                  {i.source && (
                    asUrl(i.source) ? (
                      <a className="tag lav" style={{ alignSelf: 'flex-start' }} href={i.source} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                        <ExternalLink size={11} /> Source
                      </a>
                    ) : (
                      <span className="muted small">Source: {i.source}</span>
                    )
                  )}
                  <AttachmentStrip items={i.attachments} />
                </motion.div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Lightbulb}
            title={query || topic !== 'All' ? 'No matching learnings' : 'Nothing logged yet'}
            text={query || topic !== 'All' ? 'Try a different word or topic.' : 'Learned something new today? Write it down.'}
            action={!query && topic === 'All' && <Button icon={Plus} onClick={() => setEditing({})}>Add your first learning</Button>}
          />
        </Card>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit learning' : 'New learning'} width={600}>
        {editing && (
          <LearningForm
            initial={editing}
            topics={[...new Set([...TOPICS, ...items.map((i) => i.topic).filter(Boolean)])]}
            onCancel={() => setEditing(null)}
            onDelete={editing.id ? () => { remove(editing.id); setEditing(null); } : null}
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

function LearningForm({ initial, topics, onSave, onCancel, onDelete }) {
  const { values, bind } = useForm({ date: todayKey(), title: '', topic: '', details: '', source: '', ...initial });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    onSave({
      date: values.date,
      title: values.title.trim(),
      topic: values.topic.trim(),
      details: values.details,
      source: values.source.trim(),
      attachments: draft.commit(),
    });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="What did you learn?"><input className="input" required autoFocus placeholder="e.g. How compound interest really works" {...bind('title')} /></Field>
      <div className="form-row">
        <Field label="Date"><input className="input" type="date" required {...bind('date')} /></Field>
        <Field label="Topic">
          <input className="input" list="learning-topic-options" placeholder="Pick or type your own" {...bind('topic')} />
          <datalist id="learning-topic-options">{topics.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
      </div>
      <Field label="Details & key takeaways"><textarea className="input" rows={5} placeholder="In your own words…" {...bind('details')} /></Field>
      <Field label="Source" hint="A link, book, course or person"><input className="input" placeholder="https://… or ‘Atomic Habits, ch. 3’" {...bind('source')} /></Field>
      <AttachmentField draft={draft} />
      <div className="form-actions">
        {onDelete && <Button variant="danger" icon={Trash2} onClick={onDelete}>Delete</Button>}
        <div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div>
      </div>
    </form>
  );
}
