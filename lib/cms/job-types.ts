// Job-opening vocabulary and pure helpers shared by the public careers page and the admin editor.
import { isLive, type CmsStatus } from './types';

export type JobQuestion = { name: string; type: 'textarea' | 'select'; label: string; options?: string[] };

export type CmsJob = {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  summary: string | null;
  responsibilities: string[];
  requirements: string[];
  assessment: JobQuestion[];
  accepts_applications: boolean;
  /** Calendar date (YYYY-MM-DD). The last day applications are accepted. */
  application_deadline: string | null;
  display_order: number;
  status: CmsStatus;
  published_at: string | null;
  scheduled_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

/** The deadline is a calendar date; the database compares it with the UTC date, so we do the same. */
export function deadlinePassed(deadline: string | null, now: Date = new Date()): boolean {
  return !!deadline && deadline < now.toISOString().slice(0, 10);
}

/** Visible, switched on and not past its deadline. The database enforces the same rule on every application. */
export function jobAcceptsApplications(
  job: Pick<CmsJob, 'status' | 'scheduled_at' | 'accepts_applications' | 'application_deadline'>,
  now: Date = new Date(),
): boolean {
  return isLive(job.status, job.scheduled_at, now.getTime()) && job.accepts_applications && !deadlinePassed(job.application_deadline, now);
}

// ---- Editor helpers ---------------------------------------------------------------------------

export const MAX_QUESTIONS = 20;
export const MAX_LIST_ITEMS = 30;

/** One question while it is being edited. `key` is only for React; names (q1, q2...) are assigned on save. */
export type QuestionDraft = { key: string; type: 'textarea' | 'select'; label: string; optionsText: string };

let keyCounter = 0;
export const newDraftKey = () => `d${++keyCounter}`;

export const linesOf = (text: string): string[] => text.split('\n').map(s => s.trim()).filter(Boolean);

export function validateLines(what: string, lines: string[]): string | null {
  if (lines.length > MAX_LIST_ITEMS) return `${what}: at most ${MAX_LIST_ITEMS} items.`;
  if (lines.some(l => l.length > 300)) return `${what}: each item must be 300 characters or fewer.`;
  return null;
}

export function draftsFromQuestions(qs: JobQuestion[]): QuestionDraft[] {
  return qs.map(q => ({ key: newDraftKey(), type: q.type, label: q.label, optionsText: (q.options ?? []).join('\n') }));
}

/** The first problem an editor needs to fix, written for them; null when the questions are valid. */
export function validateQuestionDrafts(drafts: QuestionDraft[]): string | null {
  if (drafts.length > MAX_QUESTIONS) return `An assessment can have at most ${MAX_QUESTIONS} questions.`;
  for (const [i, d] of drafts.entries()) {
    const n = i + 1;
    if (!d.label.trim()) return `Question ${n} needs text.`;
    if (d.label.trim().length > 500) return `Question ${n} is too long (500 characters at most).`;
    if (d.type === 'select') {
      const opts = linesOf(d.optionsText);
      if (opts.length < 2 || opts.length > 8) return `Question ${n} needs 2 to 8 options, one per line.`;
      if (opts.some(o => o.length > 200)) return `Question ${n} has an option over 200 characters.`;
    }
  }
  return null;
}

export function questionsFromDrafts(drafts: QuestionDraft[]): JobQuestion[] {
  return drafts.map((d, i) => ({
    name: `q${i + 1}`,
    type: d.type,
    label: d.label.trim(),
    ...(d.type === 'select' ? { options: linesOf(d.optionsText) } : {}),
  }));
}
