'use client';
/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import {
  ANNOUNCEMENT_TONES, SOCIAL_PLATFORMS,
  type AnnouncementSettings, type FooterSettings, type NavigationSettings, type SiteSettings, type SocialPlatform,
} from '@/lib/cms/site-config';
import { SOCIAL_ICONS } from '@/lib/cms/social-icons';
import '@/components/chrome/chrome.css';
import LinkListEditor from './LinkListEditor';
import MediaPicker from './MediaPicker';
import './cms.css';

type FormProps<T> = { value: T; set: (v: T) => void };

const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => { const d = new Date(v); return v && !Number.isNaN(d.getTime()) ? d.toISOString() : null; };

// ---- Brand and contact ----------------------------------------------------------------------------------------------
export function SiteForm({ value: v, set }: FormProps<SiteSettings>) {
  const [picking, setPicking] = useState(false);
  const upd = (patch: Partial<SiteSettings>) => set({ ...v, ...patch });
  const free = SOCIAL_PLATFORMS.filter(p => !v.socials.some(s => s.platform === p));
  const updSocial = (i: number, patch: Partial<SiteSettings['socials'][number]>) => upd({ socials: v.socials.map((s, idx) => (idx === i ? { ...s, ...patch } : s)) });
  const moveSocial = (i: number, by: -1 | 1) => { const j = i + by; if (j < 0 || j >= v.socials.length) return; const n = v.socials.slice(); [n[i], n[j]] = [n[j], n[i]]; upd({ socials: n }); };
  return (
    <>
      <div className="cms-two">
        <label className="cms-field"><span>Site name <small>{v.name.length}/80</small></span><input className="cms-input" maxLength={80} value={v.name} onChange={e => upd({ name: e.target.value })} /></label>
        <label className="cms-field"><span>Tagline <small>{v.tagline.length}/120</small></span><input className="cms-input" maxLength={120} value={v.tagline} onChange={e => upd({ tagline: e.target.value })} /></label>
      </div>
      <div className="cms-field"><span>Logo</span>
        <div className="cms-logo-row">
          <div className="cms-logo-preview">{v.logo_url ? <img src={v.logo_url} alt={v.logo_alt} /> : null}</div>
          <input className="cms-input" aria-label="Logo address" value={v.logo_url} maxLength={500} onChange={e => upd({ logo_url: e.target.value })} placeholder="/assets/logo.jpg or https://…" />
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setPicking(true)}>Choose from library</button>
        </div>
        <small>Shown in the header, mobile menu and footer. Upload new images under Website → Media library.</small>
      </div>
      <label className="cms-field"><span>Logo description for screen readers <small>{v.logo_alt.length}/120</small></span><input className="cms-input" maxLength={120} value={v.logo_alt} onChange={e => upd({ logo_alt: e.target.value })} /></label>
      <MediaPicker open={picking} onClose={() => setPicking(false)} onPick={(url, m) => { upd({ logo_url: url, logo_alt: v.logo_alt || m.alt_text || v.name }); setPicking(false); }} />

      <fieldset className="cms-fieldset"><legend>Contact details (shown in the footer when filled in)</legend>
        <div className="cms-two">
          <label className="cms-field"><span>Email</span><input className="cms-input" type="email" maxLength={120} value={v.contact_email} onChange={e => upd({ contact_email: e.target.value })} /></label>
          <label className="cms-field"><span>Phone</span><input className="cms-input" maxLength={40} value={v.contact_phone} onChange={e => upd({ contact_phone: e.target.value })} /></label>
        </div>
        <label className="cms-field"><span>Address <small>{v.contact_address.length}/200</small></span><input className="cms-input" maxLength={200} value={v.contact_address} onChange={e => upd({ contact_address: e.target.value })} /></label>
        <small className="cms-hint">These fill the footer only. Email addresses typed inside individual pages (for example contact@diraflowai.com in page text) are not changed by this setting.</small>
      </fieldset>

      <fieldset className="cms-fieldset"><legend>Social links</legend>
        {v.socials.length === 0 && <p className="cms-qb-empty">No social links.</p>}
        {v.socials.map((s, i) => (
          <div className="cms-ll-row" key={s.platform}>
            <div className="cms-ll-fields">
              <strong className="cms-plat">{SOCIAL_ICONS[s.platform].label}</strong>
              <input className="cms-input" value={s.url} maxLength={300} placeholder="https://…" aria-label={`${SOCIAL_ICONS[s.platform].label} address`} onChange={e => updSocial(i, { url: e.target.value })} />
            </div>
            <div className="cms-ll-tools">
              <label className="cms-check"><input type="checkbox" checked={s.drawer !== false} onChange={e => updSocial(i, { drawer: e.target.checked })} /> In mobile menu</label>
              <button type="button" className="adm-btn adm-btn-ghost" onClick={() => moveSocial(i, -1)} disabled={i === 0} aria-label={`Move ${SOCIAL_ICONS[s.platform].label} up`}>↑</button>
              <button type="button" className="adm-btn adm-btn-ghost" onClick={() => moveSocial(i, 1)} disabled={i === v.socials.length - 1} aria-label={`Move ${SOCIAL_ICONS[s.platform].label} down`}>↓</button>
              <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => upd({ socials: v.socials.filter((_, idx) => idx !== i) })} aria-label={`Remove ${SOCIAL_ICONS[s.platform].label}`}>Remove</button>
            </div>
          </div>
        ))}
        {free.length > 0 && (
          <div className="cms-q-tools">{free.map((p: SocialPlatform) => (
            <button type="button" key={p} className="adm-btn adm-btn-ghost" onClick={() => upd({ socials: [...v.socials, { platform: p, url: 'https://', drawer: true }] })}>Add {SOCIAL_ICONS[p].label}</button>
          ))}</div>
        )}
      </fieldset>
    </>
  );
}

// ---- Announcement banner ----------------------------------------------------------------------------------------------
export function AnnouncementForm({ value: v, set }: FormProps<AnnouncementSettings>) {
  const upd = (patch: Partial<AnnouncementSettings>) => set({ ...v, ...patch });
  return (
    <>
      <label className="cms-check"><input type="checkbox" checked={v.enabled} onChange={e => upd({ enabled: e.target.checked })} /> Show the banner at the top of every page</label>
      <label className="cms-field"><span>Message <small>{v.text.length}/200</small></span><input className="cms-input" maxLength={200} value={v.text} onChange={e => upd({ text: e.target.value })} /></label>
      <div className="cms-two">
        <label className="cms-field"><span>Link text <small>optional</small></span><input className="cms-input" maxLength={40} value={v.link_label} onChange={e => upd({ link_label: e.target.value })} /></label>
        <label className="cms-field"><span>Link address <small>optional</small></span><input className="cms-input" maxLength={500} value={v.link_url} placeholder="/blog or https://…" onChange={e => upd({ link_url: e.target.value })} /></label>
      </div>
      <div className="cms-two">
        <label className="cms-field"><span>Style</span>
          <select className="cms-input" value={v.tone} onChange={e => upd({ tone: e.target.value as AnnouncementSettings['tone'] })}>
            {ANNOUNCEMENT_TONES.map(t => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
        </label>
        <label className="cms-check" style={{ alignSelf: 'end', paddingBottom: '.9rem' }}><input type="checkbox" checked={v.dismissible} onChange={e => upd({ dismissible: e.target.checked })} /> Visitors can dismiss it</label>
      </div>
      <fieldset className="cms-fieldset"><legend>Schedule (optional, your local time)</legend>
        <div className="cms-two">
          <label className="cms-field"><span>Show from</span><input className="cms-input" type="datetime-local" value={toLocalInput(v.starts_at)} onChange={e => upd({ starts_at: fromLocalInput(e.target.value) })} /></label>
          <label className="cms-field"><span>Hide after</span><input className="cms-input" type="datetime-local" value={toLocalInput(v.ends_at)} onChange={e => upd({ ends_at: fromLocalInput(e.target.value) })} /></label>
        </div>
        <small className="cms-hint">Leave both empty to show it until you switch it off. The banner appears and disappears on its own at these times (within about 5 minutes).</small>
      </fieldset>
      <div className="cms-field"><span>Preview</span>
        {v.text.trim()
          ? <div className={`cms-announce cms-announce-${v.tone}`}><p>{v.text}{v.link_url && v.link_label && <> <a href={v.link_url} onClick={e => e.preventDefault()}>{v.link_label}</a></>}</p>{v.dismissible && <button type="button" aria-label="Dismiss (preview)">✕</button>}</div>
          : <small>Type a message to see it here.</small>}
      </div>
    </>
  );
}

// ---- Navigation --------------------------------------------------------------------------------------------------------
export function NavigationForm({ value: v, set }: FormProps<NavigationSettings>) {
  const upd = (patch: Partial<NavigationSettings>) => set({ ...v, ...patch });
  return (
    <>
      <div className="cms-field"><span>Menu links <small>up to 10, shown in this order</small></span>
        <LinkListEditor links={v.links} onChange={links => upd({ links })} max={10} showIcon noun="menu link" />
        <small>The icon shows in the mobile menu only. Pages that sit under a link (for example the Solutions pages) keep highlighting it automatically.</small>
      </div>
      <fieldset className="cms-fieldset"><legend>Header button</legend>
        <label className="cms-check"><input type="checkbox" checked={v.cta.visible !== false} onChange={e => upd({ cta: { ...v.cta, visible: e.target.checked } })} /> Show the button</label>
        <div className="cms-two">
          <label className="cms-field"><span>Button text</span><input className="cms-input" maxLength={40} value={v.cta.label} onChange={e => upd({ cta: { ...v.cta, label: e.target.value } })} /></label>
          <label className="cms-field"><span>Button address</span><input className="cms-input" maxLength={500} value={v.cta.href} onChange={e => upd({ cta: { ...v.cta, href: e.target.value } })} /></label>
        </div>
        <label className="cms-field"><span>Mobile menu button text</span><input className="cms-input" maxLength={60} value={v.drawer_cta_label} onChange={e => upd({ drawer_cta_label: e.target.value })} /></label>
      </fieldset>
    </>
  );
}

// ---- Footer ------------------------------------------------------------------------------------------------------------
export function FooterForm({ value: v, set }: FormProps<FooterSettings>) {
  const upd = (patch: Partial<FooterSettings>) => set({ ...v, ...patch });
  const updCol = (i: number, patch: Partial<FooterSettings['columns'][number]>) => upd({ columns: v.columns.map((c, idx) => (idx === i ? { ...c, ...patch } : c)) });
  const moveCol = (i: number, by: -1 | 1) => { const j = i + by; if (j < 0 || j >= v.columns.length) return; const n = v.columns.slice(); [n[i], n[j]] = [n[j], n[i]]; upd({ columns: n }); };
  return (
    <>
      <label className="cms-field"><span>Description <small>{v.blurb.length}/300</small></span><textarea className="cms-input" rows={3} maxLength={300} value={v.blurb} onChange={e => upd({ blurb: e.target.value })} /></label>
      {v.columns.map((c, i) => (
        <fieldset className="cms-fieldset" key={i}>
          <legend>Column {i + 1}</legend>
          <div className="cms-q-tools">
            <input className="cms-input" style={{ flex: '1 1 200px' }} value={c.title} maxLength={40} placeholder="Column title" aria-label={`Column ${i + 1} title`} onChange={e => updCol(i, { title: e.target.value })} />
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => moveCol(i, -1)} disabled={i === 0} aria-label={`Move column ${i + 1} left`}>←</button>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => moveCol(i, 1)} disabled={i === v.columns.length - 1} aria-label={`Move column ${i + 1} right`}>→</button>
            <button type="button" className="adm-btn adm-btn-ghost cms-danger-text" onClick={() => upd({ columns: v.columns.filter((_, idx) => idx !== i) })} aria-label={`Remove column ${i + 1}`}>Remove column</button>
          </div>
          <LinkListEditor links={c.links} onChange={links => updCol(i, { links })} max={10} noun="link" />
        </fieldset>
      ))}
      <div className="cms-field"><button type="button" className="adm-btn adm-btn-ghost" disabled={v.columns.length >= 3} onClick={() => upd({ columns: [...v.columns, { title: '', links: [] }] })}>Add column</button>
        {v.columns.length >= 3 && <small className="cms-hint" style={{ display: 'inline', marginLeft: '.6rem' }}>The footer layout fits up to 3 columns.</small>}</div>
      <fieldset className="cms-fieldset"><legend>Bottom bar</legend>
        <label className="cms-field"><span>Copyright line <small>{v.copyright.length}/150</small></span>
          <input className="cms-input" maxLength={150} value={v.copyright} onChange={e => upd({ copyright: e.target.value })} />
          <small>Write <code>{'{year}'}</code> to insert the current year automatically.</small>
        </label>
        <div className="cms-field"><span>Legal links <small>up to 6</small></span><LinkListEditor links={v.legal_links} onChange={legal_links => upd({ legal_links })} max={6} noun="legal link" /></div>
      </fieldset>
    </>
  );
}
