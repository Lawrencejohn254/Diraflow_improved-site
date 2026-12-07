'use client';
import { useState, type FormEvent } from 'react';
import { BRIEF_ENDPOINT } from '@/lib/formspree';
import type { FormCta } from '@/lib/cms/catalog-spec';

type Status = 'idle' | 'sending' | 'ok' | 'error';

/**
 * The enquiry form on a solution page. The words (labels, options, messages) come from the CMS; where the form is sent
 * (BRIEF_ENDPOINT) and the field names stay in code, so editing content can never redirect enquiries.
 */
export default function SolutionBriefForm({ cta }: { cta: FormCta }) {
  const [status, setStatus] = useState<Status>('idle');

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus('sending');
    try {
      const res = await fetch(BRIEF_ENDPOINT, { method: 'POST', body: new FormData(e.currentTarget), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(String(res.status));
      e.currentTarget.reset();
      setStatus('ok');
    } catch {
      setStatus('error');
    }
  }

  return (
    <form className="form-fields" onSubmit={onSubmit}>
      <input type="hidden" name="_subject" value={cta.form_subject} />
      <div>
        <label className="form-label" htmlFor="sv-name">Name *</label>
        <input id="sv-name" className="brief-field" type="text" name="name" required placeholder="Your full name" />
      </div>
      <div>
        <label className="form-label" htmlFor="sv-email">Work email *</label>
        <input id="sv-email" className="brief-field" type="email" name="email" required placeholder="you@company.com" />
      </div>
      <div>
        <label className="form-label" htmlFor="sv-type">{cta.select_label}</label>
        <select id="sv-type" className="brief-field" name="annotation_type" required defaultValue="">
          <option value="" disabled>{cta.select_placeholder}</option>
          {cta.options.map((o, i) => <option key={i}>{o}</option>)}
        </select>
      </div>
      <div>
        <label className="form-label" htmlFor="sv-brief">Project brief *</label>
        <textarea id="sv-brief" className="brief-field" name="brief" required rows={4} placeholder={cta.brief_placeholder} />
      </div>
      <button type="submit" className="sv-btn" style={{ width: '100%', justifyContent: 'center' }} disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : cta.submit_label}
      </button>
      {status === 'ok' && <p className="brief-status ok" role="status">{cta.success_message}</p>}
      {status === 'error' && <p className="brief-status err" role="alert">{cta.error_message}</p>}
      {cta.footnote && <p style={{ fontSize: '.72rem', color: 'var(--subtle)', textAlign: 'center', margin: 0 }}>{cta.footnote}</p>}
    </form>
  );
}
