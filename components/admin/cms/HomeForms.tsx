'use client';
import type {
  CaseStudiesContent, ContactContent, FaqContent, HeroContent, HomepageContentMap, HomepageKey, PhilosophyContent, ProcessContent,
  StatsContent, VisionMissionContent, WhatWeDoContent,
} from '@/lib/cms/homepage-spec';
import { AssetInput, CtaInput, ListEditor, StringListEditor, TextInput, TitleInput } from './FormParts';
import './cms.css';

type P<T> = { v: T; set: (v: T) => void };
const LABEL_HINT = 'The small uppercase words above the heading. Leave empty to hide.';

function HeroForm({ v, set }: P<HeroContent>) {
  const u = (patch: Partial<HeroContent>) => set({ ...v, ...patch });
  return (
    <>
      <fieldset className="cms-fieldset"><legend>Headline</legend>
        <div className="cms-three">
          <TextInput label="Start (first line)" value={v.headline_start} onChange={x => u({ headline_start: x })} max={120} required />
          <TextInput label="Italic word(s)" value={v.headline_em} onChange={x => u({ headline_em: x })} max={60} />
          <TextInput label="Highlighted word(s)" value={v.headline_highlight} onChange={x => u({ headline_highlight: x })} max={60} />
        </div>
        <small className="cms-hint">Reads as: <strong>{v.headline_start} / <em>{v.headline_em}</em> <u>{v.headline_highlight}</u></strong> (the italic and highlighted words go on the second line).</small>
      </fieldset>
      <TextInput label="Description" value={v.description} onChange={x => u({ description: x })} max={600} multiline />
      <fieldset className="cms-fieldset"><legend>Buttons (clear the text to hide a button)</legend>
        <CtaInput label="Main button" value={v.primary_cta} onChange={primary_cta => u({ primary_cta })} />
        <CtaInput label="Second button" value={v.secondary_cta} onChange={secondary_cta => u({ secondary_cta })} />
      </fieldset>
      <fieldset className="cms-fieldset"><legend>Headline numbers (count up when visitors reach them)</legend>
        <ListEditor items={v.stats} onChange={stats => u({ stats })} max={6} noun="Number" newItem={() => ({ target: 0, prefix: '', suffix: '', decimals: 0, label: '' })}>
          {(s, set2) => (
            <>
              <div className="cms-three">
                <label className="cms-field"><span>Number</span><input className="cms-input" type="number" step="any" value={s.target} onChange={e => set2({ ...s, target: e.target.value === '' ? 0 : Number(e.target.value) })} /></label>
                <TextInput label="Before the number" value={s.prefix} onChange={x => set2({ ...s, prefix: x })} max={4} />
                <TextInput label="After the number" value={s.suffix} onChange={x => set2({ ...s, suffix: x })} max={6} hint="For example + or %+" />
              </div>
              <div className="cms-two">
                <label className="cms-field"><span>Decimal places</span><select className="cms-input" value={s.decimals} onChange={e => set2({ ...s, decimals: Number(e.target.value) })}><option value={0}>0</option><option value={1}>1</option><option value={2}>2</option></select></label>
                <TextInput label="Caption" value={s.label} onChange={x => set2({ ...s, label: x })} max={60} required />
              </div>
            </>
          )}
        </ListEditor>
      </fieldset>
      <fieldset className="cms-fieldset"><legend>Scrolling list of services</legend>
        <StringListEditor items={v.ticker} onChange={ticker => u({ ticker })} max={20} maxLen={40} noun="Item" />
        <small className="cms-hint">Remove every item to hide the scrolling strip.</small>
      </fieldset>
      <fieldset className="cms-fieldset"><legend>Background video</legend>
        <StringListEditor items={v.video_sources} onChange={video_sources => u({ video_sources })} max={3} maxLen={500} noun="Video address" placeholder="https://… .mp4" />
        <small className="cms-hint">MP4 files only, as https:// addresses. Add a second, smaller file as a fallback. Remove all to show no video.</small>
      </fieldset>
    </>
  );
}

function WhatWeDoForm({ v, set }: P<WhatWeDoContent>) {
  const u = (patch: Partial<WhatWeDoContent>) => set({ ...v, ...patch });
  return (
    <>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      <TextInput label="Description" value={v.description} onChange={x => u({ description: x })} max={400} multiline />
      <fieldset className="cms-fieldset"><legend>Image tiles (2 to 4)</legend>
        <ListEditor items={v.tiles} onChange={tiles => u({ tiles })} min={2} max={4} noun="Tile" newItem={() => ({ image: '', alt: '', caption: '' })}>
          {(t, s) => (
            <>
              <AssetInput label="Image" value={t.image} onChange={x => s({ ...t, image: x })} />
              <div className="cms-two">
                <TextInput label="Caption on the image" value={t.caption} onChange={x => s({ ...t, caption: x })} max={60} required />
                <TextInput label="Image description (for screen readers)" value={t.alt} onChange={x => s({ ...t, alt: x })} max={120} />
              </div>
            </>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
}

function CaseStudiesForm({ v, set }: P<CaseStudiesContent>) {
  const u = (patch: Partial<CaseStudiesContent>) => set({ ...v, ...patch });
  return (
    <>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      <fieldset className="cms-fieldset"><legend>Case studies (the first one is the large featured card)</legend>
        <ListEditor items={v.items} onChange={items => u({ items })} min={1} max={3} noun="Case study" newItem={() => ({ eyebrow: 'Case study', title: '', body: '', image: '', image_alt: '', stats: [] })}>
          {(c, s, i) => (
            <>
              <TextInput label="Small label" value={c.eyebrow} onChange={x => s({ ...c, eyebrow: x })} max={40} />
              <TextInput label="Title" value={c.title} onChange={x => s({ ...c, title: x })} max={160} required />
              <TextInput label="Summary" value={c.body} onChange={x => s({ ...c, body: x })} max={500} multiline />
              {i === 0 && (
                <>
                  <AssetInput label="Image (featured card only)" value={c.image} onChange={x => s({ ...c, image: x })} />
                  <TextInput label="Image description (for screen readers)" value={c.image_alt} onChange={x => s({ ...c, image_alt: x })} max={120} />
                </>
              )}
              <div className="cms-field"><span>Results (up to 4)</span>
                <ListEditor items={c.stats} onChange={stats => s({ ...c, stats })} max={4} noun="Result" newItem={() => ({ value: '', label: '' })}>
                  {(r, rs) => (
                    <div className="cms-two">
                      <TextInput label="Figure" value={r.value} onChange={x => rs({ ...r, value: x })} max={12} required />
                      <TextInput label="Caption" value={r.label} onChange={x => rs({ ...r, label: x })} max={40} required />
                    </div>
                  )}
                </ListEditor>
              </div>
            </>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
}

function ProcessForm({ v, set }: P<ProcessContent>) {
  const u = (patch: Partial<ProcessContent>) => set({ ...v, ...patch });
  return (
    <>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      <fieldset className="cms-fieldset"><legend>Steps (numbered automatically)</legend>
        <ListEditor items={v.steps} onChange={steps => u({ steps })} min={1} max={8} noun="Step" newItem={() => ({ title: '', body: '' })}>
          {(st, s) => (
            <>
              <TextInput label="Title" value={st.title} onChange={x => s({ ...st, title: x })} max={80} required />
              <TextInput label="Description" value={st.body} onChange={x => s({ ...st, body: x })} max={400} multiline />
            </>
          )}
        </ListEditor>
      </fieldset>
      <AssetInput label="Image beside the steps (leave empty for none)" value={v.image} onChange={image => u({ image })} />
      <TextInput label="Image description (for screen readers)" value={v.image_alt} onChange={x => u({ image_alt: x })} max={120} />
    </>
  );
}

function StatsForm({ v, set }: P<StatsContent>) {
  const u = (patch: Partial<StatsContent>) => set({ ...v, ...patch });
  return (
    <>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      <fieldset className="cms-fieldset"><legend>Numbers</legend>
        <ListEditor items={v.items} onChange={items => u({ items })} min={1} max={8} noun="Number" newItem={() => ({ value: '', label: '', sub: '' })}>
          {(it, s) => (
            <>
              <div className="cms-two">
                <TextInput label="Figure" value={it.value} onChange={x => s({ ...it, value: x })} max={12} required hint="For example 94.1% or 8K+" />
                <TextInput label="Caption" value={it.label} onChange={x => s({ ...it, label: x })} max={80} required />
              </div>
              <TextInput label="Detail line" value={it.sub} onChange={x => s({ ...it, sub: x })} max={120} />
            </>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
}

function PhilosophyForm({ v, set }: P<PhilosophyContent>) {
  const u = (patch: Partial<PhilosophyContent>) => set({ ...v, ...patch });
  return (
    <>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      <TextInput label="Paragraph" value={v.body} onChange={x => u({ body: x })} max={600} multiline rows={4} />
      <fieldset className="cms-fieldset"><legend>Bullet points</legend>
        <StringListEditor items={v.bullets} onChange={bullets => u({ bullets })} max={8} maxLen={200} noun="Bullet" />
      </fieldset>
      <AssetInput label="Image (leave empty for none)" value={v.image} onChange={image => u({ image })} />
      <TextInput label="Image description (for screen readers)" value={v.image_alt} onChange={x => u({ image_alt: x })} max={120} />
    </>
  );
}

function FaqForm({ v, set }: P<FaqContent>) {
  const u = (patch: Partial<FaqContent>) => set({ ...v, ...patch });
  return (
    <>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      <fieldset className="cms-fieldset"><legend>Questions (1 to 30)</legend>
        <ListEditor items={v.items} onChange={items => u({ items })} min={1} max={30} noun="Question" newItem={() => ({ q: '', a: '' })}>
          {(it, s) => (
            <>
              <TextInput label="Question" value={it.q} onChange={x => s({ ...it, q: x })} max={200} required />
              <TextInput label="Answer" value={it.a} onChange={x => s({ ...it, a: x })} max={1500} multiline rows={4} required hint="Leave a blank line to start a new paragraph." />
            </>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
}

function ContactForm({ v, set }: P<ContactContent>) {
  const u = (patch: Partial<ContactContent>) => set({ ...v, ...patch });
  return (
    <>
      <p className="cms-hint">The form itself (its fields and where enquiries are sent) is not editable here, so a content edit can never break or redirect enquiries.</p>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      <TextInput label="Introduction" value={v.intro} onChange={x => u({ intro: x })} max={300} multiline />
      <fieldset className="cms-fieldset"><legend>Information cards (left side, up to 4)</legend>
        <ListEditor items={v.cards} onChange={cards => u({ cards })} max={4} noun="Card" newItem={() => ({ icon: '', title: '', body: '', link_text: '', link_href: '' })}>
          {(c, s) => (
            <>
              <div className="cms-two">
                <TextInput label="Icon (an emoji)" value={c.icon} onChange={x => s({ ...c, icon: x })} max={8} />
                <TextInput label="Title" value={c.title} onChange={x => s({ ...c, title: x })} max={60} required />
              </div>
              <TextInput label="Text" value={c.body} onChange={x => s({ ...c, body: x })} max={300} multiline />
              <div className="cms-two">
                <TextInput label="Link text (optional)" value={c.link_text} onChange={x => s({ ...c, link_text: x })} max={80} />
                <label className="cms-field"><span>Link address</span><input className="cms-input" maxLength={500} value={c.link_href} placeholder="mailto:… or /page or https://…" onChange={e => s({ ...c, link_href: e.target.value })} /></label>
              </div>
            </>
          )}
        </ListEditor>
      </fieldset>
      <AssetInput label="Photo under the cards (leave empty for none)" value={v.image} onChange={image => u({ image })} />
      <TextInput label="Photo description (for screen readers)" value={v.image_alt} onChange={x => u({ image_alt: x })} max={120} />
      <fieldset className="cms-fieldset"><legend>Words around the form</legend>
        <TextInput label="Form heading" value={v.form_title} onChange={x => u({ form_title: x })} max={80} />
        <TextInput label="Form introduction" value={v.form_intro} onChange={x => u({ form_intro: x })} max={300} multiline />
        <TextInput label="Message after a successful send" value={v.success_message} onChange={x => u({ success_message: x })} max={200} />
        <TextInput label="Message if sending fails" value={v.error_message} onChange={x => u({ error_message: x })} max={200} hint="Tell people where else to reach you, for example your email address." />
        <TextInput label="Small print under the form" value={v.footnote} onChange={x => u({ footnote: x })} max={120} />
      </fieldset>
    </>
  );
}

function VisionMissionForm({ v, set }: P<VisionMissionContent>) {
  const u = (patch: Partial<VisionMissionContent>) => set({ ...v, ...patch });
  const card = (k: 'vision' | 'mission', title: string) => (
    <fieldset className="cms-fieldset"><legend>{title}</legend>
      <TextInput label="Label" value={v[k].label} onChange={x => u({ [k]: { ...v[k], label: x } } as Partial<VisionMissionContent>)} max={30} />
      <TextInput label="Heading" value={v[k].heading} onChange={x => u({ [k]: { ...v[k], heading: x } } as Partial<VisionMissionContent>)} max={160} required />
      <TextInput label="Text" value={v[k].body} onChange={x => u({ [k]: { ...v[k], body: x } } as Partial<VisionMissionContent>)} max={500} multiline rows={4} />
    </fieldset>
  );
  return (
    <>
      <TextInput label="Small label" value={v.label} onChange={x => u({ label: x })} max={60} hint={LABEL_HINT} />
      <TitleInput value={v.title} onChange={title => u({ title })} />
      {card('vision', 'Vision card')}
      {card('mission', 'Mission card')}
      <fieldset className="cms-fieldset"><legend>Values (up to 8)</legend>
        <ListEditor items={v.pillars} onChange={pillars => u({ pillars })} max={8} noun="Value" newItem={() => ({ icon: '', label: '' })}>
          {(p, s) => (
            <div className="cms-two">
              <TextInput label="Icon (an emoji)" value={p.icon} onChange={x => s({ ...p, icon: x })} max={8} />
              <TextInput label="Name" value={p.label} onChange={x => s({ ...p, label: x })} max={30} required />
            </div>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
}

/** The form for one homepage section. */
export function renderHomeForm<K extends HomepageKey>(key: K, value: HomepageContentMap[K], set: (v: HomepageContentMap[K]) => void) {
  // Each case narrows the generic pair; the casts keep the call sites above strictly typed.
  const v = value as never, s = set as never;
  switch (key as HomepageKey) {
    case 'hero': return <HeroForm v={v} set={s} />;
    case 'what_we_do': return <WhatWeDoForm v={v} set={s} />;
    case 'case_studies': return <CaseStudiesForm v={v} set={s} />;
    case 'process': return <ProcessForm v={v} set={s} />;
    case 'stats': return <StatsForm v={v} set={s} />;
    case 'philosophy': return <PhilosophyForm v={v} set={s} />;
    case 'faq': return <FaqForm v={v} set={s} />;
    case 'contact': return <ContactForm v={v} set={s} />;
    case 'vision_mission': return <VisionMissionForm v={v} set={s} />;
  }
}
