export type Question = { name: string; label: string; type: 'textarea' | 'select'; options?: string[] };

// Job openings and their assessment questions are managed in Admin → Website → Job openings (table cms_jobs).
export const OPEN_EVENT = 'careers:open';
/** 'talent' opens the talent pool form; { jobId } opens the application form for that job. */
export type OpenDetail = 'talent' | { jobId: string };
