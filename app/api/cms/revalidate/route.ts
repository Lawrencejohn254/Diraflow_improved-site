import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requireCmsAdmin } from '@/lib/cms/auth';
import { revalidationTargets } from '@/lib/cms/revalidation';

// Called by the admin right AFTER the database change succeeded. Refreshes the public pages that show it,
// so publishing needs no redeploy. Only signed-in administrators (with MFA) can trigger it.
export async function POST(req: Request) {
  const auth = await requireCmsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: { table?: unknown; slugs?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  if (typeof body.table !== 'string') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  // A slug change refreshes both the old and the new address.
  const slugs = (Array.isArray(body.slugs) ? body.slugs : []).filter((s): s is string => typeof s === 'string').slice(0, 5);
  const paths = new Set<string>();
  const tags = new Set<string>();
  const layouts = new Set<string>();
  for (const slug of slugs.length ? slugs : [null]) {
    const t = revalidationTargets(body.table, slug);
    if (!t) return NextResponse.json({ error: 'Unknown content type.' }, { status: 400 });
    t.paths.forEach(p => paths.add(p));
    t.tags.forEach(x => tags.add(x));
    t.layouts?.forEach(x => layouts.add(x));
  }

  paths.forEach(p => revalidatePath(p));
  layouts.forEach(p => revalidatePath(p, 'layout'));
  tags.forEach(t => revalidateTag(t, 'max'));
  return NextResponse.json({ ok: true, paths: [...paths], layouts: [...layouts], tags: [...tags] });
}
