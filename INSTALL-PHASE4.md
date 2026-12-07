# CMS Phase 4 (global content): install and test guide

The header, mobile menu, footer, logo, contact details, social links and a new announcement banner move from hardcoded
code into the CMS. Edit them in **Admin → Website → Site settings** (draft, preview, publish, previous versions) and manage
images and PDFs in **Admin → Website → Media library** (this also completes the Media Library that was planned as Phase 2b).

**Out of the box nothing changes on the site.** The migration seeds today's exact content, and I diffed the real rendered
HTML of the old and new header, menu and footer (differences listed below).

Apply in order: Phase 2, Phase 3, then this. (Your live database already has Phases 2 and 3.)

## 1. Add the files (repo root)

Unzip over your repo root, then:

```bash
git apply phase4-modify-existing-files.patch
```
(If you changed those files since Phase 3, use `git apply --3way ...`.)

Edited files (11): `app/(site)/layout.tsx`, `app/api/cms/revalidate/route.ts`, `components/SiteChrome.tsx`,
`components/admin/cms/api.ts`, `components/admin/cms/cms.css`, `components/admin/icons.css`, `components/admin/views.tsx`,
`lib/admin/tabs.ts`, `lib/cms/public.ts`, `lib/cms/revalidation.ts`, `lib/cms/types.ts`.

New files (17 + 2 SQL): `components/chrome/*` (data-driven menu, drawer, banner, links, icons), `components/SiteFooter.tsx`,
`components/admin/cms/` (`SettingEditor`, `SettingsForms`, `SiteSettingsManager`, `LinkListEditor`, `MediaLibrary`,
`MediaPicker`, `media.ts`), `lib/cms/site-config.ts`, `site.ts`, `social-icons.ts`, `site-config.test.ts`, and
`supabase/migrations/20261201150000_cms_site_settings.sql` + the rollback. No new npm packages or env vars.

## 2. Run the migration (Supabase dashboard → SQL Editor)

Paste and run `20261201150000_cms_site_settings.sql`. Safe to run before or after deploying the code, and safe to run twice.

It only touches `cms_settings` (existing table) and adds functions. It:
- Seeds four rows (`site`, `navigation`, `footer`, `announcement`) with exactly what the site shows today. It never overwrites rows that already exist.
- Adds a validation trigger on `cms_settings`: links must be `/page`, `#anchor`, `https://`, `mailto:` or `tel:` (so `javascript:`/`data:`
  links are refused), lengths are capped, social links must be https, and so on. Drafts (`*_draft` rows) are forced private.
- Adds `cms_publish_setting`, `cms_discard_setting_draft` and `cms_log_media` (admin + MFA only, audited).

If you later use `supabase db push`, mark it applied first: `supabase migration repair --status applied 20261201150000`.

## 3. Test locally (`npm run dev`), signed in as admin

1. **Nothing changed:** header, mobile menu and footer look as before.
2. **Website → Site settings**: four tabs (Brand and contact, Navigation, Footer, Announcement banner), each showing current values.
3. **Navigation:** rename a link, **Save draft**. In a private window the site is unchanged. **Preview on site** shows your change with a
   yellow "Preview mode" bar. **Publish**: the private window updates right away, on every page.
4. **Previous versions:** open the list at the bottom, **Load** the old one, **Publish**: you are back.
5. **Announcement banner:** switch on, type a message and optional link, Publish. It appears above the header on every page. Dismiss it
   (it stays dismissed for you); change the message and it comes back. Try "Show from / Hide after".
6. **Footer:** add a column, reorder, untick "Shown" on a link, use `{year}` in the copyright line.
7. **Logo:** upload an image in **Media library**, then in **Brand and contact → Choose from library**, Preview, Publish.
8. **Safety:** type `javascript:alert(1)` as a link address and Save draft: it is refused with a clear message.
9. **Media library:** upload a JPG/PNG and a PDF, edit the description, copy the address, delete the logo you just used (it warns it is in use).
10. Sign in as a reviewer: the Website tabs are not visible. In Supabase, `activity_log` shows `cms_publish`, `cms_discard`, `cms_upload`.

## 4. Deploy
Either order works (without the migration the site simply shows its built-in defaults). The admin screens need the migration.

## Differences from the old rendering (from the HTML diff)
- Footer **FAQ** link is now `/#faq` (was `#faq`, which did nothing outside the home page). Edit it in the footer settings if you prefer the old value.
- Social links gain `rel="noopener noreferrer"` and icons `aria-hidden` (accessibility and security); the X button is labelled "X / Twitter" in both places.
- Instagram gradient is defined once (spacing only, identical look). Legal links sit in a layout-neutral wrapper.
- A new optional **contact block** appears in the footer only if you fill in email/phone/address (empty by default).

## Safety design
- **The header and footer can never break the site.** If a setting is missing, invalid or the database cannot be read, that section falls
  back to the built-in default (and logs `[cms] site settings unavailable`). I tested: hostile value, database down, no rows.
- **Drafts are private** (the database forces it) and nothing goes live until Publish.
- **Publish refreshes the entire site immediately.**

## Limits to know
- **Contact email in page text:** `contact@diraflowai.com` is typed directly into about 45 places in page content. The new contact setting
  fills only the footer; it does not change those. We can handle them when we move page content (Phases 5-8) or with a global replace.
- Social platforms are limited to LinkedIn, X, Facebook and Instagram (each needs its icon artwork). Menu: up to 10 links; footer: up to 3 columns (the layout fits 3).
- The "this page is under that menu item" highlighting for Solutions, Industries and Blog sub-pages is still defined in code.
- Favicon, page titles and meta descriptions are not here; they come with the SEO phase.
- Media: SVG is not accepted (it can carry scripts). The "in use" warning on delete checks site settings only, not text inside pages.
- `components/chrome.generated.tsx` is no longer used. It is left in place so you can roll back; delete it once you are happy.

## What was verified, and what was not
Verified: migration, rollback and re-run on a Postgres stub; **65 test values run through both the TypeScript and the database
validators with zero disagreements**; draft privacy, publish, discard, previous-version snapshot, reviewer / no-MFA / anonymous refusals;
19 unit tests; typecheck; lint (no new findings); full builds against a mocked Supabase API for six scenarios (seeded, custom content,
banner, hostile value, database down, no rows); old-versus-new HTML diff; the full Phase 2 + 3 + 4 patch chain on a fresh clone.
The tests caught one real bug in my first draft (the validation trigger lacked permission to its helper functions), fixed before packaging.
**Not verified:** clicking through the admin screens and the browser-only parts (banner dismiss, mobile menu, uploads) against your real
Supabase, because that needs your credentials in a browser. Step 3 is that test; please report anything that behaves differently.

## Rollback
`supabase/rollbacks/20261201150000_cms_site_settings_down.sql` removes the functions, trigger and the four settings rows (and drafts).
The site keeps working: it falls back to its built-in defaults. To also return to the old code, redeploy the previous version.
