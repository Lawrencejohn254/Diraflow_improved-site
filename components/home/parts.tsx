import type { ReactNode } from 'react';
import type { Title } from '@/lib/cms/homepage-spec';

/** "before <em>emphasis</em> after": the italic accent used in section headings. */
export function TitleText({ t }: { t: Title }) {
  return <>{t.before}{t.em && <em>{t.em}</em>}{t.after}</>;
}

/** Blank lines in an answer become separate paragraphs. */
export function Paragraphs({ text }: { text: string }): ReactNode {
  return text.split(/\n{2,}/).map(s => s.trim()).filter(Boolean).map((p, i) => <p key={i}>{p}</p>);
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** Sections that sit on a "block" background alternate plain / tinted in the order they appear. */
export const altStyle = (alt: boolean) => (alt ? { background: 'var(--bg2)' } : undefined);
