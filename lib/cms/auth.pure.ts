// Pure helpers (no Supabase import) so they can be unit tested.
/** Only same-site paths: blocks open redirects such as //evil.com or /\evil.com. */
export function safeInternalPath(p: unknown): string | null {
  if (typeof p !== 'string' || p.length > 300) return null;
  if (!p.startsWith('/') || p.startsWith('//') || p.includes('\\') || /[\u0000-\u001f]/.test(p)) return null;
  return p;
}
