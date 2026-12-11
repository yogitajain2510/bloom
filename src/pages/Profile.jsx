import { useRef, useState } from 'react';
import { Download, LogOut, Trash2, Upload } from 'lucide-react';
import { Button, Card, Field, Page, PageHeader } from '../components/ui';
import { Avatar, GoogleButton, SyncStatus } from '../components/Account';
import { PaymentModesCard, SheetsSettingsCard } from '../components/SheetsPanel';
import { usePersistentState, useSettings, useStorageStatus } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { CURRENCIES, KEYS } from '../lib/defaults';
import { DEFAULT_CYCLE } from '../lib/cycle';
import { clearAll, exportAll, importAll } from '../lib/storage';
import { todayKey } from '../lib/utils';

export default function Profile() {
  const [settings, setSettings] = useSettings();
  const [cycleCfg, setCycleCfg] = usePersistentState(KEYS.cycleSettings, DEFAULT_CYCLE);
  const fileRef = useRef(null);
  const [message, setMessage] = useState('');
  const auth = useAuth();
  const { user } = auth;
  const storage = useStorageStatus();

  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));

  const download = () => {
    const blob = new Blob([JSON.stringify(exportAll(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bloom-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Backup downloaded.');
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (typeof data !== 'object' || Array.isArray(data) || data === null) throw new Error('Invalid file');
      importAll(data);
      setMessage('Backup restored successfully.');
    } catch {
      setMessage('That file doesn’t look like a Bloom backup.');
    }
    e.target.value = '';
  };

  const reset = async () => {
    const where = user ? 'from your account (all devices)' : 'on this device';
    if (!window.confirm(`Delete ALL Bloom data ${where}? This cannot be undone.`)) return;
    try {
      await clearAll();
      setMessage('All data cleared.');
    } catch {
      setMessage('Couldn’t clear cloud data. Please try again.');
    }
  };

  return (
    <Page>
      <PageHeader eyebrow="Your account" title="Profile" subtitle="Your account, preferences and data, all in one place." />
      <div className="grid cols-2">
        <Card title="Account" className="span-all">
          {!auth.enabled ? (
            <p className="muted">
              Cloud sync isn’t set up yet. Add your Firebase config to <code>.env.local</code> (see README) to enable Google sign-in.
            </p>
          ) : user ? (
            <div className="row wrap between">
              <div className="row">
                <Avatar user={user} size={48} />
                <div>
                  <strong>{user.displayName}</strong>
                  <div className="muted small">{user.email}</div>
                  <SyncStatus />
                </div>
              </div>
              <Button variant="ghost" icon={LogOut} onClick={auth.signOut}>Sign out</Button>
            </div>
          ) : (
            <div className="row wrap between">
              <div>
                <strong>You’re using Bloom as a guest</strong>
                <p className="muted small">Sign in with Google to back up your data and use it on any device. What you’ve saved here comes with you on your first sign-in.</p>
              </div>
              <GoogleButton />
            </div>
          )}
          {storage.error && <p className="small negative mt">{storage.error}</p>}
          {auth.error && <p className="small negative mt">{auth.error}</p>}
        </Card>

        <SheetsSettingsCard />
        <PaymentModesCard />

        <Card title="Preferences">
          <div className="form">
            <Field label="Your name">
              <input className="input" value={settings.name} placeholder="What should we call you?" onChange={(e) => update({ name: e.target.value })} />
            </Field>
            <Field label="Currency">
              <select className="input" value={settings.currency} onChange={(e) => update({ currency: e.target.value })}>
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>
        </Card>

        <Card title="Cycle defaults">
          <div className="form">
            <p className="muted small">Used for predictions until you have logged at least two cycles.</p>
            <div className="form-row">
              <Field label="Cycle length (days)">
                <input className="input" type="number" min="18" max="60" value={cycleCfg.cycleLength} onChange={(e) => setCycleCfg((c) => ({ ...c, cycleLength: Number(e.target.value) }))} />
              </Field>
              <Field label="Period length (days)">
                <input className="input" type="number" min="1" max="12" value={cycleCfg.periodLength} onChange={(e) => setCycleCfg((c) => ({ ...c, periodLength: Number(e.target.value) }))} />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="Your data" className="span-all">
          <div className="stack">
            <p className="muted">
              {user
                ? 'Your data is stored securely in your Bloom account and synced across your devices. You can still download a JSON backup any time.'
                : 'Everything is stored privately in this browser. Download a backup regularly, or sign in to keep it safe in the cloud.'}
            </p>
            <div className="row wrap">
              <Button icon={Download} onClick={download}>Download backup</Button>
              <Button variant="ghost" icon={Upload} onClick={() => fileRef.current?.click()}>Restore backup</Button>
              <Button variant="danger" icon={Trash2} onClick={reset}>Clear all data</Button>
              <input ref={fileRef} type="file" accept="application/json" hidden onChange={upload} />
            </div>
            {message && <p className="small" style={{ color: 'var(--rose-deep)' }}>{message}</p>}
          </div>
        </Card>
      </div>
    </Page>
  );
}
