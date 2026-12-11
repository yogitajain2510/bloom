import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { Apple, Coffee, Minus, Plus, Settings2, Soup, Trash2, UtensilsCrossed } from 'lucide-react';
import { Button, Card, Field, IconButton, Modal, Page, PageHeader, ProgressBar, ProgressRing, Stepper } from '../../components/ui';
import { AttachmentField, AttachmentStrip } from '../../components/Attachments';
import { useAttachmentDraft } from '../../lib/useAttachmentDraft';
import { useCollection, useForm, usePersistentState } from '../../lib/hooks';
import { DEFAULT_DIET_GOALS, EMPTY_OBJ, KEYS } from '../../lib/defaults';
import { analyzeCycle, DEFAULT_CYCLE, PHASES } from '../../lib/cycle';
import { relativeDay, shiftKey, sum, todayKey } from '../../lib/utils';

const MEALS = [
  { id: 'breakfast', label: 'Breakfast', icon: Coffee },
  { id: 'lunch', label: 'Lunch', icon: Soup },
  { id: 'snacks', label: 'Snacks', icon: Apple },
  { id: 'dinner', label: 'Dinner', icon: UtensilsCrossed },
];

export default function Diet() {
  const [date, setDate] = useState(todayKey());
  const { items: meals, add, remove } = useCollection(KEYS.meals);
  const [water, setWater] = usePersistentState(KEYS.water, EMPTY_OBJ);
  const [goals, setGoals] = usePersistentState(KEYS.dietGoals, DEFAULT_DIET_GOALS);
  const { items: periods } = useCollection(KEYS.periods);
  const [cycleCfg] = usePersistentState(KEYS.cycleSettings, DEFAULT_CYCLE);
  const cycle = useMemo(() => analyzeCycle(periods, cycleCfg), [periods, cycleCfg]);

  const [mealFor, setMealFor] = useState(null);
  const [goalsOpen, setGoalsOpen] = useState(false);

  const dayMeals = meals.filter((m) => m.date === date);
  const calories = sum(dayMeals, (m) => m.calories);
  const protein = sum(dayMeals, (m) => m.protein);
  const glasses = water[date] || 0;
  const setGlasses = (n) => setWater((w) => ({ ...w, [date]: Math.max(0, n) }));

  return (
    <Page>
      <PageHeader
        eyebrow="Health"
        title="Diet & nutrition"
        subtitle="Nourish, don’t restrict. Log meals and stay hydrated."
        actions={
          <>
            <Stepper
              label={`${relativeDay(date)} · ${format(parseISO(date), 'd MMM')}`}
              onPrev={() => setDate((d) => shiftKey(d, -1))}
              onNext={() => setDate((d) => shiftKey(d, 1))}
              showReset={date !== todayKey()}
              onReset={() => setDate(todayKey())}
            />
            <IconButton icon={Settings2} label="Edit goals" onClick={() => setGoalsOpen(true)} />
          </>
        }
      />

      <div className="grid cols-3">
        <Card title="Calories">
          <div className="row" style={{ gap: 20 }}>
            <ProgressRing value={calories} max={goals.calories} size={120}>
              <span className="ring-value">{calories}</span>
              <span className="ring-label">of {goals.calories} kcal</span>
            </ProgressRing>
            <div className="stack tight grow">
              <span className="muted small">Protein</span>
              <strong>{protein} / {goals.protein} g</strong>
              <ProgressBar value={protein} max={goals.protein} thin />
              <span className="muted small">{Math.max(goals.calories - calories, 0)} kcal left</span>
            </div>
          </div>
        </Card>

        <Card
          title="Water"
          action={
            <div className="row">
              <IconButton icon={Minus} label="Remove a glass" onClick={() => setGlasses(glasses - 1)} />
              <IconButton icon={Plus} label="Add a glass" onClick={() => setGlasses(glasses + 1)} />
            </div>
          }
        >
          <div className="stack">
            <div className="glasses">
              {Array.from({ length: Math.max(goals.water, glasses) }, (_, i) => (
                <motion.button
                  type="button"
                  key={i}
                  className="glass"
                  aria-label={`Set ${i + 1} glasses`}
                  whileTap={{ scale: 0.88 }}
                  onClick={() => setGlasses(glasses === i + 1 ? i : i + 1)}
                >
                  <span className="glass-shape">
                    <motion.span className="glass-fill" initial={false} animate={{ height: i < glasses ? '85%' : '0%' }} transition={{ type: 'spring', stiffness: 160, damping: 18 }} />
                  </span>
                </motion.button>
              ))}
            </div>
            <span className="muted small">{glasses} of {goals.water} glasses {glasses >= goals.water ? '· goal reached 💧' : ''}</span>
          </div>
        </Card>

        <Card title="Eat for your phase" className="soft">
          {cycle.hasData ? (
            <div className="stack tight">
              <span className="tag" style={{ alignSelf: 'flex-start' }}>{PHASES[cycle.phase].label} phase</span>
              <p className="small">{PHASES[cycle.phase].eat}</p>
            </div>
          ) : (
            <p className="muted small">Track your cycle to get food suggestions tuned to your hormones.</p>
          )}
        </Card>
      </div>

      <div className="grid cols-2">
        {MEALS.map((meal) => {
          const items = dayMeals.filter((m) => m.meal === meal.id);
          return (
            <Card
              key={meal.id}
              title={
                <span className="row">
                  <meal.icon size={18} color="var(--rose)" /> {meal.label}
                  <span className="muted small">{sum(items, (m) => m.calories)} kcal</span>
                </span>
              }
              action={<Button variant="soft" size="sm" icon={Plus} onClick={() => setMealFor(meal.id)}>Add</Button>}
            >
              <ul className="list">
                <AnimatePresence initial={false}>
                  {items.map((m) => (
                    <motion.li key={m.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="list-item">
                      <div className="grow">
                        <div className="item-title">{m.name}</div>
                        <div className="item-meta">
                          <span>{m.calories || 0} kcal</span>
                          {m.protein ? <span>• {m.protein} g protein</span> : null}
                        </div>
                        <AttachmentStrip items={m.attachments} />
                      </div>
                      <IconButton icon={Trash2} label="Remove" className="plain danger reveal" onClick={() => remove(m.id)} />
                    </motion.li>
                  ))}
                </AnimatePresence>
                {!items.length && <li className="muted small">Nothing logged yet.</li>}
              </ul>
            </Card>
          );
        })}
      </div>

      <MealModal
        meal={mealFor}
        onClose={() => setMealFor(null)}
        onSave={(m) => {
          add({ ...m, meal: mealFor, date });
          setMealFor(null);
        }}
      />
      <GoalsModal open={goalsOpen} goals={goals} onClose={() => setGoalsOpen(false)} onSave={(g) => { setGoals(g); setGoalsOpen(false); }} />
    </Page>
  );
}

function MealModal({ meal, onClose, onSave }) {
  const label = MEALS.find((m) => m.id === meal)?.label;
  return (
    <Modal open={!!meal} onClose={onClose} title={`Add to ${label ?? ''}`}>
      {meal && <MealForm onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}

function MealForm({ onClose, onSave }) {
  const { values, bind } = useForm({ name: '', calories: '', protein: '' });
  const draft = useAttachmentDraft();
  const submit = (e) => {
    e.preventDefault();
    if (!values.name.trim()) return;
    onSave({ name: values.name.trim(), calories: Number(values.calories) || 0, protein: Number(values.protein) || 0, attachments: draft.commit() });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="What did you eat?">
        <input className="input" autoFocus required placeholder="e.g. Oats with berries" {...bind('name')} />
      </Field>
      <div className="form-row">
        <Field label="Calories (kcal)"><input className="input" type="number" min="0" {...bind('calories')} /></Field>
        <Field label="Protein (g)"><input className="input" type="number" min="0" {...bind('protein')} /></Field>
      </div>
      <AttachmentField draft={draft} label="Photos (meal, nutrition label, diet plan)" />
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={draft.busy}>Add</Button></div></div>
    </form>
  );
}

function GoalsModal({ open, goals, onClose, onSave }) {
  return (
    <Modal open={open} onClose={onClose} title="Daily goals">
      {open && <GoalsForm goals={goals} onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}

function GoalsForm({ goals, onClose, onSave }) {
  const { values, bind } = useForm(goals);
  const submit = (e) => {
    e.preventDefault();
    onSave({ calories: Number(values.calories) || 0, protein: Number(values.protein) || 0, water: Number(values.water) || 1 });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Calories (kcal)"><input className="input" type="number" min="0" {...bind('calories')} /></Field>
      <Field label="Protein (g)"><input className="input" type="number" min="0" {...bind('protein')} /></Field>
      <Field label="Water (glasses)"><input className="input" type="number" min="1" max="20" {...bind('water')} /></Field>
      <div className="form-actions"><div className="row"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit">Save</Button></div></div>
    </form>
  );
}
