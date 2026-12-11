import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { CalendarHeart, CalendarRange, Plus, Search, Star, Trash2 } from 'lucide-react';
import { Button, Card, Chips, EmptyState, Field, IconButton, Modal, Page, PageHeader, Stat } from '../../components/ui';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useForm } from '../../lib/hooks';
import { useVaultCollection } from '../../lib/vault';
import { KEYS } from '../../lib/defaults';
import { groupBy, todayKey } from '../../lib/utils';

const CATEGORIES = ['Milestone', 'Family', 'Career', 'Health', 'Travel', 'Celebration', 'Other'];

/** Important events with a date, a short description and longer details, shown as a timeline. */
export default function EventsLog({ tabs }) {
  const { items, add, update, remove } = useVaultCollection(KEYS.events);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const today = todayKey();

  const shown = useMemo(
    () =>
      [...items]
        .sort((a, b) => b.date.localeCompare(a.date))
        .filter((e) => !query || `${e.title} ${e.summary} ${e.details} ${e.category}`.toLowerCase().includes(query.toLowerCase())),
    [items, query],
  );
  const byYear = Object.entries(groupBy(shown, (e) => e.date.slice(0, 4))).sort(([a], [b]) => b.localeCompare(a));

  return (
    <Page>
      <PageHeader
        eyebrow="Mind"
        title="Important events"
        subtitle="Moments worth remembering: what happened, when, and the details."
        actions={<>{tabs}<Button icon={Plus} onClick={() => setEditing({})}>Add event</Button></>}
      />

      <div className="grid cols-3">
        <Stat label="Events logged" value={items.length} icon={Star} />
        <Stat label="This year" value={items.filter((e) => e.date.startsWith(today.slice(0, 4))).length} icon={CalendarRange} />
        <Stat label="Upcoming" value={items.filter((e) => e.date > today).length} icon={CalendarHeart} />
      </div>

      <div className="row">
        <div className="grow" style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: 13, color: 'var(--muted)' }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search your events…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {byYear.length ? (
        <div className="timeline">
          {byYear.map(([year, list]) => (
            <div key={year} className="stack">
              <h3 className="year-title">{year}</h3>
              <AnimatePresence>
                {list.map((e) => (
                  <motion.div key={e.id} layout className="timeline-item" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}>
                    <motion.div className="card journal-card hover" whileHover={{ y: -2 }} onClick={() => setEditing(e)} role="button" tabIndex={0} onKeyDown={(ev) => ev.key === 'Enter' && setEditing(e)}>
                      <div className="row between wrap">
                        <span className="muted small">{format(parseISO(e.date), 'EEEE, d MMMM yyyy')}</span>
                        <div className="row">
                          {e.date > today && <span className="tag gold">Upcoming</span>}
                          {e.category && <span className="tag">{e.category}</span>}
                          <IconButton icon={Trash2} label="Delete event" className="plain danger" size={15} onClick={(ev) => { ev.stopPropagation(); remove(e.id); }} />
                        </div>
                      </div>
                      <h4 className="display" style={{ fontSize: '1.15rem' }}>{e.title}</h4>
                      {e.summary && <p style={{ fontWeight: 500 }}>{e.summary}</p>}
                      {e.details && <p className="excerpt">{e.details}</p>}
                      <AttachmentStrip items={e.attachments} />
                    </motion.div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Star}
            title={query ? 'No matching events' : 'No events yet'}
            text={query ? 'Try a different word.' : 'Log promotions, trips, health check-ups, anniversaries, anything you want to remember.'}
            action={!query && <Button icon={Plus} onClick={() => setEditing({})}>Add your first event</Button>}
          />
        </Card>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit event' : 'New event'} width={600}>
        {editing && (
          <EventForm
            initial={editing}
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

function EventForm({ initial, onSave, onCancel, onDelete }) {
  const { values, bind, set } = useForm({ date: todayKey(), title: '', category: 'Milestone', summary: '', details: '', ...initial });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    onSave({
      date: values.date,
      title: values.title.trim(),
      category: values.category,
      summary: values.summary.trim(),
      details: values.details,
      attachments: draft.commit(),
    });
  };
  return (
    <form className="form" onSubmit={submit}>
      <div className="form-row">
        <Field label="Event"><input className="input" required autoFocus placeholder="e.g. Got promoted" {...bind('title')} /></Field>
        <Field label="Date"><input className="input" type="date" required {...bind('date')} /></Field>
      </div>
      <Field label="Category"><Chips options={CATEGORIES} value={values.category} onChange={(v) => set('category', v)} /></Field>
      <Field label="Short description"><input className="input" maxLength={140} placeholder="One line to remember it by" {...bind('summary')} /></Field>
      <Field label="Details"><textarea className="input" rows={5} placeholder="Who, where, how it went, what it meant…" {...bind('details')} /></Field>
      <AttachmentField draft={draft} />
      <div className="form-actions">
        {onDelete && <Button variant="danger" icon={Trash2} onClick={onDelete}>Delete</Button>}
        <div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save</Button></div>
      </div>
    </form>
  );
}
