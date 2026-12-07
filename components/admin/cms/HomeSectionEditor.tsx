'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { HOMEPAGE_HELP, HOMEPAGE_LABEL, HOMEPAGE_SPEC, fillSpec, validateHomepageContent, type HomepageContentMap, type HomepageKey } from '@/lib/cms/homepage-spec';
import { HOMEPAGE_DEFAULTS } from '@/lib/cms/homepage-defaults';
import { friendlyError, refreshPublicSite, startPreview } from './api';
import ConfirmDialog from './ConfirmDialog';
import { renderHomeForm } from './HomeForms';
import { stable } from './stable';
import './cms.css';

type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;
type Revision = { id: string; created_at: string };
const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * Edits one homepage section: draft → preview → publish. The live homepage is never touched until Publish.
 * Drafts are private to administrators.
 */
export default function HomeSectionEditor<K extends HomepageKey>({ sectionKey, onClose }: { sectionKey: K; onClose: () => void }) {
  type C = HomepageContentMap[K];
  const [value, setValue] = useState<C>(HOMEPAGE_DEFAULTS[sectionKey] as C);
  const [baseline, setBaseline] = useState('');
  const [liveJson, setLiveJson] = useState('');
  const [draftJson, setDraftJson] = useState<string | null>(null);
  const [status, setStatus] = useState<'published' | 'unpublished'>('published');
  const [visible, setVisible] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const sb = getSupabase();
      const [sec, dr, revs] = await Promise.all([
        sb.from('cms_homepage_sections').select('content,status,is_visible').eq('section_key', sectionKey).maybeSingle(),
        sb.from('cms_homepage_drafts').select('content').eq('section_key', sectionKey).maybeSingle(),
        sb.from('cms_revisions').select('id,created_at').eq('content_type', 'homepage_section').eq('content_key', sectionKey).eq('action', 'publish').order('created_at', { ascending: false }).limit(8),
      ]);
      if (!live) return;
      if (sec.error || dr.error || !sec.data) { setNotice({ kind: 'err', text: 'Could not load this section: ' + friendlyError(sec.error ?? dr.error ?? new Error('Section not found. Has the homepage migration been run?')) }); setLoaded(true); return; }
      const draft = dr.data?.content as unknown;
      const stored = draft ?? sec.data.content;
      const valid = validateHomepageContent(sectionKey, stored) === null;
      const start = fillSpec<C>(HOMEPAGE_SPEC[sectionKey], valid ? stored : HOMEPAGE_DEFAULTS[sectionKey]);
      setValue(start); setBaseline(stable(start));
      setLiveJson(stable(sec.data.content)); setDraftJson(draft === undefined ? null : stable(draft));
      setStatus(sec.data.status as 'published' | 'unpublished'); setVisible(!!sec.data.is_visible);
      setRevisions((revs.data ?? []) as Revision[]);
      setNotice(valid ? null : { kind: 'warn', text: 'The stored content for this section did not pass the checks, so the built-in content is shown. Review it, then save and publish.' });
      setLoaded(true);
    })();
    return () => { live = false; };
  }, [sectionKey, reloadKey]);

  const reload = () => setReloadKey(k => k + 1);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setNotice(null);
    try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); }
  };

  const dirty = loaded && stable(value) !== baseline;
  const pending = draftJson !== null && draftJson !== liveJson;
  const state = dirty ? 'Unsaved changes' : pending ? 'Draft saved, not published' : status === 'published' ? 'Published' : 'Not published';

  async function saveDraft(): Promise<boolean> {
    const problem = validateHomepageContent(sectionKey, value);
    if (problem) { setNotice({ kind: 'err', text: problem }); return false; }
    const { error } = await getSupabase().from('cms_homepage_drafts').upsert({ section_key: sectionKey, content: value }, { onConflict: 'section_key' });
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return false; }
    setBaseline(stable(value)); setDraftJson(stable(value));
    return true;
  }

  const onSave = () => run(async () => { if (await saveDraft()) setNotice({ kind: 'ok', text: 'Draft saved. Visitors still see the published version.' }); });

  const onPreview = () => {
    const tab = window.open('about:blank', '_blank');
    void run(async () => {
      if (dirty && !(await saveDraft())) { tab?.close(); return; }
      try { const url = await startPreview('/'); if (tab) tab.location.href = url; else window.location.href = url; }
      catch (e) { tab?.close(); throw e; }
    });
  };

  const onPublish = () => run(async () => {
    if ((dirty || draftJson === null) && !(await saveDraft())) return;
    const { error } = await getSupabase().rpc('cms_publish_homepage_section', { p_key: sectionKey });
    if (error) throw new Error(friendlyError(error));
    const ok = await refreshPublicSite('cms_homepage', []);
    reload();
    setNotice(ok ? { kind: 'ok', text: visible ? 'Published. The homepage now shows this.' : 'Published, but this section is switched off, so it is not shown on the homepage yet. Turn it on from the Homepage list.' }
      : { kind: 'warn', text: 'Published, but the homepage could not be refreshed right now. It updates on its own within 5 minutes.' });
  });

  const onUnpublish = () => run(async () => {
    const { error } = await getSupabase().rpc('cms_unpublish_homepage_section', { p_key: sectionKey });
    if (error) throw new Error(friendlyError(error));
    const ok = await refreshPublicSite('cms_homepage', []);
    reload();
    setNotice(ok ? { kind: 'ok', text: 'Unpublished. This section is no longer on the homepage.' } : { kind: 'warn', text: 'Unpublished, but the homepage could not be refreshed right now. It updates on its own within 5 minutes.' });
  });

  const onDiscard = () => run(async () => {
    const { error } = await getSupabase().from('cms_homepage_drafts').delete().eq('section_key', sectionKey);
    if (error) throw new Error(friendlyError(error));
    setConfirmDiscard(false); reload();
    setNotice({ kind: 'ok', text: 'Draft discarded. Showing the published version.' });
  });

  const onRestore = (id: string) => run(async () => {
    const { error } = await getSupabase().rpc('cms_restore_homepage_revision', { p_revision_id: id });
    if (error) throw new Error(friendlyError(error));
    reload();
    setNotice({ kind: 'ok', text: 'That version is now your draft. Review it, then publish.' });
  });

  if (!loaded) return <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>;

  return (
    <div className="cms-wrap">
      <button type="button" className="cms-back" onClick={() => { if (!dirty || window.confirm('Leave without saving your changes?')) onClose(); }}>← Homepage sections</button>
      <div className="cms-editor-head">
        <h2>{HOMEPAGE_LABEL[sectionKey]}</h2>
        <span className={'cms-badge ' + (dirty ? 'cms-badge-unpublished' : pending ? 'cms-badge-scheduled' : status === 'published' ? 'cms-badge-published' : 'cms-badge-draft')}>{state}</span>
        <span className="cms-unsaved" style={{ color: 'var(--fg2)' }}>{visible ? 'Shown on the homepage' : 'Switched off (hidden)'}</span>
      </div>
      <p className="cms-hint" style={{ margin: '0 0 1rem' }}>{HOMEPAGE_HELP[sectionKey]}</p>

      <div className="cms-bar" role="group" aria-label="Publishing">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onSave} disabled={busy || !dirty}>Save draft</button>
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onPreview} disabled={busy}>Preview on site</button>
        <button type="button" className="adm-btn adm-btn-primary" onClick={onPublish} disabled={busy || (!dirty && !pending && status === 'published')}>Publish</button>
        {status === 'published' && <button type="button" className="adm-btn adm-btn-ghost" onClick={onUnpublish} disabled={busy}>Unpublish</button>}
        {pending && <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => setConfirmDiscard(true)} disabled={busy}>Discard draft</button>}
      </div>

      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}

      <div className="cms-form">{renderHomeForm(sectionKey, value, setValue as (v: C) => void)}</div>

      {revisions.length > 0 && (
        <details className="cms-revs">
          <summary>Previously published versions ({revisions.length})</summary>
          <p className="cms-hint">Putting one back makes it your draft. Nothing changes on the site until you publish.</p>
          <ul>{revisions.map(r => (
            <li key={r.id}><span>Published {fmt(r.created_at)}</span><button type="button" className="adm-btn adm-btn-ghost" disabled={busy || dirty} onClick={() => onRestore(r.id)}>Use as draft</button></li>
          ))}</ul>
          {dirty && <p className="cms-hint">Save or discard your current edits first.</p>}
        </details>
      )}

      <ConfirmDialog open={confirmDiscard} title="Discard this draft?" busy={busy} confirmLabel="Discard draft" danger
        message="Your unpublished changes to this section are deleted. What visitors see does not change."
        onConfirm={onDiscard} onCancel={() => setConfirmDiscard(false)} />
    </div>
  );
}
