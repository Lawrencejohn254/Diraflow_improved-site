'use client';
import { useEffect, useRef } from 'react';

/** Accessible confirmation (native <dialog>: focus is trapped and Escape cancels). */
export default function ConfirmDialog({ open, title, message, confirmLabel, danger, busy, onConfirm, onCancel }: {
  open: boolean; title: string; message: string; confirmLabel: string; danger?: boolean; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="cms-dialog" aria-labelledby="cms-dlg-title" onCancel={e => { e.preventDefault(); if (!busy) onCancel(); }}>
      <h2 id="cms-dlg-title">{title}</h2>
      <p>{message}</p>
      <div className="cms-dialog-actions">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className={'adm-btn ' + (danger ? 'cms-btn-danger' : 'adm-btn-primary')} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
