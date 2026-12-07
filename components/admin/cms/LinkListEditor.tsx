'use client';
import type { NavLink } from '@/lib/cms/site-config';

/** Edits an ordered list of links: text, address, optional icon, open-in-new-tab, show/hide, reorder, remove. */
export default function LinkListEditor({ links, onChange, max, showIcon, noun = 'link' }: {
  links: NavLink[]; onChange: (next: NavLink[]) => void; max: number; showIcon?: boolean; noun?: string;
}) {
  const update = (i: number, patch: Partial<NavLink>) => onChange(links.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const move = (i: number, by: -1 | 1) => {
    const j = i + by; if (j < 0 || j >= links.length) return;
    const next = links.slice(); [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };
  return (
    <div className="cms-ll">
      {links.length === 0 && <p className="cms-qb-empty">No {noun}s yet.</p>}
      {links.map((l, i) => (
        <div className="cms-ll-row" key={i}>
          <div className="cms-ll-fields">
            {showIcon && <input className="cms-input cms-ll-icon" value={l.icon ?? ''} maxLength={8} placeholder="Icon" aria-label={`${noun} ${i + 1} icon`} onChange={e => update(i, { icon: e.target.value })} />}
            <input className="cms-input" value={l.label} maxLength={40} placeholder="Text" aria-label={`${noun} ${i + 1} text`} onChange={e => update(i, { label: e.target.value })} />
            <input className="cms-input" value={l.href} maxLength={500} placeholder="/page or https://…" aria-label={`${noun} ${i + 1} address`} onChange={e => update(i, { href: e.target.value })} />
          </div>
          <div className="cms-ll-tools">
            <label className="cms-check"><input type="checkbox" checked={l.visible !== false} onChange={e => update(i, { visible: e.target.checked })} /> Shown</label>
            <label className="cms-check"><input type="checkbox" checked={!!l.new_tab} onChange={e => update(i, { new_tab: e.target.checked })} /> New tab</label>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${noun} ${i + 1} up`}>↑</button>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, 1)} disabled={i === links.length - 1} aria-label={`Move ${noun} ${i + 1} down`}>↓</button>
            <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => onChange(links.filter((_, idx) => idx !== i))} aria-label={`Remove ${noun} ${i + 1}`}>Remove</button>
          </div>
        </div>
      ))}
      <div><button type="button" className="adm-btn adm-btn-ghost" onClick={() => onChange([...links, { label: '', href: '/', visible: true }])} disabled={links.length >= max}>Add {noun}</button>
        {links.length >= max && <small className="cms-hint" style={{ display: 'inline', marginLeft: '.6rem' }}>Limit of {max} reached.</small>}</div>
    </div>
  );
}
