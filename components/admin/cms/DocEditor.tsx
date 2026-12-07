'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { getSupabase } from '@/lib/supabase';
import { CATALOG_SPEC, PAGE_DOC_LABEL, draftDocKey, validateCatalog, type PageDocKey } from '@/lib/cms/catalog-spec';
import { fillSpec } from '@/lib/cms/homepage-spec';
import { friendlyError, refreshPublicSite, startPreview } from './api';
import ConfirmDialog from './ConfirmDialog';
import { stable } from './stable';
import './cms.css';

type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;
type Revision = { id: string; created_at: string; content: unknown };
const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * Draft → preview → publish for the text of an index page (Solutions page, Industries page). Same behaviour as the
 * site settings editor: nothing changes publicly until Publish, drafts are private, previous versions can be loaded.
 */
export default function DocEditor<T extends object>({ docKey, defaults, refreshTable, previewPath, onDirtyChange, children }: {
  docKey: PageDocKey; defaults: T; refreshTable: 'cms_solutions' | 'cms_industries'; previewPath: string;
  onDirtyChange?: (dirty: boolean) => void; children: (value: T, set: (v: T) => void) => ReactNode;
}) {
  const [value, setValue] = useState<T>(defaults);
  const [baseline, setBaseline] = useState(() => stable(defaults));
  const [hasDraft, setHasDraft] = useState(false);
  const [hasLive, setHasLive] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const dirty = loaded && stable(value) !== baseline;
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  useEffect(() => {
    let live = true;
    (async () => {
      const sb = getSupabase();
      const [rows, revs] = await Promise.all([
        sb.from('cms_settings').select('key,value').in('key', [docKey, draftDocKey(docKey)]),
        sb.from('cms_revisions').select('id,created_at,content').eq('content_type', 'cms_settings').eq('content_key', docKey).order('created_at', { ascending: false }).limit(8),
      ]);
      if (!live) return;
      if (rows.error) { setNotice({ kind: 'err', text: 'Could not load this page text: ' + friendlyError(rows.error) }); setLoaded(true); return; }
      const byKey = new Map((rows.data ?? []).map(r => [r.key as string, r.value as unknown]));
      const draft = byKey.get(draftDocKey(docKey)); const published = byKey.get(docKey);
      const stored = draft ?? published;
      const valid = stored !== undefined && validateCatalog(docKey, stored) === null;
      // Every field is filled in, so a document saved before a newer field existed still opens (the new field starts empty).
      const start = fillSpec<T>(CATALOG_SPEC[docKey], valid ? stored : defaults);
      setValue(start); setBaseline(stable(start));
      setHasDraft(draft !== undefined); setHasLive(published !== undefined);
      setRevisions((revs.data ?? []) as Revision[]);
      if (stored !== undefined && !valid) setNotice({ kind: 'warn', text: 'The stored text did not pass the checks, so the built-in text is shown. Review it, then save and publish.' });
      setLoaded(true);
    })();
    return () => { live = false; };
  }, [docKey, defaults, reloadKey]);

  const reload = () => setReloadKey(k => k + 1);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setNotice(null);
    try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); }
  };

  async function saveDraft(): Promise<boolean> {
    const problem = validateCatalog(docKey, value);
    if (problem) { setNotice({ kind: 'err', text: problem }); return false; }
    const { error } = await getSupabase().from('cms_settings').upsert({ key: draftDocKey(docKey), value, is_public: false }, { onConflict: 'key' });
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return false; }
    setBaseline(stable(value)); setHasDraft(true);
    return true;
  }
  const onSave = () => run(async () => { if (await saveDraft()) setNotice({ kind: 'ok', text: 'Draft saved. Visitors still see the published text.' }); });
  const onPreview = () => {
    const tab = window.open('about:blank', '_blank');
    void run(async () => {
      if ((dirty || !hasDraft) && !(await saveDraft())) { tab?.close(); return; }
      try { const url = await startPreview(previewPath); if (tab) tab.location.href = url; else window.location.href = url; }
      catch (e) { tab?.close(); throw e; }
    });
  };
  const onPublish = () => run(async () => {
    if ((dirty || !hasDraft) && !(await saveDraft())) return;
    const { error } = await getSupabase().rpc('cms_publish_setting', { p_key: docKey });
    if (error) throw new Error(friendlyError(error));
    const ok = await refreshPublicSite(refreshTable, []);
    reload();
    setNotice(ok ? { kind: 'ok', text: 'Published. The page now shows this text.' } : { kind: 'warn', text: 'Published, but the page could not be refreshed right now. It updates on its own within 5 minutes.' });
  });
  const onDiscard = () => run(async () => {
    const { error } = await getSupabase().rpc('cms_discard_setting_draft', { p_key: docKey });
    if (error) throw new Error(friendlyError(error));
    setConfirmDiscard(false); reload(); setNotice({ kind: 'ok', text: 'Draft discarded. Showing the published text.' });
  });

  if (!loaded) return <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>;
  const state = dirty ? 'Unsaved changes' : hasDraft ? 'Draft saved, not published' : hasLive ? 'Published' : 'Not saved yet (showing built-in text)';

  return (
    <div>
      <div className="cms-editor-head">
        <h2>{PAGE_DOC_LABEL[docKey]} text</h2>
        <span className={'cms-badge ' + (dirty ? 'cms-badge-unpublished' : hasDraft ? 'cms-badge-scheduled' : 'cms-badge-published')}>{state}</span>
      </div>
      <div className="cms-bar" role="group" aria-label="Publishing">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onSave} disabled={busy || (!dirty && hasDraft)}>Save draft</button>
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onPreview} disabled={busy}>Preview on site</button>
        <button type="button" className="adm-btn adm-btn-primary" onClick={onPublish} disabled={busy || (!dirty && !hasDraft)}>Publish</button>
        {hasDraft && <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => setConfirmDiscard(true)} disabled={busy}>Discard draft</button>}
      </div>
      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}
      {children(value, setValue)}
      {revisions.length > 0 && (
        <details className="cms-revs">
          <summary>Previous versions ({revisions.length})</summary>
          <p className="cms-hint">Each entry is a version that was live before a newer one replaced it. Loading one puts it in the form as an unsaved change; nothing goes live until you publish.</p>
          <ul>{revisions.map(r => (
            <li key={r.id}><span>Replaced {fmt(r.created_at)}</span>
              <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => { setValue(fillSpec<T>(CATALOG_SPEC[docKey], r.content)); setNotice({ kind: 'ok', text: 'Loaded as unsaved changes. Review it, then save or publish.' }); }}>Load</button></li>
          ))}</ul>
        </details>
      )}
      <ConfirmDialog open={confirmDiscard} title="Discard this draft?" busy={busy} confirmLabel="Discard draft" danger
        message="Your unpublished changes to this page's text are deleted. What visitors see does not change." onConfirm={onDiscard} onCancel={() => setConfirmDiscard(false)} />
    </div>
  );
}
