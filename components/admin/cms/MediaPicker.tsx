'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { friendlyError } from './api';
import { fmtBytes, isImage, mediaUrl, type MediaItem } from './media';
import './cms.css';

/** Pick an image from the media library. Returns its public address. */
export default function MediaPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (url: string, item: MediaItem) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let live = true;
    (async () => {
      const { data, error: e } = await getSupabase().from('cms_media').select('*').like('mime_type', 'image/%').order('created_at', { ascending: false }).limit(200);
      if (!live) return;
      if (e) { setError(friendlyError(e)); return; }
      setError(null); setItems((data ?? []) as MediaItem[]);
    })();
    return () => { live = false; };
  }, [open]);

  return (
    <dialog ref={ref} className="cms-dialog cms-picker" aria-labelledby="cms-picker-title" onCancel={e => { e.preventDefault(); onClose(); }}>
      <h2 id="cms-picker-title">Choose an image</h2>
      {error && <p className="cms-notice cms-notice-err" role="alert">{error}</p>}
      {!items && !error && <div className="adm-boot" style={{ minHeight: 100 }}><span className="adm-spinner" /></div>}
      {items && items.length === 0 && <p className="cms-hint">No images yet. Upload some in Website → Media library, then come back.</p>}
      {items && items.length > 0 && (
        <div className="cms-grid">{items.filter(isImage).map(m => (
          <button type="button" key={m.id} className="cms-tile" onClick={() => onPick(mediaUrl(m.path), m)}>
            <img src={mediaUrl(m.path)} alt={m.alt_text ?? ''} loading="lazy" />
            <span>{m.filename}</span><small>{fmtBytes(m.size_bytes)}</small>
          </button>
        ))}</div>
      )}
      <div className="cms-dialog-actions"><button type="button" className="adm-btn adm-btn-ghost" onClick={onClose}>Cancel</button></div>
    </dialog>
  );
}
