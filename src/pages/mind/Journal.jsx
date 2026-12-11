import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format, getDayOfYear, parseISO } from 'date-fns';
import { BookHeart, Flame, Lock, NotebookPen, Pencil, Plus, Search, Smile, Trash2 } from 'lucide-react';
import { Button, Card, EmptyState, Field, IconButton, Modal, Page, PageHeader, Stat, Tabs } from '../../components/ui';
import { AttachmentField, AttachmentGrid, AttachmentStrip } from '../../components/Attachments';
import JournalLock from '../../components/JournalLock';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useForm, useQuickAdd } from '../../lib/hooks';
import { useVault, useVaultCollection } from '../../lib/vault';
import { KEYS } from '../../lib/defaults';
import { streak, todayKey } from '../../lib/utils';
import EventsLog from './EventsLog';
import LearningsLog from './LearningsLog';

const SECTIONS = [
  { value: 'diary', label: 'Diary' },
  { value: 'learnings', label: 'Learnings' },
  { value: 'events', label: 'Important events' },
];

const MOODS = [
  { id: 'radiant', emoji: '🤩', label: 'Radiant' },
  { id: 'happy', emoji: '😊', label: 'Happy' },
  { id: 'calm', emoji: '😌', label: 'Calm' },
  { id: 'meh', emoji: '😐', label: 'Meh' },
  { id: 'low', emoji: '😔', label: 'Low' },
  { id: 'stressed', emoji: '😣', label: 'Stressed' },
];

const PROMPTS = [
  'What made you smile today?',
  'What is one thing you’d like to let go of?',
  'Describe a moment today when you felt proud of yourself.',
  'What does your body need from you right now?',
  'Who are you grateful for this week, and why?',
  'What would make tomorrow wonderful?',
  'Write a kind letter to your younger self.',
  'What boundaries do you want to protect this week?',
  'What are you looking forward to?',
  'What did you learn about yourself recently?',
];

const moodOf = (id) => MOODS.find((m) => m.id === id);

export default function Journal() {
  const vault = useVault();
  const [section, setSection] = useState('diary');
  if (vault.status !== 'unlocked') return <JournalLock vault={vault} />;
  const tabs = (
    <>
      <Tabs id="journal-sections" value={section} onChange={setSection} tabs={SECTIONS} />
      <IconButton icon={Lock} label="Lock journal" onClick={vault.lock} />
    </>
  );
  if (section === 'learnings') return <LearningsLog tabs={tabs} />;
  if (section === 'events') return <EventsLog tabs={tabs} />;
  return <Diary tabs={tabs} />;
}

function Diary({ tabs }) {
  const { items, add, update, remove } = useVaultCollection(KEYS.journal);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [viewingId, setViewingId] = useState(null);
  const viewing = items.find((e) => e.id === viewingId) ?? null;
  useQuickAdd(() => setEditing({}));
  const prompt = PROMPTS[getDayOfYear(new Date()) % PROMPTS.length];

  const sorted = useMemo(
    () =>
      [...items]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .filter((e) => !query || `${e.title} ${e.body} ${(e.gratitude || []).join(' ')}`.toLowerCase().includes(query.toLowerCase())),
    [items, query],
  );

  const monthKey = todayKey().slice(0, 7);
  const monthMoods = items.filter((e) => e.date.startsWith(monthKey) && e.mood);
  const topMood = MOODS.map((m) => ({ ...m, count: monthMoods.filter((e) => e.mood === m.id).length })).sort((a, b) => b.count - a.count)[0];

  return (
    <Page>
      <PageHeader
        eyebrow="Mind"
        title="Journal"
        subtitle="Your diary, a log of things you’ve learned and the events that matter."
        actions={<>{tabs}<Button icon={Plus} onClick={() => setEditing({})}>New entry</Button></>}
      />

      <div className="grid cols-3">
        <Stat label="Entries" value={items.length} icon={NotebookPen} />
        <Stat label="Writing streak" value={`${streak(items.map((e) => e.date))} days`} icon={Flame} />
        <Stat label="Mood this month" value={topMood?.count ? `${topMood.emoji} ${topMood.label}` : '—'} icon={Smile} />
      </div>

      <Card className="soft">
        <div className="row between wrap">
          <div>
            <p className="eyebrow">Today’s prompt</p>
            <p className="prompt-card">{prompt}</p>
          </div>
          <Button variant="soft" icon={BookHeart} onClick={() => setEditing({ title: prompt })}>Write about it</Button>
        </div>
      </Card>

      <div className="row">
        <div className="grow" style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: 13, color: 'var(--muted)' }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search your entries…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {sorted.length ? (
        <motion.div className="grid cols-3" layout>
          <AnimatePresence>
            {sorted.map((e) => (
              <motion.div key={e.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}>
                <motion.div className="card journal-card hover" whileHover={{ y: -3 }} onClick={() => setViewingId(e.id)} role="button" tabIndex={0} onKeyDown={(ev) => ev.key === 'Enter' && setViewingId(e.id)}>
                  <div className="row between">
                    <span className="muted small">{format(parseISO(e.date), 'EEE, d MMM yyyy')}</span>
                    <div className="row" style={{ gap: 4 }}>
                      {e.mood && <span className="mood-emoji" title={moodOf(e.mood)?.label}>{moodOf(e.mood)?.emoji}</span>}
                      <IconButton icon={Trash2} label="Delete entry" className="plain danger" size={15} onClick={(ev) => { ev.stopPropagation(); remove(e.id); }} />
                    </div>
                  </div>
                  <h4 className="display" style={{ fontSize: '1.1rem' }}>{e.title || 'Untitled'}</h4>
                  {e.body && <p className="excerpt">{e.body}</p>}
                  <AttachmentStrip items={e.attachments} />
                  {e.gratitude?.filter(Boolean).length > 0 && (
                    <span className="tag gold" style={{ alignSelf: 'flex-start' }}>🙏 {e.gratitude.filter(Boolean).length} gratitudes</span>
                  )}
                </motion.div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <Card>
          <EmptyState
            icon={NotebookPen}
            title={query ? 'No matching entries' : 'Your journal is waiting'}
            text={query ? 'Try a different word.' : 'Write a few lines. No rules, just you.'}
            action={!query && <Button icon={Plus} onClick={() => setEditing({})}>Write first entry</Button>}
          />
        </Card>
      )}

      <Modal open={!!viewing} onClose={() => setViewingId(null)} title={viewing?.title || 'Diary entry'} width={960}>
        {viewing && (
          <DiaryView
            entry={viewing}
            onEdit={() => { setEditing(viewing); setViewingId(null); }}
            onDelete={() => { remove(viewing.id); setViewingId(null); }}
          />
        )}
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit entry' : 'New entry'} width={640}>
        {editing && (
          <EntryForm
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

/** A saved entry laid out like a page from a diary. */
function DiaryView({ entry: e, onEdit, onDelete }) {
  const mood = moodOf(e.mood);
  const gratitudes = (e.gratitude || []).filter(Boolean);
  const date = parseISO(e.date);
  return (
    <article className="diary">
      <header className="diary-head">
        <div className="diary-date">
          <span className="diary-day">{format(date, 'd')}</span>
          <span>
            <strong>{format(date, 'EEEE')}</strong>
            <small>{format(date, 'MMMM yyyy')}</small>
          </span>
        </div>
        {mood && (
          <span className="diary-mood" title={mood.label}>
            <span aria-hidden="true">{mood.emoji}</span> Feeling {mood.label.toLowerCase()}
          </span>
        )}
      </header>

      <h2 className="diary-title">{e.title || 'Untitled'}</h2>

      <div className="diary-body">
        {e.body ? e.body : <span className="muted">No words this time.</span>}
      </div>

      {gratitudes.length > 0 && (
        <section className="diary-gratitude">
          <h4>🙏 Grateful for</h4>
          <ol>{gratitudes.map((g, i) => <li key={i}>{g}</li>)}</ol>
        </section>
      )}

      <AttachmentGrid items={e.attachments} />

      <footer className="diary-foot">
        <span className="muted small">Written {format(parseISO(e.createdAt), 'd MMM yyyy, h:mm a')}</span>
        <div className="row">
          <Button variant="danger" icon={Trash2} onClick={onDelete}>Delete</Button>
          <Button icon={Pencil} onClick={onEdit}>Edit entry</Button>
        </div>
      </footer>
    </article>
  );
}

function EntryForm({ initial, onSave, onCancel, onDelete }) {
  const { values, bind, set } = useForm({ date: todayKey(), mood: '', title: '', body: '', ...initial, gratitude: initial.gratitude || ['', '', ''] });
  const draft = useAttachmentDraft(initial.attachments);
  const submit = (e) => {
    e.preventDefault();
    onSave({ date: values.date, mood: values.mood, title: values.title.trim(), body: values.body, gratitude: values.gratitude.map((g) => g.trim()), attachments: draft.commit() });
  };
  return (
    <form className="form" onSubmit={submit}>
      <div className="form-row">
        <Field label="Date"><input className="input" type="date" required {...bind('date')} /></Field>
        <Field label="Title"><input className="input" placeholder="Give it a name" {...bind('title')} /></Field>
      </div>
      <Field label="How are you feeling?">
        <div className="mood-picker">
          {MOODS.map((m) => (
            <motion.button type="button" whileTap={{ scale: 0.9 }} key={m.id} className={`mood-btn ${values.mood === m.id ? 'active' : ''}`} onClick={() => set('mood', values.mood === m.id ? '' : m.id)}>
              <span>{m.emoji}</span>
              <span>{m.label}</span>
            </motion.button>
          ))}
        </div>
      </Field>
      <Field label="Dear diary…"><textarea className="input" rows={7} placeholder="Let it flow…" {...bind('body')} /></Field>
      <Field label="Three things I’m grateful for">
        <div className="stack tight">
          {values.gratitude.map((g, i) => (
            <input
              key={i}
              className="input"
              placeholder={`${i + 1}.`}
              value={g}
              onChange={(e) => set('gratitude', values.gratitude.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
        </div>
      </Field>
      <AttachmentField draft={draft} />
      <div className="form-actions">
        {onDelete && <Button variant="danger" icon={Trash2} onClick={onDelete}>Delete</Button>}
        <div className="row"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={draft.busy}>Save entry</Button></div>
      </div>
    </form>
  );
}
