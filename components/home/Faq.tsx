import type { FaqContent } from '@/lib/cms/homepage-spec';
import { Paragraphs, TitleText, altStyle } from './parts';

export default function Faq({ c, alt }: { c: FaqContent; alt: boolean }) {
  return (
    <section className="block" id="faq" style={altStyle(alt)}><div className="container-narrow">
      {c.label && <div className="section-label">{c.label}</div>}
      <h2 className="section-title" style={{ marginBottom: '3rem' }}><TitleText t={c.title} /></h2>
      <div className="faq-list">
        {c.items.map((it, i) => (
          <details className="faq-item" key={i}><summary>{it.q}</summary><div className="faq-body"><Paragraphs text={it.a} /></div></details>
        ))}
      </div>
    </div></section>
  );
}
