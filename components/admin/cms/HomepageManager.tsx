'use client';
import { useEffect, useMemo, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { HOMEPAGE_HELP, HOMEPAGE_KEYS, HOMEPAGE_LABEL, type HomepageKey } from '@/lib/cms/homepage-spec';
import { friendlyError, refreshPublicSite, startPreview } from './api';
import HomeSectionEditor from './HomeSectionEditor';
import { stable } from './stable';
import './cms.css';

type Row = { section_key: HomepageKey; display_order: number; is_visible: boolean; status: 'published' | 'unpublished'; content: unknown };
type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;

/** Admin → Website → Homepage: the order of the sections, which are shown, and a door into each one. */
export default function HomepageManager() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  const [order, setOrder] = useState<HomepageKey[]>([]);
  const [loadedOrder, setLoadedOrder] = useState<HomepageKey[]>([]);
  const [editing, setEditing] = useState<HomepageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const sb = getSupabase();
      const [s, d] = await Promise.all([
        sb.from('cms_homepage_sections').select('section_key,display_order,is_visible,status,content').order('display_order'),
        sb.from('cms_homepage_drafts').select('section_key,content'),
      ]);
      if (!live) return;
      if (s.error || d.error) { setLoadError(friendlyError(s.error ?? d.error)); return; }
      const list = ((s.data ?? []) as Row[]).filter(r => (HOMEPAGE_KEYS as readonly string[]).includes(r.section_key));
      setLoadError(null); setRows(list);
      setDrafts(new Map((d.data ?? []).map(x => [x.section_key as string, stable(x.content)])));
      const o = list.map(r => r.section_key); setOrder(o); setLoadedOrder(o);
    })();
    return () => { live = false; };
  }, [reloadKey]);

  const byKey = useMemo(() => new Map((rows ?? []).map(r => [r.section_key, r])), [rows]);
  const orderDirty = order.join() !== loadedOrder.join();
  const reload = () => setReloadKey(k => k + 1);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setNotice(null);
    try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); }
  };
  const refreshed = async (done: string) => {
    const ok = await refreshPublicSite('cms_homepage', []);
    setNotice(ok ? { kind: 'ok', text: done } : { kind: 'warn', text: done + ' The homepage could not be refreshed right now; it updates on its own within 5 minutes.' });
  };

  const move = (i: number, by: -1 | 1) => { const j = i + by; if (j < 0 || j >= order.length) return; const n = order.slice(); [n[i], n[j]] = [n[j], n[i]]; setOrder(n); };
  const saveOrder = () => run(async () => {
    const { error } = await getSupabase().rpc('cms_reorder_homepage_sections', { p_keys: order });
    if (error) throw new Error(friendlyError(error));
    reload(); await refreshed('Order saved. The homepage now follows it.');
  });
  const toggle = (key: HomepageKey, visible: boolean) => run(async () => {
    const { error } = await getSupabase().rpc('cms_set_homepage_visibility', { p_key: key, p_visible: visible });
    if (error) throw new Error(friendlyError(error));
    reload(); await refreshed(visible ? 'Section shown.' : 'Section hidden. Its content is kept.');
  });
  const openEditor = (key: HomepageKey) => { if (orderDirty && !window.confirm('You have an unsaved order change. Edit anyway? (The new order will be lost.)')) return; setEditing(key); };
  const onPreview = () => {
    const tab = window.open('about:blank', '_blank');
    void run(async () => { try { const url = await startPreview('/'); if (tab) tab.location.href = url; else window.location.href = url; } catch (e) { tab?.close(); throw e; } });
  };

  if (editing) return <HomeSectionEditor key={editing} sectionKey={editing} onClose={() => { setEditing(null); reload(); }} />;

  return (
    <div className="cms-wrap">
      <div className="cms-toolbar">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onPreview} disabled={busy}>Preview homepage (with drafts)</button>
        <a className="adm-btn adm-btn-ghost" href="/" target="_blank" rel="noopener noreferrer">View live homepage</a>
        {orderDirty && <button type="button" className="adm-btn adm-btn-primary" onClick={saveOrder} disabled={busy}>Save new order</button>}
        {orderDirty && <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setOrder(loadedOrder)} disabled={busy}>Undo order change</button>}
      </div>
      <p className="cms-hint" style={{ margin: '0 0 1rem' }}>Sections appear on the homepage in this order. Switch a section off to hide it without losing its content. Edits stay private as a draft until you publish them.</p>

      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}
      {loadError && <p className="adm-msg adm-msg-err" role="alert">Could not load the homepage sections: {loadError}</p>}
      {!rows && !loadError && <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>}
      {rows && rows.length === 0 && <div className="cms-empty"><h2>No sections found</h2><p>Run the homepage database migration (20261201180000_cms_homepage.sql), then reload. Until then the website shows its built-in homepage.</p></div>}

      <div className="cms-hp-list">
        {order.map((key, i) => {
          const r = byKey.get(key); if (!r) return null;
          const pending = drafts.has(key) && drafts.get(key) !== stable(r.content);
          return (
            <div className={'cms-hp-row' + (r.is_visible ? '' : ' cms-hp-off')} key={key}>
              <div className="cms-hp-move">
                <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, -1)} disabled={i === 0 || busy} aria-label={`Move ${HOMEPAGE_LABEL[key]} up`}>↑</button>
                <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, 1)} disabled={i === order.length - 1 || busy} aria-label={`Move ${HOMEPAGE_LABEL[key]} down`}>↓</button>
              </div>
              <div className="cms-hp-main">
                <strong>{HOMEPAGE_LABEL[key]}</strong>
                <span>{HOMEPAGE_HELP[key]}</span>
              </div>
              <div className="cms-hp-state">
                <span className={'cms-badge ' + (r.status === 'published' ? 'cms-badge-published' : 'cms-badge-draft')}>{r.status === 'published' ? 'Published' : 'Not published'}</span>
                {pending && <span className="cms-badge cms-badge-scheduled">Draft changes</span>}
              </div>
              <label className="cms-check cms-hp-show"><input type="checkbox" checked={r.is_visible} disabled={busy} onChange={e => toggle(key, e.target.checked)} /> Shown</label>
              <button type="button" className="adm-btn adm-btn-primary" onClick={() => openEditor(key)}>Edit</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
