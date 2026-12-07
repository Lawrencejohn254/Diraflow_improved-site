'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { CATALOG_SPEC, validateCatalog, type IndustryCard, type IndustryDetail } from '@/lib/cms/catalog-spec';
import { fillSpec } from '@/lib/cms/homepage-spec';
import { PAGE_INDUSTRIES_DEFAULT } from '@/lib/cms/catalog-defaults';
import { CMS_STATUSES, CMS_STATUS_LABEL, SLUG_RE, isLive, slugify, type CmsStatus } from '@/lib/cms/types';
import { deleteContent, friendlyError, logActivity, refreshPublicSite, setStatus, startPreview } from './api';
import { Group, IndustriesDocForm, IndustryCardForm, IndustryDetailForm } from './CatalogForms';
import ConfirmDialog from './ConfirmDialog';
import DocEditor from './DocEditor';
import { ToggleInput } from './FormParts';
import LifecycleBar from './LifecycleBar';
import StatusBadge from './StatusBadge';
import { stable } from './stable';
import './cms.css';

const TABLE = 'cms_industries' as const;
type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;
type Row = {
  id: string; slug: string; show_card: boolean; card: IndustryCard; detail: IndustryDetail;
  display_order: number; status: CmsStatus; scheduled_at: string | null; updated_at: string;
};
const STALE = ' The Industries pages refresh on their own within 5 minutes.';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** Admin → Website → Industries. */
export default function IndustriesManager() {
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
      const { data, error } = await getSupabase().from('cms_industries').select('*').order('display_order').order('created_at');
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

  if (editing) return <IndustryEditor key={editing.row?.id ?? 'new'} initial={editing.row} all={rows ?? []} onClose={() => { setEditing(null); reload(); }} />;

  return (
    <div className="cms-wrap">
      <div className="cms-seg" role="tablist" aria-label="Industries sections">
        <button type="button" role="tab" aria-selected={tab === 'list'} onClick={() => { if (tab === 'text' && dirty.current && !window.confirm('Leave without saving your changes?')) return; dirty.current = false; setTab('list'); }}>Industries</button>
        <button type="button" role="tab" aria-selected={tab === 'text'} onClick={() => setTab('text')}>Industries page text</button>
      </div>

      {tab === 'text' && (
        <DocEditor docKey="page_industries" defaults={PAGE_INDUSTRIES_DEFAULT} refreshTable="cms_industries" previewPath="/industries" onDirtyChange={onDirty}>
          {(v, set) => <IndustriesDocForm v={v} set={set} />}
        </DocEditor>
      )}

      {tab === 'list' && (
        <>
          <div className="cms-toolbar">
            <input className="cms-input" type="search" placeholder="Search industries…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search industries" />
            <select className="cms-input cms-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as 'all' | CmsStatus)} aria-label="Filter by status">
              <option value="all">All statuses</option>{CMS_STATUSES.map(s => <option key={s} value={s}>{CMS_STATUS_LABEL[s]}</option>)}
            </select>
            <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ row: null })} disabled={!rows || rows.length === 0}>New industry</button>
          </div>
          {loadError && <p className="adm-msg adm-msg-err" role="alert">Could not load industries: {loadError}. Has the Phase 6 migration been run?</p>}
          {!rows && !loadError && <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>}
          {rows && visible.length === 0 && <div className="cms-empty"><p>No industries match.</p></div>}
          {visible.length > 0 && (
            <div className="cms-table-wrap"><table className="cms-table">
              <thead><tr><th>Industry</th><th>Card on the page</th><th>Status</th><th>Order</th></tr></thead>
              <tbody>{visible.map(r => (
                <tr key={r.id}>
                  <td><button type="button" className="cms-link" onClick={() => setEditing({ row: r })}><strong>{r.card.title}</strong><span>?industry={r.slug}</span></button></td>
                  <td>{r.show_card ? (r.card.dark ? 'Shown (featured row)' : 'Shown') : 'Not shown'}</td>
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

function IndustryEditor({ initial, all, onClose }: { initial: Row | null; all: Row[]; onClose: () => void }) {
  const isNew = !initial;
  const [row, setRow] = useState<Row | null>(initial);
  const [copyFrom, setCopyFrom] = useState(all.find(r => !r.card.dark)?.slug ?? all[0]?.slug ?? '');
  const seedFor = (slugToCopy: string) => {
    const src = all.find(r => r.slug === slugToCopy) ?? all[0];
    return src ? { card: { ...clone(src.card), title: `${src.card.title} (copy)`, dark: false, link: '', show_email: false }, detail: { ...clone(src.detail), title: `${src.detail.title} (copy)` } } : null;
  };
  const seed = initial ? { card: initial.card, detail: initial.detail } : seedFor(copyFrom);
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [order, setOrder] = useState(String(initial?.display_order ?? 100));
  const [showCard, setShowCard] = useState(initial?.show_card ?? true);
  const [card, setCard] = useState<IndustryCard>(() => fillSpec<IndustryCard>(CATALOG_SPEC.industry_card, seed?.card));
  const [detail, setDetail] = useState<IndustryDetail>(() => fillSpec<IndustryDetail>(CATALOG_SPEC.industry_detail, seed?.detail));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const snap = (s = slug, o = order, sc = showCard, c = card, d = detail) => stable({ s, o, sc, c, d });
  const [saved, setSaved] = useState(() => snap());
  const dirty = snap() !== saved;
  const live = !!row && isLive(row.status, row.scheduled_at);

  function startFromCopy(s: string) {
    setCopyFrom(s); const n = seedFor(s); if (!n) return;
    const nc = fillSpec<IndustryCard>(CATALOG_SPEC.industry_card, n.card); const nd = fillSpec<IndustryDetail>(CATALOG_SPEC.industry_detail, n.detail);
    setCard(nc); setDetail(nd); setSaved(snap(slug, order, showCard, nc, nd));
  }

  async function save(): Promise<Row | null> {
    if (!SLUG_RE.test(slug) || slug.length > 80) { setNotice({ kind: 'err', text: 'The web address can only use lowercase letters, numbers and single hyphens.' }); return null; }
    const ord = Number(order);
    if (!Number.isInteger(ord) || ord < 0 || ord > 9999) { setNotice({ kind: 'err', text: 'Display order must be a whole number from 0 to 9999.' }); return null; }
    const problem = validateCatalog('industry_card', card) ?? validateCatalog('industry_detail', detail);
    if (problem) { setNotice({ kind: 'err', text: problem }); return null; }
    const fields = { slug, show_card: showCard, card, detail, display_order: ord };
    const sb = getSupabase();
    const { data, error } = await (row ? sb.from('cms_industries').update(fields).eq('id', row.id) : sb.from('cms_industries').insert(fields)).select('*').single();
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return null; }
    const out = data as Row;
    void logActivity(row ? 'edit' : 'create', TABLE, out.id, out.slug);
    setRow(out); setSaved(snap());
    if (row && isLive(out.status, out.scheduled_at)) {
      const ok = await refreshPublicSite(TABLE, []);
      setNotice(ok ? { kind: 'ok', text: 'Saved. The live pages are updated.' } : { kind: 'warn', text: 'Saved, but the live pages could not be refreshed right now.' + STALE });
    } else setNotice({ kind: 'ok', text: row ? 'Draft saved.' : 'Draft created. Preview it, then publish when you are ready.' });
    return out;
  }
  const run = async (fn: () => Promise<void>) => { setBusy(true); setNotice(null); try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); } };
  const onSave = () => run(async () => { await save(); });
  const change = (status: CmsStatus, done: string, at?: string) => run(async () => {
    const r = dirty || !row ? await save() : row; if (!r) return;
    const { refreshed } = await setStatus(TABLE, r.id, status, at);
    const { data } = await getSupabase().from('cms_industries').select('*').eq('id', r.id).single(); if (data) setRow(data as Row);
    setNotice(refreshed ? { kind: 'ok', text: done } : { kind: 'warn', text: done + ' The live pages could not be refreshed right now.' + STALE });
  });
  const onPreview = () => {
    const tab = window.open('about:blank', '_blank');
    void run(async () => {
      const r = dirty ? await save() : row; if (!r) { tab?.close(); return; }
      try { const url = await startPreview(`/industry-detail?industry=${encodeURIComponent(r.slug)}`); if (tab) tab.location.href = url; else window.location.href = url; }
      catch (e) { tab?.close(); throw e; }
    });
  };
  const onDelete = () => run(async () => { if (!row) return; await deleteContent(TABLE, row.id); setConfirmDelete(false); onClose(); });

  if (!seed) return <div className="cms-wrap"><p className="cms-notice cms-notice-err">There is no existing industry to start from. Run the Phase 6 migration first.</p></div>;

  return (
    <div className="cms-wrap">
      <button type="button" className="cms-back" onClick={() => { if (!dirty || window.confirm('Leave without saving your changes?')) onClose(); }}>← All industries</button>
      <div className="cms-editor-head">
        <h2>{row ? card.title || 'Untitled industry' : 'New industry'}</h2>
        {row && <StatusBadge status={row.status} scheduledAt={row.scheduled_at} />}
        {dirty && <span className="cms-unsaved">Unsaved changes</span>}
      </div>
      <LifecycleBar status={row?.status ?? null} busy={busy} onSave={onSave} onPreview={onPreview}
        onPublish={() => change('published', 'Published. The industry is live.')} onSchedule={iso => change('scheduled', 'Scheduled. It will appear automatically.', iso)}
        onUnpublish={() => change('unpublished', 'Unpublished. It is no longer on the site.')} onArchive={() => change('archived', 'Archived. It is no longer on the site.')}
        onToDraft={() => change('draft', 'Moved back to draft.')} onDelete={() => setConfirmDelete(true)} />
      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}

      <div className="cms-form">
        {isNew && (
          <label className="cms-field"><span>Start from a copy of</span>
            <select className="cms-input" value={copyFrom} onChange={e => startFromCopy(e.target.value)}>{all.map(t => <option key={t.slug} value={t.slug}>{t.card.title}</option>)}</select>
            <small>The new industry starts with that one&apos;s content so every field is filled in. Change what you need.</small>
          </label>
        )}
        <div className="cms-two">
          <label className="cms-field"><span>Web address (the part after ?industry=)</span>
            <input className="cms-input" value={slug} maxLength={80} onChange={e => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
            {live && row && row.slug !== slug && <small className="cms-warn-text">This industry is live. Changing the address breaks links that use ?industry={row.slug}.</small>}
          </label>
          <label className="cms-field"><span>Display order <small>lower shows first</small></span><input className="cms-input" type="number" min={0} max={9999} value={order} onChange={e => setOrder(e.target.value)} /></label>
        </div>
        <ToggleInput label="Show a card for this industry on the Industries page" checked={showCard} onChange={setShowCard} hint="Switch off to keep the detail page without a card (the detail page is reached by its link)." />
        <Group title="Card on the Industries page" open><IndustryCardForm v={card} set={c => { setCard(c); if (!slugTouched && isNew) setSlug(slugify(c.title.replace(/\(copy\)/i, ''))); }} /></Group>
        <Group title="Detail page"><IndustryDetailForm v={detail} set={setDetail} /></Group>
      </div>

      <ConfirmDialog open={confirmDelete} title="Delete this industry?" danger busy={busy} confirmLabel="Delete industry"
        message="The industry, its card and detail page are removed. A copy of its final content stays in the revision history." onConfirm={onDelete} onCancel={() => setConfirmDelete(false)} />
    </div>
  );
}
