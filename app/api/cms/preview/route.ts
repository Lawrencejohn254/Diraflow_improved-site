import { NextResponse } from 'next/server';
import { cookies, draftMode } from 'next/headers';
import { PREVIEW_COOKIE } from '@/lib/cms/public';
import { requireCmsAdmin, safeInternalPath } from '@/lib/cms/auth';

const PREVIEW_MINUTES = 30;

// Start a preview: verifies the caller is an administrator, then turns on Next.js draft mode for THIS browser
// and keeps their token in an HttpOnly cookie. Public pages then read with that token, so the database's own
// admin rules decide what is visible. Previewing is read-only: nothing here can publish.
export async function POST(req: Request) {
  const auth = await requireCmsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: { path?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const path = safeInternalPath(body.path);
  if (!path) return NextResponse.json({ error: 'Invalid preview address.' }, { status: 400 });

  (await draftMode()).enable();
  (await cookies()).set(PREVIEW_COOKIE, auth.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: PREVIEW_MINUTES * 60,
  });
  return NextResponse.json({ ok: true, url: path });
}

// Leave preview mode (the banner on previewed pages links here).
export async function GET(req: Request) {
  (await draftMode()).disable();
  (await cookies()).delete(PREVIEW_COOKIE);
  const back = safeInternalPath(new URL(req.url).searchParams.get('redirect')) ?? '/';
  return NextResponse.redirect(new URL(back, req.url));
}
