'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { CATALOG_SPEC, RESERVED_SLUGS, validateSolution, type SolutionCard, type SolutionPageContent } from '@/lib/cms/catalog-spec';
import { fillSpec } from '@/lib/cms/homepage-spec';
import { PAGE_SOLUTIONS_DEFAULT } from '@/lib/cms/catalog-defaults';
import { CMS_STATUSES, CMS_STATUS_LABEL, SLUG_RE, isLive, slugify, type CmsStatus } from '@/lib/cms/types';
import { deleteContent, friendlyError, logActivity, refreshPublicSite, setStatus, startPreview } from './api';
import { Group, SolutionCardForm, SolutionPageForm, SolutionsDocForm } from './CatalogForms';
import ConfirmDialog from './ConfirmDialog';
import DocEditor from './DocEditor';
import LifecycleBar from './LifecycleBar';
import StatusBadge from './StatusBadge';
import { stable } from './stable';
import './cms.css';

const TABLE = 'cms_solutions' as const;
type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;
type Row = {
  id: string; slug: string; kind: 'template' | 'custom'; card: SolutionCard; page: SolutionPageContent | Record<string, never>;
  display_order: number; status: CmsStatus; scheduled_at: string | null; updated_at: string;
};
const STALE = ' The Solutions pages refresh on their own within 5 minutes.';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** Admin → Website → Solutions. */
export default function SolutionsManager() {
  const [tab, setTab] = useState<'list' | 'text'>('list');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CmsStatus>('all');
  const [editing, setEditing] = useState<{ row: Row | null } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey(k => k + 1), []);
  const dirty = useRef(false);
  const onDirty = useCallback((d: boolean) => { dirty.current = d; }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error } = await getSupabase().from('cms_solutions').select('*').order('display_order').order('created_at');
      if (!live) return;
      if (error) { setLoadError(friendlyError(error)); return; }
      setLoadError(null); setRows((data ?? []) as Row[]);
    })();
    return () => { live = false; };
  }, [reloadKey]);

  const visible = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (rows ?? []).filter(r => (statusFilter === 'all' || r.status === statusFilter) && (!n || r.card.title.toLowerCase().includes(n) || r.slug.includes(n)));
  }, [rows, q, statusFilter]);

  if (editing) return <SolutionEditor key={editing.row?.id ?? 'new'} initial={editing.row} templates={(rows ?? []).filter(r => r.kind === 'template')} onClose={() => { setEditing(null); reload(); }} />;

  return (
    <div className="cms-wrap">
      <div className="cms-seg" role="tablist" aria-label="Solutions sections">
        <button type="button" role="tab" aria-selected={tab === 'list'} onClick={() => { if (tab === 'text' && dirty.current && !window.confirm('Leave without saving your changes?')) return; dirty.current = false; setTab('list'); }}>Solutions</button>
        <button type="button" role="tab" aria-selected={tab === 'text'} onClick={() => setTab('text')}>Solutions page text</button>
      </div>

      {tab === 'text' && (
        <DocEditor docKey="page_solutions" defaults={PAGE_SOLUTIONS_DEFAULT} refreshTable="cms_solutions" previewPath="/solutions" onDirtyChange={onDirty}>
          {(v, set) => <SolutionsDocForm v={v} set={set} />}
        </DocEditor>
      )}

      {tab === 'list' && (
        <>
          <div className="cms-toolbar">
            <input className="cms-input" type="search" placeholder="Search solutions…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search solutions" />
            <select className="cms-input cms-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as 'all' | CmsStatus)} aria-label="Filter by status">
              <option value="all">All statuses</option>{CMS_STATUSES.map(s => <option key={s} value={s}>{CMS_STATUS_LABEL[s]}</option>)}
            </select>
            <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ row: null })} disabled={!rows}>New solution</button>
          </div>
          {loadError && <p className="adm-msg adm-msg-err" role="alert">Could not load solutions: {loadError}. Has the Phase 6 migration been run?</p>}
          {!rows && !loadError && <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>}
          {rows && visible.length === 0 && <div className="cms-empty"><p>No solutions match.</p></div>}
          {visible.length > 0 && (
            <div className="cms-table-wrap"><table className="cms-table">
              <thead><tr><th>Solution</th><th>Page</th><th>Status</th><th>Order</th></tr></thead>
              <tbody>{visible.map(r => (
                <tr key={r.id}>
                  <td><button type="button" className="cms-link" onClick={() => setEditing({ row: r })}><strong>{r.card.title}</strong><span>/{r.slug}</span></button></td>
                  <td>{r.kind === 'template' ? 'Edited here' : 'Built in code'}</td>
                  <td><StatusBadge status={r.status} scheduledAt={r.scheduled_at} /></td>
                  <td>{r.display_order}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </>
      )}
    </div>
  );
}

function SolutionEditor({ initial, templates, onClose }: { initial: Row | null; templates: Row[]; onClose: () => void }) {
  const isNew = !initial;
  const [row, setRow] = useState<Row | null>(initial);
  const [copyFrom, setCopyFrom] = useState(templates[0]?.slug ?? '');
  const seed = initial ?? (() => {
    const src = templates.find(t => t.slug === copyFrom) ?? templates[0];
    return src ? { ...src, slug: '', card: { ...clone(src.card), title: `${src.card.title} (copy)`, badge: '' }, page: clone(src.page) } : null;
  })();
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [order, setOrder] = useState(String(initial?.display_order ?? 100));
  const [card, setCard] = useState<SolutionCard>(() => fillSpec<SolutionCard>(CATALOG_SPEC.solution_card, seed?.card));
  const [page, setPage] = useState<SolutionPageContent | null>(() => (seed && seed.kind === 'template' ? fillSpec<SolutionPageContent>(CATALOG_SPEC.solution_page, seed.page) : null));
  const kind: 'template' | 'custom' = row?.kind ?? 'template';
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const snap = (s = slug, o = order, c = card, p = page) => stable({ s, o, c, p });
  const [saved, setSaved] = useState(() => snap());
  const dirty = snap() !== saved;
  const live = !!row && isLive(row.status, row.scheduled_at);

  function startFromCopy(slugToCopy: string) {
    setCopyFrom(slugToCopy);
    const src = templates.find(t => t.slug === slugToCopy); if (!src) return;
    const nc = { ...clone(src.card), title: `${src.card.title} (copy)`, badge: '' }; const np = clone(src.page) as SolutionPageContent;
    setCard(nc); setPage(np); setSaved(snap(slug, order, nc, np));
  }

  async function save(): Promise<Row | null> {
    if (!SLUG_RE.test(slug) || slug.length > 80) { setNotice({ kind: 'err', text: 'The web address can only use lowercase letters, numbers and single hyphens.' }); return null; }
    const ord = Number(order);
    if (!Number.isInteger(ord) || ord < 0 || ord > 9999) { setNotice({ kind: 'err', text: 'Display order must be a whole number from 0 to 9999.' }); return null; }
    const problem = validateSolution(kind, slug, card, page);
    if (problem) { setNotice({ kind: 'err', text: problem }); return null; }
    const fields = { slug, kind, card, page: kind === 'template' ? page : {}, display_order: ord };
    const sb = getSupabase();
    const { data, error } = await (row ? sb.from('cms_solutions').update(fields).eq('id', row.id) : sb.from('cms_solutions').insert(fields)).select('*').single();
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return null; }
    const saved2 = data as Row;
    void logActivity(row ? 'edit' : 'create', TABLE, saved2.id, saved2.slug);
    const oldSlug = row?.slug; setRow(saved2); setSaved(snap());
    if (row && isLive(saved2.status, saved2.scheduled_at)) {
      const ok = await refreshPublicSite(TABLE, [oldSlug, saved2.slug]);
      setNotice(ok ? { kind: 'ok', text: 'Saved. The live pages are updated.' } : { kind: 'warn', text: 'Saved, but the live pages could not be refreshed right now.' + STALE });
    } else setNotice({ kind: 'ok', text: row ? 'Draft saved.' : 'Draft created. Preview it, then publish when you are ready.' });
    return saved2;
  }
  const run = async (fn: () => Promise<void>) => { setBusy(true); setNotice(null); try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); } };
  const onSave = () => run(async () => { await save(); });
  const change = (status: CmsStatus, done: string, at?: string) => run(async () => {
    const r = dirty || !row ? await save() : row; if (!r) return;
    const { refreshed } = await setStatus(TABLE, r.id, status, at);
    const { data } = await getSupabase().from('cms_solutions').select('*').eq('id', r.id).single(); if (data) setRow(data as Row);
    setNotice(refreshed ? { kind: 'ok', text: done } : { kind: 'warn', text: done + ' The live pages could not be refreshed right now.' + STALE });
  });
  const onPreview = () => {
    const tab = window.open('about:blank', '_blank');
    void run(async () => {
      const r = dirty ? await save() : row; if (!r) { tab?.close(); return; }
      try { const url = await startPreview(r.kind === 'template' ? `/${r.slug}` : '/solutions'); if (tab) tab.location.href = url; else window.location.href = url; }
      catch (e) { tab?.close(); throw e; }
    });
  };
  const onDelete = () => run(async () => { if (!row) return; await deleteContent(TABLE, row.id); setConfirmDelete(false); onClose(); });

  const reserved = kind === 'template' && (RESERVED_SLUGS as readonly string[]).includes(slug);
  if (isNew && !seed) return <div className="cms-wrap"><p className="cms-notice cms-notice-err">There is no existing solution to start from. Run the Phase 6 migration first.</p></div>;

  return (
    <div className="cms-wrap">
      <button type="button" className="cms-back" onClick={() => { if (!dirty || window.confirm('Leave without saving your changes?')) onClose(); }}>← All solutions</button>
      <div className="cms-editor-head">
        <h2>{row ? card.title || 'Untitled solution' : 'New solution'}</h2>
        {row && <StatusBadge status={row.status} scheduledAt={row.scheduled_at} />}
        {dirty && <span className="cms-unsaved">Unsaved changes</span>}
      </div>

      <LifecycleBar status={row?.status ?? null} busy={busy} onSave={onSave} onPreview={onPreview}
        onPublish={() => change('published', 'Published. The solution is live.')} onSchedule={iso => change('scheduled', 'Scheduled. It will appear automatically.', iso)}
        onUnpublish={() => change('unpublished', 'Unpublished. It is no longer on the site.')} onArchive={() => change('archived', 'Archived. It is no longer on the site.')}
        onToDraft={() => change('draft', 'Moved back to draft.')} onDelete={() => setConfirmDelete(true)} />
      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}

      <div className="cms-form">
        {isNew && (
          <label className="cms-field"><span>Start from a copy of</span>
            <select className="cms-input" value={copyFrom} onChange={e => startFromCopy(e.target.value)}>{templates.map(t => <option key={t.slug} value={t.slug}>{t.card.title}</option>)}</select>
            <small>The new solution starts with that page&apos;s content, so every section is already filled in. Change what you need.</small>
          </label>
        )}
        {kind === 'custom' && <p className="cms-note">This solution&apos;s page is built in code (it has its own layout), so only its <strong>card</strong> on the Solutions page is managed here. The page itself at /{slug} stays live even if you hide the card.</p>}
        <div className="cms-two">
          <label className="cms-field"><span>Web address</span>
            <div className="cms-slug"><em>/</em><input className="cms-input" value={slug} maxLength={80} disabled={kind === 'custom'} onChange={e => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} /></div>
            {reserved && <small className="cms-warn-text">&quot;{slug}&quot; is already used by another page. Choose a different address.</small>}
            {live && kind === 'template' && row && row.slug !== slug && <small className="cms-warn-text">This page is live. Changing the address breaks links to /{row.slug}.</small>}
          </label>
          <label className="cms-field"><span>Display order <small>lower shows first</small></span><input className="cms-input" type="number" min={0} max={9999} value={order} onChange={e => setOrder(e.target.value)} /></label>
        </div>
        <Group title="Card on the Solutions page" open><SolutionCardForm v={card} set={c => { setCard(c); if (!slugTouched && isNew) setSlug(slugify(c.title.replace(/\(copy\)/i, ''))); }} /></Group>
        {kind === 'template' && page && <Group title="The solution's own page"><SolutionPageForm v={page} set={setPage} /></Group>}
      </div>

      <ConfirmDialog open={confirmDelete} title="Delete this solution?" danger busy={busy} confirmLabel="Delete solution"
        message="The solution and its page are removed. A copy of its final content stays in the revision history." onConfirm={onDelete} onCancel={() => setConfirmDelete(false)} />
    </div>
  );
}
