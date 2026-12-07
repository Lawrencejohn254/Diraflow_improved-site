'use client';
import type { ReactNode } from 'react';
import type {
  CompareSide, FormCta, IndustriesPageDoc, IndustryCard, IndustryDetail, SolutionCard, SolutionPageContent, SolutionsPageDoc,
} from '@/lib/cms/catalog-spec';
import { AssetInput, ColorInput, ListEditor, RichInput, StringListEditor, TextInput, ToggleInput } from './FormParts';
import './cms.css';

type P<T> = { v: T; set: (v: T) => void };
const LABEL_HINT = 'The small uppercase words above the heading. Leave empty to hide.';

export function Group({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return <details className="cms-group" open={open}><summary>{title}</summary><div className="cms-group-body">{children}</div></details>;
}

// ---- Shared pieces -----------------------------------------------------------------------------------------------------
function CompareForm({ legend, v, set }: { legend: string; v: CompareSide; set: (v: CompareSide) => void }) {
  return (
    <fieldset className="cms-fieldset"><legend>{legend}</legend>
      <div className="cms-two">
        <TextInput label="Label" value={v.label} onChange={x => set({ ...v, label: x })} max={60} />
        <TextInput label="Heading" value={v.heading} onChange={x => set({ ...v, heading: x })} max={120} />
      </div>
      <StringListEditor items={v.items} onChange={items => set({ ...v, items })} min={1} max={10} maxLen={200} noun="Point" />
    </fieldset>
  );
}

/** The enquiry section (words only: where the form is sent is not editable here). */
export function FormCtaForm({ v, set }: P<FormCta>) {
  const u = (patch: Partial<FormCta>) => set({ ...v, ...patch });
  return (
    <>
      <p className="cms-note">The words around the form are editable. Where enquiries are sent, and the form&apos;s name, email and brief fields, are fixed in code so a content edit can never redirect them.</p>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <RichInput label="Heading" value={v.heading} onChange={x => u({ heading: x })} max={200} />
      <TextInput label="Text" value={v.text} onChange={x => u({ text: x })} max={500} multiline />
      <fieldset className="cms-fieldset"><legend>Points beside the form</legend>
        <ListEditor items={v.bullets} onChange={bullets => u({ bullets })} max={6} noun="Point" newItem={() => ({ icon: '', text: '', href: '' })}>
          {(b, s) => (
            <div className="cms-three">
              <TextInput label="Icon" value={b.icon} onChange={x => s({ ...b, icon: x })} max={8} />
              <TextInput label="Text" value={b.text} onChange={x => s({ ...b, text: x })} max={160} required />
              <label className="cms-field"><span>Link (optional)</span><input className="cms-input" maxLength={500} value={b.href} placeholder="mailto:… or /page" onChange={e => s({ ...b, href: e.target.value })} /></label>
            </div>
          )}
        </ListEditor>
      </fieldset>
      <fieldset className="cms-fieldset"><legend>Form wording</legend>
        <div className="cms-two">
          <TextInput label="Form heading" value={v.form_title} onChange={x => u({ form_title: x })} max={80} />
          <TextInput label="Email subject line" value={v.form_subject} onChange={x => u({ form_subject: x })} max={120} hint="What you see in the subject of each enquiry email." />
        </div>
        <TextInput label="Form introduction" value={v.form_intro} onChange={x => u({ form_intro: x })} max={300} />
        <div className="cms-two">
          <TextInput label="Dropdown label" value={v.select_label} onChange={x => u({ select_label: x })} max={80} />
          <TextInput label="Dropdown placeholder" value={v.select_placeholder} onChange={x => u({ select_placeholder: x })} max={80} />
        </div>
        <div className="cms-field"><span>Dropdown options</span><StringListEditor items={v.options} onChange={options => u({ options })} min={1} max={15} maxLen={80} noun="Option" /></div>
        <div className="cms-two">
          <TextInput label="Brief box placeholder" value={v.brief_placeholder} onChange={x => u({ brief_placeholder: x })} max={160} />
          <TextInput label="Button text" value={v.submit_label} onChange={x => u({ submit_label: x })} max={40} />
        </div>
        <TextInput label="Message after a successful send" value={v.success_message} onChange={x => u({ success_message: x })} max={200} />
        <TextInput label="Message if sending fails" value={v.error_message} onChange={x => u({ error_message: x })} max={200} hint="Tell people where else to reach you." />
        <TextInput label="Small print" value={v.footnote} onChange={x => u({ footnote: x })} max={120} />
      </fieldset>
    </>
  );
}

// ---- Solutions ---------------------------------------------------------------------------------------------------------
export function SolutionCardForm({ v, set }: P<SolutionCard>) {
  const u = (patch: Partial<SolutionCard>) => set({ ...v, ...patch });
  return (
    <>
      <div className="cms-two">
        <TextInput label="Title" value={v.title} onChange={x => u({ title: x })} max={120} required />
        <TextInput label="Icon (an emoji)" value={v.icon} onChange={x => u({ icon: x })} max={8} />
      </div>
      <TextInput label="Summary" value={v.summary} onChange={x => u({ summary: x })} max={300} multiline required />
      <AssetInput label="Card image" value={v.image} onChange={image => u({ image })} />
      <div className="cms-two">
        <TextInput label="Image description (for screen readers)" value={v.image_alt} onChange={x => u({ image_alt: x })} max={120} />
        <TextInput label="Badge (for example Most popular)" value={v.badge} onChange={x => u({ badge: x })} max={30} hint="Leave empty for no badge." />
      </div>
    </>
  );
}

export function SolutionPageForm({ v, set }: P<SolutionPageContent>) {
  const u = (patch: Partial<SolutionPageContent>) => set({ ...v, ...patch });
  return (
    <>
      <Group title="Search appearance">
        <TextInput label="Page title (shown in the browser tab and search results)" value={v.meta.title} onChange={x => u({ meta: { ...v.meta, title: x } })} max={120} required />
        <TextInput label="Description" value={v.meta.description} onChange={x => u({ meta: { ...v.meta, description: x } })} max={320} multiline />
        <div className="cms-two">
          <TextInput label="Social share title" value={v.meta.og_title} onChange={x => u({ meta: { ...v.meta, og_title: x } })} max={120} />
          <TextInput label="Social share description" value={v.meta.og_description} onChange={x => u({ meta: { ...v.meta, og_description: x } })} max={320} />
        </div>
      </Group>
      <Group title="Top of the page" open>
        <TextInput label="Small label" value={v.head.label} onChange={x => u({ head: { ...v.head, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Main title" value={v.head.title} onChange={x => u({ head: { ...v.head, title: x } })} max={200} required />
        <TextInput label="Introduction" value={v.head.intro} onChange={x => u({ head: { ...v.head, intro: x } })} max={600} multiline />
        <TextInput label="Back button text" value={v.back_label} onChange={x => u({ back_label: x })} max={40} required />
      </Group>
      <Group title={`Types of work (${v.types.items.length})`}>
        <TextInput label="Small label" value={v.types.label} onChange={x => u({ types: { ...v.types, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Heading" value={v.types.heading} onChange={x => u({ types: { ...v.types, heading: x } })} max={200} />
        <TextInput label="Introduction" value={v.types.intro} onChange={x => u({ types: { ...v.types, intro: x } })} max={500} multiline />
        <ListEditor items={v.types.items} onChange={items => u({ types: { ...v.types, items } })} min={1} max={12} noun="Type"
          newItem={() => ({ reverse: false, title: '', image: '', image_alt: '', description: '', use_cases: '' })}>
          {(it, s) => (
            <>
              <TextInput label="Title" value={it.title} onChange={x => s({ ...it, title: x })} max={120} required />
              <TextInput label="Description" value={it.description} onChange={x => s({ ...it, description: x })} max={1200} multiline rows={4} required />
              <RichInput label="Use cases" value={it.use_cases} onChange={x => s({ ...it, use_cases: x })} max={1000} multiline rows={2} hint="For example <strong>Use cases:</strong> followed by the list." />
              <AssetInput label="Image" value={it.image} onChange={image => s({ ...it, image })} />
              <div className="cms-two">
                <TextInput label="Image description (for screen readers)" value={it.image_alt} onChange={x => s({ ...it, image_alt: x })} max={120} />
                <ToggleInput label="Put the image on the right" checked={it.reverse} onChange={reverse => s({ ...it, reverse })} />
              </div>
            </>
          )}
        </ListEditor>
      </Group>
      <Group title="Quality comparison">
        <TextInput label="Small label" value={v.quality.label} onChange={x => u({ quality: { ...v.quality, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Heading" value={v.quality.heading} onChange={x => u({ quality: { ...v.quality, heading: x } })} max={200} />
        <TextInput label="Introduction" value={v.quality.intro} onChange={x => u({ quality: { ...v.quality, intro: x } })} max={500} multiline />
        <CompareForm legend="Left card (the weaker option)" v={v.quality.bad} set={bad => u({ quality: { ...v.quality, bad } })} />
        <CompareForm legend="Right card (your standard)" v={v.quality.good} set={good => u({ quality: { ...v.quality, good } })} />
      </Group>
      <Group title="Enquiry section"><FormCtaForm v={v.cta} set={cta => u({ cta })} /></Group>
    </>
  );
}

export function SolutionsDocForm({ v, set }: P<SolutionsPageDoc>) {
  const u = (patch: Partial<SolutionsPageDoc>) => set({ ...v, ...patch });
  return (
    <>
      <Group title="Top of the page" open>
        <TextInput label="Small label" value={v.head.label} onChange={x => u({ head: { ...v.head, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Main title" value={v.head.title} onChange={x => u({ head: { ...v.head, title: x } })} max={200} required />
        <TextInput label="Introduction" value={v.head.intro} onChange={x => u({ head: { ...v.head, intro: x } })} max={600} multiline />
      </Group>
      <Group title="Solutions list heading">
        <p className="cms-note">The cards themselves are the solutions in the list on the left. Add, edit, hide and reorder them there.</p>
        <TextInput label="Small label" value={v.list.label} onChange={x => u({ list: { ...v.list, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Heading" value={v.list.heading} onChange={x => u({ list: { ...v.list, heading: x } })} max={200} />
        <TextInput label="Introduction" value={v.list.intro} onChange={x => u({ list: { ...v.list, intro: x } })} max={400} multiline />
        <TextInput label="Card link text" value={v.list.card_link_label} onChange={x => u({ list: { ...v.list, card_link_label: x } })} max={40} />
      </Group>
      <Group title="Quality comparison">
        <TextInput label="Small label" value={v.quality.label} onChange={x => u({ quality: { ...v.quality, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Heading" value={v.quality.heading} onChange={x => u({ quality: { ...v.quality, heading: x } })} max={200} />
        <TextInput label="Introduction" value={v.quality.intro} onChange={x => u({ quality: { ...v.quality, intro: x } })} max={500} multiline />
        <CompareForm legend="Left card (the weaker option)" v={v.quality.bad} set={bad => u({ quality: { ...v.quality, bad } })} />
        <CompareForm legend="Right card (your standard)" v={v.quality.good} set={good => u({ quality: { ...v.quality, good } })} />
      </Group>
      <Group title="Enquiry section"><FormCtaForm v={v.cta} set={cta => u({ cta })} /></Group>
    </>
  );
}

// ---- Industries -----------------------------------------------------------------------------------------------------------
export function IndustryCardForm({ v, set }: P<IndustryCard>) {
  const u = (patch: Partial<IndustryCard>) => set({ ...v, ...patch });
  return (
    <>
      <div className="cms-two">
        <TextInput label="Title" value={v.title} onChange={x => u({ title: x })} max={120} required />
        <TextInput label="Icon (an emoji)" value={v.icon} onChange={x => u({ icon: x })} max={8} />
      </div>
      <TextInput label="Summary" value={v.summary} onChange={x => u({ summary: x })} max={500} multiline required />
      <AssetInput label="Card image" value={v.image} onChange={image => u({ image })} />
      <TextInput label="Image description (for screen readers)" value={v.image_alt} onChange={x => u({ image_alt: x })} max={120} />
      <fieldset className="cms-fieldset"><legend>Small tags on the image (up to 3)</legend>
        <StringListEditor items={v.tags} onChange={tags => u({ tags })} max={3} maxLen={30} noun="Tag" />
      </fieldset>
      <fieldset className="cms-fieldset"><legend>Feature list (up to 8)</legend>
        <StringListEditor items={v.features} onChange={features => u({ features })} max={8} maxLen={200} noun="Feature" />
      </fieldset>
      <div className="cms-two">
        <label className="cms-field"><span>Where &quot;See more details&quot; goes <small>optional</small></span>
          <input className="cms-input" maxLength={500} value={v.link} placeholder="Leave empty to open this industry's detail page" onChange={e => u({ link: e.target.value })} />
        </label>
        <TextInput label="Quote button text" value={v.cta_label} onChange={x => u({ cta_label: x })} max={40} hint="Leave empty to use the page default." />
      </div>
      <ToggleInput label="Dark featured style (shown in its own row under the standard cards)" checked={v.dark} onChange={dark => u({ dark })} />
      <ToggleInput label="Show the &quot;Or email…&quot; line under the button" checked={v.show_email} onChange={show_email => u({ show_email })} />
    </>
  );
}

export function IndustryDetailForm({ v, set }: P<IndustryDetail>) {
  const u = (patch: Partial<IndustryDetail>) => set({ ...v, ...patch });
  return (
    <>
      <TextInput label="Title" value={v.title} onChange={x => u({ title: x })} max={120} required />
      <TextInput label="Introduction" value={v.intro} onChange={x => u({ intro: x })} max={800} multiline rows={4} required />
      <AssetInput label="Image" value={v.image} onChange={image => u({ image })} />
      <div className="cms-two">
        <ColorInput label="Accent color" value={v.accent} onChange={accent => u({ accent })} />
        <ColorInput label="Soft accent color" value={v.accent_soft} onChange={accent_soft => u({ accent_soft })} hint="A see-through version used for backgrounds, for example rgba(200,146,42,0.16)." />
      </div>
      <fieldset className="cms-fieldset"><legend>Bullet points (up to 8)</legend><StringListEditor items={v.bullets} onChange={bullets => u({ bullets })} max={8} maxLen={200} noun="Bullet" /></fieldset>
      <fieldset className="cms-fieldset"><legend>Small chips (up to 8)</legend><StringListEditor items={v.chips} onChange={chips => u({ chips })} max={8} maxLen={40} noun="Chip" /></fieldset>
      <fieldset className="cms-fieldset"><legend>Impact box</legend>
        <TextInput label="Heading" value={v.impact_title} onChange={x => u({ impact_title: x })} max={160} />
        <TextInput label="Text" value={v.impact_text} onChange={x => u({ impact_text: x })} max={600} multiline />
      </fieldset>
      <fieldset className="cms-fieldset"><legend>How we create value (up to 6 pillars)</legend>
        <ListEditor items={v.pillars} onChange={pillars => u({ pillars })} max={6} noun="Pillar" newItem={() => ({ heading: '', text: '' })}>
          {(p, s) => (
            <>
              <TextInput label="Heading" value={p.heading} onChange={x => s({ ...p, heading: x })} max={80} required />
              <TextInput label="Text" value={p.text} onChange={x => s({ ...p, text: x })} max={400} multiline required />
            </>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
}

export function IndustriesDocForm({ v, set }: P<IndustriesPageDoc>) {
  const u = (patch: Partial<IndustriesPageDoc>) => set({ ...v, ...patch });
  return (
    <>
      <Group title="Top of the page" open>
        <TextInput label="Small label" value={v.head.label} onChange={x => u({ head: { ...v.head, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Main title" value={v.head.title} onChange={x => u({ head: { ...v.head, title: x } })} max={200} required />
        <TextInput label="Introduction" value={v.head.intro} onChange={x => u({ head: { ...v.head, intro: x } })} max={600} multiline />
      </Group>
      <Group title="Numbers strip">
        <ListEditor items={v.stats} onChange={stats => u({ stats })} max={6} noun="Number" newItem={() => ({ value: '', label: '', sub: '' })}>
          {(it, s) => (
            <div className="cms-three">
              <TextInput label="Figure" value={it.value} onChange={x => s({ ...it, value: x })} max={12} required />
              <TextInput label="Caption" value={it.label} onChange={x => s({ ...it, label: x })} max={60} required />
              <TextInput label="Detail line" value={it.sub} onChange={x => s({ ...it, sub: x })} max={80} />
            </div>
          )}
        </ListEditor>
      </Group>
      <Group title="Industry card buttons">
        <p className="cms-note">The cards themselves are the industries in the list on the left. These are the shared button and email wording.</p>
        <div className="cms-two">
          <TextInput label="Quote button text" value={v.cards.quote_label} onChange={x => u({ cards: { ...v.cards, quote_label: x } })} max={40} />
          <TextInput label="Details button text" value={v.cards.more_label} onChange={x => u({ cards: { ...v.cards, more_label: x } })} max={40} />
        </div>
        <div className="cms-two">
          <TextInput label="Email line text" value={v.cards.email_prefix} onChange={x => u({ cards: { ...v.cards, email_prefix: x } })} max={40} />
          <TextInput label="Email address" value={v.cards.email} onChange={x => u({ cards: { ...v.cards, email: x } })} max={120} />
        </div>
      </Group>
      <Group title="Comparison">
        <TextInput label="Small label" value={v.difference.label} onChange={x => u({ difference: { ...v.difference, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Heading" value={v.difference.title} onChange={x => u({ difference: { ...v.difference, title: x } })} max={200} />
        <TextInput label="Introduction" value={v.difference.intro} onChange={x => u({ difference: { ...v.difference, intro: x } })} max={500} multiline />
        <CompareForm legend="Left card (the weaker option)" v={v.difference.bad} set={bad => u({ difference: { ...v.difference, bad } })} />
        <CompareForm legend="Right card (your standard)" v={v.difference.good} set={good => u({ difference: { ...v.difference, good } })} />
      </Group>
      <Group title="How it works">
        <TextInput label="Small label" value={v.process.label} onChange={x => u({ process: { ...v.process, label: x } })} max={60} hint={LABEL_HINT} />
        <RichInput label="Heading" value={v.process.title} onChange={x => u({ process: { ...v.process, title: x } })} max={200} />
        <ListEditor items={v.process.steps} onChange={steps => u({ process: { ...v.process, steps } })} min={1} max={8} noun="Step" newItem={() => ({ title: '', body: '' })}>
          {(st, s) => (<><TextInput label="Title" value={st.title} onChange={x => s({ ...st, title: x })} max={80} required /><TextInput label="Description" value={st.body} onChange={x => s({ ...st, body: x })} max={300} multiline /></>)}
        </ListEditor>
      </Group>
      <Group title="Enquiry section"><FormCtaForm v={v.cta} set={cta => u({ cta })} /></Group>
      <Group title="Industry detail pages (shared wording)">
        <div className="cms-two">
          <TextInput label="Back link text" value={v.detail.back_label} onChange={x => u({ detail: { ...v.detail, back_label: x } })} max={60} />
          <TextInput label="Small label" value={v.detail.eyebrow} onChange={x => u({ detail: { ...v.detail, eyebrow: x } })} max={40} />
        </div>
        <TextInput label="Pillars heading" value={v.detail.pillars_heading} onChange={x => u({ detail: { ...v.detail, pillars_heading: x } })} max={80} />
        <TextInput label="Closing box heading" value={v.detail.why_title} onChange={x => u({ detail: { ...v.detail, why_title: x } })} max={80} />
        <TextInput label="Closing box text" value={v.detail.why_text} onChange={x => u({ detail: { ...v.detail, why_text: x } })} max={400} multiline />
      </Group>
    </>
  );
}
