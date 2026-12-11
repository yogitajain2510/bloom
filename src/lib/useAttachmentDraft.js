import { useCallback, useEffect, useRef, useState } from 'react';
import { removeAttachment, uploadAttachment } from './attachments';

const EMPTY = [];

/**
 * Form-side state for a record's attachments. Files upload as soon as they're picked; closing the form without
 * saving deletes the ones added in this session, and saving deletes the ones that were removed.
 *   const draft = useAttachmentDraft(initial.attachments);  …  onSave({ …, attachments: draft.commit() })
 */
export function useAttachmentDraft(initial) {
  const [original] = useState(() => initial ?? EMPTY);
  const [files, setFiles] = useState(original);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const live = useRef({ files, committed: false, mounted: true });

  useEffect(() => {
    live.current.files = files;
  }, [files]);

  useEffect(() => {
    const state = live.current;
    state.mounted = true;
    return () => {
      state.mounted = false;
      if (state.committed) return;
      const keep = new Set(original.map((a) => a.id));
      state.files.filter((a) => !keep.has(a.id)).forEach(removeAttachment);
    };
  }, [original]);

  const add = useCallback(async (fileList) => {
    setError('');
    setNotice('');
    await Promise.all(
      [...fileList].map(async (file) => {
        setBusy((n) => n + 1);
        try {
          const { unreachable, ...att } = await uploadAttachment(file);
          if (unreachable) setNotice('Couldn’t reach Google Drive (your network, a proxy or a browser extension may be blocking it), so this file was saved on this device only.');
          if (live.current.mounted) setFiles((current) => [...current, att]);
          else removeAttachment(att);
        } catch (err) {
          console.error('Bloom: upload failed', err);
          setError(err.message || `Couldn’t add “${file.name}”.`);
        } finally {
          setBusy((n) => n - 1);
        }
      }),
    );
  }, []);

  const remove = useCallback(
    (id) => {
      const wasOriginal = original.some((a) => a.id === id);
      const target = live.current.files.find((a) => a.id === id);
      if (target && !wasOriginal) removeAttachment(target);
      setFiles((current) => current.filter((a) => a.id !== id));
    },
    [original],
  );

  const commit = useCallback(() => {
    const state = live.current;
    state.committed = true;
    const keep = new Set(state.files.map((a) => a.id));
    original.filter((a) => !keep.has(a.id)).forEach(removeAttachment);
    return state.files;
  }, [original]);

  return { files, busy: busy > 0, error, setError, notice, add, remove, commit };
}
