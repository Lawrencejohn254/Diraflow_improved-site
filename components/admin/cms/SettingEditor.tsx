'use client';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getSupabase } from '@/lib/supabase';
import { DEFAULTS, SETTING_LABEL, draftKey, validateSetting, type SettingKey, type SettingValueMap } from '@/lib/cms/site-config';
import { friendlyError, refreshPublicSite, startPreview } from './api';
import ConfirmDialog from './ConfirmDialog';
import './cms.css';

type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;
type Revision = { id: string; created_at: string; content: unknown };

/** Brings stored JSON up to the current shape (new optional fields get their defaults). */
const withDefaults = <K extends SettingKey>(k: K, raw: unknown): SettingValueMap[K] =>
  ({ ...DEFAULTS[k], ...(typeof raw === 'object' && raw !== null ? raw : {}) }) as SettingValueMap[K];

/**
 * The same draft → preview → publish flow for every global setting.
 * The live value is never touched until Publish; drafts are private to administrators.
 */
export default function SettingEditor<K extends SettingKey>({ settingKey, onDirtyChange, children }: {
  settingKey: K;
  onDirtyChange?: (dirty: boolean) => void;
  children: (value: SettingValueMap[K], set: (v: SettingValueMap[K]) => void) => ReactNode;
}) {
  const [value, setValue] = useState<SettingValueMap[K]>(DEFAULTS[settingKey]);
  const [baseline, setBaseline] = useState(() => JSON.stringify(DEFAULTS[settingKey]));
  const [hasDraft, setHasDraft] = useState(false);
  const [hasLive, setHasLive] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const dirty = loaded && JSON.stringify(value) !== baseline;
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  useEffect(() => {
    let live = true;
    (async () => {
      const sb = getSupabase();
      const [rows, revs] = await Promise.all([
        sb.from('cms_settings').select('key,value').in('key', [settingKey, draftKey(settingKey)]),
        sb.from('cms_revisions').select('id,created_at,content').eq('content_type', 'cms_settings').eq('content_key', settingKey).order('created_at', { ascending: false }).limit(8),
      ]);
      if (!live) return;
      if (rows.error) { setNotice({ kind: 'err', text: 'Could not load these settings: ' + friendlyError(rows.error) }); setLoaded(true); return; }
      const byKey = new Map((rows.data ?? []).map(r => [r.key as string, r.value as unknown]));
      const draft = byKey.get(draftKey(settingKey)); const published = byKey.get(settingKey);
      const start = withDefaults(settingKey, draft ?? published);
      setValue(start); setBaseline(JSON.stringify(start));
      setHasDraft(draft !== undefined); setHasLive(published !== undefined);
      setRevisions((revs.data ?? []) as Revision[]);
      setLoaded(true);
    })();
    return () => { live = false; };
  }, [settingKey, reloadKey]);

  const reload = useCallback(() => setReloadKey(k => k + 1), []);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setNotice(null);
    try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); }
  };

  /** Validates and stores the draft (never public). Returns false if it was refused. */
  async function saveDraft(): Promise<boolean> {
    const problem = validateSetting(settingKey, value);
    if (problem) { setNotice({ kind: 'err', text: problem }); return false; }
    const { error } = await getSupabase().from('cms_settings').upsert({ key: draftKey(settingKey), value, is_public: false }, { onConflict: 'key' });
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return false; }
    setBaseline(JSON.stringify(value)); setHasDraft(true);
    return true;
  }

  const onSave = () => run(async () => { if (await saveDraft()) setNotice({ kind: 'ok', text: 'Draft saved. Visitors still see the published version.' }); });

  const onPreview = () => {
    const tab = window.open('about:blank', '_blank');
    void run(async () => {
      if ((dirty || !hasDraft) && !(await saveDraft())) { tab?.close(); return; }
      try {
        const url = await startPreview('/');
        if (tab) tab.location.href = url; else window.location.href = url;
      } catch (e) { tab?.close(); throw e; }
    });
  };

  const onPublish = () => run(async () => {
    if ((dirty || !hasDraft) && !(await saveDraft())) return;
    const { error } = await getSupabase().rpc('cms_publish_setting', { p_key: settingKey });
    if (error) throw new Error(friendlyError(error));
    const ok = await refreshPublicSite('cms_settings', []);
    setHasDraft(false); setHasLive(true);
    reload();
    setNotice(ok ? { kind: 'ok', text: 'Published. The whole site now shows this.' }
      : { kind: 'warn', text: 'Published, but the live pages could not be refreshed right now. They update on their own within 5 minutes.' });
  });

  const onDiscard = () => run(async () => {
    const { error } = await getSupabase().rpc('cms_discard_setting_draft', { p_key: settingKey });
    if (error) throw new Error(friendlyError(error));
    setConfirmDiscard(false); reload();
    setNotice({ kind: 'ok', text: 'Draft discarded. Showing the published version.' });
  });

  const nothingToPublish = !dirty && !hasDraft;
  const state = useMemo(() => (dirty ? 'Unsaved changes' : hasDraft ? 'Draft saved, not published' : hasLive ? 'Published' : 'Not saved yet (showing built-in defaults)'), [dirty, hasDraft, hasLive]);

  if (!loaded) return <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>;

  return (
    <div>
      <div className="cms-editor-head">
        <h2>{SETTING_LABEL[settingKey]}</h2>
        <span className={'cms-badge ' + (dirty ? 'cms-badge-unpublished' : hasDraft ? 'cms-badge-scheduled' : 'cms-badge-published')}>{state}</span>
      </div>

      <div className="cms-bar" role="group" aria-label="Publishing">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onSave} disabled={busy || (!dirty && hasDraft)}>Save draft</button>
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onPreview} disabled={busy}>Preview on site</button>
        <button type="button" className="adm-btn adm-btn-primary" onClick={onPublish} disabled={busy || nothingToPublish}>Publish</button>
        {hasDraft && <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => setConfirmDiscard(true)} disabled={busy}>Discard draft</button>}
      </div>

      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}

      <div className="cms-form">{children(value, setValue)}</div>

      {revisions.length > 0 && (
        <details className="cms-revs">
          <summary>Previous versions ({revisions.length})</summary>
          <p className="cms-hint">Each entry is a version that was live before a newer one replaced it. Loading one puts it in the form as an unsaved change; nothing goes live until you publish.</p>
          <ul>{revisions.map(r => (
            <li key={r.id}>
              <span>Replaced {new Date(r.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
              <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => { setValue(withDefaults(settingKey, r.content)); setNotice({ kind: 'ok', text: 'Loaded as unsaved changes. Review it, then save or publish.' }); }}>Load</button>
            </li>
          ))}</ul>
        </details>
      )}

      <ConfirmDialog open={confirmDiscard} title="Discard this draft?" busy={busy} confirmLabel="Discard draft" danger
        message="Your unpublished changes to this section are deleted. What visitors see does not change."
        onConfirm={onDiscard} onCancel={() => setConfirmDiscard(false)} />
    </div>
  );
}
