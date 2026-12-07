'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { CMS_STATUSES, CMS_STATUS_LABEL, SLUG_RE, isLive, pagePath, pageSeoKey, slugify, type CmsPage, type CmsSeo, type CmsStatus } from '@/lib/cms/types';
import { deleteContent, friendlyError, logActivity, refreshPublicSite, setStatus, startPreview } from './api';
import ConfirmDialog from './ConfirmDialog';
import LifecycleBar from './LifecycleBar';
import StatusBadge from './StatusBadge';
import './cms.css';

const TABLE = 'cms_pages' as const;
type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;
const STALE_NOTE = ' The live site refreshes on its own within 5 minutes.';

export default function PagesManager() {
  const [rows, setRows] = useState<CmsPage[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CmsStatus>('all');
  const [editing, setEditing] = useState<{ page: CmsPage | null } | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey(k => k + 1), []);
  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error } = await getSupabase().from('cms_pages').select('*').order('updated_at', { ascending: false });
      if (!live) return;
      if (error) { setLoadError(friendlyError(error)); return; }
      setLoadError(null); setRows((data ?? []) as CmsPage[]);
    })();
    return () => { live = false; };
  }, [reloadKey]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows ?? []).filter(r => (statusFilter === 'all' || r.status === statusFilter)
      && (!needle || r.title.toLowerCase().includes(needle) || r.slug.includes(needle)));
  }, [rows, q, statusFilter]);

  if (editing) {
    return <PageEditor key={editing.page?.id ?? 'new'} initial={editing.page} onClose={() => { setEditing(null); reload(); }} />;
  }

  return (
    <div className="cms-wrap">
      <div className="cms-toolbar">
        <input className="cms-input" type="search" placeholder="Search pages…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search pages" />
        <select className="cms-input cms-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as 'all' | CmsStatus)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {CMS_STATUSES.map(s => <option key={s} value={s}>{CMS_STATUS_LABEL[s]}</option>)}
        </select>
        <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ page: null })}>New page</button>
      </div>

      {loadError && <p className="adm-msg adm-msg-err" role="alert">Could not load pages: {loadError}</p>}
      {!rows && !loadError && <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>}

      {rows && rows.length === 0 && (
        <div className="cms-empty">
          <h2>No pages yet</h2>
          <p>Create a page, preview it, then publish it. It appears on the website without a redeploy.</p>
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ page: null })}>Create the first page</button>
        </div>
      )}
      {rows && rows.length > 0 && visible.length === 0 && <div className="cms-empty"><p>No pages match your search.</p></div>}

      {visible.length > 0 && (
        <div className="cms-table-wrap">
          <table className="cms-table">
            <thead><tr><th>Page</th><th>Status</th><th>Last updated</th></tr></thead>
            <tbody>
              {visible.map(r => (
                <tr key={r.id}>
                  <td><button type="button" className="cms-link" onClick={() => setEditing({ page: r })}><strong>{r.title}</strong><span>{pagePath(r.slug)}</span></button></td>
                  <td><StatusBadge status={r.status} scheduledAt={r.scheduled_at} /></td>
                  <td>{new Date(r.updated_at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PageEditor({ initial, onClose }: { initial: CmsPage | null; onClose: () => void }) {
  const [page, setPage] = useState<CmsPage | null>(initial);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [body, setBody] = useState(String(initial?.content?.body ?? ''));
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDesc, setSeoDesc] = useState('');
  const [noindex, setNoindex] = useState(false);
  const [hadSeo, setHadSeo] = useState(false);
  const [saved, setSaved] = useState(() => JSON.stringify([initial?.title ?? '', initial?.slug ?? '', String(initial?.content?.body ?? ''), '', '', false]));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const snapshot = (t = title, s = slug, b = body, st = seoTitle, sd = seoDesc, n = noindex) => JSON.stringify([t, s, b, st, sd, n]);
  const dirty = snapshot() !== saved;

  // Load this page's SEO row (if it has one) once.
  useEffect(() => {
    let live = true;
    (async () => {
      let st = '', sd = '', n = false, had = false;
      if (initial) {
        const { data } = await getSupabase().from('cms_seo').select('*').eq('page_key', pageSeoKey(initial.slug)).maybeSingle<CmsSeo>();
        if (data) { st = data.title ?? ''; sd = data.description ?? ''; n = data.noindex; had = true; }
      }
      if (!live) return;
      setSeoTitle(st); setSeoDesc(sd); setNoindex(n); setHadSeo(had);
      setSaved(JSON.stringify([initial?.title ?? '', initial?.slug ?? '', String(initial?.content?.body ?? ''), st, sd, n]));
    })();
    return () => { live = false; };
  }, [initial]);

  const live = !!page && isLive(page.status, page.scheduled_at);

  function onTitle(v: string) { setTitle(v); if (!slugTouched) setSlug(slugify(v)); }

  /** Validates and writes the fields. Returns the saved page, or null (with the reason shown). */
  async function save(): Promise<CmsPage | null> {
    if (!title.trim()) { setNotice({ kind: 'err', text: 'Enter a title.' }); return null; }
    if (!SLUG_RE.test(slug) || slug.length > 80) { setNotice({ kind: 'err', text: 'The web address can only use lowercase letters, numbers and single hyphens.' }); return null; }
    if (seoTitle.length > 120) { setNotice({ kind: 'err', text: 'The search title is limited to 120 characters.' }); return null; }
    if (seoDesc.length > 320) { setNotice({ kind: 'err', text: 'The search description is limited to 320 characters.' }); return null; }

    const sb = getSupabase();
    const oldSlug = page?.slug ?? null;
    const content = { ...(page?.content ?? {}), body };
    const q = page
      ? sb.from('cms_pages').update({ title: title.trim(), slug, content }).eq('id', page.id)
      : sb.from('cms_pages').insert({ title: title.trim(), slug, content });
    const { data, error } = await q.select('*').single();
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return null; }
    const row = data as CmsPage;

    // Search settings live in cms_seo, keyed by the page address.
    const wantsSeo = !!(seoTitle.trim() || seoDesc.trim() || noindex);
    if (wantsSeo) {
      const { error: sErr } = await sb.from('cms_seo').upsert({ page_key: pageSeoKey(slug), title: seoTitle.trim() || null, description: seoDesc.trim() || null, noindex }, { onConflict: 'page_key' });
      if (sErr) { setNotice({ kind: 'err', text: 'The page was saved, but the search settings were not: ' + friendlyError(sErr) }); setPage(row); return null; }
    }
    if (oldSlug && (oldSlug !== slug || (!wantsSeo && hadSeo))) await sb.from('cms_seo').delete().eq('page_key', pageSeoKey(oldSlug));
    setHadSeo(wantsSeo);

    void logActivity(page ? 'edit' : 'create', TABLE, row.id, row.slug);
    setPage(row); setSaved(snapshot());

    if (page && isLive(row.status, row.scheduled_at)) {
      const ok = await refreshPublicSite(TABLE, [oldSlug, row.slug]);
      setNotice(ok ? { kind: 'ok', text: 'Saved. The live page is updated.' } : { kind: 'warn', text: 'Saved, but the live page could not be refreshed right now.' + STALE_NOTE });
    } else {
      setNotice({ kind: 'ok', text: page ? 'Draft saved.' : 'Draft created. Preview it, then publish when you are ready.' });
    }
    return row;
  }

  /** Runs an action with the busy state, and reports the outcome in one place. */
  async function run(fn: () => Promise<void>) {
    setBusy(true); setNotice(null);
    try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); }
  }

  const onSave = () => run(async () => { await save(); });

  /** Saves pending edits first, so a status change never applies to an older version of the text. */
  const change = (status: CmsStatus, done: string, scheduledAt?: string) => run(async () => {
    const row = dirty || !page ? await save() : page;
    if (!row) return;
    const { refreshed } = await setStatus(TABLE, row.id, status, scheduledAt);
    const { data } = await getSupabase().from('cms_pages').select('*').eq('id', row.id).single();
    if (data) setPage(data as CmsPage);
    setNotice(refreshed ? { kind: 'ok', text: done } : { kind: 'warn', text: done + ' The live page could not be refreshed right now.' + STALE_NOTE });
  });

  const onPreview = () => {
    // Open the tab inside the click so pop-up blockers allow it, then point it at the preview.
    const tab = window.open('about:blank', '_blank');
    void run(async () => {
      const row = dirty ? await save() : page;
      if (!row) { tab?.close(); return; }
      try {
        const url = await startPreview(pagePath(row.slug));
        if (tab) tab.location.href = url; else window.location.href = url;
      } catch (e) { tab?.close(); throw e; }
    });
  };

  const onDelete = () => run(async () => {
    if (!page) return;
    await deleteContent(TABLE, page.id);
    setConfirmDelete(false); onClose();
  });

  return (
    <div className="cms-wrap">
      <button type="button" className="cms-back" onClick={() => { if (!dirty || window.confirm('Leave without saving your changes?')) onClose(); }}>← All pages</button>

      <div className="cms-editor-head">
        <h2>{page ? page.title || 'Untitled page' : 'New page'}</h2>
        {page && <StatusBadge status={page.status} scheduledAt={page.scheduled_at} />}
        {dirty && <span className="cms-unsaved">Unsaved changes</span>}
      </div>

      <LifecycleBar
        status={page?.status ?? null} busy={busy}
        onSave={onSave} onPreview={onPreview}
        onPublish={() => change('published', 'Published. The page is live.')}
        onSchedule={iso => change('scheduled', 'Scheduled. The page will go live automatically.', iso)}
        onUnpublish={() => change('unpublished', 'Unpublished. The page is no longer visible to visitors.')}
        onArchive={() => change('archived', 'Archived. The page is no longer visible to visitors.')}
        onToDraft={() => change('draft', 'Moved back to draft.')}
        onDelete={() => setConfirmDelete(true)}
      />

      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}

      <div className="cms-form">
        <label className="cms-field"><span>Title</span>
          <input className="cms-input" value={title} maxLength={200} onChange={e => onTitle(e.target.value)} />
        </label>
        <label className="cms-field"><span>Web address</span>
          <div className="cms-slug"><em>/p/</em>
            <input className="cms-input" value={slug} maxLength={80} onChange={e => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
          </div>
          {live && page && page.slug !== slug && <small className="cms-warn-text">This page is live. Changing the address breaks links to {pagePath(page.slug)}.</small>}
        </label>
        <label className="cms-field"><span>Content</span>
          <textarea className="cms-input cms-body" rows={14} value={body} onChange={e => setBody(e.target.value)} />
          <small>Plain text for now. Leave a blank line between paragraphs. Rich text arrives with the blog editor.</small>
        </label>

        <fieldset className="cms-fieldset">
          <legend>Search appearance</legend>
          <label className="cms-field"><span>Search title <small>{seoTitle.length}/120</small></span>
            <input className="cms-input" value={seoTitle} maxLength={120} onChange={e => setSeoTitle(e.target.value)} placeholder={title} />
          </label>
          <label className="cms-field"><span>Search description <small>{seoDesc.length}/320</small></span>
            <textarea className="cms-input" rows={3} value={seoDesc} maxLength={320} onChange={e => setSeoDesc(e.target.value)} />
          </label>
          <label className="cms-check"><input type="checkbox" checked={noindex} onChange={e => setNoindex(e.target.checked)} /> Ask search engines not to list this page</label>
        </fieldset>
      </div>

      <ConfirmDialog open={confirmDelete} title="Delete this page?" danger busy={busy} confirmLabel="Delete page"
        message="The page and its address are removed. A copy of its final content stays in the revision history."
        onConfirm={onDelete} onCancel={() => setConfirmDelete(false)} />
    </div>
  );
}
