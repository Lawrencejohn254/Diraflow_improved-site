'use client';
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { friendlyError, logActivityRaw } from './api';
import ConfirmDialog from './ConfirmDialog';
import { MEDIA_BUCKET, MEDIA_MAX_BYTES, MEDIA_TYPES, fmtBytes, isImage, mediaUrl, type MediaItem } from './media';
import './cms.css';

type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;

async function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith('image/')) return null;
  try { const b = await createImageBitmap(file); const r = { width: b.width, height: b.height }; b.close(); return r; } catch { return null; }
}

export default function MediaLibrary() {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState(''); const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [inUse, setInUse] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const reload = useCallback(() => setReloadKey(k => k + 1), []);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error } = await getSupabase().from('cms_media').select('*').order('created_at', { ascending: false }).limit(200);
      if (!live) return;
      if (error) { setLoadError(friendlyError(error)); return; }
      setLoadError(null); setItems((data ?? []) as MediaItem[]);
    })();
    return () => { live = false; };
  }, [reloadKey]);

  const select = (m: MediaItem | null) => { setSelected(m); setAlt(m?.alt_text ?? ''); setDesc(m?.description ?? ''); setNotice(null); };

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true); setNotice(null);
    const sb = getSupabase(); const problems: string[] = []; let done = 0;
    for (const file of Array.from(files)) {
      const ext = MEDIA_TYPES[file.type];
      if (!ext) { problems.push(`${file.name}: only JPG, PNG, WebP, GIF, AVIF and PDF files are allowed.`); continue; }
      if (file.size > MEDIA_MAX_BYTES) { problems.push(`${file.name}: larger than 10 MB.`); continue; }
      const now = new Date();
      const path = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
      const up = await sb.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false });
      if (up.error) { problems.push(`${file.name}: ${friendlyError(up.error)}`); continue; }
      const dims = await imageSize(file);
      const { error } = await sb.from('cms_media').insert({ path, filename: file.name.slice(0, 255), mime_type: file.type, size_bytes: file.size, width: dims?.width ?? null, height: dims?.height ?? null });
      if (error) { await sb.storage.from(MEDIA_BUCKET).remove([path]); problems.push(`${file.name}: ${friendlyError(error)}`); continue; }
      done++;
    }
    if (fileInput.current) fileInput.current.value = '';
    setBusy(false); reload();
    if (done) void logActivityRaw('upload', 'cms_media', `${done} file(s)`);
    setNotice(problems.length ? { kind: done ? 'warn' : 'err', text: (done ? `${done} uploaded. ` : '') + problems.join(' ') } : { kind: 'ok', text: `${done} file${done === 1 ? '' : 's'} uploaded.` });
  }

  async function saveDetails() {
    if (!selected) return;
    setBusy(true); setNotice(null);
    const { data, error } = await getSupabase().from('cms_media').update({ alt_text: alt.trim() || null, description: desc.trim() || null }).eq('id', selected.id).select('*').single();
    setBusy(false);
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return; }
    setSelected(data as MediaItem); reload(); setNotice({ kind: 'ok', text: 'Saved.' });
  }

  async function copyUrl() {
    if (!selected) return;
    try { await navigator.clipboard.writeText(mediaUrl(selected.path)); setNotice({ kind: 'ok', text: 'Address copied.' }); }
    catch { setNotice({ kind: 'warn', text: 'Could not copy automatically. Open the file and copy the address from the browser.' }); }
  }

  /** Looks for the file inside the site settings so a logo in use is not deleted by accident. */
  async function askDelete() {
    if (!selected) return;
    const { data } = await getSupabase().from('cms_settings').select('key,value');
    const url = mediaUrl(selected.path);
    setInUse((data ?? []).filter(r => JSON.stringify(r.value).includes(url) || JSON.stringify(r.value).includes(selected.path)).map(r => String(r.key).replace('_draft', ' (draft)')));
    setConfirmDelete(true);
  }

  async function doDelete() {
    if (!selected) return;
    setBusy(true);
    const sb = getSupabase();
    const rm = await sb.storage.from(MEDIA_BUCKET).remove([selected.path]);
    if (rm.error) { setBusy(false); setConfirmDelete(false); setNotice({ kind: 'err', text: friendlyError(rm.error) }); return; }
    const { error } = await sb.from('cms_media').delete().eq('id', selected.id);
    setBusy(false); setConfirmDelete(false);
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return; }
    void logActivityRaw('delete', 'cms_media', selected.filename);
    select(null); reload(); setNotice({ kind: 'ok', text: 'Deleted.' });
  }

  return (
    <div className="cms-wrap">
      <div className="cms-toolbar">
        <input ref={fileInput} type="file" multiple accept={Object.keys(MEDIA_TYPES).join(',')} onChange={e => void upload(e.target.files)} disabled={busy} aria-label="Upload files" className="cms-file" />
        <small className="cms-hint" style={{ margin: 0, alignSelf: 'center' }}>JPG, PNG, WebP, GIF, AVIF or PDF, up to 10 MB each.</small>
      </div>

      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}
      {loadError && <p className="adm-msg adm-msg-err" role="alert">Could not load the library: {loadError}</p>}
      {!items && !loadError && <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>}
      {items && items.length === 0 && <div className="cms-empty"><h2>No files yet</h2><p>Upload images and PDFs here, then use them for the logo and across the site.</p></div>}

      <div className="cms-media-layout">
        {items && items.length > 0 && (
          <div className="cms-grid">{items.map(m => (
            <button type="button" key={m.id} className={'cms-tile' + (selected?.id === m.id ? ' cms-tile-on' : '')} onClick={() => select(m)} aria-pressed={selected?.id === m.id}>
              {isImage(m) ? <img src={mediaUrl(m.path)} alt={m.alt_text ?? ''} loading="lazy" /> : <div className="cms-pdf">PDF</div>}
              <span>{m.filename}</span><small>{fmtBytes(m.size_bytes)}{m.width ? ` · ${m.width}×${m.height}` : ''}</small>
            </button>
          ))}</div>
        )}

        {selected && (
          <aside className="cms-form cms-media-side" aria-label="File details">
            <h3>{selected.filename}</h3>
            <p className="cms-hint">{selected.mime_type} · {fmtBytes(selected.size_bytes)}{selected.width ? ` · ${selected.width}×${selected.height}` : ''}</p>
            <label className="cms-field"><span>Address</span><input className="cms-input" readOnly value={mediaUrl(selected.path)} onFocus={e => e.currentTarget.select()} /></label>
            {isImage(selected) && <label className="cms-field"><span>Description for screen readers <small>{alt.length}/300</small></span><input className="cms-input" maxLength={300} value={alt} onChange={e => setAlt(e.target.value)} /></label>}
            <label className="cms-field"><span>Notes <small>{desc.length}/1000</small></span><textarea className="cms-input" rows={3} maxLength={1000} value={desc} onChange={e => setDesc(e.target.value)} /></label>
            <div className="cms-q-tools">
              <button type="button" className="adm-btn adm-btn-primary" onClick={() => void saveDetails()} disabled={busy}>Save</button>
              <button type="button" className="adm-btn adm-btn-ghost" onClick={() => void copyUrl()}>Copy address</button>
              <a className="adm-btn adm-btn-ghost" href={mediaUrl(selected.path)} target="_blank" rel="noopener noreferrer">Open</a>
              <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => void askDelete()} disabled={busy}>Delete</button>
            </div>
          </aside>
        )}
      </div>

      <ConfirmDialog open={confirmDelete} danger busy={busy} title="Delete this file?" confirmLabel="Delete file" onConfirm={() => void doDelete()} onCancel={() => setConfirmDelete(false)}
        message={inUse.length ? `This file is used in: ${inUse.join(', ')}. Deleting it will break that image on the site until you choose another.` : 'The file is removed permanently. Pages that link to it will show a broken image.'} />
    </div>
  );
}
