import type { StatsContent } from '@/lib/cms/homepage-spec';
import { TitleText, altStyle } from './parts';

export default function Stats({ c, alt }: { c: StatsContent; alt: boolean }) {
  return (
    <section className="block" style={altStyle(alt)}><div className="container">
      {c.label && <div className="section-label">{c.label}</div>}
      <h2 className="section-title" style={{ marginBottom: '3.5rem' }}><TitleText t={c.title} /></h2>
      <div className="grid-4">
        {c.items.map((it, i) => (
          <div className="card card-number" key={i}>
            <div className="num">{it.value}</div><div className="label">{it.label}</div>{it.sub && <div className="sub">{it.sub}</div>}
          </div>
        ))}
      </div>
    </div></section>
  );
}
