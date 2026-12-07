# IMPORTANT: update to Phase 6 (read this first)

**If you already installed the first Phase 6 package, do these three things.** The first package's database migration seeded some
content that did not match the final website code. That is what caused the error on **Industries → Industries page text**, and it also meant:
- the **Media & Entertainment** card had been seeded as *hidden*, so it would have **disappeared from the live /industries page** (the original page shows it as the dark featured card);
- the **Security** card carried 4 tags (two belonged to Media);
- the Industries page text was missing two fields.

1. **Unzip this package over your project root (Replace)** and restart `npm run dev`. The admin and the website are now also tolerant of any
   stored content that is missing a newer field, so this kind of crash cannot recur.
2. **Run `supabase/migrations/20261201213000_cms_catalog_repair.sql`** in the Supabase SQL Editor (once). It sets every solution and industry that
   nobody has edited since installation to exactly the intended content, and for anything an administrator has edited it **only adds the missing
   fields and never overwrites their work**. It also brings the database rules up to date, then checks every solution, industry and page text and
   stops without changing anything if something does not pass. Safe to run more than once.
3. **Check:** `/industries` shows the dark Media card in its own row again (the live site may take up to 5 minutes to refresh), Security shows 2 tags, and
   Industries page text opens.

**If you have NOT installed Phase 6 yet:** run `20261201210000_cms_catalog.sql` (now corrected). The repair script is then a harmless no-op.

**What went wrong and what I changed.** I generated that migration, then changed the card design (adding the featured Media card) without regenerating
it, and my page comparisons used rows built from the code instead of rows the migration actually creates. Now:
- every migration's seed data is exported **from a database the migrations really created** and rendered through the website, then compared with your original pages (all identical, including the homepage and the site header/footer from the earlier phases);
- new automatic tests fail if any migration embeds out-of-date rules or content (I confirmed they fail when I deliberately reintroduce the bug);
- the website and admin fill in any missing field with a safe empty value instead of crashing.

---

# CMS Phase 6 (Solutions and Industries): install and test guide

Both sections become editable in the admin, with no redeploy:
- **Admin → Website → Solutions**: the cards on the Solutions page, the full pages of the four template solutions (3D / LiDAR, audio, video, NLP), the ability to **create new solution pages**, plus a **Solutions page text** tab for the text on the index page.
- **Admin → Website → Industries**: the nine standard cards and the featured Media card, all ten detail pages, the ability to add industries, plus an **Industries page text** tab.

Each item has the full lifecycle (draft, preview, publish, schedule, unpublish, archive, delete) like Careers. The two index pages' text has draft / preview / publish / previous versions like the Site settings.

**Out of the box nothing changes.** I rendered 20 pages from the old code and 20 from the new (solutions, industries, all four solution pages, all ten industry detail pages, and the bespoke pages) and diffed the HTML: **identical** (apart from invisible streaming markers Next.js adds on a first request).

Apply in order: Phases 2 to 5, then this one.

## 1. Add the files (no patch needed)
Unzip over your project root and choose **Replace**. It holds the new files plus complete copies of the 15 edited files. Then **stop and restart** `npm run dev`. No new packages or environment variables.

## 2. Run the migration (Supabase dashboard → SQL Editor)
Paste and run `supabase/migrations/20261201210000_cms_catalog.sql` (then, if you installed the first package, the repair script described at the top). It needs Phases 2, 3, 4 and 5 applied. Safe to run twice. It:
- Creates `cms_solutions` and `cms_industries` (same access model as Careers: visitors see live items only, admins with MFA manage everything) and seeds them as **published** with exactly today's content.
- Stores the two index pages' text as `page_solutions` and `page_industries` in the existing settings table (draft / publish like Site settings).
- Extends the shared validator (new field types: limited formatting, on/off, strict colors) and the Phase 4 publish functions so they also handle these two documents. All other behaviour of those functions is unchanged.
- Validates everything in the database: links and images cannot be `javascript:` or `data:`; headings may only use `<em>`, `<strong>`, `<br>`; colors must be `#hex` or `rgba()`; a new solution page cannot reuse the name of an existing page (blog, careers, admin...).

If you later use `supabase db push`: `supabase migration repair --status applied 20261201210000`.

## 3. Test it (signed in as admin)
1. Both pages and all four solution pages and a few industry detail pages look exactly as before.
2. **Website → Solutions**: six solutions listed (four "Edited here", two "Built in code").
3. Edit the **audio** solution: change a description, **Save changes** (it is live, so it updates immediately). Reload `/audio-annotation` in a private window. Then **Preview on site** on a draft change.
4. **New solution**: pick "Start from a copy of" Audio, give it a title and address, Save draft, Preview, Publish. Its page opens at `/<your-address>` and its card appears on `/solutions`, with no redeploy.
5. Try a web address of `blog`: it is refused. Try `javascript:alert(1)` as a card image: refused.
6. Put `<em>word</em>` and a line break in a page title with the Italic and Line break buttons: it renders correctly. Type `<script>` in a title: refused.
7. **Solutions page text** tab: change the intro, Save draft, Preview, Publish; Previous versions list the earlier text.
8. **Website → Industries**: switch off "Show a card" on Retail: its card leaves `/industries`, but its detail page still works. Edit an accent color (try `red`: refused).
9. Unpublish a solution or industry: it leaves the site. Archive and delete work as for jobs.
10. Reviewer account: neither tab is visible. In Supabase `activity_log` records `cms_publish`, `cms_create`, `cms_edit`.

## 4. Deploy
Either order works. Without the migration the pages show their built-in content (identical). The admin screens need the migration.

## What stays in code, on purpose
- **Three pages with their own hand-built layouts:** `/image-annotation`, `/data-classification` and `/healthcare-life-sciences`. Their *cards* are managed here (the first two in Solutions, Healthcare in Industries, where its card links to its own page), but the pages themselves would change appearance if forced into a template. A "Built in code" solution can be hidden from the list, but its page stays reachable.
- **Enquiry forms:** every form's destination and fields are fixed in code. Only the words around them are editable, so a content edit cannot redirect enquiries.
- **Industry detail URL:** still `/industry-detail?industry=<name>`. Nicer URLs need redirects and belong with the SEO phase.

## Things I noticed in your existing content (kept exactly as they are)
- The Solutions page intro says "**Seven** specialised solutions" but there are six cards.
- The Solutions page enquiry dropdown lists eight options (for example "STEM & Scientific Data") that are not among the six solution pages.
- The footer's Solutions links (for example `/solutions#environment`) point to anchors that do not exist on the page.
- Healthcare's card opens its own page; every other card opens the generic detail page.
All of these are now editable.

## Two things that apply beyond this phase
- **Hero video (Phase 5):** your site's security policy only lets videos load from `videos.pexels.com` or your own domain. A hero video address from anywhere else is accepted by the editor but blocked by the browser. Images may come from any `https://` address.
- **Image paths with spaces** (for example `/audio annotation/…`, which your public folders really use) are now accepted for images across the homepage and these pages; links stay strict.

## Not included in this phase
Cross-links between industries and solutions ("related solutions" blocks) and homepage previews of solutions or industries: the current homepage has no such blocks, so these would be new features rather than editing existing ones. Say the word if you want them next. Page titles and descriptions of the two index pages stay in code until the SEO phase (the template solution pages' titles and descriptions are editable here).
The old files `components/ServicePage.tsx`, `components/BriefForm.tsx`, `lib/services.ts`, `content/services.json` and `content/industries.json` are no longer used; delete them once you are happy.

## What was verified, and what was not
Verified: migration, rollback and re-run on a database stub of Phases 2 to 5 (including your live homepage tables); behaviour tests for visibility, lifecycle, reserved names, hostile and invalid content, page-text publishing, the unchanged Phase 4 settings publishing, and reviewer / no-MFA / anonymous refusals; **14,990 mutated test cases through both the TypeScript and database validators plus the 5,530 homepage cases as a regression check: zero disagreements**; 46 unit tests (including rendering hostile text to real HTML, the missing-field normalizer, and guards that fail if a migration is out of step with the code); typecheck, lint and production builds; the 20-page HTML comparison plus scenarios for edits, hide, unpublish, a brand-new solution rendered on demand, invalid content falling back to the built-in page, hostile content, and a database outage (identical to the original).
The checks caught three real data problems in my first draft (image folders with spaces, a missed featured industry card, and the card grouping), all fixed. They did not catch the stale migration seeds described at the top; that is now covered as well.
**Not verified:** clicking through the admin screens in a browser against your real Supabase login. Step 3 is that test. Your screenshots already found one real bug, so please keep telling me anything that behaves differently.

## Rollback
`supabase/rollbacks/20261201210000_cms_catalog_down.sql` removes the two tables and the page-text documents (it deletes solutions and industries managed in the CMS) and restores the earlier validator and publish functions exactly. The website keeps working on its built-in content.
