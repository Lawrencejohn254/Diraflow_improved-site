# CMS Phase 3 (Careers): install and test guide

Job openings move from hardcoded page text into the CMS. After this phase you can create, preview, publish, close,
schedule, archive and delete jobs, and write each job's assessment questions, from **Admin → Website → Job openings**,
with no redeploy.

**Requires Phase 2.** (I checked your live project: the Phase 2 functions, trigger and policy are already there.)

## 1. Add the files (repo root)

Unzip over your repo root, then apply the edits to existing files:

```bash
git apply phase3-modify-existing-files.patch
```

(If it reports a conflict because you changed those files since Phase 2, use `git apply --3way phase3-modify-existing-files.patch`.)

Edited files (11): `app/(site)/careers/page.tsx`, `components/CareersModals.tsx`, `content/careers.ts`,
`lib/cms/types.ts`, `lib/cms/revalidation.ts`, `lib/admin/tabs.ts`, `components/admin/views.tsx`,
`components/admin/icons.css`, `components/admin/cms/api.ts`, `components/admin/cms/cms.css`, `public/_legacy/admin.html`.

New files (8): `supabase/migrations/20261201120000_cms_careers.sql`, `supabase/rollbacks/..._down.sql`,
`lib/cms/job-types.ts`, `lib/cms/jobs.ts`, `lib/cms/jobs.test.ts`, `components/careers/JobCards.tsx`,
`components/admin/cms/JobsManager.tsx`, `components/admin/cms/QuestionBuilder.tsx`. No new npm packages or env vars.

## 2. Run the migration (Supabase dashboard → SQL Editor)

Paste and run `supabase/migrations/20261201120000_cms_careers.sql`. It is safe to run before the new code is deployed
(the current live site does not use any of it) and safe to run twice.

What it does:
- Creates `cms_jobs` with the same security model as `cms_pages`: visitors see live jobs only; admins with MFA manage everything.
- Copies your two current openings in as **published**, with identical text, responsibilities, requirements and all
  assessment questions (generated from `content/careers.ts`). Open/closed is copied from `job_settings`.
- **Touches `applications`** (please read): adds two nullable columns (`job_id`, `assessment_snapshot`) and one
  `BEFORE INSERT` trigger. The trigger does nothing unless an insert carries a `job_id`, so any application sent without one
  behaves exactly as before. When `job_id` is present, the database now refuses applications to jobs that are closed,
  past their deadline or unpublished, and stamps the real job title and the questions as asked (the browser cannot spoof them).
- Leaves `job_settings` untouched.

If you later use `supabase db push`: Phase 2 and 3 were run through the SQL editor, so mark them applied first:
`supabase migration repair --status applied 20261201090000 20261201120000`.

## 3. Test locally (`npm run dev`)

1. `/careers`: the same two jobs, same text and layout as before, plus the talent pool card.
2. Sign in as admin → **Website → Job openings**: both jobs listed as Published. Open one: questions appear in order,
   without the old "1." numbering (numbers are added automatically).
3. **New job**: add a title, tagline, a couple of responsibilities, two questions (one multiple choice). Save draft.
   In a private window `/careers` must NOT show it. Click **Preview**: it shows with a "Preview only" note.
4. **Publish**: it appears in the private window right away. Click its **Start Assessment** and check your questions appear.
5. Submit a test application (**use a test email: the normal confirmation email is sent, and a real row is created**).
   In Supabase, `applications` should show `position` = the job title, `job_id` set, `assessment_snapshot` filled.
   In the admin Applications tab, open it: **Assessment answers** now shows each question's text.
6. Untick **Accepting applications**, Save: the card shows "Applications are closed" with a talent pool button.
7. Set **Apply by** to yesterday: the job shows as closed. Today: still open.
8. **Unpublish**, then **Archive**, then **Delete** (blocked while published). Delete the test application in the admin.

## 4. Deploy

**Run the migration first, then push the code.** If the code were deployed first, the careers page build would fail
(it cannot read `cms_jobs`) and Vercel would keep serving the previous deployment, so nothing breaks, but you would
see a failed deploy.

## Behaviour changes to know about
- **A build that cannot read the jobs fails** instead of publishing an empty careers page; once live, if a refresh fails
  the last good page keeps being served. Closing/publishing a job refreshes `/careers` instantly (safety refresh: 5 min).
- **`job_settings` is no longer consulted.** Close or open a role in the admin (the Accepting applications switch).
  `job_settings` still has a third row, "3D & 4D Data Specialist" (open), that was never on the site. It was not migrated;
  create it in the admin if you want it.
- Application form subtitle is now generic ("complete the assessment below") instead of per-role wording.
- Closing is now enforced by the database, not only the browser.
- Old applications keep showing "Question N" (no saved questions). New ones show the question text.
- Renaming a job later does not rename old applications (they keep the title they applied under).

## Known limitation (decision for the next step)
The application form itself is still the original one for every job, including the "Experience with: image annotation,
data labeling, AI training data, QA, image evaluation" checkboxes. That fits your two image roles but will look odd on, say,
an engineering role. Only the assessment questions are per-job today. Making those fields per-job is a small follow-up if you want it.

## What was verified, and what was not
Verified: migration, rollback and re-run on a Postgres stub with Phase 2 applied (seed content, anonymous visibility,
draft/closed/past-deadline/unknown-job refusals, spoofed titles overwritten, legacy inserts unchanged, content validation,
lifecycle RPCs and audit rows, reviewer refusals, applications surviving a job deletion); 11 unit tests; TypeScript;
ESLint (no new findings; 3 apostrophe warnings in your careers copy and 3 in the modal already existed); a full `next build`
against a mocked jobs API; the rendered `/careers` (cards, closed state, deadline, talent pool); the patch on a fresh clone.
**Not verified:** clicking through the application modal and the admin editor in a browser against your real Supabase
(Step 3 is that test; please report anything that differs).

## Rollback
`supabase/rollbacks/20261201120000_cms_careers_down.sql` removes the trigger, the two `applications` columns and the
`cms_jobs` table (this **deletes jobs managed in the CMS**; existing applications are kept). Redeploy the previous code first.
