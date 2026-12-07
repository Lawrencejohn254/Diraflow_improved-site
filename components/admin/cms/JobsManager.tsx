'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { CMS_STATUSES, CMS_STATUS_LABEL, SLUG_RE, isLive, slugify, type CmsStatus } from '@/lib/cms/types';
import {
  deadlinePassed, draftsFromQuestions, jobAcceptsApplications, linesOf, questionsFromDrafts, validateLines, validateQuestionDrafts,
  type CmsJob, type QuestionDraft,
} from '@/lib/cms/job-types';
import { deleteContent, friendlyError, logActivity, refreshPublicSite, setStatus, startPreview } from './api';
import ConfirmDialog from './ConfirmDialog';
import LifecycleBar from './LifecycleBar';
import QuestionBuilder from './QuestionBuilder';
import StatusBadge from './StatusBadge';
import './cms.css';

const TABLE = 'cms_jobs' as const;
type Notice = { kind: 'ok' | 'warn' | 'err'; text: string } | null;
const STALE_NOTE = ' The careers page refreshes on its own within 5 minutes.';

export default function JobsManager() {
  const [rows, setRows] = useState<CmsJob[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CmsStatus>('all');
  const [editing, setEditing] = useState<{ job: CmsJob | null } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey(k => k + 1), []);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error } = await getSupabase().from('cms_jobs').select('*').order('display_order').order('created_at');
      if (!live) return;
      if (error) { setLoadError(friendlyError(error)); return; }
      setLoadError(null); setRows((data ?? []) as CmsJob[]);
    })();
    return () => { live = false; };
  }, [reloadKey]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows ?? []).filter(r => (statusFilter === 'all' || r.status === statusFilter)
      && (!needle || r.title.toLowerCase().includes(needle) || r.slug.includes(needle)));
  }, [rows, q, statusFilter]);

  if (editing) return <JobEditor key={editing.job?.id ?? 'new'} initial={editing.job} onClose={() => { setEditing(null); reload(); }} />;

  return (
    <div className="cms-wrap">
      <div className="cms-toolbar">
        <input className="cms-input" type="search" placeholder="Search jobs…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search jobs" />
        <select className="cms-input cms-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as 'all' | CmsStatus)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {CMS_STATUSES.map(s => <option key={s} value={s}>{CMS_STATUS_LABEL[s]}</option>)}
        </select>
        <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ job: null })}>New job</button>
      </div>

      {loadError && <p className="adm-msg adm-msg-err" role="alert">Could not load jobs: {loadError}</p>}
      {!rows && !loadError && <div className="adm-boot" style={{ minHeight: 160 }}><span className="adm-spinner" /></div>}
      {rows && rows.length === 0 && (
        <div className="cms-empty">
          <h2>No job openings yet</h2>
          <p>Create a job, preview it on the careers page, then publish it. Applicants answer the questions you set.</p>
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ job: null })}>Create the first job</button>
        </div>
      )}
      {rows && rows.length > 0 && visible.length === 0 && <div className="cms-empty"><p>No jobs match your search.</p></div>}

      {visible.length > 0 && (
        <div className="cms-table-wrap">
          <table className="cms-table">
            <thead><tr><th>Job</th><th>Status</th><th>Applications</th><th>Order</th></tr></thead>
            <tbody>
              {visible.map(r => {
                const live = isLive(r.status, r.scheduled_at);
                return (
                  <tr key={r.id}>
                    <td><button type="button" className="cms-link" onClick={() => setEditing({ job: r })}><strong>{r.title}</strong><span>{r.tagline || r.slug}</span></button></td>
                    <td><StatusBadge status={r.status} scheduledAt={r.scheduled_at} /></td>
                    <td>{!live ? '—' : jobAcceptsApplications(r) ? 'Accepting' : 'Closed'}</td>
                    <td>{r.display_order}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function JobEditor({ initial, onClose }: { initial: CmsJob | null; onClose: () => void }) {
  const [job, setJob] = useState<CmsJob | null>(initial);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [tagline, setTagline] = useState(initial?.tagline ?? '');
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [resp, setResp] = useState((initial?.responsibilities ?? []).join('\n'));
  const [reqs, setReqs] = useState((initial?.requirements ?? []).join('\n'));
  const [accepts, setAccepts] = useState(initial?.accepts_applications ?? true);
  const [deadline, setDeadline] = useState(initial?.application_deadline ?? '');
  const [order, setOrder] = useState(String(initial?.display_order ?? 100));
  const [questions, setQuestions] = useState<QuestionDraft[]>(() => draftsFromQuestions(initial?.assessment ?? []));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const snapshot = (t = title, s = slug, tg = tagline, sm = summary, r = resp, rq = reqs, a = accepts, d = deadline, o = order, qs = questions) =>
    JSON.stringify([t, s, tg, sm, r, rq, a, d, o, qs.map(x => [x.type, x.label, x.optionsText])]);
  const [saved, setSaved] = useState(() => snapshot());
  const dirty = snapshot() !== saved;
  const live = !!job && isLive(job.status, job.scheduled_at);

  /** Validates and writes the fields. Returns the saved job, or null (with the reason shown). */
  async function save(): Promise<CmsJob | null> {
    if (!title.trim()) { setNotice({ kind: 'err', text: 'Enter a job title.' }); return null; }
    if (!SLUG_RE.test(slug) || slug.length > 80) { setNotice({ kind: 'err', text: 'The web address can only use lowercase letters, numbers and single hyphens.' }); return null; }
    if (tagline.length > 200) { setNotice({ kind: 'err', text: 'The tagline is limited to 200 characters.' }); return null; }
    if (summary.length > 1000) { setNotice({ kind: 'err', text: 'The summary is limited to 1000 characters.' }); return null; }
    const respLines = linesOf(resp), reqLines = linesOf(reqs);
    const listErr = validateLines('Responsibilities', respLines) || validateLines('Requirements', reqLines);
    if (listErr) { setNotice({ kind: 'err', text: listErr }); return null; }
    const qErr = validateQuestionDrafts(questions);
    if (qErr) { setNotice({ kind: 'err', text: qErr }); return null; }
    const ord = Number(order);
    if (!Number.isInteger(ord) || ord < 0 || ord > 9999) { setNotice({ kind: 'err', text: 'Display order must be a whole number from 0 to 9999.' }); return null; }

    const fields = {
      title: title.trim(), slug, tagline: tagline.trim() || null, summary: summary.trim() || null,
      responsibilities: respLines, requirements: reqLines, assessment: questionsFromDrafts(questions),
      accepts_applications: accepts, application_deadline: deadline || null, display_order: ord,
    };
    const sb = getSupabase();
    const { data, error } = await (job ? sb.from('cms_jobs').update(fields).eq('id', job.id) : sb.from('cms_jobs').insert(fields)).select('*').single();
    if (error) { setNotice({ kind: 'err', text: friendlyError(error) }); return null; }
    const row = data as CmsJob;

    void logActivity(job ? 'edit' : 'create', TABLE, row.id, row.slug);
    setJob(row); setSaved(snapshot());
    if (job && isLive(row.status, row.scheduled_at)) {
      const ok = await refreshPublicSite(TABLE, []);
      setNotice(ok ? { kind: 'ok', text: 'Saved. The careers page is updated.' } : { kind: 'warn', text: 'Saved, but the careers page could not be refreshed right now.' + STALE_NOTE });
    } else {
      setNotice({ kind: 'ok', text: job ? 'Draft saved.' : 'Draft created. Preview it on the careers page, then publish when you are ready.' });
    }
    return row;
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true); setNotice(null);
    try { await fn(); } catch (e) { setNotice({ kind: 'err', text: friendlyError(e) }); } finally { setBusy(false); }
  }
  const onSave = () => run(async () => { await save(); });

  /** Saves pending edits first, so a status change never applies to an older version of the text. */
  const change = (status: CmsStatus, done: string, scheduledAt?: string) => run(async () => {
    const row = dirty || !job ? await save() : job;
    if (!row) return;
    const { refreshed } = await setStatus(TABLE, row.id, status, scheduledAt);
    const { data } = await getSupabase().from('cms_jobs').select('*').eq('id', row.id).single();
    if (data) setJob(data as CmsJob);
    setNotice(refreshed ? { kind: 'ok', text: done } : { kind: 'warn', text: done + ' The careers page could not be refreshed right now.' + STALE_NOTE });
  });

  const onPreview = () => {
    const tab = window.open('about:blank', '_blank');
    void run(async () => {
      const row = dirty ? await save() : job;
      if (!row) { tab?.close(); return; }
      try {
        const url = await startPreview('/careers#roles');
        if (tab) tab.location.href = url; else window.location.href = url;
      } catch (e) { tab?.close(); throw e; }
    });
  };

  const onDelete = () => run(async () => {
    if (!job) return;
    await deleteContent(TABLE, job.id);
    setConfirmDelete(false); onClose();
  });

  const pastDeadline = deadlinePassed(deadline || null);

  return (
    <div className="cms-wrap">
      <button type="button" className="cms-back" onClick={() => { if (!dirty || window.confirm('Leave without saving your changes?')) onClose(); }}>← All jobs</button>

      <div className="cms-editor-head">
        <h2>{job ? job.title || 'Untitled job' : 'New job'}</h2>
        {job && <StatusBadge status={job.status} scheduledAt={job.scheduled_at} />}
        {dirty && <span className="cms-unsaved">Unsaved changes</span>}
      </div>

      <LifecycleBar
        status={job?.status ?? null} busy={busy}
        onSave={onSave} onPreview={onPreview}
        onPublish={() => change('published', 'Published. The job is live on the careers page.')}
        onSchedule={iso => change('scheduled', 'Scheduled. The job will appear automatically.', iso)}
        onUnpublish={() => change('unpublished', 'Unpublished. The job is no longer on the careers page.')}
        onArchive={() => change('archived', 'Archived. The job is no longer on the careers page.')}
        onToDraft={() => change('draft', 'Moved back to draft.')}
        onDelete={() => setConfirmDelete(true)}
      />

      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={'cms-notice cms-notice-' + notice.kind}>{notice.text}</p>}

      <div className="cms-form">
        <label className="cms-field"><span>Job title</span>
          <input className="cms-input" value={title} maxLength={200} onChange={e => { setTitle(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} />
          {live && job && job.title !== title.trim() && <small className="cms-warn-text">Applications already received keep the old title. New ones will use the new title.</small>}
        </label>
        <label className="cms-field"><span>Web address</span>
          <div className="cms-slug"><em>/careers#</em>
            <input className="cms-input" value={slug} maxLength={80} onChange={e => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
          </div>
        </label>
        <label className="cms-field"><span>Tagline <small>{tagline.length}/200</small></span>
          <input className="cms-input" value={tagline} maxLength={200} placeholder="Remote · Contract · AI Training Data" onChange={e => setTagline(e.target.value)} />
        </label>
        <label className="cms-field"><span>Summary <small>{summary.length}/1000</small></span>
          <textarea className="cms-input" rows={3} maxLength={1000} value={summary} onChange={e => setSummary(e.target.value)} />
        </label>
        <div className="cms-two">
          <label className="cms-field"><span>Responsibilities <small>one per line</small></span>
            <textarea className="cms-input" rows={8} value={resp} onChange={e => setResp(e.target.value)} />
          </label>
          <label className="cms-field"><span>Requirements <small>one per line</small></span>
            <textarea className="cms-input" rows={8} value={reqs} onChange={e => setReqs(e.target.value)} />
          </label>
        </div>

        <fieldset className="cms-fieldset">
          <legend>Applications</legend>
          <label className="cms-check"><input type="checkbox" checked={accepts} onChange={e => setAccepts(e.target.checked)} /> Accepting applications</label>
          <small className="cms-hint">Switch off to keep the job visible but closed. The card then points people to the talent pool, and the database refuses new applications.</small>
          <div className="cms-two">
            <label className="cms-field"><span>Apply by <small>optional, last day to apply</small></span>
              <input className="cms-input" type="date" value={deadline} onChange={e => setDeadline(e.target.value)} />
              {pastDeadline && <small className="cms-warn-text">This date has passed, so the job shows as closed.</small>}
            </label>
            <label className="cms-field"><span>Display order <small>lower shows first</small></span>
              <input className="cms-input" type="number" min={0} max={9999} value={order} onChange={e => setOrder(e.target.value)} />
            </label>
          </div>
        </fieldset>

        <fieldset className="cms-fieldset">
          <legend>Assessment questions</legend>
          {live && <small className="cms-hint">Changes affect new applicants only. Each application keeps the questions that person was asked.</small>}
          <QuestionBuilder value={questions} onChange={setQuestions} />
        </fieldset>
      </div>

      <ConfirmDialog open={confirmDelete} title="Delete this job?" danger busy={busy} confirmLabel="Delete job"
        message="The job is removed from the CMS. Applications already received are kept. A copy of the job stays in the revision history."
        onConfirm={onDelete} onCancel={() => setConfirmDelete(false)} />
    </div>
  );
}
