'use client';
import { useRef, useState, type ReactNode } from 'react';
import { renderRich } from '@/components/Rich';
import { isSafeColor, type Cta, type Title } from '@/lib/cms/homepage-spec';
import MediaPicker from './MediaPicker';
import './cms.css';

/** Small reusable inputs shared by the homepage section forms. */

export function TextInput({ label, value, onChange, max, multiline, rows = 3, placeholder, hint, required }: {
  label: string; value: string; onChange: (v: string) => void; max: number; multiline?: boolean; rows?: number; placeholder?: string; hint?: string; required?: boolean;
}) {
  return (
    <label className="cms-field">
      <span>{label}{required ? ' *' : ''} <small>{value.length}/{max}</small></span>
      {multiline
        ? <textarea className="cms-input" rows={rows} maxLength={max} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
        : <input className="cms-input" maxLength={max} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

/** Heading with an italic accent: "before <em>italic</em> after". */
export function TitleInput({ value, onChange }: { value: Title; onChange: (v: Title) => void }) {
  const upd = (patch: Partial<Title>) => onChange({ ...value, ...patch });
  return (
    <fieldset className="cms-fieldset"><legend>Heading</legend>
      <div className="cms-three">
        <label className="cms-field"><span>Start</span><input className="cms-input" maxLength={120} value={value.before} onChange={e => upd({ before: e.target.value })} /></label>
        <label className="cms-field"><span>Italic part</span><input className="cms-input" maxLength={120} value={value.em} onChange={e => upd({ em: e.target.value })} /></label>
        <label className="cms-field"><span>End</span><input className="cms-input" maxLength={120} value={value.after} onChange={e => upd({ after: e.target.value })} /></label>
      </div>
      <small className="cms-hint">Reads as: <strong>{value.before}<em>{value.em}</em>{value.after}</strong>. Keep the spaces at the edges of the start and end parts where words join (for example &ldquo;From the &rdquo; + &ldquo;field&rdquo;).</small>
    </fieldset>
  );
}

export function CtaInput({ label, value, onChange }: { label: string; value: Cta; onChange: (v: Cta) => void }) {
  return (
    <div className="cms-two">
      <label className="cms-field"><span>{label}: text <small>leave empty to hide</small></span><input className="cms-input" maxLength={40} value={value.text} onChange={e => onChange({ ...value, text: e.target.value })} /></label>
      <label className="cms-field"><span>{label}: address</span><input className="cms-input" maxLength={500} value={value.href} placeholder="/page or https://…" onChange={e => onChange({ ...value, href: e.target.value })} /></label>
    </div>
  );
}

/** An image (or video) address, with a button to pick from the media library. */
export function AssetInput({ label, value, onChange, hint, library = true }: { label: string; value: string; onChange: (v: string) => void; hint?: string; library?: boolean }) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="cms-field"><span>{label}</span>
      <div className="cms-logo-row">
        <input className="cms-input" aria-label={label} value={value} maxLength={500} placeholder="/path or https://…" onChange={e => onChange(e.target.value)} />
        {library && <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setPicking(true)}>Choose from library</button>}
      </div>
      {hint && <small>{hint}</small>}
      {library && <MediaPicker open={picking} onClose={() => setPicking(false)} onPick={url => { onChange(url); setPicking(false); }} />}
    </div>
  );
}

/** An ordered list of structured items with add / move / remove. */
export function ListEditor<T>({ items, onChange, min = 0, max, noun, newItem, children }: {
  items: T[]; onChange: (next: T[]) => void; min?: number; max: number; noun: string; newItem: () => T;
  children: (item: T, set: (v: T) => void, index: number) => ReactNode;
}) {
  const move = (i: number, by: -1 | 1) => { const j = i + by; if (j < 0 || j >= items.length) return; const n = items.slice(); [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <div className="cms-qb">
      {items.length === 0 && <p className="cms-qb-empty">No {noun.toLowerCase()}s yet.</p>}
      {items.map((it, i) => (
        <fieldset className="cms-q" key={i}>
          <legend>{noun} {i + 1}</legend>
          <div className="cms-q-tools">
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${noun.toLowerCase()} ${i + 1} up`}>↑</button>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${noun.toLowerCase()} ${i + 1} down`}>↓</button>
            <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => onChange(items.filter((_, idx) => idx !== i))} disabled={items.length <= min} aria-label={`Remove ${noun.toLowerCase()} ${i + 1}`}>Remove</button>
          </div>
          {children(it, v => onChange(items.map((x, idx) => (idx === i ? v : x))), i)}
        </fieldset>
      ))}
      <div className="cms-qb-add">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => onChange([...items, newItem()])} disabled={items.length >= max}>Add {noun.toLowerCase()}</button>
        <small>{items.length}/{max}{min > 0 ? ` (at least ${min})` : ''}</small>
      </div>
    </div>
  );
}

/** An ordered list of single lines of text. */
export function StringListEditor({ items, onChange, min = 0, max, noun, maxLen, placeholder }: {
  items: string[]; onChange: (next: string[]) => void; min?: number; max: number; noun: string; maxLen: number; placeholder?: string;
}) {
  const move = (i: number, by: -1 | 1) => { const j = i + by; if (j < 0 || j >= items.length) return; const n = items.slice(); [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <div className="cms-ll">
      {items.map((s, i) => (
        <div className="cms-ll-row" key={i}>
          <div className="cms-ll-fields"><input className="cms-input" value={s} maxLength={maxLen} placeholder={placeholder} aria-label={`${noun} ${i + 1}`} onChange={e => onChange(items.map((x, idx) => (idx === i ? e.target.value : x)))} /></div>
          <div className="cms-ll-tools">
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${noun.toLowerCase()} ${i + 1} up`}>↑</button>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${noun.toLowerCase()} ${i + 1} down`}>↓</button>
            <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => onChange(items.filter((_, idx) => idx !== i))} disabled={items.length <= min} aria-label={`Remove ${noun.toLowerCase()} ${i + 1}`}>Remove</button>
          </div>
        </div>
      ))}
      <div className="cms-qb-add">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => onChange([...items, ''])} disabled={items.length >= max}>Add {noun.toLowerCase()}</button>
        <small>{items.length}/{max}</small>
      </div>
    </div>
  );
}

// ---- Added in Phase 6 ------------------------------------------------------------------------------------------------

/** A single checkbox with a label. */
export function ToggleInput({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div className="cms-field">
      <label className="cms-check"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} /> {label}</label>
      {hint && <small>{hint}</small>}
    </div>
  );
}

/**
 * Text that may use <em>italic</em>, <strong>bold</strong> and <br> line breaks. The buttons wrap the selected words,
 * and a live preview shows the result. Anything else typed with < or > is refused when saving.
 */
export function RichInput({ label, value, onChange, max, multiline, rows = 3, required, hint }: {
  label: string; value: string; onChange: (v: string) => void; max: number; multiline?: boolean; rows?: number; required?: boolean; hint?: string;
}) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const wrap = (open: string, close: string) => {
    const el = ref.current; if (!el) return;
    const a = el.selectionStart ?? value.length, b = el.selectionEnd ?? value.length;
    const next = value.slice(0, a) + open + value.slice(a, b) + close + value.slice(b);
    onChange(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + open.length, b + open.length); });
  };
  const insertBreak = () => wrap('<br/>', '');
  return (
    <div className="cms-field">
      <span>{label}{required ? ' *' : ''} <small>{value.length}/{max}</small></span>
      <div className="cms-rich-tools">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => wrap('<em>', '</em>')} aria-label="Italic"><em>I</em></button>
        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => wrap('<strong>', '</strong>')} aria-label="Bold"><strong>B</strong></button>
        <button type="button" className="adm-btn adm-btn-ghost" onClick={insertBreak}>Line break</button>
      </div>
      {multiline
        ? <textarea ref={ref} className="cms-input" rows={rows} maxLength={max} value={value} onChange={e => onChange(e.target.value)} />
        : <input ref={ref} className="cms-input" maxLength={max} value={value} onChange={e => onChange(e.target.value)} />}
      <small>Preview: <span className="cms-rich-preview">{renderRich(value)}</span></small>
      {hint && <small>{hint}</small>}
    </div>
  );
}

/** A color such as #c8922a or rgba(200,146,42,0.16), with a swatch. */
export function ColorInput({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const ok = isSafeColor(value);
  return (
    <label className="cms-field">
      <span>{label}</span>
      <div className="cms-logo-row">
        <span className="cms-swatch" style={ok ? { background: value } : undefined} aria-hidden="true" />
        <input className="cms-input" value={value} maxLength={60} onChange={e => onChange(e.target.value)} placeholder="#c8922a" />
      </div>
      {!ok && value && <small className="cms-warn-text">Use a color like #c8922a or rgba(200,146,42,0.16).</small>}
      {hint && <small>{hint}</small>}
    </label>
  );
}
