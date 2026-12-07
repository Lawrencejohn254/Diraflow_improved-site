'use client';
import { MAX_QUESTIONS, newDraftKey, type QuestionDraft } from '@/lib/cms/job-types';

/** Edits a job's assessment: add, reorder and remove questions. Names (q1, q2...) are assigned on save. */
export default function QuestionBuilder({ value, onChange }: { value: QuestionDraft[]; onChange: (next: QuestionDraft[]) => void }) {
  const update = (i: number, patch: Partial<QuestionDraft>) => onChange(value.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
  const move = (i: number, by: -1 | 1) => {
    const j = i + by; if (j < 0 || j >= value.length) return;
    const next = value.slice(); [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };
  const add = (type: QuestionDraft['type']) => onChange([...value, { key: newDraftKey(), type, label: '', optionsText: '' }]);
  const full = value.length >= MAX_QUESTIONS;

  return (
    <div className="cms-qb">
      {value.length === 0 && <p className="cms-qb-empty">No questions. Applicants will fill in the standard application form only.</p>}
      {value.map((q, i) => (
        <fieldset key={q.key} className="cms-q">
          <legend>Question {i + 1}</legend>
          <div className="cms-q-tools">
            <select className="cms-input cms-select" value={q.type} onChange={e => update(i, { type: e.target.value as QuestionDraft['type'] })} aria-label={`Question ${i + 1} type`}>
              <option value="textarea">Long answer</option>
              <option value="select">Multiple choice</option>
            </select>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move question ${i + 1} up`}>↑</button>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label={`Move question ${i + 1} down`}>↓</button>
            <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => onChange(value.filter((_, idx) => idx !== i))} aria-label={`Remove question ${i + 1}`}>Remove</button>
          </div>
          <textarea className="cms-input" rows={2} maxLength={500} value={q.label} placeholder="Question text" aria-label={`Question ${i + 1} text`} onChange={e => update(i, { label: e.target.value })} />
          {q.type === 'select' && (
            <label className="cms-field cms-q-opts"><span>Options <small>one per line, 2 to 8</small></span>
              <textarea className="cms-input" rows={4} value={q.optionsText} onChange={e => update(i, { optionsText: e.target.value })} />
            </label>
          )}
        </fieldset>
      ))}
      <div className="cms-qb-add">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => add('textarea')} disabled={full}>Add long-answer question</button>
        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => add('select')} disabled={full}>Add multiple-choice question</button>
        {full && <small>Limit of {MAX_QUESTIONS} questions reached.</small>}
      </div>
    </div>
  );
}
