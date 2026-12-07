# CMS Phase 2 (foundation): install and test guide

What this adds: the full publishing lifecycle (draft, scheduled, published, unpublished, archived), secure preview,
instant publishing without redeploy, audit logging, and a first working screen: **Admin → Website → Website pages**.

## 1. Add the files (VS Code, repo root)

Unzip this package over your repo root. The folder structure matches your repo, so files land in the right places.
It only adds files, except four small edits that you apply with one command:

```bash
git apply modify-existing-files.patch
```

That patch changes exactly four existing files (it was checked against a fresh clone of your repo):

| File | Change |
|---|---|
| `lib/supabase.ts` | exports `SUPABASE_URL` (one line) |
| `lib/admin/tabs.ts` | adds the "Website pages" tab under a new "Website" sidebar group |
| `components/admin/views.tsx` | renders the new tab |
| `components/admin/icons.css` | sidebar icon for the new tab |

New files:

| Path | Purpose |
|---|---|
| `supabase/migrations/20261201090000_cms_foundation.sql` | the database changes |
| `supabase/rollbacks/20261201090000_cms_foundation_down.sql` | undo script (not auto-run) |
| `lib/cms/*` | types, revalidation map, admin check, public reader, unit tests |
| `app/api/cms/revalidate/route.ts` | refreshes public pages after a publish |
| `app/api/cms/preview/route.ts` | secure draft preview |
| `app/(site)/p/[slug]/page.tsx` | public page renderer (`/p/<slug>`) |
| `components/admin/cms/*` | reusable admin pieces and the Website pages screen |

No new npm packages and no new environment variables.

## 2. Apply the database migration

The migration is additive and safe to run before the new code is deployed, because the live site does not read any
`cms_*` table yet. It only replaces one policy (`cms_pages_public_read`, on an empty, unused table).

**Your repo's `supabase/migrations/` does not contain the earlier CMS migrations** that are already on the live project
(`cms_phase1_foundation`, `cms_homepage_management`, `cms_homepage_helper_search_path`). So a brand-new local database
built from the repo will not have the `cms_*` tables, and this migration will fail there. Choose one:

**Option A: test against the live project's database (simplest).**
1. Open Supabase dashboard → SQL Editor → paste the contents of `20261201090000_cms_foundation.sql` → Run.
2. Run the app locally (`npm run dev`) with your normal `.env.local`.
3. Anything you create while testing is a *draft* page and is invisible to visitors, and the live site is unchanged
   because the new code is not deployed yet.

**Option B: local Docker database.**
```bash
supabase link --project-ref kwxlfuygotdcabhkqbdd
supabase db pull          # captures the existing CMS migrations into supabase/migrations/
                          # (if it reports a history mismatch, run the `supabase migration repair` command it prints)
supabase start
supabase db reset         # rebuilds locally, then applies the new migration
```
Point `.env.local` at the local URL and anon key that `supabase start` prints.

To undo: run `supabase/rollbacks/20261201090000_cms_foundation_down.sql` the same way you ran the migration.

## 3. Run it and check each behaviour

```bash
npm run dev
npx tsx --test lib/cms/cms.test.ts      # unit tests (optional)
```

Sign in at `/admin` as an **admin** (reviewers and viewers do not see the new tab). Then, in **Website → Website pages**:

1. **New page.** Title "Test page", add two paragraphs, Save draft. It shows as *Draft*.
2. Open `http://localhost:3000/p/test-page` in a private window: must be **404** (drafts are invisible).
3. **Preview.** Opens the draft with a yellow banner; "Exit preview" returns you to normal mode.
4. **Publish.** The private-window URL now shows the page, with no restart or redeploy.
5. Edit the text, **Save changes**: refresh the private window; the change appears.
6. **Unpublish.** The private window shows 404 again; the record still exists in the list.
7. **Schedule** for 2 minutes from now: invisible until the time passes, then live (can take up to 5 minutes
   to appear because public pages are cached for 5 minutes as a safety net; publish itself is instant).
8. **Archive**, **Restore to draft**, then **Delete** (confirm dialog). Delete is blocked while a page is published.
9. In Supabase, check `activity_log` (rows starting `cms_`) and `cms_revisions` (a snapshot per change).
10. Sign in as a reviewer or viewer: the Website pages tab must not appear in the sidebar.

## 4. Deploy

Order matters: **run the migration on the live project first, then push the code.** Pushing code first would show
errors in the new tab until the migration exists. Nothing else on the live site changes.

## What was verified, and what was not

Verified here: migration, rollback and re-run on a Postgres stub of your CMS schema (lifecycle states, scheduled go-live,
drafts hidden from anonymous users, reviewer and no-MFA refusals, anonymous RPC calls refused, audit rows written);
TypeScript, ESLint, a full `next build` (all existing pages stay static); API routes refuse missing or junk tokens
and open-redirect attempts.

**Not verified:** clicking through the admin screen against your real Supabase Auth and MFA login, because that needs
your project's credentials in a browser. Step 3 above is that test; please report anything that behaves differently.

## Notes
- `/p/<slug>` is the Phase 2 test route. Phase 8 decides which existing pages (About, Privacy, ...) move onto the CMS;
  delete the route if you do not want it in the meantime. It is not linked anywhere and not in the sitemap yet.
- Page content is plain text for now; rich text arrives with the blog editor.
- The Media Library screen is next (Phase 2b). Its database side is already in this migration (PDFs, descriptions).
- Existing security findings from the audit (applications policy overlap, `check_signup_email`) are deliberately not
  touched here; they will come as a separate, reviewed script.
