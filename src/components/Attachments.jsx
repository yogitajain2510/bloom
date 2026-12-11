import { useEffect, useRef, useState } from 'react';
import { FileText, HardDrive, Image as ImageIcon, Loader2, Paperclip, X } from 'lucide-react';
import { formatSize, getAttachmentUrl, isImage, MAX_ATTACHMENT_BYTES, openAttachment } from '../lib/attachments';
import { useDrive } from '../lib/driveAuth';
import { useFileKeyReady } from '../lib/fileKey';
import { useVault } from '../lib/vault';
import { PinForm } from './JournalLock';

function useAttachmentUrl(att, enabled = true) {
  const [state, setState] = useState({ url: '', failed: false });
  const { connected } = useDrive();
  const unlocked = useFileKeyReady();
  const { id, store, driveId, enc, type } = att;
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    getAttachmentUrl({ id, store, driveId, enc, type })
      .then((u) => active && setState({ url: u, failed: false }))
      .catch(() => active && setState({ url: '', failed: true }));
    return () => {
      active = false;
    };
  }, [id, store, driveId, enc, type, enabled, connected, unlocked]);
  return state;
}

function Tile({ att, small = false, onRemove }) {
  const image = isImage(att);
  const { url, failed } = useAttachmentUrl(att, image);
  return (
    <div className={`attach-tile ${small ? 'small' : ''} ${image ? 'image' : ''}`}>
      <button
        type="button"
        className="attach-open"
        title={`${att.name} · ${formatSize(att.size)}`}
        onClick={(e) => {
          e.stopPropagation();
          openAttachment(att);
        }}
      >
        {image ? (
          url ? <img src={url} alt={att.name} loading="lazy" /> : failed ? <ImageIcon size={18} /> : <Loader2 size={16} className="spin" />
        ) : (
          <>
            <FileText size={small ? 16 : 20} />
            {!small && (
              <span className="attach-name">
                <strong>{att.name}</strong>
                <small>{formatSize(att.size)}</small>
              </span>
            )}
          </>
        )}
      </button>
      {onRemove && (
        <button type="button" className="attach-remove" aria-label={`Remove ${att.name}`} onClick={() => onRemove(att.id)}>
          <X size={12} />
        </button>
      )}
    </div>
  );
}

/** Picker + previews for use inside a form; pass the result of useAttachmentDraft. */
export function AttachmentField({ draft, label = 'Photos & documents' }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const drive = useDrive();
  const vault = useVault();
  const unlocked = useFileKeyReady();
  const needsDrive = drive.signedIn && !drive.connected;
  const needsPin = drive.signedIn && drive.connected && !unlocked;

  const connect = async () => {
    setConnecting(true);
    draft.setError('');
    try {
      await drive.connect();
    } catch (err) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'gis/popup_closed', 'gis/access_denied'].includes(err.code)) {
        draft.setError(err.message || 'Couldn’t connect Google Drive.');
      }
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          draft.add(e.target.files);
          e.target.value = '';
        }}
      />
      {needsDrive ? (
        <>
          <button type="button" className="attach-drop" onClick={connect} disabled={connecting}>
            {connecting ? <Loader2 size={16} className="spin" /> : <HardDrive size={16} />}
            {connecting ? 'Connecting…' : 'Connect Google Drive to add files'}
          </button>
          <span className="field-hint">Files are encrypted in your browser and stored in a “bloomjournal” folder in your own Google Drive; Bloom can only see files it created.</span>
        </>
      ) : needsPin ? (
        <PinForm
          vault={vault}
          compact
          intro={
            <p className="field-hint">
              {vault.status === 'unset'
                ? 'Files are encrypted before they go to Google Drive. Set a PIN to protect them (it also protects your journal). If you forget it, files and journal can’t be recovered.'
                : 'Enter your PIN to add or open encrypted files.'}
            </p>
          }
        />
      ) : (
        <>
          <button
            type="button"
            className={`attach-drop ${over ? 'over' : ''}`}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              draft.add(e.dataTransfer.files);
            }}
          >
            {draft.busy ? <Loader2 size={16} className="spin" /> : <Paperclip size={16} />}
            {draft.busy ? 'Uploading…' : 'Add photos or documents'}
          </button>
          <span className="field-hint">
            Drop files here or click. Up to {formatSize(MAX_ATTACHMENT_BYTES)} each.
            {drive.signedIn ? ' Encrypted and saved to your Google Drive.' : ' Saved on this device (sign in to keep them in Google Drive).'}
          </span>
        </>
      )}
      {draft.error && <span className="field-hint negative">{draft.error}</span>}
      {draft.notice && <span className="field-hint">{draft.notice}</span>}
      {draft.files.length > 0 && (
        <div className="attach-grid">
          {draft.files.map((a) => <Tile key={a.id} att={a} onRemove={draft.remove} />)}
        </div>
      )}
    </div>
  );
}

/** Read-only previews of a saved record's attachments. */
export function AttachmentGrid({ items }) {
  if (!items?.length) return null;
  return <div className="attach-grid">{items.map((a) => <Tile key={a.id} att={a} />)}</div>;
}

/** Compact strip for list rows and cards. */
export function AttachmentStrip({ items, max = 4 }) {
  if (!items?.length) return null;
  return (
    <div className="attach-strip">
      {items.slice(0, max).map((a) => <Tile key={a.id} att={a} small />)}
      {items.length > max && <span className="tag">+{items.length - max}</span>}
    </div>
  );
}
