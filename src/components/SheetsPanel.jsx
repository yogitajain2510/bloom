import { useState } from 'react';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { CreditCard, ExternalLink, FileSpreadsheet, Link2Off, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useSheets } from '../lib/sheetsContext';
import { usePaymentModes } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { ALL_TABS } from '../lib/sheets';
import { Button, Card, IconButton } from './ui';

const ago = (iso) => (iso ? `${formatDistanceToNow(new Date(iso))} ago` : 'not yet');

/** Small status chip for finance page headers */
export function SheetsBadge() {
  const { available, connected, phase, state, syncNow, reconnect } = useSheets();
  if (!available || !connected) return null;

  const label = {
    syncing: 'Syncing with Sheets…',
    reconnect: 'Reconnect Sheets',
    error: 'Sheets sync issue',
  }[phase] ?? `Sheets synced ${ago(state.lastSync)}`;

  return (
    <motion.button
      type="button"
      className={`sheets-badge ${phase}`}
      whileTap={{ scale: 0.95 }}
      onClick={phase === 'reconnect' ? reconnect : syncNow}
      title={phase === 'reconnect' ? 'Give Bloom access to your sheet again' : 'Sync now'}
    >
      {phase === 'syncing' ? (
        <motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} style={{ display: 'inline-flex' }}>
          <RefreshCw size={13} />
        </motion.span>
      ) : (
        <FileSpreadsheet size={13} />
      )}
      {label}
    </motion.button>
  );
}

export function SheetsSettingsCard() {
  const { enabled, user } = useAuth();
  const { connected, phase, error, state, connect, reconnect, syncNow, disconnect } = useSheets();
  if (!enabled) return null;

  return (
    <Card title={<span className="row"><FileSpreadsheet size={18} color="#1E8E3E" /> Google Sheets</span>} className="span-all">
      {!user ? (
        <p className="muted">Sign in with Google to sync your expenses, earnings and investments with a Google Sheet.</p>
      ) : !connected ? (
        <div className="row wrap between">
          <div className="grow" style={{ minWidth: 260 }}>
            <strong>Sync your finances with a Google Sheet</strong>
            <p className="muted small">
              Bloom will create a <b>Bloom Finance</b> sheet in your Drive with tabs for {ALL_TABS.join(', ')}. Changes made in the app or the sheet sync both ways.
              Bloom can only access sheets it creates.
            </p>
          </div>
          <Button icon={FileSpreadsheet} onClick={connect} disabled={phase === 'syncing'}>
            {phase === 'syncing' ? 'Creating sheet…' : 'Create & connect sheet'}
          </Button>
        </div>
      ) : (
        <div className="stack">
          <div className="row wrap between">
            <div>
              <a href={state.url} target="_blank" rel="noreferrer" className="row" style={{ color: 'var(--rose-deep)', fontWeight: 600 }}>
                Bloom Finance <ExternalLink size={14} />
              </a>
              <span className="muted small">
                {phase === 'syncing' ? 'Syncing…' : `Last synced ${ago(state.lastSync)}`} · syncs automatically while Bloom is open
              </span>
            </div>
            <div className="row wrap">
              {phase === 'reconnect' ? (
                <Button icon={RefreshCw} onClick={reconnect}>Reconnect</Button>
              ) : (
                <Button variant="soft" icon={RefreshCw} onClick={syncNow} disabled={phase === 'syncing'}>Sync now</Button>
              )}
              <Button
                variant="ghost"
                icon={Link2Off}
                onClick={() => window.confirm('Stop syncing with this sheet? The sheet stays in your Drive.') && disconnect()}
              >
                Disconnect
              </Button>
            </div>
          </div>
          {phase === 'reconnect' && (
            <p className="small muted">For your security Google access lasts an hour per session. Click Reconnect to continue syncing.</p>
          )}
        </div>
      )}
      {error && <p className="small negative mt">{error}</p>}
    </Card>
  );
}

export function PaymentModesCard() {
  const [modes, setModes] = usePaymentModes();
  const [name, setName] = useState('');
  const [card, setCard] = useState(false);

  const add = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || modes.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) return;
    setModes((list) => [...list, { name: trimmed, card }]);
    setName('');
    setCard(false);
  };

  return (
    <Card title="Payment modes" className="span-all">
      <p className="muted small" style={{ marginBottom: 12 }}>
        Modes marked as credit cards go to the <b>Expenses Credit Cards</b> tab of your sheet; everything else goes to <b>Expenses Normal</b>.
      </p>
      <div className="chips">
        {modes.map((m) => (
          <span key={m.name} className={`chip mode-chip ${m.card ? 'card' : ''}`}>
            <button
              type="button"
              className="mode-toggle"
              title={m.card ? 'Credit card (click to change)' : 'Not a credit card (click to change)'}
              onClick={() => setModes((list) => list.map((x) => (x.name === m.name ? { ...x, card: !x.card } : x)))}
            >
              <CreditCard size={13} />
            </button>
            {m.name}
            <IconButton icon={Trash2} label={`Remove ${m.name}`} className="plain danger" size={12} onClick={() => setModes((list) => list.filter((x) => x.name !== m.name))} />
          </span>
        ))}
      </div>
      <form className="inline-add mt" onSubmit={add}>
        <input className="input" placeholder="e.g. HDFC Credit Card" value={name} onChange={(e) => setName(e.target.value)} />
        <label className="row small" style={{ whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={card} onChange={(e) => setCard(e.target.checked)} /> Credit card
        </label>
        <Button type="submit" variant="soft" icon={Plus}>Add</Button>
      </form>
    </Card>
  );
}
