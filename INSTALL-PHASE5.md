# CMS Phase 5 (Homepage): install and test guide

Every section of the homepage becomes editable in **Admin → Website → Homepage**: text, buttons, numbers, images, FAQ,
case studies and more, plus **show/hide** and **reorder** for each section, with draft, preview, publish, unpublish and version history.

**Out of the box the homepage does not change.** I diffed the rendered HTML of your current homepage against the new
database-driven one: **zero differences** (after ignoring React's invisible comment markers).

Apply in order: Phases 2, 3, 4, then this one.

## 1. Add the files (no patch needed)
Unzip over your project root and choose **Replace** when asked. The zip holds the new files plus complete copies of the 7 edited
files (`app/(site)/page.tsx`, `lib/cms/revalidation.ts`, `lib/cms/types.ts`, `lib/admin/tabs.ts`, `components/admin/views.tsx`,
`components/admin/icons.css`, `components/admin/cms/cms.css`). Then **stop and restart** `npm run dev`.
No new npm packages or environment variables.

## 2. Run the migration (Supabase dashboard → SQL Editor)
Paste and run `supabase/migrations/20261201180000_cms_homepage.sql`. It needs Phases 2 and 4 already applied. Safe to run twice.

Your database already had homepage tables from an earlier, unused design with eight **generic** sections (testimonials, featured
projects...) that your real homepage does not have. This migration keeps that design (drafts, publish, unpublish, reorder, history
functions) and adapts it to the **nine real sections**: hero, what we do, case studies, how we work, numbers, philosophy, FAQ,
contact, vision and mission. In detail it:
- Removes the eight old placeholder rows **only if they are still untouched** (empty and unpublished). If anyone had edited one, the
  migration stops with an error and deletes nothing (tested).
- Seeds the nine sections as **published**, with exactly today's text, so nothing changes visually.
- Adds validation in the database (links cannot be `javascript:`, images must be `/path` or `https://`, lengths and item counts capped).
  Drafts and published rows are both checked. The rules live in one shared spec used by the website, the admin forms and the database.
- Makes visitors see a section only when it is **published and switched on**.
- Adds `cms_set_homepage_visibility` (audited show/hide). The existing publish, unpublish, reorder and restore functions are kept.

If you later use `supabase db push`: `supabase migration repair --status applied 20261201180000`.

## 3. Test it (signed in as admin)
1. The homepage looks exactly as before (header, hero, every section, footer).
2. **Website → Homepage**: nine sections listed, each Published and Shown.
3. **Edit FAQ**: change an answer, **Save draft**. A private window still shows the old text. **Preview on site** shows yours.
   **Publish**: the private window updates right away.
4. Untick **Shown** on a section: it disappears from the homepage; tick it again: it returns with its content.
5. Move **Numbers** up and click **Save new order**. The section order changes and the tinted / plain background rhythm still alternates correctly.
6. **Hero**: change the headline words, remove all scrolling-list items (the strip disappears), edit the headline numbers, try a second button with text but no address (it is refused).
7. Try `javascript:alert(1)` as a button address or an `http://` image: refused with a clear message.
8. Open **Previously published versions** on a section, click **Use as draft**, then Publish: you are back to the old version.
9. **Unpublish** a section: it leaves the homepage. Publish it again.
10. Sign in as a reviewer: the Homepage tab is not visible. In Supabase, `activity_log` records `cms_publish`, `cms_show`, `cms_hide`, `cms_reorder`, `cms_unpublish`.

## 4. Deploy
Either order works: without the migration the website shows its built-in homepage (identical content). The admin screens need the migration.

## Safety design
- **The homepage can never come up empty or broken.** No rows, a database outage, or one section with invalid content: that section
  (or the whole page) falls back to the built-in content. I tested each: outage and empty database render a page identical to the original;
  a hostile or invalid section falls back to its default while the others use your edits.
- **Drafts are private**, and nothing changes publicly until you publish. A section that is switched off or unpublished is not even readable by visitors.
- **The enquiry form is protected.** Only the words around it are editable. Its fields and where submissions go stay in code.

## Limits and notes
- There are nine fixed section types. You can edit, hide and reorder them, but adding a brand-new kind of section needs code.
- Case studies: the first card is the large featured one (the only one with an image), then up to two small cards. Image tiles: 2 to 4. Hero video: MP4 only.
- Page title and meta description are not here (SEO phase). Images can be any `https://` address or one from the Media library.
- Two things I noticed in your existing content (kept exactly as they are; edit them if they are mistakes): the second case study's text says
  "2,000 realistic software engineering tasks" but its figure says "1K"; and the contact section's anchor id is `Contact Us` (with a space), which I preserved in case links rely on it.
- `contact@diraflowai.com` appears in the contact card and the error message; both are editable here (page text elsewhere is unchanged).

## What was verified, and what was not
Verified: migration, rollback and re-run on a database stub copied from your live homepage tables and functions (including the
edited-row protection); behaviour tests for visibility, validation, publish, restore, reorder, permissions and the audit trail;
**5,530 automatically mutated test cases through both the TypeScript and the database validators: zero disagreements**; 29 unit tests;
typecheck; lint; production builds against a mocked Supabase for seven scenarios (normal, custom with reorder/hide/unpublish/edits, hostile
content, outage, empty, plus the original for comparison); the rendered-HTML diff; the package on a clean Phase 4 project.
**Not verified:** clicking through the admin screens in a browser against your real Supabase login. Step 3 is that test; please tell me
anything that behaves differently.

## Rollback
`supabase/rollbacks/20261201180000_cms_homepage_down.sql` restores the earlier eight placeholder rows and rules (it deletes the nine
sections, their drafts and their history). The website keeps working on its built-in homepage.
