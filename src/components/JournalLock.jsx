import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Button, Card, Field, Page, PageHeader } from './ui';

const PIN_RE = /^\d{4,8}$/;
const digits = (value) => value.replace(/\D/g, '').slice(0, 8);

/**
 * Set-a-PIN / enter-the-PIN controls. `compact` renders a plain block that can sit inside another form
 * (e.g. the attachment field) instead of a <form> of its own.
 */
export function PinForm({ vault, compact = false, intro }) {
  const setting = vault.status === 'unset';
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e?.preventDefault();
    setError('');
    if (!PIN_RE.test(pin)) return setError('Use 4 to 8 digits.');
    if (setting && pin !== confirm) return setError('The two PINs don’t match.');
    setBusy(true);
    try {
      await (setting ? vault.setup(pin) : vault.unlock(pin));
    } catch (err) {
      setError(err.message || 'Couldn’t unlock.');
      setPin('');
      setBusy(false);
    }
  };

  const onEnter = compact ? (e) => e.key === 'Enter' && (e.preventDefault(), submit()) : undefined;

  const body = (
    <>
      {intro}
      <Field label={setting ? 'Choose a PIN (4 to 8 digits)' : 'PIN'}>
        <input
          className="input pin-input"
          type="password"
          inputMode="numeric"
          autoComplete={setting ? 'new-password' : 'current-password'}
          autoFocus={!compact}
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(digits(e.target.value))}
          onKeyDown={onEnter}
          aria-label="PIN"
        />
      </Field>
      {setting && (
        <Field label="Confirm PIN">
          <input
            className="input pin-input"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={8}
            value={confirm}
            onChange={(e) => setConfirm(digits(e.target.value))}
            onKeyDown={onEnter}
            aria-label="Confirm PIN"
          />
        </Field>
      )}
      {error && <p className="negative small" role="alert">{error}</p>}
      <Button type={compact ? 'button' : 'submit'} onClick={compact ? submit : undefined} icon={Lock} disabled={busy || pin.length < 4}>
        {busy ? 'Working…' : setting ? 'Set PIN' : 'Unlock'}
      </Button>
    </>
  );

  return compact ? (
    <div className="vault-form compact">{body}</div>
  ) : (
    <motion.form className="vault-form" onSubmit={submit} animate={error ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }} transition={{ duration: 0.35 }}>
      {body}
    </motion.form>
  );
}

/** Full-page lock screen shown in place of the journal until it's unlocked. */
export default function JournalLock({ vault }) {
  const setting = vault.status === 'unset';

  const forgot = () => {
    if (window.confirm('Erase your whole journal (diary, learnings and events) and start over with a new PIN? Files already uploaded to Google Drive will become unreadable. This cannot be undone.')) {
      vault.reset();
    }
  };

  return (
    <Page>
      <PageHeader eyebrow="Mind" title="Journal" subtitle="Private by default: protected by a PIN that only you know." />
      <Card className="vault-card">
        <PinForm
          vault={vault}
          intro={
            <>
              <span className="vault-icon">{setting ? <ShieldCheck size={26} /> : <LockKeyhole size={26} />}</span>
              <h2 className="display">{setting ? 'Protect your journal with a PIN' : 'Your journal is locked'}</h2>
              <p className="muted small">
                {setting
                  ? 'Your diary, learnings and events are encrypted before they’re saved or synced, and so are files you attach (they go to your Google Drive as unreadable encrypted files). If you forget the PIN, none of it can be recovered.'
                  : 'Enter your PIN to read and write in your journal and to open attached files.'}
              </p>
            </>
          }
        />
        {!setting && <button type="button" className="link-btn" style={{ alignSelf: 'center', marginTop: 14 }} onClick={forgot}>Forgot your PIN?</button>}
      </Card>
    </Page>
  );
}
