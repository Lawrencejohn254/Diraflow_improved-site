'use client';
import { useState } from 'react';
import type { CmsStatus } from '@/lib/cms/types';

/**
 * The same publishing controls for every content type. Which buttons show depends on the item's status,
 * so an editor is only ever offered actions that make sense. `status` is null for an item not saved yet.
 */
export default function LifecycleBar({ status, busy, onSave, onPreview, onPublish, onSchedule, onUnpublish, onArchive, onToDraft, onDelete }: {
  status: CmsStatus | null; busy: boolean;
  onSave: () => void; onPreview: () => void; onPublish: () => void; onSchedule: (isoUtc: string) => void;
  onUnpublish: () => void; onArchive: () => void; onToDraft: () => void; onDelete: () => void;
}) {
  const [scheduling, setScheduling] = useState(false);
  const [when, setWhen] = useState('');
  const isNew = status === null;
  const canSchedule = status === 'draft' || status === 'unpublished' || status === 'scheduled';
  const ghost = 'adm-btn adm-btn-ghost';

  function confirmSchedule() {
    const t = new Date(when);
    if (!when || Number.isNaN(t.getTime()) || t.getTime() <= Date.now()) return;
    onSchedule(t.toISOString());
    setScheduling(false);
  }

  return (
    <div className="cms-bar" role="group" aria-label="Publishing">
      <button type="button" className={status === 'published' ? 'adm-btn adm-btn-primary' : ghost} onClick={onSave} disabled={busy}>
        {isNew || status !== 'published' ? 'Save draft' : 'Save changes'}
      </button>
      {!isNew && <button type="button" className={ghost} onClick={onPreview} disabled={busy}>Preview</button>}
      {!isNew && status !== 'published' && status !== 'archived' && (
        <button type="button" className="adm-btn adm-btn-primary" onClick={onPublish} disabled={busy}>{status === 'scheduled' ? 'Publish now' : 'Publish'}</button>
      )}
      {!isNew && canSchedule && <button type="button" className={ghost} onClick={() => setScheduling(s => !s)} disabled={busy} aria-expanded={scheduling}>Schedule…</button>}
      {(status === 'published' || status === 'scheduled') && (
        <button type="button" className={ghost} onClick={status === 'scheduled' ? onToDraft : onUnpublish} disabled={busy}>{status === 'scheduled' ? 'Cancel schedule' : 'Unpublish'}</button>
      )}
      {status === 'archived' && <button type="button" className={ghost} onClick={onToDraft} disabled={busy}>Restore to draft</button>}
      {!isNew && status !== 'archived' && <button type="button" className={ghost} onClick={onArchive} disabled={busy}>Archive</button>}
      {!isNew && status !== 'published' && <button type="button" className={ghost + ' cms-danger-text'} onClick={onDelete} disabled={busy}>Delete</button>}

      {scheduling && (
        <div className="cms-schedule">
          <label>
            <span>Publish on</span>
            <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} />
          </label>
          <button type="button" className="adm-btn adm-btn-primary" onClick={confirmSchedule} disabled={busy || !when}>Schedule</button>
          <small>Uses your local time. The page goes live automatically; no one needs to be signed in.</small>
        </div>
      )}
    </div>
  );
}
